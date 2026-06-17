"use client";

import Link from "next/link";
import { useState } from "react";
import { exportIndoVarReportPdf, VariantInterpretResponse } from "@/lib/exportIndoVarReportPdf";

// /indovar — focused commercial product page per indovar_prd.md.
// The killer demo (§4): paste variants, get live reclassification card.
// "You were about to report these as VUS — they're benign in Indians."

const PRESET_DEMO = `# Paste rsIDs (one per line) OR
# chrom,pos,ref,alt[,existing_call] rows
rs183130634
rs61750899
rs2031920
rs2241880
rs334`;

interface VariantResult {
  chrom: string; pos: number; ref: string; alt: string; rsid: string | null;
  gene: string | null; consequence: string | null;
  af_india: number | null; af_gnomad: number | null; af_gnomad_sas: number | null;
  functional_score: number | null; functional_score_status: string;
  existing_call: string | null; clinvar_status: string | null;
  acmg_classification: string; confidence: string;
  criteria_triggered: string[]; reasoning: string;
  reclassified: boolean; indovar_note: string | null; pmid: string | null;
}

function parseInput(text: string): Array<{ chrom: string; pos: number; ref: string; alt: string; rsid?: string; existing_call?: string }> {
  const rows: Array<{ chrom: string; pos: number; ref: string; alt: string; rsid?: string; existing_call?: string }> = [];
  for (const line of text.split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    if (/^rs\d+/i.test(t)) {
      rows.push({ chrom: "", pos: 0, ref: "", alt: "", rsid: t });
      continue;
    }
    const parts = t.split(/[,\t]/).map((p) => p.trim());
    if (parts.length >= 4) {
      rows.push({
        chrom: parts[0], pos: parseInt(parts[1], 10) || 0,
        ref: parts[2], alt: parts[3],
        existing_call: parts[4] || undefined,
      });
    }
  }
  return rows;
}

const classColor = (cls: string): string => {
  if (cls.includes("Pathogenic")) return "var(--red)";
  if (cls.includes("Likely Pathogenic")) return "var(--saffron)";
  if (cls.includes("Benign") || cls.includes("RECLASSIFIED")) return "var(--green)";
  if (cls.includes("Drug response")) return "var(--teal)";
  if (cls.includes("Uncertain")) return "var(--amber)";
  return "var(--text-2)";
};

