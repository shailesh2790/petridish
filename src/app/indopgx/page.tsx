"use client";

import Link from "next/link";

// IndoPGx — focused product page per petridish_indopgx.md section 4.
// Lift of the exact PRD copy. No new clinical claims. Outcome language
// deliberately absent until validation paper exists (PRD section 5).
// Variant scope deliberately capped to CYP2C19, NUDT15/TPMT, G6PD —
// the focused gene families with strongest evidence today.

export default function IndoPGxPage() {
  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 38 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">IndoPGx</span>
            <span className="badge badge-teal">live beta · Groq + Neo4j</span>
            <span className="badge badge-green">CPIC-grounded</span>
          </div>
          <h1 style={{
            fontSize: 44, fontWeight: 900, letterSpacing: "-0.03em",
            lineHeight: 1.1, marginBottom: 18, color: "var(--text-1)",
            maxWidth: 900,
          }}>
            Standard drug dosing is wrong for{" "}
            <span className="gradient-text-india">300 million Indians.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 17, lineHeight: 1.6, maxWidth: 820, marginBottom: 26 }}>
            IndoPGx is a pharmacogenomics dosing-safety layer calibrated to Indian variant frequencies.
            Genotype in, CPIC-graded dosing guidance out — in under 200 milliseconds, every recommendation
            auditable to its source.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link href="/cobranded" style={{ textDecoration: "none" }}>
              <button className="btn-primary" style={{ padding: "12px 22px", fontSize: 15 }}>
                ⭐ Try the co-branded lab report demo →
              </button>
            </Link>
            <Link href="/report-reader" style={{ textDecoration: "none" }}>
              <button className="btn-ghost" style={{ padding: "12px 22px", fontSize: 15 }}>
                📁 Upload a VCF / 23andMe file
              </button>
            </Link>
            <Link href="/pgx-api" style={{ textDecoration: "none" }}>
              <button className="btn-ghost" style={{ padding: "12px 22px", fontSize: 15 }}>
                View the API
              </button>
            </Link>
          </div>
        </div>

        {/* The problem nobody is dosing for */}
        <section style={{ marginBottom: 44 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 6 }}>
            The problem nobody is dosing for
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-3)", marginBottom: 18, maxWidth: 820 }}>
            Guidelines are built on Western cohorts. The frequencies that decide a dose are different here —
            and no one is pricing that difference into the prescription.
          </p>
          <div className="card" style={{ padding: 4 }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                {[
                  { stat: "23%", meaning: "South Asians carry CYP2C19 loss-of-function vs 15% globally — clopidogrel under-protects them" },
                  { stat: "~3×",  meaning: "Higher thiopurine toxicity risk in NUDT15-variant patients, common in Indian populations" },
                  { stat: "8–15%", meaning: "G6PD deficiency in parts of India — a known but routinely unchecked prescribing hazard" },
                  { stat: "~0",   meaning: "Global dosing tools that use Indian allele frequencies as their baseline" },
                ].map((row, i, arr) => (
                  <tr key={row.stat} style={{ borderBottom: i < arr.length - 1 ? "1px solid var(--border)" : "none" }}>
                    <td style={{ padding: "18px 22px", width: 140, verticalAlign: "top" }}>
                      <div style={{ fontSize: 32, fontWeight: 900, color: "var(--saffron)", lineHeight: 1 }}>
                        {row.stat}
                      </div>
                    </td>
                    <td style={{ padding: "18px 22px 18px 0", color: "var(--text-1)", fontSize: 14.5, lineHeight: 1.6 }}>
                      {row.meaning}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* What a dosing check returns */}
        <section style={{ marginBottom: 44 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 6 }}>
            What a dosing check returns
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-3)", marginBottom: 18, maxWidth: 820 }}>
            Every output names its triggering variant, its CPIC evidence grade, and its Indian frequency —
            and is written to an immutable audit log. The reasoning model may never name a drug, gene, or
            variant that isn't in the underlying graph result.
          </p>

          <div className="card" style={{ padding: 0, overflow: "hidden", borderColor: "var(--saffron)" }}>
            {/* Request line */}
            <div style={{
              padding: "14px 22px",
              background: "var(--surface-2)",
              borderBottom: "1px solid var(--border)",
              fontFamily: "monospace",
              fontSize: 13,
              color: "var(--text-2)",
              display: "flex",
              gap: 14,
              flexWrap: "wrap",
              alignItems: "center",
            }}>
              <span style={{ color: "var(--green)", fontWeight: 700 }}>POST</span>
              <span>/pgx/check</span>
              <span style={{ color: "var(--text-3)" }}>·</span>
              <span>CYP2C19 *2/*2</span>
              <span style={{ color: "var(--text-3)" }}>·</span>
              <span>clopidogrel</span>
              <span style={{ marginLeft: "auto", color: "var(--teal)", fontWeight: 700 }}>187 ms</span>
            </div>

            {/* Result body */}
            <div style={{ padding: 22 }}>
              {/* Status */}
              <div style={{ marginBottom: 16 }}>
                <div className="section-label" style={{ marginBottom: 6 }}>Status</div>
                <div style={{
                  display: "inline-block",
                  padding: "7px 16px",
                  background: "rgba(244,63,94,0.10)",
                  color: "var(--red)",
                  border: "1.5px solid var(--red)",
                  borderRadius: 99,
                  fontWeight: 700,
                  fontSize: 14,
                }}>
                  Avoid standard dose — Poor metaboliser, reduced clopidogrel activation
                </div>
              </div>

              {/* Explanation */}
              <div style={{ marginBottom: 16 }}>
                <div className="section-label" style={{ marginBottom: 6 }}>Explanation</div>
                <div style={{ fontSize: 14, color: "var(--text-1)", lineHeight: 1.65 }}>
                  This patient cannot convert clopidogrel to its active form efficiently. Expect inadequate
                  platelet inhibition and elevated cardiovascular risk if standard dosing is used.
                </div>
              </div>

              {/* Recommended action */}
              <div style={{ marginBottom: 20 }}>
                <div className="section-label" style={{ marginBottom: 6 }}>Recommended action</div>
                <div style={{ fontSize: 14, color: "var(--text-1)", lineHeight: 1.65 }}>
                  Consider alternative antiplatelet (prasugrel or ticagrelor) where not contraindicated,
                  per CPIC guidance for CYP2C19 poor metabolisers.
                </div>
              </div>

              {/* Trust triad */}
              <div style={{
                display: "flex", gap: 8, flexWrap: "wrap",
                paddingTop: 16, borderTop: "1px dashed var(--border)",
              }}>
                <div style={{
                  padding: "6px 12px",
                  background: "var(--teal-dim)",
                  border: "1px solid rgba(0,191,165,0.30)",
                  color: "var(--teal)",
                  borderRadius: 99,
                  fontSize: 12,
                  fontWeight: 600,
                }}>
                  CPIC guideline · level 1A
                </div>
                <div style={{
                  padding: "6px 12px",
                  background: "var(--saffron-dim)",
                  border: "1px solid rgba(255,107,53,0.30)",
                  color: "var(--saffron)",
                  borderRadius: 99,
                  fontSize: 12,
                  fontWeight: 600,
                }}>
                  India freq: 23% (IndiGen)
                </div>
                <div style={{
                  padding: "6px 12px",
                  background: "var(--green-dim)",
                  border: "1px solid rgba(16,185,129,0.30)",
                  color: "var(--green)",
                  borderRadius: 99,
                  fontSize: 12,
                  fontWeight: 600,
                }}>
                  logged to audit trail
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section style={{ marginBottom: 44 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 22 }}>How it works</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
            {[
              { n: 1, title: "Send genotype",   body: "Diplotype or star-allele for the gene of interest, plus the drug. One API call or a CSV batch." },
              { n: 2, title: "Engine resolves", body: "CPIC rule engine maps genotype to phenotype; the graph overlays the Indian frequency context." },
              { n: 3, title: "Graded guidance", body: "A dosing recommendation with evidence grade, rationale, and audit record returns in under 200 ms." },
            ].map((step) => (
              <div key={step.n} className="card" style={{ padding: 22 }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 18,
                  background: "var(--saffron)", color: "#FFF",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontWeight: 800, fontSize: 16, marginBottom: 12,
                }}>{step.n}</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>
                  {step.title}
                </div>
                <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.6 }}>
                  {step.body}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Who it's for */}
        <section style={{ marginBottom: 44 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 22 }}>Who it's for</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
            {[
              {
                icon: "🧪", title: "Diagnostic labs",
                body: "Add an India-calibrated interpretation layer to PGx panels. Turn a raw genotype report into a clinician-ready dosing report.",
                tag: "Per-sample API",
              },
              {
                icon: "🏥", title: "Hospitals & CMIOs",
                body: "Embed /pgx/check in the prescribing flow. Surface a dosing alert at order entry. Measure alert acceptance and avoided adverse events.",
                tag: "EHR embed",
              },
              {
                icon: "💊", title: "Pharma & CROs",
                body: "Stratify Indian trial cohorts by metaboliser status. De-risk dosing arms with population-accurate frequencies before enrolment.",
                tag: "Trial design",
              },
            ].map((p) => (
              <div key={p.title} className="card" style={{ padding: 22 }}>
                <div style={{ fontSize: 30, marginBottom: 10 }}>{p.icon}</div>
                <div style={{ fontSize: 17, fontWeight: 700, color: "var(--text-1)", marginBottom: 8 }}>
                  {p.title}
                </div>
                <div style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.65, marginBottom: 12 }}>
                  {p.body}
                </div>
                <span style={{
                  fontSize: 11, color: "var(--saffron)", letterSpacing: "0.06em",
                  textTransform: "uppercase", fontWeight: 700,
                }}>
                  {p.tag}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Why trustworthy */}
        <section style={{ marginBottom: 44 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 22 }}>Why it's trustworthy</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 }}>
            {[
              { title: "CPIC-grounded",          body: "Recommendations trace to published CPIC guidelines with their evidence level shown." },
              { title: "IndiGen frequencies",    body: "Variant context drawn from CSIR-IGIB Indian population data, not Western proxies." },
              { title: "Auditable",              body: "Every protected action is logged server-side with a timestamp for review." },
              { title: "No hallucinated entities", body: "The model is contractually bound to the graph result rows. No row, no claim." },
            ].map((t) => (
              <div key={t.title} style={{
                padding: 18,
                background: "var(--surface-2)",
                borderRadius: 12,
                border: "1px solid var(--border)",
              }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--teal)", marginBottom: 6 }}>
                  {t.title}
                </div>
                <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.6 }}>
                  {t.body}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Commercial tiers */}
        <section style={{ marginBottom: 44 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 6 }}>Use it</h2>
          <p style={{ fontSize: 14, color: "var(--text-3)", marginBottom: 22, maxWidth: 820 }}>
            Three ways to deploy IndoPGx, from free interactive checks to embedded EHR alerts.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
            {/* Open beta */}
            <div className="card" style={{ padding: 22 }}>
              <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700, marginBottom: 6 }}>
                OPEN BETA
              </div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "var(--text-1)", marginBottom: 8 }}>
                Free interactive checks
              </div>
              <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.6, marginBottom: 14 }}>
                Open the demo. Run a check. See the trust triad live. No login.
              </div>
              <Link href="/demo" style={{ textDecoration: "none" }}>
                <button className="btn-ghost" style={{ padding: "8px 14px", fontSize: 13, width: "100%" }}>
                  Open the demo →
                </button>
              </Link>
            </div>

            {/* Lab API — saffron accent (PRD §5: 2px accent on Lab API tier only) */}
            <div className="card" style={{ padding: 22, borderColor: "var(--saffron)", borderWidth: 2 }}>
              <div style={{ fontSize: 11, color: "var(--saffron)", letterSpacing: "0.06em", fontWeight: 800, marginBottom: 6 }}>
                LAB API · revenue wedge
              </div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "var(--text-1)", marginBottom: 8 }}>
                Per-sample interpretation
              </div>
              <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.6, marginBottom: 14 }}>
                For diagnostic labs running PGx panels. Add the India-calibrated interpretation layer.
                You generate the genotype — we turn it into a clinician-ready dosing report.
              </div>
              <Link href="/pilot" style={{ textDecoration: "none" }}>
                <button className="btn-primary" style={{ padding: "8px 14px", fontSize: 13, width: "100%" }}>
                  Start a lab pilot →
                </button>
              </Link>
            </div>

            {/* Hospital embed */}
            <div className="card" style={{ padding: 22 }}>
              <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700, marginBottom: 6 }}>
                HOSPITAL EMBED
              </div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "var(--text-1)", marginBottom: 8 }}>
                EHR prescribing alerts
              </div>
              <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.6, marginBottom: 14 }}>
                Annual licence to embed dosing checks in your prescribing flow. Seat or volume-based.
              </div>
              <Link href="/pilot" style={{ textDecoration: "none" }}>
                <button className="btn-ghost" style={{ padding: "8px 14px", fontSize: 13, width: "100%" }}>
                  Talk to us →
                </button>
              </Link>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section style={{
          marginTop: 16, padding: 32,
          background: "var(--surface-2)", borderRadius: 16,
          border: "1px solid var(--border)",
        }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 24, alignItems: "center" }}>
            <div>
              <h3 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8, color: "var(--text-1)" }}>
                Ready to ship safer dosing in India?
              </h3>
              <p style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.65 }}>
                A pilot starts with a single dosing-check on your data. From there: a calibration
                review, a per-sample contract, or an EHR-embed scoping call.
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Link href="/pilot" style={{ textDecoration: "none" }}>
                <button className="btn-primary" style={{ padding: "12px 18px", fontSize: 14, width: "100%" }}>
                  Start a pilot →
                </button>
              </Link>
              <Link href="/methods" style={{ textDecoration: "none" }}>
                <button className="btn-ghost" style={{ padding: "12px 18px", fontSize: 14, width: "100%" }}>
                  See live data state
                </button>
              </Link>
            </div>
          </div>
        </section>

        {/* Trust documentation panel — for data-room visitors */}
        <section style={{ marginTop: 30 }}>
          <div className="section-label" style={{ marginBottom: 12 }}>Trust documentation</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            {[
              { href: "/api-reference", title: "API reference",       desc: "Endpoints · request/response schema · curl + Python + JS examples · rate limits." },
              { href: "/licensing",     title: "Dependency licensing", desc: "Every shipped dependency · commercial-use status verified · non-commercial firewalled." },
              { href: "/data-layer",    title: "Indian data layer",    desc: "The moat · sources · IndiGen commercial licensing status disclosed openly." },
              { href: "/status",        title: "Engine status",        desc: "Live API version · SLA targets · audit-log policy · grounding-contract enforcement." },
              { href: "/methods",       title: "Live data state",      desc: "Graph counts straight from /api/stats — gaps disclosed." },
            ].map((t) => (
              <Link key={t.href} href={t.href} style={{ textDecoration: "none" }}>
                <div style={{ padding: 16, background: "var(--surface-2)", borderRadius: 10, border: "1px solid var(--border)", height: "100%" }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>
                    {t.title} <span style={{ fontSize: 10, color: "var(--text-3)" }}>↗</span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55 }}>{t.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Honest line at the bottom */}
        <div style={{ marginTop: 24, fontSize: 11, color: "var(--text-3)", textAlign: "center" }}>
          Decision-support positioning, not a medical device claim. v1.1.0 · CPIC-2024 corpus.
        </div>
      </div>
    </main>
  );
}
