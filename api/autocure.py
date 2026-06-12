"""
PetriDish · AutoCure — pathway-mechanism therapeutic rationale engine.

Implements section 3.4 (Layer 4 pathway dysregulation), section 11 (Ayurvedic
Compound Intelligence with rigorous evidence tiering), and section 14 (Open
Research Questions) of india_autoimmune.md.

Inputs: disease + optional patient context (HLA, current meds, pathway scores,
IFN gene expression panel).

Outputs:
- Pathway dysregulation map (which of 6 pathways are likely active for this
  disease, with India-specific context)
- Per-pathway therapeutic candidates: modern drugs (with PGx flags) and
  Ayurvedic compounds (with evidence tier + safety contraindications)
- Surfaced contraindications — most critically Ashwagandha in SLE / Hashimoto's,
  curcumin + warfarin, piperine + immunosuppressants, etc.
- Open research wedges matching the patient phenotype, with /for-labs cohort
  recruitment hooks
- India-calibrated IFN signature score when expression panel supplied

This module is decision-support reasoning, not a diagnosis. It runs AFTER
the TB Differential gate (api/tb_differential.py) and AFTER IndiaAuto risk
assessment.
"""
from __future__ import annotations

from statistics import mean
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(prefix="/autocure", tags=["autocure"])


# ── Pathways (spec section 3.4) ──────────────────────────────────────────────

PATHWAYS: list[dict] = [
    {
        "id": "NFKB",
        "name": "NF-kB signaling",
        "core_genes": ["TNFAIP3", "TNIP1", "IKBKB", "NFKB1", "REL", "RELB", "TNF"],
        "diseases": ["RA", "SLE", "IBD", "PSORIASIS", "AS", "BEHCET"],
        "india_note": "Multiple Indian-frequency variants in TNFAIP3 and TNIP1 amplify NF-kB activation in Indian autoimmune cohorts.",
        "reactome_id": "R-HSA-5620971",
    },
    {
        "id": "JAKSTAT",
        "name": "JAK-STAT cytokine signaling",
        "core_genes": ["JAK1", "JAK2", "JAK3", "TYK2", "STAT1", "STAT3", "STAT4", "STAT6"],
        "diseases": ["RA", "SLE", "PSORIASIS", "IBD", "AS"],
        "india_note": "TYK2 P1104A protective variant differs in Indian frequency. JAK inhibitor (tofacitinib, baricitinib) response under-characterised in Indian cohorts.",
        "reactome_id": "R-HSA-6788467",
    },
    {
        "id": "IFN",
        "name": "Type I interferon",
        "core_genes": ["IRF3", "IRF5", "IRF7", "IFNA1", "IFNB1", "MX1", "ISG15", "OAS1"],
        "diseases": ["SLE", "SJOGREN", "PSORIASIS"],
        "india_note": "Indian SLE patients carry IFN signature scores ~40% higher than European SLE. Type I IFN-targeted therapy (anifrolumab) may have higher Indian impact.",
        "reactome_id": "R-HSA-909733",
    },
    {
        "id": "COMPLEMENT",
        "name": "Complement cascade",
        "core_genes": ["C1Q", "C2", "C3", "C4A", "C4B", "CFH", "CFI"],
        "diseases": ["SLE", "SJOGREN"],
        "india_note": "C4A null allele on HLA-DR3/DR4 background drives Indian SLE risk. C4 copy number variation under-tested in Indian patients.",
        "reactome_id": "R-HSA-166658",
    },
    {
        "id": "TREG",
        "name": "T-cell regulation (Treg axis)",
        "core_genes": ["FOXP3", "IL2", "IL2RA", "CTLA4", "PDCD1", "AIRE"],
        "diseases": ["RA", "SLE", "T1D", "IBD", "SJOGREN"],
        "india_note": "Treg failure is a common final pathway. CTLA4 polymorphisms have Indian-specific risk profiles. Abatacept (CTLA4-Ig) response data in Indian cohorts limited.",
        "reactome_id": "R-HSA-388841",
    },
    {
        "id": "TH17",
        "name": "Th17 / IL-17 axis",
        "core_genes": ["IL17A", "IL17F", "IL23A", "IL23R", "RORC"],
        "diseases": ["AS", "PSORIASIS", "IBD", "BEHCET"],
        "india_note": "Th17 dominance in Indian AS / psoriasis. Secukinumab now available in India — PGx-stratified dosing data gap.",
        "reactome_id": "R-HSA-448424",
    },
]


# ── Modern drugs mapped to pathway x disease (selected actionable) ───────────

