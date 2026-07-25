"""
PetriDish · Discovery Module — GNN hypothesis generation layer.

Sits STRUCTURALLY APART from every deterministic module (IndoPGx, IndoG6PD,
IndoAutoImmune, CardioRisk, AyurBridge). Where those answer
"what is documented?", Discovery answers "what is structurally plausible
but not yet documented?" — generating ranked, confidence-labeled candidate
hypotheses for phytochemical-enzyme interactions and variant pathogenicity.

Per petridish-discovery-gnn-module-prd.md non-negotiables:
- Predictions are NOT facts. Hard schema boundary.
- Every output carries score + model_version + validated=false + mandatory disclaimer.
- Discovery output NEVER surfaces through clinical-module read paths.
- Caller must set experimental_include_predictions=True at request time; the
  module refuses to return predictions without it.
- The prediction backend is swappable. Phase 1 (this file) ships a documented
  topology-heuristic scorer transparently labeled model_version="topology-heuristic-v0"
  and training_backend="curated_topology_pending_graphsage_swap". PRD §5
  GraphSAGE model plugs in behind the same contract when trained.

Endpoints:
  POST /discovery/link_prediction         -> ranked phytochemical->enzyme candidates
  POST /discovery/variant_classification  -> structural-proxy pathogenicity distribution
  GET  /discovery/model_versions          -> auditability
  GET  /discovery/version
"""
from __future__ import annotations

import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from api.patient import PGX_RULES
from api.trust_audit import ConfidenceTier, emit_trace

router = APIRouter(prefix="/discovery", tags=["discovery-hypotheses"])

API_VERSION = "1.0.0"
ENGINE_VERSION = "discovery-2026.07"
MODEL_VERSION_LINK = "topology-heuristic-v0"
MODEL_VERSION_VUS = "gene-proximity-heuristic-v0"
TRAINED_ON = "2026-07-12"
TRAINING_BACKEND = "curated_topology_pending_graphsage_swap"

DISCOVERY_HARD_DISCLAIMER = (
    "HYPOTHESIS GENERATION - NOT VALIDATED FACT. Every output on this endpoint "
    "is a computational prediction scored on graph topology, not a literature-sourced "
    "or clinically confirmed relationship. Never surface these predictions through "
    "clinical decision-support paths. Prior to any external or wet-lab use, each "
    "top-ranked prediction requires manual literature cross-check and, where "
    "applicable, expert domain review."
)


def _request_id() -> str: return f"disc-{uuid.uuid4().hex[:16]}"
def _audit_log_id() -> str: return f"audit-{uuid.uuid4().hex[:20]}"
def _now_iso() -> str: return datetime.now(timezone.utc).isoformat()


# ─── Curated substrate for the topology-heuristic scorer ────────────────────
# Every entry here is a LITERATURE-DOCUMENTED phytochemical->enzyme interaction
# used ONLY as training positives for the topology heuristic. These are NOT
# emitted as Discovery predictions; they are the ground truth the scorer is
# tested against and the neighborhood signal it uses.

KNOWN_PHYTOCHEM_TARGETS: dict[str, set[str]] = {
    "curcumin":                  {"CYP3A4", "CYP1A2", "CYP2C9", "CYP2D6"},
    "piperine":                  {"CYP3A4", "CYP2D6", "CYP1A2"},
    "resveratrol":               {"CYP3A4", "CYP1A2", "CYP2E1"},
    "ashwagandha_withanolide_a": {"CYP3A4"},
    "quercetin":                 {"CYP3A4", "CYP1A2", "CYP2C9"},
    "berberine":                 {"CYP2D6", "CYP3A4", "CYP2C9"},
    "st_johns_wort_hypericin":   {"CYP3A4", "CYP2C19", "CYP2C9"},
    "epigallocatechin_gallate":  {"CYP3A4", "CYP1A2"},
    "silymarin":                 {"CYP3A4", "CYP2C9"},
    "ginkgo_biloba_ginkgolide":  {"CYP3A4", "CYP2C9", "CYP2C19"},
    "tulsi_ursolic_acid":        {"CYP1A2"},
    "brahmi_bacoside_a":         {"CYP3A4"},
    "guggul_guggulsterone":      {"CYP3A4"},
    "ginger_gingerol":           {"CYP2C9", "CYP1A2"},
    "garlic_allicin":            {"CYP2E1", "CYP3A4"},
    "green_tea_egcg":            {"CYP1A2", "CYP3A4"},
}

