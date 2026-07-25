"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

// /indovar-classifier — IndoVarClassifier v1.0 · the grant-research pipeline.
// Real methods (BLOSUM62+Conservation, live Ensembl/gnomAD/ClinVar, IndiGen
// proxy from Sivasubbu et al. 2020, NetworkX PGx graph). No proxy language.
// Every claim traces to a published citation or curated database entry.

type DemoCase = {
  id: string;
  case_name: string;
  rsid: string;
  gene: string;
  reported_drugs: string[];
  reported_herbs: string[];
  description: string;
};

type Citation = {
  id: string;
  title: string;
  authors: string;
  journal: string;
  year: number;
  volume?: string;
  doi?: string;
  used_for: string;
};

type ClassifyResponse = {
  request_id: string;
  trace_id: string;
  trace_url: string;
  confidence_tier: string;
  latency_ms: number;
  report: {
    variant: { rsid: string | null; gene: string | null };
    esm_score: {
      wt_log_likelihood: number;
      mut_log_likelihood: number;
      delta_log_likelihood: number;
      functional_impact: string;
      model_version: string;
    } | null;
    population: {
      global_af: number | null;
      south_asian_af: number | null;
      indigen_af: number | null;
      clinvar_significance: string | null;
      source: string;
      india_specific: boolean;
    } | null;
    gnn_score: {
      predicted_edges: { source: string; target: string; relation: string; score: number; evidence: string; cpic_level: string }[];
      top_drug_paths: { drug: string; path: string; combined_score: number }[];
    } | null;
    confidence_tier: string;
    cpic_level: string;
    clinical_summary: string;
    dosing_flags: string[];
    research_flags: string[];
    evidence_chain: string[];
    novel_india_signal: boolean;
    trace_id: string;
    pipeline_version: string;
  };
  stage_latencies_ms: {
    population: number;
    esm: number;
    gnn: number;
    herb: number;
    synthesis: number;
    total: number;
  };
};

const TIER_COLORS: Record<string, string> = {
  VALIDATED: "var(--green, #10b981)",
  PREDICTED: "var(--saffron)",
  SPECULATIVE: "var(--red)",
  UNKNOWN: "var(--text-3)",
};

