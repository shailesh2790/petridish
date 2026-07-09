import Link from "next/link";
import MoleculeBackground from "@/components/MoleculeBackground";

// Homepage rewrite per petridishnextversion.pdf review + petridishgtm.md §7:
// - 5-second answer to "What do you do?"
// - "Operating system" framing (hospital software → our API → warning)
// - IndoPGx / co-branded lab report as primary CTA
// - 11 modules demoted to "proof the engine generalizes" section, not the pitch

const OPERATING_SYSTEM_FLOW = [
  { n: "01", title: "Hospital",           desc: "Prescription software / EHR / lab panel report",     color: "#8B5CF6" },
  { n: "02", title: "Your API",           desc: "POST /pgx/check · sub-200ms · audit-logged",         color: "#FF6B35" },
  { n: "03", title: "India-calibrated",   desc: "IndiGen frequencies · CPIC · Indian cohort PMIDs",   color: "#00BFA5" },
  { n: "04", title: "Warning delivered",  desc: "'Patient carries CYP2C19*2 — avoid clopidogrel'",    color: "#F43F5E" },
];

const WEDGE_STATS = [
  { value: "23%",  label: "CYP2C19 loss-of-function in South Asians", sub: "vs 15% globally · clopidogrel non-response" },
  { value: "18%",  label: "NUDT15 c.415C>T carriers in Indians",       sub: "vs 10% globally · thiopurine myelosuppression" },
  { value: "97.9%", label: "of tribal Odisha G6PD-deficient carry Orissa variant", sub: "primaquine acute hemolysis" },
  { value: "32%",  label: "of Indian variants absent from gnomAD",     sub: "structural VUS gap in every Indian NGS panel" },
];

const PROOF_MODULES = [
  { icon: "🧬", title: "IndoPGx",             href: "/indopgx",         desc: "Sub-200ms drug-safety dosing API. 61 CPIC-graded variants." },
  { icon: "📄", title: "Co-Branded Report",   href: "/cobranded",       desc: "Diagnostic-lab PDF with your logo. 6 sections. 187 ms." },
  { icon: "🧪", title: "IndoVar",             href: "/indovar",         desc: "VUS reclassification for Indian polymorphisms via ACMG BS1." },
  { icon: "🩺", title: "Autoimmune Risk",     href: "/autoimmune-risk", desc: "Rheumatology decision support. Compress the 4-year delay." },
  { icon: "🦠", title: "Trigger Map",         href: "/trigger-map",     desc: "Post-infection molecular mimicry. Dengue → RA candidates." },
  { icon: "💊", title: "IndoG6PD",            href: "/indog6pd",        desc: "PLM-scored G6PD variants. Tribal Odisha primaquine safety." },
  { icon: "⚠️", title: "TB Differential",     href: "/tb-differential", desc: "Refuses autoimmune score until TB is excluded." },
  { icon: "🧠", title: "AutoCure",            href: "/autocure",        desc: "Pathway rationale. Flags Ashwagandha-in-SLE before prescription." },
  { icon: "🌿", title: "AyurBridge",          href: "/ayurbridge",      desc: "Phytochemical safety brief. CDSCO / AYUSH-ready." },
  { icon: "🎯", title: "EpiOnco",             href: "/epionco",         desc: "Tumour Ability Score with India epigenetic delta." },
  { icon: "🧬", title: "Protein Atlas",       href: "/protein-atlas",   desc: "5-layer protein-recognition stack for autoimmunity." },
];

