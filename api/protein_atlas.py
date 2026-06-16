"""
PetriDish · India Autoimmune Protein Atlas — Discovery Engine.

Implements autoimmune_protein_deep_research.md v1.0 as a curated knowledge
surface with a clean API contract. NOT an inference engine — real
MHCflurry / NetMHCpan / ESM-C / AlphaFold3 execution is multi-week
Phase 1 work per §10.

What this module provides today:
- The 5-layer protein-recognition stack with India context (§3)
- Curated autoantigens for RA / SLE / AS / T1D with PTM annotations
  (citrullination, etc.) — Layer 3 of the stack
- Curated molecular-mimicry maps for India pathogens (dengue,
  chikungunya, streptococcus, M. tuberculosis) - Layer 5
- The shared-epitope vs PAD4 hypothesis encoded as a structured
  open question for Indian HLA haplotypes (§8 question 1)
- 5 open research wedges tied to grant fit (§8)

Honesty discipline: every prediction is a HYPOTHESIS. Computation collapses
discovery from years to weeks; it does not replace wet-lab validation.
Carried as `guardrail.status = "hypothesis_only"` on every response.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(prefix="/protein_atlas", tags=["protein-atlas"])


# ── Layer 1-5 stack (§3) ─────────────────────────────────────────────────────

PROTEIN_RECOGNITION_STACK = [
    {
        "layer": 1,
        "name": "HLA & protein structure",
        "models": [
            {"name": "AlphaFold3", "vendor": "Google DeepMind", "license": "Non-commercial — research lane only",
             "role": "Best HLA-peptide-TCR structural prediction; benchmarks-best for TCR-pMHC"},
            {"name": "ESM-2",      "vendor": "Meta",            "license": "MIT — commercial OK",
             "role": "Protein embeddings + variant function from sequence"},
            {"name": "ESM-3 / ESM-C","vendor": "EvolutionaryScale","license": "Verify (tiered)",
             "role": "Newer protein models; structure/function"},
            {"name": "Evo 2",      "vendor": "Arc Institute + NVIDIA", "license": "Open · commercial OK",
             "role": "DNA→ also resolves protein-level features"},
        ],
        "india_angle": "Indian HLA proteins differ at MHC pockets that determine the binding register and anchor preferences.",
    },
    {
        "layer": 2,
        "name": "Peptide-MHC presentation (the workhorse)",
        "models": [
            {"name": "NetMHCpan-4.1 / NetMHCIIpan-4.0", "vendor": "DTU", "license": "Academic — verify commercial",
             "role": "Field-standard pan-allele I/II prediction; class II auROC ~0.91"},
            {"name": "MHCflurry 2.0", "vendor": "Open-source", "license": "Open · commercial OK",
             "role": "Class I; 91% alleles >=0.90 AUC; incorporates antigen processing"},
            {"name": "BERTMHC",       "vendor": "Academic",   "license": "Verify",
             "role": "Class II transformer; generalises to unseen alleles"},
            {"name": "ESMCBA (2025)", "vendor": "Academic",   "license": "Verify",
             "role": "ESM-C-based Class I; median Spearman 0.62 vs NetMHCpan 0.56"},
        ],
        "india_angle": "Pan-allele models work on Indian HLA alleles even where Indian-specific binding data is sparse. Feeding India HLA frequencies (IndiGen/DATRI) yields the India-specific presented self-peptidome — the foundation of everything downstream.",
    },
    {
        "layer": 3,
        "name": "Autoantigens & post-translational modification",
        "models": [
            {"name": "MsgaBpred (2025)", "vendor": "Academic", "license": "Research (uses AF3)",
             "role": "B-cell epitope prediction integrating AlphaFold3 + ESM-C + multi-scale GCN"},
            {"name": "AlphaEpi (2024)",  "vendor": "Academic", "license": "Research",
             "role": "B-cell epitope with AlphaFold3"},
            {"name": "BepiPred / DiscoTope", "vendor": "Academic", "license": "Open",
             "role": "Linear / conformational B-cell epitopes"},
            {"name": "Custom PTM layer", "vendor": "Buildable", "license": "Proprietary",
             "role": "Model citrullination (PAD2/4 motifs), deamidation; re-run Layer 2 binding on modified peptides"},
        ],
        "india_angle": "PTM layer is the subtle high-value part. Citrullination changes peptide binding and immunogenicity — autoimmune engine must model the MODIFIED peptide, not just genome sequence.",
    },
    {
        "layer": 4,
        "name": "TCR recognition (the frontier — honest hard limit)",
        "models": [
            {"name": "AlphaFold3 / tFold-TCR / TCRmodel2", "vendor": "Various", "license": "AF3 non-commercial",
             "role": "Structural modeling of TCR-pMHC; AF3 benchmark-best"},
            {"name": "NetTCR-struc / pMTnet / EPIC-TRACE", "vendor": "Academic", "license": "Verify",
             "role": "Sequence-based binding prediction (CDR3 + V/J + epitope + MHC)"},
        ],
        "india_angle": "Use for hypothesis generation only — do not build clinical claim on TCR-specificity prediction.",
    },
    {
        "layer": 5,
        "name": "Molecular mimicry (India's pathogen burden angle)",
        "models": [
            {"name": "IEDB + NetMHC binding screen", "vendor": "Established", "license": "Verify",
             "role": "Pathogen proteome scan for human-similar HLA-binding peptides"},
            {"name": "AlphaFold3 HLA-epitope docking", "vendor": "DeepMind", "license": "Research lane",
             "role": "Structural cross-reactivity confirmation"},
        ],
        "india_angle": "Largely unexplored at population scale with Indian HLA. Direct mapping to India's infection burden (dengue, chikungunya, strep, TB) → autoimmune triggering in genetically susceptible.",
    },
]


# ── Curated autoantigens (§3 Layer 3) ────────────────────────────────────────
# Citrullinated RA targets + classical SLE/AS targets, with PTM annotations,
# HLA preference notes, and PMID provenance. Each entry is a HYPOTHESIS
# space — wet-lab validation required.

AUTOANTIGENS = [
    # Rheumatoid arthritis — citrullinated
    {"id": "VIM_CIT", "self_protein": "Vimentin", "modification": "Citrullination (PAD-mediated)",
     "diseases": ["RA"], "antibody": "anti-citrullinated vimentin / anti-MCV",
     "shared_epitope_binding": "Strong — classical citrullinated autoantigen of RA",
     "india_status": "Anti-CCP2 panels detect this but anti-MCV may have higher sensitivity in Indian cohorts — under-tested.",
     "pmid": "16937318"},
    {"id": "FIB_CIT", "self_protein": "Fibrinogen β-chain", "modification": "Citrullination",
     "diseases": ["RA"], "antibody": "anti-citrullinated fibrinogen",
     "shared_epitope_binding": "CONTESTED — Roudier et al. binding assays show weak SE binding",
     "india_status": "Open question whether SE actually binds this in Indian HLA haplotypes — Roudier controversy uncomputed for India (§8 Q1).",
     "pmid": "18525110"},
    {"id": "ENO_CIT", "self_protein": "α-Enolase", "modification": "Citrullination",
     "diseases": ["RA"], "antibody": "anti-CEP-1",
     "shared_epitope_binding": "Strong in Western cohorts",
     "india_status": "Indian cohort enrichment unstudied at the peptide level.",
     "pmid": "18815761"},
    {"id": "COL2_CIT", "self_protein": "Type II Collagen", "modification": "Citrullination",
     "diseases": ["RA"], "antibody": "anti-citrullinated collagen II",
     "shared_epitope_binding": "Moderate",
     "india_status": "Joint-localised autoantigen; under-characterised in Indian RA.",
     "pmid": "16645966"},
    {"id": "TNC_CIT", "self_protein": "Tenascin-C", "modification": "Citrullination",
     "diseases": ["RA"], "antibody": "anti-citrullinated tenascin-C",
     "shared_epitope_binding": "Strong",
     "india_status": "Indian frequency unstudied.",
     "pmid": "26429301"},
    {"id": "PAD4_CIT", "self_protein": "PAD4 (the citrullinating enzyme itself)", "modification": "Citrullinated PAD4 peptides (P22/P60)",
     "diseases": ["RA"], "antibody": "anti-PAD4",
     "shared_epitope_binding": "Roudier hapten-carrier model: SE binds PAD4 peptides directly",
     "india_status": "Hapten-carrier model never computed for Indian HLA haplotypes. Fundable open question (§8 Q1).",
     "pmid": "39820210"},  # representative 2025 citation

    # SLE
    {"id": "SMRNP", "self_protein": "Sm/RNP (snRNP complex)", "modification": "No PTM required",
     "diseases": ["SLE"], "antibody": "anti-Sm, anti-RNP",
     "shared_epitope_binding": "n/a (Class I & II interplay)",
     "india_status": "Anti-Sm positivity rate in Indian SLE cohorts (~30-40%) elevated vs European (~15-20%).",
     "pmid": "21953336"},
    {"id": "DSDNA", "self_protein": "Double-stranded DNA", "modification": "n/a",
     "diseases": ["SLE"], "antibody": "anti-dsDNA",
     "shared_epitope_binding": "n/a",
     "india_status": "Indian lupus nephritis Class IV more frequent; anti-dsDNA titre correlates with renal activity.",
     "pmid": "21953336"},
    {"id": "RO_LA", "self_protein": "Ro52/SSA + La/SSB", "modification": "n/a",
     "diseases": ["SLE", "SJOGREN"], "antibody": "anti-Ro, anti-La",
     "shared_epitope_binding": "n/a",
     "india_status": "Indian Sjogren's cohorts: Ro/La positivity similar to global; sicca attributed to climate delays dx.",
     "pmid": "23625586"},
    {"id": "HISTONE", "self_protein": "Histones (drug-induced lupus)", "modification": "n/a",
     "diseases": ["SLE"], "antibody": "anti-histone",
     "shared_epitope_binding": "n/a",
     "india_status": "Relevant in TB-mimicking lupus presentations (procainamide / isoniazid history).",
     "pmid": "21953336"},

    # AS / spondyloarthropathies
    {"id": "AGGRECAN", "self_protein": "Aggrecan G1 domain", "modification": "n/a",
     "diseases": ["AS"], "antibody": "T-cell response (HLA-B27-restricted)",
     "shared_epitope_binding": "n/a (Class I — HLA-B27)",
     "india_status": "Critical for HLA-B27-NEGATIVE Indian AS — non-B27 alleles presenting aggrecan-derived peptides is an open question (§8 Q4).",
     "pmid": "20413530"},
    {"id": "LMP", "self_protein": "Bacterial LMP-related self-mimic", "modification": "Cross-reactive",
     "diseases": ["AS"], "antibody": "n/a (T-cell)",
     "shared_epitope_binding": "n/a",
     "india_status": "Klebsiella-AS mimicry hypothesis; India microbiome studies sparse.",
     "pmid": "20413530"},

    # T1D
    {"id": "GAD65", "self_protein": "GAD65 (glutamic acid decarboxylase)", "modification": "n/a",
     "diseases": ["T1D"], "antibody": "anti-GAD",
     "shared_epitope_binding": "Class II DRB1*03/04 enriched",
     "india_status": "Anti-GAD positivity in Indian T1D ~60% — lower than European ~75%; atypical antibody-negative T1D more common.",
     "pmid": "21321489"},
    {"id": "IA2", "self_protein": "Insulinoma-Associated antigen 2 (IA-2)", "modification": "n/a",
     "diseases": ["T1D"], "antibody": "anti-IA2",
     "shared_epitope_binding": "n/a",
     "india_status": "Indian frequencies less characterised.",
     "pmid": "21321489"},
    {"id": "ZNT8", "self_protein": "Zinc Transporter 8", "modification": "Codon 325 polymorphism",
     "diseases": ["T1D"], "antibody": "anti-ZnT8",
     "shared_epitope_binding": "n/a",
     "india_status": "ZnT8 Arg/Trp/Gln-325 carrier rates in Indians never systematically characterised.",
     "pmid": "21321489"},
]


# ── Molecular mimicry maps (§5 / §8 Q3) ─────────────────────────────────────
# Pathogen → human self-protein candidates with India-burden context.
# Curated from published mimicry literature + plausibility from sequence overlap.
# Each is a HYPOTHESIS for HLA-restricted presentation + cross-reactivity.

MIMICRY_MAPS = [
    {
        "pathogen": "Dengue virus (DENV-1/2/3/4)",
        "india_burden": "Hyperendemic across most Indian states; major peak Aug-Nov",
        "self_protein_candidates": [
            {"self": "Platelet factor 4 (PF4)", "rationale": "DENV NS1 → PF4 mimicry — thrombocytopenia post-dengue + transient autoantibody"},
            {"self": "Coagulation factors", "rationale": "Sequence overlap NS1 → human coag cascade"},
            {"self": "Vimentin", "rationale": "Case reports of post-dengue RA-like polyarthritis"},
        ],
        "associated_autoimmune": ["RA-like polyarthritis", "SLE flares", "transient antiphospholipid"],
        "hla_restricted_in_india": "Untested at population scale — open research wedge (§8 Q3)",
        "pmid": "32152506",
    },
    {
        "pathogen": "Chikungunya virus (CHIKV)",
        "india_burden": "Hyperendemic; persistent post-CHIKV arthralgia in 40-60% of Indian cases",
        "self_protein_candidates": [
            {"self": "Type II collagen", "rationale": "CHIKV E1/E2 → joint cartilage mimicry"},
            {"self": "Synovial protein targets", "rationale": "Post-CHIKV chronic arthritis indistinguishable from early RA"},
        ],
        "associated_autoimmune": ["Chronic CHIKV arthritis", "RA-onset", "AS-pattern in HLA-B27 carriers"],
        "hla_restricted_in_india": "Indian HLA × CHIKV mimicry computationally unexplored",
        "pmid": "27031701",
    },
    {
        "pathogen": "Streptococcus pyogenes (group A)",
        "india_burden": "Rheumatic heart disease still common in rural India; pharyngitis under-recognised",
        "self_protein_candidates": [
            {"self": "Cardiac myosin", "rationale": "M-protein → cardiac myosin — classical rheumatic carditis mimicry"},
            {"self": "Brain neurons (basal ganglia)", "rationale": "Sydenham chorea / PANDAS"},
            {"self": "Joint synovium", "rationale": "Post-streptococcal reactive arthritis"},
        ],
        "associated_autoimmune": ["Rheumatic fever", "RHD", "Sydenham chorea", "PSRA"],
        "hla_restricted_in_india": "Well-characterised globally; Indian-HLA-specific peptide mapping under-done",
        "pmid": "23827489",
    },
    {
        "pathogen": "Mycobacterium tuberculosis",
        "india_burden": "World's highest TB burden — 2.8M new cases/year; ~40% population latent",
        "self_protein_candidates": [
            {"self": "Heat shock proteins (HSP60/65)", "rationale": "MTB HSP65 → human HSP60 — classical mimicry; uveitis link"},
            {"self": "Cardiolipin / phospholipids", "rationale": "Anti-phospholipid in active TB"},
            {"self": "Cyclic citrullinated peptides", "rationale": "Anti-CCP transiently positive in active TB — clinical mimicry of RA (gates TB Diff module)"},
        ],
        "associated_autoimmune": ["Poncet's reactive arthritis", "TB uveitis", "Transient ACPA positivity"],
        "hla_restricted_in_india": "MTB → human mimicry under Indian HLA never systematically computed",
        "pmid": "20413530",
    },
    {
        "pathogen": "Epstein-Barr virus (EBV)",
        "india_burden": "Seroprevalence ~95% by adulthood in India",
        "self_protein_candidates": [
            {"self": "Ro/La (SSA/SSB)", "rationale": "EBNA-1 → Ro/SSA cross-reactivity — SLE risk"},
            {"self": "MBP (myelin)", "rationale": "MS risk in EBV-seropositive — protein mimicry"},
        ],
        "associated_autoimmune": ["SLE onset", "MS", "Multi-organ autoimmunity"],
        "hla_restricted_in_india": "Indian HLA × EBV peptide overlap unexplored",
        "pmid": "35025605",
    },
]


# ── Open research questions (§8) ─────────────────────────────────────────────

OPEN_QUESTIONS = [
    {
        "id": "SE_vs_PAD4_INDIA",
        "title": "Does the shared epitope bind citrullinated self-peptides or PAD4 peptides — across Indian HLA haplotypes?",
        "spec_section": "§8 Q1",
        "background": "Classical model: SE binds citrullinated self (vimentin, fibrinogen). Roudier et al. binding assays show SE-DR does NOT bind citrullinated fibrinogen well; instead, RA genotype risk matches probability of binding PAD4 peptides (hapten-carrier model). Whichever holds, NEVER computed across Indian HLA haplotypes.",
        "approach": "Pan-allele Class II prediction (NetMHCIIpan / MHCflurry / ESMCBA) over the modified human proteome + PAD4 itself, weighted by IndiGen HLA frequencies. Compare binding scores: SE-DR4 vs SE-DR1 vs Indian-enriched DR04:05 / DR10:01.",
        "publication_target": "Annals of Rheumatic Diseases / Arthritis & Rheumatology",
        "grant_fit": "DBT Senior Research Fellowship + BIRAC BIG",
    },
    {
        "id": "INDIA_CCP_PANEL",
        "title": "What is the India-specific citrullinated autoantigen repertoire?",
        "spec_section": "§8 Q2",
        "background": "Anti-CCP2 panel is Western-derived. Indian HLA presents a different peptidome → the most clinically discriminating citrullinated peptides may differ. Could mean Indian RA is being under-detected.",
        "approach": "Computational presented-peptidome (Layer 2) for top-5 Indian HLA-DR alleles × full human proteome × PTM layer. Rank citrullinated peptides by presentation × autoantigenicity × IndiGen carrier rate.",
        "publication_target": "Frontiers in Immunology / Indian J Rheumatology",
        "grant_fit": "ICMR autoimmunity programme",
    },
    {
        "id": "POST_DENGUE_AUTOIMMUNITY",
        "title": "Post-dengue / post-chikungunya autoimmunity — which viral peptides mimic self under Indian HLA?",
        "spec_section": "§8 Q3",
        "background": "Dengue hyperendemic in India. Case series suggest dengue/chikungunya trigger SLE/RA in genetically susceptible individuals. Molecular mimicry never systematically characterised under Indian HLA.",
        "approach": "Layer 5 mimicry screen: DENV/CHIKV proteomes × human self-proteome (8-12mer windows) × Indian HLA Class II/I binding × cross-reactivity. Validate via retrospective dengue patient autoantibody panel.",
        "publication_target": "Lancet South-East Asia / J Infectious Diseases",
        "grant_fit": "ICMR + BIRAC BIG",
    },
    {
        "id": "B27_NEGATIVE_AS",
        "title": "HLA-B27-negative AS in India — which non-B27 alleles present the arthritogenic peptide?",
        "spec_section": "§8 Q4",
        "background": "HLA-B27-negative AS is ~2.5x more common in India (~20%) than Europe (~8%). Suggests an alternative MHC presentation basis exists in Indian populations.",
        "approach": "Pan-allele Class I prediction over candidate arthritogenic peptides (aggrecan G1 + bacterial LMP-mimics) across non-B27 Indian HLA-B alleles. Rank presentation strength; cross-check Indian AS cohort HLA panels.",
        "publication_target": "Rheumatology (Oxford) / Annals of Rheumatic Diseases",
        "grant_fit": "BIRAC BIG + DBT",
    },
    {
        "id": "INDIAN_IMMUNOPEPTIDOME",
        "title": "Generate the proprietary Indian immunopeptidome — mass-spec eluted ligands from common Indian HLA",
        "spec_section": "§8 Q5 + §10 Phase 4",
        "background": "Mass-spec immunopeptidomics from Indian-HLA-typed cells is THE durable moat — cannot be replicated without Indian samples. Improves every prediction layer.",
        "approach": "Partner with an Indian wet-lab (IISc immunology / NCBS / IISER) for HLA immunoprecipitation + mass-spec from 100-300 Indian donors covering top-5 frequency HLA-DR + HLA-B alleles. Public dataset published as a community resource.",
        "publication_target": "Cell / Nature Immunology / Nature Methods",
        "grant_fit": "DST-SERB + ICMR + private foundation",
    },
]


# ── Helpers ──────────────────────────────────────────────────────────────────


def _autoantigens_for_disease(disease: str) -> list[dict]:
    return [a for a in AUTOANTIGENS if disease in a["diseases"]]


def _mimicry_for_diseases(diseases: list[str]) -> list[dict]:
    out = []
    for m in MIMICRY_MAPS:
        if any(d in str(m.get("associated_autoimmune", "")) or d in str(m.get("self_protein_candidates", "")) for d in diseases):
            out.append(m)
    return out or MIMICRY_MAPS  # default to all if no match


def _questions_for_disease(disease: str) -> list[dict]:
    relevant = {
        "RA":        ["SE_vs_PAD4_INDIA", "INDIA_CCP_PANEL", "POST_DENGUE_AUTOIMMUNITY"],
        "SLE":       ["POST_DENGUE_AUTOIMMUNITY", "INDIAN_IMMUNOPEPTIDOME"],
        "AS":        ["B27_NEGATIVE_AS", "INDIAN_IMMUNOPEPTIDOME"],
        "T1D":       ["INDIAN_IMMUNOPEPTIDOME"],
        "IBD":       ["POST_DENGUE_AUTOIMMUNITY"],
        "PSORIASIS": ["INDIAN_IMMUNOPEPTIDOME"],
        "SJOGREN":   ["INDIAN_IMMUNOPEPTIDOME"],
    }
    ids = relevant.get(disease.upper(), [q["id"] for q in OPEN_QUESTIONS])
    return [q for q in OPEN_QUESTIONS if q["id"] in ids]


# ── Request / response ──────────────────────────────────────────────────────


class ProteinProfileRequest(BaseModel):
    disease: str = Field(description="One of: RA, SLE, AS, T1D, IBD, PSORIASIS, SJOGREN")
    hla_alleles: list[str] = Field(default_factory=list, description="Patient HLA alleles, e.g. ['HLA-DRB1*04:01','HLA-B*27']")
    recent_infection: Optional[str] = Field(default=None, description="Optional — dengue, chikungunya, streptococcus, TB, EBV")
    population_context: Optional[str] = Field(default="Indian", description="Population frame for risk weighting")


@router.post("/profile")
async def protein_profile(req: ProteinProfileRequest) -> dict:
    """Build a protein-recognition profile for the given disease + HLA + context.

    Returns curated autoantigen candidates with PTM annotations, molecular
    mimicry candidates relevant to recent infection (and India's pathogen
    burden), and the open research questions this patient's phenotype maps to.

    Public endpoint — no auth. This is a research-grade hypothesis surface,
    not a clinical diagnostic. Every output is a HYPOTHESIS requiring
    wet-lab validation per autoimmune_protein_deep_research.md §7.
    """
    disease = req.disease.strip().upper()
    autoantigens = _autoantigens_for_disease(disease)
    questions = _questions_for_disease(disease)

    # Mimicry — prioritise by recent infection if supplied
    mimicry = MIMICRY_MAPS.copy()
    if req.recent_infection:
        ri = req.recent_infection.lower()
        priority = [m for m in MIMICRY_MAPS if ri in m["pathogen"].lower()]
        rest = [m for m in MIMICRY_MAPS if ri not in m["pathogen"].lower()]
        mimicry = priority + rest

    # PTM emphasis flag — citrullinated targets dominant for RA
    citrullinated_count = sum(1 for a in autoantigens if "Citrullination" in a.get("modification", ""))

    return {
        "disease": disease,
        "hla_input": req.hla_alleles,
        "recent_infection": req.recent_infection,
        "population": req.population_context,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "summary": {
            "autoantigen_count": len(autoantigens),
            "citrullinated_targets": citrullinated_count,
            "mimicry_pathogens": len(mimicry),
            "open_questions": len(questions),
            "research_lane_models_used": 0,  # AlphaFold3 etc. firewalled
        },
        "presentation_layer_note": (
            "This response surfaces the curated knowledge layer. Real-time peptide-MHC presentation "
            "scoring (MHCflurry / NetMHCpan) for the supplied HLA alleles is a Phase 1 build per "
            "autoimmune_protein_deep_research.md §10 — not active in this endpoint. The autoantigen "
            "and mimicry candidates returned are HYPOTHESES, not validated diagnostics."
        ),
        "autoantigens": autoantigens,
        "mimicry_candidates": mimicry,
        "matched_open_questions": questions,
        "shared_epitope_hypothesis": {
            "classical_model": "SE binds citrullinated self-peptides → ACPA → tissue damage",
            "roudier_model":   "SE binds PAD4 peptides (hapten-carrier); citrullinated fibrinogen binding weak",
            "status_for_india": "Neither model has been computed across Indian HLA haplotypes — open research wedge (§8 Q1).",
        },
        "data_sources": [
            "autoimmune_protein_deep_research.md v1.0 (sections 3, 5, 8)",
            "Published autoantigen literature (PMID-cited per entry)",
            "India HLA frequency context (IndiGen + DATRI + literature)",
            "India pathogen burden context (ICMR national surveillance)",
        ],
        "guardrail": {
            "status": "hypothesis_only",
            "notice": (
                "Computation collapses the discovery and stratification timeline from years to weeks "
                "and generates ranked, testable hypotheses; it does not replace wet-lab validation. "
                "Every autoantigen / mimicry candidate must be confirmed by binding assay, tetramer "
                "staining, or patient-serum ELISA before clinical use."
            ),
            "validation_roadmap_url": "/for-labs",
            "research_lane_firewall": "AlphaFold3 / MsgaBpred / AlphaEpi are non-commercial — used only in research lane for paper-grade structural confirmation, never inside customer-facing endpoint.",
        },
    }


@router.get("/stack")
async def protein_stack() -> dict:
    """The 5-layer protein-recognition model stack reference."""
    return {"layers": PROTEIN_RECOGNITION_STACK, "source": "autoimmune_protein_deep_research.md §3"}


@router.get("/autoantigens")
async def list_autoantigens(disease: Optional[str] = None) -> dict:
    """All curated autoantigens, optionally filtered by disease."""
    items = AUTOANTIGENS
    if disease:
        items = _autoantigens_for_disease(disease.upper())
    return {"count": len(items), "autoantigens": items}


@router.get("/mimicry")
async def list_mimicry() -> dict:
    """All curated molecular mimicry maps for India pathogen burden."""
    return {"count": len(MIMICRY_MAPS), "mimicry_maps": MIMICRY_MAPS}


@router.get("/open_questions")
async def list_open_questions() -> dict:
    """5 open research wedges that confer an edge if computed for Indian HLA."""
    return {
        "count": len(OPEN_QUESTIONS),
        "questions": OPEN_QUESTIONS,
        "source": "autoimmune_protein_deep_research.md §8",
    }
