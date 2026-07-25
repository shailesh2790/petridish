"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// /discovery - PetriDish Discovery Module. Structurally SEPARATE from every
// clinical module. Predictions are hypotheses, not facts. Hard architectural
// boundary per petridish-discovery-gnn-module-prd.md sec.1.

type LinkPrediction = {
  phytochemical: string;
  candidate_enzyme: string;
  score: number;
  shared_cyp_family_with_documented_target: boolean;
  documented_targets_of_phytochem: string[];
  validated: false;
  model_version: string;
  prediction_edge_type: string;
};

type LinkResponse = {
  api_version: string;
  engine_version: string;
  request_id: string;
  latency_ms: number;
  n_candidates_returned: number;
  predictions: LinkPrediction[];
  prediction_backend: {
    model_version: string;
    backend_type: string;
    graphsage_swap_pending: boolean;
  };
  confidence_note: string;
  disclaimer: string;
};

type VariantResponse = {
  api_version: string;
  request_id: string;
  latency_ms: number;
  classification: {
    input_rsid: string;
    input_status: string;
    gene_inferred: string | null;
    distribution: Record<string, number>;
    top_effect: string | null;
    top_effect_confidence: number;
    n_labeled_neighbors_in_gene?: number;
    small_sample_size_discount_applied?: number;
    note: string;
  };
  predicted_effect: string | null;
  predicted_effect_confidence: number;
  predicted_effect_model_version: string;
  predicted_effect_property_schema_note: string;
  confidence_note: string;
  disclaimer: string;
};

type VersionInfo = {
  phytochemicals_supported_v0: string[];
  candidate_enzymes_v0: string[];
  labeled_variant_substrate_size: number;
  effect_categories: string[];
};

const confidenceColor = (score: number): string => {
  if (score >= 0.65) return "var(--saffron)";
  if (score >= 0.45) return "var(--teal)";
  return "var(--text-3)";
};