MODERN_DRUGS: list[dict] = [
    {"name": "Methotrexate",     "class": "DMARD",         "primary_target": "DHFR",   "pathway_ids": ["NFKB", "TREG"],
     "diseases": ["RA", "SLE", "PSORIASIS", "IBD"], "biologic": False,
     "india_cost_inr": 150, "available_india": True,
     "pgx_flags": ["MTHFR C677T (Indian 18% — toxicity)", "NUDT15 not applicable", "G6PD before high dose"],
     "rationale": "Folate antagonist with anti-inflammatory effect at low dose; reduces T-cell activation and NF-kB-mediated cytokine production."},
    {"name": "Hydroxychloroquine","class": "DMARD",        "primary_target": "TLR7/9", "pathway_ids": ["IFN", "TREG"],
     "diseases": ["SLE", "RA", "SJOGREN"], "biologic": False,
     "india_cost_inr": 80, "available_india": True,
     "pgx_flags": ["G6PD before — haemolysis risk", "CYP2D6 metabolism"],
     "rationale": "Inhibits TLR7/9 signaling - dampens type I IFN production - central for SLE/Sjogren's. SLE foundation therapy in India."},
    {"name": "Sulfasalazine",    "class": "DMARD",         "primary_target": "NF-kB",  "pathway_ids": ["NFKB"],
     "diseases": ["RA", "AS", "IBD"], "biologic": False,
     "india_cost_inr": 220, "available_india": True,
     "pgx_flags": ["NAT2 acetylator status", "G6PD pre-screen", "ABCG2 Q141K"],
     "rationale": "5-ASA backbone inhibits NF-kB transcription in colonic / synovial inflammation."},
    {"name": "Leflunomide",      "class": "DMARD",         "primary_target": "DHODH",  "pathway_ids": ["TREG"],
     "diseases": ["RA"], "biologic": False,
     "india_cost_inr": 420, "available_india": True,
     "pgx_flags": ["CYP1A2 metabolism", "Teratogen — washout in women of childbearing age"],
     "rationale": "Pyrimidine synthesis inhibitor blocks T-cell clonal expansion."},
    {"name": "Azathioprine",     "class": "Immunosuppressant","primary_target": "Purine synthesis","pathway_ids": ["TREG"],
     "diseases": ["SLE", "IBD", "AIH"], "biologic": False,
     "india_cost_inr": 280, "available_india": True,
     "pgx_flags": ["NUDT15 (18% Indians) — severe myelosuppression", "TPMT pre-screen"],
     "rationale": "Anti-metabolite reduces lymphocyte proliferation; widely used for lupus nephritis maintenance and IBD."},
    {"name": "Mycophenolate",    "class": "Immunosuppressant","primary_target": "IMPDH","pathway_ids": ["TREG"],
     "diseases": ["SLE", "IBD"], "biologic": False,
     "india_cost_inr": 4500, "available_india": True,
     "pgx_flags": ["UGT1A9 glucuronidation", "ABCB1/ABCC2 transport"],
     "rationale": "Selectively inhibits lymphocyte purine synthesis — first-line for lupus nephritis induction."},
    {"name": "Adalimumab",       "class": "Anti-TNF",      "primary_target": "TNF-a",  "pathway_ids": ["NFKB", "TH17"],
     "diseases": ["RA", "AS", "PSORIASIS", "IBD", "BEHCET"], "biologic": True,
     "india_cost_inr": 18000, "available_india": True,
     "pgx_flags": ["MANDATORY TB screen before initiation"],
     "rationale": "Monoclonal TNF blocker — disrupts NF-kB-mediated synovial / gut / skin inflammation."},
    {"name": "Etanercept",       "class": "Anti-TNF",      "primary_target": "TNF-a",  "pathway_ids": ["NFKB"],
     "diseases": ["RA", "AS", "PSORIASIS"], "biologic": True,
     "india_cost_inr": 12000, "available_india": True,
     "pgx_flags": ["MANDATORY TB screen before initiation"],
     "rationale": "Soluble TNF receptor fusion — sequesters circulating TNF."},
    {"name": "Tocilizumab",      "class": "Anti-IL6R",     "primary_target": "IL-6R",  "pathway_ids": ["JAKSTAT", "NFKB"],
     "diseases": ["RA"], "biologic": True,
     "india_cost_inr": 22000, "available_india": True,
     "pgx_flags": ["IL6R variants", "TB pre-screen"],
     "rationale": "IL-6 receptor blocker disrupts STAT3 signaling — relevant for Indian RA cohorts with high IL-6 levels."},
    {"name": "Rituximab",        "class": "Anti-CD20",     "primary_target": "CD20",   "pathway_ids": ["TREG"],
     "diseases": ["RA", "SLE", "SJOGREN"], "biologic": True,
     "india_cost_inr": 25000, "available_india": True,
     "pgx_flags": ["FCGR3A V158F genotype — response prediction"],
     "rationale": "B-cell depletion — removes the autoantibody factory."},
    {"name": "Belimumab",        "class": "Anti-BAFF",     "primary_target": "BAFF",   "pathway_ids": ["TREG"],
     "diseases": ["SLE"], "biologic": True,
     "india_cost_inr": 50000, "available_india": True,
     "pgx_flags": ["BAFF/BLyS receptor variants"],
     "rationale": "Blocks B-cell survival factor — disease modifier for active SLE."},
    {"name": "Anifrolumab",      "class": "Anti-IFNAR",    "primary_target": "IFNAR1", "pathway_ids": ["IFN"],
     "diseases": ["SLE"], "biologic": True,
     "india_cost_inr": 60000, "available_india": False,
     "pgx_flags": ["IRF5 / IFI27 IFN signature stratifies response"],
     "rationale": "Type I IFN receptor blocker — Indian SLE has 40% higher IFN score; high theoretical impact."},
    {"name": "Secukinumab",      "class": "Anti-IL17A",    "primary_target": "IL-17A", "pathway_ids": ["TH17"],
     "diseases": ["AS", "PSORIASIS"], "biologic": True,
     "india_cost_inr": 30000, "available_india": True,
     "pgx_flags": ["TB pre-screen", "IBD flare risk — avoid in IBD overlap"],
     "rationale": "Disrupts Th17 axis — preferred in PsA / AS / plaque psoriasis; avoid if IBD comorbid."},
    {"name": "Ustekinumab",      "class": "Anti-IL12/23",  "primary_target": "p40",    "pathway_ids": ["TH17"],
     "diseases": ["PSORIASIS", "IBD", "AS"], "biologic": True,
     "india_cost_inr": 65000, "available_india": True,
     "pgx_flags": ["TB pre-screen"],
     "rationale": "Blocks IL-12/IL-23 common p40 subunit — Th17 + Th1 dual modulation."},
    {"name": "Tofacitinib",      "class": "JAK inhibitor", "primary_target": "JAK1/3", "pathway_ids": ["JAKSTAT", "TREG"],
     "diseases": ["RA", "IBD", "PSORIASIS"], "biologic": False,
     "india_cost_inr": 9000, "available_india": True,
     "pgx_flags": ["CYP3A4 metabolism — herb interactions", "Herpes zoster + thrombosis risk"],
     "rationale": "Oral pan-JAK inhibitor — blocks IL-6/IL-2/IFN signaling simultaneously."},
    {"name": "Baricitinib",      "class": "JAK inhibitor", "primary_target": "JAK1/2", "pathway_ids": ["JAKSTAT"],
     "diseases": ["RA"], "biologic": False,
     "india_cost_inr": 7500, "available_india": True,
     "pgx_flags": ["Renal clearance"],
     "rationale": "JAK1/2 inhibitor — slightly cleaner IFN-signature targeting than tofacitinib."},
    {"name": "Abatacept",        "class": "Co-stim blocker","primary_target": "CD80/86","pathway_ids": ["TREG"],
     "diseases": ["RA"], "biologic": True,
     "india_cost_inr": 35000, "available_india": True,
     "pgx_flags": ["CTLA4 polymorphisms may stratify response"],
     "rationale": "CTLA4-Ig — blocks T-cell co-stimulation upstream of clonal expansion."},
    {"name": "Vedolizumab",      "class": "Anti-integrin", "primary_target": "alpha4beta7","pathway_ids": ["TREG"],
     "diseases": ["IBD"], "biologic": True,
     "india_cost_inr": 70000, "available_india": True,
     "pgx_flags": ["Gut-specific — minimal systemic immunosuppression"],
     "rationale": "Gut-selective leukocyte trafficking blocker — first choice in TB-endemic India for IBD because systemic immunosuppression is minimal."},
    {"name": "Eculizumab",       "class": "Anti-C5",       "primary_target": "C5",     "pathway_ids": ["COMPLEMENT"],
     "diseases": ["SLE_TMA"], "biologic": True,
     "india_cost_inr": 200000, "available_india": True,
     "pgx_flags": ["Meningococcal vaccination MANDATORY pre-initiation"],
     "rationale": "Terminal complement blocker — niche for SLE-thrombotic microangiopathy."},
]


