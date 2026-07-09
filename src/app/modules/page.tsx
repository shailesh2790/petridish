"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

// /modules — the canonical exploration surface for all PetriDish modules.
// IndoPGx is the spearhead (PRD §3); the rest are reframed as "proof the
// engine generalizes." This page makes that breadth navigable instead of
// hiding it behind an auto-closing dropdown.

interface ModuleEntry {
  href: string;
  label: string;
  india?: boolean;
  hot?: boolean;
  group: "Flagship India modules" | "Onco / repurpose" | "Patient / vision" | "Reasoning / search" | "Reference";
  sub: string;
}

const MODULES: ModuleEntry[] = [
  // Flagship India modules
  { href: "/autocure",       label: "AutoCure",        india: true, hot: true, group: "Flagship India modules",
    sub: "Pathway-mechanism therapeutic rationale + Ayurvedic contraindication safety. 6 immune pathways × 19 modern drugs × 12 Ayurvedic compounds." },
  { href: "/tb-differential",label: "TB Differential", india: true, hot: true, group: "Flagship India modules",
    sub: "Safety gate before any autoimmune scoring. Implements tb_diff.md v1.0 — refuses to give a score until TB is excluded." },
  { href: "/autoimmune",     label: "IndiaAuto",       india: true, hot: true, group: "Flagship India modules",
    sub: "Autoimmune intelligence. HLA atlas + 8 disease cards + 30 Ayurvedic immuno overlays." },
  { href: "/ayurbridge",     label: "AyurBridge",      india: true, hot: true, group: "Flagship India modules",
    sub: "Phytochemical safety brief PDF. CDSCO / AYUSH ministry / hospital P&T-ready." },
  { href: "/epionco",        label: "EpiOnco",         india: true, hot: true, group: "Flagship India modules",
    sub: "Tumour Ability Score with India epigenetic delta. 50 curated epifactors + 3 documented India signatures." },
  { href: "/protein-atlas",  label: "Protein Atlas",   india: true, hot: true, group: "Flagship India modules",
    sub: "Autoimmunity as protein recognition. HLA × autoantigen × molecular mimicry × 5 open research wedges. Pharma autoimmune-pipeline & immunopeptidomics partnership surface." },
  { href: "/indovar",        label: "IndoVar",         india: true, hot: true, group: "Flagship India modules",
    sub: "India-calibrated variant interpretation. ACMG/AMP framework + IndiGen frequencies + frozen foundation models. Reclassifies VUS to Likely Benign when common in Indians. Diagnostic lab revenue wedge." },
  { href: "/trigger-map",    label: "Trigger Map",     india: true, hot: true, group: "Flagship India modules",
    sub: "India Autoimmune Trigger Map. Pick HLA + infection → ranked pathogen-peptide → self-peptide mimicry candidates. Dengue · CHIKV · Strep · TB · Typhoid · EBV. The in-silico flagship; bioRxiv preprint candidate." },
  { href: "/autoimmune-risk", label: "Autoimmune Risk Panel", india: true, hot: true, group: "Flagship India modules",
    sub: "Clinical Decision Support for Rheumatology. HLA Imputation + India-calibrated PRS scaffold. Compress the 4-year diagnostic delay. Phase 1 live; Phase 2 SNP2HLA + PRS-CSx (~3-5 weeks)." },
  { href: "/cobranded",      label: "Co-Branded Lab Report", india: true, hot: true, group: "Flagship India modules",
    sub: "THE GTM sales artifact. POST a diplotype → receive a 6-section lab-branded PDF (header · result · India calibration · dosing · rationale · caveats). Free 90-day trial offer with walk-away clause." },
  { href: "/indog6pd",       label: "IndoG6PD", india: true, hot: true, group: "Flagship India modules",
    sub: "Protein-Language-Model risk scoring for Indian G6PD variants. G6PD Orissa (97.9% tribal Odisha) + primaquine/tafenoquine safety layer. Phase 1 curated; Phase 1b live ESM1b inference plugs into same contract." },
  { href: "/report-reader",  label: "Genomic Report Reader", india: true, hot: true, group: "Flagship India modules",
    sub: "Upload VCF · 23andMe raw · CSV → per-gene PGx safety findings + consolidated PDF. 12 gene families indexed (CYP2C19, NUDT15, TPMT, G6PD, CYP2D6, CYP2C9, VKORC1, HLA-B*57:01, DPYD, SLCO1B1, MTHFR, ABCB1). The 'upload a file' workflow doctors expect." },

  // Onco / repurpose
  { href: "/oncorepurpose",  label: "OncoRepurpose",   hot: true, group: "Onco / repurpose",
    sub: "Cancer-specific drug repurposing candidates with pathway reasoning." },
  { href: "/repurpose",      label: "Repurpose",       group: "Onco / repurpose",
    sub: "General drug repurposing engine across the knowledge graph." },
  { href: "/pedonco",        label: "PediOncoPGx",     india: true, hot: true, group: "Onco / repurpose",
    sub: "Pediatric oncology pharmacogenomics. NUDT15-aware thiopurine dosing." },
  { href: "/blastprofiler",  label: "BlastProfiler",   hot: true, group: "Onco / repurpose",
    sub: "Leukemia subtype profiler — B-ALL / T-ALL / AML." },

  // Patient / vision
  { href: "/twin",           label: "Twin",            group: "Patient / vision",
    sub: "Patient digital twin profile — clinical phenotype + variants + medications." },
  { href: "/vision",         label: "Vision",          group: "Patient / vision",
    sub: "Medical image analysis." },
  { href: "/rare",           label: "Rare Disease",    hot: true, group: "Patient / vision",
    sub: "Indian rare disease workup with HPO phenotype matching." },

  // Reasoning / search
  { href: "/query",          label: "Query",           group: "Reasoning / search",
    sub: "Free-form graph-grounded query. Llama 3.3 writes Cypher; entities bound to result rows." },
  { href: "/hypothesis",     label: "Hypothesis",      group: "Reasoning / search",
    sub: "Hypothesis generation over the graph." },
  { href: "/synergy",        label: "Synergy",         group: "Reasoning / search",
    sub: "Drug-drug synergy + interaction reasoning." },
  { href: "/search",         label: "Search",          group: "Reasoning / search",
    sub: "Graph search across nodes and relationships." },
  { href: "/batch",          label: "Batch",           group: "Reasoning / search",
    sub: "Batch processing for cohort-scale queries." },

  // Reference
  { href: "/herbcheck",      label: "HerbCheck",       india: true, hot: true, group: "Reference",
    sub: "Live herb-drug interaction check. 24 phytochemicals × 8 CYPs · 192 MAMMAL DTI predictions." },
  { href: "/validate",       label: "Ayurveda",        india: true, group: "Reference",
    sub: "Classical Ayurvedic formulation validation against published mechanism + IMPPAT phytochemistry." },
  { href: "/pgx",            label: "PGx panel",       india: true, hot: true, group: "Reference",
    sub: "Full 61-variant technical drill-down panel. Sister to the /indopgx product page." },
  { href: "/pgx-api",        label: "PGx API docs",    india: true, hot: true, group: "Reference",
    sub: "API reference for IndoPGx /pgx/check (sub-200ms safety endpoint)." },
  { href: "/pharmacogenomics",label: "PGx overview",   india: true, group: "Reference",
    sub: "Pharmacogenomics landing." },
  { href: "/api-docs",       label: "API",             group: "Reference",
    sub: "All endpoints across all modules." },
  { href: "/api-reference",  label: "API reference",   india: true, hot: true, group: "Reference",
    sub: "IndoPGx /pgx/check + /pgx/batch_csv full schema, examples, rate limits." },
  { href: "/licensing",      label: "Licensing",       hot: true, group: "Reference",
    sub: "Dependency licensing decision matrix · non-commercial firewall · pending licenses disclosed." },
  { href: "/data-layer",     label: "Indian data layer", india: true, hot: true, group: "Reference",
    sub: "The moat · IndiGen / IGVDB / DATRI / GenomeAsia status · pending CSIR-IGIB commercial licensing." },
  { href: "/status",         label: "Status & SLA",    hot: true, group: "Reference",
    sub: "Live engine status · API version · SLA targets · audit-log policy · grounding contract." },
  { href: "/graph",          label: "Graph",           group: "Reference",
    sub: "Knowledge graph visualisation — 90,650 nodes · 4.4M relationships." },
  { href: "/alerts",         label: "Alerts",          group: "Reference",
    sub: "Patient alerts feed." },
];