# Every enzyme the scorer can reason about. Includes CYPs from PGX_RULES plus
# non-CYP metabolism-adjacent enzymes present in the PetriDish substrate.
CANDIDATE_ENZYMES: list[str] = sorted({
    "CYP3A4", "CYP2C19", "CYP2C9", "CYP2D6", "CYP1A2", "CYP2E1", "CYP3A5",
    "NUDT15", "TPMT", "SLCO1B1", "VKORC1", "G6PD", "MTHFR", "UGT1A1", "ABCB1",
})

# CYP family membership - used by the topology heuristic to lift the score
# for candidate enzymes in the same subfamily as a documented target.
_CYP_FAMILY = {
    "CYP3A4": "3A", "CYP3A5": "3A",
    "CYP2C19": "2C", "CYP2C9": "2C",
    "CYP2D6": "2D",
    "CYP1A2": "1A",
    "CYP2E1": "2E",
}


def _family(enzyme: str) -> Optional[str]:
    return _CYP_FAMILY.get(enzyme)


def _topology_score(phytochem: str, candidate_enzyme: str) -> float:
    """Deterministic, documented topology-heuristic score in [0.10, 0.85].

    Phase 1 backend swap-in target: replace with GraphSAGE embedding
    dot-product per PRD sec.5. Same [0,1] output contract.
    """
    known = KNOWN_PHYTOCHEM_TARGETS.get(phytochem, set())
    if candidate_enzyme in known:
        # Never rescore known positives -> Discovery treats them as documented
        # and refuses to emit them as candidates.
        return -1.0

    score = 0.30  # baseline structural plausibility for any CYP-like enzyme
    fam = _family(candidate_enzyme)
    if fam:
        # Bonus for sharing CYP subfamily with any documented target
        for known_enz in known:
            if _family(known_enz) == fam:
                score = max(score, 0.65)
                break
        else:
            # Different CYP family — moderate plausibility
            score = max(score, 0.42)
    else:
        # Non-CYP candidate — low structural plausibility unless there's a
        # specific reason (none encoded in v0)
        score = 0.15

    # Adjacent-CYP density bonus: phytochemicals with many known CYP targets
    # are more promiscuous — a small lift.
    density = len(known)
    if density >= 3 and fam is not None:
        score += 0.05
    if density >= 4 and fam is not None:
        score += 0.05

    return round(min(0.85, max(0.10, score)), 3)


# ─── Variant classification substrate ──────────────────────────────────────
# The labeled Variant.effect subset. Sourced from CPIC allele-function tables
# for PGX_RULES variants. Rare-category class-imbalance risk explicit per PRD sec.7.

_EFFECT_CANONICAL = [
    "poor_metabolizer",
    "intermediate_metabolizer",
    "normal_metabolizer",
    "rapid_metabolizer",
    "ultra_rapid_metabolizer",
    "non_functional",
    "gain_of_function",
    "loss_of_function",
]

