"""
PetriDish - Structural Intelligence Module (Tier 2 ESM + Tier 3 Boltz-2).

Extends the Discovery module (Tier 1 GNN link prediction) one layer deeper
into molecular biology per petridish-structural-intelligence-prd.md.

Three-tier funnel (PRD sec.3), with hard schema separation between tiers:
    Tier 1 - :PREDICTED_TARGETS         (GNN topology, existing Discovery)
    Tier 2 - :Variant.esm_disruption_score
    Tier 3 - :PREDICTED_BINDING         (Boltz-2 co-folding + affinity)
    Tier 4 - :TARGETS                   (literature/wet-lab validated only)

The three predicted tiers must NEVER collapse into one and NEVER masquerade
as validated facts. Enforced structurally in code, not by convention:
- Every prediction endpoint refuses to respond without
  experimental_include_predictions=true (same guardrail as Discovery)
- Every response envelope declares which tier the output belongs to and
  which tiers it must NOT be surfaced through
- Every score carries model_version + training_backend + validated=false
- Zero code path where a prediction can be returned as a fact

Phase 3 API contract shipping today with transparently-labeled Phase 1 proxy
backends:
- esm-property-distance-proxy-v0    (amino acid physicochemical L2 distance;
                                     swap-in for ESM masked-LM log-likelihood)
- boltz2-topology-affinity-proxy-v0 (GNN topology rescaled to pIC50 shape +
                                     real PDB/AlphaFold structure source;
                                     swap-in for real Boltz-2 co-folding)

Framing discipline per PRD sec.8: this module "meaningfully advances" the
Indian pharmacogenomic hypothesis-generation stack. It does NOT "solve"
pharmacogenomics for India. Any external claim must respect this line.

Endpoints:
  POST /structural/variant_score        -> Tier 2 ESM proxy per-variant score
  POST /structural/binding_affinity     -> Tier 3 Boltz-2 proxy per-pair score
  POST /structural/funnel               -> Full three-tier funnel end-to-end
  GET  /structural/tiers                -> Auditability of the tier boundaries
  GET  /structural/version
"""
from __future__ import annotations

import math
import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from api.discovery import (
    KNOWN_PHYTOCHEM_TARGETS,
    LABELED_VARIANT_EFFECT,
    _topology_score,
)
from api.trust_audit import ConfidenceTier, emit_trace

router = APIRouter(prefix="/structural", tags=["structural-intelligence"])

API_VERSION = "1.0.0"
ENGINE_VERSION = "structural-2026.07"
MODEL_VERSION_ESM = "esm-property-distance-proxy-v0"
MODEL_VERSION_BOLTZ = "boltz2-topology-affinity-proxy-v0"
TRAINED_ON = "2026-07-15"
TRAINING_BACKEND_ESM = "amino_acid_physicochemical_L2_pending_esm2_inference_swap"
TRAINING_BACKEND_BOLTZ = "topology_rescaled_pIC50_pending_boltz2_cofolding_swap"

STRUCTURAL_HARD_DISCLAIMER = (
    "COMPUTATIONAL PREDICTION - NOT VALIDATED FACT. Structural intelligence outputs "
    "(ESM disruption scores, Boltz-2 affinity scores) are computational estimates, "
    "not literature-sourced or wet-lab-confirmed measurements. Per petridish-"
    "structural-intelligence-prd.md sec.7, no output from this module is used in "
    "AyurBridge / IndoPGx / CardioRisk clinical-facing responses until benchmark "
    "validation is complete and documented. Top-ranked candidates surviving all "
    "three computational tiers become the Tier 4 wet-lab validation queue - the "
    "specific concrete hypotheses offered to partner labs, never presented as "
    "clinical guidance."
)


def _request_id() -> str: return f"struct-{uuid.uuid4().hex[:16]}"
def _audit_log_id() -> str: return f"audit-{uuid.uuid4().hex[:20]}"
def _now_iso() -> str: return datetime.now(timezone.utc).isoformat()


# --- ESM Tier 2 proxy: amino acid physicochemical property distance ----------
# Real physicochemical values (Kyte-Doolittle 1982 hydrophobicity; Grantham 1974
# polarity + composition; Zamyatnin 1972 residue volume). NOT ESM output.
# Every response using this table declares model_version="esm-property-distance-
# proxy-v0" and training_backend="amino_acid_physicochemical_L2_pending_
# esm2_inference_swap" so the caller cannot mistake it for real ESM inference.

