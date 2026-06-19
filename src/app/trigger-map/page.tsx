"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { exportTriggerMapPdf, TriggerMapResponse, TriggerMapSummary } from "@/lib/exportTriggerMapPdf";

// /trigger-map — India Autoimmune Trigger Map flagship demo.
// Implements autoimmune_proteinprd.md §7 killer interaction.

const HLA_OPTIONS = [
  { id: "HLA-DRB1*04:01", label: "HLA-DRB1*04:01 · North Indian RA risk (shared epitope)" },
  { id: "HLA-DRB1*04:04", label: "HLA-DRB1*04:04 · Pan-Indian RA" },
  { id: "HLA-DRB1*04:05", label: "HLA-DRB1*04:05 · South Indian RA (Western-invisible)" },
  { id: "HLA-DRB1*10:01", label: "HLA-DRB1*10:01 · Pan-Indian/Asian RA" },
  { id: "HLA-DRB1*03:01", label: "HLA-DRB1*03:01 · SLE / T1D / Sjogren's (pleiotropic)" },
  { id: "HLA-DRB1*15:01", label: "HLA-DRB1*15:01 · SLE / MS" },
  { id: "HLA-DRB1*07:01", label: "HLA-DRB1*07:01 · Indian IBD (UC dominance)" },
  { id: "HLA-DRB1*13:01", label: "HLA-DRB1*13:01 · Autoimmune Hepatitis (India high freq)" },
  { id: "HLA-B*27:05",    label: "HLA-B*27:05 · Ankylosing Spondylitis (Class I)" },
  { id: "HLA-B*51",       label: "HLA-B*51 · Behcet's disease (Indian enriched)" },
  { id: "HLA-DQB1*02:01", label: "HLA-DQB1*02:01 · Celiac / T1D" },
];

const STATE_OPTIONS = [
  "—", "Punjab", "North Indian", "South Indian", "Tamil Nadu", "Kerala",
  "Bengal", "Gujarat", "Maharashtra",
];

const INFECTION_OPTIONS = [
  { id: "Dengue", label: "Dengue (NS1 · NS3 · NS5 · Capsid · Envelope)" },
  { id: "Chikungunya", label: "Chikungunya (E1 · E2 · Capsid · nsP3)" },
  { id: "Streptococcus", label: "Streptococcus pyogenes (M-protein → cardiac myosin / basal ganglia)" },
  { id: "Tuberculosis", label: "M. tuberculosis (HSP65 → HSP60 · ESAT-6)" },
  { id: "Typhoid", label: "Salmonella Typhi (FliC → reactive arthritis)" },
  { id: "EBV", label: "Epstein-Barr virus (EBNA-1 → Ro60 / LMP-1 → MBP)" },
];

interface TriggerCandidate {
  pathogen: string; pathogen_protein: string; pathogen_peptide: string; pathogen_peptide_position: string;
  self_protein: string; self_peptide: string; self_peptide_position: string;
  target_tissue: string; candidate_disease: string; hla_class: string;
  preferred_hla_alleles: string[];
  binding_score: number; similarity_score: number; combined_score: number;
  evidence_tier: string; pmid: string; note: string;
}

const tissueColor = (t: string): string => {
  const tl = t.toLowerCase();
  if (tl.includes("joint") || tl.includes("synovi") || tl.includes("cartilage")) return "var(--saffron)";
  if (tl.includes("nuclear") || tl.includes("kidney") || tl.includes("salivary")) return "var(--purple)";
  if (tl.includes("myocard") || tl.includes("cardiac")) return "var(--red)";
  if (tl.includes("cns") || tl.includes("basal") || tl.includes("myelin")) return "var(--cyan)";
  if (tl.includes("platelet")) return "var(--amber)";
  return "var(--teal)";
};

