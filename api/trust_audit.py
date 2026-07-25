"""
PetriDish - Trust & Audit Layer (cross-cutting observability).

Per petridish-orchestration-trust-audit-prd.md sec.2.4 / sec.4, this layer
wraps EVERY module's output - deterministic or probabilistic - with an
inspectable reasoning trail. It is not a new module standing alongside
IndoPGx / CardioRisk / Discovery / Structural; it is the layer that
formalizes what those modules already emit into a shared, auditable contract.

Design contract:
- Single source of truth for confidence_tier enum (Risk sec.6 §2).
  Every module PRD references this file, never redefines its own enum.
- Trace persistence is non-blocking (Risk sec.6 §1): in-memory ring buffer
  with capped size; module envelopes call emit_trace() which returns the
  trace_id and appends to the buffer synchronously but O(1). No Neo4j write
  in the primary response path.
- Human-readable trace summary is deterministically TEMPLATED, not LLM-
  generated (Open Q1 default answer, and the same auditability principle
  applied to router decisions).
- GET /trace/{trace_id} is the retrieval path per PRD sec.4; the full
  trace is NOT inlined in every response by default so payloads stay small.
- Every module's _envelope() helper calls emit_trace() and injects the
  returned trace_id + trace_url. This is why the change to existing modules
  is surgical (4 envelopes touched) rather than a repo-wide refactor.

Endpoints:
  GET  /trace/{trace_id}   -> full trace by ID (PRD sec.4)
  GET  /trace/recent       -> lightweight Phase-1 review dashboard feed
  GET  /trace/tiers        -> the shared confidence_tier enum, auditable
  POST /trace/enrich       -> retrofit a response object into a trace + summary
  GET  /trace/version
"""
from __future__ import annotations

import time
import uuid
from collections import OrderedDict
from datetime import datetime, timezone
from enum import Enum
from threading import Lock
from typing import Any, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/trace", tags=["trust-audit"])

API_VERSION = "1.0.0"
ENGINE_VERSION = "trust-audit-2026.07"
TRACE_STORE_CAPACITY = 2000  # ring buffer size; oldest entries evicted first


# --- Shared confidence_tier enum (PRD sec.3) ---------------------------------
# Single source of truth. Every module PRD references this enum by name;
# no module redefines its own tier vocabulary.

class ConfidenceTier(str, Enum):
    VALIDATED = "validated"                             # literature-sourced / CPIC-graded
    WET_LAB_CONFIRMED = "wet_lab_confirmed"             # partner lab measurement (Tier 4)
    STRUCTURALLY_PREDICTED = "structurally_predicted"   # Boltz-2 / ESM (Tier 3 / Tier 2)
    GNN_PREDICTED = "gnn_predicted"                     # Discovery topology (Tier 1)
    SIMULATED_DISTRIBUTION = "simulated_distribution"   # CardioRisk Monte Carlo
    DETERMINISTIC_ROUTING = "deterministic_routing"     # Orchestrator rule fire
    UNCLASSIFIED = "unclassified"                       # explicit unknown


TIER_DESCRIPTIONS = {
    ConfidenceTier.VALIDATED: (
        "Literature-sourced or CPIC-graded. Every fact traces to a named "
        "database record or publication. Safe for direct clinical decision support."
    ),
    ConfidenceTier.WET_LAB_CONFIRMED: (
        "Wet-lab measurement from a partner (Precigenetics-style). Structural "
        "Intelligence Tier 4. Safe for clinical decision support once the "
        "measurement is documented in the graph as a :TARGETS or :Variant.effect."
    ),
    ConfidenceTier.STRUCTURALLY_PREDICTED: (
        "Boltz-2 co-folding / ESM zero-shot inference (or Phase 1 proxies). "
        "Structural Intelligence Tier 2 or Tier 3. HYPOTHESIS - never surfaces "
        "through clinical module read paths."
    ),
    ConfidenceTier.GNN_PREDICTED: (
        "Discovery module graph-topology link prediction / node classification. "
        "HYPOTHESIS - never surfaces through clinical module read paths."
    ),
    ConfidenceTier.SIMULATED_DISTRIBUTION: (
        "CardioRisk Monte Carlo output. Deterministic given rng_seed. "
        "Distributional risk estimate, not an individual clinical probability."
    ),
    ConfidenceTier.DETERMINISTIC_ROUTING: (
        "Orchestration router rule fire. Same input -> same routing decision "
        "every call. No LLM in the routing path."
    ),
    ConfidenceTier.UNCLASSIFIED: (
        "Explicit unknown. No sourced classification available for this output."
    ),
}


def is_clinical_surface_safe(tier: ConfidenceTier) -> bool:
    """The single source of truth for which tiers may appear in clinical
    module outputs. Consumed by orchestrator + interpretation modules to
    filter what to surface vs. what to expose only through Discovery / Structural paths."""
    return tier in {
        ConfidenceTier.VALIDATED,
        ConfidenceTier.WET_LAB_CONFIRMED,
        ConfidenceTier.DETERMINISTIC_ROUTING,
        ConfidenceTier.SIMULATED_DISTRIBUTION,
    }