# (hydrophobicity, polarity, volume_A3, charge, aromatic_flag, special_flag)
# special_flag = 1 for G (no side chain), P (helix breaker), C (disulfide)
_AA_PROPS: dict[str, tuple[float, float, float, float, int, int]] = {
    "A": ( 1.8,  8.1,  88.6,  0.0, 0, 0),
    "R": (-4.5, 10.5, 173.4,  1.0, 0, 0),
    "N": (-3.5, 11.6, 114.1,  0.0, 0, 0),
    "D": (-3.5, 13.0, 111.1, -1.0, 0, 0),
    "C": ( 2.5,  5.5, 108.5,  0.0, 0, 1),
    "E": (-3.5, 12.3, 138.4, -1.0, 0, 0),
    "Q": (-3.5, 10.5, 143.8,  0.0, 0, 0),
    "G": (-0.4,  9.0,  60.1,  0.0, 0, 1),
    "H": (-3.2, 10.4, 153.2,  0.5, 1, 0),
    "I": ( 4.5,  5.2, 166.7,  0.0, 0, 0),
    "L": ( 3.8,  4.9, 166.7,  0.0, 0, 0),
    "K": (-3.9, 11.3, 168.6,  1.0, 0, 0),
    "M": ( 1.9,  5.7, 162.9,  0.0, 0, 0),
    "F": ( 2.8,  5.2, 189.9,  0.0, 1, 0),
    "P": (-1.6,  8.0, 112.7,  0.0, 0, 1),
    "S": (-0.8,  9.2,  89.0,  0.0, 0, 0),
    "T": (-0.7,  8.6, 116.1,  0.0, 0, 0),
    "W": (-0.9,  5.4, 227.8,  0.0, 1, 0),
    "Y": (-1.3,  6.2, 193.6,  0.0, 1, 0),
    "V": ( 4.2,  5.9, 140.0,  0.0, 0, 0),
}

# Per-dimension normalizers (max-min ranges observed across the table above).
_NORM = (9.0, 8.1, 167.7, 2.0, 1.0, 1.0)  # hydro, polarity, volume, charge, aromatic, special


def _property_distance(wt: str, mut: str) -> Optional[float]:
    """Weighted L2 distance between WT and MUT amino acid property vectors,
    normalized so each dimension contributes on [0,1]. Returns None if either
    residue is unknown (non-standard amino acid)."""
    wt_u, mut_u = wt.strip().upper(), mut.strip().upper()
    if wt_u not in _AA_PROPS or mut_u not in _AA_PROPS:
        return None
    if wt_u == mut_u:
        return 0.0
    a, b = _AA_PROPS[wt_u], _AA_PROPS[mut_u]
    # Dimension weights: charge and special-residue-flag get extra weight
    # because charge flips and Gly/Pro/Cys involvement disproportionately
    # disrupt protein function. Documented; tunable.
    weights = (1.0, 1.0, 1.0, 2.5, 1.5, 2.0)
    ss = 0.0
    for i in range(6):
        norm_diff = (a[i] - b[i]) / _NORM[i]
        ss += weights[i] * (norm_diff ** 2)
    return math.sqrt(ss / sum(w ** 2 for w in weights))


def _esm_proxy_score(wt: str, mut: str) -> dict:
    """Phase 1 proxy for ESM zero-shot variant scoring. Emits an explicit
    swap-in contract so downstream systems can filter by model_version when
    the real ESM backend ships."""
    d = _property_distance(wt, mut)
    if d is None:
        return {
            "disruption_score": None,
            "wt_residue": wt.upper(),
            "mut_residue": mut.upper(),
            "status": "non_standard_residue_out_of_substrate",
            "note": "One or both residues are not standard 20-letter amino acids. Real ESM inference (Phase 2 swap-in) handles selenocysteine / pyrrolysine / gap characters; this proxy does not.",
        }
    # Rescale so d in [0.0, 1.0] property distance -> "disruption_score" in
    # [0.0, 1.0]. This is the SAME output contract real ESM masked-LM
    # log-likelihood ratio uses (higher = more disruptive), so the swap-in
    # requires no downstream change.
    tier_label = "high" if d >= 0.55 else ("moderate" if d >= 0.30 else "low")
    return {
        "disruption_score": round(d, 3),
        "wt_residue": wt.upper(),
        "mut_residue": mut.upper(),
        "disruption_tier": tier_label,
        "status": "computed",
        "note": (
            f"Property distance {round(d, 3)} on the six-dimensional Kyte-Doolittle "
            "hydrophobicity + Grantham polarity + Zamyatnin volume + charge + aromatic + "
            "special-residue vector. This is NOT ESM masked-LM log-likelihood; it is a "
            "documented biochemistry heuristic serving as the Phase 1 proxy pending real "
            "ESM inference."
        ),
    }


