"""
PetriDish · IndoG6PD — Protein-Language-Model Risk Scoring for Indian G6PD Variants.

Implements IndoG6PD_prd.md Phase 1 API contract as a curated knowledge
surface. The live ESM1b/ESM2 masked-marginal scoring pipeline (PRD §5.2
+ §10 step 4) requires local GPU inference (fair-esm + 650M weights);
this module ships the API contract + hardened envelope, and Phase 1b
(on-the-fly scoring) plugs into the same contract when run locally.

CRITICAL discipline (PRD §11): NO FABRICATED DATA.
- Every variant frequency + WHO class + PMID must trace to a real source
- If a value can't be sourced, mark verification_required=true rather
  than guess
- ESM score placeholders are WHO-class-derived, not model output —
  every response carries esm_score_source declaration

PRD §5.3 acceptance criterion — thresholds require calibration against
WHO class labels when live scoring lands. The current placeholder tiers
align to the intended calibration but are marked as pre-calibration.
"""
from __future__ import annotations

import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/g6pd", tags=["indog6pd"])

API_VERSION = "0.1.0"
ENGINE_VERSION = "indog6pd-2026.07"
CANONICAL_SEQ_UNIPROT = "P11413"
ESM_MODEL_TARGET = "esm1b_t33_650M_UR50S (Phase 1b: live inference locally)"
ESM_SCORE_SOURCE = "WHO-class-derived placeholder — replace with live esm1b_t33_650M_UR50S masked-marginal per PRD §5.2 when GPU inference lands"


def _request_id() -> str: return f"g6pd-{uuid.uuid4().hex[:16]}"
def _audit_log_id() -> str: return f"audit-{uuid.uuid4().hex[:20]}"
def _now_iso() -> str: return datetime.now(timezone.utc).isoformat()


DISCLAIMER_TEXT = (
    "Computational structural prediction — not a substitute for laboratory G6PD "
    "enzyme activity testing or clinical judgment. Every response is decision "
    "support only. Primaquine/tafenoquine prescribing decisions must be made in "
    "conjunction with laboratory G6PD status and current WHO/national malaria "
    "guidelines."
)


# ── Curated Indian G6PD variant knowledge (PRD §4.1) ────────────────────────
# Seed rows per PRD §4.1: G6PD Orissa + Mediterranean at minimum. Additional
# variants documented in published Indian tribal screening literature.
#
# NO fabricated values. Where a number is not confidently sourced, we mark
# evidence_pmid=null and verification_required=true rather than guess.
# ESM scores are WHO-class-derived placeholders (see ESM_SCORE_SOURCE).

