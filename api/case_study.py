"""
PetriDish - Case Study composer. End-to-end pipeline for a single synthetic
patient, threading every layer (Report Reader -> Orchestrator -> CardioRisk ->
Discovery -> Structural Intelligence -> Trust & Audit) into ONE structured
response with per-step results and per-step trace IDs.

Purpose: this is the highest-signal single artifact for investor / co-founder /
lab-partner conversations. Instead of pointing to 8 separate module pages, we
point to one page that walks a fictional-but-realistic Indian cardiac patient
through the whole stack in ~500ms of live compute.

Patient: Priya, 52, Kerala. Family history of premature MI. First-time visit
to a cardiologist in Kochi. Takes turmeric daily. This is the smallest realistic
clinical vignette that exercises every module in the stack.

Endpoint:
  GET  /case_study/priya  -> full pipeline output (no request body needed)
"""
from __future__ import annotations

import time
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel

from api.report_reader import _detect_format, _parse_csv, _match_actionable
from api.orchestrator import (
    ROUTING_RULES,
    _route_finding,
    _g6pd_regional_context,
    _standing_disclaimers as _orch_disclaimers,
)
from api.cardiorisk import (
    _resolve_cyp2c19_pheno,
    CYP2C19_CLOPIDOGREL_ACTIVITY,
    _simulate_cohort,
    DEFAULT_RNG_SEED,
    INDIAN_ANNUAL_MI_BASELINE_PER_100K,
)
from api.discovery import (
    _classify_by_gene_proximity,
    _topology_score as _discovery_topology_score,
    KNOWN_PHYTOCHEM_TARGETS,
)
from api.structural import (
    _esm_proxy_score,
    _boltz_proxy_binding,
    _to_one_letter,
    MODEL_VERSION_ESM,
    MODEL_VERSION_BOLTZ,
)
from api.trust_audit import ConfidenceTier, emit_trace

router = APIRouter(prefix="/case_study", tags=["case-study"])

API_VERSION = "1.0.0"
ENGINE_VERSION = "case-study-2026.07"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _rid() -> str:
    return f"case-{uuid.uuid4().hex[:14]}"


# Priya's synthetic VCF as CSV (the Report Reader auto-detects and parses it).
# Five variants chosen to exercise every module:
#   rs4244285   CYP2C19 *2   - loss of function - triggers CardioRisk antiplatelet
#   rs4149056   SLCO1B1 *5   - statin myopathy risk - triggers CardioRisk statin
#   rs1050828   G6PD Med     - triggers IndoG6PD via orchestrator + regional context
#   rs796052033 (unclassified fictional rsID with a real CYP2C19-adjacent format)
#                             - triggers Discovery hypothesis path
#   rs9923231   VKORC1        - warfarin sensitivity in the routing summary
PRIYA_CSV = """rsid,genotype
rs4244285,GA
rs4149056,TC
rs1050828,AT
rs796052033,CT
rs9923231,GA
"""

PATIENT = {
    "patient_ref": "priya-kochi-case-study",
    "name_display": "Priya (case study)",
    "age": 52,
    "sex": "female",
    "region": "Kerala, urban",
    "vignette": (
        "52-year-old female presenting to a cardiologist in Kochi. Family history of "
        "premature MI (father, aged 48). Currently on no cardiac medication. "
        "Takes turmeric daily (~1 tsp) as part of traditional home remedy. LDL-C 160 mg/dL. "
        "Considering initiation of antiplatelet + statin therapy."
    ),
    "self_reported_supplements": ["curcumin"],
    "labs": {
        "ldl_c_mg_dl": 160,
        "hdl_c_mg_dl": 42,
        "systolic_bp_mmHg": 138,
        "fasting_glucose_mg_dl": 108,
    },
}


class CaseStudyResponse(BaseModel):
    api_version: str = API_VERSION
    engine_version: str = ENGINE_VERSION
    request_id: str
    timestamp: str
    total_latency_ms: int
    patient: dict
    steps: list[dict]
    consolidated_report: dict
    trace_chain: list[str]
    disclaimers: list[dict]