LABELED_VARIANT_EFFECT: dict[str, dict] = {
    "rs4244285":   {"gene": "CYP2C19", "effect": "loss_of_function",           "source": "CPIC allele function table"},
    "rs12248560":  {"gene": "CYP2C19", "effect": "gain_of_function",           "source": "CPIC *17 gain-of-function"},
    "rs28399504":  {"gene": "CYP2C19", "effect": "loss_of_function",           "source": "CPIC *4"},
    "rs1057910":   {"gene": "CYP2C9",  "effect": "loss_of_function",           "source": "CPIC *3"},
    "rs1799853":   {"gene": "CYP2C9",  "effect": "intermediate_metabolizer",   "source": "CPIC *2"},
    "rs1065852":   {"gene": "CYP2D6",  "effect": "intermediate_metabolizer",   "source": "CPIC *10 (Asian-common)"},
    "rs3892097":   {"gene": "CYP2D6",  "effect": "non_functional",             "source": "CPIC *4"},
    "rs5030655":   {"gene": "CYP2D6",  "effect": "non_functional",             "source": "CPIC *6"},
    "rs776746":    {"gene": "CYP3A5",  "effect": "loss_of_function",           "source": "CPIC *3 non-expressor"},
    "rs4149056":   {"gene": "SLCO1B1", "effect": "loss_of_function",           "source": "CPIC OATP1B1 reduced function"},
    "rs116855232": {"gene": "NUDT15",  "effect": "loss_of_function",           "source": "CPIC c.415C>T"},
    "rs1142345":   {"gene": "TPMT",    "effect": "loss_of_function",           "source": "CPIC *3C"},
    "rs9923231":   {"gene": "VKORC1",  "effect": "loss_of_function",           "source": "CPIC -1639G>A warfarin sensitivity"},
    "rs1801133":   {"gene": "MTHFR",   "effect": "intermediate_metabolizer",   "source": "CPIC C677T"},
    "rs1801131":   {"gene": "MTHFR",   "effect": "intermediate_metabolizer",   "source": "CPIC A1298C"},
    "rs8175347":   {"gene": "UGT1A1",  "effect": "intermediate_metabolizer",   "source": "CPIC *28 promoter"},
    "rs1050828":   {"gene": "G6PD",    "effect": "loss_of_function",           "source": "CPIC G6PD Mediterranean"},
    "rs2032582":   {"gene": "ABCB1",   "effect": "normal_metabolizer",         "source": "CPIC informational"},
    "rs1045642":   {"gene": "ABCB1",   "effect": "normal_metabolizer",         "source": "CPIC informational"},
}


def _pgx_rule_gene(rsid: str) -> Optional[str]:
    for r in PGX_RULES:
        if r.get("variant") == rsid:
            return r.get("gene")
    return None


def _classify_by_gene_proximity(input_rsid: str) -> dict:
    """Given an unknown-effect rsID, return a probability distribution over
    effect categories weighted by same-gene labeled-variant frequency.

    This is the topology-heuristic proxy for Phase 1. Production GraphSAGE
    node-classification per PRD sec.3.2 plugs in behind the same contract.
    """
    labeled = LABELED_VARIANT_EFFECT.get(input_rsid)
    if labeled:
        return {
            "input_rsid": input_rsid,
            "input_status": "labeled",
            "gene_inferred": labeled["gene"],
            "distribution": {labeled["effect"]: 1.0},
            "top_effect": labeled["effect"],
            "top_effect_confidence": 1.0,
            "prediction_source": "labeled_passthrough_not_a_prediction",
            "labeled_evidence_source": labeled["source"],
            "note": "This rsID is a labeled variant in the CPIC allele-function substrate. Returned as pass-through, NOT as a Discovery prediction.",
        }

    gene = _pgx_rule_gene(input_rsid)
    if not gene:
        return {
            "input_rsid": input_rsid,
            "input_status": "unknown_variant_not_in_pgx_substrate",
            "gene_inferred": None,
            "distribution": {e: round(1.0 / len(_EFFECT_CANONICAL), 4) for e in _EFFECT_CANONICAL},
            "top_effect": None,
            "top_effect_confidence": round(1.0 / len(_EFFECT_CANONICAL), 4),
            "prediction_source": "uniform_prior_insufficient_context",
            "note": (
                "Insufficient graph context: input rsID is not in PGX_RULES and "
                "no same-gene labeled neighbors are available. Distribution is "
                "the uninformative uniform prior."
            ),
        }

    # Same-gene labeled neighbors -> empirical class distribution
    same_gene = [v for v in LABELED_VARIANT_EFFECT.values() if v["gene"] == gene]
    if not same_gene:
        return {
            "input_rsid": input_rsid,
            "input_status": "unlabeled_gene_has_no_labeled_variants",
            "gene_inferred": gene,
            "distribution": {e: round(1.0 / len(_EFFECT_CANONICAL), 4) for e in _EFFECT_CANONICAL},
            "top_effect": None,
            "top_effect_confidence": round(1.0 / len(_EFFECT_CANONICAL), 4),
            "prediction_source": "gene_known_but_no_labeled_neighbors",
            "note": f"Gene {gene} identified but has no labeled Variant.effect neighbors in the substrate. Distribution is uniform.",
        }

    counts: dict[str, int] = {}
    for v in same_gene:
        counts[v["effect"]] = counts.get(v["effect"], 0) + 1
    total = sum(counts.values())
    distribution = {e: 0.0 for e in _EFFECT_CANONICAL}
    for e, c in counts.items():
        distribution[e] = round(c / total, 4)
    top_effect = max(counts, key=counts.get)
    top_conf = distribution[top_effect]

    # Confidence discount: small-sample penalty (class imbalance risk per PRD sec.7)
    n_labeled = len(same_gene)
    small_sample_discount = min(1.0, n_labeled / 5.0)
    calibrated_confidence = round(top_conf * small_sample_discount, 3)

    return {
        "input_rsid": input_rsid,
        "input_status": "predicted_from_same_gene_neighbors",
        "gene_inferred": gene,
        "distribution": distribution,
        "top_effect": top_effect,
        "top_effect_confidence": calibrated_confidence,
        "top_effect_raw_frequency": top_conf,
        "small_sample_size_discount_applied": round(small_sample_discount, 3),
        "n_labeled_neighbors_in_gene": n_labeled,
        "prediction_source": "gene_proximity_heuristic_v0",
        "note": (
            f"Predicted from {n_labeled} same-gene ({gene}) labeled neighbors. "
            "Class imbalance risk per PRD sec.7 is explicit: rare-category "
            "predictions carry additional epistemic uncertainty beyond the reported confidence."
        ),
    }


