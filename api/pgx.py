"""
BioReason PGx Safety API — stateless prescription-time pharmacogenomic alerts.

The Indian Pharmacogenomic Safety Layer at Point of Care (Solution 3 from
the strategic roadmap). Designed to be embedded into hospital prescribing
systems (MocDoc, Practo, Meddbase, ABDM-linked EHRs) and CDSS dashboards.

Stateless, sub-200ms, JSON in / JSON out. No patient record required.

Endpoints:
  POST /pgx/check        Real-time prescription safety check
  POST /pgx/batch        Bulk check (e.g. EHR pre-discharge medication review)
  GET  /pgx/drugs        List drugs covered by the PGx layer
  GET  /pgx/variants     List variants tracked + their Indian frequencies
"""

from __future__ import annotations

import csv
import io
import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from pydantic import BaseModel, Field

from api.firebase_auth import verify_user

from api.patient import (  # noqa: E402
    PGX_RULES,
    INDIAN_STATES_HIGH_BURDEN,
    log_event,
)

router = APIRouter(prefix="/pgx", tags=["pgx-safety"])


# ── Versioning + audit infrastructure (Build & Launch Reference §8) ──────────

API_VERSION = "1.1.0"
ENGINE_VERSION = "petridish-engine-2026.06"
CPIC_GUIDELINE_VERSION = "CPIC-2024"  # TODO §10 landmine #4: bump to 2025 after clinical review
BUILD_DATE = "2026-06-16"
SLA_TARGET_P95_MS = 200
SLA_TARGET_UPTIME = 0.995  # 99.5% — stated, not measured

_RUNTIME_START_TS = time.time()
_RUNTIME_CHECK_COUNT = 0


def _request_id() -> str:
    return f"pgx-{uuid.uuid4().hex[:16]}"


def _audit_log_id() -> str:
    return f"audit-{uuid.uuid4().hex[:20]}"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ── Models ───────────────────────────────────────────────────────────────────


class PgxCheckRequest(BaseModel):
    """Single prescription check.

    Either supply known variants (genotype-driven), OR demographics for
    population-prior alerts when genotype is unknown.
    """

    drug: str = Field(description="Drug name being prescribed (e.g. 'Clopidogrel')")
    variants: list[str] = Field(default_factory=list, description="Known rsids the patient carries")
    age: Optional[int] = None
    sex: Optional[str] = None
    state: Optional[str] = Field(default=None, description="Indian state of origin (drives endemic risk)")
    ethnicity: Optional[str] = None
    indication: Optional[str] = Field(default=None, description="Clinical indication, e.g. 'ACS'")


class PgxAlert(BaseModel):
    severity: str
    severity_score: int
    variant: Optional[str]
    gene: Optional[str]
    star_allele: Optional[str]
    af_india: Optional[float]
    af_global: Optional[float]
    category: str  # 'genotype-confirmed' | 'population-prior' | 'no-alert'
    message: str
    action: str
    alternatives: list[str]
    test_recommended: bool


class SourceCitation(BaseModel):
    """Provenance for a single response field. Build & Launch Ref §8."""
    field: str
    source: str  # e.g. "CPIC clopidogrel guideline"
    evidence_level: Optional[str] = None  # CPIC level: "1A" | "1B" | "2A" | "2B"
    url: Optional[str] = None
    pmid: Optional[str] = None


class DataCompleteness(BaseModel):
    """Completeness fields surfaced on every output per §8."""
    genotype_provided: bool
    state_provided: bool
    ethnicity_provided: bool
    indication_provided: bool
    fields_populated: int
    fields_total: int


class PgxCheckResponse(BaseModel):
    # Hardened envelope (Build & Launch Reference §8)
    api_version: str = API_VERSION
    request_id: str
    audit_log_id: str
    timestamp: str
    latency_ms: int
    confidence: str  # 'high' | 'medium' | 'low'
    data_completeness: DataCompleteness
    source_citations: list[SourceCitation]

    # Clinical fields
    drug: str
    drug_normalised: str
    sensitivity: str  # 'high' | 'moderate' | 'none'
    overall_severity: str  # 'HIGH' | 'MODERATE' | 'INFO' | 'NONE'
    alerts: list[PgxAlert]
    safer_alternatives: list[dict]
    indian_context: dict
    grounding_contract: str = "no entity outside graph result rows"
    response_time_hint: str = "Use this output verbatim in clinician-facing alerts."