# --- In-memory ring buffer trace store (non-blocking per Risk §1) -----------

class TraceRecord(BaseModel):
    trace_id: str
    timestamp: str
    module: str
    scope: str
    confidence_tier: ConfidenceTier
    router_rule_fired: Optional[str] = None
    modules_invoked: list[str] = Field(default_factory=list)
    source_edges: list[str] = Field(default_factory=list)
    model_versions: dict[str, str] = Field(default_factory=dict)
    request_id: Optional[str] = None
    audit_log_id: Optional[str] = None
    latency_ms: Optional[int] = None
    inputs_summary: dict[str, Any] = Field(default_factory=dict)
    output_summary: dict[str, Any] = Field(default_factory=dict)
    human_readable_summary: Optional[str] = None


_TRACE_STORE: "OrderedDict[str, TraceRecord]" = OrderedDict()
_STORE_LOCK = Lock()


def _new_trace_id() -> str:
    return f"trace-{uuid.uuid4().hex[:20]}"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _templated_summary(rec: TraceRecord) -> str:
    """Deterministic, templated human-readable summary (Open Q1 default answer:
    no LLM in the audit layer, same principle as the router)."""
    lines: list[str] = []
    lines.append(f"[{rec.module}] scope={rec.scope}")
    lines.append(f"Confidence tier: {rec.confidence_tier.value} - {TIER_DESCRIPTIONS[rec.confidence_tier][:120]}")
    if rec.router_rule_fired:
        lines.append(f"Router rule fired: {rec.router_rule_fired}")
    if rec.modules_invoked:
        lines.append(f"Modules invoked: {', '.join(rec.modules_invoked)}")
    if rec.model_versions:
        vv = ", ".join(f"{k}={v}" for k, v in rec.model_versions.items())
        lines.append(f"Model versions: {vv}")
    if rec.source_edges:
        preview = ", ".join(rec.source_edges[:6])
        more = f" (+{len(rec.source_edges) - 6} more)" if len(rec.source_edges) > 6 else ""
        lines.append(f"Source edges: {preview}{more}")
    surface = "safe" if is_clinical_surface_safe(rec.confidence_tier) else "HYPOTHESIS-ONLY (must NOT surface in clinical response)"
    lines.append(f"Clinical surface eligibility: {surface}")
    if rec.latency_ms is not None:
        lines.append(f"Latency: {rec.latency_ms} ms")
    lines.append(f"Timestamp: {rec.timestamp}")
    lines.append(f"trace_id: {rec.trace_id}")
    return "\n".join(lines)


def emit_trace(
    *,
    module: str,
    scope: str,
    confidence_tier: ConfidenceTier,
    router_rule_fired: Optional[str] = None,
    modules_invoked: Optional[list[str]] = None,
    source_edges: Optional[list[str]] = None,
    model_versions: Optional[dict[str, str]] = None,
    request_id: Optional[str] = None,
    audit_log_id: Optional[str] = None,
    latency_ms: Optional[int] = None,
    inputs_summary: Optional[dict[str, Any]] = None,
    output_summary: Optional[dict[str, Any]] = None,
) -> str:
    """Producer function. Modules call this from within their _envelope()
    helper; it returns the trace_id to embed in the response and appends to
    the ring buffer. O(1). Never blocks on IO."""
    tid = _new_trace_id()
    rec = TraceRecord(
        trace_id=tid,
        timestamp=_now_iso(),
        module=module,
        scope=scope,
        confidence_tier=confidence_tier,
        router_rule_fired=router_rule_fired,
        modules_invoked=modules_invoked or [],
        source_edges=source_edges or [],
        model_versions=model_versions or {},
        request_id=request_id,
        audit_log_id=audit_log_id,
        latency_ms=latency_ms,
        inputs_summary=inputs_summary or {},
        output_summary=output_summary or {},
    )
    rec.human_readable_summary = _templated_summary(rec)

    with _STORE_LOCK:
        _TRACE_STORE[tid] = rec
        while len(_TRACE_STORE) > TRACE_STORE_CAPACITY:
            _TRACE_STORE.popitem(last=False)
    return tid


# --- Retrieval + audit endpoints --------------------------------------------


@router.get("/{trace_id}")
async def get_trace(trace_id: str) -> dict:
    """Retrieve a full trace by ID. PRD sec.4."""
    with _STORE_LOCK:
        rec = _TRACE_STORE.get(trace_id)
    if not rec:
        raise HTTPException(
            status_code=404,
            detail=(
                f"trace_id '{trace_id}' not found. Traces live in an in-memory ring "
                f"buffer capped at {TRACE_STORE_CAPACITY} entries; older traces are "
                "evicted. Phase 2 durable persistence on Neo4j is a swap-in behind the "
                "same GET /trace/{trace_id} contract."
            ),
        )
    return {
        "api_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "trace": rec.model_dump(),
        "clinical_surface_safe": is_clinical_surface_safe(rec.confidence_tier),
        "storage_note": "Phase 1 in-memory ring buffer. Phase 2 Neo4j :QueryTrace nodes per PRD sec.3.",
    }