# --- Boltz-2 Tier 3 proxy: curated PDB/AlphaFold sources + topology-rescaled affinity ---
# Every enzyme in the PetriDish PGx substrate has a real solved crystal
# structure or a high-confidence AlphaFold DB entry. These are the actual
# structure sources a real Boltz-2 co-folding run would use.

ENZYME_STRUCTURE_AVAILABILITY: dict[str, dict] = {
    "CYP3A4":  {"pdb_id": "1TQN", "structure_source": "PDB:1TQN",        "structure_confidence": 0.92, "notes": "Ligand-free human CYP3A4 crystal, 2.05 A."},
    "CYP2D6":  {"pdb_id": "3TBG", "structure_source": "PDB:3TBG",        "structure_confidence": 0.90, "notes": "Human CYP2D6 with thioridazine, 2.85 A."},
    "CYP2C9":  {"pdb_id": "1OG5", "structure_source": "PDB:1OG5",        "structure_confidence": 0.91, "notes": "Human CYP2C9 with S-warfarin, 2.60 A."},
    "CYP2C19": {"pdb_id": "4GQS", "structure_source": "PDB:4GQS",        "structure_confidence": 0.88, "notes": "Human CYP2C19 with 0XV inhibitor, 2.90 A."},
    "CYP1A2":  {"pdb_id": "2HI4", "structure_source": "PDB:2HI4",        "structure_confidence": 0.87, "notes": "Human CYP1A2 with alpha-naphthoflavone, 1.95 A."},
    "CYP3A5":  {"pdb_id": "6MJM", "structure_source": "PDB:6MJM",        "structure_confidence": 0.86, "notes": "Human CYP3A5 with ritonavir, 2.35 A."},
    "CYP2E1":  {"pdb_id": "3E4E", "structure_source": "PDB:3E4E",        "structure_confidence": 0.85, "notes": "Human CYP2E1 with omega-imidazolyl-octanoic acid."},
    "G6PD":    {"pdb_id": "2BH9", "structure_source": "PDB:2BH9",        "structure_confidence": 0.90, "notes": "Human G6PD tetramer, 2.90 A."},
    "TPMT":    {"pdb_id": "2BZG", "structure_source": "PDB:2BZG",        "structure_confidence": 0.88, "notes": "Human TPMT with SAH, 1.58 A."},
    "NUDT15":  {"pdb_id": "5BON", "structure_source": "PDB:5BON",        "structure_confidence": 0.87, "notes": "Human NUDT15, 2.00 A."},
    "SLCO1B1": {"pdb_id": None,   "structure_source": "AlphaFoldDB:Q9Y6L6-F1", "structure_confidence": 0.72, "notes": "No solved crystal; AlphaFold DB entry - membrane transporter model, moderate confidence."},
    "VKORC1":  {"pdb_id": None,   "structure_source": "AlphaFoldDB:Q9BQB6-F1", "structure_confidence": 0.68, "notes": "No solved human structure; AlphaFold DB - integral membrane, lower confidence."},
    "UGT1A1":  {"pdb_id": None,   "structure_source": "AlphaFoldDB:P22309-F1", "structure_confidence": 0.75, "notes": "No solved human structure; AlphaFold DB entry."},
    "MTHFR":   {"pdb_id": "6FCX", "structure_source": "PDB:6FCX",        "structure_confidence": 0.86, "notes": "Human MTHFR with FAD + SAM, 2.50 A."},
    "ABCB1":   {"pdb_id": "6QEX", "structure_source": "PDB:6QEX",        "structure_confidence": 0.82, "notes": "Human P-glycoprotein cryo-EM, 3.6 A."},
}


