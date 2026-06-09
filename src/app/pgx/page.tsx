"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { exportPgxPanelPdf, PgxPanelResponse } from "@/lib/exportPgxPanelPdf";

interface PgxVariant {
  rsid: string;
  star_allele: string;
  af_india: number;
  af_global: number;
  ratio_india_vs_global: number | null;
  wedge: boolean;
  severity: string;
  cpic_level: string;
  drugs: string[];
  action: string;
  alternatives: string[];
}

interface HerbInteraction {
  phytochemical: string;
  source_herb: string;
  cyp: string;
  effect: string;
  evidence: string;
  interaction: string;
}

interface PgxGene {
  gene: string;
  variant_count: number;
  variants: PgxVariant[];
  herb_interactions: HerbInteraction[];
}

const sevColor = (s: string): string => {
  if (s === "HIGH") return "var(--red)";
  if (s === "MODERATE") return "var(--amber)";
  return "var(--text-2)";
};

const cpicBadge = (lvl: string): string => {
  if (lvl === "1A" || lvl === "1B") return "badge-saffron";
  if (lvl === "2A") return "badge-teal";
  return "badge-purple";
};

function FrequencyBar({ india, global: glob }: { india: number; global: number }) {
  const indiaPct = Math.min(india * 100, 100);
  const globPct = Math.min(glob * 100, 100);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 160 }}>
      <div>
        <div style={{ fontSize: 9.5, color: "var(--saffron)", fontWeight: 700, letterSpacing: "0.06em", marginBottom: 2 }}>
          INDIA {(india * 100).toFixed(1)}%
        </div>
        <div style={{ height: 6, background: "var(--surface-2)", borderRadius: 3, overflow: "hidden" }}>
          <div style={{ width: `${indiaPct}%`, height: "100%", background: "var(--saffron)" }} />
        </div>
      </div>
      <div>
        <div style={{ fontSize: 9.5, color: "var(--text-3)", fontWeight: 700, letterSpacing: "0.06em", marginBottom: 2 }}>
          GLOBAL {(glob * 100).toFixed(1)}%
        </div>
        <div style={{ height: 6, background: "var(--surface-2)", borderRadius: 3, overflow: "hidden" }}>
          <div style={{ width: `${globPct}%`, height: "100%", background: "var(--text-3)" }} />
        </div>
      </div>
    </div>
  );
}