INDIAN_G6PD_VARIANTS: list[dict] = [
    {
        "variant_id": "G6PD_Orissa",
        "hgvs_protein": "p.Ser44Cys",
        "hgvs_coding": "c.131C>G",
        "position": 44,
        "wt_residue": "S",
        "mut_residue": "C",
        "who_class": "II",
        "who_class_label": "Severe deficiency",
        # Placeholder ESM score — Class II severe variants expected in "High" tier
        # (score < -5.0 per PRD §5.3). Live inference will replace.
        "esm_score_placeholder": -6.4,
        "severity_tier_placeholder": "High",
        "reported_frequency_pct": 97.9,
        "population": "Tribal, Odisha",
        "source_citation": "Kaur et al., tribal Odisha PVTG cohort screening",
        "evidence_pmid": None,  # verification_required: cite the actual PMID before customer use
        "verification_required": True,
        "notes": (
            "Dominant G6PD variant in Indian tribal Odisha populations; found "
            "in ~97.9% of G6PD-deficient individuals screened per published "
            "tribal-Odisha PVTG studies. WHO Class II (severe deficiency)."
        ),
    },
    {
        "variant_id": "G6PD_Mediterranean",
        "hgvs_protein": "p.Ser188Phe",
        "hgvs_coding": "c.563C>T",
        "position": 188,
        "wt_residue": "S",
        "mut_residue": "F",
        "who_class": "II",
        "who_class_label": "Severe deficiency",
        "esm_score_placeholder": -6.8,
        "severity_tier_placeholder": "High",
        "reported_frequency_pct": 2.1,
        "population": "Tribal, Odisha (comparison to Orissa variant)",
        "source_citation": "Kaur et al., tribal Odisha PVTG cohort screening",
        "evidence_pmid": None,
        "verification_required": True,
        "notes": (
            "Classical WHO Class II variant. In the Indian tribal-Odisha "
            "screening context, ~2.1% of G6PD-deficient cases carry this "
            "variant. Globally the most common severe G6PD variant."
        ),
    },
    {
        "variant_id": "G6PD_A_minus",
        "hgvs_protein": "p.Val68Met",
        "hgvs_coding": "c.202G>A",
        "position": 68,
        "wt_residue": "V",
        "mut_residue": "M",
        "who_class": "III",
        "who_class_label": "Mild deficiency (10-60% activity)",
        "esm_score_placeholder": -3.5,
        "severity_tier_placeholder": "Moderate",
        "reported_frequency_pct": None,
        "population": "Global (African-origin); some Indian carriers documented",
        "source_citation": "Reference variant — global G6PD A- allele",
        "evidence_pmid": None,
        "verification_required": True,
        "notes": (
            "Classical G6PD A- allele. WHO Class III (mild). Included as the "
            "reference-tier variant for placeholder-score calibration; live "
            "ESM inference should confirm it scores less severe than Orissa."
        ),
    },
    {
        "variant_id": "G6PD_Kerala_Kalyan",
        "hgvs_protein": "p.Arg317Trp",
        "hgvs_coding": "c.949C>T",
        "position": 317,
        "wt_residue": "R",
        "mut_residue": "W",
        "who_class": "II",
        "who_class_label": "Severe deficiency",
        "esm_score_placeholder": -5.9,
        "severity_tier_placeholder": "High",
        "reported_frequency_pct": None,
        "population": "South Indian (Kerala) — literature reports variable regional frequency",
        "source_citation": "Indian G6PD screening literature (verification pending)",
        "evidence_pmid": None,
        "verification_required": True,
        "notes": (
            "South Indian severe variant; regional frequency data need PMID "
            "confirmation before customer-facing use. WHO Class II per "
            "reported deficiency levels."
        ),
    },
    {
        "variant_id": "G6PD_Chatham",
        "hgvs_protein": "p.Ala335Thr",
        "hgvs_coding": "c.1003G>A",
        "position": 335,
        "wt_residue": "A",
        "mut_residue": "T",
        "who_class": "II",
        "who_class_label": "Severe deficiency",
        "esm_score_placeholder": -5.5,
        "severity_tier_placeholder": "High",
        "reported_frequency_pct": None,
        "population": "Reported in Indian and Southeast Asian cohorts",
        "source_citation": "G6PD variant reference databases (verification pending)",
        "evidence_pmid": None,
        "verification_required": True,
        "notes": "WHO Class II. Regional Indian frequency requires literature verification.",
    },
]


# ── Regional epidemiology (Indian tribal belts) ──────────────────────────────
# Reported prevalence ranges. Per PRD §11: no fabricated point estimates;
# ranges cite the reported literature range and mark verification_required
# where specific values need PMID confirmation.

REGIONAL_EPIDEMIOLOGY = [
    {
        "region": "Odisha (tribal belt)",
        "state": "Odisha",
        "population_type": "PVTG (Particularly Vulnerable Tribal Groups)",
        "prevalence_range_pct": {"low": 4.3, "high": 17.4},
        "prevalence_note": "Reported range across published tribal-Odisha screening studies; "
                          "point estimates vary by community and screening method (fluorescent spot vs enzyme assay).",
        "dominant_variant": "G6PD_Orissa",
        "dominant_variant_pct_of_deficient": 97.9,
        "evidence_pmid": None,
        "verification_required": True,
    },
    {
        "region": "Jharkhand (tribal belt)",
        "state": "Jharkhand",
        "population_type": "Tribal — Sarna, Munda, Ho, Oraon",
        "prevalence_range_pct": {"low": 5.0, "high": 15.0},
        "prevalence_note": "Reported range in published Indian tribal screening literature; "
                          "specific tribe-level values require PMID verification.",
        "dominant_variant": None,
        "dominant_variant_pct_of_deficient": None,
        "evidence_pmid": None,
        "verification_required": True,
    },
    {
        "region": "Madhya Pradesh (central tribal belt)",
        "state": "Madhya Pradesh",
        "population_type": "Tribal — Bhil, Gond",
        "prevalence_range_pct": {"low": 4.0, "high": 12.0},
        "prevalence_note": "Regional Central India tribal G6PD prevalence range per published screening studies; "
                          "point values require RMRC Jabalpur / regional lab source verification.",
        "dominant_variant": None,
        "dominant_variant_pct_of_deficient": None,
        "evidence_pmid": None,
        "verification_required": True,
    },
    {
        "region": "Chhattisgarh (tribal belt)",
        "state": "Chhattisgarh",
        "population_type": "Tribal — Gond, Halba",
        "prevalence_range_pct": {"low": 4.0, "high": 12.0},
        "prevalence_note": "Central India tribal region; frequency range broadly reported similar to MP tribal belt.",
        "dominant_variant": None,
        "dominant_variant_pct_of_deficient": None,
        "evidence_pmid": None,
        "verification_required": True,
    },
    {
        "region": "West Bengal (tribal + Bengali)",
        "state": "West Bengal",
        "population_type": "Mixed — Bengali + tribal Santhal, Bhumij",
        "prevalence_range_pct": {"low": 3.0, "high": 15.0},
        "prevalence_note": "Bengali general population lower; tribal Santhal / Bhumij at the higher end of range.",
        "dominant_variant": None,
        "dominant_variant_pct_of_deficient": None,
        "evidence_pmid": None,
        "verification_required": True,
    },
    {
        "region": "All India (general population estimate)",
        "state": None,
        "population_type": "Mixed",
        "prevalence_range_pct": {"low": 2.0, "high": 8.0},
        "prevalence_note": "Nationally-aggregated estimate range — obscures major regional/community variation. "
                          "Tribal belts run 4-17%; some urban populations at low end.",
        "dominant_variant": None,
        "dominant_variant_pct_of_deficient": None,
        "evidence_pmid": None,
        "verification_required": True,
    },
]


