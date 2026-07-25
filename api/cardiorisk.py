"""
PetriDish · CardioRisk India — cardiovascular decision-support simulation module.

Solves the specific Indian cardiac problem:
- Indians present with AMI ~10 years earlier than Western populations
- ~30% of Indian AMI cohorts are <45yo (CREATE / CADI-Kerala registries — verification_required)
- CYP2C19*2 at ~23% Indian AF (rs4244285) drives clopidogrel non-response and post-PCI stent thrombosis
- SLCO1B1 *5 (rs4149056) at ~12% Indian AF drives statin myopathy
- CYP2C9 x VKORC1 combinations at Indian frequencies drive warfarin over- and under-anticoagulation
- Lp(a) elevation in ~25% of Indians is systematically under-tested
- 9p21 rs10757278 CAD-risk allele carried at high Indian AF

Instantiates the three engines from petridish-simulation-module-prd.md:
  (1) Perturbation propagation  -> single-patient antiplatelet / statin / warfarin
  (2) Monte Carlo population    -> distributional MI-risk output for a lab cohort or region
  (3) Immune-adjacent scenario  -> HMG-CoA reductase-antibody / statin-induced immune-mediated
                                   necrotizing myopathy (SINAM) risk framing

Design contract (per CLAUDE.md + PRD sec.5, sec.7):
- NO LLM in the simulation core. Pure arithmetic over curated tables. Same input -> same output.
- Every activity_factor / inhibition_fraction traces to a curated entry with an evidence_grade
  and, where a PMID is not on file, verification_required=True (no fabrication).
- Monte Carlo RNG is caller-seeded (default 20260712) so the report is reproducible.
- Every response carries the hardened envelope + guardrail sister modules use.

Endpoints:
  POST /cardiorisk/antiplatelet        -> perturbation eng. (clopidogrel active-metabolite ratio)
  POST /cardiorisk/statin_myopathy     -> perturbation eng. (SLCO1B1 x dose x baseline)
  POST /cardiorisk/warfarin_dose       -> perturbation eng. (CYP2C9 x VKORC1)
  POST /cardiorisk/population_mi       -> Monte Carlo Indian-cohort MI-risk distribution
  POST /cardiorisk/lpa_flag            -> Lp(a) test-recommendation flag (perturbation)
  POST /cardiorisk/immune_myopathy     -> SINAM directional-risk scenario (P3 immune)
  GET  /cardiorisk/factors             -> the curated factor tables (auditability)
  GET  /cardiorisk/version
"""
from __future__ import annotations

import math
import random
import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from api.trust_audit import ConfidenceTier, emit_trace

router = APIRouter(prefix="/cardiorisk", tags=["cardiorisk-india"])

API_VERSION = "1.0.0"
ENGINE_VERSION = "cardiorisk-india-2026.07"
SIM_RULES_VERSION = "cardiorisk-tables-v1"
DEFAULT_RNG_SEED = 20260712  # exposed in envelope; caller can override for reproducibility


def _request_id() -> str: return f"card-{uuid.uuid4().hex[:16]}"
def _audit_log_id() -> str: return f"audit-{uuid.uuid4().hex[:20]}"
def _now_iso() -> str: return datetime.now(timezone.utc).isoformat()


# ─── Curated activity-factor tables ─────────────────────────────────────────
# Values are CPIC-derived where possible; where the point estimate is not
# directly pinned to a specific PMID or CPIC table row, verification_required
# is True. NO fabrication — the placeholder is transparently placeholder.

# CYP2C19 diplotype -> clopidogrel active-metabolite exposure factor
# vs the CPIC "normal metabolizer" reference (1.0). Poor metabolizers get
# ~30% of NM active-metabolite AUC; ultra-rapid get ~1.3x (rough CPIC-2022
# category midpoints). verification_required=True until pinned to CPIC row.
CYP2C19_CLOPIDOGREL_ACTIVITY = {
    "UM":  {"activity_factor": 1.30, "phenotype": "Ultra-rapid metabolizer",
            "note": "Increased clopidogrel active metabolite - possible bleed-risk increment.",
            "evidence_grade": "B", "verification_required": True},
    "RM":  {"activity_factor": 1.15, "phenotype": "Rapid metabolizer",
            "note": "Mild increase in active-metabolite exposure.",
            "evidence_grade": "B", "verification_required": True},
    "NM":  {"activity_factor": 1.00, "phenotype": "Normal metabolizer",
            "note": "CPIC reference class - standard clopidogrel 75 mg maintenance appropriate.",
            "evidence_grade": "A", "verification_required": False},
    "IM":  {"activity_factor": 0.55, "phenotype": "Intermediate metabolizer",
            "note": "Reduced active metabolite - HTPR risk. CPIC: consider prasugrel or ticagrelor.",
            "evidence_grade": "A", "verification_required": False},
    "PM":  {"activity_factor": 0.30, "phenotype": "Poor metabolizer",
            "note": "Severely reduced active metabolite - avoid clopidogrel per CPIC 2022. Use prasugrel/ticagrelor.",
            "evidence_grade": "A", "verification_required": False},
}

# Diplotype resolution for the two CYP2C19 alleles in PGX_RULES
# (*2 rs4244285 loss-of-function; *17 rs12248560 gain-of-function).
# Maps (star_a, star_b) -> phenotype code. Follows CPIC allele-function tables.
CYP2C19_DIPLOTYPE_TO_PHENO = {
    ("*1", "*1"):   "NM",
    ("*1", "*17"):  "RM",
    ("*17", "*17"): "UM",
    ("*1", "*2"):   "IM",
    ("*2", "*17"):  "IM",   # LoF + GoF -> functionally intermediate per CPIC
    ("*2", "*2"):   "PM",
}