const GROUP_ORDER: ModuleEntry["group"][] = [
  "Flagship India modules",
  "Onco / repurpose",
  "Patient / vision",
  "Reasoning / search",
  "Reference",
];

const GROUP_DESCRIPTIONS: Record<ModuleEntry["group"], string> = {
  "Flagship India modules": "The proof points behind the spearhead. Each runs on the same graph + grounding contract as IndoPGx.",
  "Onco / repurpose":       "Cancer-specific reasoning. PediOncoPGx is the India-first wedge here.",
  "Patient / vision":       "Patient-level surfaces — twin, image, rare-disease workup.",
  "Reasoning / search":     "The engine's general-purpose interfaces — Cypher-grounded query, hypothesis, synergy.",
  "Reference":              "Drill-downs, APIs, graph state. The /methods discipline lives here.",
};

export default function ModulesPage() {
  const [filter, setFilter] = useState("");

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return MODULES;
    return MODULES.filter((m) =>
      m.label.toLowerCase().includes(q) || m.sub.toLowerCase().includes(q) || m.group.toLowerCase().includes(q)
    );
  }, [filter]);

  const counts = {
    total:  MODULES.length,
    india:  MODULES.filter((m) => m.india).length,
    hot:    MODULES.filter((m) => m.hot).length,
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-teal">Platform · {counts.total} modules</span>
            <span className="badge badge-saffron">{counts.india} India-specific</span>
          </div>
          <h1 style={{ fontSize: 36, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.15, marginBottom: 12 }}>
            <span style={{ color: "var(--text-1)" }}>Proof the engine </span>
            <span className="gradient-text-india">generalizes</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 820 }}>
            <Link href="/indopgx" style={{ color: "var(--saffron)", fontWeight: 700 }}>IndoPGx</Link> is the
            spearhead — present harm, clear payer, fast validation path. Every module below runs on the
            identical graph + grounding contract. They demonstrate the platform leverage, and each is
            independently demoable.
          </p>
        </div>

        {/* Spearhead reminder card */}
        <div className="card" style={{ padding: 18, marginBottom: 24, borderColor: "var(--saffron)", borderWidth: 2 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
            <div>
              <div style={{ fontSize: 11, color: "var(--saffron)", letterSpacing: "0.06em", fontWeight: 800, marginBottom: 4 }}>
                THE SPEARHEAD
              </div>
              <div style={{ fontSize: 17, fontWeight: 700, color: "var(--text-1)" }}>
                IndoPGx — Indian pharmacogenomics dosing safety
              </div>
              <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 4, maxWidth: 700 }}>
                Variant in, CPIC-graded guidance out, under 200 ms. Start here if you're a lab, hospital,
                or pharma BD.
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Link href="/indopgx" style={{ textDecoration: "none" }}>
                <button className="btn-primary" style={{ padding: "8px 16px", fontSize: 13 }}>Open IndoPGx →</button>
              </Link>
              <Link href="/pilot" style={{ textDecoration: "none" }}>
                <button className="btn-ghost" style={{ padding: "8px 16px", fontSize: 13 }}>Start a pilot</button>
              </Link>
            </div>
          </div>
        </div>

        {/* Filter */}
        <div style={{ display: "flex", gap: 12, marginBottom: 22, alignItems: "center", flexWrap: "wrap" }}>
          <input
            className="input-bio"
            placeholder={`Filter ${counts.total} modules — try "ayurvedic", "oncology", "validation"`}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            style={{ flex: 1, minWidth: 280, padding: "10px 14px", fontSize: 14 }}
          />
          {filter && (
            <button onClick={() => setFilter("")} className="btn-ghost" style={{ padding: "8px 14px", fontSize: 12 }}>
              Clear ({filtered.length})
            </button>
          )}
        </div>

        {/* Module groups */}
        {GROUP_ORDER.map((group) => {
          const items = filtered.filter((m) => m.group === group);
          if (items.length === 0) return null;
          return (
            <section key={group} style={{ marginBottom: 36 }}>
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 4 }}>
                  <h2 style={{ fontSize: 18, fontWeight: 800, color: "var(--text-1)", margin: 0 }}>
                    {group}
                  </h2>
                  <span style={{ fontSize: 12, color: "var(--text-3)" }}>{items.length}</span>
                </div>
                <div style={{ fontSize: 13, color: "var(--text-3)", lineHeight: 1.55 }}>
                  {GROUP_DESCRIPTIONS[group]}
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: 12 }}>
                {items.map((m) => (
                  <Link key={m.href} href={m.href} style={{ textDecoration: "none" }}>
                    <div className="card" style={{ padding: 16, height: "100%", cursor: "pointer" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                        <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-1)" }}>{m.label}</div>
                        <div style={{ display: "flex", gap: 4 }}>
                          {m.india && (
                            <span style={{ fontSize: 9.5, padding: "2px 7px", borderRadius: 99, background: "var(--saffron-dim)", color: "var(--saffron)", fontWeight: 700, letterSpacing: "0.04em" }}>
                              INDIA
                            </span>
                          )}
                          {m.hot && (
                            <span style={{ fontSize: 9.5, padding: "2px 7px", borderRadius: 99, background: "var(--cyan-dim)", color: "var(--cyan)", fontWeight: 700, letterSpacing: "0.04em" }}>
                              HOT
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 8 }}>
                        {m.sub}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "monospace" }}>
                        {m.href} →
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}

        {filtered.length === 0 && (
          <div className="card" style={{ padding: 30, textAlign: "center" }}>
            <div style={{ fontSize: 15, color: "var(--text-2)" }}>
              No modules match <em>"{filter}"</em>.
            </div>
            <button onClick={() => setFilter("")} className="btn-ghost" style={{ padding: "8px 16px", fontSize: 13, marginTop: 14 }}>
              Clear filter
            </button>
          </div>
        )}

        {/* Footer CTAs */}
        <div style={{ marginTop: 30, padding: 22, background: "var(--surface-2)", borderRadius: 14, border: "1px solid var(--border)" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-1)", marginBottom: 4 }}>Not sure where to start?</div>
              <div style={{ fontSize: 13, color: "var(--text-2)" }}>The 5-minute walkthrough covers four real Indian clinical wedges.</div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link href="/demo" style={{ textDecoration: "none" }}>
                <button className="btn-primary" style={{ padding: "10px 16px", fontSize: 13 }}>Take the demo →</button>
              </Link>
              <Link href="/methods" style={{ textDecoration: "none" }}>
                <button className="btn-ghost" style={{ padding: "10px 16px", fontSize: 13 }}>See live data state</button>
              </Link>
              <Link href="/for-labs" style={{ textDecoration: "none" }}>
                <button className="btn-ghost" style={{ padding: "10px 16px", fontSize: 13 }}>Collaborate</button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