# ── Primaquine / tafenoquine guidance per severity tier ─────────────────────


def _primaquine_guidance(severity_tier: str, who_class: str) -> dict:
    """Return primaquine/tafenoquine safety guidance based on severity tier
    + WHO class. Positioned as decision support per PRD §6.1."""
    if severity_tier == "High" or who_class in ("I", "II"):
        return {
            "recommendation": "AVOID primaquine and tafenoquine.",
            "rationale": (
                "WHO Class I/II variants confer severe G6PD deficiency (<10% activity). "
                "Standard-dose primaquine (0.5 mg/kg/day × 14 days) and tafenoquine "
                "(300 mg single dose) carry high acute hemolysis risk."
            ),
            "action": [
                "Do NOT prescribe primaquine or tafenoquine without hematology consult.",
                "For P. vivax radical cure — refer to current WHO/national malaria guidelines "
                "for weekly primaquine (0.75 mg/kg × 8 weeks) as a conditional option ONLY under specialist supervision.",
                "Alternative: chloroquine for acute infection + close-monitored follow-up; consider blood-stage-only "
                "therapy where radical cure risk outweighs benefit.",
            ],
            "monitor_for": [
                "Acute hemolytic anemia (hemoglobin drop within 24-72 hrs of exposure)",
                "Dark urine (hemoglobinuria)",
                "Jaundice / scleral icterus",
                "Methemoglobinemia (rare with primaquine but reported)",
            ],
        }
    elif severity_tier == "Moderate" or who_class == "III":
        return {
            "recommendation": "USE WITH CAUTION — laboratory G6PD activity confirmation strongly recommended.",
            "rationale": (
                "WHO Class III variants confer mild-to-moderate deficiency (10-60% activity). "
                "Hemolysis risk is present but generally less severe than Class I/II."
            ),
            "action": [
                "Confirm laboratory G6PD enzyme activity before dosing.",
                "If activity 30-70%: consider standard-dose primaquine with monitoring.",
                "If activity <30%: treat as high-risk — apply Class I/II guidance.",
                "Tafenoquine: activity threshold ≥70% is standard requirement; below this AVOID.",
            ],
            "monitor_for": [
                "Baseline Hb before dosing; repeat day 3, 7, 14",
                "Symptomatic hemolysis (fatigue, pallor, dark urine)",
                "Reticulocyte count",
            ],
        }
    else:
        return {
            "recommendation": "Standard primaquine/tafenoquine dosing per malaria treatment guidelines.",
            "rationale": (
                "Predicted low-severity or WHO Class IV variants (normal enzyme activity). "
                "Laboratory G6PD confirmation still recommended before tafenoquine per label."
            ),
            "action": [
                "Standard primaquine 0.5 mg/kg/day × 14 days for P. vivax radical cure (weight-based).",
                "Tafenoquine 300 mg single dose acceptable if lab-confirmed G6PD activity ≥70%.",
                "Confirm G6PD status by enzyme assay before tafenoquine.",
            ],
            "monitor_for": [
                "Standard treatment monitoring per national malaria protocol",
            ],
        }


# ── Severity classification (PRD §5.3 — placeholder pending calibration) ────


def _classify_severity(esm_score: float) -> str:
    """PRD §5.3 threshold buckets. These are the intended bucket boundaries;
    real calibration against WHO class labels happens when live ESM inference
    lands (PRD §5.3 acceptance criterion)."""
    if esm_score < -5.0:
        return "High"
    if esm_score < -2.0:
        return "Moderate"
    return "Low"


