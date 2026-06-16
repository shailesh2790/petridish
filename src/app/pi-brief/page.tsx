"use client";

import Link from "next/link";
import { useState } from "react";
import { exportPiBriefPdf } from "@/lib/exportPiBriefPdf";

// /pi-brief — download a one-page Cohort PI Outreach Brief PDF
// to attach to validation-cohort cold emails.

export default function PiBriefPage() {
  const [cohort, setCohort] = useState<"NUDT15_thiopurine" | "CYP2C19_clopidogrel">("NUDT15_thiopurine");
  const [name, setName] = useState("Shailesh Tripathi");
  const [email, setEmail] = useState("shailesh.tripathi2706@gmail.com");
  const [phone, setPhone] = useState("");

  const download = () => {
    exportPiBriefPdf({
      cohort_focus: cohort,
      founder_name: name,
      founder_email: email,
      founder_phone: phone || undefined,
    });
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "40px 24px" }}>
        <div style={{ marginBottom: 26 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">Outreach asset</span>
            <span className="badge badge-teal">One-page PDF</span>
          </div>
          <h1 style={{ fontSize: 34, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 12 }}>
            Cohort PI brief
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 720 }}>
            A focused one-page PDF designed to attach to validation-cohort cold emails. Contains the
            PetriDish 30-second pitch, the trust triad, the cohort spec, the asymmetric collaboration ask,
            and your contact block. Pick the cohort focus and download — different framing for thiopurine
            vs clopidogrel PIs.
          </p>
        </div>

        <div className="card" style={{ padding: 24, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 12 }}>1 · Cohort focus</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
            <label style={{
              padding: 16, borderRadius: 10, cursor: "pointer",
              border: `1.5px solid ${cohort === "NUDT15_thiopurine" ? "var(--saffron)" : "var(--border)"}`,
              background: cohort === "NUDT15_thiopurine" ? "var(--saffron-dim)" : "var(--surface-2)",
            }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                <input type="radio" name="cohort" checked={cohort === "NUDT15_thiopurine"} onChange={() => setCohort("NUDT15_thiopurine")} />
                <span style={{ fontWeight: 700, color: "var(--text-1)" }}>NUDT15 + thiopurine</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55 }}>
                Pediatric oncology (B-ALL maintenance) or IBD physicians on azathioprine. Indian carrier rate 18% vs 10% global.
                Sharpest harm story. Recommended.
              </div>
            </label>
            <label style={{
              padding: 16, borderRadius: 10, cursor: "pointer",
              border: `1.5px solid ${cohort === "CYP2C19_clopidogrel" ? "var(--saffron)" : "var(--border)"}`,
              background: cohort === "CYP2C19_clopidogrel" ? "var(--saffron-dim)" : "var(--surface-2)",
            }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                <input type="radio" name="cohort" checked={cohort === "CYP2C19_clopidogrel"} onChange={() => setCohort("CYP2C19_clopidogrel")} />
                <span style={{ fontWeight: 700, color: "var(--text-1)" }}>CYP2C19 + clopidogrel</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55 }}>
                Interventional cardiology · post-PCI cohorts with MACE outcomes. Indian *2 frequency 23% vs 15%.
              </div>
            </label>
          </div>

          <div className="section-label" style={{ marginBottom: 12 }}>2 · Your contact block (printed on the PDF)</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              YOUR NAME
              <input className="input-bio" value={name} onChange={(e) => setName(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              EMAIL
              <input className="input-bio" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              PHONE (optional)
              <input className="input-bio" value={phone} onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 ..." style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} />
            </label>
          </div>

          <button className="btn-primary" onClick={download} style={{ padding: "12px 22px", fontSize: 14 }}>
            ↓ Download PI brief PDF
          </button>
        </div>

        <div className="card" style={{ padding: 18, marginBottom: 22 }}>
          <div className="section-label" style={{ color: "var(--teal)", marginBottom: 8 }}>What the PDF contains</div>
          <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-2)", fontSize: 13, lineHeight: 1.7 }}>
            <li>PetriDish 30-second pitch + trust triad chips (CPIC · IndiGen · audit-logged)</li>
            <li>The India wedge for your chosen cohort (PMID + carrier rate)</li>
            <li>Proposed validation study block — title, question, cohort spec, design, preprint target journal</li>
            <li>Asymmetric collaboration two-column — what PetriDish brings vs what the PI brings</li>
            <li>4-step engagement path · your contact block · trust-documentation URLs in the footer</li>
          </ul>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/for-labs"     style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>/for-labs (Track 1) →</button></Link>
          <Link href="/indopgx"      style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>IndoPGx product page →</button></Link>
          <Link href="/api-reference" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>API reference →</button></Link>
        </div>
      </div>
    </main>
  );
}