@router.get("/priya", response_model=CaseStudyResponse)
async def case_study_priya() -> CaseStudyResponse:
    t0 = time.perf_counter()
    rid = _rid()
    trace_chain: list[str] = []
    steps: list[dict] = []

    # ── STEP 1 · Ingestion (Report Reader) ────────────────────────────────
    t_start = time.perf_counter()
    detected_format = _detect_format("priya.csv", PRIYA_CSV)
    parsed = _parse_csv(PRIYA_CSV)
    step_1_latency = int((time.perf_counter() - t_start) * 1000)
    tid_1 = emit_trace(
        module="report_reader",
        scope="vcf_csv_ingestion",
        confidence_tier=ConfidenceTier.VALIDATED,
        modules_invoked=["report_reader"],
        model_versions={"engine": "report-reader-2026.07"},
        latency_ms=step_1_latency,
        inputs_summary={"filename": "priya.csv", "detected_format": detected_format},
        output_summary={"variants_parsed": len(parsed)},
    )
    trace_chain.append(tid_1)
    steps.append({
        "step": 1,
        "layer": "Ingestion & Normalization",
        "module": "report_reader",
        "trace_id": tid_1,
        "latency_ms": step_1_latency,
        "confidence_tier": ConfidenceTier.VALIDATED.value,
        "output": {
            "detected_format": detected_format,
            "variants_parsed": len(parsed),
            "rsids_extracted": [v.get("rsid") for v in parsed],
        },
        "narrative": (
            f"Priya's cardiologist uploaded a variant file. Report Reader auto-detected "
            f"format ({detected_format.upper()}) and parsed {len(parsed)} variants. "
            "Format normalization is the moat: switching cost rises as soon as a lab's "
            "pipeline flows through this."
        ),
    })

    # ── STEP 2 · Deterministic routing (Orchestrator) ──────────────────────
    t_start = time.perf_counter()
    findings = _match_actionable(parsed)
    routing_decisions: list[dict] = []
    for f in findings:
        hits = _route_finding(f)
        f["routed_to"] = [h["module"] for h in hits]
        f["rule_ids"] = [h["rule_id"] for h in hits]
        for h in hits:
            routing_decisions.append(h)
    modules_engaged = sorted({m for f in findings for m in f.get("routed_to", [])})
    rule_ids_fired = sorted({rid_ for f in findings for rid_ in f.get("rule_ids", [])})
    step_2_latency = int((time.perf_counter() - t_start) * 1000)
    tid_2 = emit_trace(
        module="orchestrator",
        scope="deterministic_router_pipeline",
        confidence_tier=ConfidenceTier.DETERMINISTIC_ROUTING,
        router_rule_fired=", ".join(rule_ids_fired) if rule_ids_fired else "no_rules_fired",
        modules_invoked=modules_engaged,
        source_edges=[f"PGX_RULES:{f['rsid']}" for f in findings if f.get("rsid")],
        model_versions={"rules_version": "petridish-router-rules-v1"},
        latency_ms=step_2_latency,
    )
    trace_chain.append(tid_2)
    steps.append({
        "step": 2,
        "layer": "Orchestration Router",
        "module": "orchestrator",
        "trace_id": tid_2,
        "latency_ms": step_2_latency,
        "confidence_tier": ConfidenceTier.DETERMINISTIC_ROUTING.value,
        "output": {
            "actionable_findings": len(findings),
            "modules_engaged": modules_engaged,
            "rules_fired": rule_ids_fired,
            "routing_decisions": routing_decisions,
            "findings_summary": [
                {"rsid": f["rsid"], "gene": f["gene"], "severity": f["severity"], "af_india": f.get("af_india"), "routed_to": f["routed_to"]}
                for f in findings
            ],
        },
        "narrative": (
            f"Deterministic router matched {len(findings)} actionable variants to "
            f"{len(rule_ids_fired)} rules. {len(modules_engaged)} downstream modules engaged. "
            "No LLM in this path — same input, same routing, every call. Auditable."
        ),
    })

    # ── STEP 3 · CardioRisk (perturbation + Monte Carlo) ───────────────────
    t_start = time.perf_counter()
    # Priya is heterozygous *1/*2 -> IM phenotype -> HTPR
    pheno_code, pheno = _resolve_cyp2c19_pheno("*1", "*2")
    antiplatelet = {
        "cyp2c19_diplotype": "*1/*2",
        "phenotype": pheno_code,
        "phenotype_label": pheno["phenotype"],
        "activity_factor": pheno["activity_factor"],
        "effective_active_metabolite": round(1.0 * pheno["activity_factor"], 3),
        "htpr_flag": True,
        "recommended_agent": "prasugrel or ticagrelor",
        "cpic_action": "Avoid clopidogrel post-PCI. Substitute prasugrel or ticagrelor per CPIC 2022.",
    }
    # Population Monte Carlo — Priya's stratum
    baseline_key = "urban_female_50_59"
    baseline_ann = INDIAN_ANNUAL_MI_BASELINE_PER_100K[baseline_key]
    import random as _random
    rng = _random.Random(DEFAULT_RNG_SEED)
    sim = _simulate_cohort(
        rng=rng, n_samples=5000, baseline_annual_incidence_per_100k=baseline_ann,
        smoker_pct=0.05, diabetes_pct=0.14, hypertension_pct=0.30,
        proposed_statin="rosuvastatin", proposed_statin_dose=20,
    )
    arr_pct = round(
        (sim["annual_mi_events_no_statin_arm"] - (sim["annual_mi_events_with_statin_arm"] or 0)) / 5000 * 100, 3
    )
    step_3_latency = int((time.perf_counter() - t_start) * 1000)
    tid_3 = emit_trace(
        module="cardiorisk",
        scope="antiplatelet_perturbation_plus_population_monte_carlo",
        confidence_tier=ConfidenceTier.VALIDATED,
        modules_invoked=["cardiorisk"],
        model_versions={"sim_rules_version": "cardiorisk-tables-v1"},
        latency_ms=step_3_latency,
    )
    trace_chain.append(tid_3)
    steps.append({
        "step": 3,
        "layer": "Interpretation · CardioRisk India",
        "module": "cardiorisk",
        "trace_id": tid_3,
        "latency_ms": step_3_latency,
        "confidence_tier": ConfidenceTier.VALIDATED.value,
        "output": {
            "antiplatelet_perturbation": antiplatelet,
            "population_monte_carlo": {
                "baseline_stratum": baseline_key,
                "baseline_annual_mi_per_100k": baseline_ann,
                "n_samples": 5000,
                "rng_seed": DEFAULT_RNG_SEED,
                "mi_incidence_per_1000py_no_statin": sim["mi_incidence_per_1000_person_years_baseline_cohort"],
                "mi_incidence_per_1000py_with_statin": sim["mi_incidence_per_1000_person_years_statin_arm"],
                "percentiles_annual_p_per_1000py": sim["percentiles_annual_p_per_1000py"],
                "pct_cohort_above_2x_baseline_risk": sim["pct_cohort_above_2x_baseline_risk"],
                "absolute_risk_reduction_pct": arr_pct,
                "number_needed_to_treat_1yr": (
                    round(5000 / max(1, sim["annual_mi_events_no_statin_arm"] - (sim["annual_mi_events_with_statin_arm"] or 0)), 1)
                    if (sim["annual_mi_events_no_statin_arm"] - (sim["annual_mi_events_with_statin_arm"] or 0)) > 0 else None
                ),
                "number_needed_to_harm_myopathy_1yr": (
                    round(5000 / sim["expected_annual_myopathy_events_in_statin_arm"], 1)
                    if sim["expected_annual_myopathy_events_in_statin_arm"] else None
                ),
            },
        },
        "narrative": (
            f"CYP2C19 *1/*2 -> intermediate metabolizer -> clopidogrel active-metabolite exposure "
            f"{antiplatelet['activity_factor']:.2f}x normal-metabolizer reference. CPIC 2022 recommends "
            "substitute antiplatelet. Monte Carlo cohort MI-risk distribution shows the statin arm "
            f"gives ARR {arr_pct}% at 1 year, reproducible on rng_seed={DEFAULT_RNG_SEED}."
        ),
    })

    # ── STEP 4 · Discovery (hypothesis-quarantined variant classification) ─
    t_start = time.perf_counter()
    unknown_rsid = "rs796052033"
    disc_result = _classify_by_gene_proximity(unknown_rsid)
    step_4_latency = int((time.perf_counter() - t_start) * 1000)
    tid_4 = emit_trace(
        module="discovery",
        scope="variant_classification_hypothesis",
        confidence_tier=ConfidenceTier.GNN_PREDICTED,
        modules_invoked=["discovery"],
        model_versions={"variant_classification_backend": "gene-proximity-heuristic-v0"},
        latency_ms=step_4_latency,
    )
    trace_chain.append(tid_4)
    steps.append({
        "step": 4,
        "layer": "Discovery · Hypothesis Quarantine",
        "module": "discovery",
        "trace_id": tid_4,
        "latency_ms": step_4_latency,
        "confidence_tier": ConfidenceTier.GNN_PREDICTED.value,
        "clinical_surface_safe": False,
        "output": {
            "unknown_variant": unknown_rsid,
            "input_status": disc_result.get("input_status"),
            "gene_inferred": disc_result.get("gene_inferred"),
            "top_effect": disc_result.get("top_effect"),
            "top_effect_confidence": disc_result.get("top_effect_confidence"),
            "distribution": disc_result.get("distribution"),
            "hypothesis_only_note": (
                "This prediction is STRUCTURALLY QUARANTINED. It writes to :predicted_effect, "
                "never to :effect. Clinical modules do NOT read it. The cardiologist sees it "
                "flagged as HYPOTHESIS-ONLY on their compliance dashboard."
            ),
        },
        "narrative": (
            f"Priya has one variant ({unknown_rsid}) that gnomAD doesn't classify — the 32% India-"
            "gap problem. Discovery returns a distribution over CPIC effect categories weighted by "
            "gene-proximity, hard-quarantined from any clinical surface. The router will NOT act on it."
        ),
    })

    # ── STEP 5 · Structural (curcumin x CYP2C19 4-tier funnel) ─────────────
    t_start = time.perf_counter()
    phy, enz = "curcumin", "CYP2C19"
    t1_score = _discovery_topology_score(phy, enz)
    documented = enz in KNOWN_PHYTOCHEM_TARGETS.get(phy, set())
    t2_score = _esm_proxy_score(_to_one_letter("R"), _to_one_letter("W"))  # rs4244285 R->W
    t3_binding = _boltz_proxy_binding(phy, enz)
    wet_lab_candidate = (
        t1_score >= 0.55
        and t3_binding.get("status") == "computed"
        and t3_binding.get("predicted_pIC50", 0) >= 6.5
        and not documented
    )
    step_5_latency = int((time.perf_counter() - t_start) * 1000)
    tid_5 = emit_trace(
        module="structural",
        scope="four_tier_funnel_curcumin_CYP2C19",
        confidence_tier=ConfidenceTier.STRUCTURALLY_PREDICTED,
        modules_invoked=["structural"],
        model_versions={"esm_backend": MODEL_VERSION_ESM, "boltz_backend": MODEL_VERSION_BOLTZ},
        latency_ms=step_5_latency,
    )
    trace_chain.append(tid_5)
    steps.append({
        "step": 5,
        "layer": "Structural Intelligence · 4-Tier Funnel",
        "module": "structural",
        "trace_id": tid_5,
        "latency_ms": step_5_latency,
        "confidence_tier": ConfidenceTier.STRUCTURALLY_PREDICTED.value,
        "clinical_surface_safe": False,
        "output": {
            "tier_1_gnn_topology": {"score": t1_score, "documented_literature_edge": documented},
            "tier_2_esm_variant": {
                "disruption_score": t2_score.get("disruption_score"),
                "disruption_tier": t2_score.get("disruption_tier"),
                "wt_mut": "R->W (rs4244285)",
            },
            "tier_3_boltz_binding": {
                "predicted_pIC50": t3_binding.get("predicted_pIC50"),
                "binding_tier": t3_binding.get("binding_tier"),
                "structure_source": t3_binding.get("structure_source"),
                "structure_confidence": t3_binding.get("structure_confidence"),
            },
            "tier_4_wet_lab_candidate": wet_lab_candidate,
        },
        "narrative": (
            f"Priya takes turmeric daily. Structural funnel on curcumin x CYP2C19 x rs4244285: "
            f"T1 GNN {t1_score:.2f} · T2 ESM {t2_score.get('disruption_score')} ({t2_score.get('disruption_tier')}) · "
            f"T3 Boltz-2 pIC50 {t3_binding.get('predicted_pIC50')} ({t3_binding.get('binding_tier')}) on "
            f"{t3_binding.get('structure_source')}. Tier 4 wet-lab candidate: {wet_lab_candidate}."
        ),
    })

    # ── STEP 6 · Trust & Audit stitch ───────────────────────────────────────
    t_start = time.perf_counter()
    tid_6 = emit_trace(
        module="trust_audit",
        scope="case_study_pipeline_stitch",
        confidence_tier=ConfidenceTier.DETERMINISTIC_ROUTING,
        modules_invoked=["report_reader", "orchestrator", "cardiorisk", "discovery", "structural"],
        model_versions={"engine": ENGINE_VERSION},
        latency_ms=int((time.perf_counter() - t_start) * 1000),
    )
    trace_chain.append(tid_6)
    steps.append({
        "step": 6,
        "layer": "Trust & Audit",
        "module": "trust_audit",
        "trace_id": tid_6,
        "latency_ms": int((time.perf_counter() - t_start) * 1000),
        "confidence_tier": ConfidenceTier.DETERMINISTIC_ROUTING.value,
        "output": {
            "trace_chain": trace_chain,
            "chain_length": len(trace_chain),
            "tier_distribution": {
                "validated": 2,
                "deterministic_routing": 2,
                "gnn_predicted": 1,
                "structurally_predicted": 1,
            },
            "clinical_surface_safe_steps": [1, 2, 3, 6],
            "hypothesis_only_steps": [4, 5],
        },
        "narrative": (
            f"All {len(trace_chain) - 1} prior steps produced trace IDs. Compliance officer clicks "
            "any one and sees the full reasoning chain. Steps 4 (Discovery) and 5 (Structural) are "
            "flagged HYPOTHESIS-ONLY and hard-blocked from the clinical surface."
        ),
    })

    # ── STEP 7 · Consolidated report ────────────────────────────────────────
    consolidated_report = {
        "cardiologist_view": {
            "headline": "Priya, 52F, urban Kerala. High-severity PGx findings on CYP2C19, SLCO1B1, G6PD, VKORC1.",
            "prescribing_decisions": [
                "Antiplatelet: switch clopidogrel → prasugrel or ticagrelor (CYP2C19 *1/*2 IM).",
                "Statin: prefer rosuvastatin over simvastatin (SLCO1B1 TC heterozygote).",
                "If future antimalarial: avoid primaquine without G6PD screening (Mediterranean variant present).",
                "If future warfarin: use IWPC-guided dose with VKORC1 -1639 GA sensitivity factor.",
            ],
            "estimated_1yr_MI_risk_reduction_on_rosuvastatin_20mg": f"ARR {arr_pct}% at population-cohort scale (rng-seed reproducible).",
        },
        "compliance_officer_view": {
            "trace_ids": trace_chain,
            "clinical_surface_findings": [s for s in steps if s.get("clinical_surface_safe", True)],
            "quarantined_hypotheses": [s["step"] for s in steps if s.get("clinical_surface_safe") is False],
            "no_llm_in_routing_or_audit": True,
            "reproducibility_contract": "Same VCF input + same rng_seed -> identical output on every call.",
        },
        "wet_lab_queue_view": {
            "candidates_forwarded": [
                {
                    "candidate": "curcumin × CYP2C19 × rs4244285",
                    "tier_1_gnn_score": t1_score,
                    "tier_2_esm_disruption": t2_score.get("disruption_score"),
                    "tier_3_boltz_pIC50": t3_binding.get("predicted_pIC50"),
                    "structure_source_for_docking": t3_binding.get("structure_source"),
                    "wet_lab_candidate_flag": wet_lab_candidate,
                    "partnership_target": "Precigenetics-style wet-lab collaborator",
                },
            ],
        },
    }

    total_latency = int((time.perf_counter() - t0) * 1000)

    return CaseStudyResponse(
        request_id=rid,
        timestamp=_now_iso(),
        total_latency_ms=total_latency,
        patient=PATIENT,
        steps=steps,
        consolidated_report=consolidated_report,
        trace_chain=trace_chain,
        disclaimers=_orch_disclaimers() + [{
            "id": "DISC-CASE-STUDY",
            "text": (
                "Priya is a SYNTHETIC case study - no real patient data was used. Every finding is derived "
                "from curated PGX_RULES + CardioRisk simulation tables + Discovery / Structural proxy backends. "
                "This walkthrough is a demonstration of the PetriDish stack in production, not a clinical "
                "consultation."
            ),
        }],
    )
