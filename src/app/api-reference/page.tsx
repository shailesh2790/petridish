"use client";

import Link from "next/link";
import { useState } from "react";

// /api-reference — proper API docs for the IndoPGx /pgx/check + /pgx/batch_csv
// endpoints. What a lab BD forwards to their engineering team.

type Lang = "curl" | "python" | "javascript";

const CHECK_REQUEST_BODY = `{
  "drug": "Clopidogrel",
  "variants": ["rs4244285"],
  "state": "Bihar",
  "ethnicity": "Indo-Aryan",
  "indication": "ACS"
}`;

const CHECK_RESPONSE_EXAMPLE = `{
  "api_version": "1.1.0",
  "request_id": "pgx-a3f1e9c8b7d24e2f",
  "audit_log_id": "audit-7d2c1b9e3f4a8c1d5b2e",
  "timestamp": "2026-06-16T09:14:22.481Z",
  "latency_ms": 187,
  "confidence": "high",
  "data_completeness": {
    "genotype_provided": true,
    "state_provided": true,
    "ethnicity_provided": true,
    "indication_provided": true,
    "fields_populated": 4,
    "fields_total": 4
  },
  "source_citations": [
    {
      "field": "alerts[CYP2C19]",
      "source": "CPIC guideline · CYP2C19*2",
      "evidence_level": "1A",
      "url": "https://cpicpgx.org/guidelines/"
    },
    {
      "field": "alerts[CYP2C19].af_india",
      "source": "IndiGen 1029-genome (CSIR-IGIB) + published Indian cohort PMIDs",
      "url": "https://clingen.igib.res.in/indigen/"
    }
  ],
  "drug": "Clopidogrel",
  "drug_normalised": "clopidogrel",
  "sensitivity": "high",
  "overall_severity": "HIGH",
  "alerts": [
    {
      "severity": "HIGH",
      "severity_score": 3,
      "variant": "rs4244285",
      "gene": "CYP2C19",
      "star_allele": "*2",
      "af_india": 0.23,
      "af_global": 0.15,
      "category": "genotype-confirmed",
      "message": "CYP2C19*2 (rs4244285) carrier on clopidogrel: HIGH risk — Reduced metabolism",
      "action": "Reduced metabolism — consider Prasugrel/Ticagrelor; dose-adjust SSRIs and PPIs.",
      "alternatives": ["Ticagrelor", "Prasugrel"],
      "test_recommended": false
    }
  ],
  "safer_alternatives": [
    { "name": "Ticagrelor", "rationale": "CYP2C19-independent, direct P2Y12 inhibitor. CPIC Level A." },
    { "name": "Prasugrel",  "rationale": "CYP2C19-independent activation. Standard alternative for *2 carriers." }
  ],
  "indian_context": { "state": "Bihar" },
  "grounding_contract": "no entity outside graph result rows"
}`;

const BATCH_CSV_TEMPLATE = `drug,variants,state,ethnicity,indication,patient_ref
Clopidogrel,rs4244285,Bihar,Indo-Aryan,ACS,patient-0001
Azathioprine,rs116855232;rs1142345,Maharashtra,,IBD maintenance,patient-0002
Warfarin,,Tamil Nadu,Dravidian,AFib,patient-0003`;

const SNIPPETS = {
  check: {
    curl: `curl -X POST https://bioreason-india.vercel.app/api/pgx/check \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer <id_token>" \\
  -d '${CHECK_REQUEST_BODY.replace(/\n/g, " ").replace(/\s+/g, " ")}'`,
    python: `import requests

resp = requests.post(
    "https://bioreason-india.vercel.app/api/pgx/check",
    headers={"Authorization": f"Bearer {id_token}"},
    json=${CHECK_REQUEST_BODY},
)
data = resp.json()

# Hardened envelope (v1.1)
print(data["request_id"], data["audit_log_id"], data["latency_ms"], "ms")
print("Confidence:", data["confidence"])
print("Completeness:", data["data_completeness"]["fields_populated"], "/",
      data["data_completeness"]["fields_total"])

if data["overall_severity"] == "HIGH":
    block_prescription(data["alerts"], data["safer_alternatives"])`,
    javascript: `const r = await fetch("https://bioreason-india.vercel.app/api/pgx/check", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: \`Bearer \${idToken}\`,
  },
  body: JSON.stringify(${CHECK_REQUEST_BODY}),
});
const data = await r.json();

console.log(data.request_id, data.audit_log_id, data.latency_ms, "ms");
console.log("Confidence:", data.confidence);

if (data.overall_severity === "HIGH") {
  blockPrescription(data.alerts, data.safer_alternatives);
}`,
  },
  batch: {
    curl: `curl -X POST https://bioreason-india.vercel.app/api/pgx/batch_csv \\
  -H "Authorization: Bearer <id_token>" \\
  -F "file=@panel_2026_06.csv"`,
    python: `import requests

with open("panel_2026_06.csv", "rb") as f:
    resp = requests.post(
        "https://bioreason-india.vercel.app/api/pgx/batch_csv",
        headers={"Authorization": f"Bearer {id_token}"},
        files={"file": ("panel.csv", f, "text/csv")},
    )
data = resp.json()
print(f"{data['successful']}/{data['total_rows']} rows interpreted")
for row in data["results"]:
    if row.get("ok"):
        print(row["patient_ref"], row["overall_severity"])`,
    javascript: `const form = new FormData();
form.append("file", csvFile);

const r = await fetch("https://bioreason-india.vercel.app/api/pgx/batch_csv", {
  method: "POST",
  headers: { Authorization: \`Bearer \${idToken}\` },
  body: form,
});
const data = await r.json();
console.log(\`\${data.successful}/\${data.total_rows} rows interpreted\`);`,
  },
};