@router.get("/recent/list")
async def recent_traces(limit: int = 25) -> dict:
    """Lightweight review-dashboard feed (PRD sec.2.4 phase 1 deliverable §1).
    Returns the newest N traces from the ring buffer, newest first."""
    limit = max(1, min(limit, 200))
    with _STORE_LOCK:
        items = list(_TRACE_STORE.values())
    items.reverse()
    return {
        "api_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "count": len(items[:limit]),
        "total_in_buffer": len(items),
        "buffer_capacity": TRACE_STORE_CAPACITY,
        "traces": [
            {
                "trace_id": r.trace_id,
                "timestamp": r.timestamp,
                "module": r.module,
                "scope": r.scope,
                "confidence_tier": r.confidence_tier.value,
                "router_rule_fired": r.router_rule_fired,
                "modules_invoked": r.modules_invoked,
                "latency_ms": r.latency_ms,
                "clinical_surface_safe": is_clinical_surface_safe(r.confidence_tier),
            }
            for r in items[:limit]
        ],
    }


@router.get("/tiers/enum")
async def tiers_enum() -> dict:
    """Expose the shared confidence_tier enum. Auditable single source of
    truth per PRD Risk sec.6 §2 - every module references this, no module
    redefines its own tier vocabulary."""
    return {
        "engine_version": ENGINE_VERSION,
        "enum_source": "api/trust_audit.py :: ConfidenceTier",
        "tiers": [
            {
                "value": t.value,
                "description": TIER_DESCRIPTIONS[t],
                "clinical_surface_safe": is_clinical_surface_safe(t),
            }
            for t in ConfidenceTier
        ],
        "consistency_note": (
            "Risk sec.6 §2: this enum is the single source of truth. Any module "
            "PRD that references confidence_tier terminology must reference these "
            "exact values - no module redefines its own vocabulary."
        ),
    }


class EnrichRequest(BaseModel):
    module: str = Field(..., description="Which module produced the response being enriched.")
    scope: str = Field(..., description="Short scope descriptor (e.g. 'variant_effect_classification').")
    confidence_tier: ConfidenceTier
    router_rule_fired: Optional[str] = None
    modules_invoked: list[str] = Field(default_factory=list)
    source_edges: list[str] = Field(default_factory=list)
    model_versions: dict[str, str] = Field(default_factory=dict)
    request_id: Optional[str] = None
    audit_log_id: Optional[str] = None
    latency_ms: Optional[int] = None
    inputs_summary: dict[str, Any] = Field(default_factory=dict)
    output_summary: dict[str, Any] = Field(default_factory=dict)


@router.post("/enrich")
async def enrich(req: EnrichRequest) -> dict:
    """Retrofit endpoint: any caller (a module that hasn't been envelope-wired
    yet, an external system replaying a historical response) can POST the
    structured facts about a response and receive a trace_id + templated
    human-readable summary. Same emit_trace() producer, exposed publicly.
    """
    tid = emit_trace(
        module=req.module,
        scope=req.scope,
        confidence_tier=req.confidence_tier,
        router_rule_fired=req.router_rule_fired,
        modules_invoked=req.modules_invoked,
        source_edges=req.source_edges,
        model_versions=req.model_versions,
        request_id=req.request_id,
        audit_log_id=req.audit_log_id,
        latency_ms=req.latency_ms,
        inputs_summary=req.inputs_summary,
        output_summary=req.output_summary,
    )
    with _STORE_LOCK:
        rec = _TRACE_STORE[tid]
    return {
        "trace_id": tid,
        "trace_url": f"/trace/{tid}",
        "human_readable_summary": rec.human_readable_summary,
        "confidence_tier": rec.confidence_tier.value,
        "clinical_surface_safe": is_clinical_surface_safe(rec.confidence_tier),
    }


@router.get("/version/info")
async def version() -> dict:
    return {
        "api_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "phase_status": (
            "Phase 3 (machine-readable trace attached to every wired module envelope) LIVE. "
            "Phase 6 human-readable review dashboard LIVE. "
            "Phase 7 durable Neo4j :QueryTrace persistence pending."
        ),
        "endpoints_live": [
            "GET /trace/{trace_id}",
            "GET /trace/recent/list",
            "GET /trace/tiers/enum",
            "POST /trace/enrich",
            "GET /trace/version/info",
        ],
        "shared_confidence_tier_enum": [t.value for t in ConfidenceTier],
        "storage_backend": "in_memory_ring_buffer",
        "storage_capacity": TRACE_STORE_CAPACITY,
        "non_blocking_contract": "emit_trace() is O(1) and never blocks the primary response path per PRD Risk sec.6 §1.",
        "human_readable_backend": "templated_deterministic_no_llm",
        "wired_modules": [
            "orchestrator",
            "structural",
            "discovery",
            "cardiorisk",
        ],
        "retrofit_endpoint": "POST /trace/enrich - modules not yet envelope-wired can retrofit here",
    }