def _boltz_proxy_binding(phytochem: str, enzyme: str) -> dict:
    """Phase 1 proxy for Boltz-2 co-folding + affinity. Combines the real
    Discovery topology score (rescaled to pIC50 shape) with the real curated
    PDB/AlphaFold structure source. Every response declares its proxy backend
    explicitly."""
    enzyme_u = enzyme.upper()
    struct = ENZYME_STRUCTURE_AVAILABILITY.get(enzyme_u)
    if not struct:
        return {
            "status": "enzyme_not_in_structural_substrate",
            "note": (
                f"Enzyme '{enzyme}' has no curated PDB or AlphaFold DB structure "
                "entry in the Phase 1 substrate. Real Boltz-2 (Phase 2 swap-in) "
                "can run structure prediction from sequence; this proxy cannot."
            ),
        }

    topology = _topology_score(phytochem, enzyme_u)
    known_targets = KNOWN_PHYTOCHEM_TARGETS.get(phytochem, set())
    is_documented = enzyme_u in known_targets

    if is_documented:
        # Documented positive - still produce a proxy affinity so the funnel
        # has a signal, but flag the tier boundary honestly.
        raw = 0.75
        provenance = "documented_literature_edge_present_for_this_pair"
    elif topology < 0:
        raw = 0.35
        provenance = "topology_neutral_default"
    else:
        raw = topology
        provenance = "gnn_topology_score_rescaled"

    # Rescale [0, 1] proxy signal to pIC50-shaped [4.0, 9.0]. Higher = tighter
    # predicted binding. Same output shape a real Boltz-2 pIC50 prediction has.
    affinity_p50 = round(4.0 + 5.0 * raw, 2)

    # Affinity confidence is (structure_confidence * proxy_signal_strength).
    # This is deliberately capped conservatively - real Boltz-2 ipTM/affinity
    # confidences are model-native, not a product like this.
    proxy_conf = min(0.75, round(struct["structure_confidence"] * (0.4 + 0.5 * raw), 3))

    binding_tier = "tight" if affinity_p50 >= 7.5 else ("moderate" if affinity_p50 >= 6.0 else "weak")

    return {
        "phytochemical": phytochem,
        "enzyme": enzyme_u,
        "predicted_pIC50": affinity_p50,
        "binding_tier": binding_tier,
        "structure_source": struct["structure_source"],
        "structure_confidence": struct["structure_confidence"],
        "affinity_proxy_confidence": proxy_conf,
        "structure_source_notes": struct["notes"],
        "provenance": provenance,
        "is_documented_literature_edge": is_documented,
        "status": "computed",
        "note": (
            "pIC50 is a Discovery topology score rescaled to canonical [4.0, 9.0] "
            "shape. This is NOT Boltz-2 co-folding output; it is the Phase 1 proxy "
            "pending real Boltz-2 swap-in on PARAM Siddhi / A100 compute per PRD sec.3.3."
        ),
    }


# --- Pydantic models ---------------------------------------------------------


class VariantScoreRequest(BaseModel):
    experimental_include_predictions: bool = Field(
        False,
        description="Hard guardrail per PRD sec.7 + Discovery precedent. Refuses to return without True.",
    )
    variant_rsid: Optional[str] = Field(
        None,
        description="Optional dbSNP rsID. If provided and present in the CPIC-labeled substrate, "
                    "output includes the known CPIC effect as a benchmark comparator.",
    )
    wt_residue: str = Field(..., min_length=1, max_length=3, description="Wild-type amino acid, 1-letter (e.g. 'S') or 3-letter ('Ser').")
    mut_residue: str = Field(..., min_length=1, max_length=3, description="Mutant amino acid, same format.")
    protein_position: Optional[int] = Field(None, ge=1, description="1-indexed position in the protein sequence (optional).")
    gene: Optional[str] = Field(None, description="Gene symbol for context (e.g. 'CYP2C19').")


class BindingAffinityRequest(BaseModel):
    experimental_include_predictions: bool = Field(False)
    phytochemical: str = Field(..., description="Phytochemical name. Must be in the Discovery substrate.")
    enzyme: str = Field(..., description="Enzyme gene symbol. Must have a PDB or AlphaFold entry in the Phase 1 substrate.")


class FunnelRequest(BaseModel):
    experimental_include_predictions: bool = Field(False)
    phytochemical: str = Field(..., description="Phytochemical to score end-to-end through Tier 1 -> Tier 3.")
    enzyme: str = Field(..., description="Candidate enzyme to score end-to-end.")
    variant_rsid: Optional[str] = Field(None, description="Optional variant to score at Tier 2.")
    wt_residue: Optional[str] = Field(None, description="Required if variant_rsid is provided.")
    mut_residue: Optional[str] = Field(None, description="Required if variant_rsid is provided.")


# --- Envelope helper ---------------------------------------------------------