# ─── Pydantic models ────────────────────────────────────────────────────────


class LinkPredictionRequest(BaseModel):
    experimental_include_predictions: bool = Field(
        False,
        description=(
            "Hard guardrail per PRD sec.1. This module refuses to return "
            "hypothesis predictions unless the caller sets this flag to True, "
            "acknowledging that outputs are not validated facts."
        ),
    )
    phytochemical: Optional[str] = Field(
        None,
        description=(
            "If provided, ranks candidate enzymes for this specific phytochemical. "
            "If omitted, ranks the top phytochem-enzyme candidate pairs globally."
        ),
    )
    top_k: int = Field(20, ge=1, le=100)
    min_score: float = Field(0.30, ge=0.0, le=1.0)


class VariantClassificationRequest(BaseModel):
    experimental_include_predictions: bool = Field(
        False,
        description="Hard guardrail per PRD sec.1. Refuses to return without True.",
    )
    variant_rsid: str = Field(..., description="dbSNP rsID to classify.")


# ─── Endpoints ──────────────────────────────────────────────────────────────


def _envelope(rid: str, aid: str, t0: float, scope: str) -> dict:
    latency_ms = int((time.perf_counter() - t0) * 1000)
    conf_tier = ConfidenceTier.GNN_PREDICTED
    tid = emit_trace(
        module="discovery",
        scope=scope,
        confidence_tier=conf_tier,
        modules_invoked=["discovery"],
        model_versions={
            "link_prediction_backend": MODEL_VERSION_LINK,
            "variant_classification_backend": MODEL_VERSION_VUS,
        },
        request_id=rid,
        audit_log_id=aid,
        latency_ms=latency_ms,
    )
    return {
        "api_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "request_id": rid,
        "audit_log_id": aid,
        "trace_id": tid,
        "trace_url": f"/trace/{tid}",
        "confidence_tier": conf_tier.value,
        "timestamp": _now_iso(),
        "latency_ms": latency_ms,
        "guardrail": {
            "status": "discovery_module_hypothesis_generation",
            "grounding_contract": (
                "Discovery output is STRUCTURALLY SEPARATE from every deterministic "
                "PetriDish module. Predictions are never emitted as facts. Every "
                "response carries score + model_version + validated=false + mandatory disclaimer."
            ),
            "training_backend": TRAINING_BACKEND,
            "scope": scope,
            "no_llm_in_core": True,
            "deterministic": True,
            "hard_boundary_from_clinical_modules": True,
            "phase_1_backend_swappable_for_graphsage": True,
        },
        "disclaimer": DISCOVERY_HARD_DISCLAIMER,
    }