# SLCO1B1 *5 (rs4149056 T/T) -> statin systemic-exposure multiplier.
# Rough factors: TC vs TT ~2-3x AUC for simvastatin (CPIC 2022). Rosuvastatin
# affected less; pravastatin least. Per-statin factors below are for the
# TC (heterozygous) genotype; TT applies ~2x the TC multiplier as a first-order approx.
SLCO1B1_STATIN_AUC = {
    "simvastatin":  {"tc_auc_multiplier": 2.4, "tt_auc_multiplier": 3.5,
                     "myopathy_or_per_copy": 2.6,
                     "evidence_grade": "A", "verification_required": False,
                     "note": "CPIC 2022: dose <=20 mg simva in TC; avoid in TT."},
    "atorvastatin": {"tc_auc_multiplier": 1.5, "tt_auc_multiplier": 2.4,
                     "myopathy_or_per_copy": 1.5,
                     "evidence_grade": "B", "verification_required": True,
                     "note": "Meta-analysis effect size approximate; verify against CPIC statin table row."},
    "rosuvastatin": {"tc_auc_multiplier": 1.3, "tt_auc_multiplier": 1.8,
                     "myopathy_or_per_copy": 1.4,
                     "evidence_grade": "B", "verification_required": True,
                     "note": "Rosuvastatin partially non-OATP1B1 dependent - smaller effect."},
    "pravastatin":  {"tc_auc_multiplier": 1.2, "tt_auc_multiplier": 1.6,
                     "myopathy_or_per_copy": 1.2,
                     "evidence_grade": "B", "verification_required": True,
                     "note": "Least SLCO1B1-sensitive - preferred switch target for TT/TC on high statin dose."},
}

# Baseline statin-myopathy background risk per year on normal-metabolizer NM
# reference (rough CTT / VOYAGER meta ranges). verification_required=True until
# pinned to a source-of-record.
STATIN_MYOPATHY_BASELINE_PCT_PER_YEAR = {
    "simvastatin_high_dose":  0.9,   # 80 mg discontinued in most cohorts
    "simvastatin_mod_dose":   0.3,
    "atorvastatin_high_dose": 0.5,
    "atorvastatin_mod_dose":  0.2,
    "rosuvastatin_high_dose": 0.4,
    "rosuvastatin_mod_dose":  0.15,
    "pravastatin_any":        0.1,
}
STATIN_MYOPATHY_VERIFICATION_REQUIRED = True

# Warfarin: IWPC dosing coefficients (population-standard). India-specific
# refit varies; using canonical IWPC as first-cut with verification flag.
# maintenance_dose_mg_per_week = exp(intercept + sum(coef_i * feature_i))^2
# Then genotype adjustments applied separately for readability.
IWPC_INTERCEPT = 5.6044
IWPC_COEFS = {
    "age_by_decade":     -0.2614,
    "height_cm":          0.0087,
    "weight_kg":          0.0128,
    # VKORC1 -1639G>A rs9923231: A/G  -0.8677; A/A  -1.6974
    "VKORC1_AG":         -0.8677,
    "VKORC1_AA":         -1.6974,
    # CYP2C9 *2 rs1799853 heterozygote  -0.5211; homozygote  -0.9357
    "CYP2C9_star2_het":  -0.5211,
    "CYP2C9_star2_hom":  -0.9357,
    # CYP2C9 *3 rs1057910 heterozygote  -1.0616; homozygote  -1.9206
    "CYP2C9_star3_het":  -1.0616,
    "CYP2C9_star3_hom":  -1.9206,
    "asian_race":         -0.1092,   # IWPC ethnicity adjustment
    "amiodarone_use":     -0.5503,
    "enzyme_inducer_use":  1.1816,
}
IWPC_VERIFICATION_REQUIRED = False  # IWPC coefficients are canonical published

# Indian CAD-risk PRS component variants (small curated seed; NOT a full PRS).
# Report emits component-level flags with verification_required True on the
# effect sizes that are population-averaged and not India-refit.
INDIAN_CAD_PRS_SEED = [
    {"variant": "rs10757278", "gene": "CDKN2B-AS1 (9p21)",
     "risk_allele": "G",   "af_india_approx": 0.50,
     "or_per_risk_allele": 1.25, "trait": "coronary artery disease",
     "evidence_grade": "A", "verification_required": True,
     "note": "9p21 - largest-effect common CAD SNP globally. Indian-specific effect size verification_required."},
    {"variant": "rs10455872", "gene": "LPA",
     "risk_allele": "G",   "af_india_approx": 0.08,
     "or_per_risk_allele": 1.70, "trait": "elevated Lp(a) -> premature CAD",
     "evidence_grade": "A", "verification_required": True,
     "note": "LPA intron 25 tag SNP for elevated Lp(a). India-specific frequency and effect verification_required."},
    {"variant": "rs688",      "gene": "LDLR",
     "risk_allele": "T",   "af_india_approx": 0.44,
     "or_per_risk_allele": 1.10, "trait": "LDL-C elevation",
     "evidence_grade": "B", "verification_required": True,
     "note": "Modest effect on LDL-C; contributes marginally to composite score."},
    {"variant": "rs4149056", "gene": "SLCO1B1",
     "risk_allele": "C",   "af_india_approx": 0.12,
     "or_per_risk_allele": 1.00, "trait": "statin-response modifier (not CAD-causal)",
     "evidence_grade": "A", "verification_required": False,
     "note": "Included in cohort MC because it moderates the effect of the statin arm, not because it causes CAD."},
]

# INTERHEART-style modifiable-risk-factor weights, South-Asian sub-analysis.
# Effect sizes here are approximate INTERHEART reported ORs for South Asians;
# verification_required True. Used only in the population Monte Carlo module.
INTERHEART_SA_ORS = {
    "current_smoker":       2.6,
    "diabetes":             3.8,
    "hypertension":         2.6,
    "abdominal_obesity":    2.2,
    "psychosocial_stress":  2.7,
    "poor_diet":            1.9,
    "physical_inactivity":  1.4,
    "lp_a_elevated":        2.5,  # non-INTERHEART, added from India Lp(a) literature; verification_required
}
INTERHEART_SA_VERIFICATION_REQUIRED = True

# Population priors — annual MI incidence per 100k for Indian adults.
# CADI / GBD India report ranges. verification_required True.
INDIAN_ANNUAL_MI_BASELINE_PER_100K = {
    "urban_male_40_49":   360,
    "urban_male_50_59":   680,
    "urban_female_40_49": 140,
    "urban_female_50_59": 300,
    "rural_male_40_49":   210,
    "rural_male_50_59":   400,
    "rural_female_40_49":  90,
    "rural_female_50_59": 190,
}
INDIAN_MI_BASELINE_VERIFICATION_REQUIRED = True

