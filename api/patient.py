"""
BioReason Patient Digital Twin — persistent patient nodes in the KG.

Endpoints:
  POST   /patient                  Create a new patient profile
  GET    /patient/{id}             Read a patient profile (with linked entities)
  PATCH  /patient/{id}             Update demographics or relationships
  DELETE /patient/{id}             Remove a patient
  GET    /patient/{id}/risk        Risk dashboard: PGx alerts, drug warnings,
                                   Ayurvedic adjuncts, India-specific trial matches
  POST   /patient/{id}/analyze     Patient-aware multi-hop reasoning

Design:
  - Patient is a first-class node label in Neo4j
  - Connects to existing Drug, Disease, Variant nodes (no duplication)
  - State + ethnicity drive India-endemic disease overlay
  - Variants drive PGx alerts via the same data the /alerts page uses
"""

from __future__ import annotations

import json
import os
import time
import uuid
from pathlib import Path
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from api.firebase_auth import verify_user

# Lazy import of the driver from the main reason module to avoid duplication
from api.reason import neo4j_driver, run_cypher, llm_complete  # noqa: E402

router = APIRouter(prefix="/patient", tags=["patient-twin"])

# ── Query flywheel logger ────────────────────────────────────────────────────
# Every patient interaction is logged to a JSONL file for future fine-tuning.
# This is Vector 1a from the strategy: data accrual from day one.

FLYWHEEL_DIR = Path(os.getenv("FLYWHEEL_DIR", "data/flywheel"))
FLYWHEEL_DIR.mkdir(parents=True, exist_ok=True)


def log_event(kind: str, payload: dict[str, Any]) -> None:
    """Append a structured event to today's flywheel JSONL."""
    today = time.strftime("%Y-%m-%d")
    path = FLYWHEEL_DIR / f"{today}.jsonl"
    record = {
        "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "kind": kind,
        **payload,
    }
    try:
        with path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(record, default=str) + "\n")
    except OSError:
        pass  # never fail a request because logging failed


# ── Pydantic models ──────────────────────────────────────────────────────────

# India-specific ethnic groupings — informs population-level allele frequencies
# References: IndiGen, Genome India, ISHG-2025
INDIAN_ETHNIC_GROUPS = [
    "Indo-Aryan", "Dravidian", "Tibeto-Burman", "Austro-Asiatic",
    "Andamanese", "Iranian-Plateau", "Mixed", "Unknown",
]

INDIAN_STATES_HIGH_BURDEN = {
    "Bihar":      ["kala-azar", "tuberculosis", "MDR-TB", "japanese encephalitis"],
    "Jharkhand":  ["kala-azar", "malaria", "tuberculosis"],
    "Odisha":     ["malaria", "G6PD-related", "tuberculosis"],
    "Assam":      ["malaria", "japanese encephalitis", "tuberculosis"],
    "Chhattisgarh": ["malaria", "tuberculosis"],
    "Maharashtra": ["dengue", "tuberculosis", "MDR-TB"],
    "Tamil Nadu": ["dengue", "diabetes", "leptospirosis"],
    "Kerala":     ["dengue", "leptospirosis"],
    "Rajasthan":  ["dengue", "tuberculosis"],
    "West Bengal": ["dengue", "tuberculosis"],
    "Karnataka":  ["dengue", "tuberculosis"],
    "Gujarat":    ["dengue", "tuberculosis"],
    "Uttar Pradesh": ["japanese encephalitis", "tuberculosis", "MDR-TB"],
    "Punjab":     ["cancer", "diabetes"],
}


class PatientCreate(BaseModel):
    age: int = Field(ge=0, le=120)
    sex: str = Field(pattern="^(M|F|Other)$")
    state: Optional[str] = None
    ethnicity: Optional[str] = None
    # rsids of known variants the patient carries
    variants: list[str] = Field(default_factory=list)
    # Drug names the patient is currently on
    medications: list[str] = Field(default_factory=list)
    # Disease names the patient has been diagnosed with
    conditions: list[str] = Field(default_factory=list)
    notes: Optional[str] = None


class PatientUpdate(BaseModel):
    age: Optional[int] = None
    state: Optional[str] = None
    ethnicity: Optional[str] = None
    variants: Optional[list[str]] = None
    medications: Optional[list[str]] = None
    conditions: Optional[list[str]] = None
    notes: Optional[str] = None


class PatientProfile(BaseModel):
    id: str
    age: int
    sex: str
    state: Optional[str]
    ethnicity: Optional[str]
    created_at: str
    variants: list[dict]
    medications: list[dict]
    conditions: list[dict]
    notes: Optional[str] = None