export default function TriggerMapPage() {
  const [hla, setHla] = useState("HLA-DRB1*04:01");
  const [infection, setInfection] = useState("Dengue");
  const [state, setState] = useState("Punjab");
  const [threshold, setThreshold] = useState(0.70);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TriggerMapResponse | null>(null);
  const [atlasSummary, setAtlasSummary] = useState<TriggerMapSummary | null>(null);

  useEffect(() => {
    fetch("/api/protein_atlas/trigger_map_summary")
      .then((r) => r.json()).then(setAtlasSummary).catch(() => {});
  }, []);

  const run = async () => {
    setLoading(true); setError(null); setResult(null);
    try {
      const r = await fetch("/api/protein_atlas/trigger_map", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hla_allele: hla, infection,
          state_or_population: state === "—" ? null : state,
          min_combined_score: threshold,
        }),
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

  // Auto-run on mount with the killer-demo defaults
  useEffect(() => { run(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-purple">India Autoimmune Trigger Map</span>
            <span className="badge badge-saffron">In-silico flagship · zero clinical access required</span>
            <span className="badge badge-teal">PRD v1.0 · hypothesis-grade</span>
          </div>
          <h1 style={{ fontSize: 42, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.05, marginBottom: 16 }}>
            <span style={{ color: "var(--text-1)" }}>Which infections trigger </span>
            <span className="gradient-text-india">Indian</span>
            <span style={{ color: "var(--text-1)" }}> autoimmune disease — and in whom?</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 16, lineHeight: 1.65, maxWidth: 880 }}>
            India sees 100M+ dengue exposures per year, plus chikungunya, typhoid, streptococcus,
            tuberculosis. The post-infection autoimmunity link is documented clinically but has
            <strong> never been mapped computationally at population scale with Indian HLA</strong>. Until now.
            Pick an Indian HLA allele and an infection. See ranked pathogen peptides that mimic self-proteins
            AND are presented by your patient&apos;s HLA.
          </p>
          <p style={{ color: "var(--text-3)", fontSize: 13, marginTop: 10, maxWidth: 880, lineHeight: 1.6 }}>
            Computational hypotheses requiring validation. Built from open data + frozen models, zero training,
            zero clinical access. The artifact that builds the network — collaborators with patient sera invited
            via <Link href="/for-labs" style={{ color: "var(--saffron)" }}>/for-labs Track 6</Link>.
          </p>
        </div>

        {/* Atlas summary metrics */}
        {atlasSummary && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 22 }}>
            <div className="metric-card">
              <div style={{ fontSize: 26, fontWeight: 900, color: "var(--purple)" }}>{atlasSummary.summary.peptide_pair_count}</div>
              <div className="section-label" style={{ marginTop: 4 }}>Peptide pairs</div>
            </div>
            <div className="metric-card">
              <div style={{ fontSize: 26, fontWeight: 900, color: "var(--saffron)" }}>{atlasSummary.summary.pathogen_count}</div>
              <div className="section-label" style={{ marginTop: 4 }}>Pathogens</div>
            </div>
            <div className="metric-card">
              <div style={{ fontSize: 26, fontWeight: 900, color: "var(--teal)" }}>{atlasSummary.summary.disease_count}</div>
              <div className="section-label" style={{ marginTop: 4 }}>Candidate diseases</div>
            </div>
            <div className="metric-card">
              <div style={{ fontSize: 26, fontWeight: 900, color: "var(--teal)" }}>{atlasSummary.summary.hla_allele_count}</div>
              <div className="section-label" style={{ marginTop: 4 }}>HLA alleles</div>
            </div>
            <div className="metric-card">
              <div style={{ fontSize: 26, fontWeight: 900, color: "var(--green)" }}>{atlasSummary.summary.tissue_count}</div>
              <div className="section-label" style={{ marginTop: 4 }}>Target tissues</div>
            </div>
          </div>
        )}

        {/* The picker */}
        <div className="card" style={{ padding: 22, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 12 }}>The killer interaction</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 110px auto", gap: 12, alignItems: "end" }}>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              HLA ALLELE
              <select className="input-bio" value={hla} onChange={(e) => setHla(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontSize: 12.5 }}>
                {HLA_OPTIONS.map((h) => <option key={h.id} value={h.id}>{h.label}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              INFECTION
              <select className="input-bio" value={infection} onChange={(e) => setInfection(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontSize: 12.5 }}>
                {INFECTION_OPTIONS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              STATE / POPULATION (optional)
              <select className="input-bio" value={state} onChange={(e) => setState(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontSize: 12.5 }}>
                {STATE_OPTIONS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", fontWeight: 700 }}>
              MIN SCORE
              <input className="input-bio" type="number" step="0.05" min={0.5} max={1} value={threshold}
                onChange={(e) => setThreshold(parseFloat(e.target.value) || 0.7)}
                style={{ width: "100%", padding: "10px 12px", marginTop: 4, fontSize: 12.5 }} />
            </label>
            <button className="btn-primary" onClick={run} disabled={loading}
              style={{ padding: "10px 18px", fontSize: 13, height: 40 }}>
              {loading ? "Mapping…" : "Map →"}
            </button>
          </div>
          {error && <div style={{ color: "var(--red)", fontSize: 13, marginTop: 10 }}>{error}</div>}
        </div>

        {result && (
          <>
            {/* Killer line — the §7 line that sells it */}
            {result.killer_line && (
              <div className="card" style={{ padding: 22, marginBottom: 18, borderColor: "var(--saffron)", borderWidth: 2 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: "var(--saffron)", letterSpacing: "0.06em", marginBottom: 8 }}>
                  THE LINE THAT SELLS THE PLATFORM
                </div>
                <div style={{ fontSize: 19, color: "var(--text-1)", lineHeight: 1.45, fontWeight: 600 }}>
                  {result.killer_line}
                </div>
                {result.summary.hla_freq_in_state && (
                  <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 10 }}>
                    HLA frequency in <strong>{result.query.state_or_population}</strong>:{" "}
                    <strong style={{ color: "var(--saffron)" }}>{(result.summary.hla_freq_in_state * 100).toFixed(1)}%</strong>
                  </div>
                )}
              </div>
            )}

            {/* Tissue × disease summary */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 18 }}>
              <div className="card" style={{ padding: 16 }}>
                <div className="section-label" style={{ color: "var(--teal)", marginBottom: 8 }}>Target tissues</div>
                {Object.entries(result.summary.tissue_groups).length === 0 ? (
                  <div style={{ fontSize: 12, color: "var(--text-3)", fontStyle: "italic" }}>None match</div>
                ) : (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {Object.entries(result.summary.tissue_groups).map(([t, n]) => (
                      <span key={t} style={{
                        padding: "5px 11px", borderRadius: 99, fontSize: 12, fontWeight: 600,
                        color: tissueColor(t), border: `1px solid ${tissueColor(t)}`,
                      }}>
                        {t} <span style={{ opacity: 0.7 }}>· {n}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="card" style={{ padding: 16 }}>
                <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 8 }}>Candidate diseases (ranked by hit count)</div>
                {Object.entries(result.summary.disease_distribution).length === 0 ? (
                  <div style={{ fontSize: 12, color: "var(--text-3)", fontStyle: "italic" }}>None match</div>
                ) : (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {Object.entries(result.summary.disease_distribution).sort(([, a], [, b]) => b - a).map(([d, n]) => (
                      <span key={d} style={{
                        padding: "5px 11px", borderRadius: 99, fontSize: 12, fontWeight: 600,
                        background: "var(--saffron-dim)", color: "var(--saffron)",
                        border: "1px solid rgba(255,107,53,0.3)",
                      }}>
                        {d.replace(/_/g, " ")} <span style={{ opacity: 0.7 }}>· {n}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Ranked candidates */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 18 }}>
              {result.candidates.length === 0 ? (
                <div className="card" style={{ padding: 18, textAlign: "center" }}>
                  <div style={{ fontSize: 14, color: "var(--text-2)" }}>
                    No mimicry candidates for {result.query.hla_allele} × {result.query.pathogen_canonical}{" "}
                    above score {result.query.min_combined_score}.
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>
                    Try another HLA / infection combination, or lower the threshold.
                  </div>
                </div>
              ) : (
                (result.candidates as TriggerCandidate[]).map((c, i) => (
                  <div key={i} className="card" style={{ padding: 18, borderLeft: `4px solid ${tissueColor(c.target_tissue)}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, flexWrap: "wrap", gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-1)" }}>
                          {c.pathogen} <span style={{ fontSize: 12, color: "var(--text-3)" }}>· {c.pathogen_protein}</span>
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "monospace", marginTop: 2 }}>
                          {c.pathogen_peptide_position}: <span style={{ color: "var(--saffron)" }}>{c.pathogen_peptide}</span>
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: 22, fontWeight: 900, color: tissueColor(c.target_tissue) }}>
                          {c.combined_score.toFixed(2)}
                        </div>
                        <div style={{ fontSize: 10, color: "var(--text-3)", letterSpacing: "0.04em" }}>COMBINED</div>
                      </div>
                    </div>

                    {/* Cross-reactive self peptide */}
                    <div style={{ padding: 10, background: "var(--surface-2)", borderRadius: 8, marginBottom: 10 }}>
                      <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 4 }}>CROSS-REACTIVE SELF PEPTIDE</div>
                      <div style={{ fontSize: 13, color: "var(--text-1)" }}>
                        <strong>{c.self_protein}</strong>
                        <span style={{ color: "var(--text-3)", fontSize: 11, marginLeft: 6, fontFamily: "monospace" }}>
                          {c.self_peptide_position}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, fontFamily: "monospace", color: "var(--teal)", marginTop: 2 }}>
                        {c.self_peptide}
                      </div>
                    </div>

                    {/* Score bars */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 8 }}>
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-3)", marginBottom: 3 }}>
                          <span>HLA binding</span><span style={{ color: "var(--text-1)", fontWeight: 700 }}>{c.binding_score.toFixed(2)}</span>
                        </div>
                        <div style={{ height: 6, background: "var(--surface-2)", borderRadius: 3, overflow: "hidden" }}>
                          <div style={{ width: `${c.binding_score * 100}%`, height: "100%", background: "var(--teal)" }} />
                        </div>
                      </div>
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-3)", marginBottom: 3 }}>
                          <span>Sequence similarity</span><span style={{ color: "var(--text-1)", fontWeight: 700 }}>{c.similarity_score.toFixed(2)}</span>
                        </div>
                        <div style={{ height: 6, background: "var(--surface-2)", borderRadius: 3, overflow: "hidden" }}>
                          <div style={{ width: `${c.similarity_score * 100}%`, height: "100%", background: "var(--saffron)" }} />
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, fontSize: 11.5, color: "var(--text-2)", marginBottom: 4 }}>
                      <div>
                        Target: <strong style={{ color: tissueColor(c.target_tissue) }}>{c.target_tissue}</strong>
                      </div>
                      <div>
                        Disease: <strong style={{ color: "var(--saffron)" }}>{c.candidate_disease.replace(/_/g, " ")}</strong>
                      </div>
                      <div style={{ color: "var(--text-3)" }}>
                        Class {c.hla_class} · PMID <span style={{ fontFamily: "monospace", color: "var(--teal)" }}>{c.pmid}</span>
                      </div>
                    </div>

                    <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55, marginTop: 4 }}>
                      {c.note}
                    </div>
                    <div style={{ fontSize: 10.5, color: "var(--text-3)", marginTop: 4, letterSpacing: "0.04em" }}>
                      EVIDENCE · {c.evidence_tier.toUpperCase()}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Export + footer */}
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
              <div style={{ fontSize: 11, color: "var(--text-3)", maxWidth: 700 }}>
                {result.guardrail.notice}
              </div>
              {result.candidates.length > 0 && (
                <button className="btn-primary" onClick={() => exportTriggerMapPdf(result, atlasSummary)} style={{ padding: "8px 16px", fontSize: 13 }}>
                  ↓ Download preprint-grade brief (PDF)
                </button>
              )}
            </div>
          </>
        )}

        {/* Why this matters / strategic logic per PRD §1 + §10 */}
        <section style={{ marginTop: 30 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Why this is the right flagship</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
            {[
              { t: "Zero clinical access required", b: "Built entirely from open data (UniProt, IndiGen, IMGT/HLA) and frozen foundation models (MHCflurry, ESM-2, Evo 2 — all commercial-clean)." },
              { t: "Genuinely novel for India",     b: "The post-infection autoimmunity link is documented clinically but has never been mapped computationally at population scale with Indian HLA." },
              { t: "Demos spectacularly",           b: "'Pick HLA + infection → see self-peptides at risk.' Single interaction; investor-grade discovery surface." },
              { t: "Produces validatable hypotheses", b: "Every mimicry hit is a ranked, testable prediction — precisely what a wet-lab collaborator wants to receive." },
              { t: "Dual artifact",                  b: "bioRxiv preprint → collaborator magnet (validation cohorts). Interactive atlas → investor magnet." },
              { t: "Honest framing",                 b: "These are computational hypotheses, not validated findings. Disclosure is the collaborator ask, not a weakness." },
            ].map((c) => (
              <div key={c.t} className="card" style={{ padding: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--teal)", marginBottom: 4 }}>{c.t}</div>
                <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55 }}>{c.b}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Sister CTAs */}
        <div style={{ marginTop: 30, display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/protein-atlas" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Protein Atlas (disease-level) →</button></Link>
          <Link href="/autoimmune"    style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>IndiaAuto (HLA atlas) →</button></Link>
          <Link href="/for-labs"      style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>For Labs · Track 6 →</button></Link>
          <Link href="/licensing"     style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Model licensing →</button></Link>
        </div>

        <div style={{ marginTop: 22, fontSize: 11, color: "var(--text-3)", textAlign: "center" }}>
          Computational hypotheses requiring validation. Open data + frozen models, zero training, zero clinical access.
          The artifact that builds the network. PRD v1.0.
        </div>
      </div>
    </main>
  );
}