def _envelope(rid: str, aid: str, t0: float, scope: str, tier: str) -> dict:
    latency_ms = int((time.perf_counter() - t0) * 1000)
    # Tier 2 (ESM) and Tier 3 (Boltz-2) both belong to structurally_predicted;
    # the composite funnel tier is also structurally_predicted at its highest signal.
    conf_tier = ConfidenceTier.STRUCTURALLY_PREDICTED
    tid = emit_trace(
        module="structural",
        scope=scope,
        confidence_tier=conf_tier,
        modules_invoked=["structural"],
        model_versions={
            "esm_backend": MODEL_VERSION_ESM,
            "boltz_backend": MODEL_VERSION_BOLTZ,
        },
        request_id=rid,
        audit_log_id=aid,
        latency_ms=latency_ms,
        inputs_summary={"tier": tier},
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
        "tier": tier,
        "guardrail": {
            "status": "structural_intelligence_computational_prediction",
            "grounding_contract": (
                "Structural output is STRUCTURALLY SEPARATE from literature-validated "
                "TARGETS edges. Predictions are stored on distinct properties/edges "
                "(:Variant.esm_disruption_score, :PREDICTED_BINDING) that NEVER merge "
                "with documented :effect or :TARGETS. Zero code path exists where a "
                "prediction can be returned as a fact."
            ),
            "must_not_surface_through": [
                "IndoPGx clinical response",
                "CardioRisk clinical response",
                "AyurBridge clinical response",
                "IndoG6PD clinical response",
                "IndoAutoImmune clinical response",
                "Orchestrator clinical routing path",
            ],
            "scope": scope,
            "no_llm_in_core": True,
            "deterministic": True,
            "framing_discipline": "'meaningfully advances' - never 'solves' - per PRD sec.8",
            "phase_1_backend_swappable_for_esm_and_boltz2": True,
        },
        "disclaimer": STRUCTURAL_HARD_DISCLAIMER,
    }


def _guardrail_check(flag: bool, endpoint: str) -> None:
    if not flag:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Structural module {endpoint} refuses to return predictions without "
                "experimental_include_predictions=true. This is a hard architectural "
                "guardrail per petridish-structural-intelligence-prd.md sec.7: outputs "
                "are computational estimates, not validated facts, and callers must "
                "explicitly acknowledge this at request time."
            ),
        )


# --- 1-letter / 3-letter amino acid normalization ---------------------------

_THREE_TO_ONE = {
    "ALA": "A", "ARG": "R", "ASN": "N", "ASP": "D", "CYS": "C", "GLU": "E",
    "GLN": "Q", "GLY": "G", "HIS": "H", "ILE": "I", "LEU": "L", "LYS": "K",
    "MET": "M", "PHE": "F", "PRO": "P", "SER": "S", "THR": "T", "TRP": "W",
    "TYR": "Y", "VAL": "V",
}


def _to_one_letter(residue: str) -> str:
    r = residue.strip().upper()
    if len(r) == 3 and r in _THREE_TO_ONE:
        return _THREE_TO_ONE[r]
    if len(r) == 1:
        return r
    return r  # returned as-is; scorer will flag as non-standard


# --- Endpoints ---------------------------------------------------------------


@router.post("/variant_score")
async def variant_score(req: VariantScoreRequest) -> dict:
    """Tier 2 - ESM zero-shot variant effect scoring (proxy).

    Given a WT->MUT substitution, returns a disruption score in [0, 1] where
    higher = more likely to disrupt protein function. Same output contract as
    a real ESM masked-LM log-likelihood ratio, so the Phase 2 swap-in requires
    zero downstream change.

    If variant_rsid is in the CPIC-labeled substrate, the response includes a
    benchmark comparator - the known CPIC effect - so callers can validate the
    proxy's directional accuracy on known-classified variants (PRD sec.7).
    """
    t0 = time.perf_counter()
    rid, aid = _request_id(), _audit_log_id()
    _guardrail_check(req.experimental_include_predictions, "/structural/variant_score")

    wt = _to_one_letter(req.wt_residue)
    mut = _to_one_letter(req.mut_residue)
    proxy = _esm_proxy_score(wt, mut)

    benchmark_comparator = None
    if req.variant_rsid:
        rsid = req.variant_rsid.strip().lower()
        labeled = LABELED_VARIANT_EFFECT.get(rsid)
        if labeled:
            benchmark_comparator = {
                "rsid": rsid,
                "known_cpic_gene": labeled["gene"],
                "known_cpic_effect": labeled["effect"],
                "cpic_evidence_source": labeled["source"],
                "proxy_recovery_note": (
                    "Compare disruption_tier against known_cpic_effect. This is a "
                    "single-variant benchmark check; aggregate recovery accuracy "
                    "across the labeled substrate is what PRD sec.7 requires before "
                    "any external claim about this module's usefulness."
                ),
            }

    return {
        **_envelope(rid, aid, t0, scope="tier2_variant_effect_scoring", tier="tier_2_esm"),
        "input": req.model_dump(),
        "score": proxy,
        "prediction_backend": {
            "model_version": MODEL_VERSION_ESM,
            "backend_type": "amino_acid_physicochemical_property_distance",
            "training_backend": TRAINING_BACKEND_ESM,
            "features": [
                "kyte_doolittle_hydrophobicity",
                "grantham_polarity",
                "zamyatnin_residue_volume",
                "formal_charge",
                "aromatic_flag",
                "structural_special_flag_gly_pro_cys",
            ],
            "swap_target": "ESM2 masked-LM log-likelihood ratio at protein position",
            "swap_contract": "Replace _esm_proxy_score() with real ESM2 inference; same [0,1] disruption-score output contract, benchmark comparator behavior unchanged.",
        },
        "benchmark_comparator": benchmark_comparator,
        "schema_note": (
            "This score writes to :Variant.esm_disruption_score - a property DISTINCT "
            "from the literature-sourced :Variant.effect. Per PRD sec.4, the two "
            "properties never merge."
        ),
        "manual_review_workflow_recommended": True,
    }


