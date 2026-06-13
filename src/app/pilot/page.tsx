"use client";

import Link from "next/link";
import { useState } from "react";

// /pilot — lead capture for IndoPGx pilots.
// PRD §5 conversion logic: Lab API is the cleanest first revenue.
// Mailto-handoff: zero-infra, works immediately, no backend change.

const ROLES = [
  { id: "lab",       label: "Diagnostic lab",            sub: "PGx panel interpretation layer" },
  { id: "hospital",  label: "Hospital / CMIO",           sub: "Embed dosing alerts in EHR" },
  { id: "pharma",    label: "Pharma / CRO",              sub: "Indian trial cohort stratification" },
  { id: "researcher",label: "Researcher / PI",           sub: "Validation cohort co-author" },
  { id: "investor",  label: "Investor",                  sub: "Seed round + roadmap" },
  { id: "other",     label: "Other",                     sub: "" },
];

const FOCUS_AREAS = [
  "CYP2C19 + clopidogrel (cardiology)",
  "NUDT15 / TPMT + thiopurines (pediatric onco, IBD)",
  "G6PD + primaquine / dapsone (ID, malaria-endemic)",
  "CYP2D6 + codeine / tramadol / tamoxifen",
  "Multi-gene panel interpretation",
  "Other / not sure yet",
];

export default function PilotPage() {
  const [role, setRole] = useState("lab");
  const [orgName, setOrgName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [focus, setFocus] = useState(FOCUS_AREAS[0]);
  const [useCase, setUseCase] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const roleLabel = ROLES.find((r) => r.id === role)?.label || role;
    const subject = `[PetriDish Pilot] ${roleLabel} — ${orgName || "interest"}`;
    const body = [
      `Role: ${roleLabel}`,
      `Organisation: ${orgName || "—"}`,
      `Contact: ${contactName || "—"}`,
      `Reply email: ${email || "—"}`,
      `Focus area: ${focus}`,
      ``,
      `Use case:`,
      useCase || "—",
      ``,
      `---`,
      `Submitted via bioreason-india.vercel.app/pilot`,
    ].join("\n");
    window.location.href =
      `mailto:shailesh.tripathi2706@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 30 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">Pilot intake</span>
            <span className="badge badge-teal">Reply within 48 hours</span>
          </div>
          <h1 style={{ fontSize: 36, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.15, marginBottom: 14 }}>
            <span style={{ color: "var(--text-1)" }}>Start a pilot with </span>
            <span className="gradient-text-india">IndoPGx</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 760 }}>
            Tell us who you are and what you'd want to run. We'll reply within 48 hours with a one-page
            scoping note and the next-step options — a lab API trial, a hospital embed scoping call, a
            validation cohort proposal, or a deck.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={submit} className="card" style={{ padding: 28 }}>
          <div className="section-label" style={{ marginBottom: 12 }}>1 · Who you are</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10, marginBottom: 22 }}>
            {ROLES.map((r) => (
              <label key={r.id} style={{
                padding: 14,
                borderRadius: 10,
                border: `1.5px solid ${role === r.id ? "var(--saffron)" : "var(--border)"}`,
                background: role === r.id ? "var(--saffron-dim)" : "var(--surface-2)",
                cursor: "pointer",
                display: "flex", flexDirection: "column", gap: 4,
              }}>
                <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
                  <input type="radio" name="role" checked={role === r.id} onChange={() => setRole(r.id)} />
                  <span style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 14 }}>{r.label}</span>
                </label>
                {r.sub && <div style={{ fontSize: 11.5, color: "var(--text-3)", marginLeft: 22 }}>{r.sub}</div>}
              </label>
            ))}
          </div>

          <div className="section-label" style={{ marginBottom: 12 }}>2 · Contact</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700 }}>
                Organisation
              </label>
              <input className="input-bio" value={orgName} onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. MedGenome, AIIMS Cardiology, Tata 1mg"
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700 }}>
                Your name
              </label>
              <input className="input-bio" value={contactName} onChange={(e) => setContactName(e.target.value)}
                placeholder="Dr / Mx ..."
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} />
            </div>
          </div>
          <div style={{ marginBottom: 22 }}>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700 }}>
              Reply-to email
            </label>
            <input className="input-bio" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@org.in"
              style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} />
          </div>

          <div className="section-label" style={{ marginBottom: 12 }}>3 · Focus area</div>
          <div style={{ marginBottom: 22 }}>
            <select className="input-bio" value={focus} onChange={(e) => setFocus(e.target.value)}
              style={{ width: "100%", padding: "10px 12px" }}>
              {FOCUS_AREAS.map((f) => <option key={f}>{f}</option>)}
            </select>
          </div>

          <div className="section-label" style={{ marginBottom: 12 }}>4 · Brief use case</div>
          <div style={{ marginBottom: 22 }}>
            <textarea className="input-bio" value={useCase} onChange={(e) => setUseCase(e.target.value)}
              placeholder="e.g. 5,000 PGx panels/month, want India-calibrated CYP2C19 interpretation layered into the report. Or: cardiology dept, 200 post-PCI patients with genotype + MACE outcomes, interested in validation cohort."
              style={{ width: "100%", padding: "10px 12px", minHeight: 100, fontSize: 13 }} />
          </div>

          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <button type="submit" className="btn-primary" style={{ padding: "12px 22px", fontSize: 14 }}>
              Send pilot request →
            </button>
            <div style={{ fontSize: 12, color: "var(--text-3)" }}>
              Opens your email client. We reply from shailesh.tripathi2706@gmail.com within 48 hours.
            </div>
          </div>
        </form>

        {/* Sister CTAs */}
        <div style={{ marginTop: 22, display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link href="/indopgx" style={{ textDecoration: "none" }}>
            <button className="btn-ghost" style={{ padding: "10px 16px", fontSize: 13 }}>
              ← Back to IndoPGx
            </button>
          </Link>
          <Link href="/demo" style={{ textDecoration: "none" }}>
            <button className="btn-ghost" style={{ padding: "10px 16px", fontSize: 13 }}>
              See the 5-min demo
            </button>
          </Link>
          <Link href="/methods" style={{ textDecoration: "none" }}>
            <button className="btn-ghost" style={{ padding: "10px 16px", fontSize: 13 }}>
              See live data state
            </button>
          </Link>
        </div>

        <div style={{ marginTop: 22, fontSize: 11, color: "var(--text-3)", textAlign: "center" }}>
          Decision-support positioning, not a medical device claim.
        </div>
      </div>
    </main>
  );
}
