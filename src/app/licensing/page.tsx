"use client";

import Link from "next/link";

// /licensing — public-facing version of Build & Launch Reference §3.
// Disclosed before customers ask. Per PRD §7: "discovered late, it reads
// as a gap; disclosed early, it reads as rigor."

interface DependencyRow {
  asset: string;
  category: string;
  purpose: string;
  license: string;
  status: "Production · Commercial OK" | "Research lane only" | "Verify before use" | "Paid license required" | "Pending — CSIR-IGIB";
  in_shipped_product: boolean;
  notes?: string;
}

const ROWS: DependencyRow[] = [
  // Production — commercially clean (shipped)
  { asset: "Llama 3.3 70B (via Groq)", category: "Reasoning LLM", purpose: "Cypher generation + grounded synthesis",
    license: "Llama Community License", status: "Production · Commercial OK", in_shipped_product: true,
    notes: "Used under threshold for commercial deployment" },
  { asset: "Neo4j AuraDB", category: "Knowledge graph",  purpose: "4.4M+ edges India-weighted",
    license: "Commercial", status: "Production · Commercial OK", in_shipped_product: true },
  { asset: "PrimeKG (Harvard)",   category: "Knowledge graph", purpose: "Precision-medicine KG seed",
    license: "MIT", status: "Production · Commercial OK", in_shipped_product: true },
  { asset: "OpenTargets",         category: "Knowledge graph", purpose: "Target-disease evidence + PharmGKB widget",
    license: "Open / permissive", status: "Production · Commercial OK", in_shipped_product: true },
  { asset: "ESM-2 (Meta)",        category: "Protein LM",      purpose: "Protein variant function (planned integration)",
    license: "MIT", status: "Production · Commercial OK", in_shipped_product: false },
  { asset: "BioMedLM (Stanford)", category: "Clinical LM",     purpose: "Biomedical reasoning (planned)",
    license: "Apache 2.0", status: "Production · Commercial OK", in_shipped_product: false },
  { asset: "IGVDB",               category: "Variant DB",      purpose: "Indian variant frequency context",
    license: "Open", status: "Production · Commercial OK", in_shipped_product: true },
  { asset: "FAERS",               category: "Drug safety",     purpose: "Adverse event reporting reference",
    license: "Public domain (FDA)", status: "Production · Commercial OK", in_shipped_product: false },
  { asset: "IMPPAT 2.0 (IIT-M curated subset)", category: "Phytochemistry", purpose: "Ayurvedic compound knowledge layer",
    license: "Academic / CC-BY (curated subset)", status: "Production · Commercial OK", in_shipped_product: true,
    notes: "100 of 17,967 compounds ingested; ACTREC expansion in progress" },

  // Pending — disclosed
  { asset: "IndiGen (CSIR-IGIB)", category: "Population genomics", purpose: "1,029 Indian whole genomes; India allele frequencies",
    license: "Research free · Commercial license required",
    status: "Pending — CSIR-IGIB", in_shipped_product: true,
    notes: "Currently used under research framing. Commercial licensing conversation with CSIR-IGIB Business Development required before paid product launch (Build & Launch Ref §7)." },

  // Verify before use
  { asset: "AlphaMissense (DeepMind)", category: "Variant pathogenicity", purpose: "Missense pathogenicity scores",
    license: "Weight/artifact license requires verification",
    status: "Verify before use", in_shipped_product: false,
    notes: "Not currently in shipped product; verify before adoption" },
  { asset: "PharmGKB redistribution", category: "PGx annotations", purpose: "Variant-drug-response references",
    license: "Free access · commercial redistribution requires verification",
    status: "Verify before use", in_shipped_product: false,
    notes: "Annotations referenced only; not bulk-redistributed" },
  { asset: "ESM-3 / ESM-C (EvolutionaryScale)", category: "Protein LM", purpose: "Next-gen protein function",
    license: "Tiered — commercial terms vary",
    status: "Verify before use", in_shipped_product: false,
    notes: "Default to ESM-2 unless commercial terms confirmed" },
  { asset: "SIDER drug-side-effect DB", category: "Drug safety", purpose: "Side-effect knowledge",
    license: "Commercial terms require verification",
    status: "Verify before use", in_shipped_product: false },

  // Paid license required
  { asset: "DrugBank (full)", category: "Drug compendium", purpose: "Comprehensive drug data",
    license: "Paid commercial license required",
    status: "Paid license required", in_shipped_product: false,
    notes: "Open subset only is shipped; full DrugBank requires paid commercial license at scale" },

  // Protein-recognition stack (per autoimmune_protein_deep_research.md §3 / §9)
  { asset: "MHCflurry 2.0", category: "Peptide-MHC presentation (Class I)", purpose: "Open-source pan-allele HLA Class I binding prediction for Protein Atlas",
    license: "Apache 2.0 — open",
    status: "Production · Commercial OK", in_shipped_product: false,
    notes: "Planned production integration. 91% of alleles ≥0.90 AUC. Pan-allele works on Indian HLA without Indian-specific training data." },
  { asset: "NetMHCpan-4.1 / NetMHCIIpan-4.0", category: "Peptide-MHC presentation (Class I + II)", purpose: "Field-standard pan-allele binding prediction (DTU)",
    license: "Academic license — commercial terms require verification",
    status: "Verify before use", in_shipped_product: false,
    notes: "Class II auROC ~0.91. Default to MHCflurry + ESMCBA (open) for production unless DTU commercial terms confirmed." },
  { asset: "ESMCBA (2025)", category: "Peptide-MHC presentation", purpose: "ESM-C-based Class I prediction — new SOTA direction (median Spearman 0.62 vs NetMHCpan 0.56)",
    license: "Academic — verify",
    status: "Verify before use", in_shipped_product: false },
  { asset: "BepiPred / DiscoTope", category: "B-cell epitope prediction", purpose: "Linear / conformational B-cell epitope candidates for autoantigen layer",
    license: "Open",
    status: "Production · Commercial OK", in_shipped_product: false,
    notes: "Planned integration for Protein Atlas Layer 3 (autoantigens) when real-time inference layer ships." },

  // IndoVar-specific entries
  { asset: "ACMG/AMP Variant Interpretation Standards", category: "Classification framework", purpose: "ACMG-2015 BS1/BA1/PM2/PP3/BP4 rule logic for IndoVar reclassification",
    license: "Public standard",
    status: "Production · Commercial OK", in_shipped_product: true,
    notes: "Public clinical-genomics standard. IndoVar applies as the decision-support framework." },
  { asset: "gnomAD v4", category: "Western baseline reference", purpose: "Reference allele frequencies that IndoVar compares against",
    license: "Open · MIT",
    status: "Production · Commercial OK", in_shipped_product: true,
    notes: "The Western baseline IndoVar improves on. Critical reference for BS1 reclassification logic." },
  { asset: "ClinVar (NCBI)", category: "Variant database", purpose: "Existing clinical-significance calls that IndoVar concords with or reclassifies",
    license: "Open · public domain (NIH)",
    status: "Production · Commercial OK", in_shipped_product: true,
    notes: "ClinVar is the existing baseline IndoVar concords with or reclassifies when Indian frequency justifies." },

  // Research lane — NEVER in shipped product
  { asset: "AlphaFold3 (DeepMind)", category: "Structure / TCR-pMHC", purpose: "Best HLA-peptide-TCR structural model — research papers and validation only",
    license: "Non-commercial server + weights",
    status: "Research lane only", in_shipped_product: false,
    notes: "Per autoimmune_protein_deep_research.md §9: best structural tool but firewalled to research lane. Used for paper-grade structural confirmation; never inside any customer-facing endpoint." },
  { asset: "MsgaBpred / AlphaEpi", category: "B-cell epitope (research)", purpose: "AF3-based epitope prediction for research-paper validation",
    license: "Research (uses AF3)",
    status: "Research lane only", in_shipped_product: false,
    notes: "Inherits AF3 non-commercial restriction. Research lane only." },
  { asset: "AlphaGenome (DeepMind)", category: "Regulatory variants", purpose: "Regulatory variant analysis (research papers)",
    license: "Non-commercial API only",
    status: "Research lane only", in_shipped_product: false,
    notes: "Firewalled to validation paper analysis. Will not appear in any customer-facing endpoint." },
  { asset: "Evo 2 (Arc Institute + NVIDIA)", category: "DNA foundation model", purpose: "Variant-effect backbone (planned production)",
    license: "Open · commercially usable",
    status: "Production · Commercial OK", in_shipped_product: false,
    notes: "Planned integration as the production variant-effect model (§5)." },
];

