"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

// /trust-audit — PetriDish Trust & Audit layer (observability).
// Cross-cutting layer wrapping every module's output with an inspectable
// reasoning trail. Per petridish-orchestration-trust-audit-prd.md sec.2.4.

type Tier = {
  value: string;
  description: string;
  clinical_surface_safe: boolean;
};

type RecentTrace = {
  trace_id: string;
  timestamp: string;
  module: string;
  scope: string;
  confidence_tier: string;
  router_rule_fired?: string | null;
  modules_invoked: string[];
  latency_ms?: number | null;
  clinical_surface_safe: boolean;
};

type FullTrace = {
  trace: {
    trace_id: string;
    timestamp: string;
    module: string;
    scope: string;
    confidence_tier: string;
    router_rule_fired?: string | null;
    modules_invoked: string[];
    source_edges: string[];
    model_versions: Record<string, string>;
    request_id?: string | null;
    audit_log_id?: string | null;
    latency_ms?: number | null;
    inputs_summary: Record<string, unknown>;
    output_summary: Record<string, unknown>;
    human_readable_summary?: string | null;
  };
  clinical_surface_safe: boolean;
  storage_note: string;
};

const TIER_COLORS: Record<string, string> = {
  validated: "var(--green, #10b981)",
  wet_lab_confirmed: "var(--green, #10b981)",
  deterministic_routing: "var(--teal)",
  simulated_distribution: "var(--saffron)",
  structurally_predicted: "var(--red)",
  gnn_predicted: "var(--purple, #7c3aed)",
  unclassified: "var(--text-3)",
};

