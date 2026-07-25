"use client";

import Link from "next/link";

interface Track {
  badge: string;
  badgeClass: string;
  title: string;
  pitch: string;
  weBring: string[];
  youBring: string[];
  output: string;
  timeline: string;
}

const TRACKS: Track[] = [
  {
    badge: "Track 0 · TB Differential safety validation",
    badgeClass: "badge-red",
    title: "Sign-off PetriDish's safety-critical TB gate",
    pitch:
      "PetriDish ships the only Indian autoimmune CDSS that refuses to give a risk score until TB is excluded (tb_diff.md v1.0). Logic is implemented; reviewer sign-off and a retrospective validation cohort are gating launch.",
    weBring: [
      "Full scoring engine — constitutional / respiratory / joint / epidemiological / lymph / lab",
      "Red and amber flag overrides + state TB burden table (India TB Report 2023)",
      "Output schema with clinician note + bilingual patient message + recommended investigations",
      "Engineering bandwidth to recalibrate weights against your cohort",
      "Co-author credit · ethics-committee paperwork drafting support",
    ],
    youBring: [
      "Senior rheumatologist OR senior infectious-disease physician sign-off (AIIMS / PGIMER / CMC equivalent)",
      "Retrospective cohort: ≥ 50 confirmed TB arthritis · ≥ 30 Poncet's · ≥ 100 early RA · ≥ 20 TB+autoimmune · ≥ 50 normal controls",
      "EMR / paper records access (de-identified)",
      "Local ethics committee submission",
    ],
    output: "Validated module hitting ≥95% sensitivity for TB_FLAG, ≤5% false negative rate. Joint preprint in Indian J Rheumatol or Lancet South-East Asia.",
    timeline: "10–14 weeks to validation report",
  },
  {
    badge: "Track 1 · Clinical validation",
    badgeClass: "badge-saffron",
    title: "Co-author a validation paper",
    pitch:
      "PetriDish has 9 working modules, no clinical validation paper yet. We&apos;d like to fix that with your patient cohort + your senior author position.",
    weBring: [
      "Knowledge graph + 55 PGx variants + IndiGen frequencies",
      "Live API endpoints (sub-200ms PGx safety check)",
      "Engineering time to build the cohort-specific dashboard",
      "Statistical analysis + preprint drafting support",
      "Co-author credit · no IP claim on your cohort data",
    ],
    youBring: [
      "Retrospective or prospective cohort (>100 patients ideal)",
      "Pharmacy / lab data linked to outcomes",
      "Ethics committee clearance for retrospective use",
      "Senior-author position",
    ],
    output: "Joint preprint within 8–12 weeks; pursue a Lancet South-East Asia / Indian J Pharmacol submission.",
    timeline: "8–12 weeks to preprint",
  },
  {
    badge: "Track 2 · Phytochemical curation",
    badgeClass: "badge-teal",
    title: "Help us scale IMPPAT 100 → 500",
    pitch:
      "PetriDish has 100 curated phytochemicals with SMILES + 192 MAMMAL DTI predictions. ACTREC, IIIT-D, and CDFD have larger Indian phytochemistry corpora. Cross-licence them in.",
    weBring: [
      "Existing IMPPAT 100 + MAMMAL DTI scoring infra",
      "Pipeline to ingest CSV → Neo4j → API in <1 day",
      "PubMed citation annotation per compound",
      "Visible attribution: your lab as a data source on /methods",
    ],
    youBring: [
      "Public or shareable phytochemistry dataset",
      "SMILES, herb-of-origin, optional bioactivity priors",
      "Lab review of our drug-target predictions for your top 20 compounds",
    ],
    output: "Joint /ayurbridge product launch; PetriDish becomes the search layer over your data.",
    timeline: "4–6 weeks to first launch",
  },
  {
    badge: "Track 3 · Multi-omics integration",
    badgeClass: "badge-purple",
    title: "Bring scGPT / methylome / spatial",
    pitch:
      "EpiOnco today is a curated knowledge layer over published Indian signatures. If your lab runs scRNA-seq, EPIC arrays, or spatial — there&apos;s a path to ingest cohort embeddings into the Tumour Ability Score.",
    weBring: [
      "Tumour Ability Score framework (India delta)",
      "14 cancer hallmarks + 50 epifactor knowledge layer",
      "Engineering to wire your embeddings into TAS computation",
      "Patient-facing TAS brief PDF generator",
    ],
    youBring: [
      "Sample-level embeddings or normalized expression / methylation",
      "Cohort metadata (cancer type, stage, treatment, outcome)",
      "Bioinformatician collaboration during integration",
    ],
    output: "Cohort-specific EpiOnco that the senior PI demos at AIIMS / Tata Memorial.",
    timeline: "6–10 weeks to working demo",
  },
  {
    badge: "Track 5 · Ayurvedic–PGx interaction landscape",
    badgeClass: "badge-purple",
    title: "Characterise India's herb-drug interaction blind spot",
    pitch:
      "AutoCure carries 30+ Ayurvedic contraindications today (Ashwagandha in SLE, Curcumin + warfarin, Piperine + MTX via CYP3A4). They're sourced from PMIDs but the systematic landscape — top 20 Ayurvedic compounds × top 10 autoimmune drugs across CYP2D6/3A4/2C19 — has never been characterised. india_autoimmune.md §14.5 frames it as the open research question.",
    weBring: [
      "12 curated compounds already in the knowledge graph (pathway + targets + PMIDs)",
      "PGx variant overlay (61 variants, IndoPGx /pgx flagship)",
      "Computational docking pipeline scaffold",
      "Co-authorship + AYUSH ministry / NMPB grant drafting support",
    ],
    youBring: [
      "Wet-lab CYP inhibition assay capacity (CYP2D6 / 3A4 / 2C19 microsomes)",
      "Optional: clinical pharmacology PI for healthy-volunteer PK study (curcumin + piperine + methotrexate)",
      "Ethics committee + DCGI study approval",
    ],
    output: "First systematic Indian herb-PGx-drug interaction atlas. AYUSH ministry / NMPB grant submission + 2 first-author papers (in vitro + in silico).",
    timeline: "16–24 weeks to atlas v1",
  },
  {
    badge: "Track 6 · Indian immunopeptidomics partnership",
    badgeClass: "badge-purple",
    title: "Generate the proprietary Indian immunopeptidome — the durable autoimmune moat",
    pitch:
      "Mass-spec immunopeptidomics (eluted ligands from Indian HLA-typed cells) is THE durable moat for India autoimmune AI — it cannot be replicated without Indian samples and it improves every prediction layer (per autoimmune_protein_deep_research.md §10 Phase 4). PetriDish has the computational engine and Protein Atlas curated knowledge layer. We need a wet-lab partner.",
    weBring: [
      "Protein Atlas curated knowledge layer (autoantigens with PTM, mimicry maps, open wedges)",
      "Pan-allele peptide-MHC presentation pipeline (MHCflurry / ESMCBA — commercial-clean)",
      "Indian HLA frequency context (IndiGen + DATRI + published cohorts)",
      "Computational follow-on: present-peptidome × autoantigen prediction × mimicry screen",
      "Public dataset published as Cell / Nature Immunology / Nature Methods candidate",
      "Co-authorship · no IP claim on samples",
    ],
    youBring: [
      "HLA immunoprecipitation + mass-spec from 100–300 Indian donors (top-5 frequency HLA-DR + HLA-B alleles)",
      "Wet-lab capacity (immunology / proteomics core)",
      "Senior PI position",
      "Ethics committee + DCGI study approval",
      "Sample collection logistics",
    ],
    output: "First public Indian immunopeptidome dataset. Cell / Nat Immunol / Nat Methods submission. DST-SERB + ICMR + private foundation grant fit. Permanent proprietary moat for downstream Indian autoimmune AI.",
    timeline: "6–12 months to v1 dataset",
  },
  {
    badge: "Track 7 · UK Biobank SAS subset + Indian autoimmune validation",
    badgeClass: "badge-teal",
    title: "Validate PetriDish's HLA-imputation × India-calibrated PRS engine — zero wet lab needed",
    pitch:
      "The cleanest validation cohort for the IndiaAuto Risk Panel exists today, in public: the UK Biobank South Asian subset (~50,000 individuals with both genotype data and clinical phenotypes). Run the Phase 2 SNP2HLA + PRS-CSx pipeline on their genomes, compare predictions to documented RA / SLE / AS / T1D / IBD diagnoses. No clinical access. No wet lab. The unlock is a UK Biobank Researcher application + ~3 months compute.",
    weBring: [
      "Phase 1 curated risk-loci engine (live now)",
      "Phase 2 SNP2HLA / CookHLA pipeline scaffold — South Asian reference panel build",
      "Phase 2 PRS-CSx multi-ancestry calibration pipeline",
      "Phase 3 GNN training infrastructure",
      "Validation paper drafting + figure generation",
      "Co-authorship · no IP claim on UKB data",
    ],
    youBring: [
      "UK Biobank Researcher account (~6-8 week application — we draft it)",
      "Wet/dry-lab PI with sponsorship eligibility (IISc / NCBS / IIIT-D / TIFR)",
      "Computational geneticist collaborator (PRS-CSx familiarity helpful)",
      "Optional: Indian rheumatology cohort with HLA typing for the final validation step",
    ],
    output: "PetriDish's risk panel becomes the first validated India-calibrated autoimmune PRS published. Target: Nature Genetics / European J of Human Genetics / Genome Medicine. BIRAC + DBT grant fit. Converts the Phase 1 curated engine into a published, validated, defensible product.",
    timeline: "4-6 months to validation paper (assuming UKB approval lands)",
  },
];

