"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { exportReportReaderPdf, ReportReaderResponse } from "@/lib/exportReportReaderPdf";

// /report-reader — Upload a genomic report (VCF / 23andMe / CSV) → PGx safety findings
// Fills the petridishnextversion.pdf review Feature #2 gap.

const severityColor = (s: string): string => {
  if (s === "HIGH") return "var(--red)";
  if (s === "MODERATE") return "var(--saffron)";
  return "var(--teal)";
};

const carrierLabel = (c: string): string => {
  if (c === "homozygous_risk") return "Homozygous (2 risk alleles)";
  if (c === "heterozygous") return "Heterozygous (1 risk allele)";
  if (c === "homozygous_ref") return "Homozygous reference";
  return "Unknown";
};

export default function ReportReaderPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ReportReaderResponse | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (f: File) => {
    setFile(f);
    setReport(null);
    setError(null);
  };

  const upload = async () => {
    if (!file) return;
    setLoading(true); setError(null); setReport(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const r = await fetch("/api/report_reader/upload", { method: "POST", body: form });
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
    if (f) handleFile(f);
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 26 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">Genomic Report Reader</span>
            <span className="badge badge-teal">VCF · 23andMe · CSV · TSV</span>
            <span className="badge badge-green">Upload → PGx findings in &lt;60 seconds</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 14 }}>
            Drop a genomic report.{" "}
            <span className="gradient-text-india">Get an India-calibrated PGx safety report.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 840 }}>
            Upload a VCF from your NGS pipeline, a raw 23andMe export, or a CSV with rsID + genotype columns.
            We extract the actionable PGx variants — CYP2C19, NUDT15, TPMT, G6PD, CYP2D6, CYP2C9, VKORC1,
            HLA-B*57:01, DPYD, SLCO1B1, MTHFR, ABCB1 — cross-referenced against IndiGen frequencies and
            CPIC-graded dosing guidance. Sub-200ms per variant. Audit-logged.
          </p>
          <p style={{ color: "var(--text-3)", fontSize: 13, marginTop: 10, lineHeight: 1.6 }}>
            <strong>Positioning:</strong> Decision support. Not a diagnostic. Every prescribing decision remains
            the treating clinician&apos;s responsibility.{" "}
            <Link href="/methods" style={{ color: "var(--saffron)" }}>Live data state at /methods</Link>.
          </p>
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
            padding: 48,
            textAlign: "center",
            background: dragActive ? "var(--saffron-dim)" : "var(--surface)",
            cursor: "pointer",
            marginBottom: 20,
            transition: "all 0.2s",
          }}
        >
          <div style={{ fontSize: 42, marginBottom: 12 }}>📁</div>
          <div style={{ fontSize: 17, fontWeight: 700, color: "var(--text-1)", marginBottom: 8 }}>
            {file ? file.name : "Drop your genomic report here"}
          </div>
          <div style={{ fontSize: 13, color: "var(--text-3)", marginBottom: 4 }}>
            {file
              ? `${(file.size / 1024).toFixed(0)} KB · click to change`
              : "or click to browse — VCF · 23andMe .txt · CSV · TSV · 25 MB max"}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".vcf,.txt,.csv,.tsv"
            style={{ display: "none" }}
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
        </div>

        <div style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap" }}>
          <button className="btn-primary" onClick={upload} disabled={!file || loading}
            style={{ padding: "12px 26px", fontSize: 14 }}>
            {loading ? "Analyzing…" : "Generate PGx safety report →"}
          </button>
          {file && (
            <button onClick={() => { setFile(null); setReport(null); setError(null); if (inputRef.current) inputRef.current.value = ""; }}
              style={{ padding: "12px 20px", fontSize: 13, background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text-2)", cursor: "pointer" }}>
              Clear file
            </button>
          )}
        </div>
        {error && <div style={{ color: "var(--red)", fontSize: 13, marginBottom: 20 }}>{error}</div>}

        {/* Sample file hints */}
        {!file && (
          <div className="card" style={{ padding: 20, marginBottom: 24 }}>
            <div className="section-label" style={{ marginBottom: 10 }}>Supported file formats</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
              {[
                { name: "VCF", ext: ".vcf", desc: "Standard NGS pipeline output. Requires ##fileformat=VCF header. Genotype extracted from the GT field of the sample column." },
                { name: "23andMe raw export", ext: ".txt", desc: "4 tab-separated columns: rsid / chromosome / position / genotype (AA · AG · GG). Preserves standard 23andMe raw-data format." },
                { name: "CSV / TSV", ext: ".csv .tsv", desc: "Required column: rsid. Optional: genotype (AA/AG/GG), carrier_state (heterozygous/homozygous_risk), chrom, pos, ref, alt." },
              ].map((f) => (
                <div key={f.name} style={{ padding: 14, background: "var(--surface-2)", borderRadius: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)" }}>{f.name}</div>
                    <code style={{ fontSize: 11, color: "var(--teal)", background: "var(--bg)", padding: "1px 6px", borderRadius: 3 }}>{f.ext}</code>
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55 }}>{f.desc}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Report output */}
        {report && (
          <>
            {/* Summary metrics */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 20 }}>
              <div className="metric-card">
                <div style={{ fontSize: 24, fontWeight: 900, color: "var(--teal)" }}>{report.total_variants_parsed}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Variants parsed</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 24, fontWeight: 900, color: "var(--saffron)" }}>{report.actionable_findings_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Actionable</div>
              </div>
              <div className="metric-card" style={{ borderColor: report.high_severity_count > 0 ? "var(--red)" : "var(--border)" }}>
                <div style={{ fontSize: 24, fontWeight: 900, color: "var(--red)" }}>{report.high_severity_count}</div>
                <div className="section-label" style={{ marginTop: 4, color: "var(--red)" }}>High severity</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 24, fontWeight: 900, color: "var(--saffron)" }}>{report.moderate_severity_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Moderate</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 22, fontWeight: 900, color: "var(--purple)" }}>{report.latency_ms}</div>
                <div className="section-label" style={{ marginTop: 4 }}>ms</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)", marginTop: 6, fontFamily: "monospace" }}>{report.detected_format.toUpperCase()}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Format</div>
              </div>
            </div>

            {/* Killer-line banner */}
            {report.actionable_findings_count > 0 && (
              <div className="card" style={{ padding: 18, marginBottom: 20, borderColor: report.high_severity_count > 0 ? "var(--red)" : "var(--saffron)", borderWidth: 2 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: report.high_severity_count > 0 ? "var(--red)" : "var(--saffron)", letterSpacing: "0.06em", marginBottom: 8 }}>
                  HEADLINE FINDING
                </div>
                <div style={{ fontSize: 16, color: "var(--text-1)", lineHeight: 1.55, fontWeight: 600 }}>
                  {report.actionable_findings_count} actionable PGx variant{report.actionable_findings_count === 1 ? "" : "s"} detected
                  across {report.genes_affected.length} gene{report.genes_affected.length === 1 ? "" : "s"}
                  {report.high_severity_count > 0 && (
                    <span style={{ color: "var(--red)" }}> · {report.high_severity_count} require immediate clinical review</span>
                  )}
                  . {report.drugs_affected.length} drug{report.drugs_affected.length === 1 ? "" : "s"} potentially affected.
                </div>
              </div>
            )}

            {/* Genes + drugs affected chips */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 20 }}>
              <div className="card" style={{ padding: 16 }}>
                <div className="section-label" style={{ marginBottom: 8 }}>Genes with findings ({report.genes_affected.length})</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {report.genes_affected.length === 0
                    ? <span style={{ fontSize: 12, color: "var(--text-3)", fontStyle: "italic" }}>None</span>
                    : report.genes_affected.map((g) => (
                        <span key={g} style={{ padding: "4px 10px", background: "var(--teal-dim)", color: "var(--teal)", borderRadius: 99, fontSize: 11.5, fontWeight: 600, fontFamily: "monospace" }}>{g}</span>
                      ))}
                </div>
              </div>
              <div className="card" style={{ padding: 16 }}>
                <div className="section-label" style={{ marginBottom: 8 }}>Drugs affected ({report.drugs_affected.length})</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 90, overflowY: "auto" }}>
                  {report.drugs_affected.length === 0
                    ? <span style={{ fontSize: 12, color: "var(--text-3)", fontStyle: "italic" }}>None</span>
                    : report.drugs_affected.map((d) => (
                        <span key={d} style={{ padding: "4px 10px", background: "var(--saffron-dim)", color: "var(--saffron)", borderRadius: 99, fontSize: 11.5, fontWeight: 600 }}>{d}</span>
                      ))}
                </div>
              </div>
            </div>

            {/* Per-finding cards */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 20 }}>
              {report.findings.map((f, i) => (
                <div key={i} className="card" style={{ padding: 18, borderLeft: `4px solid ${severityColor(f.severity)}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 8 }}>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: "var(--text-1)" }}>
                        {f.gene}{f.star_allele || ""}
                        <span style={{ fontSize: 12, color: "var(--text-3)", fontWeight: 500, marginLeft: 8, fontFamily: "monospace" }}>{f.rsid}</span>
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 2 }}>{carrierLabel(f.carrier_state)}</div>
                    </div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                      <span style={{
                        padding: "4px 10px", borderRadius: 99, fontSize: 11, fontWeight: 800,
                        color: severityColor(f.severity),
                        border: `1.5px solid ${severityColor(f.severity)}`,
                        letterSpacing: "0.04em",
                      }}>{f.severity}</span>
                      {f.af_india && (
                        <span style={{ padding: "4px 10px", background: "var(--saffron-dim)", color: "var(--saffron)", borderRadius: 4, fontSize: 11, fontWeight: 700 }}>
                          {(f.af_india * 100).toFixed(0)}% India
                        </span>
                      )}
                      {f.af_global && (
                        <span style={{ padding: "4px 10px", background: "var(--surface-2)", color: "var(--text-3)", borderRadius: 4, fontSize: 11, fontWeight: 600 }}>
                          {(f.af_global * 100).toFixed(0)}% global
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ marginBottom: 8 }}>
                    <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 4 }}>Affected drugs</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                      {(f.affected_drugs || []).map((d: string) => (
                        <span key={d} style={{ padding: "3px 8px", background: "var(--surface-2)", color: "var(--text-1)", borderRadius: 4, fontSize: 11.5, fontWeight: 600 }}>{d}</span>
                      ))}
                    </div>
                  </div>

                  {f.action && (
                    <div style={{ padding: 10, background: "var(--surface-2)", borderRadius: 8, fontSize: 13, color: "var(--text-1)", lineHeight: 1.55, marginBottom: 8 }}>
                      <strong style={{ color: severityColor(f.severity) }}>Action:</strong> {f.action}
                    </div>
                  )}

                  {f.safer_alternatives && f.safer_alternatives.length > 0 && (
                    <div>
                      <div className="section-label" style={{ color: "var(--green)", marginBottom: 4 }}>Safer alternatives</div>
                      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: "var(--text-2)", lineHeight: 1.6 }}>
                        {f.safer_alternatives.map((a: { name: string; rationale: string }, j: number) => (
                          <li key={j}><strong style={{ color: "var(--green)" }}>{a.name}</strong> — {a.rationale}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Provenance + PDF */}
            <div className="card" style={{ padding: 18, marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                <div style={{ fontSize: 11, color: "var(--text-3)", lineHeight: 1.55, maxWidth: 700 }}>
                  <div style={{ marginBottom: 4 }}>{report.disclaimer}</div>
                  <div>
                    request_id <span style={{ fontFamily: "monospace" }}>{report.request_id}</span> ·
                    audit_log_id <span style={{ fontFamily: "monospace" }}>{report.audit_log_id}</span> ·
                    v{report.api_version}
                  </div>
                </div>
                <button className="btn-primary" onClick={() => exportReportReaderPdf(report)}
                  style={{ padding: "10px 18px", fontSize: 13, height: "fit-content" }}>
                  ↓ Download consolidated PGx safety brief
                </button>
              </div>
            </div>
          </>
        )}

        {/* Sister CTAs */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/cobranded"     style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Co-branded lab report →</button></Link>
          <Link href="/indopgx"       style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>IndoPGx product page →</button></Link>
          <Link href="/api-reference" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>API reference →</button></Link>
          <Link href="/pilot"         style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Start a lab pilot →</button></Link>
        </div>
      </div>
    </main>
  );
}