class AnalyzeRequest(BaseModel):
    question: str
    max_hops: int = 3


# ── Cypher helpers ───────────────────────────────────────────────────────────

CREATE_PATIENT_CYPHER = """
CREATE (p:Patient {
  id: $id, age: $age, sex: $sex, state: $state,
  ethnicity: $ethnicity, notes: $notes,
  created_at: datetime(), updated_at: datetime()
})
RETURN p.id AS id
"""

LINK_VARIANT = """
MATCH (p:Patient {id: $pid})
MATCH (v:Variant) WHERE v.id = $rsid OR v.rsid = $rsid
MERGE (p)-[:HAS_VARIANT]->(v)
"""

LINK_DRUG = """
MATCH (p:Patient {id: $pid})
MATCH (d:Drug) WHERE toLower(d.name) = toLower($name)
MERGE (p)-[:ON_DRUG]->(d)
"""

LINK_DISEASE = """
MATCH (p:Patient {id: $pid})
MATCH (dis:Disease) WHERE toLower(dis.name) CONTAINS toLower($name)
WITH p, dis,
     CASE
       WHEN toLower(dis.name) = toLower($name) THEN 0
       WHEN toLower(dis.name) STARTS WITH toLower($name) THEN 1
       ELSE 2 + size(dis.name)
     END AS rank
ORDER BY rank ASC LIMIT 1
MERGE (p)-[:HAS_CONDITION]->(dis)
"""

LOAD_PROFILE = """
MATCH (p:Patient {id: $pid})
OPTIONAL MATCH (p)-[:HAS_VARIANT]->(v:Variant)
OPTIONAL MATCH (p)-[:ON_DRUG]->(d:Drug)
OPTIONAL MATCH (p)-[:HAS_CONDITION]->(dis:Disease)
RETURN p,
       collect(DISTINCT v {.*}) AS variants,
       collect(DISTINCT d {.*}) AS medications,
       collect(DISTINCT dis {.*}) AS conditions
"""

DELETE_PATIENT = """
MATCH (p:Patient {id: $pid})
DETACH DELETE p
RETURN count(p) AS removed
"""


# ── CRUD endpoints ───────────────────────────────────────────────────────────


@router.post("", status_code=201)
async def create_patient(req: PatientCreate, user: dict = Depends(verify_user)) -> dict:
    pid = f"pt-{uuid.uuid4().hex[:10]}"

    with neo4j_driver().session() as s:
        s.run(CREATE_PATIENT_CYPHER, {
            "id": pid, "age": req.age, "sex": req.sex,
            "state": req.state, "ethnicity": req.ethnicity, "notes": req.notes,
        })
        for rsid in req.variants:
            s.run(LINK_VARIANT, {"pid": pid, "rsid": rsid})
        for name in req.medications:
            s.run(LINK_DRUG, {"pid": pid, "name": name})
        for name in req.conditions:
            s.run(LINK_DISEASE, {"pid": pid, "name": name})

    log_event("patient.create", {"patient_id": pid, "input": req.model_dump()})
    return {"patient_id": pid}