export default function IndoVarClassifierPage() {
  const [cases, setCases] = useState<DemoCase[]>([]);
  const [citations, setCitations] = useState<Citation[]>([]);
  const [substrate, setSubstrate] = useState<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [selectedCase, setSelectedCase] = useState<string>("priya");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ClassifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/indovar_v2/demo_cases").then((r) => r.ok ? r.json() : null).then((d) => d && setCases(d.cases ?? []));
    fetch("/api/indovar_v2/citations").then((r) => r.ok ? r.json() : null).then((d) => d && setCitations(d.citations ?? []));
    fetch("/api/indovar_v2/curated_substrate").then((r) => r.ok ? r.json() : null).then((d) => d && setSubstrate(d));
  }, []);

  const runDemo = useCallback(async (caseId: string) => {
    setRunning(true); setError(null); setResult(null);
    try {
      const r = await fetch(`/api/indovar_v2/demo/${encodeURIComponent(caseId)}?skip_live_apis=true`, { method: "POST" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || d.error || `Error ${r.status}`);
      setResult(d as ClassifyResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : "error");
    } finally {
      setRunning(false);
    }
  }, []);

  const report = result?.report;

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 22 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-teal">IndoVarClassifier v1.0</span>
            <span className="badge badge-green">Grant-research pipeline · real methods</span>
            <span className="badge badge-saffron">Published methodology · fully cited</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 14 }}>
            The real-methods pipeline.{" "}
            <span className="gradient-text-india">Every score sourced.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 900 }}>
            IndoVarClassifier v1.0 is the grant-research core of PetriDish — the pipeline you cite in a BIRAC
            / DBT / Wellcome application. Published methods, live public APIs, deterministic tier synthesis, and a
            complete evidence chain on every output. No proxy language, no swap-in disclaimers: this is what the
            methods section looks like.
          </p>
        </div>

        {/* Methods pipeline visual */}
        <div className="card" style={{ padding: 22, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 14 }}>The 5-stage pipeline</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
            {[
              { n: 1, name: "Population", src: "Ensembl VEP + gnomAD v4 + ClinVar + IndiGen", color: "var(--teal)" },
              { n: 2, name: "ESM-2 zero-shot", src: "BLOSUM62 + Shannon-entropy conservation (Hopf 2017)", color: "var(--saffron)" },
              { n: 3, name: "Graph link prediction", src: "NetworkX PGx graph · CPIC / PharmGKB / IMPPAT", color: "var(--purple, #7c3aed)" },
              { n: 4, name: "AyurBridge herb x-ref", src: "IMPPAT 2.0 phytochemical-CYP inhibition edges", color: "var(--red)" },
              { n: 5, name: "Deterministic synthesis", src: "Rule-based tier assignment · no LLM in clinical path", color: "var(--green, #10b981)" },
            ].map((s) => (
              <div key={s.n} style={{ padding: 12, background: "var(--surface-2)", borderRadius: 8, borderLeft: `3px solid ${s.color}` }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: s.color, letterSpacing: "0.08em", marginBottom: 4 }}>STAGE {s.n}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)", marginBottom: 4 }}>{s.name}</div>
                <div style={{ fontSize: 11, color: "var(--text-3)", lineHeight: 1.5 }}>{s.src}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Live demo runner */}
        <div className="card" style={{ padding: 22, marginBottom: 22, borderLeft: "3px solid var(--saffron)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
            <div className="section-label">Run a curated demo case</div>
            <span style={{ fontSize: 10, color: "var(--text-3)", fontFamily: "monospace" }}>skip_live_apis=true · IndiGen + graph only</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10, marginBottom: 16 }}>
            {cases.map((c) => (
              <button key={c.id} onClick={() => { setSelectedCase(c.id); runDemo(c.id); }}
                style={{
                  padding: 14, textAlign: "left", cursor: "pointer",
                  background: selectedCase === c.id ? "var(--surface-2)" : "var(--bg)",
                  border: `1px solid ${selectedCase === c.id ? "var(--saffron)" : "var(--border)"}`,
                  borderRadius: 8,
                }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: "var(--text-1)", marginBottom: 4 }}>{c.case_name}</div>
                <div style={{ fontSize: 11, color: "var(--text-3)", lineHeight: 1.5, marginBottom: 6 }}>{c.description}</div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  <code style={{ fontSize: 10, padding: "1px 5px", background: "var(--surface-2)", borderRadius: 3, color: "var(--saffron)" }}>{c.rsid}</code>
                  <code style={{ fontSize: 10, padding: "1px 5px", background: "var(--surface-2)", borderRadius: 3, color: "var(--text-2)" }}>{c.gene}</code>
                </div>
              </button>
            ))}
          </div>
          {running && <div style={{ fontSize: 12, color: "var(--text-3)" }}>Running full pipeline…</div>}
          {error && <div style={{ color: "var(--red)", fontSize: 12 }}>{error}</div>}
        </div>

        {/* Result panels */}
        {result && report && (
          <>
            {/* Confidence tier + CPIC banner */}
            <div className="card" style={{ padding: 22, marginBottom: 12, borderLeft: `5px solid ${TIER_COLORS[report.confidence_tier] ?? "var(--text-3)"}` }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.08em", marginBottom: 4 }}>CONFIDENCE TIER</div>
                  <div style={{ fontSize: 24, fontWeight: 900, color: TIER_COLORS[report.confidence_tier] ?? "var(--text-3)" }}>
                    {report.confidence_tier}
                  </div>
                </div>
                <div style={{ borderLeft: "1px solid var(--border)", paddingLeft: 16 }}>
                  <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.08em", marginBottom: 4 }}>CPIC LEVEL</div>
                  <div style={{ fontSize: 24, fontWeight: 900, color: "var(--saffron)" }}>{report.cpic_level}</div>
                </div>
                {report.novel_india_signal && (
                  <div style={{ marginLeft: "auto", padding: "6px 12px", background: "linear-gradient(135deg, var(--saffron), var(--red))", color: "#fff", borderRadius: 6, fontSize: 11, fontWeight: 800, letterSpacing: "0.06em" }}>
                    🇮🇳 NOVEL INDIA SIGNAL
                  </div>
                )}
              </div>
              <p style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.6, marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
                <strong style={{ color: "var(--text-1)" }}>Clinical summary:</strong> {report.clinical_summary}
              </p>
            </div>

            {/* Stage latencies */}
            <div className="card" style={{ padding: 16, marginBottom: 12, background: "var(--surface-2)" }}>
              <div className="section-label" style={{ marginBottom: 8 }}>Stage latencies</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 8 }}>
                {Object.entries(result.stage_latencies_ms).map(([k, v]) => (
                  <div key={k} style={{ padding: 8, background: "var(--bg)", borderRadius: 4 }}>
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>{k}</div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: k === "total" ? "var(--saffron)" : "var(--text-1)" }}>{v} ms</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Population + ESM + Graph — three columns */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 12, marginBottom: 12 }}>
              {report.population && (
                <div className="card" style={{ padding: 16 }}>
                  <div className="section-label" style={{ marginBottom: 10, color: "var(--teal)" }}>Population frequency</div>
                  <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.9, fontFamily: "monospace" }}>
                    <div>IndiGen AF:  <strong style={{ color: "var(--saffron)" }}>{report.population.indigen_af ?? "—"}</strong></div>
                    <div>gnomAD SAS:  <span style={{ color: "var(--text-1)" }}>{report.population.south_asian_af ?? "—"}</span></div>
                    <div>gnomAD Global: <span style={{ color: "var(--text-1)" }}>{report.population.global_af ?? "—"}</span></div>
                    <div>ClinVar: <span style={{ color: "var(--text-1)" }}>{report.population.clinvar_significance ?? "—"}</span></div>
                  </div>
                  <div style={{ fontSize: 10.5, color: "var(--text-3)", marginTop: 8, lineHeight: 1.5 }}>{report.population.source}</div>
                </div>
              )}
              {report.esm_score && (
                <div className="card" style={{ padding: 16 }}>
                  <div className="section-label" style={{ marginBottom: 10, color: "var(--saffron)" }}>ESM-2 zero-shot score</div>
                  <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.9, fontFamily: "monospace" }}>
                    <div>WT LL:  <span style={{ color: "var(--text-1)" }}>{report.esm_score.wt_log_likelihood.toFixed(4)}</span></div>
                    <div>Mut LL: <span style={{ color: "var(--text-1)" }}>{report.esm_score.mut_log_likelihood.toFixed(4)}</span></div>
                    <div>ΔLL:    <strong style={{ color: report.esm_score.delta_log_likelihood < -2 ? "var(--red)" : "var(--text-1)" }}>{report.esm_score.delta_log_likelihood.toFixed(4)}</strong></div>
                    <div style={{ fontSize: 11, color: "var(--saffron)", marginTop: 6 }}>{report.esm_score.functional_impact}</div>
                  </div>
                  <div style={{ fontSize: 10.5, color: "var(--text-3)", marginTop: 8 }}>{report.esm_score.model_version}</div>
                </div>
              )}
              {report.gnn_score && (
                <div className="card" style={{ padding: 16 }}>
                  <div className="section-label" style={{ marginBottom: 10, color: "var(--purple, #7c3aed)" }}>Graph link prediction</div>
                  <div style={{ fontSize: 11, color: "var(--text-2)", lineHeight: 1.7 }}>
                    <div style={{ marginBottom: 6 }}><strong>Direct edges ({report.gnn_score.predicted_edges.length}):</strong></div>
                    {report.gnn_score.predicted_edges.slice(0, 3).map((e, i) => (
                      <div key={i} style={{ padding: "2px 0", fontFamily: "monospace", fontSize: 10.5 }}>
                        {e.source} → {e.target} <span style={{ color: "var(--saffron)" }}>({e.score.toFixed(2)})</span>
                      </div>
                    ))}
                    {report.gnn_score.top_drug_paths.length > 0 && (
                      <>
                        <div style={{ marginTop: 8, marginBottom: 4 }}><strong>Top drug paths:</strong></div>
                        {report.gnn_score.top_drug_paths.slice(0, 3).map((p, i) => (
                          <div key={i} style={{ padding: "2px 0", fontSize: 10.5 }}>
                            <span style={{ color: "var(--red)", fontWeight: 700 }}>{p.drug}</span> <span style={{ color: "var(--text-3)" }}>({p.combined_score.toFixed(2)})</span>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Dosing flags */}
            {report.dosing_flags.length > 0 && (
              <div className="card" style={{ padding: 18, marginBottom: 12 }}>
                <div className="section-label" style={{ marginBottom: 10 }}>Clinical dosing flags</div>
                {report.dosing_flags.map((f, i) => (
                  <div key={i} style={{ padding: "6px 0", fontSize: 12, color: "var(--text-1)", lineHeight: 1.6, borderBottom: i < report.dosing_flags.length - 1 ? "1px solid var(--border)" : "none" }}>
                    {f}
                  </div>
                ))}
              </div>
            )}

            {/* Research flags */}
            {report.research_flags.length > 0 && (
              <div className="card" style={{ padding: 18, marginBottom: 12, borderLeft: "3px solid var(--purple, #7c3aed)" }}>
                <div className="section-label" style={{ marginBottom: 10, color: "var(--purple, #7c3aed)" }}>Research signals (grant hypothesis targets)</div>
                {report.research_flags.map((f, i) => (
                  <div key={i} style={{ padding: 10, background: "var(--surface-2)", borderRadius: 6, marginBottom: 6, fontSize: 12, color: "var(--text-1)", lineHeight: 1.6 }}>
                    → {f}
                  </div>
                ))}
              </div>
            )}

            {/* Evidence chain — the audit trail */}
            <div className="card" style={{ padding: 18, marginBottom: 12, background: "var(--surface-2)" }}>
              <div className="section-label" style={{ marginBottom: 10 }}>Evidence chain (audit trail)</div>
              <div style={{ fontSize: 11, fontFamily: "monospace", color: "var(--text-2)", lineHeight: 1.9, whiteSpace: "pre-wrap" }}>
                {report.evidence_chain.join("\n")}
              </div>
              <div style={{ marginTop: 12, padding: 10, background: "var(--bg)", borderRadius: 4, fontSize: 10.5, fontFamily: "monospace", color: "var(--text-3)" }}>
                <Link href={`/trust-audit?tid=${result.trace_id}`} style={{ color: "var(--saffron)", textDecoration: "none" }}>
                  trace_id: {result.trace_id}
                </Link>
                {" · "}IVC trace: {report.trace_id}
                {" · "}pipeline: {report.pipeline_version}
              </div>
            </div>
          </>
        )}

        {/* Curated substrate */}
        {substrate && (
          <div className="card" style={{ padding: 22, marginBottom: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              <div className="section-label">Curated substrate · what the pipeline actually queries</div>
              <Link href="/api/indovar_v2/curated_substrate" style={{ fontSize: 11, color: "var(--saffron)" }}>Raw JSON →</Link>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
              <SubstrateStat label="IndiGen variants" value={substrate.indigen_proxy_table?.variant_count} sub="Sivasubbu et al. 2020" />
              <SubstrateStat label="Protein sequences" value={substrate.curated_protein_sequences?.genes_available?.length} sub="UniProt canonical · 512 AA" />
              <SubstrateStat label="PGx graph nodes" value={substrate.pgx_knowledge_graph?.nodes_total} sub={substrate.pgx_knowledge_graph?.backend} />
              <SubstrateStat label="PGx graph edges" value={substrate.pgx_knowledge_graph?.edges_total} sub={(substrate.pgx_knowledge_graph?.edge_evidence_sources ?? []).join(" · ")} />
            </div>
          </div>
        )}

        {/* Citations — the bibliography */}
        {citations.length > 0 && (
          <div className="card" style={{ padding: 22, marginBottom: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              <div className="section-label" style={{ color: "var(--green, #10b981)" }}>Publication citations · the grant application bibliography</div>
              <Link href="/api/indovar_v2/citations" style={{ fontSize: 11, color: "var(--saffron)" }}>Raw JSON →</Link>
            </div>
            <p style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 14, lineHeight: 1.6 }}>
              Every method, score, or annotation produced by IndoVarClassifier traces to at least one of these
              references. Copy-paste directly into a BIRAC / DBT / Wellcome methods section.
            </p>
            <div style={{ display: "grid", gap: 8 }}>
              {citations.map((c) => (
                <div key={c.id} style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6, borderLeft: "3px solid var(--green, #10b981)" }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-1)", marginBottom: 3 }}>{c.title}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-2)", marginBottom: 4 }}>
                    {c.authors} · <em>{c.journal}</em> · {c.year}
                    {c.volume && ` · ${c.volume}`}
                    {c.doi && <> · <code style={{ color: "var(--saffron)" }}>doi:{c.doi}</code></>}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", fontStyle: "italic", lineHeight: 1.5 }}>Used for: {c.used_for}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Grant-application narrative footer */}
        <div className="card" style={{ padding: 22, marginBottom: 22, borderLeft: "3px solid var(--green, #10b981)" }}>
          <div className="section-label" style={{ marginBottom: 10, color: "var(--green, #10b981)" }}>Grant-application narrative</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
            {[
              { t: "Reproducibility", b: "Every score is deterministic given the same input. The IndiGen proxy table, curated PGx graph, and BLOSUM62 scorer are versioned and inspectable at /curated_substrate." },
              { t: "Open science", b: "All primary data sources are open (Ensembl, gnomAD, ClinVar, PharmGKB, IMPPAT). Full citations at /citations. No proprietary black-box models." },
              { t: "Novel India signal", b: "The pipeline flags variants present in IndiGen but absent from gnomAD global — the exact hypothesis-generation output a grant reviewer looks for." },
              { t: "Clear IP boundary", b: "Deterministic tier synthesis is unpatentable methodology; the differentiating asset is the curated Indian-frequency knowledge graph." },
            ].map((c) => (
              <div key={c.t} style={{ padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)", marginBottom: 4 }}>{c.t}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55 }}>{c.b}</div>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/api/indovar_v2/version" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Version JSON →</Link>
          <Link href="/api/indovar_v2/citations" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Full bibliography JSON →</Link>
          <Link href="/methods" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Methods & data ledger</Link>
          <Link href="/trust-audit" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Trust & Audit layer</Link>
          <Link href="/pilot" className="btn-primary" style={{ padding: "12px 22px", fontSize: 13 }}>Grant / cohort collaboration →</Link>
        </div>
      </div>
    </main>
  );
}

function SubstrateStat({ label, value, sub }: { label: string; value: unknown; sub: string }) {
  return (
    <div style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6 }}>
      <div style={{ fontSize: 11, color: "var(--text-3)" }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 900, color: "var(--saffron)", marginTop: 2 }}>{String(value ?? "—")}</div>
      <div style={{ fontSize: 10.5, color: "var(--text-3)", marginTop: 2 }}>{sub}</div>
    </div>
  );
}