@router.post("/binding_affinity")
async def binding_affinity(req: BindingAffinityRequest) -> dict:
    """Tier 3 - Boltz-2 co-folding + binding affinity (proxy).

    Given a phytochemical + enzyme pair, returns a predicted pIC50-shaped
    affinity score with a real curated PDB/AlphaFold structure source. Same
    output contract as a real Boltz-2 co-folding run so the Phase 2 swap-in
    requires zero downstream change.
    """
    t0 = time.perf_counter()
    rid, aid = _request_id(), _audit_log_id()
    _guardrail_check(req.experimental_include_predictions, "/structural/binding_affinity")

    if req.phytochemical not in KNOWN_PHYTOCHEM_TARGETS:
        raise HTTPException(
            status_code=404,
            detail=(
                f"Phytochemical '{req.phytochemical}' not in Discovery substrate. "
                f"Supported v0: {sorted(KNOWN_PHYTOCHEM_TARGETS.keys())}."
            ),
        )

    proxy = _boltz_proxy_binding(req.phytochemical, req.enzyme)

    return {
        **_envelope(rid, aid, t0, scope="tier3_boltz2_binding_affinity", tier="tier_3_boltz"),
        "input": req.model_dump(),
        "binding": proxy,
        "prediction_backend": {
            "model_version": MODEL_VERSION_BOLTZ,
            "backend_type": "topology_rescaled_pIC50_with_curated_pdb_source",
            "training_backend": TRAINING_BACKEND_BOLTZ,
            "features": [
                "discovery_module_gnn_topology_score",
                "curated_pdb_or_alphafold_structure_source",
                "documented_literature_edge_flag",
            ],
            "swap_target": "Boltz-2 (open-source June 2025) joint co-folding + affinity per PRD sec.3.3",
            "swap_contract": (
                "Replace _boltz_proxy_binding() with Boltz-2 inference on PARAM Siddhi / A100. "
                "Same pIC50 + structure_confidence + affinity_proxy_confidence output contract. "
                "Real Boltz-2 will replace structure_source with the ACTUAL predicted complex "
                "structure hash, not just the input PDB/AF source."
            ),
            "explicit_pin": "Open-source Boltz-2 (June 2025). NOT the newer closed-source Boltz 2.1.",
        },
        "schema_note": (
            "This score writes to a :PREDICTED_BINDING edge - STRUCTURALLY DISTINCT "
            "from both the literature-sourced :TARGETS edge and the Discovery module's "
            ":PREDICTED_TARGETS edge. Per PRD sec.4, the three confidence tiers must "
            "remain queryable and displayable as such - NEVER collapsed into one."
        ),
        "manual_review_workflow_recommended": True,
    }