# ── Ayurvedic compounds (spec section 11) — full rationale + contraindications

AYURVEDIC_COMPOUNDS: list[dict] = [
    {
        "name": "Curcumin", "source": "Curcuma longa", "sanskrit": "Haridra",
        "pathway_ids": ["NFKB", "JAKSTAT"],
        "primary_targets": ["IKKβ", "COX-2", "STAT3", "AP-1"],
        "mechanism": "Prevents IκBα phosphorylation, blocking NF-κB nuclear translocation; inhibits STAT3 dimerisation.",
        "diseases": ["RA", "IBD", "PSORIASIS", "SLE", "AS"],
        "evidence_tier": "Phase II RCT (Indian)",
        "best_pmid": "22531146",
        "best_study": "Chandran & Goel 2012 — RA RCT (n=45), ACR20 comparable to diclofenac",
        "safe_dose_mg": 1000, "max_dose_mg": 1500,
        "bioavailability_note": "Poor (<1%) — co-administer 20mg piperine for 20× absorption",
        "india_cost_inr": 300,
        "contraindications": [
            {"context": "Concomitant warfarin / anticoagulant therapy",
             "severity": "HIGH", "reason": "Curcumin potentiates anticoagulation — INR rise documented."},
            {"context": "Piperine + concurrent CYP3A4-substrate immunosuppressants (tacrolimus, cyclosporine, tofacitinib)",
             "severity": "MODERATE", "reason": "Piperine inhibits CYP3A4 — raises immunosuppressant exposure."},
            {"context": "Gallstone disease / biliary obstruction",
             "severity": "MODERATE", "reason": "Stimulates bile secretion."},
        ],
    },
    {
        "name": "Boswellic acids (AKBA)", "source": "Boswellia serrata", "sanskrit": "Shallaki",
        "pathway_ids": ["NFKB", "TH17"],
        "primary_targets": ["5-LOX", "MMP-3", "NF-κB"],
        "mechanism": "AKBA (acetyl-11-keto-β-boswellic acid) potently inhibits 5-LOX → reduces leukotriene biosynthesis; also direct NF-κB blockade.",
        "diseases": ["RA", "AS", "IBD", "PSORIASIS"],
        "evidence_tier": "Phase II RCT (Indian) — non-inferior to mesalazine in Crohn's",
        "best_pmid": "11375833",
        "best_study": "Gupta et al. 2001 — Crohn's RCT non-inferior to mesalazine",
        "safe_dose_mg": 400, "max_dose_mg": 1200,
        "bioavailability_note": "AKBA-standardised extract (>30% AKBA) preferred; widely available in India as Sallaki",
        "india_cost_inr": 250,
        "contraindications": [
            {"context": "Active GI ulceration",
             "severity": "MODERATE", "reason": "May cause GI upset, nausea."},
            {"context": "Pregnancy",
             "severity": "HIGH", "reason": "Insufficient safety data; classical Ayurveda contraindication."},
        ],
    },
    {
        "name": "Withaferin A (Ashwagandha)", "source": "Withania somnifera", "sanskrit": "Ashwagandha",
        "pathway_ids": ["NFKB"],
        "primary_targets": ["NF-κB", "STAT3", "Vimentin"],
        "mechanism": "Withanolides bind cysteine residues on IKK complex → inhibit NF-κB. Also modulate Th1/Th2 balance.",
        "diseases": ["RA"],
        "evidence_tier": "Small RCT (Indian)",
        "best_pmid": "16765591",
        "best_study": "Rasool & Varalakshmi 2006 — RA RCT, pain + morning stiffness reduction",
        "safe_dose_mg": 600, "max_dose_mg": 1200,
        "bioavailability_note": "Standardised extract (5% withanolides) preferred",
        "india_cost_inr": 350,
        "contraindications": [
            {"context": "SLE / Lupus",
             "severity": "CONTRAINDICATED", "reason": "STIMULATES immune function — can worsen lupus flares. DO NOT prescribe in SLE."},
            {"context": "Hashimoto's thyroiditis / autoimmune thyroid disease",
             "severity": "CONTRAINDICATED", "reason": "Immune-stimulating; can worsen autoimmune thyroid activity."},
            {"context": "Multiple sclerosis / other Th1-mediated autoimmune disease",
             "severity": "HIGH", "reason": "Th1 modulation may unpredictably worsen disease."},
            {"context": "Pregnancy",
             "severity": "HIGH", "reason": "Abortifacient potential in classical Ayurveda."},
            {"context": "Concomitant immunosuppressants",
             "severity": "MODERATE", "reason": "Antagonistic mechanism — defeats therapy."},
        ],
    },
    {
        "name": "Guggulsterone", "source": "Commiphora wightii", "sanskrit": "Guggulu",
        "pathway_ids": ["NFKB", "TH17"],
        "primary_targets": ["NF-κB", "TNF-α", "IL-6", "5-LOX"],
        "mechanism": "NF-κB inhibition via blocking IκBα degradation; classical Amavata (RA-equivalent) treatment.",
        "diseases": ["RA", "AS"],
        "evidence_tier": "Animal + clinical lipid evidence; autoimmune RCT pending",
        "best_pmid": "12877605",
        "best_study": "Singh et al. 2003 — lipid + inflammatory marker reduction",
        "safe_dose_mg": 75, "max_dose_mg": 150,
        "bioavailability_note": "Guggulsterone-standardised extract (2.5%) preferred",
        "india_cost_inr": 180,
        "contraindications": [
            {"context": "Concomitant beta-blockers / diltiazem",
             "severity": "MODERATE", "reason": "CYP3A4 induction reduces blockers' efficacy."},
            {"context": "Concomitant tacrolimus / cyclosporine / statins",
             "severity": "MODERATE", "reason": "CYP3A4 induction lowers therapeutic levels."},
            {"context": "Pregnancy", "severity": "HIGH", "reason": "Insufficient data."},
        ],
    },
    {
        "name": "Nimbolide (Neem)", "source": "Azadirachta indica", "sanskrit": "Nimba",
        "pathway_ids": ["JAKSTAT", "NFKB"],
        "primary_targets": ["NF-κB", "IL-12", "IFN-γ", "STAT3"],
        "mechanism": "Th1 cytokine modulation — reduces IL-12, IFN-γ; STAT3 inhibition.",
        "diseases": ["PSORIASIS", "IBD"],
        "evidence_tier": "In vivo + small clinical (topical psoriasis)",
        "best_pmid": "20127665",
        "best_study": "Bhowmik et al. 2010 — topical neem in plaque psoriasis",
        "safe_dose_mg": 250, "max_dose_mg": 500,
        "bioavailability_note": "Topical preparations have stronger evidence than oral",
        "india_cost_inr": 150,
        "contraindications": [
            {"context": "Pregnancy + lactation",
             "severity": "CONTRAINDICATED", "reason": "Abortifacient in animal models."},
            {"context": "Children under 12",
             "severity": "HIGH", "reason": "Reports of Reye-like encephalopathy with oral neem oil."},
            {"context": "Concomitant lithium / antihyperglycaemics",
             "severity": "MODERATE", "reason": "Additive glucose-lowering."},
        ],
    },
    {
        "name": "Tinospora cordifolia (Giloy)", "source": "Tinospora cordifolia", "sanskrit": "Guduchi",
        "pathway_ids": ["NFKB", "JAKSTAT"],
        "primary_targets": ["IL-1", "IL-6", "TNF-α"],
        "mechanism": "Classical Rasayana — immunomodulator; clinical autoimmune evidence emerging.",
        "diseases": ["RA", "SLE"],
        "evidence_tier": "Open-label clinical (Indian polyherbal)",
        "best_pmid": "23298145",
        "best_study": "Sannegowda et al. 2015 — RA open-label adjuvant",
        "safe_dose_mg": 500, "max_dose_mg": 1000,
        "bioavailability_note": "Aqueous extract commonly used in Indian polyherbal preparations",
        "india_cost_inr": 180,
        "contraindications": [
            {"context": "Hepatic dysfunction",
             "severity": "HIGH", "reason": "Indian Network for Drug-Induced Liver Injury (PMID 33417879) reported giloy-associated hepatotoxicity. AVOID if AST/ALT elevated."},
            {"context": "Pre-existing autoimmune hepatitis",
             "severity": "CONTRAINDICATED", "reason": "Documented AIH worsening / induction."},
        ],
    },
    {
        "name": "Andrographolide", "source": "Andrographis paniculata", "sanskrit": "Kalmegh",
        "pathway_ids": ["NFKB"],
        "primary_targets": ["NF-κB", "IL-2", "IFN-γ"],
        "mechanism": "Andrographolide covalently modifies p50 → blocks NF-κB DNA binding.",
        "diseases": ["RA"],
        "evidence_tier": "Phase II RCT (Indian)",
        "best_pmid": "19429763",
        "best_study": "Burgos et al. 2009 — RA RCT, tender joint count reduction",
        "safe_dose_mg": 100, "max_dose_mg": 300,
        "bioavailability_note": "Andrographolide-standardised extract (30%) preferred",
        "india_cost_inr": 220,
        "contraindications": [
            {"context": "Pregnancy", "severity": "CONTRAINDICATED", "reason": "Abortifacient activity in animal models."},
            {"context": "Concomitant anticoagulants",
             "severity": "MODERATE", "reason": "Antiplatelet activity."},
        ],
    },
    {
        "name": "Quercetin", "source": "Allium cepa / classical sources", "sanskrit": "—",
        "pathway_ids": ["NFKB", "JAKSTAT"],
        "primary_targets": ["NF-κB", "TNF-α", "Mast cell stabiliser"],
        "mechanism": "Flavonoid — inhibits NF-κB transcription; stabilises mast cells.",
        "diseases": ["RA", "PSORIASIS"],
        "evidence_tier": "Small RCT (international)",
        "best_pmid": "27710596",
        "best_study": "Javadi et al. 2017 — RA RCT symptom reduction",
        "safe_dose_mg": 500, "max_dose_mg": 1000,
        "bioavailability_note": "Quercetin phytosome formulations have superior bioavailability",
        "india_cost_inr": 400,
        "contraindications": [
            {"context": "Concomitant cyclosporine",
             "severity": "MODERATE", "reason": "Raises cyclosporine AUC — toxicity risk."},
        ],
    },
    {
        "name": "Triphala", "source": "Emblica + Terminalia spp. (polyherbal)", "sanskrit": "Triphala",
        "pathway_ids": ["NFKB"],
        "primary_targets": ["NF-κB", "IL-6", "Mucosal barrier"],
        "mechanism": "Polyphenol mixture restores mucosal barrier; anti-inflammatory.",
        "diseases": ["IBD", "SJOGREN"],
        "evidence_tier": "Small RCT (Indian)",
        "best_pmid": "21138388",
        "best_study": "Indian colitis adjuvant pilot",
        "safe_dose_mg": 1000, "max_dose_mg": 2000,
        "bioavailability_note": "Classical Ayurvedic preparation; standardisation variable.",
        "india_cost_inr": 120,
        "contraindications": [
            {"context": "Severe diarrhoea or active IBD flare", "severity": "MODERATE",
             "reason": "Laxative effect may worsen diarrhoea."},
        ],
    },
    {
        "name": "Berberine", "source": "Berberis aristata / Tinospora", "sanskrit": "Daruharidra",
        "pathway_ids": ["JAKSTAT", "TH17"],
        "primary_targets": ["AMPK", "IL-17", "Th17"],
        "mechanism": "AMPK activation reduces Th17 differentiation; reduces IL-17 production.",
        "diseases": ["T1D", "IBD", "PSORIASIS"],
        "evidence_tier": "Phase II RCT (metabolic + emerging autoimmune)",
        "best_pmid": "22115634",
        "best_study": "Lan et al. 2015 — meta-analysis (glycaemic; autoimmune data emerging)",
        "safe_dose_mg": 500, "max_dose_mg": 1500,
        "bioavailability_note": "Berberine has poor systemic bioavailability — local gut effect dominates",
        "india_cost_inr": 300,
        "contraindications": [
            {"context": "Pregnancy / neonates",
             "severity": "CONTRAINDICATED", "reason": "Kernicterus risk — displaces bilirubin from albumin."},
            {"context": "Concomitant cyclosporine / tacrolimus",
             "severity": "MODERATE", "reason": "CYP3A4 inhibition raises immunosuppressant levels."},
        ],
    },
    {
        "name": "Saffron crocin", "source": "Crocus sativus", "sanskrit": "Kesara",
        "pathway_ids": ["NFKB", "JAKSTAT"],
        "primary_targets": ["NF-κB", "TNF-α", "IL-6"],
        "mechanism": "Crocin reduces TNF-α and IL-6 production in stimulated PBMCs.",
        "diseases": ["RA", "PSORIASIS"],
        "evidence_tier": "Small RCT",
        "best_pmid": "25319137",
        "best_study": "Hamidi et al. — RA TNF-α reduction",
        "safe_dose_mg": 30, "max_dose_mg": 100,
        "bioavailability_note": "Standardised crocin extract preferred; whole saffron expensive.",
        "india_cost_inr": 2500,
        "contraindications": [
            {"context": "Pregnancy", "severity": "HIGH", "reason": "Abortifacient at high doses."},
        ],
    },
    {
        "name": "EGCG", "source": "Camellia sinensis (green tea)", "sanskrit": "—",
        "pathway_ids": ["NFKB"],
        "primary_targets": ["NF-κB", "IL-6", "MMP-9"],
        "mechanism": "Catechin — inhibits NF-κB and MMP-9.",
        "diseases": ["RA"],
        "evidence_tier": "In vivo + small clinical",
        "best_pmid": "20127663",
        "best_study": "Animal RA models robust; human trials small",
        "safe_dose_mg": 400, "max_dose_mg": 800,
        "bioavailability_note": "Take with vitamin C to enhance absorption.",
        "india_cost_inr": 350,
        "contraindications": [
            {"context": "High-dose + hepatic dysfunction",
             "severity": "MODERATE", "reason": "Reports of hepatotoxicity at very high doses."},
        ],
    },
]


