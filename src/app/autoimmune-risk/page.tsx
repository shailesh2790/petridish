"use client";

import Link from "next/link";
import { useState } from "react";
import { exportAutoimmuneRiskPdf, AutoimmuneRiskResponse } from "@/lib/exportAutoimmuneRiskPdf";

// /autoimmune-risk — Clinical Decision Support for Rheumatology.
// Implements HLA Imputation & Autoimmune State methodology Phase 1.

const STATES = [
  "—", "Punjab", "North Indian", "Bengali", "Gujarati", "Marathi",
  "Tamil", "Telugu", "South Indian", "Kashmiri", "Northeast", "Tribal Central",
];

const DISEASES = ["RA", "SLE", "AS", "T1D", "IBD"];

const PRESET_HIGH_RISK_RA = {
  state: "Punjab",
  age: 38,
  sex: "F",
  family_history: true,
  hla: "HLA-DRB1*04:01, HLA-DRB1*04:04",
  genotypes: "rs2476601:heterozygous, rs7574865:heterozygous, rs2240335:homozygous_risk",
  recent_infection: "",
  diseases: ["RA", "SLE", "AS", "T1D", "IBD"],
};

const tierColor = (t: string): string => {
  if (t === "very_high") return "var(--red)";
  if (t === "high") return "var(--saffron)";
  if (t === "moderate") return "var(--amber)";
  if (t === "average") return "var(--teal)";
  return "var(--green)";
};

const tierLabel = (t: string): string => {
  if (t === "very_high") return "VERY HIGH";
  if (t === "high") return "HIGH";
  if (t === "moderate") return "MODERATE";
  if (t === "average") return "AVERAGE";
  return "LOW";
};

