"""
PetriDish · Orchestration Layer — the lab-facing infrastructure entrypoint.

Per petridishinterpretationlayer.md Track A: PetriDish is not a report vendor,
it is the infrastructure that diagnostic labs (Agilus, Medicover, MedGenome)
plug into. This module implements the four-layer architecture:

    Diagnostic labs (raw VCF / PDF / proprietary CSV)
            v
    (1) Ingestion & normalization layer   -> reuses api/report_reader parsers
            v
    (2) Orchestration router              -> deterministic rules table below
            v
    (3) Interpretation modules             -> IndoPGx / IndoG6PD / IndoAutoImmune
            v
    (4) Standardized clinical report       -> one schema, not per-lab variants

Design constraint from the PRD: the router is deterministic and rules-based,
NOT an LLM call. Labs feed clinical reports downstream; every routing decision
must be auditable (rule_id) and reproducible on the same input.

Endpoints:
- POST /orchestrator/route       -> file upload -> normalized variants -> routed findings -> report
- POST /orchestrator/route_json  -> pre-normalized variant list -> same, without ingestion step
- GET  /orchestrator/rules       -> the routing rules table (auditability)
- GET  /orchestrator/schema      -> the standardized clinical report schema
- GET  /orchestrator/version     -> engine + rules version pin
"""
from __future__ import annotations

import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from api.patient import PGX_RULES
from api.pgx import SAFER_ALTERNATIVES
from api.report_reader import (
    _detect_format,
    _parse_23andme,
    _parse_csv,
    _parse_vcf,
    _match_actionable,
)
from api.indog6pd import INDIAN_G6PD_VARIANTS, REGIONAL_EPIDEMIOLOGY
from api.trust_audit import ConfidenceTier, emit_trace

router = APIRouter(prefix="/orchestrator", tags=["orchestrator"])

API_VERSION = "1.0.0"
ENGINE_VERSION = "orchestrator-2026.07"
RULES_VERSION = "petridish-router-rules-v1"


def _request_id() -> str: return f"orch-{uuid.uuid4().hex[:16]}"
def _audit_log_id() -> str: return f"audit-{uuid.uuid4().hex[:20]}"
def _now_iso() -> str: return datetime.now(timezone.utc).isoformat()


# ─── Deterministic routing rules ────────────────────────────────────────────
# Per PRD: "Keep this deterministic/rules-based, not an LLM call — it feeds
# clinical reports and needs to be auditable."
#
# Each rule: rule_id, description, predicate (gene/rsid gate), target module,
# module_status (live | phase_2_stub — honest about what actually produces
# findings today vs what only annotates for future work).

DRUG_METAB_GENES = {
    "CYP2C19", "CYP2C9", "CYP2D6", "CYP3A5", "CYP3A4", "CYP1A2",
    "NUDT15", "TPMT", "DPYD", "SLCO1B1", "VKORC1", "UGT1A1",
    "MTHFR", "ABCB1",
}

CHEMO_TOLERANCE_GENES = {"TPMT", "DPYD", "NUDT15", "UGT1A1"}
PHYTOCHEM_CYP_GENES = {"CYP3A4", "CYP1A2", "CYP2C19", "CYP2D6"}
G6PD_GENES = {"G6PD"}
CARDIAC_PGX_GENES = {"CYP2C19", "CYP2C9", "VKORC1", "SLCO1B1"}