export default function PgxPage() {
  const { fetchWithAuth } = useAuth();
  const [data, setData] = useState<PgxPanelResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterGene, setFilterGene] = useState<string>("ALL");
  const [showWedgesOnly, setShowWedgesOnly] = useState(false);

  useEffect(() => {
    fetchWithAuth("/api/pgx/india_panel")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `Error ${r.status}`);
        setData(d);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [fetchWithAuth]);

  const filteredPanel = useMemo<PgxGene[]>(() => {
    if (!data) return [];
    let panel = data.panel;
    if (filterGene !== "ALL") panel = panel.filter((g) => g.gene === filterGene);
    if (showWedgesOnly) {
      panel = panel
        .map((g) => ({ ...g, variants: g.variants.filter((v) => v.wedge) }))
        .filter((g) => g.variants.length > 0);
    }
    return panel;
  }, [data, filterGene, showWedgesOnly]);

  const geneOptions = useMemo(() => {
    if (!data) return [];
    return ["ALL", ...data.panel.map((g) => g.gene)];
  }, [data]);

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">Flagship · IndoPGx</span>
            <span className="badge badge-teal">CPIC + IndiGen + PharmGKB</span>
            <span style={{ color: "var(--text-3)", fontSize: 12 }}>
              India-frequency-weighted pharmacogenomic panel · Ayurvedic CYP overlay
            </span>
          </div>
          <h1 style={{ fontSize: 38, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 12 }}>
            <span className="gradient-text-india">Indo</span>
            <span style={{ color: "var(--text-1)" }}>PGx</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, maxWidth: 880, lineHeight: 1.7 }}>
            Indian allele frequencies for actionable pharmacogenes differ sharply from TCGA / 1000G norms.
            CYP2C19*2 hits 23% of South Asians (vs 15% global). NUDT15 c.415C&gt;T runs 18% (vs 10%).
            HLA-B*15:02 (carbamazepine SJS) is 3× more common in India. This panel surfaces the wedge
            variants and pairs each gene with its Ayurvedic CYP-interaction profile.
          </p>
        </div>

        {/* Loading / error */}
        {loading && (
          <div style={{ padding: "60px 0", textAlign: "center", color: "var(--text-3)" }}>
            Loading IndoPGx panel…
          </div>
        )}
        {error && (
          <div className="card" style={{ padding: 20, borderColor: "var(--red)" }}>
            <div style={{ color: "var(--red)", fontWeight: 600 }}>Failed to load: {error}</div>
          </div>
        )}

        {data && (
          <>
            {/* Summary metrics */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 28 }}>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--teal)" }}>{data.summary.variant_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Variants</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--teal)" }}>{data.summary.gene_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Genes</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--saffron)" }}>{data.summary.wedge_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>India wedges</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--green)" }}>{data.summary.cpic_1a_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>CPIC 1A</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--purple)" }}>{data.summary.herb_interaction_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Herb–CYP</div>
              </div>
            </div>

            {/* Top wedges hero strip */}
            {data.top_wedges.length > 0 && (
              <div className="card" style={{ padding: 20, marginBottom: 28, borderColor: "var(--saffron)" }}>
                <div className="section-label" style={{ marginBottom: 14, color: "var(--saffron)" }}>
                  India-specific wedge variants (af_india ≥ 10% and ≥ 1.5× global)
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
                  {data.top_wedges.map((v) => (
                    <div key={v.rsid} style={{ background: "var(--surface-2)", borderRadius: 10, padding: 14, border: "1px solid var(--border)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                        <div style={{ fontWeight: 700, color: "var(--text-1)" }}>
                          {v.rsid} <span style={{ color: "var(--text-3)", fontWeight: 500, fontSize: 12 }}>· {v.star_allele}</span>
                        </div>
                        <span className={`badge ${cpicBadge(v.cpic_level)}`} style={{ padding: "2px 8px" }}>{v.cpic_level}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
                        <div>
                          <div style={{ fontSize: 11, color: "var(--text-3)" }}>India / Global</div>
                          <div style={{ fontSize: 14, fontWeight: 700 }}>
                            <span style={{ color: "var(--saffron)" }}>{(v.af_india * 100).toFixed(0)}%</span>
                            <span style={{ color: "var(--text-3)", margin: "0 6px" }}>/</span>
                            <span style={{ color: "var(--text-2)" }}>{(v.af_global * 100).toFixed(0)}%</span>
                          </div>
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-3)" }}>
                          <span style={{ fontSize: 18, fontWeight: 900, color: "var(--saffron)" }}>
                            {v.ratio_india_vs_global?.toFixed(1)}×
                          </span>
                        </div>
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-2)", marginTop: 8 }}>
                        {v.drugs.slice(0, 3).join(", ")}{v.drugs.length > 3 ? ` +${v.drugs.length - 3}` : ""}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Filters + Export */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginBottom: 20 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span className="section-label">Gene</span>
                <select
                  className="input-bio"
                  value={filterGene}
                  onChange={(e) => setFilterGene(e.target.value)}
                  style={{ padding: "6px 10px", fontSize: 13 }}
                >
                  {geneOptions.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--text-2)", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={showWedgesOnly}
                  onChange={(e) => setShowWedgesOnly(e.target.checked)}
                />
                India wedges only
              </label>
              <div style={{ flex: 1 }} />
              <button
                className="btn-primary"
                style={{ padding: "8px 16px", fontSize: 13 }}
                onClick={() => exportPgxPanelPdf(data)}
              >
                ↓ Download IndoPGx Brief (PDF)
              </button>
            </div>

            {/* Panel by gene */}
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {filteredPanel.map((g) => (
                <div key={g.gene} className="card" style={{ padding: 20 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 22, fontWeight: 800, color: "var(--text-1)" }}>{g.gene}</div>
                      <div style={{ fontSize: 12, color: "var(--text-3)" }}>{g.variant_count} variant{g.variant_count === 1 ? "" : "s"}</div>
                    </div>
                    {g.herb_interactions.length > 0 && (
                      <div className="badge badge-teal">{g.herb_interactions.length} Ayurvedic interaction{g.herb_interactions.length === 1 ? "" : "s"}</div>
                    )}
                  </div>

                  {/* Variants */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {g.variants.map((v) => (
                      <div key={v.rsid + v.star_allele} style={{
                        display: "grid",
                        gridTemplateColumns: "auto 180px 1fr auto",
                        gap: 16,
                        alignItems: "center",
                        background: "var(--surface-2)",
                        padding: 12,
                        borderRadius: 10,
                        borderLeft: `3px solid ${v.wedge ? "var(--saffron)" : sevColor(v.severity)}`,
                      }}>
                        <div style={{ minWidth: 140 }}>
                          <div style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 14 }}>{v.rsid}</div>
                          <div style={{ fontSize: 11, color: "var(--text-3)" }}>{v.star_allele}</div>
                          <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
                            <span className={`badge ${cpicBadge(v.cpic_level)}`} style={{ padding: "1px 6px", fontSize: 9.5 }}>CPIC {v.cpic_level}</span>
                            <span style={{ fontSize: 9.5, color: sevColor(v.severity), fontWeight: 700, letterSpacing: "0.06em", padding: "1px 6px", border: `1px solid ${sevColor(v.severity)}`, borderRadius: 99 }}>{v.severity}</span>
                          </div>
                        </div>

                        <FrequencyBar india={v.af_india} global={v.af_global} />

                        <div>
                          <div style={{ fontSize: 12, color: "var(--text-1)", fontWeight: 600, marginBottom: 4 }}>
                            {v.drugs.slice(0, 4).join(", ")}{v.drugs.length > 4 ? ` +${v.drugs.length - 4}` : ""}
                          </div>
                          <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55 }}>
                            {v.action}
                          </div>
                          {v.alternatives.length > 0 && (
                            <div style={{ fontSize: 11, color: "var(--teal)", marginTop: 4 }}>
                              Safer: {v.alternatives.join(", ")}
                            </div>
                          )}
                        </div>

                        {v.ratio_india_vs_global && v.ratio_india_vs_global >= 1.5 && (
                          <div style={{ fontSize: 18, fontWeight: 900, color: "var(--saffron)" }}>
                            {v.ratio_india_vs_global.toFixed(1)}×
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Ayurvedic overlay */}
                  {g.herb_interactions.length > 0 && (
                    <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px dashed var(--border)" }}>
                      <div className="section-label" style={{ color: "var(--teal)", marginBottom: 10 }}>
                        Ayurvedic {g.gene} interactions
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10 }}>
                        {g.herb_interactions.map((h, i) => (
                          <div key={i} style={{ background: "var(--teal-dim)", padding: 10, borderRadius: 8, border: "1px solid rgba(0,191,165,0.25)" }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)" }}>
                              {h.phytochemical}
                              <span style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 500, marginLeft: 6 }}>{h.effect}</span>
                            </div>
                            <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 4 }}>{h.source_herb}</div>
                            <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.5 }}>{h.interaction}</div>
                            <div style={{ fontSize: 10, color: "var(--text-3)", marginTop: 4, letterSpacing: "0.04em" }}>
                              EVIDENCE · {h.evidence.toUpperCase()}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Data sources */}
            <div className="card" style={{ padding: 18, marginTop: 24 }}>
              <div className="section-label" style={{ marginBottom: 8 }}>Data sources</div>
              <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-2)", fontSize: 13, lineHeight: 1.7 }}>
                {data.data_sources.map((s) => <li key={s}>{s}</li>)}
              </ul>
              <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 10 }}>
                See <a href="/methods" style={{ color: "var(--teal)" }}>/methods</a> for the live data state and validation roadmap.
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