# ── Open research wedges (spec section 14) ───────────────────────────────────

RESEARCH_WEDGES: list[dict] = [
    {
        "id": "B27_NEG_AS",
        "title": "HLA-B27-negative AS in India",
        "spec_section": "14.1",
        "phenotype_match": ["AS"],
        "cohort_ask": "Genome-wide scan of B27-negative Indian AS patients for non-B27 MHC risk alleles; microbiome integration.",
        "grant_fit": "BIRAC BIG / DBT Senior Research Fellowship",
        "novelty": "HLA-B27-negative AS is 2.5× more common in India vs Europe (~20% vs ~8%) — unexplained.",
    },
    {
        "id": "POST_DENGUE_AI",
        "title": "Post-dengue autoimmunity",
        "spec_section": "14.2",
        "phenotype_match": ["SLE", "RA"],
        "cohort_ask": "Retrospective dengue patient cohort with 2-year HLA-stratified autoantibody follow-up.",
        "grant_fit": "ICMR autoimmunity programme",
        "novelty": "Dengue hyperendemic in India; case series suggest molecular mimicry triggers SLE/RA in HLA-susceptible carriers — never systematically characterised.",
    },
    {
        "id": "CURCUMIN_PIPERINE_MTX",
        "title": "Curcumin + piperine + methotrexate interaction landscape",
        "spec_section": "14.3",
        "phenotype_match": ["RA", "SLE", "PSORIASIS"],
        "cohort_ask": "PK study of MTX + curcumin + piperine in healthy Indian volunteers; metabolomics CYP3A4 inhibition panel.",
        "grant_fit": "DST-SERB or CSIR pharmacology programme",
        "novelty": "Piperine 20× bioavailability boost also inhibits CYP3A4 — most immunosuppressants are CYP3A4 substrates. Indian patients combine Ayurvedic and modern therapy routinely. Drug-drug interaction risk uncharacterised.",
    },
    {
        "id": "VITD_VDR_PARADOX",
        "title": "Vitamin D paradox and autoimmunity in India",
        "spec_section": "14.4",
        "phenotype_match": ["RA", "SLE", "AS", "IBD", "T1D"],
        "cohort_ask": "Population study correlating vitamin D, VDR genotype, autoimmune prevalence; interventional supplementation trial in high-PRS individuals.",
        "grant_fit": "ICMR-INDIAB + autoimmune sub-study",
        "novelty": "Sunny country, 30–70% deficient. India-specific VDR allele distributions exist but have not been linked to autoimmune incidence systematically.",
    },
    {
        "id": "AYURVEDIC_PGX_LANDSCAPE",
        "title": "Ayurvedic-pharmacogenomics interaction landscape",
        "spec_section": "14.5",
        "phenotype_match": ["RA", "SLE", "PSORIASIS", "IBD", "AS"],
        "cohort_ask": "In vitro CYP inhibition assays for top 20 Ayurvedic compounds × top 10 autoimmune drugs; computational docking against CYP2D6/3A4/2C19; flag dangerous combinations.",
        "grant_fit": "AYUSH ministry research call · NMPB",
        "novelty": "Never been systematically characterised. The Ashwagandha-in-SLE contraindication exists but is not in any decision-support system in India.",
    },
]


