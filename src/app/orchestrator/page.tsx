"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// /orchestrator — the lab-facing infrastructure pitch. Per
// petridishinterpretationlayer.md Track A: PetriDish sits UNDERNEATH the
// diagnostic lab's existing reporting pipeline, not next to it. This page
// shows the four-layer architecture, the deterministic routing rules table,
// and a live demo of the standardized clinical report envelope.

type RoutingDecision = {
  rule_id: string;
  module: string;
  module_status: "live" | "phase_2_stub";
  downstream_endpoint: string | null;
  variant: string;
  gene: string;
};

type Finding = {
  rsid: string;
  gene: string;
  star_allele?: string;
  severity: string;
  carrier_state: string;
  af_india: number | null;
  af_global: number | null;
  affected_drugs: string[];
  action: string;
  routed_to: string[];
  rule_ids: string[];
  safer_alternatives?: unknown[];
};

type StandardizedReport = {
  api_version: string;
  engine_version: string;
  rules_version: string;
  request_id: string;
  audit_log_id: string;
  timestamp: string;
  latency_ms: number;
  patient_ref: string | null;
  source_lab: string | null;
  ingestion: {
    source_format: string;
    variants_ingested: number;
    normalization_schema: string;
    filename?: string;
    bytes_ingested?: number | null;
  };
  routing: RoutingDecision[];
  findings: Finding[];
  module_outputs: Record<string, unknown>;
  summary: {
    total_variants_parsed: number;
    actionable_findings_count: number;
    high_severity_count: number;
    moderate_severity_count: number;
    info_severity_count: number;
    genes_affected: string[];
    drugs_affected: string[];
    modules_engaged: string[];
    unrouted_rsids_count: number;
  };
  disclaimers: { id: string; text: string }[];
  guardrail: Record<string, unknown>;
};

type Rule = {
  rule_id: string;
  description: string;
  gene_gate: string[];
  module: string;
  module_status: string;
  downstream_endpoint: string | null;
};

const moduleColor = (mod: string): string => {
  if (mod === "indopgx") return "var(--teal)";
  if (mod === "indog6pd") return "var(--saffron)";
  if (mod === "indoautoimmune") return "var(--red)";
  if (mod === "ayurbridge") return "var(--purple)";
  if (mod === "epionco") return "var(--green)";
  if (mod === "cardiorisk") return "var(--red)";
  return "var(--text-3)";
};

const severityColor = (s: string): string => {
  if (s === "HIGH") return "var(--red)";
  if (s === "MODERATE") return "var(--saffron)";
  return "var(--teal)";
};