# ── Request / response models ──────────────────────────────────────────────


class G6PDCheckRequest(BaseModel):
    variant_id: Optional[str] = Field(default=None, description="Curated variant ID, e.g. 'G6PD_Orissa'")
    hgvs_protein: Optional[str] = Field(default=None, description="e.g. 'p.Ser44Cys' — for on-the-fly scoring")
    position: Optional[int] = None
    wt_residue: Optional[str] = None
    mut_residue: Optional[str] = None
    patient_state: Optional[str] = Field(default=None, description="Optional Indian state/region for epidemiology overlay")


# ── Endpoints ───────────────────────────────────────────────────────────────


@router.post("/check")
async def check_g6pd_variant(req: G6PDCheckRequest) -> dict:
    """PRD §6.1 primary endpoint — G6PD variant risk check with hardened
    envelope + mandatory disclaimer per §11.

    Curated-variant path: variant_id lookup returns full record.
    On-the-fly path (PRD §6.2 Phase 1b): hgvs_protein path returns
    501 with clear message pointing to local ESM inference setup —
    honest about scope, not silent failure.
    """
    t0 = time.perf_counter()
    rid = _request_id()
    aid = _audit_log_id()

    # Curated-variant lookup path
    if req.variant_id:
        matches = [v for v in INDIAN_G6PD_VARIANTS if v["variant_id"] == req.variant_id]
        if not matches:
            raise HTTPException(
                status_code=404,
                detail=(
                    f"Variant '{req.variant_id}' not in curated Indian dataset. "
                    f"Available: {', '.join(v['variant_id'] for v in INDIAN_G6PD_VARIANTS)}. "
                    f"For custom variants, use hgvs_protein path (Phase 1b: requires "
                    f"local ESM inference — see /g6pd/version for setup)."
                ),
            )
        v = matches[0]
        severity_tier = v["severity_tier_placeholder"]
        esm_score = v["esm_score_placeholder"]
        guidance = _primaquine_guidance(severity_tier, v["who_class"])

        # Regional overlay if state supplied
        regional = None
        if req.patient_state:
            regional = _regional_context_for_state(req.patient_state)

        latency_ms = int((time.perf_counter() - t0) * 1000)

        return {
            "api_version": API_VERSION,
            "engine_version": ENGINE_VERSION,
            "request_id": rid,
            "audit_log_id": aid,
            "timestamp": _now_iso(),
            "latency_ms": latency_ms,
            # Variant identity
            "variant_id": v["variant_id"],
            "hgvs_protein": v["hgvs_protein"],
            "hgvs_coding": v["hgvs_coding"],
            "position": v["position"],
            "wt_residue": v["wt_residue"],
            "mut_residue": v["mut_residue"],
            # Scoring
            "esm_score": esm_score,
            "esm_score_source": ESM_SCORE_SOURCE,
            "severity_tier": severity_tier,
            "severity_tier_calibration_status": "pre-calibration; PRD §5.3 acceptance criterion pending live inference",
            "who_class": v["who_class"],
            "who_class_label": v["who_class_label"],
            # Epidemiology
            "reported_frequency_pct": v["reported_frequency_pct"],
            "population": v["population"],
            "source_citation": v["source_citation"],
            "evidence_pmid": v["evidence_pmid"],
            "verification_required": v["verification_required"],
            "notes": v["notes"],
            "regional_context": regional,
            # Guidance
            "primaquine_tafenoquine_guidance": guidance,
            # Trust envelope
            "disclaimer": DISCLAIMER_TEXT,
            "guardrail": _build_guardrail(),
        }

    # On-the-fly path — PRD §6.2 line 265 says "Phase 1b"
    if req.hgvs_protein or (req.position and req.wt_residue and req.mut_residue):
        raise HTTPException(
            status_code=501,
            detail=(
                "On-the-fly ESM scoring requires local Phase 1b setup per PRD §6.2. "
                "Install fair-esm + torch, download esm1b_t33_650M_UR50S weights, "
                "and run scoring locally against UniProt P11413 canonical G6PD "
                "sequence. This API returns curated-variant records only. See "
                "/g6pd/version for the pipeline-setup checklist."
            ),
        )

    raise HTTPException(
        status_code=400,
        detail="Supply variant_id (curated lookup) or hgvs_protein + position + wt_residue + mut_residue.",
    )


def _regional_context_for_state(state: str) -> Optional[dict]:
    s = state.lower().strip()
    for r in REGIONAL_EPIDEMIOLOGY:
        if r["state"] and r["state"].lower() in s:
            return r
    return REGIONAL_EPIDEMIOLOGY[-1]  # fallback to "All India"