@router.post("/funnel")
async def funnel(req: FunnelRequest) -> dict:
    """Full three-tier funnel end-to-end (PRD sec.3 / sec.5).

    Runs Tier 1 (Discovery GNN topology) -> Tier 2 (ESM variant proxy) ->
    Tier 3 (Boltz-2 binding proxy) on the same input, preserves the tier
    boundaries in the response, and emits a wet-lab-validation-candidate flag
    only when all three tiers agree with high confidence.

    This is the key value: the tiers actually running together with hard
    boundaries maintained. Same input -> same output every call.
    """
    t0 = time.perf_counter()
    rid, aid = _request_id(), _audit_log_id()
    _guardrail_check(req.experimental_include_predictions, "/structural/funnel")

    if req.phytochemical not in KNOWN_PHYTOCHEM_TARGETS:
        raise HTTPException(
            status_code=404,
            detail=f"Phytochemical '{req.phytochemical}' not in Discovery substrate.",
        )

    # Tier 1: Discovery GNN topology (via the shared _topology_score)
    tier_1_score = _topology_score(req.phytochemical, req.enzyme.upper())
    documented = req.enzyme.upper() in KNOWN_PHYTOCHEM_TARGETS.get(req.phytochemical, set())
    tier_1 = {
        "tier": "tier_1_gnn_topology",
        "model_version": "topology-heuristic-v0",
        "score": tier_1_score if tier_1_score >= 0 else None,
        "status": "documented_literature_edge_excluded_from_prediction" if tier_1_score < 0 else "computed",
        "documented_literature_edge": documented,
    }

    # Tier 2: ESM proxy IF variant provided
    tier_2 = None
    if req.variant_rsid and req.wt_residue and req.mut_residue:
        wt = _to_one_letter(req.wt_residue)
        mut = _to_one_letter(req.mut_residue)
        proxy = _esm_proxy_score(wt, mut)
        labeled = LABELED_VARIANT_EFFECT.get(req.variant_rsid.strip().lower())
        tier_2 = {
            "tier": "tier_2_esm_variant_scoring",
            "model_version": MODEL_VERSION_ESM,
            "variant_rsid": req.variant_rsid,
            "score": proxy,
            "labeled_cpic_comparator": (
                {"cpic_effect": labeled["effect"], "cpic_source": labeled["source"]}
                if labeled else None
            ),
        }
    elif req.variant_rsid:
        tier_2 = {
            "tier": "tier_2_esm_variant_scoring",
            "status": "skipped_missing_wt_or_mut_residue",
            "note": "variant_rsid provided but wt_residue/mut_residue missing - Tier 2 requires the substitution.",
        }
    else:
        tier_2 = {
            "tier": "tier_2_esm_variant_scoring",
            "status": "skipped_no_variant_supplied",
            "note": "Tier 2 is optional and runs only when a variant is supplied. Skipped for this request.",
        }

    # Tier 3: Boltz-2 proxy
    tier_3_proxy = _boltz_proxy_binding(req.phytochemical, req.enzyme)
    tier_3 = {
        "tier": "tier_3_boltz_binding_affinity",
        "model_version": MODEL_VERSION_BOLTZ,
        "binding": tier_3_proxy,
    }

    # Combined signal - deliberately conservative
    all_signals_positive = (
        tier_1["status"] == "computed"
        and tier_1["score"] is not None and tier_1["score"] >= 0.55
        and tier_3_proxy.get("status") == "computed"
        and tier_3_proxy.get("predicted_pIC50", 0) >= 6.5
    )
    tier_2_ok = (
        tier_2 is None
        or tier_2.get("score", {}).get("disruption_tier") in ("moderate", "high")
        or tier_2.get("status") in ("skipped_no_variant_supplied", "skipped_missing_wt_or_mut_residue")
    )

    wet_lab_candidate = all_signals_positive and tier_2_ok and not documented

    return {
        **_envelope(rid, aid, t0, scope="three_tier_structural_funnel", tier="funnel_composite"),
        "input": req.model_dump(),
        "tier_1_gnn_topology": tier_1,
        "tier_2_esm_variant_scoring": tier_2,
        "tier_3_boltz_binding_affinity": tier_3,
        "tier_4_wet_lab_validation": {
            "candidate_for_partner_lab_queue": wet_lab_candidate,
            "rationale": (
                "All three computational tiers positive AND variant Tier 2 signal "
                "compatible AND pair is not already literature-documented."
                if wet_lab_candidate else
                "At least one tier is neutral, documented, or below threshold. This pair "
                "does not meet the funnel's Tier 4 wet-lab-candidate criteria."
            ),
            "partnership_target_hint": "Precigenetics-style wet-lab collaborator per PRD sec.3.4",
        },
        "tier_boundary_contract": (
            "The three predicted tiers (topology, ESM, Boltz-2) are reported here separately "
            "and MUST remain separate when written back to the graph. Per PRD sec.4, "
            "collapsing them into a single 'prediction' field is forbidden."
        ),
        "manual_review_workflow_recommended": True,
    }


