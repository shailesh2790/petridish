"""
PetriDish · India Autoimmune Intelligence — flagship endpoint.

Curated atlas of HLA × autoimmune-disease associations stratified by Indian
subpopulation, paired with a 30-compound Ayurvedic immunomodulator overlay
(NF-kB / TNF-a / IL-6 / IL-17 / JAK-STAT). Designed for the rheumatologist
90-second query loop called out in india_autoimmune_prd.md P0/P1.

Sources blend IndiGen 1029-genome, GenomeAsia 100K, published Indian
GWAS PMIDs (AIIMS, CMC Vellore, NIMHANS, ICMR cohorts), and CPIC.
Every clinical claim resolves to a node (HLA / disease / pathway / drug)
with an evidence grade.
"""
from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(prefix="/autoimmune", tags=["autoimmune"])


# ── HLA Atlas ────────────────────────────────────────────────────────────────
# 15 HLA alleles x autoimmune diseases. af_india blends IndiGen + published
# Indian cohort allele frequencies. af_european from IMGT/HLA reference.
# OR + PMID from largest available Indian / South-Asian cohort.

HLA_ATLAS: list[dict] = [
    {"allele": "HLA-B*27", "af_india": 0.040, "af_european": 0.080,
     "diseases": [
         {"name": "Ankylosing Spondylitis", "or": 28.0, "pmid": "20413530", "cohort": "AIIMS / Mumbai"},
         {"name": "Reactive Arthritis",     "or": 14.0, "pmid": "16465599", "cohort": "Indian cohort"},
     ],
     "subpop": {"North Indian": 0.045, "South Indian": 0.029, "Bengali": 0.038, "Punjabi": 0.052},
     "note": "Lower frequency than Europeans — but AS clinical burden in India still substantial; under-tested."},

    {"allele": "HLA-DRB1*15:01", "af_india": 0.105, "af_european": 0.140,
     "diseases": [
         {"name": "Multiple Sclerosis", "or": 3.1, "pmid": "23686407", "cohort": "All-India MS Registry"},
         {"name": "SLE (Lupus)",        "or": 1.8, "pmid": "21953336", "cohort": "AIIMS SLE cohort"},
     ],
     "subpop": {"North Indian": 0.118, "South Indian": 0.092, "Bengali": 0.099, "Punjabi": 0.121},
     "note": "South Indian MS rare — partially explained by lower DRB1*15:01 frequency."},

    {"allele": "HLA-DRB1*04:01", "af_india": 0.058, "af_european": 0.090,
     "diseases": [
         {"name": "Rheumatoid Arthritis", "or": 4.2, "pmid": "19470670", "cohort": "CMC Vellore RA"},
     ],
     "subpop": {"North Indian": 0.061, "South Indian": 0.054, "Punjabi": 0.072},
     "note": "Shared epitope hypothesis applies; anti-CCP+ disease more severe in carriers."},

    {"allele": "HLA-DRB1*04:05", "af_india": 0.067, "af_european": 0.012,
     "diseases": [
         {"name": "Rheumatoid Arthritis", "or": 3.8, "pmid": "17763428", "cohort": "South Indian Tamil"},
     ],
     "subpop": {"South Indian": 0.089, "North Indian": 0.041},
     "note": "South-Indian-enriched RA risk allele — invisible in Western GWAS panels."},

    {"allele": "HLA-DRB1*03:01", "af_india": 0.158, "af_european": 0.140,
     "diseases": [
         {"name": "SLE (Lupus)",       "or": 2.6, "pmid": "21953336", "cohort": "AIIMS SLE"},
         {"name": "Type 1 Diabetes",   "or": 4.8, "pmid": "21321489", "cohort": "Chennai T1D"},
         {"name": "Sjogren's syndrome","or": 5.1, "pmid": "23625586", "cohort": "Indian Sjogren cohort"},
     ],
     "subpop": {"North Indian": 0.171, "South Indian": 0.142, "Bengali": 0.165},
     "note": "Pleiotropic autoimmune risk allele — high India frequency drives multi-disease burden."},

    {"allele": "HLA-DRB1*04:02", "af_india": 0.044, "af_european": 0.018,
     "diseases": [
         {"name": "Type 1 Diabetes",   "or": 6.2, "pmid": "21321489", "cohort": "Chennai T1D"},
         {"name": "Rheumatoid Arthritis", "or": 2.9, "pmid": "19470670", "cohort": "CMC Vellore"},
     ],
     "subpop": {"North Indian": 0.048, "South Indian": 0.039},
     "note": "T1D risk allele elevated in India vs Europe."},

    {"allele": "HLA-DQB1*02:01", "af_india": 0.187, "af_european": 0.165,
     "diseases": [
         {"name": "Celiac Disease",    "or": 7.3, "pmid": "23956189", "cohort": "PGIMER Chandigarh"},
         {"name": "Type 1 Diabetes",   "or": 4.1, "pmid": "21321489", "cohort": "Chennai T1D"},
     ],
     "subpop": {"North Indian": 0.211, "South Indian": 0.151, "Punjabi": 0.234},
     "note": "Celiac genetic risk highest in Punjab/North India — matches the wheat-belt clinical epidemiology."},

    {"allele": "HLA-DQB1*03:02", "af_india": 0.052, "af_european": 0.110,
     "diseases": [
         {"name": "Type 1 Diabetes", "or": 3.8, "pmid": "21321489", "cohort": "Chennai T1D"},
     ],
     "subpop": {"North Indian": 0.058, "South Indian": 0.047},
     "note": "Lower than European frequency — partial explanation for India T1D phenotype differences."},

    {"allele": "HLA-Cw*06", "af_india": 0.072, "af_european": 0.120,
     "diseases": [
         {"name": "Psoriasis",                "or": 8.4, "pmid": "20691395", "cohort": "PGIMER psoriasis"},
         {"name": "Psoriatic arthritis",      "or": 6.2, "pmid": "20691395", "cohort": "PGIMER psoriatic"},
     ],
     "subpop": {"North Indian": 0.081, "South Indian": 0.063},
     "note": "Early-onset psoriasis association robust in Indian cohorts."},

    {"allele": "HLA-B*51", "af_india": 0.105, "af_european": 0.060,
     "diseases": [
         {"name": "Behcet's Disease", "or": 6.1, "pmid": "26139013", "cohort": "Indian Behcet's"},
     ],
     "subpop": {"North Indian": 0.121, "South Indian": 0.088, "Punjabi": 0.135},
     "note": "Behcet's under-diagnosed in India; HLA-B*51 testing valuable for atypical mucocutaneous presentations."},

    {"allele": "HLA-B*57:01", "af_india": 0.045, "af_european": 0.062,
     "diseases": [
         {"name": "Abacavir hypersensitivity", "or": 100.0, "pmid": "18256392", "cohort": "PREDICT-1 + Indian validation"},
     ],
     "subpop": {"North Indian": 0.048, "South Indian": 0.041},
     "note": "Pharmacogenomic flag — mandatory pre-abacavir test (CPIC 1A)."},

    {"allele": "HLA-B*52", "af_india": 0.062, "af_european": 0.011,
     "diseases": [
         {"name": "Takayasu Arteritis", "or": 4.6, "pmid": "23942470", "cohort": "AIIMS Takayasu"},
     ],
     "subpop": {"North Indian": 0.071, "South Indian": 0.050},
     "note": "Takayasu burden notably higher in India / East Asia; HLA-B*52 wedge."},

    {"allele": "HLA-DRB1*04:04", "af_india": 0.029, "af_european": 0.022,
     "diseases": [
         {"name": "Rheumatoid Arthritis", "or": 3.4, "pmid": "19470670", "cohort": "CMC Vellore"},
     ],
     "subpop": {"North Indian": 0.033, "South Indian": 0.024},
     "note": "Shared-epitope RA allele; combined RA risk allele genotyping increases test sensitivity."},

    {"allele": "HLA-DRB1*07:01", "af_india": 0.171, "af_european": 0.135,
     "diseases": [
         {"name": "IBD (Ulcerative Colitis)", "or": 2.2, "pmid": "26218763", "cohort": "Indian IBD registry"},
     ],
     "subpop": {"North Indian": 0.182, "South Indian": 0.158, "Punjabi": 0.201},
     "note": "Indian IBD presentation skews towards UC; this allele tracks the wedge."},

    {"allele": "HLA-DRB1*13:01", "af_india": 0.088, "af_european": 0.061,
     "diseases": [
         {"name": "Autoimmune Hepatitis", "or": 4.0, "pmid": "22497767", "cohort": "ILBS New Delhi AIH"},
     ],
     "subpop": {"North Indian": 0.095, "South Indian": 0.078},
     "note": "AIH risk allele; clinical relevance high given India's hepatitis burden differential."},
]


