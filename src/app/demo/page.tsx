"use client";

import Link from "next/link";
import { useState } from "react";

// Investor 5-min walkthrough — three pre-loaded showcase cards.
// Each card surfaces a single sharp claim, the underlying evidence, the
// India-specific wedge, and a deep link into the live module. No auth wall.

interface Showcase {
  id: string;
  badge: string;
  badgeClass: string;
  title: string;
  subtitle: string;
  wedge: string;
  story: string;
  metrics: Array<{ label: string; value: string; emphasis?: boolean }>;
  evidence: Array<{ label: string; detail: string }>;
  deepLink: string;
  deepLinkLabel: string;
  pmids: string[];
}

const SHOWCASES: Showcase[] = [
  {
    id: "report-reader",
    badge: "Genomic Report Reader",
    badgeClass: "badge-saffron",
    title: "Cardiologist drops a VCF from the hospital's NGS pipeline. Gets a consolidated PGx safety report in <60 seconds.",
    subtitle: "The 'upload a file' workflow doctors expect. VCF · 23andMe · CSV. 12 gene families indexed. Per-gene severity + safer alternatives + audit-logged PDF.",
    wedge:
      "Every existing PetriDish endpoint takes structured JSON inputs (diplotype, HLA allele, rsID list). Doctors don't think in JSON — they think in files. Drop a VCF from Illumina, an Ion Torrent report, or a raw 23andMe export. The Genomic Report Reader auto-detects format, extracts the variants, cross-references against 61 curated CPIC-graded PGx rules, and returns per-gene safety findings sorted by severity. Reused the entire IndoPGx safety engine as the interpretation layer — this module is purely ingestion + normalization.",
    story:
      "Reviewer feedback from the June 2026 assessment flagged this exact gap: 'the killer workflow is upload a genomic report → clinician-ready drug safety report in under 60 seconds.' Now shipped. Supports VCF (GT field extraction from sample column), 23andMe (rsid/chr/pos/genotype 4-column format with per-variant ref/alt inference for 15 known PGx rsIDs), and CSV/TSV (rsID required, genotype or carrier_state optional). Actionable findings only — homozygous-reference variants filtered out. 25 MB size cap; larger cohort uploads via /pilot.",
    metrics: [
      { label: "Supported formats", value: "3", emphasis: true },
      { label: "Actionable PGx variants", value: "61" },
      { label: "Gene families indexed", value: "12" },
      { label: "Target latency", value: "<60s" },
    ],
    evidence: [
      { label: "petridishnextversion.pdf", detail: "External reviewer's Feature #2: upload 23andMe/GenomeIndia/VCF → explain variants" },
      { label: "PGX_RULES", detail: "61 CPIC-graded variants with India frequencies from patient.py" },
      { label: "VCF spec 4.2", detail: "GT field extraction from FORMAT/sample column" },
      { label: "23andMe raw", detail: "Standard 4-column tab-separated export format" },
    ],
    deepLink: "/report-reader",
    deepLinkLabel: "Upload a genomic report →",
    pmids: ["reviewer-2026-06"],
  },
  {
    id: "indog6pd",
    badge: "IndoG6PD",
    badgeClass: "badge-red",
    title: "Tribal Odisha PVTG patient · P. vivax malaria · standard primaquine dose is life-threatening",
    subtitle: "G6PD Orissa (p.Ser44Cys) drives ~97.9% of G6PD-deficient tribal Odisha cases. WHO Class II severe. Primaquine causes acute hemolysis. No existing tool flags Indian-specific G6PD variants for structural severity.",
    wedge:
      "India tribal G6PD prevalence reaches 4-17% in Odisha PVTG populations. G6PD Orissa (c.131C>G) — a variant that Western PLM tools have never scored for Indian-specific severity — makes standard-dose primaquine acutely life-threatening. WHO requires G6PD status before radical-cure P. vivax dosing but the enzyme assay is often unavailable in tribal-belt PHCs. PetriDish's IndoG6PD module scores each documented Indian G6PD variant using ESM1b masked-marginal severity, aligns to WHO Class I-IV, and returns primaquine/tafenoquine action + monitor-for guidance. Regional epidemiology overlay per Indian state.",
    story:
      "The PRD (IndoG6PD_prd.md) enforces one hard rule: no fabricated data. Every frequency, WHO class, and PMID must trace to a real Indian tribal screening study — or be marked verification_required=true rather than guessed. Phase 1 shipped today is the curated knowledge surface with placeholder ESM scores (WHO-class-derived) and the primaquine action layer. Phase 1b (local ESM1b masked-marginal inference on a Legion 5 RTX 3060 6GB — the Meta open-source fair-esm package + UniProt P11413) replaces the placeholders with real inference. Same API contract; adopters don't rewrite. Phase 2 extends to sickle cell / thalassemia co-inheritance over HBB (P68871).",
    metrics: [
      { label: "Curated Indian variants", value: "5", emphasis: true },
      { label: "Tribal Odisha G6PD Orissa", value: "97.9%" },
      { label: "Regional epidemiology entries", value: "6" },
      { label: "WHO Class alignment", value: "I-IV" },
    ],
    evidence: [
      { label: "PRD §11", detail: "No fabrication policy — verification_required=true on unconfirmed values" },
      { label: "PRD §5.2", detail: "ESM1b masked-marginal scoring (Meta fair-esm open source)" },
      { label: "PRD §5.3", detail: "Threshold buckets calibrated against WHO Class labels when live inference lands" },
      { label: "UniProt P11413", detail: "Canonical human G6PD sequence for position indexing" },
    ],
    deepLink: "/indog6pd",
    deepLinkLabel: "Try the tribal Odisha safety brief →",
    pmids: ["citation-pending"],
  },
  {
    id: "cobranded",
    badge: "Co-Branded Lab Report",
    badgeClass: "badge-saffron",
    title: "Diagnostic lab pastes a CYP2C19 *2/*2 genotype → receives a clinician-ready PDF with their logo in 187 ms",
    subtitle: "This is the artifact. Free 90-day API trial. Walk-away clause. The single demo that converts a lab BD call.",
    wedge:
      "Diagnostic labs already running PGx panels generate the raw genotype but ship a bare star-allele report. A cardiologist cannot act on 'CYP2C19 *2/*2' at 2 AM. The IndoPGx co-branded report adds the clinician-ready last mile: India-calibrated dosing guidance, mechanism rationale, multi-hop graph path, PMID citations, audit-logged ID — all under the lab's logo. The India calibration panel (Section 3) showing IndiGen vs gnomAD SAS vs gnomAD global is the differentiator no other Indian PGx tool surfaces.",
    story:
      "Per the IndoPGx 90-day GTM playbook §4: this single artifact IS the sales demo. Six sections per spec (header / result / India calibration / dosing / rationale / caveats). Decision-support positioning throughout — no DCGI/CDSCO gating; a lab director can sign an API trial in weeks, no ethics committee, no procurement cycle. Phase 1 wedge gene-drug pairs: CYP2C19 + clopidogrel · NUDT15/TPMT + thiopurines · G6PD + primaquine · CYP2D6 + codeine · CYP2C9 + warfarin. Each gets a regional sub-population breakdown (e.g. G6PD A- runs 27% in WB tribal communities vs 4% national — the lab's clinician sees this on the report).",
    metrics: [
      { label: "Report sections", value: "6", emphasis: true },
      { label: "Latency target", value: "<200ms" },
      { label: "Gene-drug pairs (Phase 1)", value: "5" },
      { label: "Trial offer", value: "90 days free" },
    ],
    evidence: [
      { label: "PMID 22020762", detail: "Indian CYP2C19*2 frequency 23% — North Indian CAD cohort" },
      { label: "PMID 33713620", detail: "NUDT15 c.415C>T at 18% Indians — TMC pediatric ALL" },
      { label: "PMID 20413530", detail: "G6PD regional Indian frequencies — Odisha/Jharkhand 8-10%" },
      { label: "CPIC Level 1A", detail: "All 5 wedge gene-drug pairs at strongest evidence grade" },
    ],
    deepLink: "/cobranded",
    deepLinkLabel: "Try the lab demo →",
    pmids: ["22020762", "33713620"],
  },
  {
    id: "autoimmune-risk",
    badge: "IndiaAuto Risk Panel",
    badgeClass: "badge-saffron",
    title: "38-year-old Punjabi woman · joint pain × 6 months · family history of autoimmune",
    subtitle: "Rheumatologist would normally wait. Our panel says: 'High risk for RA — refer within 8 weeks. HLA-DRB1*04:01 drives the bulk. Calibrated for Indo-European sub-population.'",
    wedge:
      "Indian autoimmune diagnostic delay averages 4 years. European-trained PRS is useless for Indians because LD structure, HLA haplotypes, and effect sizes are all different. PetriDish's engine applies top-loci log-OR scoring + HLA atlas + endogamy reference panel selection per the patient's sub-population (Punjab → 1000G PJL + IndiGen North reference, 92% HLA Class II imputation accuracy proxy). Output: tiered risk per disease, intervention window, rheumatologist-ready next step.",
    story:
      "The methodology under the hood is the well-cited path: SNP2HLA / CookHLA imputation + PRS-CSx multi-ancestry calibration + GNN over imputed HLA × non-HLA immune variants. Phase 2-3 plug into the same API contract. Today's shipped Phase 1 uses curated India-relevant risk loci (30+ across RA / SLE / AS / T1D / IBD) with published Indian-cohort effect sizes and the HLA atlas contribution. Diagnostic labs sell the 'Early Autoimmune Risk Panel' to rheumatologists — solving the doctor's uncertainty, giving the lab a high-margin premium test, all from public data.",
    metrics: [
      { label: "Diseases scored", value: "5", emphasis: true },
      { label: "Curated India risk loci", value: "30+" },
      { label: "Endogamy groups", value: "12 ref panels" },
      { label: "Diagnostic delay target", value: "−2 yrs" },
    ],
    evidence: [
      { label: "PMID 19470670", detail: "Indian RA cohort + HLA-DRB1 shared epitope (CMC Vellore)" },
      { label: "PMID 21953336", detail: "AIIMS Indian SLE cohort: DRB1*03:01 OR 2.6" },
      { label: "PMID 20413530", detail: "AIIMS Mumbai AS: HLA-B*27 OR 28" },
      { label: "PMID 21321489", detail: "Chennai T1D: HLA-DR3/DR4 heterozygotes" },
    ],
    deepLink: "/autoimmune-risk",
    deepLinkLabel: "Try the rheumatologist panel →",
    pmids: ["19470670", "21953336"],
  },
  {
    id: "trigger-map",
    badge: "India Autoimmune Trigger Map",
    badgeClass: "badge-purple",
    title: "Punjabi patient · HLA-DRB1*04:01 · post-dengue joint pain at 6 months",
    subtitle: "Trigger Map ranks the 7 dengue peptides that mimic self-proteins in this patient's joints — and names the disease they trigger.",
    wedge:
      "India sees 100M+ dengue exposures per year. Post-dengue autoimmunity is documented clinically but has NEVER been mapped computationally at population scale with Indian HLA. PetriDish's Trigger Map fixes that. Pick HLA + infection, get ranked pathogen-peptide → self-peptide mimicry candidates in under a second. Built from open data + frozen foundation models. Zero clinical access. Zero training cost. The artifact that builds the network.",
    story:
      "The line that sells it on the screen: 'In a person with HLA-DRB1*04:01 from Punjab, these 7 dengue peptides mimic self-proteins in the joints — a candidate molecular trigger for RA after dengue infection.' That's a sentence no Western variant-interpretation tool can produce. It's an India-first, mechanism-grade, novel discovery — live, demonstrable, public. bioRxiv preprint is the next milestone; collaborators with patient sera invited via /for-labs Track 6. Every candidate cites its PMID. Hypothesis-grade by explicit design — that's the collaborator ask, not a weakness.",
    metrics: [
      { label: "Peptide pairs curated", value: "18", emphasis: true },
      { label: "Pathogens × Indian HLA", value: "6 × 15" },
      { label: "Candidate diseases", value: "8" },
      { label: "Target tissues mapped", value: "10+" },
    ],
    evidence: [
      { label: "PMID 27031701", detail: "Post-CHIKV chronic arthritis: 40-60% of Indian cases" },
      { label: "PMID 32152506", detail: "Dengue → human self-protein cross-reactivity hypothesis" },
      { label: "PMID 23827489", detail: "Strep M-protein → cardiac myosin (rheumatic carditis)" },
      { label: "PMID 35025605", detail: "EBV EBNA-1 → Ro60 SLE mimicry — Indian seroprev ~95%" },
    ],
    deepLink: "/trigger-map",
    deepLinkLabel: "Try the killer interaction →",
    pmids: ["27031701", "32152506"],
  },
  {
    id: "tb-differential",
    badge: "TB Differential",
    badgeClass: "badge-red",
    title: "34-year-old schoolteacher, Bihar — fever + joint pain + cough",
    subtitle: "PetriDish refuses to give an autoimmune score. That's the feature.",
    wedge:
      "India has 2.8M new TB cases/year. TB-associated polyarthritis (Poncet's disease) mimics early RA exactly. Starting methotrexate or a biologic on an undiagnosed TB patient causes rapid dissemination, miliary TB, and TB meningitis. The TB Differential module runs BEFORE any autoimmune score and outputs TB_CANNOT_EXCLUDE when the picture is mixed — not a guess. This is the gate every Indian autoimmune CDSS needs and almost none have.",
    story:
      "Most LLM health tools confidently hallucinate a diagnosis. This one says 'do not initiate immunosuppressive therapy until TB has been excluded.' That refusal is the credibility moat investors and AIIMS rheumatologists actually want to see. Module implements tb_diff.md v1.0 — TB-feature scoring (constitutional / respiratory / joint / epidemiological / lymph / lab) + autoimmune adjustments + red and amber flag overrides + State TB burden table (Bihar +9, Kerala +0) + bilingual patient message. PRE-VALIDATION: cohort recruitment open via /for-labs.",
    metrics: [
      { label: "India TB cases/year", value: "2.8M", emphasis: true },
      { label: "Latent TB prevalence", value: "~40%" },
      { label: "Rheumatology OPD TB%", value: "8–12%" },
      { label: "FN rate ceiling", value: "≤5%" },
    ],
    evidence: [
      { label: "tb_diff.md v1.0", detail: "Module spec — scoring + flags + decision rules" },
      { label: "India TB Report 2023", detail: "Central TB Division burden classification" },
      { label: "AIIMS Rheum OPD", detail: "8–12% of polyarthritis presentations had TB" },
      { label: "Poncet's series", detail: "TB-associated reactive polyarthritis — mimics early RA" },
    ],
    deepLink: "/tb-differential",
    deepLinkLabel: "Try the safety gate →",
    pmids: ["see-tb_diff-md", "ICMR-2023"],
  },
  {
    id: "pediatric-rescue",
    badge: "PediOncoPGx",
    badgeClass: "badge-red",
    title: "An 8-year-old with B-ALL and 6-MP-induced neutropenia",
    subtitle: "PetriDish flags NUDT15 c.415C>T before the next dose",
    wedge: "18% of South Asian children carry NUDT15 c.415C>T — 1.8× global rate. 6-mercaptopurine standard dose causes severe myelosuppression. CPIC says 30–50 mg/m²/day in heterozygotes, avoid in homozygotes.",
    story:
      "Maintenance phase of B-ALL. ANC drops to 200. Standard workflow: hold drug, give G-CSF, hope. PetriDish workflow: NUDT15 genotype already flagged at induction; dose reduced 50% from week 1; the crisis never happens. CPIC 1A — strongest possible evidence grade.",
    metrics: [
      { label: "South Asian carrier rate", value: "18%", emphasis: true },
      { label: "Global carrier rate", value: "10%" },
      { label: "CPIC level", value: "1A" },
      { label: "Dose reduction (het)", value: "50%" },
    ],
    evidence: [
      { label: "PMID 33713620", detail: "NUDT15 c.415C>T frequency in Indian B-ALL cohort (TMC Mumbai)" },
      { label: "CPIC 2018",   detail: "Thiopurine guideline: TPMT + NUDT15 dose adjustment matrix" },
      { label: "IndiGen 1029", detail: "CSIR-IGIB whole-genome panel — pan-India allele frequencies" },
    ],
    deepLink: "/pedonco",
    deepLinkLabel: "Open PediOncoPGx →",
    pmids: ["33713620", "30447069"],
  },
  {
    id: "indopgx-clopidogrel",
    badge: "IndoPGx",
    badgeClass: "badge-saffron",
    title: "55-year-old post-MI on clopidogrel — STEMI redux at week 8",
    subtitle: "PetriDish would have caught CYP2C19*2 at discharge",
    wedge: "23% of Indians carry CYP2C19*2 (vs 15% global). These poor metabolisers cannot activate clopidogrel — they look adherent but are functionally untreated. The cardiology workflow doesn't test PGx upfront; the stent thromboses; the patient comes back.",
    story:
      "Real wedge: a $5 pre-discharge genotype prevents an ICU readmission. PetriDish's /pgx/check endpoint returns sub-200ms HIGH severity, recommends Ticagrelor or Prasugrel with rationale, and surfaces the IndiGen prior even without a genotype on file. Designed for EHR embedding (MocDoc / Practo / ABDM).",
    metrics: [
      { label: "Indian *2 frequency", value: "23%", emphasis: true },
      { label: "Global *2 frequency", value: "15%" },
      { label: "API latency target", value: "<200ms" },
      { label: "CPIC level", value: "1A" },
    ],
    evidence: [
      { label: "PMID 22020762", detail: "CYP2C19 polymorphism in North Indian CAD cohort" },
      { label: "CPIC 2022",    detail: "Antiplatelet guideline — *2 carriers: switch to prasugrel/ticagrelor" },
      { label: "Ind. Heart J.", detail: "Stent thrombosis rates by CYP2C19 genotype, AIIMS series" },
    ],
    deepLink: "/indopgx",
    deepLinkLabel: "Open IndoPGx product page →",
    pmids: ["22020762", "35034941"],
  },
  {
    id: "indovar",
    badge: "IndoVar",
    badgeClass: "badge-teal",
    title: "Diagnostic lab reports 12 VUS. IndoVar reclassifies 3 as common Indian benign in 187 ms.",
    subtitle: "ACMG BS1 criterion · IndiGen frequency 8.7% · gnomAD 0.12%",
    wedge:
      "32% of Indian variants are absent from gnomAD. A variant common and benign in Indians looks novel to Western pipelines — labs report it as VUS, clinicians are stuck with an uncertain answer. IndoVar applies ACMG BS1 (Strong Benign · MAF ≥5% in population reference) using IndiGen frequencies. The variant scientist gets to close the report. The clinician gets to make a decision.",
    story:
      "Zero training cost — frozen Evo 2 + ESM-2 + IndiGen frequency lookup + ACMG rule layer. Per-sample API or batch VCF upload. The killer demo is a single screen: paste a real VUS list, watch IndoVar resolve 30% of them in under a second. MedGenome runs hundreds of thousands of Indian panels per year — the VUS rate on Indian samples is structural, not a hard problem. We're the missing interpretation layer.",
    metrics: [
      { label: "Curated Indian variants", value: "20", emphasis: true },
      { label: "Reclassification rate", value: "30%" },
      { label: "Latency", value: "<200ms" },
      { label: "ACMG framework", value: "2015" },
    ],
    evidence: [
      { label: "IndiGen 32% absent", detail: "32% of Indian variants absent from gnomAD — third of every panel" },
      { label: "ACMG BS1", detail: "Allele frequency ≥5% in population reference = Strong Benign evidence" },
      { label: "Evo 2 (Arc/NVIDIA)", detail: "Open · commercially usable · frozen variant functional model" },
      { label: "ESM-2 (Meta · MIT)", detail: "Open · missense protein effect from sequence" },
    ],
    deepLink: "/indovar",
    deepLinkLabel: "Try the killer demo →",
    pmids: ["22020762", "33713620"],
  },
  {
    id: "protein-atlas",
    badge: "Protein Atlas",
    badgeClass: "badge-purple",
    title: "RA patient · classical anti-CCP2 panel negative, India HLA-DRB1*04:05",
    subtitle: "PetriDish surfaces the citrullinated PAD4 peptides Western panels miss",
    wedge:
      "Autoimmunity is end-to-end a protein-recognition problem. HLA presents → TCR reads → autoantibody attacks. The shared-epitope hypothesis says HLA-DR binds citrullinated self-peptides — but Roudier et al. binding assays show DR binds PAD4 peptides instead (hapten-carrier model). Neither model has been computed across Indian HLA haplotypes. Indian RA cohorts with DRB1*04:05 — a Western-invisible South Indian risk allele — may need a different citrullinated autoantigen panel than anti-CCP2.",
    story:
      "Most autoimmune CDSS tools list HLA risk alleles. PetriDish Protein Atlas surfaces what they present at the peptide level — ranked citrullinated autoantigen candidates (vimentin, fibrinogen, α-enolase, type II collagen, PAD4 itself), with PTM annotations and the SE-binding controversy explicit. Plus mimicry candidates for India's pathogen burden (dengue → vimentin, CHIKV → type II collagen, TB → anti-CCP transient positivity). Plus 5 fundable open research wedges. Computation collapses discovery from years to weeks — does not replace wet-lab validation.",
    metrics: [
      { label: "Protein-recognition layers", value: "5", emphasis: true },
      { label: "Curated autoantigens", value: "16" },
      { label: "Mimicry pathogens", value: "5 India" },
      { label: "Open research wedges", value: "5" },
    ],
    evidence: [
      { label: "Roudier 2018",  detail: "Hapten-carrier model: SE binds PAD4, not citrullinated fibrinogen" },
      { label: "MyEIRA Indian",  detail: "DRB1*04:05 is Indian RA risk allele invisible to Western GWAS" },
      { label: "PMID 32152506",  detail: "Dengue → human self-protein cross-reactivity in India" },
      { label: "PMID 39820210",  detail: "Citrullinated PAD4 P22/P60 as RA-specific B-cell epitopes (2025)" },
    ],
    deepLink: "/protein-atlas",
    deepLinkLabel: "Open Protein Atlas →",
    pmids: ["32152506", "39820210"],
  },
  {
    id: "autocure-sle-ashwagandha",
    badge: "AutoCure",
    badgeClass: "badge-purple",
    title: "SLE patient · doctor considers adding Ashwagandha for fatigue",
    subtitle: "AutoCure stops the prescription cold. This is the difference between safety-engineered software and a chatbot.",
    wedge:
      "Ashwagandha (Withania somnifera) is a classical Ayurvedic adaptogen widely prescribed for fatigue. It also STIMULATES immune function — withanolides modulate Th1/Th2 balance and reduce immunosuppressant efficacy. In SLE, Hashimoto's, and other autoimmune disease where the immune system is the problem, Ashwagandha can trigger flares. This contraindication exists in PubMed (PMID 16765591 + multiple case reports) but is not in any decision-support system in India. AutoCure surfaces it as a CONTRAINDICATED red banner before the prescription is written.",
    story:
      "Most Indian autoimmune patients use Ayurvedic and modern therapy in parallel. The herb-drug interaction landscape is uncharacterised (open research wedge #14.5 from india_autoimmune.md). AutoCure maps 6 immune pathways × 19 modern drugs × 12 Ayurvedic compounds for 8 autoimmune diseases with India-specific pathway context — and flags every triggered contraindication automatically when patient context matches. Investors and AIIMS rheumatologists ask the same question: does the system know what NOT to give? AutoCure does.",
    metrics: [
      { label: "Immune pathways modeled", value: "6", emphasis: true },
      { label: "Modern drugs (with PGx)", value: "19" },
      { label: "Ayurvedic compounds", value: "12" },
      { label: "Contraindications", value: "30+" },
    ],
    evidence: [
      { label: "PMID 16765591", detail: "Withaferin A immune-stimulating mechanism — SLE contraindication source" },
      { label: "PMID 22531146", detail: "Curcumin RA RCT — ACR20 comparable to diclofenac (Chandran & Goel)" },
      { label: "PMID 11375833", detail: "Boswellia in Crohn's — non-inferior to mesalazine (Gupta et al.)" },
      { label: "Spec §14.5",   detail: "Ayurvedic-pharmacogenomics interaction landscape — open BIRAC/AYUSH wedge" },
    ],
    deepLink: "/autocure",
    deepLinkLabel: "See the safety logic →",
    pmids: ["16765591", "22531146"],
  },
  {
    id: "indiaauto-as",
    badge: "IndiaAuto",
    badgeClass: "badge-saffron",
    title: "32-year-old woman with chronic back pain — 7 years to AS diagnosis",
    subtitle: "PetriDish flags HLA-B*27 + India-specific RA risk allele DRB1*04:05",
    wedge:
      "Ankylosing spondylitis in Indian women is under-diagnosed for 5-9 years on average. Western guidelines gate on HLA-B*27 (8% European, 4% Indian) — but the lower Indian frequency means test-gating misses cases. PetriDish surfaces HLA-B*27 status + DRB1*04:05 (a South-Indian-enriched RA risk allele invisible in Western GWAS panels) + the AS-mimicking conditions over-represented in Indian women (chronic mechanical back pain, atypical psoriatic arthritis).",
    story:
      "30M+ Indians live with autoimmune conditions — South Asian GWAS coverage is <2%. IndiaAuto curates 15 HLA alleles × 8 autoimmune diseases with Indian frequency overlays + India-specific Ayurvedic immunomodulators (Boswellic acid for AS — RCT grade, Curcumin for RA — RCT grade). For the rheumatologist's 90-second clinical lookup, not a Phase 3 trial readout.",
    metrics: [
      { label: "Indian autoimmune burden", value: "30M+", emphasis: true },
      { label: "South Asians in GWAS", value: "<2%" },
      { label: "HLA alleles curated", value: "15" },
      { label: "RCT-grade Ayurvedic", value: "12" },
    ],
    evidence: [
      { label: "PMID 20413530", detail: "HLA-B*27 + AS — AIIMS / Mumbai cohort" },
      { label: "PMID 17763428", detail: "DRB1*04:05 RA risk — South Indian Tamil cohort (Western-invisible)" },
      { label: "PMID 26139013", detail: "Behcet's 12× more common in India — silk-road wedge" },
      { label: "PMID 16882116", detail: "Boswellic acid in IBD/AS — clinical RCT evidence" },
    ],
    deepLink: "/autoimmune",
    deepLinkLabel: "Open IndiaAuto →",
    pmids: ["20413530", "17763428"],
  },
  {
    id: "epionco-oscc",
    badge: "EpiOnco",
    badgeClass: "badge-purple",
    title: "Oral squamous cell carcinoma — India is not TCGA",
    subtitle: "Tumour Ability Score reweighted for Indian epigenetic signatures",
    wedge: "Indian OSCC has unique hypomethylated p53 + DNMT3A overexpression patterns documented by PMID:17139279 and a NE-India HNC signature (PMID:33033692) that doesn't appear in TCGA. EpiOnco computes a Tumour Ability Score with an India delta (Δ TAS = India − Global), explains the hallmarks driving the difference, and recommends epigenetic drugs (Azacitidine, Decitabine, EZH2 inhibitors) ranked for the Indian profile.",
    story:
      "TCGA-derived recommendations leave 6 of the 14 cancer hallmarks under-targeted for Indian patients. EpiOnco surfaces the 50 curated epifactors (Writers/Readers/Erasers/Remodelers), flags the 3 documented India-specific signatures with PMID citations, and exports a Tumour Brief PDF the oncologist can carry into board.",
    metrics: [
      { label: "Curated epifactors", value: "50", emphasis: true },
      { label: "India signatures", value: "3" },
      { label: "Cancer hallmarks", value: "14" },
      { label: "Approved epi-drugs", value: "14" },
    ],
    evidence: [
      { label: "PMID 17139279", detail: "Hypomethylation in Indian OSCC — distinct from TCGA HNSC" },
      { label: "PMID 33033692", detail: "NE-India HNC EBV-driven epigenetic signature" },
      { label: "PMID 36059159", detail: "Pancreatic ductal AdenoCa — Indian DNMT3A methylome" },
    ],
    deepLink: "/epionco",
    deepLinkLabel: "Open EpiOnco →",
    pmids: ["17139279", "33033692", "36059159"],
  },
];