def _serialize_node(value: Any) -> Any:
    """Convert Neo4j Node/Map/dict to plain dict (uses driver's __iter__ idiom)."""
    if value is None:
        return None
    # Neo4j Node — has .labels attribute and supports dict() conversion
    if hasattr(value, "labels"):
        return dict(value)
    # Dict-like (collect(... {.*}) returns plain maps)
    if isinstance(value, dict):
        return {k: _serialize_node(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_serialize_node(v) for v in value]
    return value


def _load_profile(patient_id: str) -> dict:
    with neo4j_driver().session() as s:
        result = s.run(LOAD_PROFILE, {"pid": patient_id})
        record = result.single()
        if not record:
            raise HTTPException(status_code=404, detail="Patient not found")
        p = _serialize_node(record["p"]) or {}
        return {
            "id": p.get("id"),
            "age": p.get("age"),
            "sex": p.get("sex"),
            "state": p.get("state"),
            "ethnicity": p.get("ethnicity"),
            "notes": p.get("notes"),
            "created_at": str(p.get("created_at", "")),
            "variants": [_serialize_node(v) for v in (record["variants"] or []) if v],
            "medications": [_serialize_node(d) for d in (record["medications"] or []) if d],
            "conditions": [_serialize_node(c) for c in (record["conditions"] or []) if c],
        }


@router.get("/{patient_id}")
async def get_patient(patient_id: str, user: dict = Depends(verify_user)) -> dict:
    return _load_profile(patient_id)


@router.delete("/{patient_id}")
async def delete_patient(patient_id: str, user: dict = Depends(verify_user)) -> dict:
    with neo4j_driver().session() as s:
        result = s.run(DELETE_PATIENT, {"pid": patient_id})
        removed = result.single()["removed"]
    if not removed:
        raise HTTPException(status_code=404, detail="Patient not found")
    log_event("patient.delete", {"patient_id": patient_id})
    return {"removed": removed}


# ── Risk dashboard ───────────────────────────────────────────────────────────

# Curated India PGx rules — same list as the /alerts page, kept here so the
# patient-twin endpoint can flag them automatically.
PGX_RULES = [
    {"variant": "rs4244285", "gene": "CYP2C19", "star": "*2",
     "drugs": ["clopidogrel", "omeprazole", "esomeprazole", "voriconazole",
               "amitriptyline", "escitalopram"],
     "severity": "HIGH", "af_india": 0.23, "af_global": 0.15,
     "action": "Reduced metabolism — consider Prasugrel/Ticagrelor for clopidogrel; dose-adjust SSRIs and PPIs."},
    {"variant": "rs1057910", "gene": "CYP2C9", "star": "*3",
     "drugs": ["warfarin", "phenytoin"],
     "severity": "HIGH", "af_india": 0.08, "af_global": 0.06,
     "action": "Severely impaired metabolism — start warfarin at 50% dose; use VKORC1+CYP2C9 genotype-guided dosing."},
    {"variant": "rs1050828", "gene": "G6PD", "star": "Mediterranean",
     "drugs": ["primaquine", "rasburicase", "dapsone"],
     "severity": "HIGH", "af_india": 0.09, "af_global": 0.04,
     "action": "Haemolytic anaemia risk — screen before primaquine in malaria; critical in Odisha/Jharkhand."},
    {"variant": "rs1142345", "gene": "TPMT", "star": "*3C",
     "drugs": ["azathioprine", "6-mercaptopurine", "thioguanine"],
     "severity": "HIGH", "af_india": 0.04, "af_global": 0.025,
     "action": "Myelosuppression risk — test TPMT before; reduce dose 50–90% for intermediate metabolisers."},
    {"variant": "rs1065852", "gene": "CYP2D6", "star": "*10",
     "drugs": ["codeine", "tramadol", "tamoxifen", "amitriptyline"],
     "severity": "MODERATE", "af_india": 0.38, "af_global": 0.20,
     "action": "Reduced metabolism — inadequate analgesia from codeine/tramadol in 38% of S. Asians."},
    {"variant": "rs4149056", "gene": "SLCO1B1", "star": "*5",
     "drugs": ["simvastatin", "atorvastatin", "rosuvastatin"],
     "severity": "MODERATE", "af_india": 0.12, "af_global": 0.15,
     "action": "Myopathy risk — limit simvastatin to 20–40mg or switch to rosuvastatin/pravastatin."},
    {"variant": "rs8175347", "gene": "UGT1A1", "star": "*28",
     "drugs": ["irinotecan", "atazanavir"],
     "severity": "MODERATE", "af_india": 0.15, "af_global": 0.31,
     "action": "Reduced glucuronidation — dose-reduce irinotecan in *28 homozygotes."},

    # ── PRD v2 expansion (PharmGKB Level 1A/1B + IndiGen overlays) ────────────
    {"variant": "rs116855232", "gene": "NUDT15", "star": "c.415C>T",
     "drugs": ["6-mercaptopurine", "azathioprine", "thioguanine"],
     "severity": "HIGH", "af_india": 0.18, "af_global": 0.10,
     "action": "Severe myelosuppression — start 30–50 mg/m²/day in heterozygotes; avoid in homozygotes. CPIC 1A."},
    {"variant": "rs9923231", "gene": "VKORC1", "star": "-1639G>A",
     "drugs": ["warfarin", "acenocoumarol"],
     "severity": "HIGH", "af_india": 0.14, "af_global": 0.40,
     "action": "Warfarin sensitivity — use VKORC1+CYP2C9 dosing algorithm; lower maintenance dose in carriers. CPIC 1A."},
    {"variant": "rs1799853", "gene": "CYP2C9", "star": "*2",
     "drugs": ["warfarin", "phenytoin", "celecoxib"],
     "severity": "MODERATE", "af_india": 0.05, "af_global": 0.11,
     "action": "Reduced metabolism — dose-adjust warfarin via CYP2C9+VKORC1 algorithm. CPIC 1A."},
    {"variant": "rs12248560", "gene": "CYP2C19", "star": "*17",
     "drugs": ["clopidogrel", "voriconazole", "amitriptyline", "escitalopram"],
     "severity": "MODERATE", "af_india": 0.13, "af_global": 0.21,
     "action": "Ultra-rapid metaboliser — increased clopidogrel activation (bleed risk); reduced SSRI/PPI exposure. CPIC 1A."},
    {"variant": "rs28399504", "gene": "CYP2C19", "star": "*4",
     "drugs": ["clopidogrel", "voriconazole"],
     "severity": "HIGH", "af_india": 0.005, "af_global": 0.003,
     "action": "Poor metaboliser — same management as *2: avoid clopidogrel; alternative antiplatelet."},
    {"variant": "rs3892097", "gene": "CYP2D6", "star": "*4",
     "drugs": ["codeine", "tramadol", "tamoxifen", "amitriptyline", "metoprolol"],
     "severity": "MODERATE", "af_india": 0.09, "af_global": 0.18,
     "action": "Non-functional allele — inadequate analgesia from codeine/tramadol; reduced tamoxifen activation. CPIC 1A."},
    {"variant": "rs5030655", "gene": "CYP2D6", "star": "*6",
     "drugs": ["codeine", "tramadol", "tamoxifen"],
     "severity": "MODERATE", "af_india": 0.012, "af_global": 0.01,
     "action": "Non-functional allele — combine with *10/*4 for activity-score scoring."},
    {"variant": "rs776746", "gene": "CYP3A5", "star": "*3",
     "drugs": ["tacrolimus", "sirolimus"],
     "severity": "HIGH", "af_india": 0.68, "af_global": 0.85,
     "action": "Non-expressor — standard tacrolimus dose (0.1 mg/kg/day); expressors need 1.5–2× higher. CPIC 1A."},
    {"variant": "rs1801133", "gene": "MTHFR", "star": "C677T",
     "drugs": ["methotrexate", "fluorouracil", "capecitabine"],
     "severity": "MODERATE", "af_india": 0.11, "af_global": 0.30,
     "action": "Reduced folate metabolism — MTX toxicity risk; consider leucovorin rescue intensification."},
    {"variant": "rs1801131", "gene": "MTHFR", "star": "A1298C",
     "drugs": ["methotrexate", "fluorouracil"],
     "severity": "INFO", "af_india": 0.28, "af_global": 0.32,
     "action": "Reduced enzyme activity — additive with C677T; flag combined genotype."},
    {"variant": "rs2032582", "gene": "ABCB1", "star": "2677G>T/A",
     "drugs": ["digoxin", "fexofenadine", "tacrolimus", "irinotecan"],
     "severity": "INFO", "af_india": 0.42, "af_global": 0.48,
     "action": "Altered P-gp efflux — monitor digoxin levels; clinical actionability evolving (Level 2A)."},
    {"variant": "rs1045642", "gene": "ABCB1", "star": "3435C>T",
     "drugs": ["digoxin", "tacrolimus", "cyclosporine"],
     "severity": "INFO", "af_india": 0.45, "af_global": 0.53,
     "action": "Altered P-gp expression — TT genotype: higher digoxin levels; monitor in elderly."},
    {"variant": "rs2231142", "gene": "ABCG2", "star": "Q141K",
     "drugs": ["rosuvastatin", "allopurinol"],
     "severity": "MODERATE", "af_india": 0.30, "af_global": 0.12,
     "action": "Reduced transport — limit rosuvastatin 10 mg/day in homozygotes. CPIC 1B."},
    {"variant": "rs4986893", "gene": "CYP2C19", "star": "*3",
     "drugs": ["clopidogrel", "voriconazole", "omeprazole"],
     "severity": "HIGH", "af_india": 0.03, "af_global": 0.06,
     "action": "Loss-of-function — combine with *2 for diplotype-based metabolizer phenotyping."},
    {"variant": "rs2228001", "gene": "XPC", "star": "Lys939Gln",
     "drugs": ["cisplatin", "oxaliplatin"],
     "severity": "INFO", "af_india": 0.39, "af_global": 0.42,
     "action": "DNA repair variant — emerging biomarker for platinum response."},
    {"variant": "rs1801270", "gene": "CDKN1A", "star": "Ser31Arg",
     "drugs": ["cisplatin"],
     "severity": "INFO", "af_india": 0.21, "af_global": 0.15,
     "action": "Cell-cycle variant — modulates platinum cytotoxicity (Level 2B)."},
    {"variant": "rs7903146", "gene": "TCF7L2", "star": "intronic",
     "drugs": ["metformin", "sulfonylureas"],
     "severity": "INFO", "af_india": 0.27, "af_global": 0.30,
     "action": "T2DM susceptibility allele — reduced sulfonylurea response; metformin response unaffected."},
    {"variant": "rs622342", "gene": "SLC22A1", "star": "OCT1",
     "drugs": ["metformin", "tramadol"],
     "severity": "INFO", "af_india": 0.40, "af_global": 0.42,
     "action": "Reduced metformin uptake — assess glycaemic response at 12 weeks."},
    {"variant": "rs4986790", "gene": "TLR4", "star": "Asp299Gly",
     "drugs": ["pegylated interferon"],
     "severity": "INFO", "af_india": 0.07, "af_global": 0.11,
     "action": "Altered TLR signaling — HCV treatment response biomarker."},
    {"variant": "rs1051266", "gene": "SLC19A1", "star": "G80A",
     "drugs": ["methotrexate"],
     "severity": "INFO", "af_india": 0.46, "af_global": 0.50,
     "action": "Altered folate transport — modulates MTX uptake in ALL maintenance."},
    {"variant": "rs2306283", "gene": "SLCO1B1", "star": "*1B",
     "drugs": ["pravastatin", "atorvastatin"],
     "severity": "INFO", "af_india": 0.61, "af_global": 0.40,
     "action": "Increased hepatic uptake — may enhance statin efficacy; clinical impact modest."},
    {"variant": "rs1799945", "gene": "HFE", "star": "H63D",
     "drugs": ["deferasirox"],
     "severity": "INFO", "af_india": 0.11, "af_global": 0.14,
     "action": "Mild iron overload risk — monitor ferritin in thalassemia carriers."},
    {"variant": "rs6025", "gene": "F5", "star": "Leiden",
     "drugs": ["estrogens", "warfarin"],
     "severity": "MODERATE", "af_india": 0.014, "af_global": 0.05,
     "action": "Thrombophilia — avoid combined OCP; warfarin bridging in carriers."},
    {"variant": "rs1799963", "gene": "F2", "star": "20210G>A",
     "drugs": ["estrogens"],
     "severity": "MODERATE", "af_india": 0.003, "af_global": 0.02,
     "action": "Prothrombin variant — thrombosis risk; rare in Indians."},
    {"variant": "rs10974944", "gene": "JAK2", "star": "rs10974944",
     "drugs": ["ruxolitinib", "hydroxyurea"],
     "severity": "INFO", "af_india": 0.25, "af_global": 0.24,
     "action": "MPN predisposition haplotype — adjuvant marker for JAK2-V617F testing."},
    {"variant": "rs11045819", "gene": "SLCO1B1", "star": "*4",
     "drugs": ["simvastatin", "rosuvastatin"],
     "severity": "INFO", "af_india": 0.16, "af_global": 0.13,
     "action": "Gain-of-function — protective against statin myopathy."},
    {"variant": "rs2740574", "gene": "CYP3A4", "star": "*1B",
     "drugs": ["tacrolimus", "atorvastatin", "midazolam"],
     "severity": "INFO", "af_india": 0.03, "af_global": 0.05,
     "action": "Altered expression — relevance dwarfed by CYP3A5*3 status."},
    {"variant": "rs35742686", "gene": "CYP2D6", "star": "*3",
     "drugs": ["codeine", "tamoxifen"],
     "severity": "MODERATE", "af_india": 0.003, "af_global": 0.02,
     "action": "Non-functional — combine with *4/*10 for activity score."},
    {"variant": "rs28371725", "gene": "CYP2D6", "star": "*41",
     "drugs": ["codeine", "tramadol", "tamoxifen"],
     "severity": "MODERATE", "af_india": 0.12, "af_global": 0.09,
     "action": "Decreased function — activity score 0.5; combine with *10 for intermediate phenotype."},
    {"variant": "rs2070959", "gene": "UGT1A6", "star": "*2",
     "drugs": ["aspirin", "valproate"],
     "severity": "INFO", "af_india": 0.32, "af_global": 0.30,
     "action": "Reduced glucuronidation of aspirin — modest pharmacokinetic effect."},
    {"variant": "rs1801252", "gene": "ADRB1", "star": "Ser49Gly",
     "drugs": ["metoprolol", "carvedilol", "bisoprolol"],
     "severity": "INFO", "af_india": 0.16, "af_global": 0.15,
     "action": "Altered receptor desensitization — affects HF response; titrate carefully."},
    {"variant": "rs1801253", "gene": "ADRB1", "star": "Arg389Gly",
     "drugs": ["metoprolol", "carvedilol"],
     "severity": "INFO", "af_india": 0.31, "af_global": 0.27,
     "action": "Gly carriers — reduced BP-lowering response to beta-blockers."},
    {"variant": "rs2231137", "gene": "ABCG2", "star": "V12M",
     "drugs": ["rosuvastatin", "topotecan"],
     "severity": "INFO", "af_india": 0.09, "af_global": 0.07,
     "action": "Reduced transport — minor effect; QQ141K is the dominant ABCG2 allele."},
    {"variant": "rs1799752", "gene": "ACE", "star": "I/D",
     "drugs": ["enalapril", "ramipril", "lisinopril"],
     "severity": "INFO", "af_india": 0.55, "af_global": 0.45,
     "action": "DD genotype — higher ACE activity; BP response heterogeneous."},
    {"variant": "rs7297610", "gene": "CYP3A4", "star": "*22",
     "drugs": ["tacrolimus", "atorvastatin", "simvastatin"],
     "severity": "MODERATE", "af_india": 0.04, "af_global": 0.07,
     "action": "Decreased function — combined with CYP3A5*3/*3: tacrolimus 25% dose reduction."},
    {"variant": "rs9332131", "gene": "CYP2C9", "star": "*6",
     "drugs": ["warfarin", "phenytoin"],
     "severity": "HIGH", "af_india": 0.001, "af_global": 0.01,
     "action": "Null allele — combine with *2/*3 for diplotype warfarin dosing."},
    {"variant": "rs7900194", "gene": "CYP2C9", "star": "*8",
     "drugs": ["warfarin"],
     "severity": "MODERATE", "af_india": 0.005, "af_global": 0.05,
     "action": "Reduced function — warfarin maintenance 70-80% of standard."},
    {"variant": "rs28371686", "gene": "CYP2C9", "star": "*5",
     "drugs": ["warfarin", "phenytoin"],
     "severity": "MODERATE", "af_india": 0.002, "af_global": 0.005,
     "action": "Reduced function — adjust warfarin dose via CPIC algorithm."},
    {"variant": "rs56038477", "gene": "CYP2C9", "star": "*11",
     "drugs": ["warfarin"],
     "severity": "MODERATE", "af_india": 0.003, "af_global": 0.008,
     "action": "Reduced function — dose-adjust warfarin."},
    {"variant": "rs2306283", "gene": "SLCO1B1", "star": "N130D",
     "drugs": ["methotrexate"],
     "severity": "INFO", "af_india": 0.61, "af_global": 0.55,
     "action": "MTX clearance modulator in pediatric ALL."},
    {"variant": "rs4148323", "gene": "UGT1A1", "star": "*6",
     "drugs": ["irinotecan", "atazanavir"],
     "severity": "MODERATE", "af_india": 0.04, "af_global": 0.13,
     "action": "Reduced glucuronidation — dose-reduce irinotecan; common Asian *6 allele."},
    {"variant": "rs1801394", "gene": "MTRR", "star": "A66G",
     "drugs": ["methotrexate"],
     "severity": "INFO", "af_india": 0.40, "af_global": 0.51,
     "action": "Folate cycle modifier — MTX toxicity additive with MTHFR variants."},
    {"variant": "rs4244285", "gene": "CYP2C19", "star": "*2_homozygous",
     "drugs": ["clopidogrel"],
     "severity": "HIGH", "af_india": 0.05, "af_global": 0.02,
     "action": "Homozygous PM — avoid clopidogrel; prasugrel/ticagrelor mandatory."},
    {"variant": "rs2395029", "gene": "HLA-B", "star": "*57:01",
     "drugs": ["abacavir"],
     "severity": "HIGH", "af_india": 0.045, "af_global": 0.06,
     "action": "Hypersensitivity reaction — contraindicated. Mandatory testing pre-abacavir. CPIC 1A."},
    {"variant": "rs3909184", "gene": "HLA-B", "star": "*15:02",
     "drugs": ["carbamazepine", "phenytoin", "oxcarbazepine"],
     "severity": "HIGH", "af_india": 0.06, "af_global": 0.02,
     "action": "Stevens-Johnson Syndrome risk — contraindicated. South Asian testing strongly recommended. CPIC 1A."},
    {"variant": "rs2844682", "gene": "HLA-B", "star": "*58:01",
     "drugs": ["allopurinol"],
     "severity": "HIGH", "af_india": 0.11, "af_global": 0.04,
     "action": "SCAR/SJS risk — test before allopurinol; febuxostat alternative. CPIC 1A."},
    {"variant": "rs267606617", "gene": "DPYD", "star": "c.1905+1G>A",
     "drugs": ["fluorouracil", "capecitabine", "tegafur"],
     "severity": "HIGH", "af_india": 0.004, "af_global": 0.01,
     "action": "DPD deficiency — severe 5-FU toxicity; reduce dose 50% (heterozygous) or avoid. CPIC 1A."},
    {"variant": "rs55886062", "gene": "DPYD", "star": "c.1679T>G",
     "drugs": ["fluorouracil", "capecitabine"],
     "severity": "HIGH", "af_india": 0.001, "af_global": 0.005,
     "action": "DPD deficiency — reduce 5-FU dose 50% or avoid. CPIC 1A."},

    # ── Autoimmune-drug overlays (PRD: india_autoimmune_prd.md P0) ───────────
    {"variant": "rs1801131", "gene": "MTHFR_AI", "star": "A1298C",
     "drugs": ["methotrexate", "sulfasalazine"],
     "severity": "MODERATE", "af_india": 0.28, "af_global": 0.32,
     "action": "Reduced folate cycle — MTX toxicity risk in RA/SLE/AS; intensify folinic acid rescue. Test before high-dose MTX."},
    {"variant": "rs2070676", "gene": "G6PD", "star": "A-",
     "drugs": ["hydroxychloroquine", "sulfasalazine", "dapsone"],
     "severity": "MODERATE", "af_india": 0.04, "af_global": 0.03,
     "action": "Haemolysis risk on HCQ for SLE / sulfasalazine for RA — screen G6PD before; rare but actionable."},
    {"variant": "rs3745274", "gene": "CYP2B6", "star": "*6",
     "drugs": ["cyclophosphamide"],
     "severity": "MODERATE", "af_india": 0.27, "af_global": 0.21,
     "action": "Reduced cyclophosphamide activation — relevant for lupus nephritis induction; consider pulse dosing strategy."},
    {"variant": "rs1045642", "gene": "ABCB1_AI", "star": "3435C>T",
     "drugs": ["tacrolimus", "cyclosporine", "mycophenolate"],
     "severity": "INFO", "af_india": 0.45, "af_global": 0.53,
     "action": "Altered P-gp expression — affects immunosuppressant levels in SLE / IBD; monitor trough."},
    {"variant": "rs17708472", "gene": "ITPA", "star": "94C>A",
     "drugs": ["azathioprine", "6-mercaptopurine"],
     "severity": "MODERATE", "af_india": 0.13, "af_global": 0.07,
     "action": "Inosine triphosphatase deficiency — thiopurine adverse effects (flu-like, pancreatitis) more frequent in IBD/SLE Indian carriers."},
    {"variant": "rs2231142", "gene": "ABCG2_AI", "star": "Q141K",
     "drugs": ["sulfasalazine"],
     "severity": "INFO", "af_india": 0.30, "af_global": 0.12,
     "action": "Reduced sulfasalazine transport — altered efficacy + tolerance in RA / IBD; emerging Level 2A evidence."},
]


def compute_risk(profile: dict) -> dict:
    """Compute PGx alerts, India-endemic risks, Ayurvedic suggestions."""
    variant_ids = {v.get("id") or v.get("rsid") for v in profile.get("variants", []) if v}
    variant_ids.discard(None)
    drug_names = {(d.get("name") or "").lower() for d in profile.get("medications", []) if d}
    drug_names.discard("")

    alerts = []
    for rule in PGX_RULES:
        if rule["variant"] not in variant_ids:
            continue
        # Find which of the patient's actual meds are flagged
        affected = [d for d in rule["drugs"] if d in drug_names]
        if affected:
            alerts.append({
                "severity": rule["severity"], "variant": rule["variant"],
                "gene": rule["gene"], "star": rule["star"],
                "affected_drugs": affected,
                "af_india": rule["af_india"], "af_global": rule["af_global"],
                "action": rule["action"],
                "category": "active",  # variant + drug both present
            })
        else:
            alerts.append({
                "severity": "INFO", "variant": rule["variant"],
                "gene": rule["gene"], "star": rule["star"],
                "affected_drugs": [],
                "af_india": rule["af_india"], "af_global": rule["af_global"],
                "action": f"Carrier — flag if any of these drugs prescribed: {', '.join(rule['drugs'])}",
                "category": "carrier",  # variant present, no current drug
            })

    # India-endemic risks based on state of origin
    endemic = []
    state = profile.get("state")
    if state and state in INDIAN_STATES_HIGH_BURDEN:
        endemic = INDIAN_STATES_HIGH_BURDEN[state]

    return {
        "pgx_alerts": alerts,
        "endemic_risks": endemic,
        "active_meds": list(drug_names),
        "variant_count": len(variant_ids),
    }


@router.get("/{patient_id}/risk")
async def patient_risk(patient_id: str, user: dict = Depends(verify_user)) -> dict:
    profile = _load_profile(patient_id)
    risk = compute_risk(profile)
    log_event("patient.risk", {"patient_id": patient_id, "alert_count": len(risk["pgx_alerts"])})
    return {"patient": profile, "risk": risk}


# ── Patient-aware reasoning ──────────────────────────────────────────────────


def _format_patient_context(profile: dict, risk: dict) -> str:
    """Compact patient summary for injection into the LLM prompt."""
    variants = ", ".join(
        f"{v.get('rsid', v.get('id', '?'))} ({v.get('gene', '?')}{v.get('star_allele', v.get('star', ''))})"
        for v in profile.get("variants", []) if v
    ) or "none reported"

    meds = ", ".join(d.get("name", "?") for d in profile.get("medications", []) if d) or "none"
    conds = ", ".join(c.get("name", "?") for c in profile.get("conditions", []) if c) or "none"

    parts = [
        f"PATIENT CONTEXT (patient_id={profile['id']}):",
        f"- Age: {profile.get('age', '?')}, Sex: {profile.get('sex', '?')}",
        f"- State of origin: {profile.get('state') or 'unspecified'}",
        f"- Ethnicity: {profile.get('ethnicity') or 'unspecified'}",
        f"- Known variants: {variants}",
        f"- Current medications: {meds}",
        f"- Diagnosed conditions: {conds}",
    ]

    if risk["pgx_alerts"]:
        active = [a for a in risk["pgx_alerts"] if a["category"] == "active"]
        if active:
            parts.append("ACTIVE PGx ALERTS for this patient:")
            for a in active:
                parts.append(
                    f"  - {a['severity']}: {a['gene']}{a['star']} affects {', '.join(a['affected_drugs'])} → {a['action']}"
                )

    if risk["endemic_risks"]:
        parts.append(
            f"ENDEMIC RISK (state {profile.get('state')}): {', '.join(risk['endemic_risks'])}"
        )

    parts.append(
        "When answering, ALWAYS use this patient context. "
        "Adjust drug recommendations based on their variants. "
        "Flag any drug-variant interactions. "
        "Prefer treatments that are safe given their PGx profile."
    )
    return "\n".join(parts)


@router.post("/{patient_id}/analyze")
async def analyze_patient(patient_id: str, req: AnalyzeRequest, user: dict = Depends(verify_user)) -> dict:
    profile = _load_profile(patient_id)
    risk = compute_risk(profile)
    patient_ctx = _format_patient_context(profile, risk)

    # Delegate to the existing /reason pipeline but inject patient context
    from api.reason import reason as reason_handler  # noqa: WPS433
    from api.reason import ReasonRequest

    augmented_question = (
        f"{patient_ctx}\n\n"
        f"CLINICAL QUESTION: {req.question}\n\n"
        f"Provide a patient-specific answer that explicitly references "
        f"their variants, current medications, and state-of-origin endemic risks."
    )

    rr = ReasonRequest(question=augmented_question, max_hops=req.max_hops, india_context=True)
    response = await reason_handler(rr)

    # Convert pydantic to dict
    result = response.model_dump() if hasattr(response, "model_dump") else dict(response)

    log_event("patient.analyze", {
        "patient_id": patient_id,
        "question": req.question,
        "answer_length": len(result.get("answer", "")),
        "path_count": len(result.get("paths", [])),
    })

    return {
        "patient_id": patient_id,
        "patient_summary": {
            "age": profile.get("age"),
            "sex": profile.get("sex"),
            "state": profile.get("state"),
            "variant_count": risk["variant_count"],
            "active_alerts": len([a for a in risk["pgx_alerts"] if a["category"] == "active"]),
        },
        **result,
    }