ROUTING_RULES = [
    {
        "rule_id": "RULE-PGX-DRUG-METAB",
        "description": "Drug-metabolism-relevant variant (CYP/NUDT15/TPMT/DPYD/SLCO1B1/VKORC1/UGT1A1/MTHFR/ABCB1) -> IndoPGx interpretation.",
        "gene_gate": sorted(DRUG_METAB_GENES),
        "module": "indopgx",
        "module_status": "live",
        "downstream_endpoint": "/pgx/check",
    },
    {
        "rule_id": "RULE-G6PD-HEMOLYSIS",
        "description": "G6PD variant -> IndoG6PD (hemolysis risk under primaquine/tafenoquine/rasburicase; regional Indian tribal-belt overlay).",
        "gene_gate": sorted(G6PD_GENES),
        "module": "indog6pd",
        "module_status": "live",
        "downstream_endpoint": "/g6pd/check",
    },
    {
        "rule_id": "RULE-HLA-AUTOIMMUNE",
        "description": "HLA-linked variant (gene starts with 'HLA-') -> IndoAutoImmune risk panel. Includes HLA-B*57:01 abacavir hypersensitivity.",
        "gene_gate": ["HLA-*"],
        "module": "indoautoimmune",
        "module_status": "live",
        "downstream_endpoint": "/autoimmune_risk/panel",
    },
    {
        "rule_id": "RULE-AYURBRIDGE-CYP",
        "description": "Phytochemical-metabolism-relevant CYP (CYP3A4/CYP1A2/CYP2C19/CYP2D6) -> AyurBridge (herb-drug interaction). Phase 2 module; router flags only.",
        "gene_gate": sorted(PHYTOCHEM_CYP_GENES),
        "module": "ayurbridge",
        "module_status": "phase_2_stub",
        "downstream_endpoint": None,
    },
    {
        "rule_id": "RULE-EPIONCO-CHEMO",
        "description": "Chemo-tolerance-relevant variant (TPMT/DPYD/NUDT15/UGT1A1) -> EpiOnco oncology dosing overlay. Phase 2 module; router flags only.",
        "gene_gate": sorted(CHEMO_TOLERANCE_GENES),
        "module": "epionco",
        "module_status": "phase_2_stub",
        "downstream_endpoint": None,
    },
    {
        "rule_id": "RULE-CARDIORISK-INDIA",
        "description": "Cardiac PGx variant (CYP2C19 clopidogrel / CYP2C9+VKORC1 warfarin / SLCO1B1 statin) -> CardioRisk India simulation module. Enables Indian-cohort MI risk distribution, IWPC warfarin dosing, and statin-myopathy perturbation.",
        "gene_gate": sorted(CARDIAC_PGX_GENES),
        "module": "cardiorisk",
        "module_status": "live",
        "downstream_endpoint": "/cardiorisk/antiplatelet | /cardiorisk/warfarin_dose | /cardiorisk/statin_myopathy | /cardiorisk/population_mi",
    },
]


def _matches(gene: Optional[str], gate: list[str]) -> bool:
    if not gene:
        return False
    for entry in gate:
        if entry.endswith("*"):
            if gene.startswith(entry[:-1]):
                return True
        elif gene == entry:
            return True
    return False


def _route_finding(finding: dict) -> list[dict]:
    """Apply deterministic routing rules to a normalized finding. Returns
    one entry per matched rule (a variant can hit multiple modules)."""
    gene = finding.get("gene")
    rsid = finding.get("rsid")
    hits = []
    for rule in ROUTING_RULES:
        if _matches(gene, rule["gene_gate"]):
            hits.append({
                "rule_id": rule["rule_id"],
                "module": rule["module"],
                "module_status": rule["module_status"],
                "downstream_endpoint": rule.get("downstream_endpoint"),
                "variant": rsid,
                "gene": gene,
            })
    return hits


def _g6pd_regional_context(findings: list[dict]) -> Optional[dict]:
    """If any G6PD finding fired, attach the IndoG6PD regional epidemiology
    overlay so the ordering clinician sees Indian tribal-belt context."""
    g6pd_hit = any(f.get("gene") == "G6PD" for f in findings)
    if not g6pd_hit:
        return None
    return {
        "trigger": "G6PD variant detected in submitted variant list",
        "regional_prevalence_ranges": [
            {
                "region": r["region"],
                "state": r["state"],
                "population_type": r["population_type"],
                "prevalence_range_pct": r["prevalence_range_pct"],
                "verification_required": r.get("verification_required", True),
            }
            for r in REGIONAL_EPIDEMIOLOGY
        ],
        "curated_indian_g6pd_variants": [
            {
                "variant_id": v["variant_id"],
                "hgvs_protein": v["hgvs_protein"],
                "who_class": v["who_class"],
                "severity_tier_placeholder": v.get("severity_tier_placeholder"),
                "verification_required": v.get("verification_required", True),
            }
            for v in INDIAN_G6PD_VARIANTS
        ],
        "note": (
            "IndoG6PD overlay attached because the ingested report contains a "
            "G6PD-gene variant. Regional prevalence ranges are literature-reported; "
            "point estimates require PMID verification (per IndoG6PD PRD Section 11)."
        ),
    }