const USE_CASES = [
  {
    icon: "🧬",
    title: "Pediatric leukemia PGx audit",
    detail: "Retrospective NUDT15 / TPMT genotype vs maintenance-phase ANC trajectory in 200 B-ALL kids. We do the PGx analysis, you publish.",
    fit: "Pediatric oncology · Hematology",
  },
  {
    icon: "💊",
    title: "Stent thrombosis CYP2C19 cohort",
    detail: "Post-PCI patients on clopidogrel. Match CYP2C19*2/*3 status to MACE outcomes. India under-represented in trial-derived guidelines.",
    fit: "Interventional cardiology",
  },
  {
    icon: "🌿",
    title: "Ayurvedic herb-CYP interaction registry",
    detail: "Build the first Indian registry of clinically documented herb-drug interactions. Start with the 12 we&apos;ve curated. Grow to 100 over 6 months.",
    fit: "Pharmacology · AYUSH integration",
  },
  {
    icon: "🔬",
    title: "Indian OSCC methylome panel",
    detail: "Validate the hypomethylated p53 / DNMT3A signature in a fresh cohort. PetriDish provides the EpiOnco scoring layer.",
    fit: "Head-neck oncology · Epigenomics",
  },
  {
    icon: "🏥",
    title: "Hospital PGx CDSS pilot",
    detail: "Embed /pgx/check into your EHR prescribing flow. Measure alert acceptance, prescription changes, and patient outcomes over 6 months.",
    fit: "Hospital informatics · CMIO",
  },
];