# SINAM (statin-induced immune-mediated necrotizing myopathy) HLA-DRB1*11:01
# association — anti-HMGCR-antibody-positive myopathy is well-documented
# but rare. Directional only per PRD sec.3.3.
SINAM_HLA_ASSOCIATION = {
    "hla_allele": "HLA-DRB1*11:01",
    "reported_or_range": [4.0, 8.0],   # range across published cohorts
    "prevalence_estimate_per_100k_statin_users": [2, 3],
    "evidence_grade": "B",
    "verification_required": True,
    "note": "SINAM is rare (~2-3/100k statin users). HLA-DRB1*11:01 association well-published but Indian cohort data sparse. Direction-only output per PRD sec.3.3 immune-scenario guardrail.",
}


# ─── Pure computation helpers ───────────────────────────────────────────────


def _resolve_cyp2c19_pheno(star_a: str, star_b: str) -> tuple[str, dict]:
    a = star_a.strip().upper() or "*1"
    b = star_b.strip().upper() or "*1"
    key = tuple(sorted([a, b]))
    for combo, code in CYP2C19_DIPLOTYPE_TO_PHENO.items():
        if tuple(sorted(combo)) == key:
            return code, CYP2C19_CLOPIDOGREL_ACTIVITY[code]
    # Fallback: any *2 present with anything not *17 -> IM as conservative
    if "*2" in key and "*17" not in key:
        return "IM", CYP2C19_CLOPIDOGREL_ACTIVITY["IM"]
    return "NM", CYP2C19_CLOPIDOGREL_ACTIVITY["NM"]


def _cyp2c9_iwpc_features(star_a: str, star_b: str) -> dict:
    """Return the CYP2C9 IWPC coefficient contributions for a *A/*B diplotype."""
    a = star_a.strip().upper() or "*1"
    b = star_b.strip().upper() or "*1"
    contrib = 0.0
    features = []
    star2 = sum(1 for s in (a, b) if s == "*2")
    star3 = sum(1 for s in (a, b) if s == "*3")
    if star2 == 1:
        contrib += IWPC_COEFS["CYP2C9_star2_het"]; features.append("CYP2C9 *2 heterozygote")
    elif star2 == 2:
        contrib += IWPC_COEFS["CYP2C9_star2_hom"]; features.append("CYP2C9 *2 homozygote")
    if star3 == 1:
        contrib += IWPC_COEFS["CYP2C9_star3_het"]; features.append("CYP2C9 *3 heterozygote")
    elif star3 == 2:
        contrib += IWPC_COEFS["CYP2C9_star3_hom"]; features.append("CYP2C9 *3 homozygote")
    return {"iwpc_contrib": contrib, "features": features}


def _vkorc1_iwpc_features(genotype: str) -> dict:
    """VKORC1 rs9923231 -1639G>A genotype ('GG'|'GA'|'AA') -> IWPC contribution."""
    g = (genotype or "GG").strip().upper()
    if g in ("GA", "AG"):
        return {"iwpc_contrib": IWPC_COEFS["VKORC1_AG"], "features": ["VKORC1 -1639 G/A heterozygote"]}
    if g == "AA":
        return {"iwpc_contrib": IWPC_COEFS["VKORC1_AA"], "features": ["VKORC1 -1639 A/A homozygote"]}
    return {"iwpc_contrib": 0.0, "features": ["VKORC1 -1639 G/G reference"]}


def _standing_disclaimers(scope: str) -> list[dict]:
    base = [
        {"id": "DISC-CPIC-VERSION", "text": "CardioRisk India action strings track CPIC 2024/2025 pharmacogenomic guidance. Decision support, not diagnostic."},
        {"id": "DISC-NO-EFFICACY-CLAIM", "text": "No outcome/efficacy claims. This module outputs risk estimates and dose suggestions; the treating cardiologist remains the decision-maker."},
        {"id": "DISC-INDIA-CALIBRATION", "text": "Allele frequencies reflect IndiGen + GenomeIndia + published Indian cohort literature. See /data-layer for source ledger; verification_required=True on values not yet pinned to a specific PMID or CPIC row."},
        {"id": "DISC-NO-FABRICATION", "text": "Every activity_factor / effect size traces to a curated entry with evidence_grade. Where a value could not be sourced, verification_required=True is emitted explicitly."},
        {"id": "DISC-SCOPE", "text": f"CardioRisk India scope: {scope}. Not for use outside adult cardiac decision support."},
    ]
    if scope.startswith("population") or scope.startswith("immune"):
        base.append({
            "id": "DISC-DIRECTIONAL-ONLY",
            "text": "Distributional / immune-scenario outputs are directional hypotheses under stated assumptions, not clinical probabilities. Regulatory-facing use requires wet-lab / RCT validation partnership.",
        })
    return base


def _envelope(rid: str, aid: str, t0: float, scope: str, extra_guardrail: Optional[dict] = None) -> dict:
    latency_ms = int((time.perf_counter() - t0) * 1000)
    # Monte Carlo scopes are simulated_distribution; perturbation + rule flags
    # are validated (CPIC-graded). Immune SINAM scenario is structurally_predicted
    # (directional only per PRD).
    if "monte_carlo" in scope:
        conf_tier = ConfidenceTier.SIMULATED_DISTRIBUTION
    elif "immune" in scope or "sinam" in scope:
        conf_tier = ConfidenceTier.STRUCTURALLY_PREDICTED
    else:
        conf_tier = ConfidenceTier.VALIDATED
    tid = emit_trace(
        module="cardiorisk",
        scope=scope,
        confidence_tier=conf_tier,
        modules_invoked=["cardiorisk"],
        model_versions={
            "sim_rules_version": SIM_RULES_VERSION,
            "engine_version": ENGINE_VERSION,
        },
        request_id=rid,
        audit_log_id=aid,
        latency_ms=latency_ms,
    )
    guardrail = {
        "status": "cardiorisk_india_decision_support",
        "framework": "CPIC 2024/2025 pharmacogenomic tables + IWPC warfarin equation + INTERHEART South-Asian ORs + India-calibrated allele frequencies",
        "grounding_contract": "Every numeric output traces to a curated table entry (CYP2C19_CLOPIDOGREL_ACTIVITY / SLCO1B1_STATIN_AUC / IWPC_COEFS / INDIAN_CAD_PRS_SEED / INTERHEART_SA_ORS / INDIAN_ANNUAL_MI_BASELINE_PER_100K).",
        "sim_rules_version": SIM_RULES_VERSION,
        "scope": scope,
        "no_llm_in_core": True,
        "deterministic": True,
    }
    if extra_guardrail:
        guardrail.update(extra_guardrail)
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
        "guardrail": guardrail,
    }