def _standing_disclaimers() -> list[dict]:
    """The disclaimers every orchestrated report must carry, per CLAUDE.md
    standing constraints."""
    return [
        {
            "id": "DISC-CPIC-VERSION",
            "text": "Pharmacogenomic action strings are CPIC 2024/2025-graded decision support, not diagnostic.",
        },
        {
            "id": "DISC-TB-SAFETY-GATE",
            "text": "Any autoimmune-immunosuppression suggestion downstream of this report MUST run the /tb-differential safety gate first. Immunosuppression in undiagnosed TB is life-threatening.",
        },
        {
            "id": "DISC-NO-EFFICACY-CLAIM",
            "text": "PetriDish makes no outcome/efficacy claims. This is decision support; every prescribing decision remains the treating clinician's responsibility.",
        },
        {
            "id": "DISC-INDIA-CALIBRATION",
            "text": "Allele frequencies reflect IndiGen + GenomeIndia + published Indian cohort literature. See /data-layer for source ledger and /methods for provenance.",
        },
        {
            "id": "DISC-NO-FABRICATION",
            "text": "Findings emerge only from curated graph rules; entities outside the loaded rule set are never named. Unverified numeric values carry verification_required=true.",
        },
    ]


def _build_guardrail(unrouted_count: int, phase_2_flags: int) -> dict:
    return {
        "status": "orchestration_layer_active",
        "framework": "Deterministic rules-based routing + India-calibrated interpretation modules",
        "grounding_contract": "Every routed finding traces to a rule_id in ROUTING_RULES; every finding traces to a curated rule (PGX_RULES / INDIAN_G6PD_VARIANTS). No entities outside these tables are named.",
        "phase_1_live_modules": ["indopgx", "indog6pd", "indoautoimmune"],
        "phase_2_stub_modules": ["ayurbridge", "epionco"],
        "rules_version": RULES_VERSION,
        "unrouted_variants": unrouted_count,
        "phase_2_flags_only": phase_2_flags,
        "auditability_note": (
            "Given the same input variant list, this router produces the same routing "
            "decisions and same findings on every call. No LLM call is made in the "
            "routing path — reproducibility is a hard contract for lab customers."
        ),
    }


# ─── Response schema ────────────────────────────────────────────────────────


class NormalizedVariant(BaseModel):
    rsid: Optional[str] = None
    gene: Optional[str] = None
    chrom: Optional[str] = None
    pos: Optional[int] = None
    ref: Optional[str] = None
    alt: Optional[str] = None
    genotype: Optional[str] = None
    genotype_raw: Optional[str] = None


class RouteJsonRequest(BaseModel):
    patient_ref: Optional[str] = Field(
        None,
        description=(
            "Opaque patient reference the lab supplies (order ID, hashed MRN). "
            "PetriDish does not store PHI; this string is echoed back for the "
            "lab's own downstream stitching."
        ),
    )
    source_lab: Optional[str] = Field(None, description="Ordering lab identifier (e.g. 'agilus-2026').")
    source_format: Optional[str] = Field(None, description="Original format before normalization (vcf, 23andme, csv).")
    variants: list[NormalizedVariant]


class StandardizedReport(BaseModel):
    api_version: str = API_VERSION
    engine_version: str = ENGINE_VERSION
    rules_version: str = RULES_VERSION
    request_id: str
    audit_log_id: str
    trace_id: Optional[str] = None
    trace_url: Optional[str] = None
    confidence_tier: Optional[str] = None
    timestamp: str
    latency_ms: int
    patient_ref: Optional[str]
    source_lab: Optional[str]
    ingestion: dict
    routing: list[dict]
    findings: list[dict]
    module_outputs: dict
    summary: dict
    disclaimers: list[dict]
    guardrail: dict


# ─── Core pipeline ──────────────────────────────────────────────────────────