class BatchCheckRequest(BaseModel):
    drugs: list[str] = Field(description="List of drug names being prescribed concurrently")
    variants: list[str] = Field(default_factory=list)
    state: Optional[str] = None
    ethnicity: Optional[str] = None


# ── Curated alternatives (KG-derived, hand-validated) ────────────────────────

# When a drug is flagged HIGH for a variant, what's the safer choice?
# These are CPIC-aligned, India-relevant alternatives.
SAFER_ALTERNATIVES = {
    "clopidogrel": [
        {"name": "Ticagrelor", "rationale": "CYP2C19-independent, direct P2Y12 inhibitor. CPIC Level A."},
        {"name": "Prasugrel", "rationale": "CYP2C19-independent activation. Standard alternative for *2 carriers."},
    ],
    "warfarin": [
        {"name": "Apixaban",  "rationale": "DOAC, no CYP2C9/VKORC1 dosing dependency"},
        {"name": "Rivaroxaban","rationale": "DOAC, fixed dosing, no INR monitoring"},
    ],
    "primaquine": [
        {"name": "Tafenoquine", "rationale": "Single-dose alternative; STILL requires G6PD screening but better safety in deficient patients per CPIC 2018"},
    ],
    "azathioprine": [
        {"name": "Methotrexate", "rationale": "Non-thiopurine immunosuppressant, no TPMT dependency"},
    ],
    "6-mercaptopurine": [
        {"name": "Methotrexate", "rationale": "Non-thiopurine alternative"},
    ],
    "thioguanine": [
        {"name": "Methotrexate", "rationale": "Non-thiopurine alternative"},
    ],
    "codeine": [
        {"name": "Morphine",   "rationale": "Active drug — no CYP2D6 activation needed"},
        {"name": "Oxycodone",  "rationale": "Less CYP2D6-dependent"},
    ],
    "tramadol": [
        {"name": "Tapentadol", "rationale": "Direct mu-opioid + NRI; no CYP2D6 activation step"},
    ],
    "simvastatin": [
        {"name": "Rosuvastatin", "rationale": "Less affected by SLCO1B1*5"},
        {"name": "Pravastatin", "rationale": "Hydrophilic; lower myopathy risk"},
    ],
    "irinotecan": [
        {"name": "FOLFIRINOX dose-reduced", "rationale": "UGT1A1*28 homozygotes need 25-30% dose reduction; no direct alternative"},
    ],
}


def _norm(s: str) -> str:
    return (s or "").strip().lower()


def _drug_in_rule(rule_drugs: list[str], drug_n: str) -> bool:
    for d in rule_drugs:
        if drug_n == d.lower() or drug_n in d.lower() or d.lower() in drug_n:
            return True
    return False