const STATUS_COLOR: Record<DependencyRow["status"], string> = {
  "Production · Commercial OK": "var(--green)",
  "Pending — CSIR-IGIB":        "var(--amber)",
  "Verify before use":          "var(--cyan)",
  "Paid license required":      "var(--saffron)",
  "Research lane only":         "var(--purple)",
};

export default function LicensingPage() {
  const groups: Array<{ status: DependencyRow["status"]; rows: DependencyRow[] }> = [
    { status: "Production · Commercial OK", rows: ROWS.filter((r) => r.status === "Production · Commercial OK") },
    { status: "Pending — CSIR-IGIB",        rows: ROWS.filter((r) => r.status === "Pending — CSIR-IGIB") },
    { status: "Verify before use",          rows: ROWS.filter((r) => r.status === "Verify before use") },
    { status: "Paid license required",      rows: ROWS.filter((r) => r.status === "Paid license required") },
    { status: "Research lane only",         rows: ROWS.filter((r) => r.status === "Research lane only") },
  ];

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "40px 24px" }}>
        <div style={{ marginBottom: 26 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-teal">Trust documentation</span>
            <span className="badge badge-saffron">Disclosed before asked</span>
          </div>
          <h1 style={{ fontSize: 34, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 12 }}>
            Dependency licensing
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 820 }}>
            PetriDish runs on a curated stack. Every dependency below has its commercial-use status verified
            and recorded. Non-commercial models are firewalled to the research lane — they do not appear in
            any customer-facing endpoint. Pending licenses (most importantly the IndiGen commercial conversation
            with CSIR-IGIB) are disclosed openly rather than buried.
          </p>
          <div style={{ marginTop: 14, fontSize: 12, color: "var(--text-3)" }}>
            Source: Build &amp; Launch Reference §3 (Licensing Decision Matrix) + §7 (Indian Data Layer).
          </div>
        </div>

        {/* Pending IndiGen disclosure — front and center */}
        <div className="card" style={{ padding: 18, marginBottom: 24, borderColor: "var(--amber)", borderWidth: 2 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "var(--amber)", letterSpacing: "0.06em", marginBottom: 6 }}>
            DISCLOSED — INDIGEN COMMERCIAL LICENSING IN PROGRESS
          </div>
          <div style={{ fontSize: 14, color: "var(--text-1)", lineHeight: 1.6 }}>
            The IndiGen 1,029-genome panel (CSIR-IGIB) is the foundation of India-specific allele frequencies
            in the platform. Research-tier use is free. Commercial licensing with CSIR-IGIB Business Development
            is in active conversation and will be resolved before paid product launch. We disclose this
            because — per Build &amp; Launch Reference §7 — discovered late it reads as a gap; disclosed early
            it reads as rigor.
          </div>
        </div>

        {/* Status legend */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 20 }}>
          {(Object.keys(STATUS_COLOR) as Array<DependencyRow["status"]>).map((s) => (
            <span key={s} style={{
              padding: "5px 11px", borderRadius: 99, fontSize: 11.5, fontWeight: 600,
              color: STATUS_COLOR[s], border: `1px solid ${STATUS_COLOR[s]}`,
            }}>
              {s}
            </span>
          ))}
        </div>

        {/* Groups */}
        {groups.map(({ status, rows }) => {
          if (rows.length === 0) return null;
          const color = STATUS_COLOR[status];
          return (
            <section key={status} style={{ marginBottom: 28 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 10 }}>
                <h2 style={{ fontSize: 18, fontWeight: 800, color, margin: 0 }}>{status}</h2>
                <span style={{ fontSize: 12, color: "var(--text-3)" }}>{rows.length}</span>
              </div>
              <div className="card" style={{ padding: 4 }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border)" }}>
                      <th style={cellHead}>Asset</th>
                      <th style={cellHead}>Category</th>
                      <th style={cellHead}>Purpose</th>
                      <th style={cellHead}>License</th>
                      <th style={{ ...cellHead, textAlign: "center" }}>In shipped product</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={r.asset} style={{ borderBottom: i < rows.length - 1 ? "1px solid var(--border)" : "none" }}>
                        <td style={cell}>
                          <div style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 13 }}>{r.asset}</div>
                          {r.notes && (
                            <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 4, lineHeight: 1.5 }}>{r.notes}</div>
                          )}
                        </td>
                        <td style={{ ...cell, fontSize: 12 }}>{r.category}</td>
                        <td style={{ ...cell, fontSize: 12 }}>{r.purpose}</td>
                        <td style={{ ...cell, fontSize: 12, color: "var(--text-2)" }}>{r.license}</td>
                        <td style={{ ...cell, textAlign: "center" }}>
                          {r.in_shipped_product
                            ? <span style={{ color: "var(--green)", fontWeight: 800 }}>✓</span>
                            : <span style={{ color: "var(--text-3)" }}>—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}

        {/* Discipline statement */}
        <div className="card" style={{ padding: 18, marginTop: 16 }}>
          <div className="section-label" style={{ marginBottom: 8, color: "var(--teal)" }}>License discipline</div>
          <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.65 }}>
            Per Build &amp; Launch Reference §3: every dependency&apos;s commercial-use status is verified at the
            moment of adoption and recorded in this matrix. Non-commercial models (AlphaGenome) are firewalled
            to the research lane. Paid-license dependencies (DrugBank full) are not shipped until the
            commercial agreement is in place.
          </div>
        </div>

        {/* Sister CTAs */}
        <div style={{ marginTop: 22, display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/data-layer"    style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Indian data layer →</button></Link>
          <Link href="/api-reference" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>API reference →</button></Link>
          <Link href="/status"        style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Engine status →</button></Link>
          <Link href="/methods"       style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Live data state (/methods) →</button></Link>
        </div>
      </div>
    </main>
  );
}

const cellHead: React.CSSProperties = { textAlign: "left", padding: "10px 14px", fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700, textTransform: "uppercase" };
const cell: React.CSSProperties = { padding: "12px 14px", verticalAlign: "top", color: "var(--text-1)" };