def _run_pipeline(
    variants: list[dict],
    source_format: str,
    patient_ref: Optional[str],
    source_lab: Optional[str],
    file_meta: Optional[dict],
    t0: float,
) -> StandardizedReport:
    """Layer 2 -> 3 -> 4: given a normalized variant list, route each variant
    through the deterministic rules table, invoke the live interpretation
    modules, and assemble the standardized clinical report."""

    # Layer 3: interpretation modules -> IndoPGx (drug-metabolism findings).
    # `_match_actionable` is the shared PGx interpretation kernel already used
    # by /report_reader/upload and /pgx/check.
    findings = _match_actionable(variants)

    # Layer 2b: apply the deterministic router to each finding.
    routing_decisions: list[dict] = []
    phase_2_flag_count = 0
    for f in findings:
        hits = _route_finding(f)
        f["routed_to"] = [h["module"] for h in hits]
        f["rule_ids"] = [h["rule_id"] for h in hits]
        for h in hits:
            routing_decisions.append(h)
            if h["module_status"] == "phase_2_stub":
                phase_2_flag_count += 1

    # Variants that parsed but hit no PGX_RULES entry — count as unrouted so
    # the lab knows the report doesn't miss anything silently.
    matched_rsids = {f.get("rsid") for f in findings if f.get("rsid")}
    parsed_rsids = {v.get("rsid") for v in variants if v.get("rsid")}
    unrouted_rsids = sorted(parsed_rsids - matched_rsids)

    # Layer 3b: additional module outputs — G6PD regional context if triggered.
    module_outputs: dict = {}
    g6pd_context = _g6pd_regional_context(findings)
    if g6pd_context:
        module_outputs["indog6pd_regional_overlay"] = g6pd_context

    # Summary counters (auditable, no LLM prose).
    summary = {
        "total_variants_parsed": len(variants),
        "actionable_findings_count": len(findings),
        "high_severity_count": sum(1 for f in findings if f.get("severity") == "HIGH"),
        "moderate_severity_count": sum(1 for f in findings if f.get("severity") == "MODERATE"),
        "info_severity_count": sum(1 for f in findings if f.get("severity") == "INFO"),
        "genes_affected": sorted({f["gene"] for f in findings if f.get("gene")}),
        "drugs_affected": sorted({d for f in findings for d in f.get("affected_drugs", [])}),
        "modules_engaged": sorted({m for f in findings for m in f.get("routed_to", [])}),
        "unrouted_rsids_parsed": unrouted_rsids[:50],
        "unrouted_rsids_count": len(unrouted_rsids),
    }

    ingestion = {
        "source_format": source_format,
        "source_lab": source_lab,
        "variants_ingested": len(variants),
        "normalization_schema": "rsid + gene + chrom/pos/ref/alt + genotype (carrier_state)",
    }
    if file_meta:
        ingestion.update(file_meta)

    latency_ms = int((time.perf_counter() - t0) * 1000)

    rid = _request_id()
    aid = _audit_log_id()

    modules_engaged = sorted({m for f in findings for m in f.get("routed_to", [])})
    rule_ids_fired = sorted({rid_ for f in findings for rid_ in f.get("rule_ids", [])})
    tid = emit_trace(
        module="orchestrator",
        scope="lab_ingestion_routing_pipeline",
        confidence_tier=ConfidenceTier.DETERMINISTIC_ROUTING,
        router_rule_fired=", ".join(rule_ids_fired) if rule_ids_fired else "no_rules_fired",
        modules_invoked=modules_engaged,
        source_edges=[f"PGX_RULES:{f['rsid']}" for f in findings if f.get("rsid")],
        model_versions={"rules_version": RULES_VERSION, "engine_version": ENGINE_VERSION},
        request_id=rid,
        audit_log_id=aid,
        latency_ms=latency_ms,
        inputs_summary={"source_format": source_format, "variants_ingested": len(variants), "source_lab": source_lab},
        output_summary={
            "actionable_findings_count": summary["actionable_findings_count"],
            "high_severity_count": summary["high_severity_count"],
            "modules_engaged": modules_engaged,
        },
    )

    return StandardizedReport(
        request_id=rid,
        audit_log_id=aid,
        trace_id=tid,
        trace_url=f"/trace/{tid}",
        confidence_tier=ConfidenceTier.DETERMINISTIC_ROUTING.value,
        timestamp=_now_iso(),
        latency_ms=latency_ms,
        patient_ref=patient_ref,
        source_lab=source_lab,
        ingestion=ingestion,
        routing=routing_decisions,
        findings=findings,
        module_outputs=module_outputs,
        summary=summary,
        disclaimers=_standing_disclaimers(),
        guardrail=_build_guardrail(len(unrouted_rsids), phase_2_flag_count),
    )


# ─── Endpoints ──────────────────────────────────────────────────────────────


@router.post("/route", response_model=StandardizedReport)
async def route_upload(
    file: UploadFile = File(...),
    patient_ref: Optional[str] = None,
    source_lab: Optional[str] = None,
) -> StandardizedReport:
    """Ingest a raw lab file (VCF / 23andMe / CSV), normalize, route through
    the deterministic rules table, and return the standardized clinical report.

    The lab-facing entrypoint. Given a lab's variant output file, this returns
    one JSON blob the lab drops into its own reporting pipeline — no per-lab
    format variants.
    """
    t0 = time.perf_counter()

    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename supplied.")

    raw_bytes = await file.read()
    if len(raw_bytes) > 25 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="File too large. Phase 1 cap: 25 MB per upload. Contact /pilot for cohort ingestion.",
        )

    try:
        raw = raw_bytes.decode("utf-8", errors="replace")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not decode file as UTF-8: {e}")

    fmt = _detect_format(file.filename, raw)

    try:
        if fmt == "vcf":
            parsed = _parse_vcf(raw)
        elif fmt == "23andme":
            parsed = _parse_23andme(raw)
        else:
            parsed = _parse_csv(raw)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse {fmt.upper()} file: {e}")

    if not parsed:
        raise HTTPException(
            status_code=400,
            detail="No variants parsed from file. VCF requires ##fileformat header; CSV requires rsid column.",
        )

    return _run_pipeline(
        variants=parsed,
        source_format=fmt,
        patient_ref=patient_ref,
        source_lab=source_lab,
        file_meta={"filename": file.filename, "bytes_ingested": len(raw_bytes)},
        t0=t0,
    )