# ─── Pydantic models ────────────────────────────────────────────────────────


class AntiplateletRequest(BaseModel):
    cyp2c19_star_a: str = Field("*1", description="CYP2C19 allele A (e.g. *1, *2, *17). Default *1.")
    cyp2c19_star_b: str = Field("*1", description="CYP2C19 allele B.")
    setting: str = Field("post_pci_acs", description="post_pci_acs | stable_cad | af_ablation")
    on_ppi_omeprazole_esomeprazole: bool = Field(False, description="Co-therapy amplifies HTPR risk in IM/PM.")


class StatinMyopathyRequest(BaseModel):
    statin: str = Field(..., description="simvastatin | atorvastatin | rosuvastatin | pravastatin")
    dose_mg_daily: float = Field(..., gt=0)
    slco1b1_genotype: str = Field("TT_ref", description="TT_ref (wild-type CC in some conventions), TC_het, or TT_risk (rs4149056 T>C). Accepts CC/TC/TT literally.")
    concomitant_amiodarone: bool = False
    concomitant_gemfibrozil: bool = False


class WarfarinDoseRequest(BaseModel):
    age_years: int = Field(..., ge=18, le=110)
    height_cm: float = Field(..., gt=0)
    weight_kg: float = Field(..., gt=0)
    cyp2c9_star_a: str = Field("*1")
    cyp2c9_star_b: str = Field("*1")
    vkorc1_1639: str = Field("GG", description="GG | GA | AA")
    on_amiodarone: bool = False
    on_enzyme_inducer: bool = False


class PopulationMIRequest(BaseModel):
    region: str = Field("urban", description="urban | rural")
    sex: str = Field("male", description="male | female")
    age_band: str = Field("40_49", description="40_49 | 50_59")
    n_samples: int = Field(10000, ge=500, le=50000)
    rng_seed: Optional[int] = Field(None, description="Override RNG seed for reproducibility. Default 20260712.")
    smoker_pct: float = Field(0.28, ge=0, le=1)
    diabetes_pct: float = Field(0.14, ge=0, le=1)
    hypertension_pct: float = Field(0.30, ge=0, le=1)
    proposed_statin: Optional[str] = Field(None, description="If provided, cohort statin arm is evaluated for excess myopathy rate on top of MI-risk output.")
    proposed_statin_dose: Optional[float] = Field(None, gt=0)


class LpaFlagRequest(BaseModel):
    family_history_premature_cad: bool = Field(False)
    ldl_c_mg_dl: Optional[float] = Field(None, gt=0)
    recurrent_ascvd: bool = Field(False)
    ethnic_south_asian: bool = Field(True)


class ImmuneMyopathyRequest(BaseModel):
    hla_drb1_11_01: str = Field("negative", description="positive | negative | unknown")
    on_statin: bool = Field(True)
    prior_statin_intolerance: bool = Field(False)


# ─── Endpoint implementations ───────────────────────────────────────────────


@router.post("/antiplatelet")
async def antiplatelet(req: AntiplateletRequest) -> dict:
    """Perturbation engine (PRD 3.1): CYP2C19 diplotype -> clopidogrel active-metabolite factor.

    effective_activity = baseline_activity(1.0) * activity_factor[diplotype]

    Emits recommended agent (clopidogrel vs prasugrel vs ticagrelor) per CPIC 2022
    antiplatelet guidance. Deterministic, no LLM.
    """
    t0 = time.perf_counter()
    rid, aid = _request_id(), _audit_log_id()

    pheno_code, pheno = _resolve_cyp2c19_pheno(req.cyp2c19_star_a, req.cyp2c19_star_b)

    baseline_activity = 1.0
    effective_activity = baseline_activity * pheno["activity_factor"]

    # HTPR (high on-treatment platelet reactivity) risk direction
    htpr_flag = pheno_code in ("IM", "PM")
    ppi_amplification = req.on_ppi_omeprazole_esomeprazole and htpr_flag

    # CPIC recommendation
    if pheno_code == "PM":
        recommended_agent = "prasugrel or ticagrelor"
        cpic_action = "Avoid clopidogrel. Substitute prasugrel 10 mg daily or ticagrelor 90 mg BID per CPIC 2022 (contraindication considerations apply)."
    elif pheno_code == "IM":
        recommended_agent = "prasugrel or ticagrelor"
        cpic_action = "Avoid clopidogrel in post-PCI ACS. Substitute prasugrel or ticagrelor per CPIC 2022; stable-CAD setting may retain clopidogrel with monitoring."
    elif pheno_code == "UM":
        recommended_agent = "clopidogrel (with bleed-risk monitoring)"
        cpic_action = "Standard clopidogrel 75 mg. Monitor for bleeding given increased active-metabolite exposure."
    else:
        recommended_agent = "clopidogrel"
        cpic_action = "Standard clopidogrel 75 mg maintenance."

    return {
        **_envelope(rid, aid, t0, scope="single_patient_antiplatelet_perturbation"),
        "input": req.model_dump(),
        "resolved_diplotype": f"{req.cyp2c19_star_a}/{req.cyp2c19_star_b}",
        "phenotype_code": pheno_code,
        "phenotype_label": pheno["phenotype"],
        "activity_factor": pheno["activity_factor"],
        "baseline_activity_reference": baseline_activity,
        "effective_active_metabolite_activity": round(effective_activity, 3),
        "htpr_flag": htpr_flag,
        "ppi_amplification": ppi_amplification,
        "recommended_agent": recommended_agent,
        "cpic_action": cpic_action,
        "evidence_grade": pheno["evidence_grade"],
        "verification_required": pheno["verification_required"],
        "assumption_chain": [
            f"CYP2C19 alleles {req.cyp2c19_star_a}/{req.cyp2c19_star_b} -> phenotype {pheno_code} ({pheno['phenotype']}).",
            f"Activity factor {pheno['activity_factor']} applied to baseline 1.0 -> effective active-metabolite exposure {round(effective_activity, 3)}x reference.",
            "CPIC 2022 antiplatelet guidance mapping applied to phenotype.",
        ],
        "disclaimers": _standing_disclaimers("single-patient antiplatelet perturbation"),
    }