export default function ForLabsPage() {
  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 36 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
            <span className="badge badge-teal">For research labs</span>
            <span className="badge badge-saffron">India-grounded</span>
            <span style={{ color: "var(--text-3)", fontSize: 12 }}>Co-authorship · No IP grab</span>
          </div>
          <h1 style={{ fontSize: 38, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.15, marginBottom: 14 }}>
            <span style={{ color: "var(--text-1)" }}>Collaborate with</span>{" "}
            <span className="gradient-text-india">PetriDish</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 16, maxWidth: 880, lineHeight: 1.7 }}>
            PetriDish is built for Indian biomedicine — 4.4M knowledge-graph edges, 55 PGx variants, 100 phytochemicals,
            50 curated epifactors, all India-frequency-weighted. We&apos;re actively looking for senior PIs, hospital cohorts,
            and AYUSH-integration labs to co-author the validation work. Three open collaboration tracks below; pick
            the one that fits your lab and ping us.
          </p>
        </div>

        {/* Tracks */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18, marginBottom: 40 }}>
          {TRACKS.map((t) => (
            <div key={t.title} className="card" style={{ padding: 24 }}>
              <div style={{ display: "flex", gap: 8, marginBottom: 10, alignItems: "center", flexWrap: "wrap" }}>
                <span className={`badge ${t.badgeClass}`}>{t.badge}</span>
                <span style={{ fontSize: 12, color: "var(--text-3)" }}>{t.timeline}</span>
              </div>
              <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 10, color: "var(--text-1)" }}>{t.title}</h2>
              <p style={{ fontSize: 14.5, color: "var(--text-2)", lineHeight: 1.7, marginBottom: 18 }}
                 dangerouslySetInnerHTML={{ __html: t.pitch }} />

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
                <div>
                  <div className="section-label" style={{ color: "var(--teal)", marginBottom: 8 }}>We bring</div>
                  <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-2)", fontSize: 13, lineHeight: 1.7 }}>
                    {t.weBring.map((b) => <li key={b}>{b}</li>)}
                  </ul>
                </div>
                <div>
                  <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 8 }}>You bring</div>
                  <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-2)", fontSize: 13, lineHeight: 1.7 }}>
                    {t.youBring.map((b) => <li key={b}>{b}</li>)}
                  </ul>
                </div>
              </div>

              <div style={{ padding: 12, background: "var(--surface-2)", borderRadius: 8, fontSize: 13, color: "var(--text-1)", borderLeft: "3px solid var(--teal)" }}>
                <strong style={{ color: "var(--teal)" }}>Output: </strong>{t.output}
              </div>
            </div>
          ))}
        </div>

        {/* Use cases */}
        <div style={{ marginBottom: 40 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 6 }}>Five live use cases</h2>
          <p style={{ fontSize: 14, color: "var(--text-2)", marginBottom: 20 }}>
            Concrete starting points if you&apos;re not sure which track fits. Each maps to a real PetriDish module already running in production.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
            {USE_CASES.map((uc) => (
              <div key={uc.title} className="card" style={{ padding: 18 }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>{uc.icon}</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>{uc.title}</div>
                <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6, marginBottom: 10 }}>{uc.detail}</div>
                <div style={{ fontSize: 11, color: "var(--saffron)", letterSpacing: "0.05em", textTransform: "uppercase", fontWeight: 700 }}>
                  Fit · {uc.fit}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Contact + CTAs */}
        <div className="card" style={{ padding: 28, borderColor: "var(--saffron)" }}>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Get in touch</h2>
          <p style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.7, marginBottom: 18, maxWidth: 720 }}>
            Email Shailesh with your lab, cohort size, and which track interests you.
            Reply within 48 hours. If there&apos;s a fit, we&apos;ll set up a 30-min Zoom + share a one-page MoU template.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <a href="mailto:shailesh.tripathi2706@gmail.com?subject=PetriDish — lab collaboration (Track X)" style={{ textDecoration: "none" }}>
              <button className="btn-primary" style={{ padding: "10px 18px", fontSize: 14 }}>
                Email shailesh.tripathi2706@gmail.com →
              </button>
            </a>
            <Link href="/methods" style={{ textDecoration: "none" }}>
              <button className="btn-ghost" style={{ padding: "10px 18px", fontSize: 14 }}>
                See /methods (live data state)
              </button>
            </Link>
            <Link href="/demo" style={{ textDecoration: "none" }}>
              <button className="btn-ghost" style={{ padding: "10px 18px", fontSize: 14 }}>
                Take the 5-min walkthrough
              </button>
            </Link>
            <Link href="/orchestrator" style={{ textDecoration: "none" }}>
              <button className="btn-ghost" style={{ padding: "10px 18px", fontSize: 14 }}>
                See the orchestration layer live →
              </button>
            </Link>
          </div>
        </div>

      </div>
    </main>
  );
}
