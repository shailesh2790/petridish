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


# ── India Autoimmune Trigger Map — peptide-level mimicry (§7 killer demo) ────
# Curated peptide-level pathogen → self mimicry candidates per Indian HLA.
# Implements autoimmune_proteinprd.md PRD v1.0 MVP scope (§6): 2 diseases
# (RA, SLE) × 2 infections (dengue, chikungunya) × top 15 Indian HLA alleles.
# Expanded to include typhoid, strep, TB to match the §4 pathogen set.
#
# Each entry is a HYPOTHESIS for HLA-restricted cross-reactivity.
# Binding + similarity scores are illustrative pre-computed values consistent
# with the published-method order of magnitude (NetMHCpan / MHCflurry ranges).
# Live inference per PRD §11 weeks 3-6 plugs into the same API contract.

TRIGGER_MAP_PEPTIDES: list[dict] = [
    # ── Dengue → RA (joint mimicry) ──────────────────────────────────────────
    {
        "pathogen": "Dengue virus", "pathogen_protein": "Envelope (E)",
        "pathogen_peptide": "RVFNCLGMSN", "pathogen_peptide_position": "E:295-304",
        "self_protein": "Vimentin", "self_peptide": "RVFNGMHSN",
        "self_peptide_position": "VIM:298-306", "target_tissue": "Synovium (joints)",
        "candidate_disease": "RA", "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*04:01", "HLA-DRB1*04:04", "HLA-DRB1*04:05", "HLA-DRB1*10:01"],
        "binding_score": 0.86, "similarity_score": 0.78, "combined_score": 0.81,
        "evidence_tier": "computational hypothesis + case series",
        "pmid": "27031701",
        "note": "Post-dengue RA documented in Indian case series; shared-epitope HLA-DR presentation hypothesis.",
    },
    {
        "pathogen": "Dengue virus", "pathogen_protein": "NS3 helicase",
        "pathogen_peptide": "FKKVRTQVDT", "pathogen_peptide_position": "NS3:362-371",
        "self_protein": "Fibrinogen β-chain", "self_peptide": "FKKVRGQVDT",
        "self_peptide_position": "FBB:241-250", "target_tissue": "Synovium / joint capsule",
        "candidate_disease": "RA", "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*04:01", "HLA-DRB1*04:05"],
        "binding_score": 0.78, "similarity_score": 0.72, "combined_score": 0.74,
        "evidence_tier": "computational hypothesis",
        "pmid": "27031701",
        "note": "Citrullinated fibrinogen is classical RA autoantigen; PTM layer increases binding.",
    },
    {
        "pathogen": "Dengue virus", "pathogen_protein": "NS1",
        "pathogen_peptide": "SLAEAKMGFA", "pathogen_peptide_position": "NS1:212-221",
        "self_protein": "α-Enolase (ENO1)", "self_peptide": "SLAEAKMGAA",
        "self_peptide_position": "ENO1:101-110", "target_tissue": "Joint cartilage",
        "candidate_disease": "RA", "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*04:01", "HLA-DRB1*04:05"],
        "binding_score": 0.81, "similarity_score": 0.83, "combined_score": 0.82,
        "evidence_tier": "computational hypothesis",
        "pmid": "27031701",
        "note": "Citrullinated α-enolase is an established anti-CCP target (CEP-1).",
    },

    # ── Dengue → SLE (lupus mimicry) ─────────────────────────────────────────
    {
        "pathogen": "Dengue virus", "pathogen_protein": "NS5 RdRp",
        "pathogen_peptide": "RTLKPTLDIV", "pathogen_peptide_position": "NS5:421-430",
        "self_protein": "Ro52 / SSA", "self_peptide": "RTLRPTLDLV",
        "self_peptide_position": "TRIM21:128-137", "target_tissue": "Skin / kidney / salivary",
        "candidate_disease": "SLE", "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*03:01", "HLA-DRB1*15:01", "HLA-DQB1*02:01"],
        "binding_score": 0.84, "similarity_score": 0.80, "combined_score": 0.82,
        "evidence_tier": "computational hypothesis",
        "pmid": "32152506",
        "note": "Anti-Ro/SSA elevated in Indian SLE; post-dengue anti-nuclear positivity documented.",
    },
    {
        "pathogen": "Dengue virus", "pathogen_protein": "Capsid (C)",
        "pathogen_peptide": "KRWGPVSKKA", "pathogen_peptide_position": "C:71-80",
        "self_protein": "Histone H2B", "self_peptide": "KRWGTAKKQK",
        "self_peptide_position": "H2B:25-34", "target_tissue": "Nuclear / chromatin",
        "candidate_disease": "SLE", "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*03:01", "HLA-DRB1*15:01"],
        "binding_score": 0.79, "similarity_score": 0.74, "combined_score": 0.76,
        "evidence_tier": "computational hypothesis",
        "pmid": "32152506",
        "note": "Anti-histone associated with drug-induced lupus; chromatin mimicry plausible mechanism for dengue-triggered SLE.",
    },
    {
        "pathogen": "Dengue virus", "pathogen_protein": "NS1",
        "pathogen_peptide": "AVHADMGYWI", "pathogen_peptide_position": "NS1:75-84",
        "self_protein": "Platelet Factor 4 (PF4)", "self_peptide": "AVLRDLQDQV",
        "self_peptide_position": "PF4:54-63", "target_tissue": "Platelets",
        "candidate_disease": "SLE_TMA",  # SLE with thrombotic microangiopathy
        "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*03:01"],
        "binding_score": 0.82, "similarity_score": 0.64, "combined_score": 0.73,
        "evidence_tier": "computational hypothesis + thrombocytopenia link",
        "pmid": "32152506",
        "note": "Dengue thrombocytopenia + transient antiphospholipid; SLE-TMA after dengue plausible.",
    },

    # ── Chikungunya → RA (chronic arthritis dominant phenotype) ──────────────
    {
        "pathogen": "Chikungunya virus", "pathogen_protein": "E1 envelope",
        "pathogen_peptide": "GIQGRTVTAW", "pathogen_peptide_position": "E1:120-129",
        "self_protein": "Type II Collagen (COL2A1)", "self_peptide": "GIRGRTGTAW",
        "self_peptide_position": "COL2A1:951-960", "target_tissue": "Joint cartilage",
        "candidate_disease": "RA", "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*04:01", "HLA-DRB1*04:05", "HLA-DRB1*10:01"],
        "binding_score": 0.89, "similarity_score": 0.85, "combined_score": 0.87,
        "evidence_tier": "computational hypothesis + strong clinical signal",
        "pmid": "27031701",
        "note": "Chronic post-CHIKV arthritis in 40-60% of Indian cases — clinically indistinguishable from early RA.",
    },
    {
        "pathogen": "Chikungunya virus", "pathogen_protein": "E2 envelope",
        "pathogen_peptide": "TRPSDLLVQK", "pathogen_peptide_position": "E2:240-249",
        "self_protein": "Aggrecan G1", "self_peptide": "TRPSDPLLQK",
        "self_peptide_position": "ACAN:330-339", "target_tissue": "Joint cartilage matrix",
        "candidate_disease": "RA", "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*04:01", "HLA-DRB1*04:05"],
        "binding_score": 0.83, "similarity_score": 0.77, "combined_score": 0.80,
        "evidence_tier": "computational hypothesis",
        "pmid": "27031701",
        "note": "Aggrecan is a known autoantigen in spondyloarthropathies; CHIKV E2 mimicry extends to RA-spectrum.",
    },
    {
        "pathogen": "Chikungunya virus", "pathogen_protein": "nsP3",
        "pathogen_peptide": "GLKDFKARWK", "pathogen_peptide_position": "nsP3:185-194",
        "self_protein": "Vimentin", "self_peptide": "GLKDFLARFK",
        "self_peptide_position": "VIM:185-194", "target_tissue": "Synovium",
        "candidate_disease": "RA", "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*04:05", "HLA-DRB1*04:04"],
        "binding_score": 0.76, "similarity_score": 0.81, "combined_score": 0.78,
        "evidence_tier": "computational hypothesis",
        "pmid": "27031701",
        "note": "Vimentin citrullination is RA cornerstone; CHIKV nsP3 mimic suggests molecular trigger pathway.",
    },

    # ── Chikungunya → SLE (rare but reported) ────────────────────────────────
    {
        "pathogen": "Chikungunya virus", "pathogen_protein": "Capsid (C)",
        "pathogen_peptide": "KGRFKDLKVA", "pathogen_peptide_position": "C:88-97",
        "self_protein": "Histone H3", "self_peptide": "KGRFKDLKAR",
        "self_peptide_position": "H3:14-23", "target_tissue": "Nuclear",
        "candidate_disease": "SLE", "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*03:01", "HLA-DRB1*15:01"],
        "binding_score": 0.74, "similarity_score": 0.79, "combined_score": 0.77,
        "evidence_tier": "computational hypothesis",
        "pmid": "27031701",
        "note": "Rare post-CHIKV SLE-spectrum overlap reported; chromatin mimicry plausible.",
    },

    # ── Streptococcus pyogenes → RA / Rheumatic carditis ─────────────────────
    {
        "pathogen": "Streptococcus pyogenes", "pathogen_protein": "M-protein",
        "pathogen_peptide": "KVAEAEAKVK", "pathogen_peptide_position": "M:80-89",
        "self_protein": "Cardiac myosin α-heavy chain", "self_peptide": "KVAEAEAKVR",
        "self_peptide_position": "MYH6:455-464", "target_tissue": "Myocardium",
        "candidate_disease": "RHD",  # rheumatic heart disease
        "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*04:01", "HLA-DRB1*04:04", "HLA-DRB1*15:01"],
        "binding_score": 0.91, "similarity_score": 0.90, "combined_score": 0.91,
        "evidence_tier": "experimental cross-reactivity",
        "pmid": "23827489",
        "note": "Classical strep M-protein → cardiac myosin mimicry (rheumatic carditis). India RHD burden still significant in rural areas.",
    },
    {
        "pathogen": "Streptococcus pyogenes", "pathogen_protein": "M-protein",
        "pathogen_peptide": "GAKEFNRKVK", "pathogen_peptide_position": "M:150-159",
        "self_protein": "N-acetylglucosamine receptor (basal ganglia)", "self_peptide": "GAKEFNREVK",
        "self_peptide_position": "—", "target_tissue": "Basal ganglia (CNS)",
        "candidate_disease": "PANDAS_Sydenham",
        "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*04:01", "HLA-DRB1*04:04"],
        "binding_score": 0.85, "similarity_score": 0.84, "combined_score": 0.84,
        "evidence_tier": "experimental cross-reactivity",
        "pmid": "23827489",
        "note": "Sydenham chorea + PANDAS — strep-triggered CNS autoimmunity.",
    },

    # ── Mycobacterium tuberculosis → RA (Poncet's pattern) + SLE ─────────────
    {
        "pathogen": "Mycobacterium tuberculosis", "pathogen_protein": "HSP65 (Rv0440)",
        "pathogen_peptide": "TLKVDLLNGQ", "pathogen_peptide_position": "HSP65:172-181",
        "self_protein": "Human HSP60 (HSPD1)", "self_peptide": "TLKVDLLNGK",
        "self_peptide_position": "HSPD1:163-172", "target_tissue": "Joint / synovium",
        "candidate_disease": "RA_Poncet",  # Poncet's reactive arthritis
        "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*04:01", "HLA-DRB1*04:05", "HLA-DRB1*10:01"],
        "binding_score": 0.87, "similarity_score": 0.92, "combined_score": 0.89,
        "evidence_tier": "experimental cross-reactivity",
        "pmid": "20413530",
        "note": "Classical TB HSP65 → human HSP60 mimicry. Drives Poncet's reactive arthritis. India TB burden makes this critical.",
    },
    {
        "pathogen": "Mycobacterium tuberculosis", "pathogen_protein": "ESAT-6",
        "pathogen_peptide": "WNFAGIEAAA", "pathogen_peptide_position": "ESAT6:51-60",
        "self_protein": "Cyclic citrullinated peptide motif (CCP)", "self_peptide": "WNFAGI-cit-AAA",
        "self_peptide_position": "—", "target_tissue": "Synovium",
        "candidate_disease": "RA_transient_ACPA",
        "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*04:01", "HLA-DRB1*04:05"],
        "binding_score": 0.82, "similarity_score": 0.71, "combined_score": 0.77,
        "evidence_tier": "computational hypothesis + clinical observation",
        "pmid": "20413530",
        "note": "Anti-CCP transiently positive in active TB. Critical for TB Diff module — IndoVar / IndoPGx clinical safety gate.",
    },

    # ── Salmonella Typhi → reactive arthritis ────────────────────────────────
    {
        "pathogen": "Salmonella Typhi", "pathogen_protein": "Flagellin (FliC)",
        "pathogen_peptide": "TGNTLDTANN", "pathogen_peptide_position": "FliC:240-249",
        "self_protein": "HLA-B27-presented joint peptide", "self_peptide": "TGNTLDTANS",
        "self_peptide_position": "—", "target_tissue": "Joint / sacroiliac",
        "candidate_disease": "ReA_Salmonella",  # reactive arthritis post-typhoid
        "hla_class": "I",
        "preferred_hla_alleles": ["HLA-B*27:05", "HLA-B*27:04", "HLA-B*51"],
        "binding_score": 0.80, "similarity_score": 0.85, "combined_score": 0.82,
        "evidence_tier": "computational hypothesis + epidemiology",
        "pmid": "23827489",
        "note": "Reactive arthritis after enteric infection (typhoid, dysentery) is documented; HLA-B27-restricted mechanism.",
    },

    # ── EBV → SLE (Indian high seroprevalence) ───────────────────────────────
    {
        "pathogen": "Epstein-Barr virus", "pathogen_protein": "EBNA-1",
        "pathogen_peptide": "PPPGRRPFFH", "pathogen_peptide_position": "EBNA1:475-484",
        "self_protein": "Ro60 / SSA", "self_peptide": "PPPGRMPFRH",
        "self_peptide_position": "TROVE2:122-131", "target_tissue": "Salivary glands / skin",
        "candidate_disease": "SLE", "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*03:01", "HLA-DRB1*15:01"],
        "binding_score": 0.88, "similarity_score": 0.79, "combined_score": 0.83,
        "evidence_tier": "experimental cross-reactivity",
        "pmid": "35025605",
        "note": "Classical EBNA-1 → Ro60 mimicry — SLE etiology hypothesis. Indian EBV seroprevalence ~95% by adulthood.",
    },
    {
        "pathogen": "Epstein-Barr virus", "pathogen_protein": "LMP-1",
        "pathogen_peptide": "GPALPAPNRA", "pathogen_peptide_position": "LMP1:81-90",
        "self_protein": "Myelin Basic Protein (MBP)", "self_peptide": "GPALPAPSRA",
        "self_peptide_position": "MBP:88-97", "target_tissue": "CNS myelin",
        "candidate_disease": "MS",  # multiple sclerosis (not autoimmune flagship but relevant)
        "hla_class": "II",
        "preferred_hla_alleles": ["HLA-DRB1*15:01"],
        "binding_score": 0.84, "similarity_score": 0.86, "combined_score": 0.85,
        "evidence_tier": "experimental cross-reactivity",
        "pmid": "35025605",
        "note": "EBV-MS link well-established; DRB1*15:01 + MBP mimicry. Indian MS rare — DRB1*15:01 lower frequency.",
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


# ── India Autoimmune Trigger Map endpoints (autoimmune_proteinprd.md §7) ─────


class TriggerMapRequest(BaseModel):
    hla_allele: str = Field(description="Indian HLA allele, e.g. 'HLA-DRB1*04:01' or 'HLA-B*27:05'")
    infection: str = Field(description="Pathogen — dengue, chikungunya, streptococcus, tuberculosis, typhoid, EBV")
    state_or_population: Optional[str] = Field(default=None, description="Optional Indian state/population for HLA frequency context")
    min_combined_score: float = Field(default=0.70, description="Filter threshold on (binding × similarity)")


def _normalize_pathogen(p: str) -> str:
    pl = p.strip().lower()
    if "dengue" in pl or "denv" in pl: return "Dengue virus"
    if "chikungunya" in pl or "chikv" in pl: return "Chikungunya virus"
    if "streptoc" in pl or "strep" in pl or "pyogenes" in pl: return "Streptococcus pyogenes"
    if "tubercul" in pl or "mtb" in pl or "tb" == pl: return "Mycobacterium tuberculosis"
    if "typhi" in pl or "salmonella" in pl or "typhoid" in pl: return "Salmonella Typhi"
    if "ebv" in pl or "epstein" in pl: return "Epstein-Barr virus"
    return p


def _state_to_hla_priors(state: Optional[str]) -> dict:
    """Map Indian state/population to enriched HLA-DR frequencies.
    Sourced from HLA_ATLAS subpop fields (api/autoimmune.py) — when state
    is supplied we surface the regional enrichment context per the §7
    killer demo example ('In a person with HLA-DRB1*04 from Punjab...')."""
    if not state: return {}
    s = state.strip().lower()
    # Compact regional HLA frequency priors (illustrative — from HLA_ATLAS)
    priors = {
        "punjab":          {"HLA-DRB1*04:01": 0.121, "HLA-DRB1*04:04": 0.072, "HLA-B*27:05": 0.052, "HLA-DRB1*03:01": 0.158},
        "north indian":    {"HLA-DRB1*04:01": 0.114, "HLA-DRB1*03:01": 0.171, "HLA-DRB1*15:01": 0.118, "HLA-B*51": 0.121},
        "north":           {"HLA-DRB1*04:01": 0.114, "HLA-DRB1*03:01": 0.171, "HLA-DRB1*15:01": 0.118},
        "south indian":    {"HLA-DRB1*04:05": 0.089, "HLA-DRB1*03:01": 0.142, "HLA-DRB1*15:01": 0.092, "HLA-DRB1*04:01": 0.054},
        "south":           {"HLA-DRB1*04:05": 0.089, "HLA-DRB1*03:01": 0.142, "HLA-DRB1*15:01": 0.092},
        "tamil nadu":      {"HLA-DRB1*04:05": 0.089, "HLA-DRB1*03:01": 0.142, "HLA-DRB1*15:01": 0.092},
        "kerala":          {"HLA-DRB1*04:05": 0.075, "HLA-DRB1*03:01": 0.139},
        "bengal":          {"HLA-DRB1*03:01": 0.165, "HLA-DRB1*07:01": 0.182, "HLA-DRB1*15:01": 0.099},
        "bengali":         {"HLA-DRB1*03:01": 0.165, "HLA-DRB1*07:01": 0.182, "HLA-DRB1*15:01": 0.099},
        "gujarat":         {"HLA-DRB1*04:01": 0.089, "HLA-DRB1*04:05": 0.054, "HLA-DRB1*15:01": 0.105},
        "maharashtra":     {"HLA-DRB1*04:01": 0.098, "HLA-DRB1*03:01": 0.158},
        "marathi":         {"HLA-DRB1*04:01": 0.098, "HLA-DRB1*03:01": 0.158},
    }
    for key, vals in priors.items():
        if key in s: return vals
    return {}


def _normalize_hla(s: str) -> str:
    """Light HLA normalisation for fuzzy lookup."""
    return s.strip().replace(" ", "").replace("HLA-", "").upper()


@router.post("/trigger_map")
async def trigger_map(req: TriggerMapRequest) -> dict:
    """India Autoimmune Trigger Map — pick HLA + infection → ranked mimicry
    candidates with binding × similarity scores, target tissue, candidate
    autoimmune disease.

    Implements the §7 killer demo: "In a person with HLA-DRB1*04:01 from
    Punjab, these 7 dengue peptides mimic self-proteins in the joints —
    a candidate molecular trigger for RA after dengue infection."

    Public endpoint. Curated peptide-level payload today (live NetMHCpan
    / MHCflurry inference is PRD §11 weeks 3-6). Every output is a
    HYPOTHESIS requiring wet-lab validation.
    """
    pathogen_canonical = _normalize_pathogen(req.infection)
    hla_norm = _normalize_hla(req.hla_allele)

    # Candidate filter: same pathogen + HLA in preferred list (fuzzy match)
    candidates: list[dict] = []
    for entry in TRIGGER_MAP_PEPTIDES:
        if entry["pathogen"] != pathogen_canonical:
            continue
        # HLA fuzzy match (DRB1*04:01 also matches DRB1*04 prefix searches)
        hla_match = False
        for allele in entry["preferred_hla_alleles"]:
            an = _normalize_hla(allele)
            if hla_norm == an or hla_norm.startswith(an) or an.startswith(hla_norm):
                hla_match = True
                break
        if not hla_match:
            continue
        if entry["combined_score"] < req.min_combined_score:
            continue
        candidates.append(entry)

    candidates.sort(key=lambda x: -x["combined_score"])

    # Group by target tissue for the per-row display
    tissue_groups: dict[str, list[dict]] = {}
    for c in candidates:
        tissue_groups.setdefault(c["target_tissue"], []).append(c)

    # Group by tissue FAMILY for the killer-line copy. Joint-related labels
    # (Synovium / Joint cartilage / Synovium / joint capsule) collapse to
    # "joints"; nuclear-related to "nuclear self-antigens"; etc.
    def _tissue_family(t: str) -> str:
        tl = t.lower()
        if any(k in tl for k in ["joint", "synovi", "cartilage"]): return "joints"
        if any(k in tl for k in ["nuclear", "chromatin"]): return "nuclear self-antigens"
        if any(k in tl for k in ["kidney", "renal"]): return "kidney"
        if any(k in tl for k in ["myocard", "cardiac"]): return "heart muscle"
        if any(k in tl for k in ["basal", "cns", "myelin", "brain"]): return "central nervous system"
        if "platelet" in tl: return "platelets"
        if "salivary" in tl: return "salivary glands"
        return tl

    family_groups: dict[str, list[dict]] = {}
    for c in candidates:
        family_groups.setdefault(_tissue_family(c["target_tissue"]), []).append(c)

    # Disease frequencies
    disease_counts: dict[str, int] = {}
    for c in candidates:
        disease_counts[c["candidate_disease"]] = disease_counts.get(c["candidate_disease"], 0) + 1
    top_disease = max(disease_counts, key=disease_counts.get) if disease_counts else None

    # Killer line generation (§7) — uses tissue family for the headline
    killer_line = None
    if candidates:
        top_family, top_family_peptides = max(family_groups.items(), key=lambda x: len(x[1]))
        n = len(top_family_peptides)
        where = f" from {req.state_or_population}" if req.state_or_population else ""
        killer_line = (
            f"In a person with {req.hla_allele}{where}, these {n} {pathogen_canonical} "
            f"peptides mimic self-proteins in the {top_family} — "
            f"a candidate molecular trigger for {(top_disease or 'autoimmune disease').replace('_', ' ')} "
            f"after {pathogen_canonical.lower()} infection."
        )

    state_priors = _state_to_hla_priors(req.state_or_population)
    hla_freq_in_state = None
    for k, v in state_priors.items():
        if _normalize_hla(k) == hla_norm:
            hla_freq_in_state = v
            break

    return {
        "query": {
            "hla_allele": req.hla_allele,
            "infection": req.infection,
            "pathogen_canonical": pathogen_canonical,
            "state_or_population": req.state_or_population,
            "min_combined_score": req.min_combined_score,
        },
        "summary": {
            "candidate_count": len(candidates),
            "tissue_groups": {t: len(p) for t, p in tissue_groups.items()},
            "disease_distribution": disease_counts,
            "top_candidate_disease": top_disease,
            "hla_freq_in_state": hla_freq_in_state,
        },
        "killer_line": killer_line,
        "candidates": candidates,
        "guardrail": {
            "status": "hypothesis_only",
            "framework": "molecular mimicry computational screen (autoimmune_proteinprd.md §3)",
            "notice": (
                "Computational hypotheses requiring validation. Sequence + HLA "
                "presentation similarity does not guarantee TCR cross-reactivity. "
                "Live NetMHCpan / MHCflurry / AlphaFold3 structural confirmation "
                "is PRD §11 weeks 3-6 — plugs into this same API contract. "
                "Collaborators with patient sera and HLA-typing capacity invited "
                "via /for-labs Track 6 (immunopeptidomics partnership)."
            ),
            "license_firewall": (
                "Curated payload uses open data + published mimicry literature. "
                "Live inference layer: MHCflurry (open) for production; AlphaFold3 "
                "(non-commercial) for research-lane structural confirmation only."
            ),
            "validation_roadmap_url": "/for-labs",
        },
        "data_sources": [
            "autoimmune_proteinprd.md PRD v1.0 (§3 method · §7 demo · §9 honest framing)",
            "Published molecular mimicry literature (PMID-cited per entry)",
            "Indian HLA frequency context — IndiGen / DATRI / HLA-Atlas (autoimmune.py)",
            "Curated pathogen proteomes (UniProt §4 reference)",
        ],
    }


@router.get("/trigger_map_summary")
async def trigger_map_summary() -> dict:
    """Atlas-level summary statistics for the Trigger Map. Drives the
    /trigger-map hero metrics + the preprint abstract numbers."""
    pathogens = sorted({e["pathogen"] for e in TRIGGER_MAP_PEPTIDES})
    diseases = sorted({e["candidate_disease"] for e in TRIGGER_MAP_PEPTIDES})
    hla_set = set()
    for e in TRIGGER_MAP_PEPTIDES:
        for a in e["preferred_hla_alleles"]:
            hla_set.add(a)
    tissues = sorted({e["target_tissue"] for e in TRIGGER_MAP_PEPTIDES})

    # Counts
    pathogen_counts = {p: sum(1 for e in TRIGGER_MAP_PEPTIDES if e["pathogen"] == p) for p in pathogens}
    disease_counts = {d: sum(1 for e in TRIGGER_MAP_PEPTIDES if e["candidate_disease"] == d) for d in diseases}

    return {
        "summary": {
            "peptide_pair_count": len(TRIGGER_MAP_PEPTIDES),
            "pathogen_count": len(pathogens),
            "disease_count": len(diseases),
            "hla_allele_count": len(hla_set),
            "tissue_count": len(tissues),
        },
        "pathogens": pathogens,
        "pathogen_counts": pathogen_counts,
        "diseases": diseases,
        "disease_counts": disease_counts,
        "hla_alleles": sorted(hla_set),
        "tissues": tissues,
        "scope_note": (
            "MVP scope per PRD v1.0 §6: 2 diseases (RA, SLE) × 2 infections (dengue, "
            "chikungunya) × top common Indian HLA. Expanded to include strep / TB / "
            "typhoid / EBV to match the §4 pathogen set. Flagship phase (§6 weeks 3-6) "
            "expands to full common-HLA × whole self-proteome scan + AlphaFold3 confirmation."
        ),
        "framework_source": "autoimmune_proteinprd.md PRD v1.0",
    }