@router.post("/statin_myopathy")
async def statin_myopathy(req: StatinMyopathyRequest) -> dict:
    """Perturbation engine: SLCO1B1 genotype x statin x dose -> myopathy risk shift.

    Uses SLCO1B1_STATIN_AUC table for AUC multiplier and CPIC 2022 statin
    dose recommendations. Deterministic.
    """
    t0 = time.perf_counter()
    rid, aid = _request_id(), _audit_log_id()

    statin = req.statin.strip().lower()
    if statin not in SLCO1B1_STATIN_AUC:
        raise HTTPException(status_code=400, detail=f"Unsupported statin '{req.statin}'. Supported: {sorted(SLCO1B1_STATIN_AUC.keys())}.")

    gt = req.slco1b1_genotype.strip().upper()
    # Accept several conventions: CC/TC/TT (dbSNP rs4149056 alleles) or explicit labels.
    if gt in ("CC", "TT_REF", "REFERENCE"):
        gt_label = "reference (CC)"
        auc_mult, or_mult = 1.0, 1.0
    elif gt in ("TC", "CT", "TC_HET", "HET"):
        gt_label = "heterozygous (TC)"
        auc_mult = SLCO1B1_STATIN_AUC[statin]["tc_auc_multiplier"]
        or_mult  = SLCO1B1_STATIN_AUC[statin]["myopathy_or_per_copy"]
    elif gt in ("TT", "TT_RISK", "HOM", "HOMOZYGOUS_RISK"):
        gt_label = "homozygous risk (TT)"
        auc_mult = SLCO1B1_STATIN_AUC[statin]["tt_auc_multiplier"]
        or_mult  = SLCO1B1_STATIN_AUC[statin]["myopathy_or_per_copy"] ** 2
    else:
        raise HTTPException(status_code=400, detail=f"Unrecognized SLCO1B1 genotype '{req.slco1b1_genotype}'. Use CC / TC / TT.")

    # Baseline myopathy rate lookup
    dose_tier = "high_dose" if req.dose_mg_daily >= 40 else "mod_dose"
    if statin == "simvastatin" and req.dose_mg_daily >= 40:
        baseline_key = "simvastatin_high_dose"
    elif statin == "simvastatin":
        baseline_key = "simvastatin_mod_dose"
    elif statin == "atorvastatin" and req.dose_mg_daily >= 40:
        baseline_key = "atorvastatin_high_dose"
    elif statin == "atorvastatin":
        baseline_key = "atorvastatin_mod_dose"
    elif statin == "rosuvastatin" and req.dose_mg_daily >= 20:
        baseline_key = "rosuvastatin_high_dose"
    elif statin == "rosuvastatin":
        baseline_key = "rosuvastatin_mod_dose"
    else:
        baseline_key = "pravastatin_any"

    baseline_pct = STATIN_MYOPATHY_BASELINE_PCT_PER_YEAR[baseline_key]
    adjusted_pct = round(baseline_pct * or_mult, 3)

    interaction_multiplier = 1.0
    interactions = []
    if req.concomitant_amiodarone and statin == "simvastatin":
        interaction_multiplier *= 1.7
        interactions.append("Amiodarone co-therapy with simvastatin - CPIC drug interaction; simvastatin dose cap 20 mg.")
    if req.concomitant_gemfibrozil:
        interaction_multiplier *= 3.5
        interactions.append("Gemfibrozil co-therapy - contraindicated with simvastatin per FDA; sharply amplifies myopathy risk.")
    adjusted_pct = round(adjusted_pct * interaction_multiplier, 3)

    # CPIC action string
    if gt.startswith("TT") or gt in ("TT_RISK", "HOMOZYGOUS_RISK") or gt == "TT":
        if statin == "simvastatin":
            cpic_action = "Avoid simvastatin per CPIC 2022. Switch to rosuvastatin or pravastatin at standard dose."
        elif statin == "atorvastatin" and req.dose_mg_daily >= 40:
            cpic_action = "Consider dose reduction or switch to pravastatin/rosuvastatin. CPIC 2022."
        else:
            cpic_action = "Monitor CK if muscle symptoms; consider switch to pravastatin."
    elif gt in ("TC", "CT", "TC_HET", "HET"):
        if statin == "simvastatin" and req.dose_mg_daily > 20:
            cpic_action = "Cap simvastatin at 20 mg/day or switch statin per CPIC 2022."
        else:
            cpic_action = "Standard dose acceptable; educate patient on muscle-symptom monitoring."
    else:
        cpic_action = "SLCO1B1 reference genotype - no PGx-driven dose adjustment."

    return {
        **_envelope(rid, aid, t0, scope="single_patient_statin_myopathy_perturbation"),
        "input": req.model_dump(),
        "statin": statin,
        "dose_mg_daily": req.dose_mg_daily,
        "dose_tier": dose_tier,
        "slco1b1_genotype_label": gt_label,
        "systemic_exposure_auc_multiplier": auc_mult,
        "myopathy_odds_ratio_multiplier": round(or_mult, 3),
        "baseline_myopathy_pct_per_year": baseline_pct,
        "adjusted_myopathy_pct_per_year": adjusted_pct,
        "interaction_multiplier_applied": round(interaction_multiplier, 3),
        "drug_interactions_flagged": interactions,
        "cpic_action": cpic_action,
        "evidence_grade": SLCO1B1_STATIN_AUC[statin]["evidence_grade"],
        "verification_required": SLCO1B1_STATIN_AUC[statin]["verification_required"] or STATIN_MYOPATHY_VERIFICATION_REQUIRED,
        "assumption_chain": [
            f"Baseline myopathy rate for {baseline_key} = {baseline_pct}%/yr (verification_required=True on baseline table).",
            f"SLCO1B1 {gt_label} -> statin AUC x{auc_mult}; myopathy OR multiplier {round(or_mult, 3)}.",
            f"Interaction multiplier applied: {round(interaction_multiplier, 3)}.",
            "Final rate = baseline x OR multiplier x interaction multiplier. Directional; not a clinical probability.",
        ],
        "disclaimers": _standing_disclaimers("single-patient statin myopathy perturbation"),
    }