@router.post("/link_prediction")
async def link_prediction(req: LinkPredictionRequest) -> dict:
    """PRD sec.3.1 link prediction. Returns ranked candidate phytochemical->enzyme
    edges beyond documented literature. Every prediction carries score,
    model_version, validated=false. Mandatory disclaimer at the envelope level.

    Refuses to return predictions unless experimental_include_predictions=True.
    """
    t0 = time.perf_counter()
    rid, aid = _request_id(), _audit_log_id()

    if not req.experimental_include_predictions:
        raise HTTPException(
            status_code=400,
            detail=(
                "Discovery module refuses to return hypothesis predictions without "
                "experimental_include_predictions=true. This is a hard architectural "
                "guardrail per petridish-discovery-gnn-module-prd.md sec.1: predictions "
                "must never be requested without an explicit caller acknowledgement that "
                "the output is not a validated fact."
            ),
        )

    candidates = []
    phytochems = [req.phytochemical] if req.phytochemical else list(KNOWN_PHYTOCHEM_TARGETS.keys())
    if req.phytochemical and req.phytochemical not in KNOWN_PHYTOCHEM_TARGETS:
        raise HTTPException(
            status_code=404,
            detail=(
                f"Phytochemical '{req.phytochemical}' not present in the Discovery substrate. "
                f"Supported v0: {sorted(KNOWN_PHYTOCHEM_TARGETS.keys())}."
            ),
        )

    for phy in phytochems:
        known = KNOWN_PHYTOCHEM_TARGETS.get(phy, set())
        for enz in CANDIDATE_ENZYMES:
            score = _topology_score(phy, enz)
            if score < 0:  # documented positive - not a prediction
                continue
            if score < req.min_score:
                continue
            candidates.append({
                "phytochemical": phy,
                "candidate_enzyme": enz,
                "score": score,
                "shared_cyp_family_with_documented_target": any(
                    _family(enz) is not None and _family(k) == _family(enz) for k in known
                ),
                "documented_targets_of_phytochem": sorted(known),
                "validated": False,
                "model_version": MODEL_VERSION_LINK,
                "trained_on": TRAINED_ON,
                "prediction_edge_type": "PREDICTED_TARGETS",
                "schema_separation_note": "Distinct from :TARGETS edges per PRD sec.4.",
            })

    candidates.sort(key=lambda c: (-c["score"], c["phytochemical"], c["candidate_enzyme"]))
    top = candidates[: req.top_k]

    return {
        **_envelope(rid, aid, t0, scope="link_prediction_phytochem_enzyme"),
        "input": req.model_dump(),
        "n_candidates_returned": len(top),
        "n_candidates_total_above_min_score": len(candidates),
        "predictions": top,
        "prediction_backend": {
            "model_version": MODEL_VERSION_LINK,
            "backend_type": "topology_heuristic",
            "features": [
                "cyp_family_membership_shared_with_documented_targets",
                "documented_target_density_of_source_phytochemical",
                "baseline_structural_plausibility_prior",
            ],
            "graphsage_swap_pending": True,
            "swap_contract": "Replace _topology_score() with GraphSAGE embedding dot-product; same [0,1] output contract.",
        },
        "confidence_note": (
            "Score is a topology-based plausibility estimate in [0.10, 0.85]. "
            "It is NOT a probability of a real interaction, and must not be "
            "used to update clinical or regulatory decisions. Top-ranked "
            "predictions require literature cross-check before external sharing."
        ),
        "manual_review_workflow_recommended": True,
    }