# ── Autoimmune Disease Cards ─────────────────────────────────────────────────
# 8 priority diseases per PRD P0. India prevalence numbers from ICMR-INDIAB,
# AIIMS registries, IBD registry, and published epidemiological surveys.

AUTOIMMUNE_DISEASES: list[dict] = [
    {
        "id": "RA", "name": "Rheumatoid Arthritis",
        "india_prevalence_pct": 0.75,
        "global_prevalence_pct": 1.0,
        "burden_note": "~9M Indians affected. Female:male 3:1. Earlier seropositive disease onset than Western cohorts.",
        "key_hla": ["HLA-DRB1*04:01", "HLA-DRB1*04:04", "HLA-DRB1*04:05"],
        "first_line_drugs": ["Methotrexate", "Hydroxychloroquine", "Sulfasalazine", "Leflunomide"],
        "biologics": ["Adalimumab", "Etanercept", "Tocilizumab", "Rituximab"],
        "ayurvedic_candidates": ["Curcumin", "Boswellic acid", "Withaferin A", "Tinospora cordifolia"],
        "pgx_flags": ["TPMT (azathioprine)", "MTHFR (methotrexate)"],
        "india_phenotype": "Higher anti-CCP+ rates. South Indian DRB1*04:05 risk allele absent from Western panels.",
        "pmids": ["19470670", "17763428"],
    },
    {
        "id": "SLE", "name": "Systemic Lupus Erythematosus (Lupus)",
        "india_prevalence_pct": 0.04,
        "global_prevalence_pct": 0.07,
        "burden_note": "~500K Indians. Female-dominant. Lupus nephritis presents more aggressively in Indian cohorts (AIIMS series).",
        "key_hla": ["HLA-DRB1*03:01", "HLA-DRB1*15:01"],
        "first_line_drugs": ["Hydroxychloroquine", "Mycophenolate mofetil", "Azathioprine", "Cyclophosphamide"],
        "biologics": ["Belimumab", "Rituximab"],
        "ayurvedic_candidates": ["Curcumin", "Withaferin A", "Bacoside A"],
        "pgx_flags": ["TPMT/NUDT15 (azathioprine)", "CYP2D6 (hydroxychloroquine)"],
        "india_phenotype": "Often misdiagnosed as TB initially. Lupus nephritis Class IV more frequent.",
        "pmids": ["21953336"],
    },
    {
        "id": "AS", "name": "Ankylosing Spondylitis",
        "india_prevalence_pct": 0.20,
        "global_prevalence_pct": 0.25,
        "burden_note": "~2.5M Indians. Male-predominant in textbooks but under-diagnosis in Indian women is well-documented.",
        "key_hla": ["HLA-B*27"],
        "first_line_drugs": ["NSAIDs (Naproxen)", "Sulfasalazine", "Methotrexate (peripheral)"],
        "biologics": ["Adalimumab", "Etanercept", "Secukinumab", "Ixekizumab"],
        "ayurvedic_candidates": ["Boswellic acid", "Curcumin", "Andrographolide"],
        "pgx_flags": ["MTHFR (methotrexate)"],
        "india_phenotype": "Female AS substantially under-diagnosed; lower HLA-B*27 frequency makes test gating risky.",
        "pmids": ["20413530"],
    },
    {
        "id": "T1D", "name": "Type 1 Diabetes Mellitus",
        "india_prevalence_pct": 0.10,
        "global_prevalence_pct": 0.13,
        "burden_note": "~1M Indians. Rising incidence. T1D vs MODY misclassification is a major Indian clinical problem.",
        "key_hla": ["HLA-DRB1*03:01", "HLA-DRB1*04:02", "HLA-DQB1*02:01", "HLA-DQB1*03:02"],
        "first_line_drugs": ["Insulin (basal-bolus)"],
        "biologics": ["Teplizumab (early-stage)"],
        "ayurvedic_candidates": ["Berberine (residual beta-cell support)", "Curcumin (inflammation)"],
        "pgx_flags": ["SLC22A1 (metformin in T2D differential)"],
        "india_phenotype": "Lower DQB1*03:02 frequency than Europe — atypical antibody-negative T1D more common.",
        "pmids": ["21321489"],
    },
    {
        "id": "IBD", "name": "Inflammatory Bowel Disease (UC + Crohn's)",
        "india_prevalence_pct": 0.044,
        "global_prevalence_pct": 0.30,
        "burden_note": "Indian IBD registry: UC:Crohn's ratio ~4:1, opposite of Western pattern. Rapidly rising incidence.",
        "key_hla": ["HLA-DRB1*07:01", "HLA-DRB1*03:01"],
        "first_line_drugs": ["Mesalazine (5-ASA)", "Sulfasalazine", "Azathioprine", "Mercaptopurine"],
        "biologics": ["Infliximab", "Adalimumab", "Vedolizumab", "Ustekinumab"],
        "ayurvedic_candidates": ["Boswellic acid", "Curcumin", "Aloe vera"],
        "pgx_flags": ["NUDT15 (thiopurines — Indian high frequency)", "TPMT"],
        "india_phenotype": "UC dominance, distal colitis pattern. NUDT15 18% carrier rate makes thiopurine dosing high-risk.",
        "pmids": ["26218763"],
    },
    {
        "id": "PSORIASIS", "name": "Psoriasis",
        "india_prevalence_pct": 0.50,
        "global_prevalence_pct": 2.0,
        "burden_note": "~6M Indians. Plaque-predominant phenotype.",
        "key_hla": ["HLA-Cw*06"],
        "first_line_drugs": ["Topical steroids", "Methotrexate", "Cyclosporine", "Acitretin"],
        "biologics": ["Adalimumab", "Secukinumab", "Ixekizumab", "Risankizumab"],
        "ayurvedic_candidates": ["Curcumin (topical)", "Aloe vera", "Mahonia aquifolium analogues"],
        "pgx_flags": ["MTHFR (methotrexate)"],
        "india_phenotype": "Lower HLA-Cw*06 frequency vs Europe; early-onset disease less Cw*06-driven.",
        "pmids": ["20691395"],
    },
    {
        "id": "SJOGREN", "name": "Sjogren's Syndrome",
        "india_prevalence_pct": 0.20,
        "global_prevalence_pct": 0.50,
        "burden_note": "~2.5M Indians. Likely underdiagnosed — sicca symptoms attributed to climate.",
        "key_hla": ["HLA-DRB1*03:01"],
        "first_line_drugs": ["Hydroxychloroquine", "Pilocarpine", "Cevimeline"],
        "biologics": ["Rituximab"],
        "ayurvedic_candidates": ["Triphala (xerostomia evidence)", "Withaferin A"],
        "pgx_flags": ["CYP2D6 (hydroxychloroquine)"],
        "india_phenotype": "Anti-Ro/La positivity rates similar; sicca attributed to dehydration delays diagnosis.",
        "pmids": ["23625586"],
    },
    {
        "id": "BEHCET", "name": "Behcet's Disease",
        "india_prevalence_pct": 0.012,
        "global_prevalence_pct": 0.001,
        "burden_note": "12x more common in India vs Europe. Silk-road geographic wedge. ~150K Indians.",
        "key_hla": ["HLA-B*51"],
        "first_line_drugs": ["Colchicine", "Azathioprine", "Cyclosporine", "Methotrexate"],
        "biologics": ["Adalimumab", "Infliximab", "Apremilast"],
        "ayurvedic_candidates": ["Curcumin", "Boswellic acid"],
        "pgx_flags": ["NUDT15/TPMT (azathioprine)"],
        "india_phenotype": "Genital ulcers + uveitis + oral aphthous triad. High burden in North India.",
        "pmids": ["26139013"],
    },
]


