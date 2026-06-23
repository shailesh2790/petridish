"use client";

import Link from "next/link";
import { useState } from "react";
import { exportCobrandedReportPdf, CobrandedReportResponse } from "@/lib/exportCobrandedReportPdf";

// /cobranded — Co-Branded Lab Report Generator
// THE artifact per petridishgtm.md §4 — the 6-section sales demo.

const GENE_DRUG_PRESETS = [
  { gene: "CYP2C19", drug: "clopidogrel", diplotype: "*2/*2", indication: "post-PCI antiplatelet", label: "CYP2C19 *2/*2 + clopidogrel (Track A wedge)" },
  { gene: "CYP2C19", drug: "clopidogrel", diplotype: "*1/*2", indication: "post-PCI antiplatelet", label: "CYP2C19 *1/*2 + clopidogrel (heterozygous)" },
  { gene: "CYP2C19", drug: "clopidogrel", diplotype: "*1/*17", indication: "post-PCI antiplatelet", label: "CYP2C19 *1/*17 + clopidogrel (rapid)" },
  { gene: "NUDT15", drug: "6-mercaptopurine", diplotype: "*1/*3", indication: "B-ALL maintenance", label: "NUDT15 *1/*3 + 6-MP (pediatric ALL, Phase 2)" },
  { gene: "TPMT", drug: "azathioprine", diplotype: "*1/*3C", indication: "IBD maintenance", label: "TPMT *1/*3C + azathioprine (IBD)" },
  { gene: "G6PD", drug: "primaquine", diplotype: "Mediterranean", indication: "malaria treatment", label: "G6PD Mediterranean + primaquine (deficient)" },
  { gene: "CYP2D6", drug: "codeine", diplotype: "*10/*10", indication: "post-operative analgesia", label: "CYP2D6 *10/*10 + codeine (S Asian)" },
  { gene: "CYP2C9", drug: "warfarin", diplotype: "*1/*3", indication: "AFib anticoagulation", label: "CYP2C9 *1/*3 + warfarin" },
];

const severityColor = (s: string) => {
  if (s === "HIGH") return "var(--red)";
  if (s === "MODERATE") return "var(--saffron)";
  if (s === "INFO") return "var(--teal)";
  return "var(--text-2)";
};