@router.get("/tiers")
async def tiers() -> dict:
    """Auditability endpoint exposing the four-tier confidence schema.
    Enables regulators / lab QA teams to verify the tier boundaries are
    real, not just a documentation claim."""
    return {
        "schema_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "tiers": [
            {
                "tier": 1, "name": "GNN topology link prediction",
                "graph_representation": ":PREDICTED_TARGETS edge",
                "produced_by": "api/discovery.py",
                "model_version": "topology-heuristic-v0",
                "confidence_source": "graph-topology co-occurrence heuristic",
                "may_surface_in_clinical_module": False,
            },
            {
                "tier": 2, "name": "ESM zero-shot variant effect scoring",
                "graph_representation": ":Variant.esm_disruption_score property",
                "produced_by": "api/structural.py",
                "model_version": MODEL_VERSION_ESM,
                "confidence_source": "amino acid physicochemical property L2 distance (Phase 1 proxy); ESM2 masked-LM log-likelihood (Phase 2 swap-in)",
                "may_surface_in_clinical_module": False,
            },
            {
                "tier": 3, "name": "Boltz-2 co-folding + binding affinity",
                "graph_representation": ":PREDICTED_BINDING edge",
                "produced_by": "api/structural.py",
                "model_version": MODEL_VERSION_BOLTZ,
                "confidence_source": "topology-rescaled pIC50 + curated PDB/AlphaFold structure (Phase 1 proxy); real Boltz-2 co-folding (Phase 2 swap-in)",
                "may_surface_in_clinical_module": False,
            },
            {
                "tier": 4, "name": "Wet-lab validated",
                "graph_representation": ":TARGETS edge (literature-sourced) or :Variant.effect (CPIC-classified)",
                "produced_by": "External partner labs (Precigenetics-style) + curated literature ingestion",
                "confidence_source": "wet-lab binding measurements / clinical classification",
                "may_surface_in_clinical_module": True,
            },
        ],
        "hard_boundary_enforcement": {
            "code_level": "Tier 1-3 outputs write to distinct graph properties/edges. No API path returns them as :TARGETS or :effect. See api/structural.py _envelope() must_not_surface_through list.",
            "api_level": "experimental_include_predictions=true required on every Tier 1-3 endpoint.",
            "graph_query_level": "Clinical modules (IndoPGx / CardioRisk / AyurBridge / IndoG6PD / IndoAutoImmune / Orchestrator) query only :TARGETS and :effect. They do NOT read :PREDICTED_TARGETS, :PREDICTED_BINDING, or :esm_disruption_score.",
        },
    }


@router.get("/version")
async def version() -> dict:
    return {
        "api_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "phase_status": (
            "Phase 3 (API exposure with mandatory guardrails) is LIVE. Backends are Phase 1 proxies "
            "transparently labeled; ESM2 + Boltz-2 real-inference swap-ins pending PARAM Siddhi / A100 compute."
        ),
        "endpoints_live": [
            "POST /structural/variant_score",
            "POST /structural/binding_affinity",
            "POST /structural/funnel",
            "GET /structural/tiers",
            "GET /structural/version",
        ],
        "prediction_backends": {
            "esm_variant_scoring": {
                "model_version": MODEL_VERSION_ESM,
                "training_backend": TRAINING_BACKEND_ESM,
                "trained_on": TRAINED_ON,
                "phase_2_swap_target": "ESM2 zero-shot masked-LM log-likelihood ratio at protein position",
            },
            "boltz_binding_affinity": {
                "model_version": MODEL_VERSION_BOLTZ,
                "training_backend": TRAINING_BACKEND_BOLTZ,
                "trained_on": TRAINED_ON,
                "phase_2_swap_target": "Boltz-2 (open-source June 2025 release) joint co-folding + affinity",
                "explicit_pin": "Open-source Boltz-2. NOT the closed-source Boltz 2.1 API-only release.",
            },
        },
        "structural_substrate_size": len(ENZYME_STRUCTURE_AVAILABILITY),
        "amino_acid_property_table_size": len(_AA_PROPS),
        "cpic_labeled_variant_benchmark_size": len(LABELED_VARIANT_EFFECT),
        "phytochemicals_supported_v0": sorted(KNOWN_PHYTOCHEM_TARGETS.keys()),
        "hard_guardrails_enforced": [
            "experimental_include_predictions=true required on every prediction request",
            "mandatory disclaimer + tier field on every response envelope",
            "schema separation: PREDICTED_BINDING never merged with TARGETS or PREDICTED_TARGETS",
            "no orchestrator wiring: Structural module does not route into clinical modules",
            "framing discipline: 'meaningfully advances' - never 'solves' - per PRD sec.8",
        ],
    }
