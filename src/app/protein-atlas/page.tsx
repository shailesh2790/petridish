"use client";

import Link from "next/link";
import { useState } from "react";
import { exportProteinAtlasPdf, ProteinProfileResponse } from "@/lib/exportProteinAtlasPdf";

const DISEASES = [
  { id: "RA",        label: "Rheumatoid Arthritis" },
  { id: "SLE",       label: "SLE (Lupus)" },
  { id: "AS",        label: "Ankylosing Spondylitis" },
  { id: "T1D",       label: "Type 1 Diabetes" },
  { id: "PSORIASIS", label: "Psoriasis" },
  { id: "SJOGREN",   label: "Sjögren's syndrome" },
];

const INFECTIONS = ["", "Dengue", "Chikungunya", "Streptococcus", "Tuberculosis", "EBV"];

export default function ProteinAtlasPage() {
  const [disease, setDisease] = useState("RA");
  const [hla, setHla] = useState("HLA-DRB1*04:01, HLA-DRB1*04:05");
  const [infection, setInfection] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProteinProfileResponse | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setProfile(null);
    try {
      const body = {
        disease,
        hla_alleles: hla.split(/[,;]/).map((s) => s.trim()).filter(Boolean),
        recent_infection: infection || null,
        population_context: "Indian",
      };
      const r = await fetch("/api/protein_atlas/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `Error ${r.status}`);
      setProfile(d);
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
            <span className="badge badge-purple">Protein Atlas · Discovery Engine</span>
            <span className="badge badge-saffron">India HLA × autoantigen × mimicry</span>
            <span className="badge badge-teal">Research-grade hypothesis surface</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 14 }}>
            <span style={{ color: "var(--text-1)" }}>Autoimmunity as a </span>
            <span className="gradient-text-india">protein-recognition</span>
            <span style={{ color: "var(--text-1)" }}> problem.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.7, maxWidth: 880 }}>
            Every step of autoimmune disease is one protein recognising another. An HLA protein presents a
            self-peptide. A T-cell receptor reads it. An autoantibody attacks. The frontier of open
            protein models (ESM-2 · MHCflurry · Evo 2) is pointed at the disease mechanism, not a proxy.
            For Indians the HLA proteins <strong>differ</strong>, so the presented self-peptidome differs, so
            the autoantigen repertoire differs — and almost no one has computed this.
          </p>
          <p style={{ color: "var(--text-3)", fontSize: 13, lineHeight: 1.65, marginTop: 12, maxWidth: 880 }}>
            What this engine returns: ranked autoantigen candidates (with PTM annotations), India-pathogen
            molecular mimicry hypotheses, and the open research wedges your patient phenotype maps to.
            Computation collapses discovery from years to weeks; <strong>it does not replace validation</strong>.
            Every output is a hypothesis requiring wet-lab confirmation.
          </p>
        </div>

        {/* Honesty banner */}
        <div className="card" style={{ padding: 14, marginBottom: 22, borderColor: "var(--purple)", borderWidth: 1.5 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "var(--purple)", letterSpacing: "0.06em", marginBottom: 4 }}>
            HYPOTHESIS-ONLY · NOT A CLINICAL DIAGNOSTIC
          </div>
          <div style={{ fontSize: 13, color: "var(--text-1)", lineHeight: 1.6 }}>
            Real-time peptide-MHC scoring (MHCflurry / NetMHCpan / ESMCBA) is a Phase 1 build per
            autoimmune_protein_deep_research.md §10. Today this endpoint surfaces the <strong>curated knowledge
            layer</strong> + the <strong>open research wedges</strong>. AlphaFold3 is firewalled to the research lane
            per §9 license discipline. The shipped product is commercial-clean.
          </div>
        </div>

        {/* Query form */}
        <div className="card" style={{ padding: 22, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 12 }}>Query</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 14 }}>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>DISEASE
              <select className="input-bio" value={disease} onChange={(e) => setDisease(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }}>
                {DISEASES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>HLA ALLELES
              <input className="input-bio" value={hla} onChange={(e) => setHla(e.target.value)}
                placeholder="HLA-DRB1*04:01, HLA-DRB1*04:05"
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontFamily: "monospace", fontSize: 12 }} />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>RECENT INFECTION (optional)
              <select className="input-bio" value={infection} onChange={(e) => setInfection(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }}>
                {INFECTIONS.map((i) => <option key={i} value={i}>{i || "—"}</option>)}
              </select>
            </label>
          </div>
          <button className="btn-primary" onClick={run} disabled={loading}
            style={{ padding: "10px 22px", fontSize: 14 }}>
            {loading ? "Building profile…" : "Generate protein profile →"}
          </button>
          {error && <div style={{ color: "var(--red)", fontSize: 13, marginTop: 10 }}>{error}</div>}
        </div>

        {/* Result */}
        {profile && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 22 }}>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--teal)" }}>{profile.summary.autoantigen_count}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Autoantigens</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--saffron)" }}>{profile.summary.citrullinated_targets}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Citrullinated (PTM)</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--purple)" }}>{profile.summary.mimicry_pathogens}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Mimicry pathogens</div>
              </div>
              <div className="metric-card">
                <div style={{ fontSize: 28, fontWeight: 900, color: "var(--green)" }}>{profile.summary.open_questions}</div>
                <div className="section-label" style={{ marginTop: 4 }}>Open wedges matched</div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
              <div style={{ fontSize: 12, color: "var(--text-3)" }}>
                Generated {profile.timestamp.slice(0, 19).replace("T", " ")} UTC · {profile.population} population frame
              </div>
              <button className="btn-primary" onClick={() => exportProteinAtlasPdf(profile)} style={{ padding: "7px 14px", fontSize: 12 }}>
                ↓ Download research-grade brief (PDF)
              </button>
            </div>

            {/* Shared-epitope hypothesis */}
            <div className="card" style={{ padding: 18, marginBottom: 18, borderColor: "var(--saffron)" }}>
              <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 10 }}>
                Shared-epitope hypothesis · Indian HLA status
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                <div style={{ padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                  <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 4 }}>CLASSICAL MODEL</div>
                  <div style={{ fontSize: 13, color: "var(--text-1)", lineHeight: 1.55 }}>{profile.shared_epitope_hypothesis.classical_model}</div>
                </div>
                <div style={{ padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                  <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 4 }}>ROUDIER MODEL</div>
                  <div style={{ fontSize: 13, color: "var(--text-1)", lineHeight: 1.55 }}>{profile.shared_epitope_hypothesis.roudier_model}</div>
                </div>
              </div>
              <div style={{ marginTop: 12, padding: 12, background: "var(--saffron-dim)", borderLeft: "3px solid var(--saffron)", borderRadius: 6 }}>
                <div style={{ fontSize: 12, color: "var(--saffron)", fontWeight: 700, letterSpacing: "0.04em", marginBottom: 4 }}>STATUS FOR INDIA</div>
                <div style={{ fontSize: 13, color: "var(--text-1)" }}>{profile.shared_epitope_hypothesis.status_for_india}</div>
              </div>
            </div>

            {/* Autoantigens */}
            <div className="card" style={{ padding: 22, marginBottom: 18 }}>
              <div className="section-label" style={{ color: "var(--teal)", marginBottom: 12 }}>
                Candidate autoantigens ({profile.autoantigens.length})
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {profile.autoantigens.map((a) => (
                  <div key={a.id} style={{ background: "var(--surface-2)", padding: 14, borderRadius: 10, borderLeft: `3px solid ${a.modification.includes("Citrullination") ? "var(--saffron)" : "var(--teal)"}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 4 }}>
                      <div style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 14 }}>
                        {a.self_protein}
                        {a.modification !== "n/a" && a.modification !== "Cross-reactive" && (
                          <span style={{ fontSize: 11, fontWeight: 600, color: "var(--saffron)", marginLeft: 8 }}>
                            · {a.modification}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "monospace" }}>PMID {a.pmid}</div>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-2)", marginBottom: 4 }}>
                      Antibody: <span style={{ color: "var(--text-1)" }}>{a.antibody}</span> · SE binding: {a.shared_epitope_binding}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--saffron)", lineHeight: 1.5 }}>
                      <strong>India status:</strong> {a.india_status}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Mimicry candidates */}
            <div className="card" style={{ padding: 22, marginBottom: 18 }}>
              <div className="section-label" style={{ color: "var(--purple)", marginBottom: 12 }}>
                Molecular mimicry candidates · India pathogen burden ({profile.mimicry_candidates.length})
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 12 }}>
                {profile.mimicry_candidates.map((m) => (
                  <div key={m.pathogen} style={{ padding: 14, background: "var(--surface-2)", borderRadius: 10, border: "1px solid var(--border)" }}>
                    <div style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 14, marginBottom: 4 }}>{m.pathogen}</div>
                    <div style={{ fontSize: 11, color: "var(--saffron)", marginBottom: 8 }}>{m.india_burden}</div>
                    <div style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, letterSpacing: "0.04em", marginBottom: 4 }}>
                      SELF-PROTEIN CANDIDATES
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: "var(--text-2)", lineHeight: 1.6 }}>
                      {m.self_protein_candidates.slice(0, 3).map((s, i) => (
                        <li key={i}><strong style={{ color: "var(--text-1)" }}>{s.self}</strong> — {s.rationale}</li>
                      ))}
                    </ul>
                    <div style={{ fontSize: 11, color: "var(--purple)", marginTop: 8, lineHeight: 1.5 }}>
                      <strong>India HLA status:</strong> {m.hla_restricted_in_india}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Open research questions */}
            <div className="card" style={{ padding: 22, marginBottom: 18, borderColor: "var(--purple)" }}>
              <div className="section-label" style={{ color: "var(--purple)", marginBottom: 12 }}>
                Open research wedges this phenotype maps to ({profile.matched_open_questions.length})
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))", gap: 12 }}>
                {profile.matched_open_questions.map((q) => (
                  <div key={q.id} style={{ padding: 14, background: "var(--surface-2)", borderRadius: 10, border: "1px solid var(--border)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <div style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 13 }}>{q.title}</div>
                      <div style={{ fontSize: 10, color: "var(--text-3)" }}>{q.spec_section}</div>
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 6 }}>
                      {q.background}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--teal)", marginBottom: 4 }}>
                      <strong>Approach:</strong> {q.approach}
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                      <span className="badge badge-teal" style={{ fontSize: 10, padding: "2px 8px" }}>
                        {q.publication_target}
                      </span>
                      <span className="badge badge-saffron" style={{ fontSize: 10, padding: "2px 8px" }}>
                        {q.grant_fit}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 14, fontSize: 13, color: "var(--text-2)" }}>
                Validation cohort + immunopeptidomics recruitment open at{" "}
                <Link href="/for-labs" style={{ color: "var(--saffron)", fontWeight: 700 }}>/for-labs</Link>.
              </div>
            </div>
          </>
        )}

        {/* 5-layer stack reference */}
        <section style={{ marginTop: 30 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>The 5-layer protein-recognition stack</h2>
          <p style={{ fontSize: 13, color: "var(--text-3)", marginBottom: 18, maxWidth: 820 }}>
            How the engine is architected. Commercial-clean models in the shipped product (ESM-2 MIT,
            MHCflurry open, Evo 2 open); AlphaFold3 firewalled to the research lane for paper-grade
            structural confirmation per §9 license discipline.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(330px, 1fr))", gap: 12 }}>
            {[
              { n: 1, name: "HLA & protein structure", note: "Indian HLA proteins differ at MHC pockets — anchor preferences differ.", models: "ESM-2 (MIT) · Evo 2 (open) · AlphaFold3 (research lane)" },
              { n: 2, name: "Peptide-MHC presentation", note: "Workhorse layer. Pan-allele models work on Indian HLA without Indian-specific training data.", models: "MHCflurry 2.0 (open) · NetMHCpan (verify) · ESMCBA (2025)" },
              { n: 3, name: "Autoantigens & PTM", note: "Citrullination changes binding. PetriDish models the MODIFIED peptide, not just the genome.", models: "BepiPred / DiscoTope (open) · Custom PTM layer (proprietary)" },
              { n: 4, name: "TCR recognition", note: "Frontier. Honest hard limit. Hypothesis generation only — no clinical claim.", models: "NetTCR / pMTnet / EPIC-TRACE (verify) · AF3 structural (research lane)" },
              { n: 5, name: "Molecular mimicry", note: "India angle. Dengue · CHIKV · Strep · TB peptides cross-reactive with Indian HLA-restricted self.", models: "IEDB + NetMHC pipeline · AF3 docking (research lane)" },
            ].map((l) => (
              <div key={l.n} className="card" style={{ padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <div style={{
                    width: 26, height: 26, borderRadius: 13, background: "var(--purple)",
                    color: "#FFF", display: "flex", alignItems: "center", justifyContent: "center",
                    fontWeight: 800, fontSize: 12,
                  }}>{l.n}</div>
                  <div style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 14 }}>{l.name}</div>
                </div>
                <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 8 }}>{l.note}</div>
                <div style={{ fontSize: 10.5, color: "var(--text-3)", fontFamily: "monospace", lineHeight: 1.55 }}>{l.models}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Sister CTAs */}
        <div style={{ marginTop: 26, display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/trigger-map"   style={{ textDecoration: "none" }}><button className="btn-primary" style={{ padding: "9px 16px", fontSize: 13 }}>India Trigger Map (peptide picker) →</button></Link>
          <Link href="/autoimmune"    style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>IndiaAuto (HLA atlas) →</button></Link>
          <Link href="/autocure"      style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>AutoCure (therapeutic) →</button></Link>
          <Link href="/for-labs"      style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>For Labs · Track 6 →</button></Link>
          <Link href="/licensing"     style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Model licensing →</button></Link>
          <Link href="/api-reference" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>API reference →</button></Link>
        </div>

        <div style={{ marginTop: 22, fontSize: 11, color: "var(--text-3)", textAlign: "center" }}>
          Research-grade hypothesis surface. Computation collapses discovery; it does not replace validation.
          Decision support positioning, not a medical device.
        </div>
      </div>
    </main>
  );
}