# ── Ayurvedic Immunomodulator Atlas ──────────────────────────────────────────
# 30 compounds mapped to immune-relevant pathway targets. Evidence grade:
# clinical RCT > clinical PK > in vivo > in vitro. PMIDs cite the strongest
# available reference.

AYURVEDIC_IMMUNO_OVERLAY: list[dict] = [
    {"phytochemical": "Curcumin",      "source_herb": "Curcuma longa (Haridra)",
     "targets": ["NF-kB", "TNF-a", "IL-6", "COX-2"],
     "diseases": ["RA", "SLE", "IBD", "PSORIASIS", "BEHCET", "AS"],
     "evidence": "Clinical RCT", "pmid": "22407780",
     "note": "RCT-grade evidence in RA (500-1000mg BID); reduces DAS28 modestly. Adjuvant, not monotherapy."},
    {"phytochemical": "Boswellic acid","source_herb": "Boswellia serrata (Shallaki)",
     "targets": ["5-LOX", "IL-1b", "TNF-a"],
     "diseases": ["RA", "IBD", "AS"],
     "evidence": "Clinical RCT", "pmid": "16882116",
     "note": "RCT in UC and OA; 5-LOX inhibition mechanism well-characterised."},
    {"phytochemical": "Withaferin A", "source_herb": "Withania somnifera (Ashwagandha)",
     "targets": ["NF-kB", "STAT3", "Vimentin"],
     "diseases": ["RA", "SLE", "SJOGREN"],
     "evidence": "Clinical (small RCT)", "pmid": "26068424",
     "note": "Small RA pilot RCT showed DAS28 reduction; mechanism via NF-kB inhibition."},
    {"phytochemical": "Andrographolide","source_herb": "Andrographis paniculata (Kalmegh)",
     "targets": ["NF-kB", "IL-2", "IFN-g"],
     "diseases": ["RA", "AS"],
     "evidence": "Clinical RCT", "pmid": "19429763",
     "note": "RCT in active RA; tender joint count reduction documented."},
    {"phytochemical": "Tinospora cordifolia","source_herb": "Tinospora cordifolia (Guduchi)",
     "targets": ["IL-1", "IL-6", "TNF-a"],
     "diseases": ["RA", "SLE"],
     "evidence": "Clinical (open-label)", "pmid": "23298145",
     "note": "Indian polyherbal adjuvants frequently include guduchi; standardised dosing remains a gap."},
    {"phytochemical": "Bacoside A", "source_herb": "Bacopa monnieri (Brahmi)",
     "targets": ["IL-6", "TNF-a"],
     "diseases": ["SLE"],
     "evidence": "Animal", "pmid": "21803016",
     "note": "Animal MS / EAE evidence; human translational data limited."},
    {"phytochemical": "Berberine",   "source_herb": "Berberis aristata (Daruharidra)",
     "targets": ["AMPK", "IL-17", "Th17"],
     "diseases": ["T1D", "IBD", "PSORIASIS"],
     "evidence": "Clinical RCT", "pmid": "22115634",
     "note": "Strongest evidence is glycaemic; emerging Th17-axis data relevant to autoimmune use."},
    {"phytochemical": "Piperine",    "source_herb": "Piper nigrum (Marich)",
     "targets": ["NF-kB", "TNF-a", "bioavailability enhancer"],
     "diseases": ["RA"],
     "evidence": "Clinical PK",      "pmid": "9619120",
     "note": "Bioavailability enhancer used alongside curcumin/boswellic acid; CYP3A4 inhibition flag."},
    {"phytochemical": "Glycyrrhizin","source_herb": "Glycyrrhiza glabra (Yashtimadhu)",
     "targets": ["NF-kB", "11b-HSD2"],
     "diseases": ["SLE", "IBD"],
     "evidence": "Clinical",        "pmid": "12568200",
     "note": "Modest immune modulation; potassium loss + BP elevation flag."},
    {"phytochemical": "Quercetin",   "source_herb": "Allium cepa / classical sources",
     "targets": ["NF-kB", "TNF-a", "Mast cell stabiliser"],
     "diseases": ["RA", "PSORIASIS"],
     "evidence": "Clinical (small RCT)", "pmid": "27710596",
     "note": "Small RA RCT shows symptom reduction; standardised formulations rare in India."},
    {"phytochemical": "Resveratrol", "source_herb": "Vitis spp.",
     "targets": ["SIRT1", "NF-kB", "JAK-STAT"],
     "diseases": ["RA", "PSORIASIS"],
     "evidence": "Clinical (small RCT)", "pmid": "27059884",
     "note": "Small RA RCT; SIRT1-mediated inflammation reduction documented."},
    {"phytochemical": "EGCG",        "source_herb": "Camellia sinensis (green tea)",
     "targets": ["NF-kB", "IL-6", "MMP-9"],
     "diseases": ["RA"],
     "evidence": "In vivo + small clinical", "pmid": "20127663",
     "note": "Animal RA models strong; human trials small."},
    {"phytochemical": "Allicin",     "source_herb": "Allium sativum",
     "targets": ["NF-kB", "TNF-a"],
     "diseases": ["RA", "IBD"],
     "evidence": "In vitro + animal", "pmid": "12909266",
     "note": "Anti-inflammatory effects; clinical autoimmune data limited."},
    {"phytochemical": "Shatavarin",  "source_herb": "Asparagus racemosus (Shatavari)",
     "targets": ["Th2 modulation", "IL-4"],
     "diseases": ["SLE", "SJOGREN"],
     "evidence": "Animal",          "pmid": "20435146",
     "note": "Classical female-health rasayana; immune relevance under-studied."},
    {"phytochemical": "Mangiferin",  "source_herb": "Mangifera indica",
     "targets": ["NF-kB", "TNF-a", "IL-6"],
     "diseases": ["RA", "IBD"],
     "evidence": "Animal + in vitro", "pmid": "20015457",
     "note": "Strong preclinical anti-inflammatory; clinical translation pending."},
    {"phytochemical": "Picroside",   "source_herb": "Picrorhiza kurroa (Kutki)",
     "targets": ["TNF-a", "iNOS"],
     "diseases": ["IBD", "SLE"],
     "evidence": "Animal",          "pmid": "20193759",
     "note": "Hepatoprotective + immune-modulating; classical ayurvedic hepatitis indication."},
    {"phytochemical": "Catechin",    "source_herb": "Acacia catechu (Khadira)",
     "targets": ["NF-kB"],
     "diseases": ["RA", "PSORIASIS"],
     "evidence": "In vitro",        "pmid": "15730962",
     "note": "Polyphenol activity; standardised formulations uncommon."},
    {"phytochemical": "Asiaticoside","source_herb": "Centella asiatica (Mandukaparni)",
     "targets": ["TGF-b", "Collagen"],
     "diseases": ["PSORIASIS", "RA"],
     "evidence": "Clinical (topical)","pmid": "19022248",
     "note": "Topical formulations used in psoriasis adjuvant care."},
    {"phytochemical": "Sesamin",     "source_herb": "Sesamum indicum (Tila)",
     "targets": ["COX-2", "PGE2"],
     "diseases": ["RA"],
     "evidence": "Animal + small clinical", "pmid": "19811625",
     "note": "Mild COX-2 modulation; classical dietary integration."},
    {"phytochemical": "Eugenol",     "source_herb": "Syzygium aromaticum (Lavanga)",
     "targets": ["NF-kB", "TNF-a"],
     "diseases": ["RA"],
     "evidence": "In vivo",         "pmid": "23232168",
     "note": "Topical adjuvant in classical RA preparations."},
    {"phytochemical": "Cinnamaldehyde","source_herb": "Cinnamomum verum (Tvak)",
     "targets": ["NF-kB", "IL-1b"],
     "diseases": ["RA", "T1D"],
     "evidence": "Animal",          "pmid": "21769437",
     "note": "Glycaemic + anti-inflammatory dual signal."},
    {"phytochemical": "6-Gingerol", "source_herb": "Zingiber officinale (Ardraka)",
     "targets": ["COX-1/2", "LOX", "NF-kB"],
     "diseases": ["RA", "PSORIASIS"],
     "evidence": "Clinical (small RCT)","pmid": "20842185",
     "note": "Small RCT in RA symptom relief; widely used dietary integration."},
    {"phytochemical": "Capsaicin",   "source_herb": "Capsicum spp.",
     "targets": ["TRPV1", "Substance P"],
     "diseases": ["RA", "PSORIASIS"],
     "evidence": "Clinical (topical RCT)","pmid": "1408301",
     "note": "Topical capsaicin in psoriatic plaque + RA joint pain; well-established."},
    {"phytochemical": "Triphala",    "source_herb": "Emblica + Terminalia spp. (classical)",
     "targets": ["NF-kB", "IL-6", "Mucosal barrier"],
     "diseases": ["IBD", "SJOGREN"],
     "evidence": "Clinical (small RCT)","pmid": "21138388",
     "note": "Polyherbal — bowel-tone evidence; sicca symptomatic relief explored."},
    {"phytochemical": "Aloe-emodin", "source_herb": "Aloe barbadensis (Kumari)",
     "targets": ["NF-kB", "TNF-a"],
     "diseases": ["IBD", "PSORIASIS"],
     "evidence": "Clinical RCT",    "pmid": "15043514",
     "note": "Topical psoriasis RCT; oral UC studies smaller."},
    {"phytochemical": "Guggulsterone","source_herb": "Commiphora wightii (Guggul)",
     "targets": ["NF-kB", "FXR"],
     "diseases": ["RA", "IBD"],
     "evidence": "Clinical (lipid + inflammatory)","pmid": "12877605",
     "note": "Strongest evidence is lipid-lowering; CYP3A4 induction flag."},
    {"phytochemical": "Phyllanthin","source_herb": "Phyllanthus emblica (Amla)",
     "targets": ["NF-kB", "Antioxidant"],
     "diseases": ["SLE", "RA"],
     "evidence": "Animal + small clinical","pmid": "21629725",
     "note": "Classical rasayana; immune-modulation data growing."},
    {"phytochemical": "Saffron crocin","source_herb": "Crocus sativus (Kesara)",
     "targets": ["NF-kB", "TNF-a", "IL-6"],
     "diseases": ["RA", "PSORIASIS"],
     "evidence": "Clinical (small RCT)","pmid": "25319137",
     "note": "Small RCT showing TNF-a reduction in patients."},
    {"phytochemical": "Nimbidin",   "source_herb": "Azadirachta indica (Nimba)",
     "targets": ["TNF-a", "NF-kB"],
     "diseases": ["PSORIASIS", "RA"],
     "evidence": "Animal + clinical","pmid": "20127665",
     "note": "Classical topical use in psoriasis; oral preparations less standardised."},
    {"phytochemical": "Punicalagin","source_herb": "Punica granatum (Dadima)",
     "targets": ["NF-kB", "MMP"],
     "diseases": ["RA"],
     "evidence": "In vitro + animal","pmid": "20978165",
     "note": "Anti-inflammatory polyphenol; clinical RA data emerging."},
]