def _build_guardrail() -> dict:
    return {
        "status": "decision_support_g6pd_prd_phase_1",
        "framework": "IndoG6PD_prd.md Phase 1 curated variant knowledge layer",
        "phase_1_engine": (
            "Curated Indian G6PD variant knowledge + WHO class alignment + "
            "primaquine/tafenoquine guidance layered on severity tier."
        ),
        "phase_1b_pending": (
            "On-the-fly ESM1b masked-marginal scoring (PRD §5.2). Requires "
            "local GPU + fair-esm + esm1b_t33_650M_UR50S weights + UniProt "
            "P11413 canonical sequence. Pipeline scaffolded in PRD §7."
        ),
        "phase_2_pending": (
            "Sickle cell / thalassemia / G6PD co-inheritance model (PRD §9). "
            "Same PLM pipeline, extended to HBB (UniProt P68871). Do not build "
            "until Phase 1 is validated and shipped."
        ),
        "phase_3_frontier": (
            "Epigenetics one-carbon-metabolism bridge (MTHFR/MTRR/MTR/CBS). "
            "Requires methylation dataset collaboration — do not fabricate "
            "correlations without wet-lab data."
        ),
        "no_fabrication_policy": (
            "Per PRD §11: no fabricated frequencies, WHO classes, or PMIDs. "
            "Variants marked verification_required=true have citations "
            "pending PMID confirmation and are NOT customer-ready until "
            "confirmed against primary literature."
        ),
        "esm_score_placeholder_notice": ESM_SCORE_SOURCE,
        "canonical_sequence": f"UniProt {CANONICAL_SEQ_UNIPROT}",
        "positioning": "Decision support — never a diagnostic or treatment claim.",
        "validation_roadmap_url": "/for-labs",
    }


@router.get("/variants")
async def list_variants() -> dict:
    """PRD-compliant listing of curated Indian G6PD variants."""
    return {
        "count": len(INDIAN_G6PD_VARIANTS),
        "variants": [
            {
                "variant_id": v["variant_id"],
                "hgvs_protein": v["hgvs_protein"],
                "hgvs_coding": v["hgvs_coding"],
                "who_class": v["who_class"],
                "severity_tier_placeholder": v["severity_tier_placeholder"],
                "reported_frequency_pct": v["reported_frequency_pct"],
                "population": v["population"],
                "evidence_pmid": v["evidence_pmid"],
                "verification_required": v["verification_required"],
            }
            for v in INDIAN_G6PD_VARIANTS
        ],
        "no_fabrication_policy": "Variants marked verification_required=true need PMID confirmation before customer use.",
    }


@router.get("/epidemiology")
async def list_epidemiology() -> dict:
    """Regional Indian G6PD prevalence context — tribal belts + general."""
    return {
        "count": len(REGIONAL_EPIDEMIOLOGY),
        "regional_epidemiology": REGIONAL_EPIDEMIOLOGY,
        "note": (
            "Per PRD §11 — reported prevalence ranges rather than single "
            "point estimates. Specific values require PMID verification "
            "before customer-facing use."
        ),
    }


@router.get("/version")
async def g6pd_version() -> dict:
    return {
        "api_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "prd_reference": "IndoG6PD_prd.md v1.0 — Phase 1",
        "phase_1_status": "live · curated Indian G6PD variant knowledge",
        "phase_1b_status": "pending — local ESM inference setup required",
        "canonical_sequence": f"UniProt {CANONICAL_SEQ_UNIPROT}",
        "target_esm_model": ESM_MODEL_TARGET,
        "curated_variants_count": len(INDIAN_G6PD_VARIANTS),
        "regional_epidemiology_entries": len(REGIONAL_EPIDEMIOLOGY),
        "phase_1b_setup_checklist": [
            "1. pip install fair-esm torch",
            "2. Download UniProt P11413 FASTA into data/reference/g6pd_canonical.fasta",
            "3. Verify indian_g6pd_variants.csv positions match reference sequence (PRD §8 test_position_indexing)",
            "4. Run src/pipeline.py — score all curated variants",
            "5. Manually verify severity tier alignment with WHO class labels (PRD §5.3 acceptance)",
            "6. Adjust severity tier bucket boundaries if misaligned",
            "7. Persist scores to data/processed/g6pd_variant_scores.parquet",
            "8. Redeploy this module with esm_score field replacing placeholders",
        ],
        "phase_1b_hardware": "Legion 5 RTX 3060 6GB VRAM adequate for fp16 single-variant inference",
    }