export default function OrchestratorPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<StandardizedReport | null>(null);
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/orchestrator/rules")
      .then((r) => r.json())
      .then((d) => setRules(d.rules ?? null))
      .catch(() => setRules(null));
  }, []);

  const upload = async () => {
    if (!file) return;
    setLoading(true); setError(null); setReport(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const r = await fetch("/api/orchestrator/route", { method: "POST", body: form });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || d.error || `Error ${r.status}`);
      setReport(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragActive(false);
    const f = e.dataTransfer.files?.[0];
    if (f) { setFile(f); setReport(null); setError(null); }
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 30 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">Orchestration Layer</span>
            <span className="badge badge-teal">For diagnostic labs</span>
            <span className="badge badge-green">Deterministic · Auditable · No LLM in routing path</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 14 }}>
            The infrastructure diagnostic labs plug into.{" "}
            <span className="gradient-text-india">One VCF in, one clinical report out.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 880 }}>
            PetriDish is not a report vendor — it is the routing layer that sits underneath your existing lab
            pipeline. Ingest raw VCF / 23andMe / CSV, normalize to a common schema, apply a{" "}
            <strong>deterministic rules table</strong> to route each variant to the right India-calibrated
            interpretation module (IndoPGx, IndoG6PD, IndoAutoImmune), and return one standardized clinical
            report envelope. Your reporting system handles final presentation to the patient.
          </p>
          <p style={{ color: "var(--text-3)", fontSize: 13, marginTop: 10, lineHeight: 1.6 }}>
            <strong>Auditability contract:</strong> given the same input variant list, the router produces the
            same routing decisions on every call. No LLM call is made in the routing path.{" "}
            <Link href="/methods" style={{ color: "var(--saffron)" }}>See /methods</Link> for the data ledger.
          </p>
        </div>

        {/* Four-layer architecture visual */}
        <div className="card" style={{ padding: 22, marginBottom: 26 }}>
          <div className="section-label" style={{ marginBottom: 14 }}>Four-layer architecture</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            {[
              { n: "1", title: "Ingestion & normalization", body: "Any Indian lab's variant output (VCF, PDF-extracted, proprietary CSV) → common HGVS + rsID schema.", color: "var(--teal)" },
              { n: "2", title: "Orchestration router", body: "Deterministic rules table — no LLM. Each variant is gated on gene / rsID and routed to matching module(s).", color: "var(--saffron)" },
              { n: "3", title: "Interpretation modules", body: "IndoPGx · IndoG6PD · IndoAutoImmune (live). AyurBridge · EpiOnco (Phase 2 flags).", color: "var(--red)" },
              { n: "4", title: "Standardized report", body: "One envelope schema. Your reporting system parses it once. No per-lab format variants.", color: "var(--purple)" },
            ].map((l) => (
              <div key={l.n} style={{ padding: 14, background: "var(--surface-2)", borderRadius: 8, borderLeft: `3px solid ${l.color}` }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: l.color, letterSpacing: "0.08em", marginBottom: 4 }}>LAYER {l.n}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>{l.title}</div>
                <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55 }}>{l.body}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Drop zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          style={{
            border: `2px dashed ${dragActive ? "var(--saffron)" : "var(--border)"}`,
            borderRadius: 12,
            padding: 42,
            textAlign: "center",
            background: dragActive ? "var(--saffron-dim)" : "var(--surface)",
            cursor: "pointer",
            marginBottom: 16,
            transition: "all 0.2s",
          }}
        >
          <div style={{ fontSize: 38, marginBottom: 10 }}>📁</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>
            {file ? file.name : "Drop a lab-format file to see the orchestration in action"}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-3)" }}>
            {file
              ? `${(file.size / 1024).toFixed(0)} KB · click to change`
              : "VCF · 23andMe .txt · CSV · TSV · 25 MB max"}
          </div>
          <input ref={inputRef} type="file" accept=".vcf,.txt,.csv,.tsv" style={{ display: "none" }}
            onChange={(e) => e.target.files?.[0] && (setFile(e.target.files[0]), setReport(null), setError(null))} />
        </div>

        <div style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap" }}>
          <button className="btn-primary" onClick={upload} disabled={!file || loading}
            style={{ padding: "12px 26px", fontSize: 14 }}>
            {loading ? "Routing…" : "Route through PetriDish →"}
          </button>
          {file && (
            <button onClick={() => { setFile(null); setReport(null); setError(null); if (inputRef.current) inputRef.current.value = ""; }}
              style={{ padding: "12px 20px", fontSize: 13, background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text-2)", cursor: "pointer" }}>
              Clear file
            </button>
          )}
        </div>
        {error && <div style={{ color: "var(--red)", fontSize: 13, marginBottom: 20 }}>{error}</div>}

        {/* Report output */}
        {report && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 20 }}>
              <div className="metric-card">
                <div style={{ fontSize: 24, fontWeight: 900, color: "var(--teal)" }}>{report.summary.total_variants_parsed}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Variants ingested</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 24, fontWeight: 900, color: "var(--saffron)" }}>{report.summary.actionable_findings_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Actionable</div>
              </div>
              <div className="metric-card" style={{ borderColor: report.summary.high_severity_count > 0 ? "var(--red)" : "var(--border)" }}>
                <div style={{ fontSize: 24, fontWeight: 900, color: "var(--red)" }}>{report.summary.high_severity_count}</div>
                <div className="section-label" style={{ marginTop: 4, color: "var(--red)" }}>High severity</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 24, fontWeight: 900, color: "var(--purple)" }}>{report.summary.modules_engaged.length}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Modules engaged</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 22, fontWeight: 900, color: "var(--text-1)" }}>{report.latency_ms}</div>
                <div className="section-label" style={{ marginTop: 4 }}>ms · full pipeline</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)", marginTop: 6, fontFamily: "monospace" }}>{report.ingestion.source_format.toUpperCase()}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Detected format</div>
              </div>
            </div>

            {/* Routing decisions table */}
            {report.routing.length > 0 && (
              <div className="card" style={{ padding: 18, marginBottom: 20 }}>
                <div className="section-label" style={{ marginBottom: 12 }}>Routing decisions ({report.routing.length})</div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border)" }}>
                        <th style={{ textAlign: "left", padding: "8px 10px", color: "var(--text-3)", fontWeight: 600 }}>Variant</th>
                        <th style={{ textAlign: "left", padding: "8px 10px", color: "var(--text-3)", fontWeight: 600 }}>Gene</th>
                        <th style={{ textAlign: "left", padding: "8px 10px", color: "var(--text-3)", fontWeight: 600 }}>Rule ID</th>
                        <th style={{ textAlign: "left", padding: "8px 10px", color: "var(--text-3)", fontWeight: 600 }}>Module</th>
                        <th style={{ textAlign: "left", padding: "8px 10px", color: "var(--text-3)", fontWeight: 600 }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.routing.map((r, i) => (
                        <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                          <td style={{ padding: "8px 10px", fontFamily: "monospace", color: "var(--text-1)" }}>{r.variant}</td>
                          <td style={{ padding: "8px 10px", color: "var(--text-1)", fontWeight: 600 }}>{r.gene}</td>
                          <td style={{ padding: "8px 10px", fontFamily: "monospace", fontSize: 11, color: "var(--text-2)" }}>{r.rule_id}</td>
                          <td style={{ padding: "8px 10px", color: moduleColor(r.module), fontWeight: 700 }}>{r.module}</td>
                          <td style={{ padding: "8px 10px" }}>
                            <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 3, background: r.module_status === "live" ? "var(--green-dim)" : "var(--surface-2)", color: r.module_status === "live" ? "var(--green)" : "var(--text-3)", fontWeight: 700 }}>
                              {r.module_status.toUpperCase()}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Findings */}
            {report.findings.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <div className="section-label" style={{ marginBottom: 12 }}>Findings from live modules</div>
                {report.findings.map((f, i) => (
                  <div key={i} className="card" style={{ padding: 16, marginBottom: 10, borderLeft: `4px solid ${severityColor(f.severity)}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                      <div>
                        <span style={{ fontFamily: "monospace", fontSize: 13, fontWeight: 700, color: "var(--text-1)" }}>{f.rsid}</span>
                        <span style={{ marginLeft: 8, color: "var(--text-2)", fontSize: 13 }}>{f.gene}</span>
                        {f.star_allele && <span style={{ marginLeft: 6, color: "var(--text-3)", fontSize: 12 }}>· {f.star_allele}</span>}
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 3, background: severityColor(f.severity), color: "#fff", fontWeight: 800 }}>{f.severity}</span>
                        {f.routed_to.map((m) => (
                          <span key={m} style={{ fontSize: 10, padding: "2px 8px", borderRadius: 3, background: "var(--surface-2)", color: moduleColor(m), fontWeight: 700, border: `1px solid ${moduleColor(m)}` }}>{m}</span>
                        ))}
                      </div>
                    </div>
                    <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 6 }}>{f.action}</div>
                    <div style={{ fontSize: 11.5, color: "var(--text-3)", display: "flex", gap: 14, flexWrap: "wrap" }}>
                      {f.af_india != null && <span>India AF: <strong style={{ color: "var(--saffron)" }}>{(f.af_india * 100).toFixed(1)}%</strong></span>}
                      {f.af_global != null && <span>Global AF: {(f.af_global * 100).toFixed(1)}%</span>}
                      {f.affected_drugs?.length > 0 && <span>Drugs: {f.affected_drugs.slice(0, 4).join(", ")}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Envelope metadata */}
            <div className="card" style={{ padding: 16, marginBottom: 20, background: "var(--surface-2)" }}>
              <div className="section-label" style={{ marginBottom: 8 }}>Envelope metadata (for your audit log)</div>
              <div style={{ fontSize: 11.5, fontFamily: "monospace", color: "var(--text-2)", lineHeight: 1.8 }}>
                request_id: <span style={{ color: "var(--text-1)" }}>{report.request_id}</span><br />
                audit_log_id: <span style={{ color: "var(--text-1)" }}>{report.audit_log_id}</span><br />
                api_version: <span style={{ color: "var(--text-1)" }}>{report.api_version}</span> · engine: <span style={{ color: "var(--text-1)" }}>{report.engine_version}</span> · rules: <span style={{ color: "var(--text-1)" }}>{report.rules_version}</span><br />
                timestamp: <span style={{ color: "var(--text-1)" }}>{report.timestamp}</span>
              </div>
            </div>
          </>
        )}

        {/* Routing rules table — always visible for auditability */}
        {rules && (
          <div className="card" style={{ padding: 22, marginBottom: 26 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              <div className="section-label">Deterministic routing rules table</div>
              <Link href="/api/orchestrator/rules" style={{ fontSize: 11, color: "var(--saffron)" }}>Raw JSON →</Link>
            </div>
            <p style={{ fontSize: 12.5, color: "var(--text-3)", marginBottom: 14, lineHeight: 1.6 }}>
              This is the entire routing logic — auditable before any onboarding. Every variant hitting the
              router is checked against these gates. Same input → same routing decisions every call.
            </p>
            <div style={{ display: "grid", gap: 10 }}>
              {rules.map((r) => (
                <div key={r.rule_id} style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6, borderLeft: `3px solid ${moduleColor(r.module)}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 4 }}>
                    <span style={{ fontFamily: "monospace", fontSize: 12, fontWeight: 700, color: "var(--text-1)" }}>{r.rule_id}</span>
                    <div style={{ display: "flex", gap: 6 }}>
                      <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 3, background: "var(--bg)", color: moduleColor(r.module), fontWeight: 700 }}>{r.module}</span>
                      <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 3, background: r.module_status === "live" ? "var(--green-dim)" : "var(--surface)", color: r.module_status === "live" ? "var(--green)" : "var(--text-3)", fontWeight: 700 }}>
                        {r.module_status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 6 }}>{r.description}</div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "monospace" }}>
                    gene_gate: [{r.gene_gate.slice(0, 8).join(", ")}{r.gene_gate.length > 8 ? ", …" : ""}]
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Why-this-matters strip */}
        <div className="card" style={{ padding: 20, marginBottom: 20 }}>
          <div className="section-label" style={{ marginBottom: 10 }}>Why labs plug in instead of build</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
            {[
              { t: "India-calibrated by default", b: "97.9% G6PD Orissa · 23% CYP2C19 IM · 18% NUDT15 — frequencies gnomAD misses." },
              { t: "CPIC-graded, not vibe-based", b: "Every dosing action string traces to CPIC 2024/2025. No hallucinated guidance." },
              { t: "Deterministic router", b: "No LLM in the routing path. Regulator-auditable. Reproducible on every call." },
              { t: "One schema, not per-lab formats", b: "Your reporting system parses one envelope. No custom integration per PetriDish module." },
            ].map((c) => (
              <div key={c.t} style={{ padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)", marginBottom: 4 }}>{c.t}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55 }}>{c.b}</div>
              </div>
            ))}
          </div>
        </div>

        {/* CTA row */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 30 }}>
          <Link href="/pilot" className="btn-primary" style={{ padding: "12px 22px", fontSize: 13 }}>Start a lab pilot →</Link>
          <Link href="/api-reference" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>API reference</Link>
          <Link href="/methods" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Methods</Link>
          <Link href="/data-layer" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Data ledger</Link>
        </div>

      </div>
    </main>
  );
}
