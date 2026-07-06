"use client";

import Link from "next/link";
import { useState } from "react";
import { exportIndoG6PDPdf, IndoG6PDResponse } from "@/lib/exportIndoG6PDPdf";

// /indog6pd — Protein Language Model Risk Scoring for Indian G6PD variants
// PRD IndoG6PD_prd.md v1.0 Phase 1

const CURATED_VARIANTS = [
  { id: "G6PD_Orissa",         label: "G6PD Orissa · c.131C>G · p.Ser44Cys · WHO II (tribal Odisha 97.9%)" },
  { id: "G6PD_Mediterranean",  label: "G6PD Mediterranean · c.563C>T · p.Ser188Phe · WHO II" },
  { id: "G6PD_A_minus",        label: "G6PD A- · c.202G>A · p.Val68Met · WHO III (reference)" },
  { id: "G6PD_Kerala_Kalyan",  label: "G6PD Kerala/Kalyan · c.949C>T · p.Arg317Trp · WHO II" },
  { id: "G6PD_Chatham",        label: "G6PD Chatham · c.1003G>A · p.Ala335Thr · WHO II" },
];

const STATES = [
  "—", "Odisha", "Jharkhand", "Madhya Pradesh", "Chhattisgarh", "West Bengal",
  "Andhra Pradesh", "Telangana", "Tamil Nadu", "Kerala", "All India",
];

const tierColor = (t: string) => {
  if (t === "High") return "var(--red)";
  if (t === "Moderate") return "var(--amber)";
  if (t === "Low") return "var(--green)";
  return "var(--text-2)";
};

const whoClassColor = (c: string) => {
  if (c === "I" || c === "II") return "var(--red)";
  if (c === "III") return "var(--amber)";
  if (c === "IV") return "var(--green)";
  return "var(--text-2)";
};