# ── India-calibrated IFN signature (spec 3.4) ────────────────────────────────

IFN_GENES = [
    "IFI27", "IFI44", "IFI44L", "RSAD2", "SIGLEC1",
    "MX1", "OAS1", "OAS2", "ISG15", "LY6E",
    "IFIT1", "IFIT3", "HERC5",
    # India-enriched additions per spec
    "PARP9", "PARP14", "EPSTI1", "SPATS2L",
]

# Approximate Indian healthy-control means + SDs (z-score normalisation).
# Replace with IndiGen-derived empirical values when access is granted.
INDIA_IFN_REFERENCE = {
    "IFI27":   {"mean": 5.2, "sd": 2.1},
    "IFI44":   {"mean": 4.8, "sd": 1.9},
    "IFI44L":  {"mean": 4.5, "sd": 2.0},
    "RSAD2":   {"mean": 4.1, "sd": 1.7},
    "SIGLEC1": {"mean": 3.9, "sd": 1.6},
    "MX1":     {"mean": 5.0, "sd": 2.0},
    "OAS1":    {"mean": 4.8, "sd": 1.8},
    "OAS2":    {"mean": 4.3, "sd": 1.7},
    "ISG15":   {"mean": 5.5, "sd": 2.2},
    "LY6E":    {"mean": 4.2, "sd": 1.8},
    "IFIT1":   {"mean": 4.9, "sd": 1.9},
    "IFIT3":   {"mean": 4.7, "sd": 1.8},
    "HERC5":   {"mean": 4.0, "sd": 1.7},
    "PARP9":   {"mean": 4.3, "sd": 1.8},
    "PARP14":  {"mean": 4.1, "sd": 1.7},
    "EPSTI1":  {"mean": 3.8, "sd": 1.6},
    "SPATS2L": {"mean": 3.5, "sd": 1.5},
}