export default function CobrandedReportPage() {
  const [labName, setLabName] = useState("Demo Diagnostic Labs");
  const [labId, setLabId] = useState("DEMO_001");
  const [labLogoUrl, setLabLogoUrl] = useState("");
  const [labContactEmail, setLabContactEmail] = useState("");

  const [gene, setGene] = useState("CYP2C19");
  const [diplotype, setDiplotype] = useState("*2/*2");
  const [drug, setDrug] = useState("clopidogrel");
  const [ageBand, setAgeBand] = useState("45-65");
  const [indication, setIndication] = useState("post-PCI antiplatelet");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<CobrandedReportResponse | null>(null);

  const generate = async () => {
    setLoading(true); setError(null); setReport(null);
    try {
      const r = await fetch("/api/cobranded/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gene, diplotype, drug,
          patient_age_band: ageBand || null,
          indication: indication || null,
          lab_id: labId,
          lab_name: labName || null,
          lab_logo_url: labLogoUrl || null,
          lab_contact_email: labContactEmail || null,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `Error ${r.status}`);
      setReport(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(false);
    }
  };

  const applyPreset = (p: typeof GENE_DRUG_PRESETS[0]) => {
    setGene(p.gene); setDrug(p.drug); setDiplotype(p.diplotype); setIndication(p.indication);
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">Co-Branded Lab Report</span>
            <span className="badge badge-teal">Free 90-day trial · walk-away clause</span>
            <span className="badge badge-green">Sub-200ms · audit-logged · CPIC-graded</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 16 }}>
            <span style={{ color: "var(--text-1)" }}>Your lab&apos;s logo. </span>
            <span className="gradient-text-india">India-calibrated</span>
            <span style={{ color: "var(--text-1)" }}> dosing report.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 16, lineHeight: 1.6, maxWidth: 880 }}>
            A diagnostic lab POSTs a genotype to the IndoPGx API and receives a clinician-ready, CPIC-graded,
            India-allele-frequency-calibrated PDF carrying the lab&apos;s logo. <strong>This is the artifact.</strong>{" "}
            Section 3 — the India calibration panel showing IndiGen frequency vs gnomAD SAS vs gnomAD global —
            is the differentiator no other Indian PGx tool ships.
          </p>
          <p style={{ color: "var(--text-3)", fontSize: 13, marginTop: 10, maxWidth: 880, lineHeight: 1.6 }}>
            <strong>The trial wrapper:</strong> Free 90-day API trial. Lab co-brands the PDF output.
            If it doesn&apos;t lift clinician satisfaction, you walk — no cost, no lock-in. Decision-support
            positioning throughout (no DCGI/CDSCO gating). Lab keeps all patient data; we keep only
            aggregate model-improvement signals.
          </p>
        </div>

        {/* Lab branding panel */}
        <div className="card" style={{ padding: 22, marginBottom: 22, borderColor: "var(--saffron)", borderWidth: 1.5 }}>
          <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 12 }}>1 · Lab branding</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 12 }}>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              LAB NAME (printed on report)
              <input className="input-bio" value={labName} onChange={(e) => setLabName(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} placeholder="e.g. Agilus Diagnostics" />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              LAB ID (audit trail)
              <input className="input-bio" value={labId} onChange={(e) => setLabId(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontFamily: "monospace" }} placeholder="AGILUS_001" />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              LAB LOGO URL (optional)
              <input className="input-bio" value={labLogoUrl} onChange={(e) => setLabLogoUrl(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontSize: 12 }} placeholder="https://..." />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              LAB CONTACT EMAIL
              <input className="input-bio" type="email" value={labContactEmail} onChange={(e) => setLabContactEmail(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} placeholder="lab@example.com" />
            </label>
          </div>
        </div>

        {/* Patient inputs */}
        <div className="card" style={{ padding: 22, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 12 }}>2 · Patient genotype</div>

          {/* Preset chips */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
            {GENE_DRUG_PRESETS.map((p, i) => (
              <button key={i} onClick={() => applyPreset(p)} style={{
                padding: "6px 12px", borderRadius: 99, fontSize: 11.5, fontWeight: 600,
                border: `1px solid ${gene === p.gene && diplotype === p.diplotype ? "var(--saffron)" : "var(--border)"}`,
                background: gene === p.gene && diplotype === p.diplotype ? "var(--saffron-dim)" : "var(--surface-2)",
                color: gene === p.gene && diplotype === p.diplotype ? "var(--saffron)" : "var(--text-2)",
                cursor: "pointer",
              }}>{p.label}</button>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr", gap: 12 }}>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              GENE
              <input className="input-bio" value={gene} onChange={(e) => setGene(e.target.value.toUpperCase())}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontFamily: "monospace" }} />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              DIPLOTYPE
              <input className="input-bio" value={diplotype} onChange={(e) => setDiplotype(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontFamily: "monospace" }} placeholder="*2/*2" />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              DRUG
              <input className="input-bio" value={drug} onChange={(e) => setDrug(e.target.value.toLowerCase())}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} placeholder="clopidogrel" />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              PATIENT AGE BAND
              <input className="input-bio" value={ageBand} onChange={(e) => setAgeBand(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} placeholder="45-65" />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              INDICATION
              <input className="input-bio" value={indication} onChange={(e) => setIndication(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} placeholder="post-PCI antiplatelet" />
            </label>
          </div>

          <div style={{ marginTop: 18, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <button className="btn-primary" onClick={generate} disabled={loading || !gene || !diplotype || !drug}
              style={{ padding: "10px 22px", fontSize: 14 }}>
              {loading ? "Generating report…" : "Generate co-branded report →"}
            </button>
            <div style={{ fontSize: 12, color: "var(--text-3)" }}>
              Click any preset above, or enter your own diplotype.
            </div>
          </div>
          {error && <div style={{ color: "var(--red)", fontSize: 13, marginTop: 10 }}>{error}</div>}
        </div>

        {/* The 6-section preview */}
        {report && (
          <>
            {/* Section 1 — Header preview */}
            <div className="card" style={{ padding: 22, marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14, marginBottom: 14, paddingBottom: 14, borderBottom: "1px solid var(--border)" }}>
                <div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: "var(--text-1)" }}>{report.header.lab_name}</div>
                  {report.header.lab_contact_email && (
                    <div style={{ fontSize: 11, color: "var(--text-3)" }}>{report.header.lab_contact_email}</div>
                  )}
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 11, color: "var(--text-3)" }}>powered by</div>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    Petri<span style={{ color: "var(--teal)" }}>Dish</span>
                    <span style={{ color: "var(--saffron)", marginLeft: 4 }}>IndoPGx</span>
                  </div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, fontSize: 12 }}>
                <div><span style={{ color: "var(--text-3)" }}>Report ID:</span> <span style={{ fontFamily: "monospace", color: "var(--text-1)" }}>{report.header.report_id}</span></div>
                <div><span style={{ color: "var(--text-3)" }}>Generated:</span> <span style={{ color: "var(--text-1)" }}>{report.header.generated_at_utc.slice(0, 19).replace("T", " ")} UTC</span></div>
                <div><span style={{ color: "var(--text-3)" }}>Latency:</span> <span style={{ color: "var(--green)", fontWeight: 700 }}>{report.latency_ms} ms</span></div>
                <div><span style={{ color: "var(--text-3)" }}>API:</span> <span style={{ fontFamily: "monospace", color: "var(--text-1)" }}>v{report.api_version}</span></div>
              </div>
              <div style={{ marginTop: 10, fontSize: 11, color: "var(--text-3)", fontStyle: "italic" }}>
                {report.header.disclaimer}
              </div>
            </div>

            {/* Section 2 — Result summary */}
            <div className="card" style={{ padding: 22, marginBottom: 14, borderColor: severityColor(report.dosing_guidance.severity) }}>
              <div className="section-label" style={{ marginBottom: 12 }}>Result summary</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 18 }}>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", marginBottom: 4 }}>DIPLOTYPE</div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: "var(--text-1)", fontFamily: "monospace" }}>
                    {report.result_summary.gene} {report.result_summary.diplotype}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", marginBottom: 4 }}>PREDICTED PHENOTYPE</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: severityColor(report.dosing_guidance.severity) }}>
                    {report.result_summary.predicted_phenotype}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-3)" }}>{report.result_summary.phenotype_code}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", marginBottom: 4 }}>CPIC EVIDENCE</div>
                  <span style={{
                    display: "inline-block",
                    padding: "5px 12px", borderRadius: 99, fontSize: 14, fontWeight: 800,
                    color: "var(--teal)", border: "1.5px solid var(--teal)", background: "var(--teal-dim)",
                  }}>Level {report.dosing_guidance.cpic_evidence_level}</span>
                </div>
              </div>
              <div style={{ marginTop: 14, padding: 10, background: "var(--surface-2)", borderRadius: 8, fontSize: 13, color: "var(--text-1)" }}>
                <strong>Drug:</strong> {report.result_summary.drug_capitalized}
                {report.result_summary.indication && <> · <strong>Indication:</strong> {report.result_summary.indication}</>}
                {report.result_summary.patient_age_band && <> · <strong>Age band:</strong> {report.result_summary.patient_age_band}</>}
              </div>
            </div>

            {/* Section 3 — India Calibration (THE differentiator) */}
            <div className="card" style={{ padding: 22, marginBottom: 14, borderColor: "var(--saffron)", borderWidth: 2 }}>
              <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 6 }}>India Calibration · the differentiator</div>
              <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 14 }}>
                {report.india_calibration.panel_note}
              </div>
              {report.india_calibration.variants_in_diplotype.length === 0 ? (
                <div style={{ fontSize: 13, color: "var(--text-3)", fontStyle: "italic" }}>No calibration variants in this diplotype.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  {report.india_calibration.variants_in_diplotype.map((v, i) => (
                    <div key={i} style={{ padding: 14, background: "var(--surface-2)", borderRadius: 10 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                        <div style={{ fontWeight: 700, color: "var(--text-1)", fontFamily: "monospace", fontSize: 13 }}>{v.variant}</div>
                        <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "monospace" }}>PMID {v.evidence_pmid} · CPIC {v.cpic_level}</div>
                      </div>

                      {/* The bar chart — the visualization */}
                      <div style={{ display: "grid", gridTemplateColumns: "120px 1fr 70px", gap: 10, alignItems: "center", marginBottom: 6 }}>
                        <div style={{ fontSize: 11, color: "var(--saffron)", fontWeight: 700, letterSpacing: "0.04em" }}>INDIA</div>
                        <div style={{ height: 18, background: "var(--bg)", borderRadius: 4, overflow: "hidden" }}>
                          <div style={{ width: `${v.af_india * 100}%`, height: "100%", background: "var(--saffron)" }} />
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--saffron)" }}>{(v.af_india * 100).toFixed(1)}%</div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "120px 1fr 70px", gap: 10, alignItems: "center", marginBottom: 6 }}>
                        <div style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, letterSpacing: "0.04em" }}>gnomAD SAS</div>
                        <div style={{ height: 18, background: "var(--bg)", borderRadius: 4, overflow: "hidden" }}>
                          <div style={{ width: `${v.af_gnomad_sas * 100}%`, height: "100%", background: "var(--teal)" }} />
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--teal)" }}>{(v.af_gnomad_sas * 100).toFixed(1)}%</div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "120px 1fr 70px", gap: 10, alignItems: "center" }}>
                        <div style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, letterSpacing: "0.04em" }}>gnomAD GLOBAL</div>
                        <div style={{ height: 18, background: "var(--bg)", borderRadius: 4, overflow: "hidden" }}>
                          <div style={{ width: `${v.af_gnomad_global * 100}%`, height: "100%", background: "var(--text-3)" }} />
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-3)" }}>{(v.af_gnomad_global * 100).toFixed(1)}%</div>
                      </div>

                      {v.fold_difference_vs_global && v.fold_difference_vs_global !== 1.0 && (
                        <div style={{ marginTop: 8, fontSize: 12, color: "var(--saffron)", fontWeight: 700 }}>
                          {v.fold_difference_vs_global}× India vs Global — Western dosing miscalibrates here
                        </div>
                      )}

                      {/* Subpopulation breakdown */}
                      {v.subpopulation_breakdown && Object.keys(v.subpopulation_breakdown).length > 0 && (
                        <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px dashed var(--border)" }}>
                          <div style={{ fontSize: 10, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700, marginBottom: 4 }}>SUBPOPULATION BREAKDOWN</div>
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            {Object.entries(v.subpopulation_breakdown).map(([k, val]) => (
                              typeof val === "number" ? (
                                <span key={k} style={{ fontSize: 11, color: "var(--text-2)" }}>
                                  {k.replace(/_/g, " ")}: <strong style={{ color: "var(--saffron)" }}>{(val * 100).toFixed(1)}%</strong>
                                </span>
                              ) : null
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div style={{ marginTop: 12, fontSize: 10, color: "var(--text-3)", lineHeight: 1.5 }}>
                Sources · India: {report.india_calibration.data_sources.india_frequencies} · Global: {report.india_calibration.data_sources.global_comparison}
              </div>
            </div>

            {/* Section 4 — Dosing guidance */}
            <div className="card" style={{ padding: 22, marginBottom: 14 }}>
              <div className="section-label" style={{ color: "var(--teal)", marginBottom: 12 }}>Dosing guidance</div>
              <div style={{ padding: 14, background: "var(--surface-2)", borderRadius: 10, borderLeft: `3px solid ${severityColor(report.dosing_guidance.severity)}`, marginBottom: 12 }}>
                <div style={{ fontSize: 11, color: severityColor(report.dosing_guidance.severity), fontWeight: 800, letterSpacing: "0.06em", marginBottom: 4 }}>
                  {report.dosing_guidance.severity}
                </div>
                <div style={{ fontSize: 14, color: "var(--text-1)", lineHeight: 1.55 }}>
                  {report.dosing_guidance.primary_recommendation}
                </div>
              </div>
              {report.dosing_guidance.safer_alternatives && report.dosing_guidance.safer_alternatives.length > 0 && (
                <div style={{ marginBottom: 10 }}>
                  <div className="section-label" style={{ color: "var(--green)", marginBottom: 6 }}>Safer alternatives</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {report.dosing_guidance.safer_alternatives.map((a, i) => (
                      <div key={i} style={{ fontSize: 12.5, color: "var(--text-2)" }}>
                        <strong style={{ color: "var(--green)" }}>{a.name}</strong> — {a.rationale}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 6 }}>Monitor for</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.65 }}>
                  {report.dosing_guidance.monitor_for.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              </div>
            </div>

            {/* Section 5 — Rationale */}
            <div className="card" style={{ padding: 22, marginBottom: 14 }}>
              <div className="section-label" style={{ color: "var(--purple)", marginBottom: 8 }}>Rationale · mechanism + graph-derived path</div>
              <div style={{ fontSize: 13.5, color: "var(--text-1)", lineHeight: 1.65, marginBottom: 12 }}>
                {report.rationale.mechanism}
              </div>
              <div className="section-label" style={{ color: "var(--purple)", marginBottom: 6 }}>Multi-hop graph path</div>
              <div style={{ background: "var(--surface-2)", padding: 12, borderRadius: 8, fontFamily: "monospace", fontSize: 11.5, color: "var(--text-1)", lineHeight: 1.75 }}>
                {report.rationale.multi_hop_graph_path.map((step, i) => (
                  <div key={i} style={{ marginBottom: 2 }}>{step}</div>
                ))}
              </div>
              <div style={{ marginTop: 8, fontSize: 11, color: "var(--text-3)", fontStyle: "italic" }}>
                {report.rationale.grounding_contract}
              </div>
            </div>

            {/* Section 6 — Caveats & references */}
            <div className="card" style={{ padding: 22, marginBottom: 18 }}>
              <div className="section-label" style={{ marginBottom: 10 }}>Caveats &amp; references</div>
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, letterSpacing: "0.06em", marginBottom: 6 }}>LIMITATIONS</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: "var(--text-2)", lineHeight: 1.7 }}>
                  {report.caveats_and_references.limitations.map((l, i) => <li key={i}>{l}</li>)}
                </ul>
              </div>
              {report.caveats_and_references.pmid_references.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, letterSpacing: "0.06em", marginBottom: 6 }}>PMID REFERENCES</div>
                  <div style={{ fontSize: 12, color: "var(--teal)", fontFamily: "monospace" }}>
                    {report.caveats_and_references.pmid_references.join(" · ")}
                  </div>
                </div>
              )}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, fontSize: 12 }}>
                <div><strong style={{ color: "var(--text-3)" }}>CPIC:</strong> {report.caveats_and_references.cpic_guideline_version}</div>
                <a href={report.caveats_and_references.methods_url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--saffron)" }}>/methods</a>
                <a href={report.caveats_and_references.data_layer_url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--saffron)" }}>/data-layer</a>
                <a href={report.caveats_and_references.licensing_url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--saffron)" }}>/licensing</a>
                <a href={report.caveats_and_references.status_url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--saffron)" }}>/status</a>
              </div>
            </div>

            {/* PDF download CTA */}
            <div className="card" style={{ padding: 22, marginBottom: 18, borderColor: "var(--saffron)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-1)", marginBottom: 4 }}>
                    Download the {report.header.lab_name} co-branded report
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-3)" }}>
                    Lab-ready PDF · sub-200ms generation · CPIC-graded · audit-logged
                  </div>
                </div>
                <button className="btn-primary" onClick={() => exportCobrandedReportPdf(report)}
                  style={{ padding: "11px 22px", fontSize: 14 }}>
                  ↓ Download Lab PDF
                </button>
              </div>
            </div>
          </>
        )}

        {/* The 90-day trial offer */}
        <section style={{ marginTop: 26 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>The 90-day trial offer</h2>
          <p style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.65, maxWidth: 820, marginBottom: 18 }}>
            Per the IndoPGx GTM playbook §4.4: every diagnostic lab gets a free 90-day API trial with co-branded
            PDF output and a walk-away clause. No DCGI/CDSCO gating because positioning is decision support
            throughout. Five things in the trial agreement (§4.5):
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
            {[
              { n: 1, title: "Decision-support positioning",          body: "Not a medical-device claim. Lets a lab sign without DCGI/CDSCO gates." },
              { n: 2, title: "Lab keeps data; we keep aggregate",      body: "They keep all patient/cohort data. We retain only aggregate model-improvement signals." },
              { n: 3, title: "Co-branded PDF output",                  body: "Their logo on the report. They champion you internally." },
              { n: 4, title: "One narrow gene-drug pair to start",    body: "CYP2C19 + clopidogrel only. Prove it, then expand to NUDT15, G6PD, CYP2D6, CYP2C9." },
              { n: 5, title: "A success metric agreed up front",      body: "Clinician alert-acceptance rate, or TAT from genotype → dosing guidance. Measure, document." },
            ].map((t) => (
              <div key={t.n} className="card" style={{ padding: 16 }}>
                <div style={{
                  width: 28, height: 28, borderRadius: 14, background: "var(--saffron)",
                  color: "#FFF", display: "flex", alignItems: "center", justifyContent: "center",
                  fontWeight: 800, fontSize: 13, marginBottom: 8,
                }}>{t.n}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>{t.title}</div>
                <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55 }}>{t.body}</div>
              </div>
            ))}
          </div>
        </section>

        {/* CTAs */}
        <div style={{ marginTop: 30, display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/pilot"        style={{ textDecoration: "none" }}><button className="btn-primary" style={{ padding: "10px 18px", fontSize: 14 }}>Start a lab pilot →</button></Link>
          <Link href="/indopgx"      style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "10px 18px", fontSize: 14 }}>IndoPGx product page →</button></Link>
          <Link href="/api-reference" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "10px 18px", fontSize: 14 }}>API reference →</button></Link>
          <Link href="/methods"      style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "10px 18px", fontSize: 14 }}>Methods (live data state) →</button></Link>
        </div>

        <div style={{ marginTop: 22, fontSize: 11, color: "var(--text-3)", textAlign: "center" }}>
          Decision support within the CPIC framework, not a medical device. Co-branded reports are
          customer-facing artifacts; lab maintains responsibility for clinical interpretation.
        </div>
      </div>
    </main>
  );
}