export default function DiscoveryPage() {
  const [tab, setTab] = useState<"link" | "variant">("link");
  const [version, setVersion] = useState<VersionInfo | null>(null);

  useEffect(() => {
    fetch("/api/discovery/version")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d && setVersion(d))
      .catch(() => setVersion(null));
  }, []);

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 22 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-purple">Discovery Module</span>
            <span className="badge badge-saffron">Hypothesis generation · Phase 3 API live</span>
            <span className="badge badge-teal">Structurally separate from clinical modules</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 14 }}>
            What is structurally plausible,{" "}
            <span className="gradient-text-india">but not yet documented?</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 900 }}>
            Every clinical PetriDish module answers <em>what is documented</em>. Discovery
            answers <em>what is plausible</em> — ranking undocumented phytochemical-enzyme
            candidate edges and estimating pathogenicity for variants absent from gnomAD.
            Backed by graph topology in Phase 1; GraphSAGE (Neo4j GDS) swap-in behind the
            same contract when compute is allocated.
          </p>
        </div>

        {/* Hard guardrail banner - always visible */}
        <div style={{
          padding: 18, marginBottom: 22, borderRadius: 10,
          background: "rgba(239, 68, 68, 0.06)",
          border: "2px solid var(--red)",
        }}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <div style={{ fontSize: 22 }}>⚠️</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 900, color: "var(--red)", letterSpacing: "0.05em", marginBottom: 6 }}>
                HYPOTHESIS GENERATION — NOT VALIDATED FACT
              </div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>
                Every output on this page is a computational prediction scored on graph topology, <strong>not</strong> a
                literature-sourced or clinically confirmed relationship. Predictions are stored in schema-separated
                <code style={{ padding: "1px 5px", background: "var(--surface-2)", borderRadius: 3, margin: "0 3px" }}>PREDICTED_TARGETS</code>
                edges (never merged with documented <code style={{ padding: "1px 5px", background: "var(--surface-2)", borderRadius: 3 }}>TARGETS</code>)
                and <code style={{ padding: "1px 5px", background: "var(--surface-2)", borderRadius: 3, margin: "0 3px" }}>predicted_effect</code>
                properties (never merged with documented <code style={{ padding: "1px 5px", background: "var(--surface-2)", borderRadius: 3 }}>effect</code>).
                Top-ranked predictions require literature cross-check before any external or wet-lab use.
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
          {[
            { id: "link", label: "Link prediction", sub: "Phytochemical → Enzyme candidates" },
            { id: "variant", label: "Variant classification", sub: "VUS structural pathogenicity" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as "link" | "variant")}
              style={{
                padding: "10px 16px", fontSize: 13, fontWeight: 700,
                background: tab === t.id ? "var(--purple, #7c3aed)" : "var(--surface-2)",
                color: tab === t.id ? "#fff" : "var(--text-2)",
                border: `1px solid ${tab === t.id ? "var(--purple, #7c3aed)" : "var(--border)"}`,
                borderRadius: 6, cursor: "pointer", textAlign: "left",
              }}
            >
              <div>{t.label}</div>
              <div style={{ fontSize: 10, opacity: 0.7, marginTop: 2 }}>{t.sub}</div>
            </button>
          ))}
        </div>

        {tab === "link" && <LinkPredictionPanel version={version} />}
        {tab === "variant" && <VariantClassificationPanel version={version} />}

        {/* Architecture note */}
        <div className="card" style={{ padding: 20, marginTop: 24 }}>
          <div className="section-label" style={{ marginBottom: 10 }}>Why Discovery is a separate module</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
            {[
              { t: "Schema separation", b: "PREDICTED_TARGETS edges and predicted_effect properties are never merged with their documented counterparts. Zero code path where a prediction can be returned as a fact." },
              { t: "No orchestrator wiring", b: "Discovery output does not route through the orchestration layer. It is queryable only via /discovery/*, never via IndoPGx / CardioRisk / AyurBridge read paths." },
              { t: "Mandatory acknowledgement", b: "Every prediction endpoint refuses to respond unless the caller sets experimental_include_predictions=true — an explicit acknowledgement that the output is not a validated fact." },
              { t: "Swappable backend", b: "Phase 1 scoring is a documented topology heuristic (model_version topology-heuristic-v0). GraphSAGE + Neo4j GDS pipeline per PRD §5 plugs in behind the same contract when compute is allocated." },
            ].map((c) => (
              <div key={c.t} style={{ padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)", marginBottom: 4 }}>{c.t}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55 }}>{c.b}</div>
              </div>
            ))}
          </div>
        </div>

        {/* CTA row */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
          <Link href="/api/discovery/model_versions" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Model versions JSON →</Link>
          <Link href="/methods" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Methods & data ledger</Link>
          <Link href="/orchestrator" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Orchestration layer</Link>
          <Link href="/pilot" className="btn-primary" style={{ padding: "12px 22px", fontSize: 13 }}>Wet-lab validation partnership →</Link>
        </div>
      </div>
    </main>
  );
}

// ─── Link prediction panel ─────────────────────────────────────────────────