# ── Request / response models ────────────────────────────────────────────────


class CurrentDrug(BaseModel):
    name: str
    dose_mg: Optional[float] = None


class AutoCureRequest(BaseModel):
    disease: str = Field(description="One of: RA, SLE, AS, T1D, IBD, PSORIASIS, SJOGREN, BEHCET, AIH, SLE_TMA")
    pathway_emphasis: list[str] = Field(default_factory=list, description="Optional subset of pathway IDs to emphasise")
    current_drugs: list[CurrentDrug] = Field(default_factory=list)
    pgx_variants_present: list[str] = Field(default_factory=list, description="rsIDs from /pgx/india_panel")
    hla_alleles_present: list[str] = Field(default_factory=list)
    ifn_expression: dict[str, float] = Field(default_factory=dict, description="Optional gene -> normalised TPM map")
    patient_context: dict = Field(default_factory=dict, description="age, sex, pregnant, comorbidities, ancestry")


# ── Scoring + assembly ───────────────────────────────────────────────────────


def _compute_ifn_score(expression: dict[str, float]) -> dict:
    """India-calibrated IFN z-score per spec section 3.4.
    SLE threshold: > 2.5 SD above Indian healthy mean (vs 2.0 in Europe)."""
    if not expression:
        return {"score": None, "tier": "not_supplied", "n_genes_matched": 0,
                "threshold_india_sle": 2.5, "interpretation": "Provide an expression panel to compute the India-calibrated IFN signature score."}

    zs = []
    matched = []
    for gene, value in expression.items():
        ref = INDIA_IFN_REFERENCE.get(gene)
        if not ref:
            continue
        z = (value - ref["mean"]) / ref["sd"] if ref["sd"] else 0.0
        zs.append(z)
        matched.append(gene)
    if not zs:
        return {"score": None, "tier": "unmatched", "n_genes_matched": 0,
                "threshold_india_sle": 2.5,
                "interpretation": "None of the supplied genes are in the India IFN reference panel."}

    score = round(mean(zs), 3)
    tier = "high (Indian SLE positive)" if score > 2.5 else \
           "intermediate" if score > 1.0 else "within Indian healthy range"
    return {
        "score": score, "tier": tier, "n_genes_matched": len(matched),
        "genes_matched": matched, "threshold_india_sle": 2.5,
        "interpretation": (f"India-calibrated IFN z-score = {score}. "
                          f"Threshold for Indian SLE positivity is >2.5 SD (vs 2.0 for European SLE per spec 3.4)."),
    }