@router.post("/route_json", response_model=StandardizedReport)
async def route_json(req: RouteJsonRequest) -> StandardizedReport:
    """Same pipeline as /route, but skips ingestion — labs that already
    have a normalized variant list POST directly here."""
    t0 = time.perf_counter()

    if not req.variants:
        raise HTTPException(status_code=400, detail="variants list is empty.")

    parsed = [v.model_dump(exclude_none=True) for v in req.variants]
    fmt = req.source_format or "normalized_json"

    return _run_pipeline(
        variants=parsed,
        source_format=fmt,
        patient_ref=req.patient_ref,
        source_lab=req.source_lab,
        file_meta={"bytes_ingested": None},
        t0=t0,
    )


@router.get("/rules")
async def get_rules() -> dict:
    """Expose the routing rules table so lab QA teams can audit exactly what
    the router will do before onboarding."""
    return {
        "rules_version": RULES_VERSION,
        "engine_version": ENGINE_VERSION,
        "rules": ROUTING_RULES,
        "auditability_note": (
            "This table is the entire routing logic. No LLM call is made in "
            "the routing path. Given the same input variant list, /route and "
            "/route_json produce the same routing decisions on every call."
        ),
    }


@router.get("/schema")
async def get_schema() -> dict:
    """Expose the standardized clinical report schema so labs can pin their
    downstream parser to a stable contract."""
    return {
        "schema_version": API_VERSION,
        "envelope": {
            "api_version": "str — pin your parser to this",
            "engine_version": "str",
            "rules_version": "str",
            "request_id": "str",
            "audit_log_id": "str",
            "timestamp": "ISO8601 UTC",
            "latency_ms": "int",
            "patient_ref": "str | null — opaque lab-supplied ref, echoed back",
            "source_lab": "str | null",
        },
        "ingestion": {
            "source_format": "vcf | 23andme | csv | normalized_json",
            "source_lab": "str | null",
            "variants_ingested": "int",
            "normalization_schema": "str",
            "filename": "str (upload path only)",
            "bytes_ingested": "int | null",
        },
        "routing": [
            {
                "rule_id": "str — one of ROUTING_RULES.rule_id",
                "module": "indopgx | indog6pd | indoautoimmune | ayurbridge | epionco",
                "module_status": "live | phase_2_stub",
                "downstream_endpoint": "str | null",
                "variant": "rsid",
                "gene": "gene symbol",
            }
        ],
        "findings": [
            {
                "rsid": "str",
                "gene": "str",
                "star_allele": "str",
                "severity": "HIGH | MODERATE | INFO",
                "carrier_state": "heterozygous | homozygous_alt | homozygous_ref | unknown",
                "af_india": "float | null",
                "af_global": "float | null",
                "affected_drugs": "list[str]",
                "action": "str — CPIC action text",
                "safer_alternatives": "list[dict]",
                "routed_to": "list[str] — module names",
                "rule_ids": "list[str] — routing rule_ids that fired",
            }
        ],
        "module_outputs": {
            "indog6pd_regional_overlay": "dict | absent — attached when a G6PD variant fired",
        },
        "summary": "dict — total/high/moderate/info counts + gene/drug/module lists + unrouted rsids",
        "disclaimers": "list[dict] — CPIC version, TB safety gate, no efficacy claim, no fabrication, India calibration",
        "guardrail": "dict — phase status, grounding contract, rules_version, auditability_note",
    }


@router.get("/version")
async def get_version() -> dict:
    return {
        "api_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "rules_version": RULES_VERSION,
        "live_modules": ["indopgx", "indog6pd", "indoautoimmune"],
        "phase_2_stub_modules": ["ayurbridge", "epionco"],
        "curated_pgx_rules_loaded": len(PGX_RULES),
        "curated_g6pd_variants_loaded": len(INDIAN_G6PD_VARIANTS),
        "regional_epidemiology_entries": len(REGIONAL_EPIDEMIOLOGY),
        "supported_ingestion_formats": ["vcf", "23andme", "csv", "normalized_json"],
    }