export default function IndoG6PDPage() {
  const [variantId, setVariantId] = useState("G6PD_Orissa");
  const [patientState, setPatientState] = useState("Odisha");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<IndoG6PDResponse | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setReport(null);
    try {
      const r = await fetch("/api/g6pd/check", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variant_id: variantId,
          patient_state: patientState === "—" ? null : patientState,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || d.error || `Error ${r.status}`);
      setReport(d);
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
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-red">IndoG6PD · Phase 1</span>
            <span className="badge badge-saffron">Tribal Odisha G6PD Orissa · 97.9%</span>
            <span className="badge badge-teal">Primaquine/tafenoquine safety layer</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 16 }}>
            <span className="gradient-text-india">India&apos;s highest-frequency</span>
            <span style={{ color: "var(--text-1)" }}> tribal genetic drug-safety risk.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 880 }}>
            G6PD Orissa (c.131C&gt;G, p.Ser44Cys) is found in <strong>~97.9% of G6PD-deficient individuals
            screened in tribal Odisha PVTG populations</strong>. WHO Class II severe deficiency. Primaquine and
            tafenoquine — the only radical-cure drugs for P. vivax malaria — carry high acute hemolysis risk
            in these patients. No existing tool scores Indian-specific G6PD variants for structural severity.
            This is Phase 1.
          </p>
          <p style={{ color: "var(--text-3)", fontSize: 13, marginTop: 10, maxWidth: 880, lineHeight: 1.6 }}>
            <strong>Phase 1 today</strong> — curated Indian G6PD variant knowledge + WHO class alignment +
            primaquine/tafenoquine guidance per severity tier + regional epidemiology overlay. <strong>Phase 1b
            plugs into the same API contract</strong> — local ESM1b masked-marginal scoring per PRD §5.2 (fair-esm
            + esm1b_t33_650M_UR50S weights + UniProt P11413 canonical sequence + Legion 5 RTX 3060 6GB VRAM
            adequate for fp16 inference). ESM scores here are WHO-class-derived placeholders per PRD §11
            no-fabrication policy.
          </p>
        </div>

        {/* Honesty banner — critical per PRD §11 */}
        <div className="card" style={{ padding: 14, marginBottom: 22, borderColor: "var(--saffron)", borderWidth: 1.5 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "var(--saffron)", letterSpacing: "0.06em", marginBottom: 4 }}>
            PRD §11 NO-FABRICATION POLICY · VARIANTS MARKED verification_required PENDING PMID CONFIRMATION
          </div>
          <div style={{ fontSize: 13, color: "var(--text-1)", lineHeight: 1.55 }}>
            ESM scores displayed here are WHO-class-derived placeholders — replaced with live esm1b_t33_650M_UR50S
            masked-marginal output when Phase 1b (local GPU inference) lands. Frequencies with{" "}
            <code style={{ background: "var(--surface-2)", padding: "1px 5px", borderRadius: 3 }}>verification_required=true</code>{" "}
            need PMID confirmation against primary Indian tribal screening literature before customer-facing use.
          </div>
        </div>

        {/* Form */}
        <div className="card" style={{ padding: 22, marginBottom: 22 }}>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr auto", gap: 14, alignItems: "end" }}>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              CURATED G6PD VARIANT
              <select className="input-bio" value={variantId} onChange={(e) => setVariantId(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontSize: 12.5 }}>
                {CURATED_VARIANTS.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              PATIENT STATE (epidemiology overlay)
              <select className="input-bio" value={patientState} onChange={(e) => setPatientState(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }}>
                {STATES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <button className="btn-primary" onClick={run} disabled={loading}
              style={{ padding: "10px 22px", fontSize: 14, height: 40 }}>
              {loading ? "Checking…" : "Check →"}
            </button>
          </div>
          {error && <div style={{ color: "var(--red)", fontSize: 13, marginTop: 10 }}>{error}</div>}
        </div>

        {report && (
          <>
            {/* Result summary */}
            <div className="card" style={{ padding: 22, marginBottom: 14, borderColor: tierColor(report.severity_tier), borderWidth: 2 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12, flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: "var(--text-1)" }}>{report.variant_id}</div>
                  <div style={{ fontSize: 12, color: "var(--text-3)", fontFamily: "monospace", marginTop: 4 }}>
                    {report.hgvs_coding} · {report.hgvs_protein} · position {report.position}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span style={{
                    padding: "6px 14px", borderRadius: 99, fontSize: 12, fontWeight: 800,
                    color: whoClassColor(report.who_class), border: `1.5px solid ${whoClassColor(report.who_class)}`,
                  }}>WHO Class {report.who_class}</span>
                  <span style={{
                    padding: "6px 14px", borderRadius: 99, fontSize: 12, fontWeight: 800,
                    color: tierColor(report.severity_tier), border: `1.5px solid ${tierColor(report.severity_tier)}`,
                    background: report.severity_tier === "High" ? "rgba(244,63,94,0.10)" : "transparent",
                  }}>{report.severity_tier} severity</span>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, fontSize: 13 }}>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.04em" }}>ESM SCORE (placeholder)</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: tierColor(report.severity_tier) }}>{report.esm_score.toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.04em" }}>WHO CLASS LABEL</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-1)" }}>{report.who_class_label}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.04em" }}>REPORTED FREQUENCY</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "var(--saffron)" }}>
                    {report.reported_frequency_pct !== null && report.reported_frequency_pct !== undefined
                      ? `${report.reported_frequency_pct}%`
                      : "NA"}
                  </div>
                  <div style={{ fontSize: 10, color: "var(--text-3)" }}>{report.population}</div>
                </div>
              </div>

              {report.verification_required && (
                <div style={{ marginTop: 12, padding: 10, background: "var(--saffron-dim)", borderRadius: 6, border: "1px solid rgba(255,107,53,0.3)", fontSize: 11.5, color: "var(--text-1)" }}>
                  <strong style={{ color: "var(--saffron)" }}>verification_required</strong> — Citation pending PMID
                  confirmation against primary literature. Do not treat as customer-ready without source verification.
                </div>
              )}

              <div style={{ marginTop: 10, fontSize: 10, color: "var(--text-3)", lineHeight: 1.5 }}>
                <strong>esm_score_source:</strong> {report.esm_score_source}
              </div>
            </div>

            {/* Primaquine / tafenoquine guidance */}
            <div className="card" style={{ padding: 22, marginBottom: 14, borderColor: "var(--red)", borderWidth: 1.5 }}>
              <div className="section-label" style={{ color: "var(--red)", marginBottom: 12 }}>Primaquine · tafenoquine guidance</div>

              <div style={{ padding: 14, background: "rgba(244,63,94,0.06)", borderRadius: 10, marginBottom: 14, borderLeft: "3px solid var(--red)" }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: "var(--red)", letterSpacing: "0.06em", marginBottom: 6 }}>RECOMMENDATION</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-1)", lineHeight: 1.55 }}>
                  {report.primaquine_tafenoquine_guidance.recommendation}
                </div>
              </div>

              <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.7, marginBottom: 14 }}>
                <strong style={{ color: "var(--text-1)" }}>Rationale:</strong> {report.primaquine_tafenoquine_guidance.rationale}
              </div>

              <div style={{ marginBottom: 14 }}>
                <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 8 }}>Action</div>
                <ul style={{ margin: 0, paddingLeft: 20, fontSize: 12.5, color: "var(--text-1)", lineHeight: 1.65 }}>
                  {report.primaquine_tafenoquine_guidance.action.map((a: string, i: number) => (
                    <li key={i} style={{ marginBottom: 4 }}>{a}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 8 }}>Monitor for</div>
                <ul style={{ margin: 0, paddingLeft: 20, fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>
                  {report.primaquine_tafenoquine_guidance.monitor_for.map((m: string, i: number) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Regional epidemiology */}
            {report.regional_context && (
              <div className="card" style={{ padding: 22, marginBottom: 14 }}>
                <div className="section-label" style={{ color: "var(--teal)", marginBottom: 12 }}>Regional epidemiology · {report.regional_context.region}</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, fontSize: 13, marginBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: 11, color: "var(--text-3)" }}>POPULATION TYPE</div>
                    <div style={{ color: "var(--text-1)", fontWeight: 600 }}>{report.regional_context.population_type}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: "var(--text-3)" }}>REPORTED PREVALENCE RANGE</div>
                    <div style={{ color: "var(--saffron)", fontWeight: 700 }}>
                      {report.regional_context.prevalence_range_pct.low}% – {report.regional_context.prevalence_range_pct.high}%
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55 }}>
                  {report.regional_context.prevalence_note}
                </div>
                {report.regional_context.dominant_variant && (
                  <div style={{ marginTop: 10, fontSize: 12, color: "var(--text-1)" }}>
                    <strong>Dominant variant:</strong> {report.regional_context.dominant_variant}{" "}
                    <span style={{ color: "var(--saffron)", fontWeight: 700 }}>
                      · {report.regional_context.dominant_variant_pct_of_deficient}% of G6PD-deficient cases
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Provenance + calibration transparency */}
            <div className="card" style={{ padding: 18, marginBottom: 14 }}>
              <div className="section-label" style={{ marginBottom: 8 }}>Provenance</div>
              <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.65 }}>
                <div><strong>Notes:</strong> {report.notes}</div>
                <div style={{ marginTop: 6 }}><strong>Source citation:</strong> {report.source_citation}</div>
                <div style={{ marginTop: 6 }}>
                  <strong>Calibration status:</strong>{" "}
                  <span style={{ color: "var(--saffron)" }}>{report.severity_tier_calibration_status}</span>
                </div>
              </div>
            </div>

            {/* Disclaimer + download */}
            <div className="card" style={{ padding: 18, marginBottom: 22 }}>
              <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 800, marginBottom: 6 }}>
                MANDATORY DISCLAIMER (PRD §11)
              </div>
              <div style={{ fontSize: 12, color: "var(--text-1)", lineHeight: 1.55, marginBottom: 12 }}>
                {report.disclaimer}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                <div style={{ fontSize: 10, color: "var(--text-3)" }}>
                  request_id <span style={{ fontFamily: "monospace" }}>{report.request_id}</span> ·
                  audit_log_id <span style={{ fontFamily: "monospace" }}>{report.audit_log_id}</span>
                </div>
                <button className="btn-primary" onClick={() => exportIndoG6PDPdf(report)}
                  style={{ padding: "8px 16px", fontSize: 13 }}>
                  ↓ Download primaquine safety brief (PDF)
                </button>
              </div>
            </div>
          </>
        )}

        {/* Phase progression panel */}
        <section style={{ marginTop: 30 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>The IndoG6PD phase stack</h2>
          <p style={{ fontSize: 13, color: "var(--text-3)", marginBottom: 18, maxWidth: 820 }}>
            Same-API-contract expansion. Phase 1b, 2, 3 all plug into <code>POST /g6pd/check</code> — adopters
            integrating today won&apos;t need to rewrite when live inference or hemoglobinopathy modules land.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
            {[
              { phase: "Phase 1 · live", color: "var(--green)",
                title: "Curated variant knowledge layer",
                desc: "Indian G6PD variants (Orissa dominant) + WHO class alignment + primaquine/tafenoquine guidance + regional epidemiology. NO fabricated data (PRD §11). Placeholder ESM scores." },
              { phase: "Phase 1b · local GPU", color: "var(--saffron)",
                title: "Live ESM1b masked-marginal scoring",
                desc: "fair-esm + esm1b_t33_650M_UR50S weights + UniProt P11413 canonical sequence. Legion 5 RTX 3060 6GB VRAM adequate. Replaces placeholder scores; runs off-cloud." },
              { phase: "Phase 2 · not yet", color: "var(--teal)",
                title: "Sickle cell + thalassemia co-inheritance",
                desc: "HbS · HbD Punjab · β-thalassemia over HBB (P68871). Same masked-marginal pipeline. Combined risk output for co-inherited hemoglobinopathies." },
              { phase: "Phase 3 · frontier", color: "var(--purple)",
                title: "Epigenetics one-carbon bridge",
                desc: "MTHFR · MTRR · MTR · CBS variant scoring + methylation correlation. Requires wet-lab collaboration for methylation data — no fabricated correlations." },
            ].map((p) => (
              <div key={p.phase} className="card" style={{ padding: 18, borderLeft: `4px solid ${p.color}` }}>
                <div style={{ fontSize: 10, color: p.color, fontWeight: 800, letterSpacing: "0.06em", marginBottom: 6 }}>{p.phase}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>{p.title}</div>
                <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55 }}>{p.desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Sister CTAs */}
        <div style={{ marginTop: 30, display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/indopgx"     style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>IndoPGx (parent spearhead) →</button></Link>
          <Link href="/cobranded"   style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Co-branded lab report →</button></Link>
          <Link href="/protein-atlas" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Protein Atlas (5-layer stack) →</button></Link>
          <Link href="/for-labs"    style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>For Labs (Track 5 · Ayurveda-PGx) →</button></Link>
          <Link href="/methods"     style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Live data state →</button></Link>
        </div>

        <div style={{ marginTop: 22, fontSize: 11, color: "var(--text-3)", textAlign: "center" }}>
          Computational structural prediction. Not a substitute for laboratory G6PD enzyme activity testing
          or clinical judgment. Decision support only.
        </div>
      </div>
    </main>
  );
}