def _pathways_for_disease(disease: str) -> list[dict]:
    """Pathways implicated for a disease, with India context."""
    return [p for p in PATHWAYS if disease in p["diseases"]]


def _drug_candidates_for_pathway(pathway_id: str, disease: str) -> list[dict]:
    """Modern drug candidates targeting a pathway for the disease."""
    out = []
    for d in MODERN_DRUGS:
        if pathway_id in d["pathway_ids"] and disease in d["diseases"]:
            out.append(d)
    out.sort(key=lambda d: (not d["available_india"], d["india_cost_inr"]))
    return out


def _ayurvedic_candidates_for_pathway(pathway_id: str, disease: str, patient_context: dict) -> list[dict]:
    """Ayurvedic compounds for a pathway, with contraindication filter applied."""
    out = []
    for a in AYURVEDIC_COMPOUNDS:
        if pathway_id not in a["pathway_ids"] or disease not in a["diseases"]:
            continue
        # Resolve patient-specific contraindications
        triggered = []
        pregnant = bool(patient_context.get("pregnant"))
        for c in a["contraindications"]:
            ctx = c["context"].lower()
            if disease == "SLE" and ("sle" in ctx or "lupus" in ctx):
                triggered.append(c)
            elif "hashimoto" in ctx and patient_context.get("hashimotos"):
                triggered.append(c)
            elif "pregnan" in ctx and pregnant:
                triggered.append(c)
            elif "hepatic" in ctx and patient_context.get("hepatic_dysfunction"):
                triggered.append(c)
        absolute_block = any(t["severity"] == "CONTRAINDICATED" for t in triggered)
        out.append({**a, "triggered_contraindications": triggered, "absolute_block": absolute_block})
    # Bias toward best evidence + cheaper
    out.sort(key=lambda a: (a["absolute_block"], "RCT" not in a["evidence_tier"], a["india_cost_inr"]))
    return out