def _check_rules(
    drug: str,
    variants_set: set[str],
    state: Optional[str],
    ethnicity: Optional[str],
) -> tuple[list[PgxAlert], int]:
    """Returns (alerts, max_severity_score). Severity score: 3=HIGH, 2=MODERATE, 1=INFO, 0=NONE."""
    drug_n = _norm(drug)
    alerts: list[PgxAlert] = []
    max_score = 0

    sev_score = {"HIGH": 3, "MODERATE": 2, "LOW": 2, "INFO": 1}

    for rule in PGX_RULES:
        if not _drug_in_rule(rule["drugs"], drug_n):
            continue

        rule_severity = rule["severity"]
        score = sev_score.get(rule_severity, 0)

        if rule["variant"] in variants_set:
            # Genotype-confirmed alert
            alerts.append(PgxAlert(
                severity=rule_severity,
                severity_score=score,
                variant=rule["variant"],
                gene=rule["gene"],
                star_allele=rule["star"],
                af_india=rule["af_india"],
                af_global=rule["af_global"],
                category="genotype-confirmed",
                message=(
                    f"{rule['gene']}{rule['star']} ({rule['variant']}) carrier on {drug}: "
                    f"{rule_severity} risk — {rule['action'].split(' — ')[0] if ' — ' in rule['action'] else rule['action']}"
                ),
                action=rule["action"],
                alternatives=[a["name"] for a in SAFER_ALTERNATIVES.get(drug_n, [])],
                test_recommended=False,
            ))
            max_score = max(max_score, score)
        else:
            # No genotype — apply Indian population prior alert
            af_india = rule["af_india"]
            af_global = rule["af_global"]
            ratio = af_india / af_global if af_global > 0 else 1.0
            elevated = ratio > 1.2 or af_india >= 0.10
            prior_score = max(score - 1, 1)  # Population prior is one severity step lower

            if elevated:
                alerts.append(PgxAlert(
                    severity="INFO" if score < 3 else "MODERATE",
                    severity_score=prior_score,
                    variant=rule["variant"],
                    gene=rule["gene"],
                    star_allele=rule["star"],
                    af_india=af_india,
                    af_global=af_global,
                    category="population-prior",
                    message=(
                        f"{rule['gene']}{rule['star']} affects {drug} efficacy. Indian frequency "
                        f"{af_india*100:.0f}% (vs {af_global*100:.0f}% global). Patient untested — "
                        f"consider PGx test before prescribing."
                    ),
                    action=f"Recommend {rule['gene']} genotyping. {rule['action']}",
                    alternatives=[a["name"] for a in SAFER_ALTERNATIVES.get(drug_n, [])],
                    test_recommended=True,
                ))
                max_score = max(max_score, prior_score)

    return alerts, max_score


def _build_indian_context(state: Optional[str], ethnicity: Optional[str]) -> dict:
    ctx: dict = {}
    if state and state in INDIAN_STATES_HIGH_BURDEN:
        ctx["state"] = state
        ctx["endemic_risks"] = INDIAN_STATES_HIGH_BURDEN[state]
    if ethnicity:
        ctx["ethnicity"] = ethnicity
    return ctx


def _severity_label(score: int) -> str:
    return {3: "HIGH", 2: "MODERATE", 1: "INFO", 0: "NONE"}.get(score, "NONE")


# ── Endpoints ────────────────────────────────────────────────────────────────


def _build_completeness(req: PgxCheckRequest, variants_set: set[str]) -> DataCompleteness:
    fields = [
        len(variants_set) > 0,
        bool(req.state),
        bool(req.ethnicity),
        bool(req.indication),
    ]
    return DataCompleteness(
        genotype_provided=fields[0],
        state_provided=fields[1],
        ethnicity_provided=fields[2],
        indication_provided=fields[3],
        fields_populated=sum(fields),
        fields_total=len(fields),
    )


def _build_confidence(comp: DataCompleteness, alerts: list[PgxAlert]) -> str:
    if comp.genotype_provided and any(a.category == "genotype-confirmed" for a in alerts):
        return "high"
    if comp.genotype_provided or comp.fields_populated >= 3:
        return "medium"
    return "low"


def _build_citations(alerts: list[PgxAlert], drug_n: str) -> list[SourceCitation]:
    cites: list[SourceCitation] = []
    cpic_added = set()
    for a in alerts:
        if a.gene and a.gene not in cpic_added:
            cites.append(SourceCitation(
                field=f"alerts[{a.gene}]",
                source=f"CPIC guideline · {a.gene}{a.star_allele or ''}",
                evidence_level=a.severity if a.category == "genotype-confirmed" else "2A",
                url="https://cpicpgx.org/guidelines/",
            ))
            cpic_added.add(a.gene)
        if a.af_india is not None:
            cites.append(SourceCitation(
                field=f"alerts[{a.gene}].af_india",
                source="IndiGen 1029-genome (CSIR-IGIB) + published Indian cohort PMIDs",
                evidence_level=None,
                url="https://clingen.igib.res.in/indigen/",
            ))
    return cites