export default function IndoVarPage() {
  const [input, setInput] = useState(PRESET_DEMO);
  const [labName, setLabName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VariantInterpretResponse | null>(null);

  const runDemo = async () => {
    setLoading(true); setError(null); setResult(null);
    try {
      const variants = parseInput(input);
      if (variants.length === 0) throw new Error("Add at least one variant (rsID or chrom,pos,ref,alt)");
      const r = await fetch("/api/variant/interpret", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variants, lab_context: { name: labName } }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `Error ${r.status}`);
      setResult(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">IndoVar</span>
            <span className="badge badge-teal">ACMG/AMP-framed</span>
            <span className="badge badge-green">Frozen models · zero training</span>
          </div>
          <h1 style={{ fontSize: 42, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 18, maxWidth: 940 }}>
            Western variant databases misclassify Indian variants.{" "}
            <span className="gradient-text-india">IndoVar fixes it.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 16, lineHeight: 1.6, maxWidth: 820, marginBottom: 26 }}>
            32% of Indian variants are absent from global datasets. A variant common and benign in Indians
            looks novel to gnomAD — your lab reports it as VUS. IndoVar re-interprets any variant list using
            Indian population frequencies plus frozen foundation-model scores, framed by ACMG/AMP rules.
            <strong> Turn "uncertain" into "answered" for Indian patients.</strong>
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <a href="#killer-demo" style={{ textDecoration: "none" }}>
              <button className="btn-primary" style={{ padding: "12px 22px", fontSize: 15 }}>
                Try the killer demo →
              </button>
            </a>
            <Link href="/pilot" style={{ textDecoration: "none" }}>
              <button className="btn-ghost" style={{ padding: "12px 22px", fontSize: 15 }}>
                Start a lab pilot
              </button>
            </Link>
          </div>
        </div>

        {/* The problem */}
        <section style={{ marginBottom: 36 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 6 }}>
            The VUS problem nobody is solving
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-3)", marginBottom: 18, maxWidth: 820 }}>
            Diagnostic labs interpret variants using gnomAD + ClinVar — both ~85-90% non-Indian. The result
            is a specific, repeating failure pattern that hits every Indian panel.
          </p>
          <div className="card" style={{ padding: 4 }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                {[
                  { stat: "32%",   meaning: "of Indian variants are absent from gnomAD — they look novel/rare and get over-called as VUS" },
                  { stat: "85-90%", meaning: "of gnomAD samples are non-Indian, so the reference baseline doesn't reflect Indian biology" },
                  { stat: "1 in 3", meaning: "lab-reported VUS in an Indian panel may be a common Indian polymorphism — likely benign by ACMG BS1" },
                  { stat: "0",     meaning: "Indian variant-interpretation tools currently use Indian frequencies as the baseline" },
                ].map((row, i, arr) => (
                  <tr key={row.stat} style={{ borderBottom: i < arr.length - 1 ? "1px solid var(--border)" : "none" }}>
                    <td style={{ padding: "18px 22px", width: 140, verticalAlign: "top" }}>
                      <div style={{ fontSize: 30, fontWeight: 900, color: "var(--saffron)", lineHeight: 1 }}>
                        {row.stat}
                      </div>
                    </td>
                    <td style={{ padding: "18px 22px 18px 0", color: "var(--text-1)", fontSize: 14.5, lineHeight: 1.6 }}>
                      {row.meaning}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* The killer demo */}
        <section id="killer-demo" style={{ marginBottom: 36 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 6 }}>The killer demo</h2>
          <p style={{ fontSize: 14, color: "var(--text-3)", marginBottom: 16, maxWidth: 820 }}>
            Paste a real VUS list. Watch IndoVar reclassify the Indian polymorphisms in under a second.
            The preset below is a curated set that demonstrates exactly the reclassification logic — three
            of the entries get rescued from VUS to Likely Benign.
          </p>

          <div className="card" style={{ padding: 20, marginBottom: 20 }}>
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginBottom: 12 }}>
              <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
                VARIANT INPUT (rsID or chrom,pos,ref,alt)
                <textarea className="input-bio" value={input} onChange={(e) => setInput(e.target.value)}
                  style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontSize: 12.5, minHeight: 130, fontFamily: "monospace" }} />
              </label>
              <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
                LAB NAME (optional, printed on report)
                <input className="input-bio" value={labName} onChange={(e) => setLabName(e.target.value)}
                  placeholder="e.g. MedGenome · Mapmygenome · Tata 1mg Labs"
                  style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} />
              </label>
            </div>
            <button className="btn-primary" onClick={runDemo} disabled={loading}
              style={{ padding: "10px 22px", fontSize: 14 }}>
              {loading ? "Interpreting…" : "Run IndoVar interpretation →"}
            </button>
            {error && <div style={{ color: "var(--red)", fontSize: 13, marginTop: 10 }}>{error}</div>}
          </div>

          {result && (
            <>
              {/* Summary */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 18 }}>
                <div className="metric-card">
                  <div style={{ fontSize: 28, fontWeight: 900, color: "var(--teal)" }}>{result.variants_total}</div>
                  <div className="section-label" style={{ marginTop: 4 }}>Variants</div>
                </div>
                <div className="metric-card">
                  <div style={{ fontSize: 28, fontWeight: 900, color: "var(--saffron)" }}>{result.variants_reclassified}</div>
                  <div className="section-label" style={{ marginTop: 4 }}>Reclassified</div>
                </div>
                <div className="metric-card">
                  <div style={{ fontSize: 28, fontWeight: 900, color: "var(--green)" }}>
                    {(result.reclassification_rate * 100).toFixed(0)}%
                  </div>
                  <div className="section-label" style={{ marginTop: 4 }}>Rate</div>
                </div>
                <div className="metric-card">
                  <div style={{ fontSize: 28, fontWeight: 900, color: "var(--purple)" }}>{result.latency_ms}</div>
                  <div className="section-label" style={{ marginTop: 4 }}>ms</div>
                </div>
                <div className="metric-card">
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)", marginTop: 6, fontFamily: "monospace" }}>
                    v{result.api_version}
                  </div>
                  <div className="section-label" style={{ marginTop: 4 }}>{result.acmg_framework_version}</div>
                </div>
              </div>

              {/* The big reclassification banner — front and center */}
              {result.variants_reclassified > 0 && (
                <div className="card" style={{ padding: 20, marginBottom: 18, borderColor: "var(--green)", borderWidth: 2 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "var(--green)", letterSpacing: "0.06em", marginBottom: 8 }}>
                    THE WHOLE PITCH IN ONE LINE
                  </div>
                  <div style={{ fontSize: 18, color: "var(--text-1)", fontWeight: 700 }}>
                    {result.variants_reclassified} of your {result.variants_total} variants are common Indian polymorphisms —{" "}
                    <span style={{ color: "var(--green)" }}>Likely Benign by ACMG BS1</span>. Your Western pipeline would have reported them as Uncertain.
                  </div>
                </div>
              )}

              {/* Per-variant results */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 18 }}>
                {(result.results as VariantResult[]).map((v, i) => (
                  <div key={i} className="card" style={{ padding: 16, borderLeft: `4px solid ${classColor(v.acmg_classification)}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 8 }}>
                      <div>
                        <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-1)", display: "flex", gap: 8, alignItems: "baseline" }}>
                          {v.rsid || `${v.chrom}:${v.pos} ${v.ref}>${v.alt}`}
                          {v.gene && <span style={{ fontSize: 12, color: "var(--text-3)", fontWeight: 500 }}>· {v.gene}</span>}
                          {v.consequence && <span style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "monospace" }}>({v.consequence})</span>}
                        </div>
                        {v.existing_call && (
                          <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 2 }}>
                            Your existing call: <strong>{v.existing_call}</strong>
                          </div>
                        )}
                      </div>
                      <div style={{
                        padding: "5px 12px", borderRadius: 99, fontSize: 12, fontWeight: 700,
                        color: classColor(v.acmg_classification),
                        border: `1.5px solid ${classColor(v.acmg_classification)}`,
                      }}>
                        {v.acmg_classification.split(" — ")[0]}
                      </div>
                    </div>

                    {(v.af_india !== null) && (
                      <div style={{ display: "flex", gap: 14, fontSize: 12, color: "var(--text-2)", marginBottom: 6, flexWrap: "wrap" }}>
                        <div><span style={{ color: "var(--saffron)", fontWeight: 700 }}>India</span> {((v.af_india || 0) * 100).toFixed(2)}%</div>
                        <div><span style={{ color: "var(--text-3)" }}>gnomAD</span> {((v.af_gnomad || 0) * 100).toFixed(2)}%</div>
                        {v.af_gnomad_sas !== null && <div><span style={{ color: "var(--text-3)" }}>gnomAD SAS</span> {((v.af_gnomad_sas || 0) * 100).toFixed(2)}%</div>}
                        {v.clinvar_status && <div><span style={{ color: "var(--text-3)" }}>ClinVar</span> {v.clinvar_status}</div>}
                      </div>
                    )}

                    {v.criteria_triggered.length > 0 && (
                      <div style={{ display: "flex", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
                        {v.criteria_triggered.map((c, j) => (
                          <span key={j} style={{ fontSize: 10.5, padding: "2px 8px", borderRadius: 99, background: "var(--teal-dim)", color: "var(--teal)", fontWeight: 700 }}>
                            {c}
                          </span>
                        ))}
                      </div>
                    )}

                    {v.indovar_note && (
                      <div style={{ fontSize: 13, color: "var(--text-1)", lineHeight: 1.55, marginBottom: 4 }}>
                        {v.indovar_note}
                      </div>
                    )}
                    <div style={{ fontSize: 11, color: "var(--text-3)", lineHeight: 1.55 }}>{v.reasoning}</div>
                    {v.pmid && (
                      <div style={{ fontSize: 11, color: "var(--teal)", marginTop: 4, fontFamily: "monospace" }}>
                        PMID {v.pmid}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: "var(--text-3)" }}>
                  request_id <span style={{ fontFamily: "monospace" }}>{result.request_id}</span> ·
                  audit_log_id <span style={{ fontFamily: "monospace" }}>{result.audit_log_id}</span> ·
                  framework {result.acmg_framework_version}
                </div>
                <button className="btn-primary" onClick={() => exportIndoVarReportPdf(result, labName)} style={{ padding: "8px 16px", fontSize: 13 }}>
                  ↓ Download lab-ready PDF report
                </button>
              </div>
            </>
          )}
        </section>

        {/* How it works */}
        <section style={{ marginBottom: 36 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 18 }}>How it works (no training, zero GPU bill)</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 }}>
            {[
              { n: 1, title: "Indian frequency annotation",  body: "IndiGen + IGVDB lookup per variant, by subpopulation where available." },
              { n: 2, title: "Frozen foundation-model score", body: "Evo 2 (open) for functional impact, ESM-2 (MIT) for missense protein effect — both frozen, no training cost. [Phase 2]" },
              { n: 3, title: "ACMG-framed reclassification",  body: "Combines (a) Indian frequency, (b) functional score, (c) existing ClinVar/gnomAD — flags BS1, PM2, PP3, BP4." },
              { n: 4, title: "Grounded lab-ready report",     body: "Every call cites its evidence. Audit-logged. Exportable as PDF + JSON. Available via API." },
            ].map((step) => (
              <div key={step.n} className="card" style={{ padding: 18 }}>
                <div style={{
                  width: 32, height: 32, borderRadius: 16, background: "var(--saffron)", color: "#FFF",
                  display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 14, marginBottom: 10,
                }}>{step.n}</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>{step.title}</div>
                <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>{step.body}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Buyer personas */}
        <section style={{ marginBottom: 36 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 18 }}>Who it&apos;s for</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
            {[
              { icon: "🧪", title: "Diagnostic labs (primary)",
                body: "Cut your VUS rate on Indian panels. Per-sample API or batch CSV. MedGenome · Mapmygenome · Tata 1mg · regional pathology labs.",
                tag: "Per-sample API · revenue wedge" },
              { icon: "💊", title: "Pharma & CROs",
                body: "Indian trial cohort variant interpretation. Stratify enrolment by reclassified pathogenic vs benign. Target validation for Indian markets.",
                tag: "Per-project pricing" },
              { icon: "🏥", title: "Hospitals with in-house genomics",
                body: "Apollo, AIIMS, PGIMER, CMC clinical genomics services. Embed IndoVar into the variant scientist&apos;s workflow.",
                tag: "Embed via API" },
            ].map((p) => (
              <div key={p.title} className="card" style={{ padding: 18 }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>{p.icon}</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>{p.title}</div>
                <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 10 }}>{p.body}</div>
                <span style={{ fontSize: 11, color: "var(--saffron)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700 }}>
                  {p.tag}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Why trustworthy */}
        <section style={{ marginBottom: 36 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 18 }}>Why it&apos;s trustworthy</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
            {[
              { title: "ACMG/AMP-framed",     body: "Decision support inside the standard variant-scientist framework — not an autonomous clinical call." },
              { title: "Frozen models",        body: "Evo 2, ESM-2 — frozen, open, commercially clean. No training cost. No license risk." },
              { title: "IndiGen-grounded",     body: "Variant frequencies from CSIR-IGIB IndiGen. Commercial licensing transparently disclosed at /data-layer." },
              { title: "Audit-logged",         body: "Every interpretation has a request_id + audit_log_id. 365-day server-side retention." },
              { title: "Grounding contract",   body: "Model cannot name an entity outside graph result rows. No row, no claim." },
              { title: "Honest hypothesis-only", body: "Until cohort validation, all calls are decision support. Validation cohort recruitment open at /for-labs Track 1." },
            ].map((t) => (
              <div key={t.title} style={{ padding: 16, background: "var(--surface-2)", borderRadius: 10, border: "1px solid var(--border)" }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--teal)", marginBottom: 4 }}>{t.title}</div>
                <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55 }}>{t.body}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Commercial tiers */}
        <section style={{ marginBottom: 36 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 6 }}>Use it</h2>
          <p style={{ fontSize: 14, color: "var(--text-3)", marginBottom: 18, maxWidth: 820 }}>
            Three ways to deploy. The Lab API tier is the cleanest first revenue per PRD §7.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 }}>
            <div className="card" style={{ padding: 20 }}>
              <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700, marginBottom: 6 }}>SELF-SERVE</div>
              <div style={{ fontSize: 17, fontWeight: 700, color: "var(--text-1)", marginBottom: 8 }}>Single-variant lookup</div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 12 }}>
                Free. Open the killer demo above. Paste an rsID. See the reclassification. No login.
              </div>
              <a href="#killer-demo" style={{ textDecoration: "none" }}>
                <button className="btn-ghost" style={{ padding: "8px 14px", fontSize: 13, width: "100%" }}>Try it ↑</button>
              </a>
            </div>

            <div className="card" style={{ padding: 20, borderColor: "var(--saffron)", borderWidth: 2 }}>
              <div style={{ fontSize: 11, color: "var(--saffron)", letterSpacing: "0.06em", fontWeight: 800, marginBottom: 6 }}>LAB API · revenue wedge</div>
              <div style={{ fontSize: 17, fontWeight: 700, color: "var(--text-1)", marginBottom: 8 }}>Per-sample interpretation</div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 12 }}>
                For diagnostic labs running NGS panels. Per-sample API or batch CSV/VCF upload. Cut your VUS rate.
              </div>
              <Link href="/pilot" style={{ textDecoration: "none" }}>
                <button className="btn-primary" style={{ padding: "8px 14px", fontSize: 13, width: "100%" }}>Start a lab pilot →</button>
              </Link>
            </div>

            <div className="card" style={{ padding: 20 }}>
              <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700, marginBottom: 6 }}>PHARMA</div>
              <div style={{ fontSize: 17, fontWeight: 700, color: "var(--text-1)", marginBottom: 8 }}>Per-project interpretation</div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 12 }}>
                Indian trial cohort variant interpretation. Target validation. Higher deal value, longer cycle.
              </div>
              <Link href="/pilot" style={{ textDecoration: "none" }}>
                <button className="btn-ghost" style={{ padding: "8px 14px", fontSize: 13, width: "100%" }}>Talk to us →</button>
              </Link>
            </div>
          </div>
        </section>

        {/* Trust documentation */}
        <section style={{ marginTop: 30 }}>
          <div className="section-label" style={{ marginBottom: 12 }}>Trust documentation</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            {[
              { href: "/api-reference", title: "API reference",       desc: "Endpoints · request/response schema · examples." },
              { href: "/licensing",     title: "Dependency licensing", desc: "Evo 2 (open) · ESM-2 (MIT) · NetMHCpan firewalled · disclosure-first." },
              { href: "/data-layer",    title: "Indian data layer",    desc: "IndiGen commercial licensing status disclosed openly." },
              { href: "/status",        title: "Engine status",        desc: "Live SLA · audit-log policy · grounding-contract enforcement." },
              { href: "/methods",       title: "Live data state",      desc: "Graph counts straight from /api/stats." },
            ].map((t) => (
              <Link key={t.href} href={t.href} style={{ textDecoration: "none" }}>
                <div style={{ padding: 16, background: "var(--surface-2)", borderRadius: 10, border: "1px solid var(--border)", height: "100%" }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>
                    {t.title} <span style={{ fontSize: 10, color: "var(--text-3)" }}>↗</span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55 }}>{t.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <div style={{ marginTop: 24, fontSize: 11, color: "var(--text-3)", textAlign: "center" }}>
          Decision support within the ACMG/AMP framework, not an autonomous clinical call. v1.0.0 · ACMG/AMP-2015.
        </div>
      </div>
    </main>
  );
}