export default function ApiReferencePage() {
  const [checkLang, setCheckLang] = useState<Lang>("curl");
  const [batchLang, setBatchLang] = useState<Lang>("curl");

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 26 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-teal">API reference</span>
            <span className="badge badge-saffron">IndoPGx v1.1</span>
          </div>
          <h1 style={{ fontSize: 34, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 12 }}>
            IndoPGx API
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 820 }}>
            Two endpoints, one envelope. <code>/pgx/check</code> for single-prescription safety (sub-200ms target).
            <code>/pgx/batch_csv</code> for diagnostic-lab batch interpretation. Every response carries the
            hardened envelope: <code>api_version</code>, <code>request_id</code>, <code>audit_log_id</code>,
            <code>confidence</code>, <code>data_completeness</code>, <code>source_citations</code>.
          </p>
        </div>

        {/* Versioning + base */}
        <div className="card" style={{ padding: 18, marginBottom: 24 }}>
          <div className="section-label" style={{ marginBottom: 10 }}>Versioning &amp; base URL</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, fontSize: 13 }}>
            <div>
              <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.04em" }}>BASE URL</div>
              <div style={{ fontFamily: "monospace", color: "var(--text-1)", marginTop: 2 }}>bioreason-india.vercel.app/api</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.04em" }}>API VERSION</div>
              <div style={{ fontFamily: "monospace", color: "var(--text-1)", marginTop: 2 }}>1.1.0</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.04em" }}>AUTH</div>
              <div style={{ fontFamily: "monospace", color: "var(--text-1)", marginTop: 2 }}>Bearer &lt;id_token&gt;</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.04em" }}>P95 LATENCY TARGET</div>
              <div style={{ fontFamily: "monospace", color: "var(--text-1)", marginTop: 2 }}>200 ms</div>
            </div>
          </div>
        </div>

        {/* /pgx/check */}
        <section style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>
            <span style={{ color: "var(--green)", fontFamily: "monospace", marginRight: 8 }}>POST</span>
            /pgx/check
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.6, marginBottom: 14 }}>
            Single prescription-time pharmacogenomic safety check. Returns the hardened envelope plus
            CPIC-graded alerts, safer alternatives, and Indian context. Designed for EHR order-entry embedding.
          </p>

          <CodeBlock lang={checkLang} onChange={setCheckLang}
            samples={SNIPPETS.check} title="Request" />

          <div style={{ marginTop: 16 }}>
            <div className="section-label" style={{ marginBottom: 8 }}>Response (200 OK)</div>
            <pre style={preStyle}>{CHECK_RESPONSE_EXAMPLE}</pre>
          </div>

          <div className="card" style={{ padding: 16, marginTop: 14 }}>
            <div className="section-label" style={{ marginBottom: 8, color: "var(--teal)" }}>Response envelope fields</div>
            <FieldTable rows={[
              ["api_version",       "string", "Semver of the response schema."],
              ["request_id",        "string", "Unique ID for this call. Include in support tickets."],
              ["audit_log_id",      "string", "Immutable audit-log entry ID. Persisted server-side (365-day retention)."],
              ["timestamp",         "string", "ISO-8601 UTC."],
              ["latency_ms",        "int",    "Server-side processing latency."],
              ["confidence",        "enum",   "high | medium | low. Derived from completeness + alert category."],
              ["data_completeness", "object", "fields_populated / fields_total. genotype/state/ethnicity/indication flags."],
              ["source_citations",  "array",  "Per-field provenance with evidence_level (CPIC 1A/1B/2A/2B) and URL/PMID."],
              ["sensitivity",       "enum",   "high | moderate | none. Clinical sensitivity tier."],
              ["overall_severity",  "enum",   "HIGH | MODERATE | INFO | NONE."],
              ["alerts",            "array",  "PgxAlert objects with variant, gene, star_allele, af_india, af_global, action."],
              ["safer_alternatives","array",  "Drug name + rationale."],
              ["indian_context",    "object", "State-specific endemic risks when state provided."],
              ["grounding_contract","string", "Always returns 'no entity outside graph result rows'."],
            ]} />
          </div>
        </section>

        {/* /pgx/batch_csv */}
        <section style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>
            <span style={{ color: "var(--green)", fontFamily: "monospace", marginRight: 8 }}>POST</span>
            /pgx/batch_csv
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.6, marginBottom: 14 }}>
            CSV-in, JSON-out batch interpretation for diagnostic labs. Per-row failures do not abort the batch —
            the response includes successful + failed counts, every row carries an <code>ok</code> flag.
          </p>

          <div style={{ marginBottom: 14 }}>
            <div className="section-label" style={{ marginBottom: 8 }}>CSV template</div>
            <pre style={preStyle}>{BATCH_CSV_TEMPLATE}</pre>
            <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>
              Required: <code>drug</code>. Optional: <code>variants</code> (semicolon-separated rsIDs),
              <code> state</code>, <code>ethnicity</code>, <code>indication</code>, <code>patient_ref</code>.
            </div>
          </div>

          <CodeBlock lang={batchLang} onChange={setBatchLang}
            samples={SNIPPETS.batch} title="Request" />
        </section>

        {/* Other endpoints */}
        <section style={{ marginBottom: 26 }}>
          <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 10 }}>Engine metadata endpoints</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 10 }}>
            {[
              { method: "GET", path: "/pgx/version",   desc: "API version, engine version, CPIC guideline version, SLA targets." },
              { method: "GET", path: "/pgx/status",    desc: "Engine health, audit-log policy, grounding-contract enforcement." },
              { method: "GET", path: "/pgx/drugs",     desc: "All drugs covered by the safety layer." },
              { method: "GET", path: "/pgx/variants",  desc: "All 61 tracked variants with Indian allele frequencies." },
              { method: "POST",path: "/pgx/batch",     desc: "Bulk drug list per single genotype (medication reconciliation)." },
              { method: "GET", path: "/pgx/india_panel", desc: "Full IndoPGx flagship panel — pathway + wedges + Ayurvedic overlay." },
            ].map((e) => (
              <div key={e.path} style={{ padding: 12, background: "var(--surface-2)", borderRadius: 8, border: "1px solid var(--border)" }}>
                <div style={{ fontFamily: "monospace", fontSize: 12, marginBottom: 4 }}>
                  <span style={{ color: e.method === "POST" ? "var(--saffron)" : "var(--teal)", fontWeight: 700 }}>{e.method}</span>{" "}
                  <span style={{ color: "var(--text-1)" }}>{e.path}</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55 }}>{e.desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Rate limits */}
        <div className="card" style={{ padding: 18, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 8 }}>Rate limits</div>
          <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.6 }}>
            Open beta: <strong style={{ color: "var(--text-1)" }}>60 requests / minute / user</strong>.
            Lab API pilot: <strong style={{ color: "var(--text-1)" }}>negotiated per-sample volume</strong>.
            Hospital embed: <strong style={{ color: "var(--text-1)" }}>SLA-bound throughput</strong> in contract.
            Pilot intake at <Link href="/pilot" style={{ color: "var(--saffron)" }}>/pilot</Link>.
          </div>
        </div>

        {/* Sister CTAs */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/licensing" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Dependency licensing →</button></Link>
          <Link href="/data-layer" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Indian data layer →</button></Link>
          <Link href="/status"    style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Engine status →</button></Link>
          <Link href="/pilot"     style={{ textDecoration: "none" }}><button className="btn-primary" style={{ padding: "9px 16px", fontSize: 13 }}>Start a pilot →</button></Link>
        </div>
      </div>
    </main>
  );
}