@router.post("/check", response_model=PgxCheckResponse)
async def pgx_check(req: PgxCheckRequest, user: dict = Depends(verify_user)) -> PgxCheckResponse:
    """Prescription-time pharmacogenomic safety check (v1.1 hardened envelope).

    Designed for EHR integration. Sub-200ms target. Returns CPIC-graded
    dosing guidance with versioned envelope, request ID, audit log entry ID,
    confidence tier, data completeness, and source citations on every
    response — per Build & Launch Reference §8 customer-readiness checklist.

    Grounding contract: the reasoning model may not name an entity outside
    the graph result rows; every PgxAlert.gene/variant/star_allele resolves
    to a graph node.
    """
    global _RUNTIME_CHECK_COUNT
    t0 = time.perf_counter()
    rid = _request_id()
    aid = _audit_log_id()

    variants_set = {v.strip() for v in req.variants if v.strip()}
    drug_n = _norm(req.drug)

    alerts, max_score = _check_rules(req.drug, variants_set, req.state, req.ethnicity)

    if any(a.severity == "HIGH" and a.category == "genotype-confirmed" for a in alerts):
        sensitivity = "high"
    elif alerts:
        sensitivity = "moderate"
    else:
        sensitivity = "none"

    completeness = _build_completeness(req, variants_set)
    confidence = _build_confidence(completeness, alerts)
    citations = _build_citations(alerts, drug_n)
    latency_ms = int((time.perf_counter() - t0) * 1000)
    _RUNTIME_CHECK_COUNT += 1

    response = PgxCheckResponse(
        request_id=rid,
        audit_log_id=aid,
        timestamp=_now_iso(),
        latency_ms=latency_ms,
        confidence=confidence,
        data_completeness=completeness,
        source_citations=citations,
        drug=req.drug,
        drug_normalised=drug_n,
        sensitivity=sensitivity,
        overall_severity=_severity_label(max_score),
        alerts=alerts,
        safer_alternatives=SAFER_ALTERNATIVES.get(drug_n, []),
        indian_context=_build_indian_context(req.state, req.ethnicity),
    )

    log_event("pgx.check", {
        "request_id": rid,
        "audit_log_id": aid,
        "drug": drug_n,
        "variant_count": len(variants_set),
        "state": req.state,
        "alert_count": len(alerts),
        "sensitivity": sensitivity,
        "confidence": confidence,
        "latency_ms": latency_ms,
        "api_version": API_VERSION,
    })

    return response


@router.post("/batch")
async def pgx_batch(req: BatchCheckRequest, user: dict = Depends(verify_user)) -> dict:
    """Bulk check — useful for medication-reconciliation or pre-discharge review."""
    variants_set = {v.strip() for v in req.variants if v.strip()}
    results = []
    high_severity_drugs = []

    for drug in req.drugs:
        alerts, max_score = _check_rules(drug, variants_set, req.state, req.ethnicity)
        sev = _severity_label(max_score)
        results.append({
            "drug": drug,
            "overall_severity": sev,
            "alert_count": len(alerts),
            "alerts": [a.model_dump() for a in alerts],
        })
        if max_score >= 2:
            high_severity_drugs.append(drug)

    log_event("pgx.batch", {"drug_count": len(req.drugs), "flagged_count": len(high_severity_drugs)})

    return {
        "total_drugs_checked": len(req.drugs),
        "drugs_flagged": len(high_severity_drugs),
        "flagged_drug_names": high_severity_drugs,
        "results": results,
        "indian_context": _build_indian_context(req.state, req.ethnicity),
    }


# ── Customer-readiness endpoints (Build & Launch Reference §8) ──────────────


@router.get("/version")
async def pgx_version() -> dict:
    """Versioned engine metadata. What a lab BD forwards to their engineering
    team. Maps to Build & Launch Reference §8 product/engineering checklist."""
    return {
        "api_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "cpic_guideline_version": CPIC_GUIDELINE_VERSION,
        "build_date": BUILD_DATE,
        "grounding_contract": "no entity outside graph result rows",
        "sla_target_p95_ms": SLA_TARGET_P95_MS,
        "sla_target_uptime": SLA_TARGET_UPTIME,
        "data_sources": {
            "indian_frequencies": "IndiGen 1029-genome (CSIR-IGIB) — commercial licensing pending",
            "guideline_corpus": "CPIC + PharmGKB Level 1A/1B",
            "phytochemistry": "IMPPAT 2.0",
        },
    }