function LinkPredictionPanel({ version }: { version: VersionInfo | null }) {
  const [phy, setPhy] = useState<string>("");
  const [topK, setTopK] = useState(20);
  const [minScore, setMinScore] = useState(0.30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<LinkResponse | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      const body = {
        experimental_include_predictions: true,
        phytochemical: phy || undefined,
        top_k: topK,
        min_score: minScore,
      };
      const r = await fetch("/api/discovery/link_prediction", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || d.error || `Error ${r.status}`);
      setOut(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "error");
    } finally { setLoading(false); }
  };

  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 8, marginBottom: 6, alignItems: "center" }}>
          <span style={{ fontSize: 14, fontWeight: 800 }}>Phytochemical → Enzyme candidate edges</span>
          <span style={{ fontSize: 10, padding: "2px 6px", background: "var(--surface-2)", color: "var(--text-3)", borderRadius: 3, fontWeight: 700, letterSpacing: "0.06em" }}>LINK PREDICTION · v0</span>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.6 }}>
          Ranks undocumented phytochemical-enzyme pairs by topology-heuristic plausibility.
          Leave &quot;phytochemical&quot; blank to rank across the whole substrate, or pick one
          to focus. Documented literature edges are excluded from output.
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Phytochemical (optional)
          <select value={phy} onChange={(e) => setPhy(e.target.value)} style={selectStyle}>
            <option value="">— rank across all —</option>
            {(version?.phytochemicals_supported_v0 ?? []).map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Top K
          <input type="number" min={1} max={100} value={topK} onChange={(e) => setTopK(Number(e.target.value))} style={inputStyle} />
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Min score
          <input type="number" min={0} max={1} step={0.05} value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} style={inputStyle} />
        </label>
      </div>

      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>
        {loading ? "Scoring…" : "Rank candidate edges →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}

      {out && (
        <div style={{ marginTop: 18 }}>
          <div style={{ display: "flex", gap: 12, marginBottom: 12, fontSize: 11.5, color: "var(--text-3)" }}>
            <span>Returned: <strong style={{ color: "var(--text-1)" }}>{out.n_candidates_returned}</strong></span>
            <span>Model: <code style={{ color: "var(--saffron)" }}>{out.prediction_backend.model_version}</code></span>
            <span>Backend: <code style={{ color: "var(--text-2)" }}>{out.prediction_backend.backend_type}</code></span>
            <span>Latency: {out.latency_ms} ms</span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <th style={thStyle}>Phytochemical</th>
                  <th style={thStyle}>Candidate enzyme</th>
                  <th style={thStyle}>Score</th>
                  <th style={thStyle}>Shared CYP family?</th>
                  <th style={thStyle}>Documented targets of phytochem</th>
                </tr>
              </thead>
              <tbody>
                {out.predictions.map((p, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "8px 10px", color: "var(--text-1)", fontFamily: "monospace" }}>{p.phytochemical}</td>
                    <td style={{ padding: "8px 10px", color: "var(--text-1)", fontWeight: 600 }}>{p.candidate_enzyme}</td>
                    <td style={{ padding: "8px 10px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{ width: 80, height: 6, background: "var(--surface-2)", borderRadius: 3, overflow: "hidden" }}>
                          <div style={{ width: `${p.score * 100}%`, height: "100%", background: confidenceColor(p.score) }} />
                        </div>
                        <span style={{ color: confidenceColor(p.score), fontWeight: 700 }}>{p.score.toFixed(2)}</span>
                      </div>
                    </td>
                    <td style={{ padding: "8px 10px" }}>
                      {p.shared_cyp_family_with_documented_target ? (
                        <span style={{ fontSize: 11, color: "var(--saffron)", fontWeight: 700 }}>YES</span>
                      ) : (
                        <span style={{ fontSize: 11, color: "var(--text-3)" }}>no</span>
                      )}
                    </td>
                    <td style={{ padding: "8px 10px", fontSize: 11, color: "var(--text-2)" }}>
                      {p.documented_targets_of_phytochem.join(", ") || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: 14, padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55 }}>
            <strong style={{ color: "var(--saffron)" }}>Confidence note:</strong> {out.confidence_note}
          </div>
          <div style={{ marginTop: 8, padding: 12, background: "rgba(239, 68, 68, 0.06)", borderRadius: 6, fontSize: 11, color: "var(--red)", lineHeight: 1.55, border: "1px solid var(--red)" }}>
            <strong>Hard guardrail:</strong> {out.disclaimer}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Variant classification panel ──────────────────────────────────────────

function VariantClassificationPanel({ version }: { version: VersionInfo | null }) {
  const [rsid, setRsid] = useState("rs796052033");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<VariantResponse | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      const r = await fetch("/api/discovery/variant_classification", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ experimental_include_predictions: true, variant_rsid: rsid }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || d.error || `Error ${r.status}`);
      setOut(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "error");
    } finally { setLoading(false); }
  };

  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 8, marginBottom: 6, alignItems: "center" }}>
          <span style={{ fontSize: 14, fontWeight: 800 }}>Variant effect classification (VUS proxy)</span>
          <span style={{ fontSize: 10, padding: "2px 6px", background: "var(--surface-2)", color: "var(--text-3)", borderRadius: 3, fontWeight: 700, letterSpacing: "0.06em" }}>NODE CLASSIFICATION · v0</span>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.6 }}>
          For an rsID with unknown effect, returns a probability distribution over
          CPIC effect categories weighted by same-gene labeled-neighbor frequency.
          Small-sample confidence discount applied per PRD §7. Try <code>rs796052033</code>
          (unlabeled), or a labeled variant like <code>rs4244285</code> to see
          the labeled-passthrough path.
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, alignItems: "flex-end", marginBottom: 14, flexWrap: "wrap" }}>
        <label style={{ fontSize: 12, color: "var(--text-3)", flex: 1, minWidth: 220 }}>Variant rsID
          <input value={rsid} onChange={(e) => setRsid(e.target.value)} style={inputStyle} placeholder="rs796052033" />
        </label>
        <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>
          {loading ? "Classifying…" : "Estimate effect →"}
        </button>
      </div>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}
      {version && (
        <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 4 }}>
          Substrate: <strong style={{ color: "var(--text-2)" }}>{version.labeled_variant_substrate_size}</strong> labeled variants
          across {version.effect_categories.length} CPIC effect categories.
        </div>
      )}

      {out && (
        <div style={{ marginTop: 18 }}>
          <div style={{ display: "flex", gap: 12, marginBottom: 12, fontSize: 11.5, color: "var(--text-3)", flexWrap: "wrap" }}>
            <span>Input: <code style={{ color: "var(--text-1)" }}>{out.classification.input_rsid}</code></span>
            <span>Status: <strong style={{ color: "var(--saffron)" }}>{out.classification.input_status}</strong></span>
            <span>Gene: <strong style={{ color: "var(--text-1)" }}>{out.classification.gene_inferred ?? "—"}</strong></span>
            <span>Model: <code style={{ color: "var(--saffron)" }}>{out.predicted_effect_model_version}</code></span>
            <span>Latency: {out.latency_ms} ms</span>
          </div>

          <div className="card" style={{ padding: 16, background: "var(--surface-2)", marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 4 }}>Top predicted effect</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: "var(--purple, #7c3aed)" }}>
              {out.predicted_effect ?? "— (uninformative prior)"}
            </div>
            <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>
              Confidence: <strong style={{ color: "var(--saffron)" }}>{(out.predicted_effect_confidence * 100).toFixed(1)}%</strong>
              {out.classification.small_sample_size_discount_applied !== undefined && (
                <> · Small-sample discount: {(out.classification.small_sample_size_discount_applied * 100).toFixed(0)}%</>
              )}
              {out.classification.n_labeled_neighbors_in_gene !== undefined && (
                <> · N labeled neighbors: {out.classification.n_labeled_neighbors_in_gene}</>
              )}
            </div>
          </div>

          <div className="section-label" style={{ marginBottom: 8 }}>Distribution over effect categories</div>
          <div style={{ display: "grid", gap: 4, marginBottom: 12 }}>
            {Object.entries(out.classification.distribution)
              .sort(([, a], [, b]) => b - a)
              .map(([effect, p]) => (
                <div key={effect} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ width: 180, fontSize: 11.5, color: "var(--text-2)" }}>{effect}</div>
                  <div style={{ flex: 1, height: 8, background: "var(--surface-2)", borderRadius: 4, overflow: "hidden" }}>
                    <div style={{ width: `${p * 100}%`, height: "100%", background: p > 0.3 ? "var(--purple, #7c3aed)" : "var(--text-3)" }} />
                  </div>
                  <div style={{ width: 50, textAlign: "right", fontSize: 11.5, color: "var(--text-1)", fontWeight: 700, fontFamily: "monospace" }}>
                    {(p * 100).toFixed(1)}%
                  </div>
                </div>
              ))}
          </div>

          <div style={{ marginTop: 10, padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55 }}>
            <strong style={{ color: "var(--saffron)" }}>Schema note:</strong> {out.predicted_effect_property_schema_note}
          </div>
          <div style={{ marginTop: 8, padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55 }}>
            <strong style={{ color: "var(--saffron)" }}>Confidence note:</strong> {out.confidence_note}
          </div>
          <div style={{ marginTop: 8, padding: 12, background: "rgba(239, 68, 68, 0.06)", borderRadius: 6, fontSize: 11, color: "var(--red)", lineHeight: 1.55, border: "1px solid var(--red)" }}>
            <strong>Hard guardrail:</strong> {out.disclaimer}
          </div>
        </div>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  display: "block", marginTop: 4, padding: "6px 10px", width: "100%",
  background: "var(--surface-2)", border: "1px solid var(--border)",
  borderRadius: 5, color: "var(--text-1)", fontSize: 12.5,
};
const selectStyle: React.CSSProperties = { ...inputStyle };
const thStyle: React.CSSProperties = {
  textAlign: "left", padding: "8px 10px", color: "var(--text-3)", fontWeight: 600, fontSize: 11,
};