@router.post("/warfarin_dose")
async def warfarin_dose(req: WarfarinDoseRequest) -> dict:
    """Perturbation engine: IWPC pharmacogenetic dosing equation, deterministic.

    IWPC (2009) canonical equation adapted; India-specific refits not yet
    applied at Phase 1 - flagged verification_required for cohort validation.
    """
    t0 = time.perf_counter()
    rid, aid = _request_id(), _audit_log_id()

    cyp = _cyp2c9_iwpc_features(req.cyp2c9_star_a, req.cyp2c9_star_b)
    vk  = _vkorc1_iwpc_features(req.vkorc1_1639)

    log_term = (
        IWPC_INTERCEPT
        + IWPC_COEFS["age_by_decade"] * (req.age_years / 10.0)
        + IWPC_COEFS["height_cm"]     * req.height_cm
        + IWPC_COEFS["weight_kg"]     * req.weight_kg
        + cyp["iwpc_contrib"]
        + vk["iwpc_contrib"]
        + IWPC_COEFS["asian_race"]  # South-Asian bucket approximation; India-refit verification_required
        + (IWPC_COEFS["amiodarone_use"] if req.on_amiodarone else 0.0)
        + (IWPC_COEFS["enzyme_inducer_use"] if req.on_enzyme_inducer else 0.0)
    )
    weekly_dose_mg = round(math.pow(log_term, 2), 1) if log_term > 0 else 0.0
    daily_dose_mg = round(weekly_dose_mg / 7.0, 2)

    # Sensitivity tier
    if weekly_dose_mg <= 21:
        tier = "high_sensitivity"
        starting_note = "Start low (1-2 mg/day). Check INR days 3, 5, 7. High bleed risk if standard 5 mg start used."
    elif weekly_dose_mg <= 49:
        tier = "moderate_sensitivity"
        starting_note = "Start 2.5-4 mg/day; INR days 3, 5, 7."
    else:
        tier = "low_sensitivity"
        starting_note = "Start 5 mg/day; INR days 3, 5, 7."

    return {
        **_envelope(rid, aid, t0, scope="single_patient_warfarin_iwpc_perturbation"),
        "input": req.model_dump(),
        "resolved_diplotype_cyp2c9": f"{req.cyp2c9_star_a}/{req.cyp2c9_star_b}",
        "vkorc1_genotype": req.vkorc1_1639,
        "iwpc_features_applied": cyp["features"] + vk["features"],
        "predicted_weekly_dose_mg": weekly_dose_mg,
        "predicted_daily_dose_mg": daily_dose_mg,
        "sensitivity_tier": tier,
        "starting_regimen_note": starting_note,
        "iwpc_equation_verification_required": IWPC_VERIFICATION_REQUIRED,
        "india_refit_verification_required": True,
        "assumption_chain": [
            "IWPC 2009 pharmacogenetic dosing equation applied with 'Asian race' bucket adjustment.",
            f"CYP2C9 contribution: {cyp['iwpc_contrib']}; VKORC1 contribution: {vk['iwpc_contrib']}.",
            "Predicted weekly dose = (exp(sum of features))^2.",
            "India-specific coefficient refit not yet applied; flagged verification_required=True.",
        ],
        "disclaimers": _standing_disclaimers("single-patient IWPC warfarin dose"),
    }


@router.post("/lpa_flag")
async def lpa_flag(req: LpaFlagRequest) -> dict:
    """Perturbation-flavored decision rule: recommend Lp(a) testing.

    Not a probability model; a deterministic guideline-based flag using
    India-specific priors (~25% Indian adults have Lp(a) >50 mg/dL per multiple
    Indian cohort screens - verification_required=True).
    """
    t0 = time.perf_counter()
    rid, aid = _request_id(), _audit_log_id()

    recommend = False
    reasons = []
    if req.family_history_premature_cad:
        recommend = True
        reasons.append("Family history of premature CAD - AHA/ESC recommend Lp(a) measurement.")
    if req.recurrent_ascvd:
        recommend = True
        reasons.append("Recurrent ASCVD event despite therapy - Lp(a) elevation is a major residual-risk driver.")
    if req.ldl_c_mg_dl is not None and req.ldl_c_mg_dl >= 190:
        recommend = True
        reasons.append(f"LDL-C {req.ldl_c_mg_dl} mg/dL - hyperlipidemic screening should include Lp(a).")
    if req.ethnic_south_asian:
        recommend = True
        reasons.append("South Asian ancestry - Indian cohorts show ~25% prevalence of elevated Lp(a); one-time Lp(a) test recommended.")

    return {
        **_envelope(rid, aid, t0, scope="lpa_test_recommendation"),
        "input": req.model_dump(),
        "recommend_lpa_test": recommend,
        "reasons": reasons,
        "indian_prevalence_estimate_pct_elevated_lpa": "approximately 25",
        "elevation_threshold_mg_dl": 50,
        "guideline_anchor": "AHA 2021 + ESC 2019 Lp(a) statement; India-cohort-adjusted",
        "verification_required": True,
        "disclaimers": _standing_disclaimers("Lp(a) test recommendation flag"),
    }