@router.get("/status")
async def pgx_status() -> dict:
    """Engine health declaration for procurement / data-room readers.

    Not real-time uptime metrics (those need ops infrastructure); this is
    the SLA target + audit-log policy + grounding-contract declaration
    that hospital CMIO procurement officers ask for.
    """
    uptime_seconds = int(time.time() - _RUNTIME_START_TS)
    return {
        "status": "ok",
        "api_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "cpic_guideline_version": CPIC_GUIDELINE_VERSION,
        "runtime_seconds": uptime_seconds,
        "checks_served": _RUNTIME_CHECK_COUNT,
        "sla": {
            "p95_latency_target_ms": SLA_TARGET_P95_MS,
            "uptime_target": SLA_TARGET_UPTIME,
            "uptime_measurement": "stated, not externally monitored — pilot customers receive log-derived monthly reports",
        },
        "audit_log": {
            "scope": "every protected action — request_id + audit_log_id + timestamp + drug + variant_count + sensitivity",
            "retention_days": 365,
            "storage": "server-side immutable",
            "redaction": "patient identifiers never logged",
        },
        "grounding_contract": {
            "enforcement": "model bound to graph result rows",
            "violation_handling": "no row → no claim (empty alerts array)",
        },
        "data_sources_note": "See /data for the full Indian data layer status, including pending IndiGen commercial licensing.",
    }


class BatchCsvResponse(BaseModel):
    api_version: str = API_VERSION
    request_id: str
    audit_log_id: str
    timestamp: str
    total_rows: int
    successful: int
    failed: int
    results: list[dict]


@router.post("/batch_csv", response_model=BatchCsvResponse)
async def pgx_batch_csv(
    file: UploadFile = File(...),
    user: dict = Depends(verify_user),
) -> BatchCsvResponse:
    """CSV-in, JSON-out batch path for diagnostic labs.

    Required CSV columns: drug, variants (semicolon-separated rsIDs)
    Optional CSV columns: state, ethnicity, indication, patient_ref

    Lab API revenue wedge per PRD §5. Each row gets the same hardened
    envelope as /pgx/check. Errors per row do not abort the batch.
    """
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Upload a .csv file")

    raw = (await file.read()).decode("utf-8", errors="replace")
    reader = csv.DictReader(io.StringIO(raw))
    if not reader.fieldnames or "drug" not in reader.fieldnames:
        raise HTTPException(status_code=400, detail="CSV must include a 'drug' column")

    rid = _request_id()
    aid = _audit_log_id()
    results: list[dict] = []
    successful = 0
    failed = 0

    for i, row in enumerate(reader, start=1):
        try:
            drug = (row.get("drug") or "").strip()
            if not drug:
                raise ValueError("empty drug field")
            variants_raw = (row.get("variants") or "").strip()
            variants_set = {v.strip() for v in variants_raw.split(";") if v.strip()}
            state = (row.get("state") or "").strip() or None
            ethnicity = (row.get("ethnicity") or "").strip() or None
            patient_ref = (row.get("patient_ref") or f"row-{i}").strip()

            alerts, max_score = _check_rules(drug, variants_set, state, ethnicity)
            sens = ("high" if any(a.severity == "HIGH" and a.category == "genotype-confirmed" for a in alerts)
                    else "moderate" if alerts else "none")
            results.append({
                "row": i,
                "patient_ref": patient_ref,
                "drug": drug,
                "overall_severity": _severity_label(max_score),
                "sensitivity": sens,
                "alert_count": len(alerts),
                "alerts": [a.model_dump() for a in alerts],
                "ok": True,
            })
            successful += 1
        except Exception as exc:
            results.append({"row": i, "ok": False, "error": str(exc)})
            failed += 1

    log_event("pgx.batch_csv", {
        "request_id": rid, "audit_log_id": aid,
        "total_rows": successful + failed,
        "successful": successful, "failed": failed,
        "filename": file.filename,
    })

    return BatchCsvResponse(
        request_id=rid, audit_log_id=aid, timestamp=_now_iso(),
        total_rows=successful + failed, successful=successful, failed=failed,
        results=results,
    )


@router.get("/drugs")
async def pgx_drugs() -> dict:
    """List all drugs covered by the PGx safety layer."""
    drug_set = set()
    for rule in PGX_RULES:
        for d in rule["drugs"]:
            drug_set.add(d.lower())
    drugs = sorted(drug_set)
    return {
        "count": len(drugs),
        "drugs": drugs,
        "with_alternatives": list(SAFER_ALTERNATIVES.keys()),
    }