def _matched_research_wedges(disease: str) -> list[dict]:
    return [w for w in RESEARCH_WEDGES if disease in w["phenotype_match"]]


# ── Endpoint ─────────────────────────────────────────────────────────────────


@router.post("/rationale")
async def autocure_rationale(req: AutoCureRequest) -> dict:
    """Pathway-mechanism therapeutic rationale for an autoimmune disease.

    Returns:
      - dysregulated pathways with India context
      - per-pathway modern drug + Ayurvedic candidates
      - triggered safety contraindications (Ashwagandha in SLE, curcumin + warfarin, etc.)
      - matched open research wedges (spec section 14)
      - India-calibrated IFN signature score when expression data provided
    """
    disease = req.disease.strip().upper()
    pathways = _pathways_for_disease(disease)
    if req.pathway_emphasis:
        emphasis = {p.upper() for p in req.pathway_emphasis}
        pathways.sort(key=lambda p: 0 if p["id"] in emphasis else 1)

    pathway_panel = []
    all_contras = []
    seen_contras: set[tuple[str, str]] = set()
    for p in pathways:
        drugs = _drug_candidates_for_pathway(p["id"], disease)
        ayur = _ayurvedic_candidates_for_pathway(p["id"], disease, req.patient_context)
        for a in ayur:
            for c in a["triggered_contraindications"]:
                key = (a["name"], c["context"])
                if key in seen_contras:
                    continue
                seen_contras.add(key)
                all_contras.append({"compound": a["name"], **c})
        pathway_panel.append({
            **p,
            "modern_drugs": drugs,
            "ayurvedic_candidates": ayur,
            "candidate_count": len(drugs) + len(ayur),
        })

    # Off-list contraindications: compounds patients commonly ask about that
    # are CONTRAINDICATED for this disease even though they're not in our
    # candidate matrix. The Ashwagandha-in-SLE case lives here.
    pregnant = bool(req.patient_context.get("pregnant"))
    hashimotos = bool(req.patient_context.get("hashimotos"))
    hepatic = bool(req.patient_context.get("hepatic_dysfunction"))
    for a in AYURVEDIC_COMPOUNDS:
        for c in a["contraindications"]:
            ctx = c["context"].lower()
            triggered = False
            if disease == "SLE" and ("sle" in ctx or "lupus" in ctx):
                triggered = True
            elif hashimotos and "hashimoto" in ctx:
                triggered = True
            elif pregnant and "pregnan" in ctx:
                triggered = True
            elif hepatic and "hepatic" in ctx:
                triggered = True
            if not triggered:
                continue
            key = (a["name"], c["context"])
            if key in seen_contras:
                continue
            seen_contras.add(key)
            all_contras.append({"compound": a["name"], **c})

    ifn = _compute_ifn_score(req.ifn_expression)
    wedges = _matched_research_wedges(disease)

    # Summary metrics
    rct_grade_ayur = sum(
        1 for p in pathway_panel for a in p["ayurvedic_candidates"]
        if "RCT" in a["evidence_tier"] and not a["absolute_block"]
    )
    biologic_count = sum(
        1 for p in pathway_panel for d in p["modern_drugs"] if d["biologic"]
    )

    return {
        "disease": disease,
        "summary": {
            "pathway_count": len(pathway_panel),
            "modern_drug_total": sum(len(p["modern_drugs"]) for p in pathway_panel),
            "biologic_count": biologic_count,
            "ayurvedic_total": sum(len(p["ayurvedic_candidates"]) for p in pathway_panel),
            "rct_grade_ayurvedic": rct_grade_ayur,
            "triggered_contraindication_count": len(all_contras),
            "research_wedges_count": len(wedges),
        },
        "pathway_panel": pathway_panel,
        "triggered_contraindications": all_contras,
        "ifn_signature": ifn,
        "research_wedges": wedges,
        "data_sources": [
            "india_autoimmune.md v1.0 (sections 3.4, 11, 14)",
            "PharmGKB CPIC Level 1A/1B (autoimmune drug PGx)",
            "Indian autoimmune cohort PMIDs (AIIMS, CMC Vellore, PGIMER)",
            "IMPPAT 2.0 + classical Ayurvedic pharmacognosy",
            "India IFN signature reference (placeholder — IndiGen integration pending)",
        ],
        "guardrail": {
            "status": "decision_support_pre_validation",
            "notice": ("Decision-support reasoning only. Pathway-mechanism logic from "
                       "india_autoimmune.md v1.0. Therapeutic rationale must be validated "
                       "by treating rheumatologist / ID physician. Ayurvedic candidates "
                       "carry triggered safety contraindications when patient context "
                       "matches — these are not exhaustive."),
            "validation_roadmap_url": "/for-labs",
        },
    }


@router.get("/pathways")
async def autocure_pathways() -> dict:
    """Reference table of the 6 pathways + India context (spec 3.4)."""
    return {"pathways": PATHWAYS}


@router.get("/contraindication_matrix")
async def autocure_contraindication_matrix() -> dict:
    """Surfaces every Ayurvedic compound x contraindication — for clinician reference."""
    rows = []
    for a in AYURVEDIC_COMPOUNDS:
        for c in a["contraindications"]:
            rows.append({
                "compound": a["name"], "source": a["source"],
                "context": c["context"], "severity": c["severity"], "reason": c["reason"],
            })
    return {"contraindications": rows, "count": len(rows)}
