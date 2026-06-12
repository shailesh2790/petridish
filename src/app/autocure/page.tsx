"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { exportAutoCurePdf, AutoCureResponse } from "@/lib/exportAutoCurePdf";

const DISEASES = [
  { id: "RA",        label: "Rheumatoid Arthritis" },
  { id: "SLE",       label: "SLE (Lupus)" },
  { id: "AS",        label: "Ankylosing Spondylitis" },
  { id: "T1D",       label: "Type 1 Diabetes" },
  { id: "IBD",       label: "Inflammatory Bowel Disease" },
  { id: "PSORIASIS", label: "Psoriasis" },
  { id: "SJOGREN",   label: "Sjögren's syndrome" },
  { id: "BEHCET",    label: "Behçet's disease" },
];

const sevColor = (sev: string): string => {
  if (sev === "CONTRAINDICATED") return "var(--red)";
  if (sev === "HIGH") return "var(--saffron)";
  if (sev === "MODERATE") return "var(--amber)";
  return "var(--text-2)";
};

export default function AutoCurePage() {
  const { fetchWithAuth } = useAuth();
  const [disease, setDisease] = useState("RA");
  const [pregnant, setPregnant] = useState(false);
  const [hashimotos, setHashimotos] = useState(false);
  const [hepatic, setHepatic] = useState(false);
  const [pgxVariants, setPgxVariants] = useState("");
  const [ifnInput, setIfnInput] = useState("");
  const [result, setResult] = useState<AutoCureResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setResult(null);
    try {
      const ifn_expression: Record<string, number> = {};
      ifnInput.split(/[,\n]/).forEach((pair) => {
        const m = pair.trim().match(/^(\w+)\s*[:=]\s*([\d.]+)$/);
        if (m) ifn_expression[m[1]] = parseFloat(m[2]);
      });
      const body = {
        disease,
        pgx_variants_present: pgxVariants.split(/[\s,]+/).filter(Boolean),
        ifn_expression,
        patient_context: { pregnant, hashimotos, hepatic_dysfunction: hepatic },
      };
      const r = await fetchWithAuth("/api/autocure/rationale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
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
        <div style={{ marginBottom: 26 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-purple">Flagship · AutoCure</span>
            <span className="badge badge-teal">Pathway-mechanism therapeutic rationale</span>
            <span style={{ color: "var(--text-3)", fontSize: 12 }}>NF-κB · JAK-STAT · IFN · Complement · Treg · Th17</span>
          </div>
          <h1 style={{ fontSize: 38, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 14 }}>
            <span className="gradient-text-india">Auto</span>
            <span style={{ color: "var(--text-1)" }}>Cure</span>
            <span style={{ color: "var(--text-3)", fontWeight: 500, fontSize: 20, marginLeft: 10 }}>
              mechanism-grade therapeutic rationale
            </span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, maxWidth: 880, lineHeight: 1.7 }}>
            Most autoimmune CDSS tools list drugs. AutoCure explains <em>why</em> — which biological pathways
            are dysregulated for this disease, which modern + Ayurvedic agents target each pathway with what
            evidence grade, and — critically — which combinations to <strong>avoid</strong> (Ashwagandha in SLE
            stimulates immune function; piperine inhibits CYP3A4 raising methotrexate levels; Boswellia GI caution).
            India-specific pathway context throughout. Implements india_autoimmune.md sections 3.4 (Layer 4
            pathway dysregulation), 11 (Ayurvedic Compound Intelligence), 14 (Open Research Questions).
          </p>
          <div style={{ marginTop: 14, fontSize: 12, color: "var(--text-3)" }}>
            Runs <strong>after</strong> <Link href="/tb-differential" style={{ color: "var(--red)" }}>TB Differential</Link>{" "}
            (safety gate) and <Link href="/autoimmune" style={{ color: "var(--saffron)" }}>IndiaAuto</Link> (risk profile).
          </div>
        </div>

        {/* Input form */}
        <div className="card" style={{ padding: 22, marginBottom: 22 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, letterSpacing: "0.06em" }}>DISEASE</label>
              <select className="input-bio" value={disease} onChange={(e) => setDisease(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }}>
                {DISEASES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>

              <label style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, letterSpacing: "0.06em", marginTop: 14, display: "block" }}>
                PATIENT CONTEXT (contraindication filter)
              </label>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 6 }}>
                <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13, color: "var(--text-2)" }}>
                  <input type="checkbox" checked={pregnant} onChange={(e) => setPregnant(e.target.checked)} />
                  Pregnant
                </label>
                <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13, color: "var(--text-2)" }}>
                  <input type="checkbox" checked={hashimotos} onChange={(e) => setHashimotos(e.target.checked)} />
                  Hashimoto's / AI thyroid
                </label>
                <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13, color: "var(--text-2)" }}>
                  <input type="checkbox" checked={hepatic} onChange={(e) => setHepatic(e.target.checked)} />
                  Hepatic dysfunction
                </label>
              </div>
            </div>

            <div>
              <label style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, letterSpacing: "0.06em" }}>
                IFN GENE EXPRESSION (optional, India-calibrated score)
              </label>
              <textarea
                className="input-bio"
                value={ifnInput} onChange={(e) => setIfnInput(e.target.value)}
                placeholder="IFI27: 9.4, IFI44: 8.1, RSAD2: 7.8, MX1: 8.9"
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontSize: 12, minHeight: 70, fontFamily: "monospace" }}
              />
              <label style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, letterSpacing: "0.06em", marginTop: 8, display: "block" }}>
                PGx VARIANTS (rsIDs, optional)
              </label>
              <input className="input-bio" value={pgxVariants} onChange={(e) => setPgxVariants(e.target.value)}
                placeholder="rs1801133, rs116855232"
                style={{ width: "100%", padding: "8px 10px", marginTop: 4, fontSize: 12 }} />
            </div>
          </div>

          <button className="btn-primary" onClick={run} disabled={loading}
            style={{ padding: "10px 22px", fontSize: 14, marginTop: 16 }}>
            {loading ? "Computing…" : "Generate AutoCure rationale →"}
          </button>
          {error && <div style={{ color: "var(--red)", fontSize: 13, marginTop: 10 }}>{error}</div>}
        </div>

        {result && (
          <>
            {/* Summary metrics */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 22 }}>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--teal)" }}>{result.summary.pathway_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Pathways</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--teal)" }}>{result.summary.modern_drug_total}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Modern drugs</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--purple)" }}>{result.summary.biologic_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Biologics</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--saffron)" }}>{result.summary.ayurvedic_total}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Ayurvedic</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--green)" }}>{result.summary.rct_grade_ayurvedic}</div>
                <div className="section-label" style={{ marginTop: 4 }}>RCT-grade</div>
              </div>
              <div className="metric-card" style={{ borderColor: result.summary.triggered_contraindication_count > 0 ? "var(--red)" : "var(--border)" }}>
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--red)" }}>{result.summary.triggered_contraindication_count}</div>
                <div className="section-label" style={{ marginTop: 4, color: "var(--red)" }}>Contraindicated</div>
              </div>
            </div>

            {/* Triggered contraindications banner */}
            {result.triggered_contraindications.length > 0 && (
              <div className="card" style={{ padding: 18, marginBottom: 22, borderColor: "var(--red)", borderWidth: 2 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: "var(--red)", letterSpacing: "0.06em", marginBottom: 12 }}>
                  ⚠ TRIGGERED CONTRAINDICATIONS — DO NOT PRESCRIBE
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10 }}>
                  {result.triggered_contraindications.map((c, i) => (
                    <div key={i} style={{
                      padding: 12, background: "rgba(244,63,94,0.06)",
                      borderRadius: 8, borderLeft: `3px solid ${sevColor(c.severity)}`,
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <div style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 13 }}>{c.compound}</div>
                        <span style={{ fontSize: 10, color: sevColor(c.severity), fontWeight: 800, letterSpacing: "0.06em" }}>
                          {c.severity}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-2)", marginBottom: 4 }}>
                        Context: <em>{c.context}</em>
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-1)", lineHeight: 1.5 }}>{c.reason}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* IFN signature */}
            <div className="card" style={{ padding: 18, marginBottom: 22 }}>
              <div className="section-label" style={{ color: "var(--teal)", marginBottom: 8 }}>India-calibrated IFN signature</div>
              {result.ifn_signature.score === null ? (
                <div style={{ fontSize: 13, color: "var(--text-3)", fontStyle: "italic" }}>
                  {result.ifn_signature.interpretation}
                </div>
              ) : (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 32, fontWeight: 900, color: (result.ifn_signature.score ?? 0) > 2.5 ? "var(--saffron)" : "var(--text-1)" }}>
                      {result.ifn_signature.score?.toFixed(2)}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-3)" }}>
                      z-score · India threshold {result.ifn_signature.threshold_india_sle} · {result.ifn_signature.n_genes_matched} genes matched
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-1)", marginTop: 6, maxWidth: 700 }}>
                      {result.ifn_signature.interpretation}
                    </div>
                  </div>
                  <span style={{ padding: "6px 14px", borderRadius: 99, border: `1.5px solid ${(result.ifn_signature.score ?? 0) > 2.5 ? "var(--saffron)" : "var(--teal)"}`, color: (result.ifn_signature.score ?? 0) > 2.5 ? "var(--saffron)" : "var(--teal)", fontWeight: 700, fontSize: 13 }}>
                    {result.ifn_signature.tier}
                  </span>
                </div>
              )}
            </div>

            {/* Pathway panel */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {result.pathway_panel.map((p) => (
                <div key={p.id} className="card" style={{ padding: 22 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                    <div>
                      <div className="section-label">{p.id}</div>
                      <div style={{ fontSize: 22, fontWeight: 800, color: "var(--text-1)" }}>{p.name}</div>
                      <div style={{ fontSize: 11, color: "var(--text-3)" }}>
                        Core genes: {p.core_genes.join(" · ")}
                      </div>
                    </div>
                    <div className="badge badge-teal">{p.candidate_count} candidates</div>
                  </div>

                  <div style={{ padding: 12, background: "var(--saffron-dim)", borderRadius: 10, borderLeft: "3px solid var(--saffron)", marginBottom: 16 }}>
                    <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 4 }}>India context</div>
                    <div style={{ fontSize: 13.5, color: "var(--text-1)" }}>{p.india_note}</div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
                    {/* Modern drugs */}
                    <div>
                      <div className="section-label" style={{ color: "var(--teal)", marginBottom: 8 }}>
                        Modern drugs ({p.modern_drugs.length})
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {p.modern_drugs.map((d) => (
                          <div key={d.name} style={{ padding: 10, background: "var(--surface-2)", borderRadius: 8, border: `1px solid ${d.biologic ? "var(--purple)" : "var(--border)"}` }}>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                              <div style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 13 }}>{d.name}</div>
                              <div style={{ fontSize: 11, color: "var(--text-3)" }}>
                                ₹{d.india_cost_inr}/mo{d.biologic ? " · biologic" : ""}
                                {!d.available_india ? " · not in India" : ""}
                              </div>
                            </div>
                            <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 4 }}>{d.class} · target {d.primary_target}</div>
                            <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 4 }}>{d.rationale}</div>
                            {d.pgx_flags.length > 0 && (
                              <div style={{ fontSize: 11, color: "var(--saffron)" }}>
                                PGx: {d.pgx_flags.join(" · ")}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Ayurvedic */}
                    <div>
                      <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 8 }}>
                        Ayurvedic candidates ({p.ayurvedic_candidates.length})
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {p.ayurvedic_candidates.map((a) => (
                          <div key={a.name} style={{
                            padding: 10, borderRadius: 8,
                            background: a.absolute_block ? "rgba(244,63,94,0.06)" : "var(--surface-2)",
                            border: `1px solid ${a.absolute_block ? "var(--red)" : a.evidence_tier.includes("RCT") ? "var(--teal)" : "var(--border)"}`,
                            opacity: a.absolute_block ? 0.85 : 1,
                          }}>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                              <div style={{ fontWeight: 700, color: a.absolute_block ? "var(--red)" : "var(--text-1)", fontSize: 13 }}>
                                {a.name}
                                {a.absolute_block && <span style={{ fontSize: 10, marginLeft: 6, fontWeight: 800 }}>⚠ DO NOT USE</span>}
                              </div>
                              <div style={{ fontSize: 11, color: "var(--text-3)" }}>
                                ₹{a.india_cost_inr}/mo
                              </div>
                            </div>
                            <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 4 }}>{a.source}{a.sanskrit !== "—" ? ` (${a.sanskrit})` : ""}</div>
                            <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 4 }}>{a.mechanism}</div>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 4 }}>
                              {a.primary_targets.slice(0, 4).map((t) => (
                                <span key={t} style={{ fontSize: 10, padding: "2px 6px", background: "var(--teal-dim)", color: "var(--teal)", borderRadius: 4 }}>{t}</span>
                              ))}
                            </div>
                            <div style={{ fontSize: 11, color: a.evidence_tier.includes("RCT") ? "var(--teal)" : "var(--text-3)" }}>
                              {a.evidence_tier} · PMID {a.best_pmid}
                            </div>
                            {a.triggered_contraindications.length > 0 && (
                              <div style={{ marginTop: 6, padding: 6, borderRadius: 6, background: "rgba(244,63,94,0.12)", borderLeft: "2px solid var(--red)" }}>
                                <div style={{ fontSize: 10, color: "var(--red)", fontWeight: 800, letterSpacing: "0.04em" }}>
                                  {a.triggered_contraindications.length} CONTRAINDICATION{a.triggered_contraindications.length === 1 ? "" : "S"}
                                </div>
                                {a.triggered_contraindications.map((c, j) => (
                                  <div key={j} style={{ fontSize: 11, color: "var(--text-1)", marginTop: 3, lineHeight: 1.5 }}>
                                    <strong>{c.severity}:</strong> {c.reason}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Research wedges */}
            {result.research_wedges.length > 0 && (
              <div className="card" style={{ padding: 22, marginTop: 22, borderColor: "var(--purple)" }}>
                <div className="section-label" style={{ color: "var(--purple)", marginBottom: 12 }}>
                  Open research wedges this phenotype matches ({result.research_wedges.length})
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 12 }}>
                  {result.research_wedges.map((w) => (
                    <div key={w.id} style={{ padding: 14, background: "var(--surface-2)", borderRadius: 10, border: "1px solid var(--border)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, alignItems: "baseline" }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-1)" }}>{w.title}</div>
                        <div style={{ fontSize: 10, color: "var(--text-3)" }}>spec {w.spec_section}</div>
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 6 }}>{w.novelty}</div>
                      <div style={{ fontSize: 12, color: "var(--saffron)", marginBottom: 6 }}><strong>Cohort ask:</strong> {w.cohort_ask}</div>
                      <div style={{ fontSize: 11, color: "var(--teal)" }}>Grant fit · {w.grant_fit}</div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 16, fontSize: 13, color: "var(--text-2)" }}>
                  Recruitment open at{" "}
                  <Link href="/for-labs" style={{ color: "var(--saffron)", fontWeight: 700 }}>/for-labs</Link>.
                </div>
              </div>
            )}

            {/* PDF + footer */}
            <div className="card" style={{ padding: 18, marginTop: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                <div style={{ fontSize: 11, color: "var(--text-3)", maxWidth: 700 }}>
                  {result.guardrail.notice}
                </div>
                <button className="btn-primary" onClick={() => exportAutoCurePdf(result)}
                  style={{ padding: "8px 16px", fontSize: 13 }}>
                  ↓ AutoCure Brief (PDF)
                </button>
              </div>
            </div>
          </>
        )}

      </div>
    </main>
  );
}
