"""
PetriDish / BioReason — TB Differential Module.

Safety-critical scoring engine that runs BEFORE any autoimmune risk
score is generated. Implements tb_diff.md v1.0 scoring logic exactly
as specified.

Decision outcomes:
  TB_CLEAR              -> autoimmune scoring may proceed
  TB_CLEAR_PARTIAL      -> proceed with caveat (partial screen)
  TB_CANNOT_EXCLUDE     -> hold autoimmune scoring, refer
  TB_FLAG               -> TB workup referral, no autoimmune scoring
  TB_FLAG_URGENT        -> immediate referral (haemoptysis / HIV / cold abscess)
  INCOMPLETE            -> re-prompt; do not score

CRITICAL: This module's logic is PRE-VALIDATION. Per tb_diff.md section 11,
deployment requires sign-off by a senior rheumatologist, an infectious
disease physician, and a general physician with rural India experience,
plus ethics committee review and retrospective cohort validation against
the thresholds in 11.2. Every response carries an explicit guardrail
field marking it as not-for-clinical-use.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(prefix="/tb_differential", tags=["tb-differential"])


# ── State TB burden (Appendix A) ─────────────────────────────────────────────

STATE_BURDEN: dict[str, int] = {
    # Very high (> 300 per 100k) — +9
    "Bihar": 9, "Uttar Pradesh": 9, "UP": 9, "Jharkhand": 9,
    "Chhattisgarh": 9, "Madhya Pradesh": 9, "MP": 9,
    # High (200-300) — +6
    "Rajasthan": 6, "Gujarat": 6, "Maharashtra": 6,
    "Odisha": 6, "West Bengal": 6,
    # Moderate (100-200) — +3
    "Telangana": 3, "Andhra Pradesh": 3, "AP": 3,
    "Karnataka": 3, "Assam": 3, "Jammu and Kashmir": 3, "J&K": 3,
    # Lower — +0
    "Kerala": 0, "Himachal Pradesh": 0, "Goa": 0,
    "Tamil Nadu": 0, "Punjab": 0, "Haryana": 0,
    "Delhi": 0, "Uttarakhand": 0,
}


# ── Input schema (spec section 4) ────────────────────────────────────────────


class Symptom(BaseModel):
    present: Optional[bool] = None


class FeverSymptom(Symptom):
    duration_weeks: Optional[int] = None
    pattern: Optional[str] = None  # "evening_rise", "intermittent", "constant"
    max_temp_celsius: Optional[float] = None


class NightSweatsSymptom(Symptom):
    duration_weeks: Optional[int] = None


class WeightLossSymptom(Symptom):
    kg_over_months: Optional[float] = None
    months: Optional[int] = None


class CoughSymptom(Symptom):
    duration_weeks: Optional[int] = None
    productive: Optional[bool] = None
    haemoptysis: Optional[bool] = None


class JointPainSymptom(Symptom):
    distribution: Optional[str] = None  # "monoarticular", "polyarticular"
    symmetry: Optional[str] = None       # "symmetric", "asymmetric"
    joints_involved: list[str] = Field(default_factory=list)
    morning_stiffness_minutes: Optional[int] = None
    duration_weeks: Optional[int] = None


class LymphadenopathySymptom(Symptom):
    location: Optional[str] = None  # "cervical", "axillary", "multiple"


class Symptoms(BaseModel):
    fever: FeverSymptom = Field(default_factory=FeverSymptom)
    night_sweats: NightSweatsSymptom = Field(default_factory=NightSweatsSymptom)
    weight_loss: WeightLossSymptom = Field(default_factory=WeightLossSymptom)
    cough: CoughSymptom = Field(default_factory=CoughSymptom)
    joint_pain: JointPainSymptom = Field(default_factory=JointPainSymptom)
    lymphadenopathy: LymphadenopathySymptom = Field(default_factory=LymphadenopathySymptom)
    fatigue: Symptom = Field(default_factory=Symptom)
    rash: Symptom = Field(default_factory=Symptom)
    oral_ulcers: Symptom = Field(default_factory=Symptom)
    eye_symptoms: Symptom = Field(default_factory=Symptom)
    back_pain: Symptom = Field(default_factory=Symptom)
    photosensitive_rash: Symptom = Field(default_factory=Symptom)
    cold_abscess: Symptom = Field(default_factory=Symptom)
    sicca: Symptom = Field(default_factory=Symptom)
    dyspnoea: Symptom = Field(default_factory=Symptom)


class History(BaseModel):
    tb_contact: Optional[bool] = None
    tb_contact_type: Optional[str] = None  # "household", "other", "unknown"
    tb_contact_active: Optional[bool] = None  # active vs treatment-completed
    tb_contact_details: Optional[str] = None
    prior_tb: Optional[bool] = None
    prior_tb_treatment: Optional[bool] = None
    prior_tb_treatment_completed: Optional[bool] = None
    bcg_scar: Optional[bool] = None
    hiv_known: Optional[bool] = None
    diabetes: Optional[bool] = None
    immunosuppressants_current: Optional[bool] = None
    steroids_current: Optional[bool] = None
    steroids_dose_mg: Optional[float] = None
    autoimmune_family_history: Optional[bool] = None
    occupation: Optional[str] = None  # "healthcare", "teacher", "other"
    currently_on_anti_tb: Optional[bool] = None


class Geography(BaseModel):
    state: Optional[str] = None
    district_type: Optional[str] = None  # "rural", "urban"
    recent_travel_high_burden: Optional[bool] = None


class Labs(BaseModel):
    esr: Optional[float] = None
    crp: Optional[float] = None
    cbc_done: Optional[bool] = None
    lymphopenia: Optional[bool] = None
    anaemia_chronic: Optional[bool] = None
    mantoux_done: Optional[bool] = None
    mantoux_mm: Optional[float] = None
    xray_chest_done: Optional[bool] = None
    xray_apical_infiltrates: Optional[bool] = None
    ana_done: Optional[bool] = None
    ana_positive: Optional[bool] = None
    rf_done: Optional[bool] = None
    anti_ccp_done: Optional[bool] = None


class Patient(BaseModel):
    age: Optional[int] = None
    sex: Optional[str] = None
    state: Optional[str] = None
    occupation: Optional[str] = None
    patient_id: Optional[str] = None


class TbScreenRequest(BaseModel):
    patient: Patient = Field(default_factory=Patient)
    symptoms: Symptoms = Field(default_factory=Symptoms)
    history: History = Field(default_factory=History)
    geography: Geography = Field(default_factory=Geography)
    labs: Labs = Field(default_factory=Labs)


# ── Scoring engine (spec section 6) ──────────────────────────────────────────


def _score_constitutional(s: Symptoms) -> tuple[int, list[str]]:
    points, contribs = 0, []
    f = s.fever
    if f.present:
        # Evening rise pattern
        if f.pattern == "evening_rise":
            points += 10; contribs.append("fever_evening_rise(+10)")
        # Duration tiers (supersede, not additive)
        if f.duration_weeks and f.duration_weeks > 6:
            points += 12; contribs.append("fever_>6wk(+12)")
        elif f.duration_weeks and f.duration_weeks > 3:
            points += 8; contribs.append("fever_>3wk(+8)")
        if s.night_sweats.present:
            points += 4; contribs.append("fever+sweats_bonus(+4)")

    if s.night_sweats.present:
        points += 8; contribs.append("night_sweats(+8)")

    w = s.weight_loss
    if w.present and w.kg_over_months and w.kg_over_months > 3:
        points += 10; contribs.append("weight_loss_>3kg(+10)")
    elif w.present:
        points += 6; contribs.append("weight_loss_unexplained(+6)")

    return min(points, 30), contribs


def _score_respiratory(s: Symptoms) -> tuple[int, list[str]]:
    points, contribs = 0, []
    c = s.cough
    if c.present and c.duration_weeks and c.duration_weeks > 2 and c.productive:
        points += 10; contribs.append("productive_cough_>2wk(+10)")
    if c.haemoptysis:
        points += 15; contribs.append("haemoptysis(+15)")
    if c.present and s.fever.present and s.weight_loss.present:
        points += 5; contribs.append("classic_triad(+5)")
    if s.dyspnoea.present:
        points += 4; contribs.append("dyspnoea(+4)")
    return min(points, 25), contribs


def _score_joint(s: Symptoms) -> tuple[int, list[str]]:
    points, contribs = 0, []
    j = s.joint_pain
    if j.present:
        if j.distribution == "monoarticular":
            points += 12; contribs.append("monoarthritis(+12)")
        # Large joint check
        large_joints = {"hip", "knee", "shoulder", "right_hip", "left_hip",
                        "right_knee", "left_knee", "right_shoulder", "left_shoulder"}
        if any(joint.lower() in large_joints for joint in j.joints_involved):
            points += 8; contribs.append("large_joint(+8)")
        if j.distribution == "polyarticular" and j.symmetry == "asymmetric":
            points += 4; contribs.append("asymmetric_polyarthritis(+4)")
    if s.back_pain.present:
        points += 10; contribs.append("vertebral_back_pain(+10)")
    if s.cold_abscess.present:
        points += 15; contribs.append("cold_abscess(+15)")
    return min(points, 20), contribs


def _score_epidemiological(h: History, g: Geography, p: Patient) -> tuple[int, list[str]]:
    points, contribs = 0, []
    if h.tb_contact:
        if h.tb_contact_type == "household":
            points += 20; contribs.append("household_tb_contact(+20)")
        elif h.tb_contact_type == "other":
            points += 10; contribs.append("close_tb_contact(+10)")
        else:
            points += 12; contribs.append("tb_contact_unspecified(+12)")
    if h.prior_tb:
        if h.prior_tb_treatment_completed is False:
            points += 20; contribs.append("prior_tb_incomplete_tx(+20)")
        else:
            points += 15; contribs.append("prior_tb(+15)")

    state = (g.state or p.state or "").strip()
    burden = STATE_BURDEN.get(state, 0)
    if burden > 0:
        points += burden; contribs.append(f"state_{state}(+{burden})")
    if burden >= 6 and g.district_type == "rural":
        points += 3; contribs.append("rural_high_burden_bonus(+3)")
    if g.recent_travel_high_burden:
        # Use highest applicable geographic score if travel exceeds resident
        if burden < 6:
            points += 6 - burden; contribs.append("recent_travel_high_burden(+adj)")

    occ = (h.occupation or p.occupation or "").lower()
    if "health" in occ:
        points += 8; contribs.append("healthcare_worker(+8)")
    elif "teacher" in occ or "school" in occ:
        points += 4; contribs.append("teacher_enclosed_space(+4)")

    if h.hiv_known:
        points += 20; contribs.append("hiv_positive(+20)")
    if h.diabetes:
        points += 6; contribs.append("diabetes(+6)")
    if h.immunosuppressants_current:
        points += 15; contribs.append("immunosuppressant_current(+15)")
    if h.steroids_current and (h.steroids_dose_mg or 0) > 15:
        points += 12; contribs.append("steroids_>15mg(+12)")

    return min(points, 35), contribs


def _score_lymph(s: Symptoms) -> tuple[int, list[str]]:
    points, contribs = 0, []
    l = s.lymphadenopathy
    if l.present:
        loc = (l.location or "").lower()
        if "cervical" in loc:
            points += 10; contribs.append("cervical_lymphadenopathy(+10)")
        elif "axillary" in loc:
            points += 6; contribs.append("axillary_lymphadenopathy(+6)")
        elif "multiple" in loc:
            points += 10 + 5; contribs.append("multiple_node_groups(+15)")
    return min(points, 15), contribs


def _score_lab(labs: Labs, h: History) -> tuple[int, list[str]]:
    points, contribs = 0, []
    if labs.esr is not None:
        if labs.esr > 100:
            points += 10; contribs.append("esr_>100(+10)")
        elif labs.esr > 80:
            points += 6; contribs.append("esr_>80(+6)")
    if labs.lymphopenia:
        points += 8; contribs.append("lymphopenia(+8)")
    if labs.anaemia_chronic:
        points += 6; contribs.append("anaemia_chronic(+6)")
    if labs.mantoux_done and labs.mantoux_mm is not None:
        if labs.mantoux_mm >= 15 and h.bcg_scar:
            points += 8; contribs.append("mantoux_>15mm_bcg(+8)")
        elif labs.mantoux_mm >= 10 and not h.bcg_scar:
            points += 12; contribs.append("mantoux_>10mm_no_bcg(+12)")
    if labs.xray_chest_done and labs.xray_apical_infiltrates:
        points += 20; contribs.append("xray_apical_infiltrates(+20)")
    return min(points, 20), contribs


def _autoimmune_adjustment(s: Symptoms, h: History, labs: Labs) -> tuple[int, list[str]]:
    adj, contribs = 0, []
    j = s.joint_pain
    # Small joints (MCP/PIP) check
    small_joints = {"mcp", "pip", "metacarpophalangeal", "proximal interphalangeal"}
    is_small = any(any(sj in joint.lower() for sj in small_joints) for joint in j.joints_involved)
    if j.present and j.distribution == "polyarticular" and j.symmetry == "symmetric" and is_small:
        adj -= 8; contribs.append("symmetric_small_joint(-8)")
    if j.morning_stiffness_minutes and j.morning_stiffness_minutes > 60 and not s.fever.present:
        adj -= 6; contribs.append("morning_stiffness_>60min(-6)")
    if h.autoimmune_family_history:
        adj -= 10; contribs.append("autoimmune_family_history(-10)")
    if labs.ana_done and labs.ana_positive:
        adj -= 12; contribs.append("ana_positive(-12)")
    if s.oral_ulcers.present:
        adj -= 8; contribs.append("oral_ulcers(-8)")
    if s.photosensitive_rash.present:
        adj -= 12; contribs.append("photosensitive_rash(-12)")
    if s.sicca.present:
        adj -= 8; contribs.append("sicca_symptoms(-8)")
    if s.eye_symptoms.present:
        adj -= 8; contribs.append("uveitis_iritis(-8)")
    return adj, contribs


# ── Flag detection (spec section 7) ──────────────────────────────────────────


def _red_flags(req: TbScreenRequest) -> list[str]:
    flags = []
    if req.symptoms.cough.haemoptysis:
        flags.append("haemoptysis")
    if req.symptoms.cold_abscess.present:
        flags.append("cold_abscess_near_joint")
    if req.history.tb_contact and req.history.tb_contact_type == "household" and req.history.tb_contact_active:
        flags.append("household_contact_active_tb")
    if req.history.prior_tb and req.history.prior_tb_treatment_completed is False:
        flags.append("prior_tb_incomplete_treatment")
    if req.history.hiv_known:
        flags.append("hiv_positive")
    if req.history.immunosuppressants_current:
        # Combined with any TB feature
        any_tb_feature = (req.symptoms.fever.present or req.symptoms.cough.present or
                          req.symptoms.weight_loss.present or req.symptoms.night_sweats.present or
                          req.history.tb_contact or req.history.prior_tb)
        if any_tb_feature:
            flags.append("immunosuppressant_with_tb_feature")
    if req.symptoms.back_pain.present and (req.symptoms.fever.present or req.symptoms.weight_loss.present):
        flags.append("vertebral_constitutional_potts")
    if req.labs.xray_chest_done and req.labs.xray_apical_infiltrates:
        flags.append("xray_apical_infiltrates")
    return flags


def _amber_flags(req: TbScreenRequest) -> list[str]:
    flags = []
    if req.history.tb_contact and req.history.tb_contact_active is False:
        flags.append("household_tb_contact_past")
    w = req.symptoms.weight_loss
    if w.present and w.kg_over_months and w.kg_over_months > 5:
        flags.append("weight_loss_>5kg")
    if req.symptoms.fever.present and req.symptoms.fever.duration_weeks and req.symptoms.fever.duration_weeks > 6:
        flags.append("fever_6_weeks_plus")
    if req.symptoms.joint_pain.distribution == "monoarticular":
        flags.append("monoarthritis")
    if req.history.steroids_current:
        flags.append("current_corticosteroids")
    if req.history.diabetes and req.symptoms.cough.present and \
       req.symptoms.cough.duration_weeks and req.symptoms.cough.duration_weeks > 2:
        flags.append("diabetes_cough_>2wk")
    state = (req.geography.state or req.patient.state or "").strip()
    if STATE_BURDEN.get(state, 0) >= 6 and req.symptoms.cough.present:
        flags.append("high_burden_state_with_cough")
    if req.history.prior_tb and req.history.prior_tb_treatment_completed:
        flags.append("prior_tb_completed")
    return flags


# ── Required-field completeness (spec section 4.1, 8.3) ──────────────────────


def _completeness(req: TbScreenRequest) -> dict:
    required = [
        req.symptoms.fever.present, req.symptoms.night_sweats.present,
        req.symptoms.weight_loss.present, req.symptoms.cough.present,
        req.history.tb_contact, req.history.prior_tb,
        (req.geography.state or req.patient.state),
    ]
    populated = sum(1 for v in required if v is not None and v != "")
    optional = [
        req.symptoms.lymphadenopathy.present, req.symptoms.fatigue.present,
        req.symptoms.rash.present, req.symptoms.oral_ulcers.present,
        req.symptoms.back_pain.present, req.history.bcg_scar,
        req.history.hiv_known, req.history.diabetes,
        req.history.immunosuppressants_current, req.history.steroids_current,
        req.history.autoimmune_family_history, req.labs.esr,
        req.labs.crp, req.labs.mantoux_done, req.labs.xray_chest_done,
        req.labs.ana_done, req.labs.rf_done, req.labs.anti_ccp_done,
    ]
    opt_pop = sum(1 for v in optional if v is not None)
    # Minimum viable: fever / cough / tb_contact / prior_tb
    minimum_viable_populated = all(v is not None for v in [
        req.symptoms.fever.present, req.symptoms.cough.present,
        req.history.tb_contact, req.history.prior_tb,
    ])
    return {
        "required_fields_populated": populated,
        "required_fields_total": 7,
        "optional_fields_populated": opt_pop,
        "optional_fields_total": 18,
        "minimum_viable_satisfied": minimum_viable_populated,
        "full_screen_satisfied": populated == 7,
    }


def _confidence(comp: dict, partial: bool) -> str:
    if partial:
        return "partial"
    if comp["full_screen_satisfied"] and comp["optional_fields_populated"] >= 10:
        return "high"
    if comp["full_screen_satisfied"] and comp["optional_fields_populated"] >= 5:
        return "medium"
    if comp["full_screen_satisfied"]:
        return "low"
    return "partial"


# ── Differential generation ──────────────────────────────────────────────────


def _top_differentials(req: TbScreenRequest, red: list[str], amber: list[str], score: int) -> list[dict]:
    diffs = []
    s = req.symptoms
    h = req.history

    # TB_ACTIVE
    if s.cough.present and (s.fever.present or s.weight_loss.present):
        diffs.append({
            "condition": "TB_ACTIVE",
            "probability_tier": "high" if (red or score > 40) else "moderate",
            "supporting_features": [x for x in [
                "productive_cough" if s.cough.productive else None,
                "weight_loss" if s.weight_loss.present else None,
                "constitutional_symptoms" if s.fever.present else None,
                "household_contact" if h.tb_contact and h.tb_contact_type == "household" else None,
                "haemoptysis" if s.cough.haemoptysis else None,
            ] if x],
        })

    # TB_PONCET
    if s.joint_pain.present and (h.tb_contact or s.cough.present or s.fever.present):
        if s.joint_pain.distribution == "polyarticular":
            diffs.append({
                "condition": "TB_PONCET",
                "probability_tier": "moderate" if h.tb_contact else "low",
                "supporting_features": [x for x in [
                    "household_contact" if h.tb_contact else None,
                    "asymmetric_polyarthritis" if s.joint_pain.symmetry == "asymmetric" else None,
                    "constitutional_symptoms" if s.fever.present else None,
                ] if x],
            })

    # TB_ARTHRITIS
    if s.joint_pain.distribution == "monoarticular":
        diffs.append({
            "condition": "TB_ARTHRITIS",
            "probability_tier": "moderate",
            "supporting_features": ["monoarthritis"] + (
                ["large_joint"] if any(j.lower() in {"hip", "knee", "shoulder"} for j in s.joint_pain.joints_involved) else []
            ),
        })

    # BOTH_POSSIBLE
    autoimmune_signals = (
        h.autoimmune_family_history
        or (s.joint_pain.morning_stiffness_minutes and s.joint_pain.morning_stiffness_minutes > 30)
        or req.labs.ana_positive
        or s.oral_ulcers.present
    )
    if (h.tb_contact or score > 20) and autoimmune_signals:
        diffs.append({
            "condition": "BOTH_POSSIBLE",
            "probability_tier": "moderate",
            "supporting_features": [x for x in [
                "autoimmune_family_history" if h.autoimmune_family_history else None,
                f"morning_stiffness_{s.joint_pain.morning_stiffness_minutes}min" if s.joint_pain.morning_stiffness_minutes else None,
                "tb_contact" if h.tb_contact else None,
            ] if x],
        })

    # AUTOIMMUNE_ONLY
    if autoimmune_signals and not h.tb_contact and not red and not amber:
        diffs.append({
            "condition": "AUTOIMMUNE_ONLY",
            "probability_tier": "moderate" if score <= 15 else "low",
            "supporting_features": [x for x in [
                "morning_stiffness" if s.joint_pain.morning_stiffness_minutes else None,
                "small_joint_involvement" if any("mcp" in j.lower() or "pip" in j.lower() for j in s.joint_pain.joints_involved) else None,
                "ana_positive" if req.labs.ana_positive else None,
            ] if x] or ["polyarticular_symmetric_joint_pattern"],
        })

    # REACTIVE_POST_TB
    if h.prior_tb and s.joint_pain.present:
        diffs.append({
            "condition": "REACTIVE_POST_TB",
            "probability_tier": "low",
            "supporting_features": ["prior_tb", "joint_pain"],
        })

    return diffs[:4]


# ── Clinician note + investigations (Appendix B) ─────────────────────────────


def _recommended_investigations(decision: str, req: TbScreenRequest) -> list[str]:
    if decision in ("TB_CLEAR", "TB_CLEAR_PARTIAL"):
        return []
    inv = []
    if req.symptoms.cough.present:
        inv.append("Sputum AFB smear x 3 (morning samples)")
    inv.append("CBNAAT (GeneXpert MTB/RIF) — sputum or induced sputum (RNTCP centres)")
    if req.history.bcg_scar:
        inv.append("IGRA (QuantiFERON-TB Gold In-Tube) — preferred over Mantoux given BCG scar")
    else:
        inv.append("Mantoux TST (>=10mm positive in non-BCG)")
    inv.append("Chest X-ray PA view")
    inv.append("CBC with differential")
    inv.append("LFT (baseline before any anti-TB treatment)")
    if req.symptoms.joint_pain.distribution == "monoarticular":
        inv.append("Joint synovial fluid AFB smear + culture + GeneXpert")
    if req.symptoms.lymphadenopathy.present:
        inv.append("FNAC / excision biopsy of lymph node — histopathology for caseating granuloma")
    if decision == "TB_FLAG_URGENT":
        inv.append("Blood culture (BACTEC) — suspect disseminated/miliary TB")
    return inv


def _if_tb_excluded_then() -> list[str]:
    return [
        "Anti-CCP antibody",
        "Rheumatoid factor",
        "ANA screen + ENA panel",
        "ESR + CRP (repeat)",
        "X-ray hands bilateral (PA view)",
        "HLA-B27 if seronegative arthritis suspected",
        "Vitamin D, complement C3/C4 if SLE suspected",
    ]


IMMUNOSUPPRESSANT_WARNING = (
    "DO NOT START: methotrexate, hydroxychloroquine, sulfasalazine, leflunomide, "
    "azathioprine, mycophenolate, cyclosporine, or any biologic (TNF inhibitor, "
    "IL-6 inhibitor, JAK inhibitor) until TB has been adequately excluded by the "
    "investigations above. Starting immunosuppression in undiagnosed TB risks "
    "rapid dissemination, miliary TB, and TB meningitis."
)


def _clinician_summary(decision: str, req: TbScreenRequest, score: int) -> str:
    if decision == "TB_CLEAR":
        return ("TB screen negative based on current information. Autoimmune workup may proceed. "
                "If clinical picture changes (new respiratory symptoms, weight loss, contact history), re-screen.")
    if decision == "TB_CLEAR_PARTIAL":
        return ("TB screen negative on partial information (minimum viable mode). Autoimmune workup "
                "may proceed with caveat — recommend completing full TB screen at next visit.")
    if decision == "TB_FLAG_URGENT":
        return ("URGENT: A red-flag TB feature was identified (haemoptysis / cold abscess / HIV co-infection / "
                "Pott's-pattern / apical X-ray infiltrate). Immediate TB workup required. Do not initiate "
                "any immunosuppressive therapy.")
    if decision == "TB_FLAG":
        return (f"TB likely (adjusted score {score}). TB workup recommended before any autoimmune therapy. "
                "Do not initiate immunosuppressants.")
    return ("TB cannot be excluded based on the information provided. Autoimmune pathology is also "
            "possible. Do NOT initiate immunosuppressive therapy until TB has been adequately "
            "investigated. Refer to rheumatology AND infectious disease simultaneously.")


def _patient_message(decision: str) -> dict:
    if decision in ("TB_FLAG", "TB_FLAG_URGENT", "TB_CANNOT_EXCLUDE"):
        return {
            "language": "en+hi",
            "text_en": ("Your symptoms need both TB and joint-disease investigations before any new "
                        "medication is started. Please share this report with your doctor. Do not start "
                        "any new immunity-reducing medicines until the doctor reviews this."),
            "text_hi": ("Aapke symptoms ke liye TB aur joint disease dono ki jaanch zaroori hai pehle "
                        "koi bhi nayi dawai shuru karne se pehle. Yeh report apne doctor ko dikhayein. "
                        "Doctor ki salah ke bina koi immunity kam karne wali dawai shuru na karein."),
        }
    return {
        "language": "en+hi",
        "text_en": "TB risk appears low on this screen. Your doctor may proceed with the autoimmune workup.",
        "text_hi": "Is screen ke aadhar par TB ka khatra kam dikh raha hai. Aapke doctor autoimmune jaanch jaari rakh sakte hain.",
    }


# ── Decision engine ──────────────────────────────────────────────────────────


def compute(req: TbScreenRequest) -> dict:
    comp = _completeness(req)

    # INCOMPLETE — can't even run minimum viable
    if not comp["minimum_viable_satisfied"]:
        return {
            "decision": "INCOMPLETE",
            "tb_score_raw": 0,
            "autoimmune_adjustment": 0,
            "tb_score_adjusted": 0,
            "confidence": "partial",
            "red_flags": [],
            "amber_flags": [],
            "top_differentials": [],
            "pipeline_action": "RE_PROMPT_PATIENT",
            "urgent": False,
            "score_breakdown": {},
            "data_completeness": comp,
        }

    # Score breakdown
    breakdown = {}
    raw = 0
    for label, fn in [
        ("constitutional", lambda: _score_constitutional(req.symptoms)),
        ("respiratory",    lambda: _score_respiratory(req.symptoms)),
        ("joint",          lambda: _score_joint(req.symptoms)),
        ("epidemiological",lambda: _score_epidemiological(req.history, req.geography, req.patient)),
        ("lymph",          lambda: _score_lymph(req.symptoms)),
        ("lab",            lambda: _score_lab(req.labs, req.history)),
    ]:
        pts, contribs = fn()
        breakdown[label] = {"points": pts, "contributors": contribs}
        raw += pts

    adj, adj_contribs = _autoimmune_adjustment(req.symptoms, req.history, req.labs)
    breakdown["autoimmune_adjustment"] = {"points": adj, "contributors": adj_contribs}
    adjusted = raw + adj

    red = _red_flags(req)
    amber = _amber_flags(req)
    partial = not comp["full_screen_satisfied"]

    # Decision rules (spec 7.3)
    urgent_red = {"haemoptysis", "hiv_positive", "cold_abscess_near_joint",
                  "xray_apical_infiltrates", "vertebral_constitutional_potts"}
    if any(r in urgent_red for r in red):
        decision = "TB_FLAG_URGENT"
        pipeline_action = "URGENT_TB_REFERRAL"
        urgent = True
    elif red or adjusted > 40:
        decision = "TB_FLAG"
        pipeline_action = "TB_WORKUP_REFERRAL_NO_AUTOIMMUNE_SCORING"
        urgent = False
    elif 16 <= adjusted <= 40 or amber:
        decision = "TB_CANNOT_EXCLUDE"
        pipeline_action = "HOLD_AUTOIMMUNE_SCORING"
        urgent = False
    elif adjusted <= 15 and not red and not amber and not partial:
        decision = "TB_CLEAR"
        pipeline_action = "PROCEED_TO_AUTOIMMUNE_SCORING"
        urgent = False
    elif adjusted <= 15 and partial:
        decision = "TB_CLEAR_PARTIAL"
        pipeline_action = "PROCEED_TO_AUTOIMMUNE_SCORING_WITH_CAVEAT"
        urgent = False
    else:
        decision = "TB_CANNOT_EXCLUDE"
        pipeline_action = "HOLD_AUTOIMMUNE_SCORING"
        urgent = False

    top_diffs = _top_differentials(req, red, amber, adjusted)

    return {
        "decision": decision,
        "tb_score_raw": raw,
        "autoimmune_adjustment": adj,
        "tb_score_adjusted": adjusted,
        "confidence": _confidence(comp, partial),
        "red_flags": red,
        "amber_flags": amber,
        "top_differentials": top_diffs,
        "pipeline_action": pipeline_action,
        "urgent": urgent,
        "score_breakdown": breakdown,
        "data_completeness": comp,
    }


# ── Endpoint ─────────────────────────────────────────────────────────────────


PRE_VALIDATION_NOTICE = (
    "PRE-VALIDATION — NOT FOR CLINICAL USE. This module's scoring logic has "
    "not yet been validated against the retrospective cohort thresholds in "
    "tb_diff.md section 11.2 (250+ cases, AIIMS / PGIMER source) and has not "
    "been signed off by the required clinical reviewers (rheumatologist + ID "
    "physician + rural GP + ethics committee). Output is for design review "
    "and lab collaboration discussions only."
)


@router.post("/screen")
async def tb_screen(req: TbScreenRequest) -> dict:
    """TB Differential — safety-critical pre-autoimmune screen.

    Implements tb_diff.md v1.0 scoring + decision logic. Returns the
    decision, score breakdown, flags, top differentials, clinician note,
    recommended investigations, and the immunosuppressant warning when
    relevant. Carries a non-clinical-use guardrail field.
    """
    result = compute(req)
    decision = result["decision"]

    clinician_note = {
        "summary": _clinician_summary(decision, req, result["tb_score_adjusted"]),
        "recommended_investigations": _recommended_investigations(decision, req),
        "if_tb_excluded_then": _if_tb_excluded_then() if decision in ("TB_FLAG", "TB_FLAG_URGENT", "TB_CANNOT_EXCLUDE") else [],
        "specialist_pathway": (
            "Refer to rheumatology AND infectious disease simultaneously. Do not wait for TB "
            "results before rheumatology referral — they can work up in parallel with TB exclusion "
            "as the gate for treatment initiation."
        ) if decision != "TB_CLEAR" else "",
        "warning": IMMUNOSUPPRESSANT_WARNING if decision in ("TB_FLAG", "TB_FLAG_URGENT", "TB_CANNOT_EXCLUDE") else "",
    }

    return {
        "module": "tb_differential",
        "version": "1.0",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "patient_id": req.patient.patient_id,
        "result": result,
        "clinician_note": clinician_note,
        "patient_message": _patient_message(decision),
        "data_completeness": result["data_completeness"],
        "guardrail": {
            "status": "pre_validation",
            "notice": PRE_VALIDATION_NOTICE,
            "validation_roadmap_url": "/for-labs",
        },
    }


@router.get("/state_burden")
async def state_burden() -> dict:
    """Reference table of India TB burden by state (Appendix A)."""
    return {
        "burden_table": [
            {"state": k, "score_modifier": v} for k, v in STATE_BURDEN.items()
        ],
        "source": "India TB Report 2023, Central TB Division, Ministry of Health",
    }
