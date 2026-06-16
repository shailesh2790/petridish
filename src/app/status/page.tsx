"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface StatusResponse {
  status: string;
  api_version: string;
  engine_version: string;
  cpic_guideline_version: string;
  runtime_seconds: number;
  checks_served: number;
  sla: {
    p95_latency_target_ms: number;
    uptime_target: number;
    uptime_measurement: string;
  };
  audit_log: {
    scope: string;
    retention_days: number;
    storage: string;
    redaction: string;
  };
  grounding_contract: {
    enforcement: string;
    violation_handling: string;
  };
}

interface VersionResponse {
  api_version: string;
  engine_version: string;
  cpic_guideline_version: string;
  build_date: string;
  grounding_contract: string;
  sla_target_p95_ms: number;
  sla_target_uptime: number;
  data_sources: Record<string, string>;
}

function formatRuntime(s: number): string {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h`;
}

export default function StatusPage() {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [version, setVersion] = useState<VersionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/pgx/status").then((r) => r.json()),
      fetch("/api/pgx/version").then((r) => r.json()),
    ])
      .then(([s, v]) => { setStatus(s); setVersion(v); })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, []);

  const ok = status?.status === "ok";

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "40px 24px" }}>

        <div style={{ marginBottom: 26 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-teal">Engine status</span>
            <span className="badge badge-saffron">Trust documentation</span>
          </div>
          <h1 style={{ fontSize: 34, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 12 }}>
            Status &amp; SLA
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 820 }}>
            Live snapshot of the IndoPGx engine — API version, target latency, audit-log policy, grounding-contract
            enforcement. For procurement reviews. SLA targets are <strong>stated</strong> here; pilot customers
            receive log-derived monthly reports against these targets.
          </p>
        </div>

        {/* Status banner */}
        <div className="card" style={{ padding: 18, marginBottom: 22, borderColor: ok ? "var(--green)" : "var(--red)", borderWidth: 2 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <div style={{
              width: 14, height: 14, borderRadius: "50%",
              background: ok ? "var(--green)" : "var(--red)",
              boxShadow: ok ? "0 0 12px var(--green-glow)" : "0 0 12px rgba(244,63,94,0.5)",
            }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 17, fontWeight: 700, color: "var(--text-1)" }}>
                {error ? "Engine status unavailable" : ok ? "All systems operational" : "Engine reports non-OK"}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>
                {status ? `Runtime ${formatRuntime(status.runtime_seconds)} · ${status.checks_served} checks served this runtime` :
                 error ? error : "Loading…"}
              </div>
            </div>
            {status && (
              <div style={{ display: "flex", gap: 8 }}>
                <span style={pill}>v{status.api_version}</span>
                <span style={pill}>{status.cpic_guideline_version}</span>
              </div>
            )}
          </div>
        </div>

        {/* Versioning grid */}
        {version && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 22 }}>
            <Metric label="API version"        value={version.api_version} mono />
            <Metric label="Engine version"     value={version.engine_version} mono />
            <Metric label="CPIC guideline"     value={version.cpic_guideline_version} mono />
            <Metric label="Build date"         value={version.build_date} mono />
            <Metric label="P95 latency target" value={`${version.sla_target_p95_ms} ms`} />
            <Metric label="Uptime target"      value={`${(version.sla_target_uptime * 100).toFixed(1)}%`} />
          </div>
        )}

        {/* SLA + audit + grounding cards */}
        {status && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: 14, marginBottom: 22 }}>
              {/* SLA */}
              <div className="card" style={{ padding: 18 }}>
                <div className="section-label" style={{ color: "var(--teal)", marginBottom: 10 }}>SLA</div>
                <Row label="p95 latency target" value={`${status.sla.p95_latency_target_ms} ms`} />
                <Row label="Uptime target"      value={`${(status.sla.uptime_target * 100).toFixed(1)}%`} />
                <div style={{ marginTop: 10, fontSize: 11.5, color: "var(--text-3)", lineHeight: 1.55 }}>
                  {status.sla.uptime_measurement}
                </div>
              </div>

              {/* Audit log */}
              <div className="card" style={{ padding: 18 }}>
                <div className="section-label" style={{ color: "var(--teal)", marginBottom: 10 }}>Audit log</div>
                <Row label="Retention"  value={`${status.audit_log.retention_days} days`} />
                <Row label="Storage"    value={status.audit_log.storage} />
                <div style={{ marginTop: 10, fontSize: 11.5, color: "var(--text-3)", lineHeight: 1.55 }}>
                  <strong style={{ color: "var(--text-1)" }}>Scope:</strong> {status.audit_log.scope}<br />
                  <strong style={{ color: "var(--text-1)" }}>Redaction:</strong> {status.audit_log.redaction}
                </div>
              </div>

              {/* Grounding contract */}
              <div className="card" style={{ padding: 18 }}>
                <div className="section-label" style={{ color: "var(--teal)", marginBottom: 10 }}>Grounding contract</div>
                <Row label="Enforcement" value={status.grounding_contract.enforcement} />
                <Row label="Violation handling" value={status.grounding_contract.violation_handling} />
                <div style={{ marginTop: 10, fontSize: 11.5, color: "var(--text-3)", lineHeight: 1.55 }}>
                  This is the differentiator. The reasoning model is contractually bound to graph result rows;
                  no row, no claim.
                </div>
              </div>
            </div>
          </>
        )}

        {/* Data sources reference */}
        {version && (
          <div className="card" style={{ padding: 18, marginBottom: 22 }}>
            <div className="section-label" style={{ marginBottom: 10 }}>Data sources</div>
            <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-2)", fontSize: 13, lineHeight: 1.7 }}>
              {Object.entries(version.data_sources).map(([k, v]) => (
                <li key={k}>
                  <strong style={{ color: "var(--text-1)" }}>{k.replace(/_/g, " ")}:</strong> {v}
                </li>
              ))}
            </ul>
            <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 10 }}>
              Full Indian data layer state at <Link href="/data-layer" style={{ color: "var(--saffron)" }}>/data-layer</Link>.
              Dependency licensing at <Link href="/licensing" style={{ color: "var(--saffron)" }}>/licensing</Link>.
            </div>
          </div>
        )}

        {/* Sister CTAs */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/api-reference" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>API reference →</button></Link>
          <Link href="/licensing"     style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Dependency licensing →</button></Link>
          <Link href="/data-layer"    style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Indian data layer →</button></Link>
          <Link href="/pilot"         style={{ textDecoration: "none" }}><button className="btn-primary" style={{ padding: "9px 16px", fontSize: 13 }}>Start a pilot →</button></Link>
        </div>
      </div>
    </main>
  );
}

function Metric({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="card" style={{ padding: 14 }}>
      <div className="section-label" style={{ marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-1)", fontFamily: mono ? "monospace" : undefined }}>
        {value}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px dashed var(--border)" }}>
      <span style={{ fontSize: 12, color: "var(--text-3)" }}>{label}</span>
      <span style={{ fontSize: 12, color: "var(--text-1)", fontWeight: 600, textAlign: "right", maxWidth: 180 }}>{value}</span>
    </div>
  );
}

const pill: React.CSSProperties = {
  padding: "4px 10px", borderRadius: 99, fontSize: 11, fontFamily: "monospace",
  border: "1px solid var(--border)", background: "var(--surface-2)", color: "var(--text-2)",
};
