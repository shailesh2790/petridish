"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { exportAutoimmunePdf, AutoimmunePanel } from "@/lib/exportAutoimmunePdf";

export default function AutoimmunePage() {
  const { fetchWithAuth } = useAuth();
  const [data, setData] = useState<AutoimmunePanel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeDisease, setActiveDisease] = useState<string>("RA");

  useEffect(() => {
    fetchWithAuth("/api/autoimmune/panel")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `Error ${r.status}`);
        setData(d);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [fetchWithAuth]);

  const current = useMemo(() => {
    if (!data) return null;
    return data.diseases.find((d) => d.id === activeDisease) || data.diseases[0];
  }, [data, activeDisease]);

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">Flagship · IndiaAuto</span>
            <span className="badge badge-teal">HLA Atlas · Ayurvedic immuno overlay</span>
            <span style={{ color: "var(--text-3)", fontSize: 12 }}>
              Rheumatology · 90-second clinical lookup loop
            </span>
          </div>
          <h1 style={{ fontSize: 38, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 14 }}>
            <span className="gradient-text-india">India</span>
            <span style={{ color: "var(--text-1)" }}>Auto</span>
            <span style={{ color: "var(--text-3)", fontWeight: 500, fontSize: 22, marginLeft: 10 }}>
              Autoimmune Intelligence
            </span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, maxWidth: 880, lineHeight: 1.7 }}>
            30M+ Indians live with autoimmune conditions, mostly underdiagnosed. Global GWAS panels
            are &lt; 2% South Asian — HLA-DRB1*04:05 drives RA in South India and never appears in
            Western tools; Behcet&apos;s is 12× more common in India; UC dominates Crohn&apos;s 4:1, opposite
            of Western IBD. IndiaAuto curates the HLA atlas, India prevalence, autoimmune-drug PGx,
            and 30 Ayurvedic immunomodulators (NF-κB · TNF-α · IL-6 · IL-17 · JAK-STAT) for the
            rheumatologist&apos;s 90-second lookup.
          </p>
        </div>

        {loading && <div style={{ padding: "60px 0", textAlign: "center", color: "var(--text-3)" }}>Loading IndiaAuto panel…</div>}
        {error && <div className="card" style={{ padding: 20, borderColor: "var(--red)" }}><div style={{ color: "var(--red)" }}>Failed to load: {error}</div></div>}

        {data && (
          <>
            {/* Summary metrics */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 28 }}>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--teal)" }}>{data.summary.disease_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Diseases</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--teal)" }}>{data.summary.hla_allele_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>HLA alleles</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--saffron)" }}>{data.summary.hla_wedge_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>HLA wedges</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--purple)" }}>{data.summary.ayurvedic_compound_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Ayurvedic</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--green)" }}>{data.summary.rct_grade_compound_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>RCT-grade</div>
              </div>
            </div>

            {/* HLA wedges */}
            {data.hla_wedges.length > 0 && (
              <div className="card" style={{ padding: 20, marginBottom: 28, borderColor: "var(--saffron)" }}>
                <div className="section-label" style={{ marginBottom: 14, color: "var(--saffron)" }}>
                  HLA wedges — alleles ≥ 1.5× or ≤ 0.6× European frequency
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 10 }}>
                  {data.hla_wedges.map((w) => (
                    <div key={w.allele} style={{
                      background: "var(--surface-2)", borderRadius: 10, padding: 14,
                      border: `1px solid ${w.direction === "India-enriched" ? "var(--saffron)" : "var(--teal)"}`,
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                        <div style={{ fontWeight: 700, color: "var(--text-1)" }}>{w.allele}</div>
                        <div style={{ fontSize: 18, fontWeight: 900, color: w.direction === "India-enriched" ? "var(--saffron)" : "var(--teal)" }}>
                          {w.ratio.toFixed(1)}×
                        </div>
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 6, letterSpacing: "0.04em" }}>
                        {w.direction.toUpperCase()}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-2)" }}>
                        India {(w.af_india * 100).toFixed(1)}% · Europe {(w.af_european * 100).toFixed(1)}%
                      </div>
                      {w.top_disease && (
                        <div style={{ fontSize: 12, color: "var(--text-1)", marginTop: 6 }}>
                          → {w.top_disease} <span style={{ color: "var(--teal)" }}>(OR {w.top_or})</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Disease tabs */}
            <div style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
                {data.diseases.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setActiveDisease(d.id)}
                    style={{
                      padding: "7px 13px",
                      borderRadius: 99,
                      border: "1px solid var(--border)",
                      background: activeDisease === d.id ? "var(--saffron-dim)" : "var(--surface-2)",
                      color: activeDisease === d.id ? "var(--saffron)" : "var(--text-2)",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {d.id}
                  </button>
                ))}
                <div style={{ flex: 1 }} />
                <button
                  className="btn-primary"
                  style={{ padding: "8px 16px", fontSize: 13 }}
                  onClick={() => exportAutoimmunePdf(data)}
                >
                  ↓ IndiaAuto Brief (PDF)
                </button>
              </div>

              {current && (
                <div className="card" style={{ padding: 24, borderColor: "var(--saffron)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                    <div>
                      <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em" }}>{current.id}</div>
                      <div style={{ fontSize: 24, fontWeight: 800, color: "var(--text-1)" }}>{current.name}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 28, fontWeight: 900, color: "var(--saffron)" }}>{current.india_prevalence_pct}%</div>
                      <div className="section-label">India prevalence</div>
                      <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 2 }}>
                        Global {current.global_prevalence_pct}% · {current.india_vs_global_ratio}×
                      </div>
                    </div>
                  </div>

                  <div style={{ padding: 12, background: "var(--saffron-dim)", borderRadius: 10, borderLeft: "3px solid var(--saffron)", marginBottom: 16 }}>
                    <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 4 }}>India phenotype</div>
                    <div style={{ fontSize: 13.5, color: "var(--text-1)" }}>{current.india_phenotype}</div>
                  </div>

                  <div style={{ fontSize: 13, color: "var(--text-2)", marginBottom: 16, lineHeight: 1.7 }}>
                    {current.burden_note}
                  </div>

                  {/* HLA + drugs grid */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 18 }}>
                    <div>
                      <div className="section-label" style={{ color: "var(--teal)", marginBottom: 8 }}>HLA associations</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {current.hla_associations.map((h) => (
                          <div key={h.allele} style={{ padding: 10, background: "var(--surface-2)", borderRadius: 8, border: "1px solid var(--border)" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                              <div style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 13.5 }}>{h.allele}</div>
                              <div style={{ fontSize: 14, fontWeight: 800, color: "var(--saffron)" }}>OR {h.or}</div>
                            </div>
                            <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 2 }}>
                              India {(h.af_india * 100).toFixed(1)}% · Europe {(h.af_european * 100).toFixed(1)}%
                            </div>
                            <div style={{ fontSize: 11, color: "var(--teal)", marginTop: 4 }}>
                              PMID {h.pmid} · {h.cohort}
                            </div>
                          </div>
                        ))}
                        {current.hla_associations.length === 0 && (
                          <div style={{ fontSize: 12, color: "var(--text-3)", fontStyle: "italic" }}>
                            No HLA-specific association curated for this disease yet.
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="section-label" style={{ color: "var(--teal)", marginBottom: 8 }}>Therapeutics</div>
                      <div style={{ background: "var(--surface-2)", padding: 12, borderRadius: 8, fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.8 }}>
                        <div style={{ marginBottom: 6 }}>
                          <strong style={{ color: "var(--text-1)" }}>First-line:</strong> {current.first_line_drugs.join(", ")}
                        </div>
                        <div style={{ marginBottom: 6 }}>
                          <strong style={{ color: "var(--text-1)" }}>Biologics:</strong> {current.biologics.join(", ")}
                        </div>
                        <div>
                          <strong style={{ color: "var(--saffron)" }}>PGx flags:</strong> {current.pgx_flags.join(", ")}
                        </div>
                      </div>

                      <div className="section-label" style={{ color: "var(--teal)", marginTop: 14, marginBottom: 8 }}>
                        Ayurvedic candidates ({current.ayurvedic_overlay.length})
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {current.ayurvedic_overlay.map((a) => (
                          <span key={a.phytochemical} style={{
                            padding: "4px 10px", borderRadius: 99,
                            background: a.evidence.includes("RCT") ? "var(--teal-dim)" : "var(--surface-2)",
                            border: `1px solid ${a.evidence.includes("RCT") ? "var(--teal)" : "var(--border)"}`,
                            fontSize: 12, color: a.evidence.includes("RCT") ? "var(--teal)" : "var(--text-2)",
                          }} title={a.note}>
                            {a.phytochemical}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Ayurvedic detail cards */}
                  {current.ayurvedic_overlay.length > 0 && (
                    <div style={{ paddingTop: 14, borderTop: "1px dashed var(--border)" }}>
                      <div className="section-label" style={{ color: "var(--teal)", marginBottom: 10 }}>
                        Ayurvedic immunomodulators — evidence + targets
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10 }}>
                        {current.ayurvedic_overlay.slice(0, 6).map((a) => (
                          <div key={a.phytochemical} style={{ background: "var(--surface-2)", padding: 12, borderRadius: 8, border: "1px solid var(--border)" }}>
                            <div style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 13 }}>{a.phytochemical}</div>
                            <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 6 }}>{a.source_herb}</div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 6 }}>
                              {a.targets.slice(0, 4).map((t) => (
                                <span key={t} style={{ fontSize: 10, padding: "2px 6px", background: "var(--teal-dim)", color: "var(--teal)", borderRadius: 4 }}>{t}</span>
                              ))}
                            </div>
                            <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55 }}>{a.note}</div>
                            <div style={{ fontSize: 10, color: a.evidence.includes("RCT") ? "var(--teal)" : "var(--text-3)", marginTop: 6, letterSpacing: "0.04em", fontWeight: 600 }}>
                              {a.evidence.toUpperCase()} · PMID {a.pmid}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ marginTop: 14, fontSize: 11, color: "var(--text-3)" }}>
                    Evidence PMIDs: {current.pmids.join(" · ")}
                  </div>
                </div>
              )}
            </div>

            {/* Pathway counts */}
            <div className="card" style={{ padding: 20, marginTop: 24 }}>
              <div className="section-label" style={{ marginBottom: 12 }}>Ayurvedic immunomodulator targets — pathway coverage</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                {Object.entries(data.pathway_target_counts)
                  .sort(([, a], [, b]) => b - a)
                  .map(([target, count]) => (
                    <div key={target} style={{ padding: "6px 12px", background: "var(--teal-dim)", borderRadius: 99, border: "1px solid rgba(0,191,165,0.25)", fontSize: 12 }}>
                      <span style={{ fontWeight: 700, color: "var(--teal)" }}>{target}</span>
                      <span style={{ color: "var(--text-3)", marginLeft: 6 }}>{count}</span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Data sources */}
            <div className="card" style={{ padding: 18, marginTop: 16 }}>
              <div className="section-label" style={{ marginBottom: 8 }}>Data sources</div>
              <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-2)", fontSize: 13, lineHeight: 1.7 }}>
                {data.data_sources.map((s) => <li key={s}>{s}</li>)}
              </ul>
              <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 10 }}>
                {data.disclaimer} · See <a href="/methods" style={{ color: "var(--teal)" }}>/methods</a> for live data state.
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