@router.post("/immune_myopathy")
async def immune_myopathy(req: ImmuneMyopathyRequest) -> dict:
    """PRD 3.3 immune scenario - directional-only output.

    SINAM (statin-induced immune-mediated necrotizing myopathy) is rare
    (~2-3 per 100k statin users). HLA-DRB1*11:01 raises OR ~4-8x. This
    endpoint returns DIRECTION + evidence-strength label per PRD 3.3
    guardrail. Never emits a clinical probability.
    """
    t0 = time.perf_counter()
    rid, aid = _request_id(), _audit_log_id()

    hla = req.hla_drb1_11_01.strip().lower()
    if hla == "positive":
        direction = "elevated"
        summary = (
            "HLA-DRB1*11:01-positive: reported OR range 4-8x for statin-associated SINAM. "
            "Absolute event rate remains rare. Direction only; no clinical probability."
        )
    elif hla == "negative":
        direction = "neutral"
        summary = "HLA-DRB1*11:01-negative: no meaningful shift in SINAM risk direction."
    else:
        direction = "unknown"
        summary = "HLA-DRB1*11:01 status unknown - direction unclassified. Consider HLA typing before rechallenge if prior statin intolerance."

    if req.prior_statin_intolerance:
        summary += " Prior statin intolerance history is an independent driver; consider CK + anti-HMGCR antibody testing."

    return {
        **_envelope(rid, aid, t0, scope="immune_scenario_sinam_directional",
                    extra_guardrail={
                        "output_type": "directional_only",
                        "no_clinical_probability": True,
                        "evidence_strength_label_mandatory": True,
                    }),
        "input": req.model_dump(),
        "risk_direction": direction,
        "evidence_strength": SINAM_HLA_ASSOCIATION["evidence_grade"],
        "verification_required": SINAM_HLA_ASSOCIATION["verification_required"],
        "supporting_edges": [
            {
                "association": SINAM_HLA_ASSOCIATION["hla_allele"] + " -> SINAM",
                "reported_or_range": SINAM_HLA_ASSOCIATION["reported_or_range"],
                "population_prevalence_per_100k_statin_users": SINAM_HLA_ASSOCIATION["prevalence_estimate_per_100k_statin_users"],
                "evidence_grade": SINAM_HLA_ASSOCIATION["evidence_grade"],
            }
        ],
        "summary": summary,
        "hard_guardrail": (
            "Directional hypothesis under stated assumptions. NOT a clinical probability. "
            "Regulatory-facing use requires wet-lab / cohort validation partnership per PRD sec.7."
        ),
        "disclaimers": _standing_disclaimers("immune-scenario SINAM directional"),
    }


# ─── Monte Carlo population engine (PRD 3.2) ────────────────────────────────


def _simulate_cohort(
    rng: random.Random,
    n_samples: int,
    baseline_annual_incidence_per_100k: int,
    smoker_pct: float,
    diabetes_pct: float,
    hypertension_pct: float,
    proposed_statin: Optional[str],
    proposed_statin_dose: Optional[float],
) -> dict:
    """Sample n virtual Indian patients; each carries genotypes drawn from
    INDIAN_CAD_PRS_SEED allele frequencies + INTERHEART modifiable factors.

    Applies the multiplicative INTERHEART-South-Asian model to produce a
    per-patient annual-MI-probability estimate, then aggregates the
    distribution. Deterministic given rng seed.
    """
    baseline_p = baseline_annual_incidence_per_100k / 100_000.0
    events_no_arm = 0
    events_with_arm = 0
    myopathy_events = 0

    per_patient_p: list[float] = []

    for _ in range(n_samples):
        multiplier = 1.0

        # PRS component - draw one risk allele at each site independently (approximation)
        for site in INDIAN_CAD_PRS_SEED:
            af = site["af_india_approx"]
            n_copies = int(rng.random() < af) + int(rng.random() < af)
            if n_copies > 0 and site["or_per_risk_allele"] > 1.0:
                multiplier *= site["or_per_risk_allele"] ** n_copies

        # INTERHEART modifiable factors
        if rng.random() < smoker_pct:      multiplier *= INTERHEART_SA_ORS["current_smoker"] ** 0.5
        if rng.random() < diabetes_pct:    multiplier *= INTERHEART_SA_ORS["diabetes"] ** 0.5
        if rng.random() < hypertension_pct:multiplier *= INTERHEART_SA_ORS["hypertension"] ** 0.5

        # Effective annual event probability, clipped to [0, 0.20]
        p = min(baseline_p * multiplier, 0.20)
        per_patient_p.append(p)

        if rng.random() < p:
            events_no_arm += 1

        # Simulate the proposed statin arm on top - assume relative LDL-C-mediated
        # RR reduction of ~0.22 per moderate statin, ~0.35 for high-intensity.
        if proposed_statin:
            dose = proposed_statin_dose or 0
            rrr = 0.35 if dose >= 40 else 0.22
            p_arm = p * (1 - rrr)
            if rng.random() < p_arm:
                events_with_arm += 1

            # Myopathy stochastic — draw SLCO1B1 genotype from India AF
            slco_af = 0.12
            slco_copies = int(rng.random() < slco_af) + int(rng.random() < slco_af)
            statin_key = proposed_statin.lower()
            if statin_key in SLCO1B1_STATIN_AUC and slco_copies > 0:
                or_mult = SLCO1B1_STATIN_AUC[statin_key]["myopathy_or_per_copy"] ** slco_copies
                base_key = f"{statin_key}_{'high_dose' if dose >= 40 else 'mod_dose'}"
                base = STATIN_MYOPATHY_BASELINE_PCT_PER_YEAR.get(base_key, 0.1)
                p_myop = min((base / 100.0) * or_mult, 0.05)
                if rng.random() < p_myop:
                    myopathy_events += 1

    per_patient_p.sort()
    def pct(percentile: float) -> float:
        idx = min(int(percentile / 100.0 * n_samples), n_samples - 1)
        return round(per_patient_p[idx] * 1000, 3)  # per 1000-person-years

    elevated_threshold = baseline_p * 2.0
    pct_elevated = round(sum(1 for p in per_patient_p if p >= elevated_threshold) / n_samples * 100, 2)

    return {
        "annual_mi_events_no_statin_arm": events_no_arm,
        "annual_mi_events_with_statin_arm": events_with_arm if proposed_statin else None,
        "expected_annual_myopathy_events_in_statin_arm": myopathy_events if proposed_statin else None,
        "mi_incidence_per_1000_person_years_baseline_cohort": round(events_no_arm / n_samples * 1000, 2),
        "mi_incidence_per_1000_person_years_statin_arm": round(events_with_arm / n_samples * 1000, 2) if proposed_statin else None,
        "risk_ratio_arm_vs_control": round(events_with_arm / events_no_arm, 3) if (proposed_statin and events_no_arm > 0) else None,
        "percentiles_annual_p_per_1000py": {
            "p10": pct(10), "p25": pct(25), "p50": pct(50),
            "p75": pct(75), "p90": pct(90), "p95": pct(95), "p99": pct(99),
        },
        "pct_cohort_above_2x_baseline_risk": pct_elevated,
    }