@router.get("/variants")
async def pgx_variants() -> dict:
    """List variants tracked + their Indian allele frequencies."""
    return {
        "count": len(PGX_RULES),
        "variants": [
            {
                "rsid": rule["variant"],
                "gene": rule["gene"],
                "star_allele": rule["star"],
                "af_india": rule["af_india"],
                "af_global": rule["af_global"],
                "severity": rule["severity"],
                "drugs": rule["drugs"],
                "action": rule["action"],
            }
            for rule in PGX_RULES
        ],
    }


# ── /pgx/india_panel — IndoPGx flagship endpoint (PRD v2 Product 1) ──────────

# Ayurvedic / IMPPAT phytochemicals that modulate human CYP enzymes.
# Curated from published Phase 1 PK literature — used for herb-drug
# interaction warnings layered on top of CPIC variant alerts.
AYURVEDIC_CYP_OVERLAY: list[dict] = [
    {"phytochemical": "Curcumin",     "source_herb": "Curcuma longa (Haridra)",
     "cyp": "CYP3A4", "effect": "inhibitor", "evidence": "Clinical PK",
     "interaction": "Raises tacrolimus, atorvastatin, midazolam exposure"},
    {"phytochemical": "Curcumin",     "source_herb": "Curcuma longa (Haridra)",
     "cyp": "CYP2C9", "effect": "inhibitor", "evidence": "In vitro + clinical",
     "interaction": "Potentiates warfarin INR; flag with CYP2C9*2/*3 carriers"},
    {"phytochemical": "Piperine",     "source_herb": "Piper nigrum (Marich)",
     "cyp": "CYP3A4", "effect": "inhibitor", "evidence": "Clinical PK",
     "interaction": "Doubles propranolol AUC; common bioavailability enhancer in Ayurvedic prep"},
    {"phytochemical": "Piperine",     "source_herb": "Piper nigrum (Marich)",
     "cyp": "CYP1A2", "effect": "inhibitor", "evidence": "Clinical",
     "interaction": "Raises theophylline, caffeine clearance"},
    {"phytochemical": "Berberine",    "source_herb": "Berberis aristata / Tinospora",
     "cyp": "CYP3A4", "effect": "inhibitor", "evidence": "Clinical PK",
     "interaction": "Reduces cyclosporine clearance; flag transplant patients"},
    {"phytochemical": "Berberine",    "source_herb": "Berberis aristata / Tinospora",
     "cyp": "CYP2D6", "effect": "inhibitor", "evidence": "In vitro",
     "interaction": "Additive with CYP2D6*4/*10 — codeine/tramadol underanalgesia"},
    {"phytochemical": "Withaferin A", "source_herb": "Withania somnifera (Ashwagandha)",
     "cyp": "CYP3A4", "effect": "mild inhibitor", "evidence": "In vitro",
     "interaction": "Modest; clinical impact unclear — caution with narrow-TI 3A4 substrates"},
    {"phytochemical": "Glycyrrhizin", "source_herb": "Glycyrrhiza glabra (Yashtimadhu)",
     "cyp": "CYP3A4", "effect": "inducer", "evidence": "Animal + case reports",
     "interaction": "Lowers tacrolimus, statin levels; potassium loss separately"},
    {"phytochemical": "Bacoside A",   "source_herb": "Bacopa monnieri (Brahmi)",
     "cyp": "CYP3A4", "effect": "modulator", "evidence": "Animal",
     "interaction": "Limited human data; flag for chronic high-dose use"},
    {"phytochemical": "Andrographolide","source_herb": "Andrographis paniculata (Kalmegh)",
     "cyp": "CYP1A2", "effect": "inducer", "evidence": "In vitro",
     "interaction": "May lower theophylline/clozapine exposure"},
    {"phytochemical": "Guggulsterone","source_herb": "Commiphora wightii (Guggul)",
     "cyp": "CYP3A4", "effect": "inducer", "evidence": "Clinical (propranolol PK)",
     "interaction": "Reduces propranolol and diltiazem exposure"},
    {"phytochemical": "Quercetin",    "source_herb": "Allium cepa / Capparis (Kanphata)",
     "cyp": "CYP3A4", "effect": "inhibitor", "evidence": "Clinical PK",
     "interaction": "Raises cyclosporine AUC; flag with concomitant immunosuppressants"},
]