export default function TrustAuditPage() {
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [recent, setRecent] = useState<RecentTrace[]>([]);
  const [lookupId, setLookupId] = useState("");
  const [lookup, setLookup] = useState<FullTrace | null>(null);
  const [lookupErr, setLookupErr] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [runDemoLoading, setRunDemoLoading] = useState(false);
  const [demoResult, setDemoResult] = useState<{ trace_id: string; module: string; scope: string } | null>(null);

  const loadRecent = useCallback(async () => {
    setRefreshing(true);
    try {
      const r = await fetch("/api/trace/recent?limit=30");
      if (r.ok) {
        const d = await r.json();
        setRecent(d.traces ?? []);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/trace/tiers")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d && setTiers(d.tiers ?? []))
      .catch(() => {});
    loadRecent();
    const iv = setInterval(loadRecent, 15000);
    return () => clearInterval(iv);
  }, [loadRecent]);

  const doLookup = useCallback(async (id: string) => {
    setLookup(null); setLookupErr(null);
    if (!id) return;
    try {
      const r = await fetch(`/api/trace/${encodeURIComponent(id)}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || d.error || `Error ${r.status}`);
      setLookup(d as FullTrace);
    } catch (e) {
      setLookupErr(e instanceof Error ? e.message : "error");
    }
  }, []);

  const runDemoAndTrace = async () => {
    setRunDemoLoading(true); setDemoResult(null);
    try {
      // Fire a Discovery link_prediction to produce a real trace end-to-end
      const r = await fetch("/api/discovery/link_prediction", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ experimental_include_predictions: true, phytochemical: "curcumin", top_k: 5, min_score: 0.5 }),
      });
      const d = await r.json();
      if (d.trace_id) {
        setDemoResult({ trace_id: d.trace_id, module: "discovery", scope: "link_prediction_phytochem_enzyme" });
        setLookupId(d.trace_id);
        await doLookup(d.trace_id);
        loadRecent();
      }
    } finally {
      setRunDemoLoading(false);
    }
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 22 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-teal">Trust &amp; Audit Layer</span>
            <span className="badge badge-saffron">Cross-cutting observability</span>
            <span className="badge badge-green">Phase 3 machine-readable trace LIVE</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 14 }}>
            Every output has a reasoning chain.{" "}
            <span className="gradient-text-india">Every claim you can click on.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 900 }}>
            Not a new module — a layer that wraps every existing module (Orchestrator, CardioRisk, Discovery,
            Structural Intelligence) with an inspectable reasoning trail. Every response body already carries
            a <code>trace_id</code>. A single <code>GET /trace/{"{trace_id}"}</code> retrieves which router
            rule fired, which modules were invoked, which model versions ran, and a deterministically-templated
            human-readable summary — no LLM in the audit layer, same discipline as the router.
          </p>
          <p style={{ color: "var(--text-3)", fontSize: 12.5, marginTop: 10, lineHeight: 1.6 }}>
            <strong>Storage:</strong> Phase 1 in-memory ring buffer (non-blocking per PRD Risk §1). Neo4j{" "}
            <code>:QueryTrace</code> durable persistence per PRD §3 is a Phase 2 swap-in behind the same
            <code> GET /trace/{"{id}"}</code> contract.
          </p>
        </div>

        {/* Live demo strip */}
        <div className="card" style={{ padding: 20, marginBottom: 22, borderLeft: "3px solid var(--saffron)" }}>
          <div className="section-label" style={{ marginBottom: 8 }}>End-to-end proof · click and watch</div>
          <p style={{ fontSize: 13, color: "var(--text-2)", marginBottom: 12, lineHeight: 1.6 }}>
            Fires a live Discovery-module prediction on the backend, extracts the returned{" "}
            <code>trace_id</code>, retrieves the full trace, and shows the reasoning chain — proving the
            wire-level tracing loop actually runs across modules.
          </p>
          <button className="btn-primary" onClick={runDemoAndTrace} disabled={runDemoLoading} style={{ padding: "10px 22px", fontSize: 13 }}>
            {runDemoLoading ? "Firing…" : "Run Discovery → get trace_id → retrieve trace →"}
          </button>
          {demoResult && (
            <div style={{ marginTop: 12, padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 12, color: "var(--text-2)", fontFamily: "monospace", lineHeight: 1.55 }}>
              module: <span style={{ color: "var(--saffron)" }}>{demoResult.module}</span> · scope: {demoResult.scope}<br />
              trace_id: <span style={{ color: "var(--text-1)" }}>{demoResult.trace_id}</span>
            </div>
          )}
        </div>

        {/* Confidence tier legend */}
        <div className="card" style={{ padding: 20, marginBottom: 22 }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            <div className="section-label">Shared confidence-tier enum</div>
            <Link href="/api/trace/tiers" style={{ fontSize: 11, color: "var(--saffron)" }}>Raw JSON →</Link>
          </div>
          <p style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 12, lineHeight: 1.55 }}>
            Single source of truth per PRD Risk §2. Every module PRD references these exact values; no module
            redefines its own vocabulary.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 10 }}>
            {tiers.map((t) => (
              <div key={t.value} style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6, borderLeft: `3px solid ${TIER_COLORS[t.value] ?? "var(--text-3)"}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <code style={{ fontSize: 12, fontWeight: 800, color: TIER_COLORS[t.value] ?? "var(--text-3)" }}>{t.value}</code>
                  {t.clinical_surface_safe ? (
                    <span style={{ fontSize: 10, padding: "2px 6px", background: "rgba(16,185,129,0.15)", color: "var(--green, #10b981)", borderRadius: 3, fontWeight: 700 }}>CLINICAL-SAFE</span>
                  ) : (
                    <span style={{ fontSize: 10, padding: "2px 6px", background: "rgba(239,68,68,0.15)", color: "var(--red)", borderRadius: 3, fontWeight: 700 }}>HYPOTHESIS-ONLY</span>
                  )}
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55 }}>{t.description}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Lookup */}
        <div className="card" style={{ padding: 20, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 12 }}>Look up any trace by ID</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
              placeholder="trace-…"
              style={{ flex: 1, minWidth: 300, padding: "8px 12px", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 5, color: "var(--text-1)", fontFamily: "monospace", fontSize: 12.5 }}
            />
            <button className="btn-primary" onClick={() => doLookup(lookupId)} style={{ padding: "8px 20px", fontSize: 13 }}>
              Retrieve
            </button>
          </div>
          {lookupErr && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{lookupErr}</div>}
          {lookup && <TraceCard trace={lookup} />}
        </div>

        {/* Recent traces */}
        <div className="card" style={{ padding: 20, marginBottom: 22 }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
            <div className="section-label">Recent traces {refreshing && <span style={{ fontSize: 10, color: "var(--text-3)", marginLeft: 8 }}>refreshing…</span>}</div>
            <button onClick={loadRecent} style={{ fontSize: 11, background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--text-2)", padding: "4px 10px", borderRadius: 4, cursor: "pointer" }}>
              Refresh
            </button>
          </div>
          <p style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 12 }}>
            Auto-refreshes every 15 seconds. Click any row to load the full trace above.
          </p>
          {recent.length === 0 ? (
            <div style={{ fontSize: 12.5, color: "var(--text-3)", padding: 12, textAlign: "center" }}>
              No traces yet. Hit any wired endpoint (Orchestrator, CardioRisk, Discovery, Structural) and it will appear here.
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)" }}>
                    <th style={thStyle}>trace_id</th>
                    <th style={thStyle}>Module</th>
                    <th style={thStyle}>Scope</th>
                    <th style={thStyle}>Tier</th>
                    <th style={thStyle}>Rule fired</th>
                    <th style={thStyle}>Latency</th>
                    <th style={thStyle}>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((r) => (
                    <tr key={r.trace_id}
                      onClick={() => { setLookupId(r.trace_id); doLookup(r.trace_id); }}
                      style={{ borderBottom: "1px solid var(--border)", cursor: "pointer" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                      <td style={{ padding: "6px 8px", fontFamily: "monospace", fontSize: 10.5, color: "var(--text-1)" }}>{r.trace_id.slice(0, 20)}…</td>
                      <td style={{ padding: "6px 8px", color: "var(--text-1)", fontWeight: 600 }}>{r.module}</td>
                      <td style={{ padding: "6px 8px", color: "var(--text-2)", fontSize: 11 }}>{r.scope}</td>
                      <td style={{ padding: "6px 8px" }}>
                        <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 3, background: TIER_COLORS[r.confidence_tier] ?? "var(--text-3)", color: "#fff", fontWeight: 700 }}>
                          {r.confidence_tier}
                        </span>
                      </td>
                      <td style={{ padding: "6px 8px", fontSize: 10.5, color: "var(--text-3)", fontFamily: "monospace" }}>{r.router_rule_fired ?? "—"}</td>
                      <td style={{ padding: "6px 8px", fontSize: 11, color: "var(--text-2)" }}>{r.latency_ms ?? "—"} ms</td>
                      <td style={{ padding: "6px 8px", fontSize: 10.5, color: "var(--text-3)" }}>{new Date(r.timestamp).toLocaleTimeString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Why this matters */}
        <div className="card" style={{ padding: 20, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 10 }}>Why this is the credibility unlock</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
            {[
              { t: "CRO / pharma R&D", b: "Defends a stratification methodology to their own client or a regulator with a full source trail." },
              { t: "Ayurvedic pharma safety team", b: "Attaches the reasoning trace directly to a regulatory safety filing." },
              { t: "Diagnostic lab", b: "Compliance / QA team audits any past report post-hoc without needing to understand the underlying graph." },
              { t: "Accelerator / investor", b: "Concrete demoable proof that 'deterministic core, auditable by design' isn't a slide claim." },
            ].map((c) => (
              <div key={c.t} style={{ padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)", marginBottom: 4 }}>{c.t}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55 }}>{c.b}</div>
              </div>
            ))}
          </div>
        </div>

        {/* CTA row */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/orchestrator" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Orchestrator</Link>
          <Link href="/cardiorisk" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>CardioRisk</Link>
          <Link href="/discovery" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Discovery</Link>
          <Link href="/structural" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Structural</Link>
          <Link href="/pilot" className="btn-primary" style={{ padding: "12px 22px", fontSize: 13 }}>Show me a lab-compliance-grade trace →</Link>
        </div>

      </div>
    </main>
  );
}

function TraceCard({ trace }: { trace: FullTrace }) {
  const t = trace.trace;
  const tierColor = TIER_COLORS[t.confidence_tier] ?? "var(--text-3)";
  return (
    <div style={{ marginTop: 16, padding: 16, background: "var(--surface-2)", borderRadius: 8, borderLeft: `3px solid ${tierColor}` }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 3, background: tierColor, color: "#fff", fontWeight: 800 }}>
          {t.confidence_tier}
        </span>
        {trace.clinical_surface_safe ? (
          <span style={{ fontSize: 10, padding: "2px 6px", background: "rgba(16,185,129,0.15)", color: "var(--green, #10b981)", borderRadius: 3, fontWeight: 700 }}>CLINICAL-SURFACE-SAFE</span>
        ) : (
          <span style={{ fontSize: 10, padding: "2px 6px", background: "rgba(239,68,68,0.15)", color: "var(--red)", borderRadius: 3, fontWeight: 700 }}>HYPOTHESIS-ONLY</span>
        )}
        <span style={{ fontSize: 10.5, color: "var(--text-3)", marginLeft: "auto" }}>{new Date(t.timestamp).toLocaleString()}</span>
      </div>
      <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.7, fontFamily: "monospace" }}>
        <div>module: <span style={{ color: "var(--text-1)", fontWeight: 700 }}>{t.module}</span></div>
        <div>scope: {t.scope}</div>
        {t.router_rule_fired && <div>router_rule_fired: <span style={{ color: "var(--saffron)" }}>{t.router_rule_fired}</span></div>}
        {t.modules_invoked.length > 0 && <div>modules_invoked: [{t.modules_invoked.join(", ")}]</div>}
        {Object.keys(t.model_versions).length > 0 && (
          <div>model_versions: {Object.entries(t.model_versions).map(([k, v]) => `${k}=${v}`).join(" · ")}</div>
        )}
        {t.source_edges.length > 0 && <div>source_edges: [{t.source_edges.slice(0, 8).join(", ")}{t.source_edges.length > 8 ? `, +${t.source_edges.length - 8} more` : ""}]</div>}
        <div>latency: {t.latency_ms} ms</div>
        <div>request_id: {t.request_id}</div>
        <div>audit_log_id: {t.audit_log_id}</div>
      </div>
      {t.human_readable_summary && (
        <div style={{ marginTop: 12, padding: 12, background: "var(--bg)", borderRadius: 6, fontSize: 12, color: "var(--text-1)", lineHeight: 1.7, fontFamily: "monospace", whiteSpace: "pre-wrap" }}>
          {t.human_readable_summary}
        </div>
      )}
      <div style={{ fontSize: 10.5, color: "var(--text-3)", marginTop: 10 }}>{trace.storage_note}</div>
    </div>
  );
}

const thStyle: React.CSSProperties = {
  textAlign: "left", padding: "6px 8px", color: "var(--text-3)", fontWeight: 600, fontSize: 10.5,
};