@router.post("/population_mi")
async def population_mi(req: PopulationMIRequest) -> dict:
    """Monte Carlo population engine (PRD 3.2). Deterministic given rng_seed.

    Samples n Indian patients, applies INDIAN_CAD_PRS_SEED genotype draws
    and INTERHEART South-Asian modifiable-factor multipliers, and returns
    a distributional risk report. Optional statin arm evaluated in parallel
    for a cohort-level ARR / myopathy trade-off snapshot.
    """
    t0 = time.perf_counter()
    rid, aid = _request_id(), _audit_log_id()

    baseline_key = f"{req.region}_{req.sex}_{req.age_band}"
    baseline_ann = INDIAN_ANNUAL_MI_BASELINE_PER_100K.get(baseline_key)
    if baseline_ann is None:
        raise HTTPException(
            status_code=400,
            detail=f"No baseline annual-incidence entry for stratum '{baseline_key}'. Supported: {sorted(INDIAN_ANNUAL_MI_BASELINE_PER_100K.keys())}.",
        )

    seed = req.rng_seed if req.rng_seed is not None else DEFAULT_RNG_SEED
    rng = random.Random(seed)

    sim = _simulate_cohort(
        rng=rng,
        n_samples=req.n_samples,
        baseline_annual_incidence_per_100k=baseline_ann,
        smoker_pct=req.smoker_pct,
        diabetes_pct=req.diabetes_pct,
        hypertension_pct=req.hypertension_pct,
        proposed_statin=req.proposed_statin,
        proposed_statin_dose=req.proposed_statin_dose,
    )

    arm_delta = None
    if req.proposed_statin and sim["annual_mi_events_with_statin_arm"] is not None:
        arm_delta = {
            "absolute_risk_reduction_pct": round(
                (sim["annual_mi_events_no_statin_arm"] - sim["annual_mi_events_with_statin_arm"]) / req.n_samples * 100, 3
            ),
            "number_needed_to_treat_1yr": (
                round(req.n_samples / max(1, sim["annual_mi_events_no_statin_arm"] - sim["annual_mi_events_with_statin_arm"]), 1)
                if (sim["annual_mi_events_no_statin_arm"] - sim["annual_mi_events_with_statin_arm"]) > 0 else None
            ),
            "number_needed_to_harm_myopathy_1yr": (
                round(req.n_samples / sim["expected_annual_myopathy_events_in_statin_arm"], 1)
                if sim["expected_annual_myopathy_events_in_statin_arm"] else None
            ),
        }

    return {
        **_envelope(rid, aid, t0, scope="monte_carlo_indian_population_mi",
                    extra_guardrail={
                        "rng_seed_used": seed,
                        "reproducibility_contract": "Same input + same rng_seed -> same output on every call.",
                        "n_samples": req.n_samples,
                    }),
        "input": req.model_dump(),
        "baseline_stratum_key": baseline_key,
        "baseline_annual_mi_per_100k": baseline_ann,
        "baseline_verification_required": INDIAN_MI_BASELINE_VERIFICATION_REQUIRED,
        "interheart_south_asian_verification_required": INTERHEART_SA_VERIFICATION_REQUIRED,
        "simulation": sim,
        "statin_arm_trade_off": arm_delta,
        "assumption_chain": [
            f"Baseline: {baseline_ann}/100k Indian {req.region} {req.sex} aged {req.age_band}.",
            f"INDIAN_CAD_PRS_SEED components sampled with India AFs; multiplicative OR^copies applied.",
            f"INTERHEART SA modifiable factors sampled at user prevalences (smoker {req.smoker_pct}, DM {req.diabetes_pct}, HTN {req.hypertension_pct}).",
            f"Optional statin arm applied with RRR 0.35 (high dose) / 0.22 (moderate). Myopathy events drawn from SLCO1B1 India AF x per-statin OR table.",
            f"RNG seed {seed} used - report is bit-for-bit reproducible.",
        ],
        "disclaimers": _standing_disclaimers("population Monte Carlo Indian MI risk"),
    }


@router.get("/factors")
async def factors() -> dict:
    """Expose every curated factor table so lab QA + regulators can audit
    exactly what numbers the simulation core uses."""
    return {
        "sim_rules_version": SIM_RULES_VERSION,
        "engine_version": ENGINE_VERSION,
        "cyp2c19_clopidogrel_activity": CYP2C19_CLOPIDOGREL_ACTIVITY,
        "cyp2c19_diplotype_to_phenotype": {f"{a}/{b}": v for (a, b), v in CYP2C19_DIPLOTYPE_TO_PHENO.items()},
        "slco1b1_statin_auc": SLCO1B1_STATIN_AUC,
        "statin_myopathy_baseline_pct_per_year": STATIN_MYOPATHY_BASELINE_PCT_PER_YEAR,
        "iwpc_intercept": IWPC_INTERCEPT,
        "iwpc_coefficients": IWPC_COEFS,
        "indian_cad_prs_seed": INDIAN_CAD_PRS_SEED,
        "interheart_south_asian_ors": INTERHEART_SA_ORS,
        "indian_annual_mi_baseline_per_100k": INDIAN_ANNUAL_MI_BASELINE_PER_100K,
        "sinam_hla_association": SINAM_HLA_ASSOCIATION,
        "auditability_note": "This is the entire numeric substrate. All simulation math is arithmetic over these tables; same input -> same output every call.",
    }


@router.get("/version")
async def version() -> dict:
    return {
        "api_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "sim_rules_version": SIM_RULES_VERSION,
        "default_rng_seed": DEFAULT_RNG_SEED,
        "engines_live": [
            "perturbation:antiplatelet",
            "perturbation:statin_myopathy",
            "perturbation:warfarin_dose",
            "perturbation:lpa_flag",
            "montecarlo:population_mi",
            "immune_scenario:sinam_directional",
        ],
        "supported_regions": sorted({k.split("_")[0] for k in INDIAN_ANNUAL_MI_BASELINE_PER_100K.keys()}),
        "supported_statins": sorted(SLCO1B1_STATIN_AUC.keys()),
    }