export default function HomePage() {
  return (
    <div style={{ background: "var(--bg)", minHeight: "100vh" }}>

      {/* ── HERO · The 5-second test ────────────────────────────────────── */}
      <section style={{ position: "relative", overflow: "hidden", paddingTop: 80, paddingBottom: 80 }}>
        <MoleculeBackground opacity={0.5} />

        <div style={{
          position: "absolute", inset: 0,
          background: "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(255,107,53,0.08) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />

        <div style={{ position: "relative", maxWidth: 960, margin: "0 auto", padding: "0 24px", textAlign: "center" }}>

          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 99, padding: "6px 14px", marginBottom: 28 }}>
            <span className="live-dot" />
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--saffron)", letterSpacing: "0.06em" }}>
              INDIA&apos;S PHARMACOGENOMIC OPERATING SYSTEM · LIVE BETA
            </span>
          </div>

          <h1 style={{
            fontSize: "clamp(36px, 5.5vw, 62px)",
            fontWeight: 900, lineHeight: 1.05, letterSpacing: "-0.03em",
            marginBottom: 22, color: "var(--text-1)",
          }}>
            The first AI that understands{" "}
            <span className="gradient-text-india">Indian genetics</span>{" "}
            before prescribing drugs.
          </h1>

          <p style={{ fontSize: "clamp(15px, 2vw, 18px)", color: "var(--text-2)", maxWidth: 700, margin: "0 auto 12px", lineHeight: 1.65 }}>
            Western drug-dosing guidelines are built from Western genomes. Indian patients get mis-dosed.
            Every day. Systematically.
          </p>
          <p style={{ fontSize: "clamp(15px, 2vw, 18px)", color: "var(--text-1)", maxWidth: 700, margin: "0 auto 36px", lineHeight: 1.65, fontWeight: 600 }}>
            PetriDish calibrates drug safety using Indian population genetics. Sub-200ms API. Audit-logged.
            Grounded — the model cannot name an entity outside the graph result rows.{" "}
            <span style={{ color: "var(--saffron)" }}>No hallucinations, ever.</span>
          </p>

          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/cobranded" style={{
              padding: "14px 32px", fontSize: 15, fontWeight: 700, textDecoration: "none",
              background: "var(--saffron)", color: "#FFFFFF", borderRadius: 10,
              display: "inline-flex", alignItems: "center", gap: 8,
              boxShadow: "0 6px 20px rgba(255,107,53,0.35)",
            }}>
              ⭐ Try the co-branded lab report demo →
            </Link>
            <Link href="/demo" style={{
              padding: "14px 32px", fontSize: 15, fontWeight: 600, textDecoration: "none",
              background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text-1)",
              borderRadius: 10, display: "inline-block",
            }}>
              5-min walkthrough
            </Link>
          </div>

          <p style={{ marginTop: 22, fontSize: 12, color: "var(--text-3)" }}>
            No login · No NDA · CPIC-graded · IndiGen-frequency-weighted · Powered by Llama 3.3 70B + Neo4j (4.4M edges)
          </p>
        </div>
      </section>

      {/* ── The wedge — 4 concrete stats before/after ──────────────────── */}
      <section style={{ borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", background: "var(--surface)" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px", display: "grid", gridTemplateColumns: "repeat(4, 1fr)" }}>
          {WEDGE_STATS.map((s, i) => (
            <div key={s.label} style={{
              padding: "32px 20px", textAlign: "center",
              borderRight: i < 3 ? "1px solid var(--border)" : "none",
            }}>
              <div style={{
                fontSize: 34, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 6,
                color: "var(--saffron)",
              }}>
                {s.value}
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-1)", marginBottom: 4, lineHeight: 1.4 }}>{s.label}</div>
              <div style={{ fontSize: 11, color: "var(--text-3)", lineHeight: 1.4 }}>{s.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── The Operating System framing ────────────────────────────────── */}
      <section style={{ maxWidth: 1100, margin: "0 auto", padding: "80px 24px" }}>
        <p className="section-label" style={{ textAlign: "center", marginBottom: 14 }}>The operating system</p>
        <h2 style={{ fontSize: "clamp(22px, 3.5vw, 36px)", fontWeight: 800, textAlign: "center", color: "var(--text-1)", marginBottom: 12, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
          Hospital prescription software calls our API.<br />
          <span className="gradient-text-india">The warning appears before the prescription is written.</span>
        </h2>
        <p style={{ textAlign: "center", color: "var(--text-2)", fontSize: 14.5, maxWidth: 720, margin: "0 auto 48px", lineHeight: 1.65 }}>
          Not a chatbot. Not a research platform. An audit-logged safety layer that embeds into
          existing hospital and diagnostic-lab workflows. The moat is the integration, not the model.
        </p>

        <div style={{ position: "relative", display: "flex", alignItems: "flex-start", gap: 0 }}>
          <div style={{ position: "absolute", top: 20, left: "calc(12% + 20px)", right: "calc(12% + 20px)", height: 1, background: "linear-gradient(90deg, #8B5CF6, #FF6B35, #00BFA5, #F43F5E)", opacity: 0.35, zIndex: 0 }} />

          {OPERATING_SYSTEM_FLOW.map((step) => (
            <div key={step.n} style={{ flex: 1, textAlign: "center", position: "relative", zIndex: 1, padding: "0 8px" }}>
              <div style={{
                width: 40, height: 40, borderRadius: "50%",
                background: `${step.color}18`,
                border: `1.5px solid ${step.color}55`,
                display: "flex", alignItems: "center", justifyContent: "center",
                margin: "0 auto 12px",
              }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: step.color }}>{step.n}</span>
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>{step.title}</div>
              <div style={{ fontSize: 11.5, color: "var(--text-3)", lineHeight: 1.5 }}>{step.desc}</div>
            </div>
          ))}
        </div>

        {/* The API call artifact */}
        <div style={{ marginTop: 48, maxWidth: 780, margin: "48px auto 0" }}>
          <div className="card" style={{ padding: 20, background: "var(--surface-2)", borderColor: "var(--saffron)" }}>
            <div style={{ fontFamily: "monospace", fontSize: 12, color: "var(--text-2)", marginBottom: 10 }}>
              <span style={{ color: "var(--green)", fontWeight: 700 }}>POST</span>{" "}
              <span style={{ color: "var(--text-1)" }}>/pgx/check</span>{" "}
              <span style={{ color: "var(--text-3)" }}>· CYP2C19 *2/*2 · clopidogrel</span>{" "}
              <span style={{ color: "var(--teal)", fontWeight: 700, marginLeft: 8 }}>187 ms</span>
            </div>
            <div style={{
              padding: "8px 12px", background: "rgba(244,63,94,0.10)",
              borderLeft: "3px solid var(--red)", borderRadius: 6,
              fontSize: 13.5, color: "var(--text-1)", marginBottom: 8, fontWeight: 600,
            }}>
              ⚠ Patient carries CYP2C19*2 (23% India · CPIC 1A). Avoid clopidogrel — recommend prasugrel or ticagrelor.
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <span style={{ padding: "3px 8px", background: "var(--teal-dim)", color: "var(--teal)", borderRadius: 4, fontSize: 11, fontWeight: 600 }}>CPIC Level 1A</span>
              <span style={{ padding: "3px 8px", background: "var(--saffron-dim)", color: "var(--saffron)", borderRadius: 4, fontSize: 11, fontWeight: 600 }}>IndiGen · 23% India</span>
              <span style={{ padding: "3px 8px", background: "var(--green-dim)", color: "var(--green)", borderRadius: 4, fontSize: 11, fontWeight: 600 }}>Logged · audit-trail-2026-07-08-A3F1</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── The 90-day trial offer ──────────────────────────────────────── */}
      <section style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
        <div style={{ maxWidth: 1000, margin: "0 auto", padding: "72px 24px", textAlign: "center" }}>
          <p className="section-label" style={{ marginBottom: 14, color: "var(--saffron)" }}>Free 90-day trial for diagnostic labs</p>
          <h2 style={{ fontSize: "clamp(20px, 3vw, 32px)", fontWeight: 800, color: "var(--text-1)", marginBottom: 14, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
            Your lab&apos;s logo. India-calibrated dosing report.<br />
            <span style={{ color: "var(--saffron)" }}>Walk-away clause. No DCGI/CDSCO gating.</span>
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-2)", maxWidth: 700, margin: "0 auto 30px", lineHeight: 1.65 }}>
            Diagnostic labs already run PGx panels but ship bare star-allele reports. A cardiologist can&apos;t act on
            &ldquo;CYP2C19 *2/*2&rdquo; at 2 AM. The co-branded IndoPGx report adds the clinician-ready last mile —
            in 187 ms, with your logo on the PDF.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/cobranded" style={{
              padding: "12px 26px", fontSize: 14, fontWeight: 700, textDecoration: "none",
              background: "var(--saffron)", color: "#FFFFFF", borderRadius: 10, display: "inline-block",
            }}>
              Try the demo (no login) →
            </Link>
            <Link href="/pilot" style={{
              padding: "12px 26px", fontSize: 14, fontWeight: 600, textDecoration: "none",
              background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--text-1)",
              borderRadius: 10, display: "inline-block",
            }}>
              Start a lab pilot
            </Link>
          </div>
        </div>
      </section>

      {/* ── Proof the engine generalizes — 11 modules ──────────────────── */}
      <section style={{ maxWidth: 1180, margin: "0 auto", padding: "80px 24px" }}>
        <p className="section-label" style={{ textAlign: "center", marginBottom: 14 }}>Proof the engine generalizes</p>
        <h2 style={{ fontSize: "clamp(22px, 3.5vw, 36px)", fontWeight: 800, textAlign: "center", color: "var(--text-1)", marginBottom: 12, letterSpacing: "-0.02em" }}>
          One engine. <span className="gradient-text-india">11 India-first modules.</span>
        </h2>
        <p style={{ textAlign: "center", color: "var(--text-2)", fontSize: 14, maxWidth: 720, margin: "0 auto 40px", lineHeight: 1.65 }}>
          IndoPGx is the commercial spearhead — the rest demonstrate platform leverage. Same Neo4j graph, same
          grounding contract, same hardened envelope. Every module reachable from <Link href="/modules" style={{ color: "var(--saffron)", fontWeight: 700 }}>/modules</Link>.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
          {PROOF_MODULES.map((m) => (
            <Link key={m.href} href={m.href} style={{ textDecoration: "none" }}>
              <div className="card" style={{ padding: 16, height: "100%", cursor: "pointer" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 18 }}>{m.icon}</span>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-1)" }}>{m.title}</div>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55 }}>{m.desc}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Trust documentation — for procurement + investors ──────────── */}
      <section style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "64px 24px" }}>
          <p className="section-label" style={{ textAlign: "center", marginBottom: 14, color: "var(--teal)" }}>Trust documentation</p>
          <h2 style={{ fontSize: "clamp(20px, 3vw, 28px)", fontWeight: 800, textAlign: "center", color: "var(--text-1)", marginBottom: 30, letterSpacing: "-0.02em" }}>
            Disclosed before it&apos;s asked.
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            {[
              { href: "/methods",       title: "Methods",        desc: "Live data state · graph counts from /api/stats · gaps disclosed" },
              { href: "/licensing",     title: "Licensing",      desc: "19+ dependencies · non-commercial firewalled · pending licenses named" },
              { href: "/data-layer",    title: "Indian data",    desc: "IndiGen commercial licensing status transparent" },
              { href: "/status",        title: "Status & SLA",   desc: "API version · uptime target · audit-log policy · grounding-contract enforcement" },
              { href: "/api-reference", title: "API reference",  desc: "POST /pgx/check + batch_csv · curl + Python + JS · rate limits" },
            ].map((t) => (
              <Link key={t.href} href={t.href} style={{ textDecoration: "none" }}>
                <div className="card" style={{ padding: 14, height: "100%", cursor: "pointer" }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--teal)", marginBottom: 4 }}>{t.title} →</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55 }}>{t.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Data sources ─────────────────────────────────────────────── */}
      <section style={{ borderTop: "1px solid var(--border)", background: "var(--bg)" }}>
        <div style={{ maxWidth: 1000, margin: "0 auto", padding: "56px 24px" }}>
          <p className="section-label" style={{ textAlign: "center", marginBottom: 24 }}>Built on open science</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
            {[
              { name: "IndiGen",           sub: "CSIR-IGIB",       color: "var(--saffron)" },
              { name: "PharmGKB · CPIC",    sub: "Stanford / NIH",  color: "var(--red)" },
              { name: "PrimeKG",           sub: "Harvard MIMS",    color: "var(--green)" },
              { name: "IMPPAT 2.0",        sub: "IIT Madras",       color: "var(--amber)" },
              { name: "gnomAD v4",         sub: "Broad Institute", color: "var(--blue)" },
              { name: "ClinVar",           sub: "NCBI",            color: "var(--blue)" },
              { name: "GenomeIndia",       sub: "DBT",             color: "var(--purple)" },
              { name: "1000 Genomes SAS",  sub: "IGSR",            color: "var(--purple)" },
              { name: "UniProt",           sub: "Swiss-Prot",      color: "var(--teal)" },
              { name: "Reactome",          sub: "EMBL-EBI",        color: "var(--cyan)" },
            ].map((src) => (
              <div key={src.name} style={{
                padding: "8px 14px", background: "var(--surface-2)",
                border: "1px solid var(--border)", borderRadius: 8,
                display: "flex", flexDirection: "column", alignItems: "center",
              }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: src.color }}>{src.name}</span>
                <span style={{ fontSize: 10, color: "var(--text-3)" }}>{src.sub}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ─────────────────────────────────────────────────── */}
      <section style={{ position: "relative", overflow: "hidden", padding: "80px 24px", textAlign: "center", background: "var(--bg)", borderTop: "1px solid var(--border)" }}>
        <MoleculeBackground opacity={0.35} />
        <div style={{ position: "relative", maxWidth: 780, margin: "0 auto" }}>
          <h2 style={{ fontSize: "clamp(22px, 4vw, 40px)", fontWeight: 900, color: "var(--text-1)", marginBottom: 14, letterSpacing: "-0.02em", lineHeight: 1.15 }}>
            Indian patients deserve software built with{" "}
            <span className="gradient-text-india">Indian genetics.</span>
          </h2>
          <p style={{ fontSize: 15, color: "var(--text-2)", marginBottom: 30, lineHeight: 1.65 }}>
            Live beta. No login. No NDA. Start with the co-branded lab report demo, walk through the 5-minute
            overview, or open a pilot conversation.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/cobranded" style={{
              padding: "14px 32px", fontSize: 15, fontWeight: 700, textDecoration: "none",
              background: "var(--saffron)", color: "#FFFFFF", borderRadius: 10, display: "inline-block",
              boxShadow: "0 6px 20px rgba(255,107,53,0.35)",
            }}>
              Try the demo →
            </Link>
            <Link href="/pilot" style={{
              padding: "14px 32px", fontSize: 15, fontWeight: 600, textDecoration: "none",
              background: "var(--surface)", border: "1px solid var(--border)",
              borderRadius: 10, color: "var(--text-1)", display: "inline-block",
            }}>
              Start a pilot
            </Link>
            <Link href="/for-labs" style={{
              padding: "14px 32px", fontSize: 15, fontWeight: 600, textDecoration: "none",
              background: "var(--surface)", border: "1px solid var(--border)",
              borderRadius: 10, color: "var(--text-1)", display: "inline-block",
            }}>
              Collaborate
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}