def _cpic_level(rule: dict) -> str:
    sev = rule.get("severity", "INFO")
    rsid = rule.get("variant", "")
    # CPIC Level 1A — strongest actionable evidence
    level_1a = {
        "rs4244285", "rs1057910", "rs9923231", "rs1799853", "rs12248560",
        "rs776746", "rs3892097", "rs116855232", "rs1142345", "rs1050828",
        "rs2395029", "rs3909184", "rs2844682", "rs267606617", "rs55886062",
        "rs8175347",
    }
    if rsid in level_1a:
        return "1A"
    if sev == "HIGH":
        return "1B"
    if sev == "MODERATE":
        return "2A"
    return "2B"


def _cyp_for_gene(gene: str) -> str | None:
    """Map gene to its CYP family for Ayurvedic overlay lookup."""
    g = gene.upper()
    if g.startswith("CYP"):
        return g
    return None


@router.get("/india_panel")
async def pgx_india_panel() -> dict:
    """IndoPGx flagship panel — variants grouped by gene with CPIC level,
    India-vs-global frequency delta, drugs, and Ayurvedic CYP overlay.
    Powers the /pgx flagship page.
    """
    # Group rules by gene
    by_gene: dict[str, list[dict]] = {}
    for rule in PGX_RULES:
        gene = rule["gene"]
        af_i, af_g = rule["af_india"], rule["af_global"]
        ratio = (af_i / af_g) if af_g > 0 else None
        wedge = af_i >= 0.10 and (ratio is None or ratio >= 1.5)
        by_gene.setdefault(gene, []).append({
            "rsid": rule["variant"],
            "star_allele": rule["star"],
            "af_india": af_i,
            "af_global": af_g,
            "ratio_india_vs_global": round(ratio, 2) if ratio else None,
            "wedge": wedge,
            "severity": rule["severity"],
            "cpic_level": _cpic_level(rule),
            "drugs": rule["drugs"],
            "action": rule["action"],
            "alternatives": [a["name"] for a in SAFER_ALTERNATIVES.get(rule["drugs"][0].lower(), [])][:2],
        })

    # Attach Ayurvedic overlay per gene
    panel = []
    for gene, variants in by_gene.items():
        cyp = _cyp_for_gene(gene)
        herb_interactions = [
            h for h in AYURVEDIC_CYP_OVERLAY if h["cyp"] == cyp
        ] if cyp else []
        panel.append({
            "gene": gene,
            "variant_count": len(variants),
            "variants": sorted(variants, key=lambda v: -v["af_india"]),
            "herb_interactions": herb_interactions,
        })

    # Sort panel: genes with most India-wedge variants first
    def _wedge_score(g: dict) -> int:
        return sum(1 for v in g["variants"] if v["wedge"])
    panel.sort(key=lambda g: (-_wedge_score(g), -g["variant_count"]))

    # Top wedge variants for the hero metrics row
    all_variants = [v for g in panel for v in g["variants"]]
    wedges = sorted(
        [v for v in all_variants if v["wedge"]],
        key=lambda v: -(v.get("ratio_india_vs_global") or 0),
    )[:6]

    return {
        "summary": {
            "variant_count": len(PGX_RULES),
            "gene_count": len(panel),
            "wedge_count": sum(1 for v in all_variants if v["wedge"]),
            "cpic_1a_count": sum(1 for v in all_variants if v["cpic_level"] == "1A"),
            "herb_interaction_count": len(AYURVEDIC_CYP_OVERLAY),
        },
        "top_wedges": wedges,
        "panel": panel,
        "data_sources": [
            "PharmGKB Clinical Annotations (Level 1A/1B)",
            "CPIC Guidelines (cpicpgx.org)",
            "IndiGen 1029-genomes panel (CSIR-IGIB)",
            "GenomeAsia 100K — South Asian frequencies",
            "Indian Pharmacogenomics literature (curated PMIDs)",
        ],
    }