export default function AutoimmuneRiskPage() {
  const [state, setState] = useState(PRESET_HIGH_RISK_RA.state);
  const [age, setAge] = useState<number>(PRESET_HIGH_RISK_RA.age);
  const [sex, setSex] = useState(PRESET_HIGH_RISK_RA.sex);
  const [familyHistory, setFamilyHistory] = useState(PRESET_HIGH_RISK_RA.family_history);
  const [hla, setHla] = useState(PRESET_HIGH_RISK_RA.hla);
  const [genotypes, setGenotypes] = useState(PRESET_HIGH_RISK_RA.genotypes);
  const [recentInfection, setRecentInfection] = useState(PRESET_HIGH_RISK_RA.recent_infection);
  const [diseases, setDiseases] = useState<string[]>(PRESET_HIGH_RISK_RA.diseases);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AutoimmuneRiskResponse | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setResult(null);
    try {
      const hlaList = hla.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
      const genoList = genotypes.split(/[,\n]/).map((s) => s.trim()).filter(Boolean).map((g) => {
        const [rsid, st] = g.split(":").map((p) => p.trim());
        return { rsid, carrier_state: st || "unknown" };
      });
      const body = {
        state_or_population: state === "—" ? null : state,
        age, sex,
        family_history_autoimmune: familyHistory,
        hla_alleles: hlaList,
        genotypes: genoList,
        recent_infection: recentInfection || null,
        diseases_of_interest: diseases,
      };
      const r = await fetch("/api/autoimmune_risk/panel", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `Error ${r.status}`);
      setResult(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(false);
    }
  };

  const toggleDisease = (d: string) => {
    setDiseases((prev) => prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]);
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-purple">Clinical Decision Support for Rheumatology</span>
            <span className="badge badge-saffron">HLA Imputation × India-calibrated PRS</span>
            <span className="badge badge-teal">5 diseases · ~4,000 endogamy groups context</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 16 }}>
            <span style={{ color: "var(--text-1)" }}>Compress the </span>
            <span className="gradient-text-india">4-year diagnostic delay</span>
            <span style={{ color: "var(--text-1)" }}> in Indian autoimmune disease.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 880 }}>
            European-trained polygenic risk scores are systematically miscalibrated for Indian patients —
            different LD structure, different HLA haplotypes, different effect sizes. PetriDish&apos;s engine
            applies <strong>top-loci log-OR scoring + HLA atlas + endogamy reference panel selection</strong> for
            the patient&apos;s sub-population. Output: tiered risk per disease, intervention window, mechanism
            citation, rheumatologist-ready next step.
          </p>
          <p style={{ color: "var(--text-3)", fontSize: 13, marginTop: 10, maxWidth: 880, lineHeight: 1.6 }}>
            <strong>Phase 1 today (curated rule engine):</strong> top-loci scoring + HLA contribution + family
            history + endogamy reference. <strong>Phase 2-3 plugging into the same API contract:</strong> live
            SNP2HLA / CookHLA imputation, PRS-CSx multi-ancestry calibration, GNN over imputed HLA + immune
            variants. Validation against UK Biobank South Asian subset at <Link href="/for-labs" style={{ color: "var(--saffron)" }}>/for-labs Track 7</Link>.
          </p>
        </div>

        {/* Patient profile form */}
        <div className="card" style={{ padding: 22, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 12 }}>Patient profile</div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 12, marginBottom: 14 }}>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              STATE / POPULATION
              <select className="input-bio" value={state} onChange={(e) => setState(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontSize: 13 }}>
                {STATES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              AGE
              <input className="input-bio" type="number" value={age} onChange={(e) => setAge(parseInt(e.target.value) || 0)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              SEX
              <select className="input-bio" value={sex} onChange={(e) => setSex(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }}>
                <option value="F">Female</option>
                <option value="M">Male</option>
                <option value="O">Other</option>
              </select>
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              RECENT INFECTION (optional)
              <select className="input-bio" value={recentInfection} onChange={(e) => setRecentInfection(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }}>
                <option value="">—</option>
                <option>Dengue</option><option>Chikungunya</option><option>Streptococcus</option>
                <option>Tuberculosis</option><option>Typhoid</option><option>EBV</option>
              </select>
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              HLA ALLELES (optional, comma-separated)
              <input className="input-bio" value={hla} onChange={(e) => setHla(e.target.value)}
                placeholder="HLA-DRB1*04:01, HLA-B*27:05"
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontFamily: "monospace", fontSize: 12.5 }} />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              GENOTYPES (rsID:state, comma-separated)
              <input className="input-bio" value={genotypes} onChange={(e) => setGenotypes(e.target.value)}
                placeholder="rs2476601:heterozygous, rs7574865:homozygous_risk"
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontFamily: "monospace", fontSize: 12.5 }} />
            </label>
          </div>

          <div style={{ marginBottom: 14 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-1)" }}>
              <input type="checkbox" checked={familyHistory} onChange={(e) => setFamilyHistory(e.target.checked)} />
              First-degree relative with autoimmune disease (~2× lifetime risk modifier)
            </label>
          </div>

          <div style={{ marginBottom: 14 }}>
            <div className="section-label" style={{ marginBottom: 6 }}>DISEASES TO ASSESS</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {DISEASES.map((d) => (
                <button key={d} onClick={() => toggleDisease(d)} style={{
                  padding: "6px 12px", borderRadius: 99, fontSize: 12, fontWeight: 700,
                  border: `1.5px solid ${diseases.includes(d) ? "var(--saffron)" : "var(--border)"}`,
                  background: diseases.includes(d) ? "var(--saffron-dim)" : "var(--surface-2)",
                  color: diseases.includes(d) ? "var(--saffron)" : "var(--text-3)",
                  cursor: "pointer",
                }}>{d}</button>
              ))}
            </div>
          </div>

          <button className="btn-primary" onClick={run} disabled={loading || diseases.length === 0}
            style={{ padding: "10px 22px", fontSize: 14 }}>
            {loading ? "Computing risk panel…" : "Generate risk panel →"}
          </button>
          {error && <div style={{ color: "var(--red)", fontSize: 13, marginTop: 10 }}>{error}</div>}
        </div>

        {result && (
          <>
            {/* Headline */}
            {result.headline && (
              <div className="card" style={{ padding: 18, marginBottom: 18, borderColor: "var(--saffron)", borderWidth: 2 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: "var(--saffron)", letterSpacing: "0.06em", marginBottom: 6 }}>
                  HEADLINE FINDING
                </div>
                <div style={{ fontSize: 16, color: "var(--text-1)", lineHeight: 1.55, fontWeight: 600 }}>
                  {result.headline}
                </div>
              </div>
            )}

            {/* Patient context summary */}
            <div className="card" style={{ padding: 16, marginBottom: 18 }}>
              <div className="section-label" style={{ color: "var(--teal)", marginBottom: 8 }}>Patient context</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, fontSize: 12.5 }}>
                <div>
                  <div style={{ color: "var(--text-3)", fontSize: 11 }}>Sub-population</div>
                  <div style={{ color: "var(--text-1)", fontWeight: 600 }}>
                    {result.patient_context.state_or_population || "All-India"}
                    {result.patient_context.endogamy_family && (
                      <span style={{ fontSize: 11, color: "var(--text-3)", marginLeft: 6 }}>· {result.patient_context.endogamy_family}</span>
                    )}
                  </div>
                </div>
                <div>
                  <div style={{ color: "var(--text-3)", fontSize: 11 }}>Imputation reference panel</div>
                  <div style={{ color: "var(--text-1)", fontFamily: "monospace", fontSize: 11.5 }}>
                    {result.patient_context.imputation_reference_panel}
                  </div>
                </div>
                <div>
                  <div style={{ color: "var(--text-3)", fontSize: 11 }}>HLA Class II imputation accuracy (proxy)</div>
                  <div style={{ color: "var(--text-1)", fontWeight: 700 }}>
                    {result.patient_context.imputation_accuracy_HLA_class_II
                      ? `${(result.patient_context.imputation_accuracy_HLA_class_II * 100).toFixed(0)}%`
                      : "—"}
                  </div>
                </div>
                <div>
                  <div style={{ color: "var(--text-3)", fontSize: 11 }}>Family history</div>
                  <div style={{ color: result.patient_context.family_history ? "var(--saffron)" : "var(--text-2)", fontWeight: 700 }}>
                    {result.patient_context.family_history ? "POSITIVE (×2 modifier)" : "negative"}
                  </div>
                </div>
              </div>
            </div>

            {/* Per-disease cards */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 18 }}>
              {result.diseases.map((d) => (
                <div key={d.disease} className="card" style={{ padding: 18, borderLeft: `4px solid ${tierColor(d.risk_tier)}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap", gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text-1)" }}>{d.disease}</div>
                      <div style={{ fontSize: 11, color: "var(--text-3)" }}>
                        log_OR sum {d.log_or_sum} · approx Indian percentile {d.approx_indian_percentile}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <span style={{
                        padding: "6px 14px", borderRadius: 99, fontSize: 13, fontWeight: 800,
                        color: tierColor(d.risk_tier), border: `1.5px solid ${tierColor(d.risk_tier)}`,
                      }}>
                        {tierLabel(d.risk_tier)}
                      </span>
                    </div>
                  </div>

                  <div style={{ padding: 10, background: "var(--surface-2)", borderRadius: 8, marginBottom: 12, borderLeft: `3px solid ${tierColor(d.risk_tier)}` }}>
                    <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 4 }}>INTERVENTION WINDOW</div>
                    <div style={{ fontSize: 13.5, color: "var(--text-1)" }}>{d.intervention_window}</div>
                  </div>

                  {/* HLA contributions */}
                  {d.hla_contribution.contributions.length > 0 && (
                    <div style={{ marginBottom: 10 }}>
                      <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 6 }}>HLA contribution</div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {d.hla_contribution.contributions.map((c, i) => (
                          <span key={i} style={{
                            padding: "4px 10px", borderRadius: 6, fontSize: 11.5, color: "var(--saffron)",
                            background: "var(--saffron-dim)", border: "1px solid rgba(255,107,53,0.3)", fontWeight: 600,
                          }}>
                            {c.allele} <span style={{ opacity: 0.7 }}>· OR {c.or} · PMID {c.pmid}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Top contributors */}
                  <div style={{ marginBottom: 10 }}>
                    <div className="section-label" style={{ color: "var(--teal)", marginBottom: 6 }}>Top contributing loci</div>
                    <div style={{ display: "grid", gap: 6 }}>
                      {d.contributors.slice(0, 6).map((c, i) => (
                        <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 90px 70px 70px", gap: 10, padding: "6px 10px", background: "var(--surface-2)", borderRadius: 6, alignItems: "center" }}>
                          <div>
                            <div style={{ fontSize: 12, color: "var(--text-1)", fontWeight: 600 }}>{c.locus}</div>
                            <div style={{ fontSize: 10.5, color: "var(--text-3)", fontFamily: "monospace" }}>
                              {c.rsid} · {c.gene} · PMID {c.evidence_pmid}
                            </div>
                          </div>
                          <div style={{ fontSize: 10.5, color: "var(--text-3)", textAlign: "right" }}>
                            {c.carrier_state.replace(/_/g, " ")}
                          </div>
                          <div style={{ fontSize: 11, color: "var(--text-2)", textAlign: "right" }}>
                            log_OR <strong style={{ color: "var(--text-1)" }}>{c.log_or_india}</strong>
                          </div>
                          <div style={{ fontSize: 11, color: "var(--saffron)", textAlign: "right", fontWeight: 700 }}>
                            +{c.contribution_log_or}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Rheumatologist note */}
                  {d.rheumatologist_note && d.rheumatologist_note.biomarkers && (
                    <div style={{ padding: 10, background: "var(--teal-dim)", borderRadius: 8, border: "1px solid rgba(0,191,165,0.25)" }}>
                      <div className="section-label" style={{ color: "var(--teal)", marginBottom: 4 }}>Rheumatologist note</div>
                      <div style={{ fontSize: 12, color: "var(--text-1)", lineHeight: 1.55, marginBottom: 4 }}>
                        <strong>Biomarkers:</strong> {d.rheumatologist_note.biomarkers.join(" · ")}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-1)", lineHeight: 1.55, marginBottom: 4 }}>
                        <strong>First-line:</strong> {d.rheumatologist_note.first_line}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--saffron)", lineHeight: 1.55 }}>
                        <strong>India caveat:</strong> {d.rheumatologist_note.india_caveat}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Export */}
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <div style={{ fontSize: 11, color: "var(--text-3)", maxWidth: 700 }}>
                {result.guardrail.notice}
              </div>
              <button className="btn-primary" onClick={() => exportAutoimmuneRiskPdf(result)} style={{ padding: "8px 16px", fontSize: 13 }}>
                ↓ Download rheumatologist brief (PDF)
              </button>
            </div>
          </>
        )}

        {/* Phase progression panel */}
        <section style={{ marginTop: 30 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>The methodology stack</h2>
          <p style={{ fontSize: 13, color: "var(--text-3)", marginBottom: 18, maxWidth: 820 }}>
            How this engine extends from Phase 1 (curated rule layer) to Phase 3 (GNN). Each phase plugs
            into the same API contract — adopters integrating today won&apos;t need to rewrite to consume
            Phase 2-3 outputs.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
            {[
              { phase: "Phase 1 · live", color: "var(--green)",
                title: "Top-loci log-OR rule engine + HLA atlas",
                desc: "Curated India-relevant risk loci (RA / SLE / AS / T1D / IBD) × HLA atlas contributions × family history × endogamy reference selection. Live in production." },
              { phase: "Phase 2 · ~3-5 weeks", color: "var(--saffron)",
                title: "SNP2HLA / CookHLA + PRS-CSx",
                desc: "Live HLA imputation from microarray SNPs using South Asian reference panel (IndiGen + 1000G SAS + DATRI). PRS-CSx multi-ancestry calibration combining European GWAS power with Indian LD." },
              { phase: "Phase 3 · frontier", color: "var(--purple)",
                title: "GNN over imputed HLA + immune variants",
                desc: "Non-linear gene-network modeling: imputed HLA + non-HLA immune variants (Th17 / IFN / NF-κB / Treg pathways) into a Graph Neural Network. Validated against UK Biobank South Asian subset." },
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
          <Link href="/autoimmune"    style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>IndiaAuto (HLA atlas) →</button></Link>
          <Link href="/protein-atlas" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Protein Atlas →</button></Link>
          <Link href="/trigger-map"   style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Trigger Map (post-infection) →</button></Link>
          <Link href="/tb-differential" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>TB safety gate →</button></Link>
          <Link href="/for-labs"      style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>For Labs · Track 7 →</button></Link>
        </div>

        <div style={{ marginTop: 22, fontSize: 11, color: "var(--text-3)", textAlign: "center" }}>
          Clinical decision support for rheumatology referral. Not a diagnosis. Indian autoimmune diagnostic
          delay averages 4 years — this tool&apos;s role is to compress that.
        </div>
      </div>
    </main>
  );
}