function CodeBlock({ lang, onChange, samples, title }: {
  lang: Lang; onChange: (l: Lang) => void; samples: Record<Lang, string>; title: string;
}) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, alignItems: "baseline" }}>
        <div className="section-label">{title}</div>
        <div style={{ display: "flex", gap: 4 }}>
          {(["curl", "python", "javascript"] as Lang[]).map((l) => (
            <button key={l} onClick={() => onChange(l)} style={{
              padding: "4px 10px",
              borderRadius: 6,
              border: "1px solid var(--border)",
              background: lang === l ? "var(--saffron-dim)" : "var(--surface-2)",
              color: lang === l ? "var(--saffron)" : "var(--text-2)",
              fontSize: 11, fontWeight: 600, cursor: "pointer",
            }}>{l}</button>
          ))}
        </div>
      </div>
      <pre style={preStyle}>{samples[lang]}</pre>
    </div>
  );
}

function FieldTable({ rows }: { rows: [string, string, string][] }) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse" }}>
      <tbody>
        {rows.map(([name, type, desc], i) => (
          <tr key={name} style={{ borderBottom: i < rows.length - 1 ? "1px solid var(--border)" : "none" }}>
            <td style={{ padding: "8px 12px 8px 0", fontFamily: "monospace", fontSize: 12, color: "var(--text-1)", verticalAlign: "top", whiteSpace: "nowrap" }}>{name}</td>
            <td style={{ padding: "8px 12px", fontFamily: "monospace", fontSize: 11.5, color: "var(--teal)", verticalAlign: "top" }}>{type}</td>
            <td style={{ padding: "8px 0 8px 0", fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55 }}>{desc}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const preStyle: React.CSSProperties = {
  background: "var(--surface-2)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  padding: 14,
  fontSize: 12,
  fontFamily: "monospace",
  color: "var(--text-1)",
  overflowX: "auto",
  lineHeight: 1.55,
  whiteSpace: "pre",
  margin: 0,
};