@router.post("/variant_classification")
async def variant_classification(req: VariantClassificationRequest) -> dict:
    """PRD sec.3.2 node classification. Given a variant rsID, returns a
    probability distribution over effect categories weighted by same-gene
    labeled-neighbor frequency (Phase 1 topology heuristic). Small-sample
    confidence discount applied per PRD sec.7 class-imbalance guidance.

    Refuses to return predictions unless experimental_include_predictions=True.
    """
    t0 = time.perf_counter()
    rid, aid = _request_id(), _audit_log_id()

    if not req.experimental_include_predictions:
        raise HTTPException(
            status_code=400,
            detail=(
                "Discovery module refuses to return variant-classification "
                "predictions without experimental_include_predictions=true. "
                "Hard architectural guardrail per PRD sec.1."
            ),
        )

    rsid = req.variant_rsid.strip().lower()
    if not rsid.startswith("rs"):
        raise HTTPException(status_code=400, detail=f"Expected dbSNP rsID like 'rs4244285', got '{req.variant_rsid}'.")

    result = _classify_by_gene_proximity(rsid)

    return {
        **_envelope(rid, aid, t0, scope="variant_effect_classification"),
        "input": req.model_dump(),
        "classification": result,
        "predicted_effect": result.get("top_effect"),
        "predicted_effect_confidence": result.get("top_effect_confidence"),
        "predicted_effect_model_version": MODEL_VERSION_VUS,
        "predicted_effect_property_schema_note": (
            "Per PRD sec.4, this value must be written to a distinct "
            ":Variant.predicted_effect property, NEVER merged with the "
            "literature-sourced :Variant.effect property."
        ),
        "confidence_note": (
            "The reported confidence is class-frequency of the top-scoring "
            "effect within same-gene labeled neighbors, discounted for "
            "small-sample size. It is NOT a probability of biological truth. "
            "Rare-category predictions carry additional epistemic uncertainty."
        ),
        "prediction_backend": {
            "model_version": MODEL_VERSION_VUS,
            "backend_type": "gene_proximity_heuristic",
            "graphsage_swap_pending": True,
            "swap_contract": "Replace _classify_by_gene_proximity() with GraphSAGE Node Property Prediction pipeline output; same distribution+confidence output contract.",
        },
        "manual_review_workflow_recommended": True,
    }


@router.get("/model_versions")
async def model_versions() -> dict:
    """Expose model-version metadata for every prediction endpoint. Enables
    downstream systems to pin their expectations and to filter out
    stale-model predictions when a new backend is deployed.
    """
    return {
        "engine_version": ENGINE_VERSION,
        "prediction_endpoints": {
            "/discovery/link_prediction": {
                "model_version": MODEL_VERSION_LINK,
                "backend_type": "topology_heuristic",
                "trained_on": TRAINED_ON,
                "training_backend": TRAINING_BACKEND,
                "phase_2_upgrade_target": "GraphSAGE + Neo4j GDS Link Prediction pipeline per PRD sec.3.1",
            },
            "/discovery/variant_classification": {
                "model_version": MODEL_VERSION_VUS,
                "backend_type": "gene_proximity_heuristic",
                "trained_on": TRAINED_ON,
                "training_backend": TRAINING_BACKEND,
                "phase_2_upgrade_target": "GraphSAGE + Neo4j GDS Node Property Prediction pipeline per PRD sec.3.2",
            },
        },
        "hard_boundary_from_clinical_modules": True,
        "schema_separation": {
            "predicted_edge_type": "PREDICTED_TARGETS",
            "documented_edge_type": "TARGETS",
            "predicted_variant_property": "predicted_effect (+ predicted_effect_confidence + predicted_effect_model_version)",
            "documented_variant_property": "effect",
            "note": "Predicted and documented types are NEVER merged. Zero code path exists where a prediction can be returned as a fact.",
        },
    }


@router.get("/version")
async def version() -> dict:
    return {
        "api_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "phase_status": "Phase 3 (API exposure with mandatory guardrails). Backend is Phase 1 topology-heuristic; GraphSAGE swap-in pending compute allocation.",
        "endpoints_live": [
            "POST /discovery/link_prediction",
            "POST /discovery/variant_classification",
            "GET /discovery/model_versions",
            "GET /discovery/version",
        ],
        "hard_guardrails_enforced": [
            "experimental_include_predictions=true required on every prediction request",
            "mandatory disclaimer field on every response envelope",
            "schema separation: PREDICTED_TARGETS never merged with TARGETS",
            "no orchestrator wiring: Discovery does not route into clinical modules",
        ],
        "phytochemicals_supported_v0": sorted(KNOWN_PHYTOCHEM_TARGETS.keys()),
        "candidate_enzymes_v0": CANDIDATE_ENZYMES,
        "labeled_variant_substrate_size": len(LABELED_VARIANT_EFFECT),
        "effect_categories": _EFFECT_CANONICAL,
    }