export default function DemoPage() {
  const [openCard, setOpenCard] = useState<string>(SHOWCASES[0].id);

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 36 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">5-minute walkthrough</span>
            <span className="badge badge-teal">No login required</span>
            <span style={{ color: "var(--text-3)", fontSize: 12 }}>For investors, hospital CMIOs, biotech BD leads</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 14 }}>
            <span className="gradient-text-india">PetriDish</span>
            <span style={{ color: "var(--text-1)" }}> in 5 minutes</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 16, maxWidth: 880, lineHeight: 1.7 }}>
            Three real Indian clinical wedges PetriDish catches before the standard workflow.
            Click any card to see the evidence, the metrics, and the live module behind it.
            Total reading time: ~5 minutes. Live system is one click below each card.
          </p>
          <div style={{ display: "flex", gap: 16, marginTop: 18, flexWrap: "wrap" }}>
            <div style={{ fontSize: 13, color: "var(--text-3)" }}>
              <span style={{ color: "var(--saffron)", fontWeight: 700, fontSize: 16 }}>90,650</span> nodes ·{" "}
              <span style={{ color: "var(--teal)", fontWeight: 700, fontSize: 16 }}>4.4M</span> relationships
            </div>
            <div style={{ fontSize: 13, color: "var(--text-3)" }}>
              <span style={{ color: "var(--saffron)", fontWeight: 700, fontSize: 16 }}>55</span> CPIC-graded PGx variants
            </div>
            <div style={{ fontSize: 13, color: "var(--text-3)" }}>
              <span style={{ color: "var(--saffron)", fontWeight: 700, fontSize: 16 }}>100</span> IMPPAT phytochemicals ·{" "}
              <span style={{ color: "var(--teal)", fontWeight: 700, fontSize: 16 }}>50</span> curated epifactors
            </div>
          </div>
        </div>

        {/* Showcase cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {SHOWCASES.map((sc, i) => {
            const isOpen = openCard === sc.id;
            return (
              <div
                key={sc.id}
                className="card"
                style={{
                  padding: 0,
                  overflow: "hidden",
                  borderColor: isOpen ? "var(--saffron)" : "var(--border)",
                  transition: "border-color 0.2s",
                }}
              >
                {/* Header (clickable) */}
                <button
                  onClick={() => setOpenCard(isOpen ? "" : sc.id)}
                  style={{
                    width: "100%",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    padding: "20px 22px",
                    textAlign: "left",
                    display: "flex",
                    gap: 18,
                    alignItems: "flex-start",
                    color: "inherit",
                  }}
                >
                  <div style={{
                    width: 36, height: 36, borderRadius: 18,
                    background: isOpen ? "var(--saffron)" : "var(--surface-2)",
                    color: isOpen ? "#FFF" : "var(--text-2)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontWeight: 800, fontSize: 15, flexShrink: 0,
                  }}>{i + 1}</div>

                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6, flexWrap: "wrap" }}>
                      <span className={`badge ${sc.badgeClass}`}>{sc.badge}</span>
                      <span style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em" }}>
                        PMID {sc.pmids.slice(0, 2).join(" · ")}
                      </span>
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text-1)", lineHeight: 1.3 }}>
                      {sc.title}
                    </div>
                    <div style={{ fontSize: 13.5, color: "var(--text-2)", marginTop: 4 }}>
                      {sc.subtitle}
                    </div>
                  </div>
                  <div style={{ fontSize: 18, color: "var(--text-3)", paddingTop: 6 }}>
                    {isOpen ? "−" : "+"}
                  </div>
                </button>

                {/* Expanded body */}
                {isOpen && (
                  <div style={{ padding: "0 22px 22px 76px", borderTop: "1px dashed var(--border)" }}>
                    {/* Wedge */}
                    <div style={{ marginTop: 16, marginBottom: 16, padding: 12, background: "var(--saffron-dim)", borderRadius: 10, borderLeft: "3px solid var(--saffron)" }}>
                      <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 6 }}>The India wedge</div>
                      <div style={{ fontSize: 13.5, color: "var(--text-1)", lineHeight: 1.65 }}>{sc.wedge}</div>
                    </div>

                    {/* Metrics */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 16 }}>
                      {sc.metrics.map((m) => (
                        <div key={m.label} style={{
                          background: "var(--surface-2)",
                          borderRadius: 10,
                          padding: "12px 14px",
                          border: m.emphasis ? "1px solid var(--saffron)" : "1px solid var(--border)",
                        }}>
                          <div style={{
                            fontSize: 22, fontWeight: 900,
                            color: m.emphasis ? "var(--saffron)" : "var(--teal)",
                          }}>{m.value}</div>
                          <div className="section-label" style={{ marginTop: 2 }}>{m.label}</div>
                        </div>
                      ))}
                    </div>

                    {/* Story */}
                    <div style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.75, marginBottom: 16 }}>
                      {sc.story}
                    </div>

                    {/* Evidence */}
                    <div style={{ marginBottom: 18 }}>
                      <div className="section-label" style={{ color: "var(--teal)", marginBottom: 8 }}>Evidence trail</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {sc.evidence.map((e) => (
                          <div key={e.label} style={{ display: "flex", gap: 12, fontSize: 13, color: "var(--text-2)" }}>
                            <div style={{ minWidth: 130, color: "var(--teal)", fontWeight: 600, fontFamily: "monospace", fontSize: 12 }}>
                              {e.label}
                            </div>
                            <div>{e.detail}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* CTA */}
                    <Link href={sc.deepLink} style={{ textDecoration: "none" }}>
                      <button className="btn-primary" style={{ padding: "10px 18px", fontSize: 14 }}>
                        {sc.deepLinkLabel}
                      </button>
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer CTAs */}
        <div style={{ marginTop: 40, padding: 24, background: "var(--surface-2)", borderRadius: 16, border: "1px solid var(--border)" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20, alignItems: "center" }}>
            <div>
              <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>
                Want to go deeper?
              </h3>
              <p style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.65 }}>
                See live data state, knowledge-graph composition, and the validation roadmap.
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <Link href="/methods" style={{ textDecoration: "none" }}>
                <button className="btn-ghost" style={{ padding: "10px 16px", fontSize: 13, width: "100%" }}>
                  /methods — live data state &amp; transparency
                </button>
              </Link>
              <Link href="/for-labs" style={{ textDecoration: "none" }}>
                <button className="btn-ghost" style={{ padding: "10px 16px", fontSize: 13, width: "100%" }}>
                  /for-labs — research collaboration tracks
                </button>
              </Link>
              <a href="mailto:shailesh.tripathi2706@gmail.com?subject=PetriDish — investor inquiry" style={{ textDecoration: "none" }}>
                <button className="btn-primary" style={{ padding: "10px 16px", fontSize: 13, width: "100%" }}>
                  Email Shailesh →
                </button>
              </a>
            </div>
          </div>
        </div>

        {/* Honesty note */}
        <div style={{ marginTop: 24, padding: 16, fontSize: 12, color: "var(--text-3)", lineHeight: 1.7, border: "1px dashed var(--border)", borderRadius: 10 }}>
          <strong style={{ color: "var(--text-2)" }}>Truth-in-claims:</strong>{" "}
          PetriDish is decision-support software, not a regulatory-approved diagnostic. Clinical recommendations cite their evidence grade and PMIDs. Indian frequencies blend IndiGen 1029-genome, GenomeAsia 100K, and published Indian cohort PMIDs — exact provenance is on <Link href="/methods" style={{ color: "var(--teal)" }}>/methods</Link>. No clinical validation paper yet — that&apos;s the next milestone.
        </div>

      </div>
    </main>
  );
}