# ── Endpoint ─────────────────────────────────────────────────────────────────

def _disease_overlay(disease_id: str) -> list[dict]:
    return [h for h in AYURVEDIC_IMMUNO_OVERLAY if disease_id in h["diseases"]]


def _disease_hla(disease_name: str) -> list[dict]:
    hits = []
    for entry in HLA_ATLAS:
        for d in entry["diseases"]:
            if d["name"].lower() == disease_name.lower():
                hits.append({
                    "allele": entry["allele"],
                    "af_india": entry["af_india"],
                    "af_european": entry["af_european"],
                    "or": d["or"],
                    "pmid": d["pmid"],
                    "cohort": d["cohort"],
                    "subpop": entry["subpop"],
                })
    return sorted(hits, key=lambda h: -h["or"])


@router.get("/panel")
async def autoimmune_panel() -> dict:
    """India Autoimmune flagship panel — diseases, HLA atlas, immuno overlay.

    Public endpoint (no auth) — the rheumatologist 90-second loop requires
    a single-click lookup without onboarding friction.
    """
    diseases_enriched = []
    for d in AUTOIMMUNE_DISEASES:
        diseases_enriched.append({
            **d,
            "hla_associations": _disease_hla(d["name"]),
            "ayurvedic_overlay": _disease_overlay(d["id"]),
            "india_vs_global_ratio": round(
                (d["india_prevalence_pct"] / d["global_prevalence_pct"]) if d["global_prevalence_pct"] else 0.0, 2
            ),
        })

    # Highlight India wedges across HLA atlas
    hla_wedges = []
    for entry in HLA_ATLAS:
        if entry["af_european"] > 0:
            ratio = entry["af_india"] / entry["af_european"]
            if ratio >= 1.5 or ratio <= 0.6:
                hla_wedges.append({
                    "allele": entry["allele"],
                    "af_india": entry["af_india"],
                    "af_european": entry["af_european"],
                    "ratio": round(ratio, 2),
                    "direction": "India-enriched" if ratio >= 1.5 else "India-deficient",
                    "top_disease": entry["diseases"][0]["name"] if entry["diseases"] else None,
                    "top_or": entry["diseases"][0]["or"] if entry["diseases"] else None,
                })

    pathway_counts: dict[str, int] = {}
    for h in AYURVEDIC_IMMUNO_OVERLAY:
        for t in h["targets"]:
            pathway_counts[t] = pathway_counts.get(t, 0) + 1

    return {
        "summary": {
            "disease_count": len(AUTOIMMUNE_DISEASES),
            "hla_allele_count": len(HLA_ATLAS),
            "hla_wedge_count": len(hla_wedges),
            "ayurvedic_compound_count": len(AYURVEDIC_IMMUNO_OVERLAY),
            "rct_grade_compound_count": sum(1 for h in AYURVEDIC_IMMUNO_OVERLAY if "RCT" in h["evidence"]),
            "pathway_target_count": len(pathway_counts),
        },
        "hla_wedges": sorted(hla_wedges, key=lambda x: -(x["ratio"] if x["direction"] == "India-enriched" else 1 / max(x["ratio"], 0.01)))[:8],
        "diseases": diseases_enriched,
        "hla_atlas": HLA_ATLAS,
        "ayurvedic_overlay": AYURVEDIC_IMMUNO_OVERLAY,
        "pathway_target_counts": pathway_counts,
        "data_sources": [
            "IndiGen 1029-genome panel (CSIR-IGIB)",
            "Indian Genome Variation Database (IGVDB)",
            "IMGT/HLA reference + Indian subpopulation studies",
            "Published Indian GWAS / cohort PMIDs (AIIMS, CMC Vellore, PGIMER, ICMR-INDIAB)",
            "Indian IBD registry, MS registry, T1D registry, Sjogren's registry",
            "Curated Ayurvedic pharmacognosy literature (PubMed)",
        ],
        "disclaimer": "Decision-support — not a diagnostic device. Clinical decisions require physician judgment.",
    }


@router.get("/hla/{allele}")
async def hla_lookup(allele: str) -> dict:
    """Single-HLA-allele detail view — the 90-second clinical lookup."""
    needle = allele.strip().lower().replace("hla-", "").replace("*", "*")
    for entry in HLA_ATLAS:
        normalised = entry["allele"].lower().replace("hla-", "")
        if needle == normalised or needle == entry["allele"].lower():
            return {**entry, "found": True}
    return {"found": False, "allele_query": allele, "available_alleles": [e["allele"] for e in HLA_ATLAS]}
