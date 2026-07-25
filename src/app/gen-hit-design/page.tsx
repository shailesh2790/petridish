"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

// /gen-hit-design — Generative Hit-Design Module.
// Extends IndoAutoImmune 2.0 with target discovery + dual-track (small-mol
// DrugDiff + protein binder RFdiffusion3) candidate generation.
// Non-negotiable framing per PRD §1 + §9: output is a CRO handoff package,
// NEVER "we designed a drug."

type IndiaSignal = {
  variant: string;
  af_india_approx: number;
  af_global: number;
  signal_direction: string;
  verification_required?: boolean;
};

type Target = {
  target_symbol: string;
  target_full_name: string;
  target_class: string;
  structure_source: string;
  structure_source_notes: string;
  pathway_class: string;
  diseases: string[];
  india_frequency_signal: IndiaSignal;
  existing_approved_drug: string | null;
  white_space_note: string;
  graph_evidence_strength: string;
  druggability_score: number;
};

type Gate = {
  gate: string;
  threshold: unknown;
  observed: unknown;
  passed: boolean;
  note: string;
};

type GoNoGo = {
  gate_1_structural_confidence: Gate;
  gate_2_novelty_check: Gate;
  gate_3_synthesizability: Gate;
  gate_4_target_validation_strength: Gate;
  gate_5_india_specific_rationale: Gate;
  all_gates_pass: boolean;
  gates_passing: number;
  gates_total: number;
  cro_handoff_eligible: boolean;
};

type Candidate = {
  candidate_id: string;
  candidate_type: string;
  smiles_seed?: string;
  designed_sequence?: string;
  molecular_weight?: number;
  logp_approx?: number;
  sa_score_ertl?: number;
  proteinmpnn_confidence?: number;
  residue_count?: number;
  boltz2_binding_confidence_placeholder: number;
  boltz2_binding_pIC50_placeholder?: number;
  boltz2_binding_pKd_placeholder?: number;
  structure_source: string;
  novelty_check_status: string;
  mechanism_note?: string;
  go_no_go_gates: GoNoGo;
};

type Tab = "targets" | "small_mol" | "binder" | "full" | "chem";

type FeatureMatrix = Record<string, {
  status: string;
  backend: string;
  computes_real?: string[];
  references?: string[];
  reference_set?: string;
  fto_cutoff?: number;
  blocker?: string;
  swap_target?: string;
  note?: string;
  reference?: string;
}>;

type RealChemInfo = {
  real_chemistry_available: boolean;
  backend?: string;
  approved_drug_reference_set_size?: number;
  approved_drug_reference_names?: string[];
  smoke_test_tofacitinib?: {
    smiles: string;
    canonical_smiles: string;
    mw: number;
    logp_crippen: number;
    qed: number;
    lipinski_pass: boolean;
    veber_pass: boolean;
    sa_score: number;
    note: string;
  };
  backend_feature_matrix?: FeatureMatrix;
};

const TRACK_COLORS = {
  small_molecule: "var(--purple, #7c3aed)",
  binder: "var(--red)",
  target: "var(--saffron)",
};

export default function GenHitDesignPage() {
  const [tab, setTab] = useState<Tab>("targets");
  const [chemInfo, setChemInfo] = useState<RealChemInfo | null>(null);

  useEffect(() => {
    fetch("/api/gen_hit/real_chemistry_info")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d && setChemInfo(d))
      .catch(() => setChemInfo(null));
  }, []);

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 22 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-purple">Generative Hit-Design</span>
            <span className="badge badge-saffron">IndoAutoImmune 2.0 extension</span>
            <span className="badge badge-teal">Two tracks · Five gates · One CRO handoff package</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 14 }}>
            The target space{" "}
            <span className="gradient-text-india">competitors aren&apos;t looking in.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 900 }}>
            Autoimmune targets with a distinct India-specific genetic signal that also lack an approved drug —
            surfaced from the same graph that powers the rest of PetriDish, then handed to a dual-track
            generative pipeline. Small-molecule track (DrugDiff-class) for TYK2-family enzymes; binder track
            (RFdiffusion3 + ProteinMPNN) for HLA-peptide grooves. Every candidate passes five hard go/no-go
            gates before it enters the CRO handoff package.
          </p>
        </div>

        {/* Non-negotiable framing banner */}
        <div style={{
          padding: 20, marginBottom: 22, borderRadius: 10,
          background: "rgba(124, 58, 237, 0.06)",
          border: "2px solid var(--purple, #7c3aed)",
        }}>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <div style={{ fontSize: 26 }}>📦</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 900, color: "var(--purple, #7c3aed)", letterSpacing: "0.05em", marginBottom: 8 }}>
                CANDIDATE PACKAGE FOR CRO / PHARMA R&D PARTNER · NOT A DRUG
              </div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>
                Per PRD §1 + §9: this module explicitly stops at &quot;ranked shortlist a partner finds
                credible enough to fund.&quot; It does <strong>not</strong> replace, deliver, or predict
                wet-lab validation, preclinical toxicology, IND-enabling studies, or clinical trials.
                <strong> Field-wide base rate: ~90% of drug candidates that reach human trials still fail,
                AI-designed or not (PRD §8).</strong> Overclaiming here damages credibility with exactly
                the pharma partners you need.
              </div>
            </div>
          </div>
        </div>

        {/* Backend truth-in-labeling — REAL vs PLACEHOLDER */}
        {chemInfo?.backend_feature_matrix && (
          <div className="card" style={{ padding: 22, marginBottom: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
              <div className="section-label">Backend truth-in-labeling · what is real, what is placeholder</div>
              <Link href="/api/gen_hit/real_chemistry_info" style={{ fontSize: 11, color: "var(--saffron)" }}>Raw JSON →</Link>
            </div>
            <p style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 12, lineHeight: 1.55 }}>
              Each component below is labeled with its actual backend. Real components use published methods on
              CPU (RDKit); placeholder components genuinely need GPU + model weights per PRD §4 and are named openly.
            </p>
            <div style={{ display: "grid", gap: 6 }}>
              {Object.entries(chemInfo.backend_feature_matrix).map(([k, v]) => {
                const isReal = v.status === "REAL";
                return (
                  <div key={k} style={{
                    padding: 12, background: "var(--surface-2)", borderRadius: 6,
                    borderLeft: `3px solid ${isReal ? "var(--green, #10b981)" : "var(--saffron)"}`,
                  }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6, marginBottom: 4 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-1)" }}>{k.replace(/_/g, " ")}</div>
                      <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 3, background: isReal ? "var(--green, #10b981)" : "var(--saffron)", color: "#fff", fontWeight: 800, letterSpacing: "0.06em" }}>
                        {v.status}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55, fontFamily: "monospace" }}>{v.backend}</div>
                    {v.blocker && (
                      <div style={{ fontSize: 10.5, color: "var(--saffron)", marginTop: 3, fontStyle: "italic" }}>
                        Blocker: {v.blocker}
                      </div>
                    )}
                    {v.reference_set && (
                      <div style={{ fontSize: 10.5, color: "var(--text-3)", marginTop: 3 }}>
                        Reference set: {v.reference_set}{v.fto_cutoff !== undefined && ` · FTO cutoff ${v.fto_cutoff}`}
                      </div>
                    )}
                    {v.references && v.references.length > 0 && (
                      <div style={{ fontSize: 10.5, color: "var(--text-3)", marginTop: 3 }}>
                        Refs: {v.references.join(" · ")}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {chemInfo.smoke_test_tofacitinib && (
              <div style={{ marginTop: 12, padding: 12, background: "var(--bg)", borderRadius: 6 }}>
                <div style={{ fontSize: 10, color: "var(--text-3)", letterSpacing: "0.08em", marginBottom: 6 }}>SMOKE TEST · TOFACITINIB (real RDKit compute on Railway CPU)</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 6, fontSize: 11, fontFamily: "monospace", marginBottom: 6 }}>
                  <div><span style={{ color: "var(--text-3)" }}>MW:</span> <strong style={{ color: "var(--green, #10b981)" }}>{chemInfo.smoke_test_tofacitinib.mw}</strong></div>
                  <div><span style={{ color: "var(--text-3)" }}>LogP:</span> <strong style={{ color: "var(--green, #10b981)" }}>{chemInfo.smoke_test_tofacitinib.logp_crippen}</strong></div>
                  <div><span style={{ color: "var(--text-3)" }}>QED:</span> <strong style={{ color: "var(--green, #10b981)" }}>{chemInfo.smoke_test_tofacitinib.qed}</strong></div>
                  <div><span style={{ color: "var(--text-3)" }}>SA:</span> <strong style={{ color: "var(--text-1)" }}>{chemInfo.smoke_test_tofacitinib.sa_score}</strong></div>
                  <div><span style={{ color: "var(--text-3)" }}>Lipinski:</span> <strong style={{ color: chemInfo.smoke_test_tofacitinib.lipinski_pass ? "var(--green, #10b981)" : "var(--red)" }}>{chemInfo.smoke_test_tofacitinib.lipinski_pass ? "PASS" : "FAIL"}</strong></div>
                  <div><span style={{ color: "var(--text-3)" }}>Veber:</span> <strong style={{ color: chemInfo.smoke_test_tofacitinib.veber_pass ? "var(--green, #10b981)" : "var(--red)" }}>{chemInfo.smoke_test_tofacitinib.veber_pass ? "PASS" : "FAIL"}</strong></div>
                </div>
                <div style={{ fontSize: 10, color: "var(--text-3)", fontStyle: "italic" }}>{chemInfo.smoke_test_tofacitinib.note}</div>
              </div>
            )}
          </div>
        )}

        {/* Two-track visual */}
        <div className="card" style={{ padding: 22, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 14 }}>Two design tracks (PRD §2.1)</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14 }}>
            {[
              {
                track: "Small-molecule track",
                target_class: "TYK2-class enzyme targets",
                pipeline: "Structure → pocket detection → DrugDiff latent diffusion → Boltz-2 co-folding → ADMET → ranked shortlist",
                validated_analog: "Nimbus/Schrödinger zasocitinib (TAK-279 Phase III); Atomwise independent TYK2 candidate",
                color: TRACK_COLORS.small_molecule,
              },
              {
                track: "Protein binder track",
                target_class: "HLA-peptide-modulating targets",
                pipeline: "HLA groove → RFdiffusion3 atom-level backbone → ProteinMPNN inverse fold → Boltz-2 re-validation → ranked shortlist",
                validated_analog: "Directly extends IndoAutoImmune 2.0 HLA imputation + structural work",
                color: TRACK_COLORS.binder,
              },
            ].map((t) => (
              <div key={t.track} style={{ padding: 16, background: "var(--surface-2)", borderRadius: 10, borderLeft: `3px solid ${t.color}` }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: t.color, letterSpacing: "0.08em", marginBottom: 6 }}>{t.track.toUpperCase()}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-1)", marginBottom: 8 }}>{t.target_class}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 8 }}>{t.pipeline}</div>
                <div style={{ fontSize: 10.5, color: "var(--text-3)", fontStyle: "italic", lineHeight: 1.5 }}>Precedent: {t.validated_analog}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
          {[
            { id: "targets", label: "Target discovery", sub: "India-signal · white space" },
            { id: "small_mol", label: "Small-molecule design", sub: "DrugDiff proxy · TYK2/PADI4" },
            { id: "binder", label: "Binder design", sub: "RFdiffusion3 proxy · HLA-B*15:02 · STAT4 · IRF5" },
            { id: "full", label: "Full pipeline → CRO package", sub: "End-to-end · 5-gate evaluated" },
            { id: "chem", label: "Real chemistry playground", sub: "Any SMILES · RDKit + Tanimoto" },
          ].map((t) => (
            <button key={t.id} onClick={() => setTab(t.id as Tab)} style={{
              padding: "10px 14px", fontSize: 12.5, fontWeight: 700,
              background: tab === t.id ? "var(--purple, #7c3aed)" : "var(--surface-2)",
              color: tab === t.id ? "#fff" : "var(--text-2)",
              border: `1px solid ${tab === t.id ? "var(--purple, #7c3aed)" : "var(--border)"}`,
              borderRadius: 6, cursor: "pointer", textAlign: "left",
            }}>
              <div>{t.label}</div>
              <div style={{ fontSize: 9.5, opacity: 0.7, marginTop: 2 }}>{t.sub}</div>
            </button>
          ))}
        </div>

        {tab === "targets" && <TargetDiscoveryPanel />}
        {tab === "small_mol" && <SmallMolPanel />}
        {tab === "binder" && <BinderPanel />}
        {tab === "full" && <FullPipelinePanel />}
        {tab === "chem" && <RealChemistryPlayground />}

        {/* CTA row */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
          <Link href="/api/gen_hit/curated_targets" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Curated substrate JSON →</Link>
          <Link href="/indoautoimmune-2" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>IndoAutoImmune 2.0</Link>
          <Link href="/structural" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Structural Intelligence</Link>
          <Link href="/trust-audit" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Trust & Audit</Link>
          <Link href="/pilot" className="btn-primary" style={{ padding: "12px 22px", fontSize: 13 }}>CRO partnership conversation →</Link>
        </div>
      </div>
    </main>
  );
}

// ─── Shared helpers ────────────────────────────────────────────────────────

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.detail || d.error || `Error ${r.status}`);
  return d as T;
}

const inputStyle: React.CSSProperties = {
  display: "block", marginTop: 4, padding: "6px 10px", width: "100%",
  background: "var(--surface-2)", border: "1px solid var(--border)",
  borderRadius: 5, color: "var(--text-1)", fontSize: 12.5,
};
const selectStyle: React.CSSProperties = { ...inputStyle };

function CroBanner({ text }: { text: string }) {
  return (
    <div style={{ marginTop: 12, padding: 12, background: "rgba(124,58,237,0.06)", borderRadius: 6, fontSize: 11, color: "var(--purple, #7c3aed)", lineHeight: 1.55, border: "1px solid var(--purple, #7c3aed)" }}>
      <strong>CRO handoff discipline:</strong> {text}
    </div>
  );
}

// ─── Target discovery panel ────────────────────────────────────────────────

function TargetDiscoveryPanel() {
  const [minDrug, setMinDrug] = useState(0.5);
  const [minEvidence, setMinEvidence] = useState("MODERATE");
  const [includeApproved, setIncludeApproved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<{ targets: Target[]; disclaimer: string; trace_id: string } | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      setOut(await post("/api/gen_hit/target_discovery", {
        experimental_include_predictions: true,
        include_targets_with_approved_drug: includeApproved,
        min_druggability_score: minDrug,
        min_graph_evidence_strength: minEvidence,
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => { run(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>PRD §2 target discovery · India-signal + white-space filter</div>
        <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.55 }}>
          Surfaces autoimmune targets where (a) India-specific genetic signal is elevated relative to global,
          (b) pathway is autoimmune-relevant, (c) no approved drug exists yet. This is the search space
          competitors aren&apos;t looking in.
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 11, color: "var(--text-3)" }}>Min druggability
          <input type="number" step={0.05} min={0} max={1} value={minDrug} onChange={(e) => setMinDrug(Number(e.target.value))} style={inputStyle} />
        </label>
        <label style={{ fontSize: 11, color: "var(--text-3)" }}>Min evidence
          <select value={minEvidence} onChange={(e) => setMinEvidence(e.target.value)} style={selectStyle}>
            <option>LOW</option><option>MODERATE</option><option>HIGH</option>
          </select>
        </label>
        <label style={{ fontSize: 11, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6, marginTop: 16 }}>
          <input type="checkbox" checked={includeApproved} onChange={(e) => setIncludeApproved(e.target.checked)} />
          Include already-drugged targets
        </label>
      </div>

      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>
        {loading ? "Querying…" : "Rediscover targets →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}

      {out && (
        <div style={{ marginTop: 18 }}>
          <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 10 }}>
            <strong style={{ color: "var(--saffron)" }}>{out.targets.length}</strong> targets returned
          </div>
          <div style={{ display: "grid", gap: 12 }}>
            {out.targets.map((t) => (
              <TargetCard key={t.target_symbol} target={t} />
            ))}
          </div>
          <CroBanner text={out.disclaimer} />
        </div>
      )}
    </div>
  );
}

function TargetCard({ target: t }: { target: Target }) {
  return (
    <div style={{ padding: 16, background: "var(--surface-2)", borderRadius: 8, borderLeft: `3px solid ${t.graph_evidence_strength === "HIGH" ? "var(--green, #10b981)" : "var(--saffron)"}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 800, color: "var(--text-1)" }}>
            <code style={{ color: "var(--saffron)" }}>{t.target_symbol}</code>
            <span style={{ color: "var(--text-3)", fontWeight: 500, fontSize: 12, marginLeft: 8 }}>{t.target_full_name}</span>
          </div>
          <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 2 }}>
            {t.target_class.replace(/_/g, " ")} · {t.pathway_class.replace(/_/g, " ")}
          </div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 3, background: t.graph_evidence_strength === "HIGH" ? "var(--green, #10b981)" : "var(--saffron)", color: "#fff", fontWeight: 800 }}>
            {t.graph_evidence_strength}
          </span>
          <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 3, background: "var(--bg)", color: "var(--text-2)", fontWeight: 700 }}>
            druggability {t.druggability_score}
          </span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8, marginBottom: 10 }}>
        <div style={{ padding: 8, background: "var(--bg)", borderRadius: 4 }}>
          <div style={{ fontSize: 10, color: "var(--text-3)" }}>India AF</div>
          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--saffron)" }}>{(t.india_frequency_signal.af_india_approx * 100).toFixed(1)}%</div>
          <div style={{ fontSize: 10, color: "var(--text-3)" }}>global {(t.india_frequency_signal.af_global * 100).toFixed(1)}%</div>
        </div>
        <div style={{ padding: 8, background: "var(--bg)", borderRadius: 4 }}>
          <div style={{ fontSize: 10, color: "var(--text-3)" }}>Structure</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-1)", fontFamily: "monospace" }}>{t.structure_source}</div>
        </div>
        <div style={{ padding: 8, background: "var(--bg)", borderRadius: 4 }}>
          <div style={{ fontSize: 10, color: "var(--text-3)" }}>Approved drug</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: t.existing_approved_drug ? "var(--text-2)" : "var(--green, #10b981)" }}>
            {t.existing_approved_drug ?? "— WHITE SPACE"}
          </div>
        </div>
      </div>

      <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 6 }}>
        <strong style={{ color: "var(--saffron)" }}>India signal:</strong> {t.india_frequency_signal.signal_direction}
      </div>
      <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 4 }}>
        <strong style={{ color: "var(--text-1)" }}>White space:</strong> {t.white_space_note}
      </div>
      <div style={{ fontSize: 10.5, color: "var(--text-3)", marginTop: 4 }}>
        Diseases: {t.diseases.join(" · ")}
      </div>
    </div>
  );
}

// ─── Small-molecule design panel ───────────────────────────────────────────

function SmallMolPanel() {
  const [target, setTarget] = useState("TYK2");
  const [n, setN] = useState(10);
  const [novelty, setNovelty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      setOut(await post("/api/gen_hit/small_molecule_design", {
        experimental_include_predictions: true,
        target_symbol: target,
        n_candidates: n,
        novelty_ok_calibration_exemplar: novelty,
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };

  const candidates = (out?.candidates as Candidate[] | undefined) ?? [];
  const handoff = (out?.cro_handoff_package as Candidate[] | undefined) ?? [];

  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>Small-molecule track (DrugDiff proxy)</div>
        <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.55 }}>
          TYK2 and PADI4 are the seeded targets. Every candidate scored through the 5 PRD §5 gates.
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 11, color: "var(--text-3)" }}>Target
          <select value={target} onChange={(e) => setTarget(e.target.value)} style={selectStyle}>
            <option>TYK2</option>
            <option>PADI4</option>
          </select>
        </label>
        <label style={{ fontSize: 11, color: "var(--text-3)" }}>N candidates
          <input type="number" min={1} max={50} value={n} onChange={(e) => setN(Number(e.target.value))} style={inputStyle} />
        </label>
        <label style={{ fontSize: 11, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6, marginTop: 16 }}>
          <input type="checkbox" checked={novelty} onChange={(e) => setNovelty(e.target.checked)} />
          Allow calibration exemplars (Gate 2 override)
        </label>
      </div>

      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>
        {loading ? "Generating…" : "Generate small-molecule candidates →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}

      {out && (
        <div style={{ marginTop: 18 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 12 }}>
            <MiniStat label="Candidates evaluated" value={out.n_candidates_evaluated} />
            <MiniStat label="CRO handoff eligible" value={out.n_cro_handoff_eligible} highlight />
          </div>
          {candidates.map((c) => <CandidateCard key={c.candidate_id} candidate={c} track="small_molecule" />)}
          <CroBanner text={String(out.disclaimer)} />
        </div>
      )}
    </div>
  );
}

// ─── Binder design panel ───────────────────────────────────────────────────

function BinderPanel() {
  const [target, setTarget] = useState("HLA-B*15:02");
  const [n, setN] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      setOut(await post("/api/gen_hit/binder_design", {
        experimental_include_predictions: true,
        target_symbol: target,
        n_candidates: n,
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };

  const candidates = (out?.candidates as Candidate[] | undefined) ?? [];

  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>Binder track (RFdiffusion3 + ProteinMPNN proxy)</div>
        <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.55 }}>
          Direct extension of IndoAutoImmune 2.0 HLA imputation + structural work. Peptide binders and mini-proteins
          against HLA grooves and PPI interfaces.
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 11, color: "var(--text-3)" }}>Target
          <select value={target} onChange={(e) => setTarget(e.target.value)} style={selectStyle}>
            <option>HLA-B*15:02</option>
            <option>STAT4</option>
            <option>IRF5</option>
          </select>
        </label>
        <label style={{ fontSize: 11, color: "var(--text-3)" }}>N candidates
          <input type="number" min={1} max={50} value={n} onChange={(e) => setN(Number(e.target.value))} style={inputStyle} />
        </label>
      </div>

      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>
        {loading ? "Generating…" : "Generate binder candidates →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}

      {out && (
        <div style={{ marginTop: 18 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 12 }}>
            <MiniStat label="Candidates evaluated" value={out.n_candidates_evaluated} />
            <MiniStat label="CRO handoff eligible" value={out.n_cro_handoff_eligible} highlight />
          </div>
          {candidates.map((c) => <CandidateCard key={c.candidate_id} candidate={c} track="binder" />)}
          <CroBanner text={String(out.disclaimer)} />
        </div>
      )}
    </div>
  );
}

// ─── Full pipeline panel ───────────────────────────────────────────────────

function FullPipelinePanel() {
  const [n, setN] = useState(3);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      setOut(await post("/api/gen_hit/full_pipeline", {
        experimental_include_predictions: true,
        disease_focus: "autoimmune",
        include_targets_with_approved_drug: false,
        n_candidates_per_track: n,
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };

  const pkg = out?.cro_handoff_package as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
  const perTarget = (pkg?.per_target_packages as Record<string, any>[] | undefined) ?? []; // eslint-disable-line @typescript-eslint/no-explicit-any

  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>Full pipeline · target → dual-track → CRO handoff package</div>
        <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.55 }}>
          Runs target discovery + both tracks + 5-gate evaluation in one call. Returns the deliverable
          you actually hand a partner.
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
        <label style={{ fontSize: 11, color: "var(--text-3)", minWidth: 180 }}>Candidates per track
          <input type="number" min={1} max={20} value={n} onChange={(e) => setN(Number(e.target.value))} style={inputStyle} />
        </label>
        <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>
          {loading ? "Running…" : "Run full pipeline →"}
        </button>
      </div>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}

      {out && pkg && (
        <div style={{ marginTop: 18 }}>
          {/* Package header */}
          <div style={{ padding: 18, background: "linear-gradient(135deg, rgba(124,58,237,0.06), rgba(244,63,94,0.06))", borderRadius: 10, border: "1px solid var(--purple, #7c3aed)", marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: "var(--purple, #7c3aed)", letterSpacing: "0.08em", marginBottom: 6 }}>CRO HANDOFF PACKAGE</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-1)", marginBottom: 4, fontFamily: "monospace" }}>{pkg.package_id}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8, marginTop: 12 }}>
              <MiniStat label="Targets covered" value={pkg.targets_covered} />
              <MiniStat label="Total candidates eligible" value={pkg.total_candidates_eligible} highlight />
              <MiniStat label="Generated at" value={String(pkg.generated_at_iso).slice(0, 19).replace("T", " ")} />
            </div>
            <div style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55, marginTop: 12, padding: 10, background: "var(--surface-2)", borderRadius: 6 }}>
              <strong style={{ color: "var(--purple, #7c3aed)" }}>Positioning statement (PRD §9):</strong> {pkg.positioning_statement_prd_sec9}
            </div>
          </div>

          {perTarget.map((r) => (
            <div key={String(r.target_symbol)} style={{ padding: 14, background: "var(--surface-2)", borderRadius: 8, marginBottom: 10, borderLeft: `3px solid ${r.track === "small_molecule" ? TRACK_COLORS.small_molecule : TRACK_COLORS.binder}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: "var(--text-1)" }}>
                  <code style={{ color: "var(--saffron)" }}>{r.target_symbol}</code>
                  <span style={{ marginLeft: 8, fontSize: 10, padding: "2px 6px", background: r.track === "small_molecule" ? TRACK_COLORS.small_molecule : TRACK_COLORS.binder, color: "#fff", borderRadius: 3, fontWeight: 700 }}>{r.track}</span>
                </div>
                <div style={{ fontSize: 11 }}>
                  <span style={{ color: "var(--text-3)" }}>eligible: </span>
                  <strong style={{ color: r.n_cro_handoff_eligible > 0 ? "var(--green, #10b981)" : "var(--text-3)" }}>{r.n_cro_handoff_eligible}/{r.n_candidates_evaluated}</strong>
                </div>
              </div>
              <div style={{ fontSize: 11, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 6 }}>
                <strong>India signal:</strong> {r.india_signal?.signal_direction}
              </div>
              <div style={{ fontSize: 10.5, color: "var(--text-3)" }}>Structure: <code style={{ color: "var(--saffron)" }}>{r.structure_source}</code></div>
            </div>
          ))}

          <div style={{ padding: 12, background: "rgba(244,63,94,0.06)", borderRadius: 6, fontSize: 11, color: "var(--red)", border: "1px solid var(--red)", marginTop: 12, lineHeight: 1.55 }}>
            <strong>Field-wide base rate (PRD §8):</strong> {pkg.field_wide_base_rate_reminder_prd_sec8}
          </div>
          <CroBanner text={String(out.disclaimer)} />
        </div>
      )}
    </div>
  );
}

// ─── Candidate card (shared) ───────────────────────────────────────────────

function CandidateCard({ candidate: c, track }: { candidate: Candidate; track: "small_molecule" | "binder" }) {
  const g = c.go_no_go_gates;
  return (
    <div style={{ padding: 16, background: "var(--surface-2)", borderRadius: 8, marginBottom: 10, borderLeft: `3px solid ${g.cro_handoff_eligible ? "var(--green, #10b981)" : "var(--text-3)"}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 800, color: "var(--text-1)", fontFamily: "monospace" }}>{c.candidate_id}</div>
          <div style={{ fontSize: 10.5, color: "var(--text-3)", marginTop: 2 }}>{c.candidate_type.replace(/_/g, " ")}</div>
        </div>
        <span style={{ fontSize: 10, padding: "3px 10px", borderRadius: 3, background: g.cro_handoff_eligible ? "var(--green, #10b981)" : "var(--text-3)", color: "#fff", fontWeight: 800 }}>
          {g.cro_handoff_eligible ? "✓ CRO ELIGIBLE" : `GATES ${g.gates_passing}/${g.gates_total}`}
        </span>
      </div>

      {track === "small_molecule" && c.smiles_seed && (
        <div style={{ padding: 8, background: "var(--bg)", borderRadius: 4, fontSize: 10.5, fontFamily: "monospace", color: "var(--text-2)", marginBottom: 8, wordBreak: "break-all" }}>
          {c.smiles_seed}
        </div>
      )}
      {track === "binder" && c.designed_sequence && (
        <div style={{ padding: 8, background: "var(--bg)", borderRadius: 4, fontSize: 10.5, fontFamily: "monospace", color: "var(--saffron)", marginBottom: 8, wordBreak: "break-all" }}>
          {c.designed_sequence} <span style={{ color: "var(--text-3)" }}>({c.residue_count}-mer)</span>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 6, marginBottom: 10 }}>
        {c.molecular_weight !== undefined && <MiniStat label="MW" value={c.molecular_weight} mono />}
        {c.logp_approx !== undefined && <MiniStat label="LogP" value={c.logp_approx} mono />}
        {c.sa_score_ertl !== undefined && <MiniStat label="SA (Ertl)" value={c.sa_score_ertl} mono />}
        {c.proteinmpnn_confidence !== undefined && <MiniStat label="MPNN conf" value={c.proteinmpnn_confidence} mono />}
        <MiniStat label="Boltz-2 conf" value={c.boltz2_binding_confidence_placeholder} mono />
        {c.boltz2_binding_pIC50_placeholder !== undefined && <MiniStat label="pIC50" value={c.boltz2_binding_pIC50_placeholder} mono />}
        {c.boltz2_binding_pKd_placeholder !== undefined && <MiniStat label="pKd" value={c.boltz2_binding_pKd_placeholder} mono />}
        <MiniStat label="Structure" value={c.structure_source} mono />
      </div>

      {c.mechanism_note && (
        <div style={{ fontSize: 11, color: "var(--text-2)", padding: 8, background: "var(--bg)", borderRadius: 4, marginBottom: 8, lineHeight: 1.55 }}>
          <strong>Mechanism:</strong> {c.mechanism_note}
        </div>
      )}

      {/* Five gates */}
      <div style={{ fontSize: 10, color: "var(--text-3)", fontWeight: 700, letterSpacing: "0.08em", marginBottom: 6 }}>PRD §5 · FIVE GATES</div>
      <div style={{ display: "grid", gap: 4 }}>
        {[
          { g: g.gate_1_structural_confidence, n: "1 · Structural confidence" },
          { g: g.gate_2_novelty_check, n: "2 · Novelty / FTO" },
          { g: g.gate_3_synthesizability, n: "3 · Synthesizability" },
          { g: g.gate_4_target_validation_strength, n: "4 · Target evidence" },
          { g: g.gate_5_india_specific_rationale, n: "5 · India rationale" },
        ].map((row) => (
          <div key={row.n} style={{ display: "flex", alignItems: "center", gap: 8, padding: "3px 8px", background: row.g.passed ? "rgba(16,185,129,0.06)" : "rgba(239,68,68,0.06)", borderRadius: 3 }}>
            <div style={{ width: 14, height: 14, borderRadius: 7, background: row.g.passed ? "var(--green, #10b981)" : "var(--red)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 9, fontWeight: 900 }}>
              {row.g.passed ? "✓" : "✗"}
            </div>
            <div style={{ fontSize: 11, color: "var(--text-1)", flex: 1 }}>{row.n}</div>
            <div style={{ fontSize: 10, color: "var(--text-3)", fontFamily: "monospace" }}>{String(row.g.observed).slice(0, 40)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RealChemistryPlayground() {
  const [smiles, setSmiles] = useState("CC(=O)Nc1cc(-c2cnc(NC(=O)C3CC3)cn2)ncn1C"); // deucravacitinib
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      setOut(await post("/api/gen_hit/real_chemistry_evaluate", {
        experimental_include_predictions: true,
        smiles,
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };

  const props = out?.chemistry_properties as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
  const novelty = out?.novelty_check as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any

  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>
          Real chemistry playground
          <span style={{ marginLeft: 8, fontSize: 10, padding: "2px 8px", background: "var(--green, #10b981)", color: "#fff", borderRadius: 3, fontWeight: 800, letterSpacing: "0.06em" }}>REAL RDKIT</span>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.55 }}>
          Paste any SMILES. RDKit computes MW / LogP / TPSA / QED / Lipinski / Veber / SA-tractability on the wire.
          Morgan fingerprint Tanimoto novelty check runs against a curated set of approved autoimmune drugs.
          Zero placeholders in this endpoint — everything you see is a real published-method computation.
        </div>
      </div>

      <div style={{ marginBottom: 12 }}>
        <label style={{ fontSize: 11, color: "var(--text-3)" }}>SMILES
          <input value={smiles} onChange={(e) => setSmiles(e.target.value)} style={{ ...inputStyle, fontFamily: "monospace", fontSize: 11 }} />
        </label>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        {[
          { name: "deucravacitinib", smi: "CC(=O)Nc1cc(-c2cnc(NC(=O)C3CC3)cn2)ncn1C" },
          { name: "tofacitinib", smi: "CC(=O)N(CC#N)C1CCN(C(C)C2=CC(C)=NN2C)CC1" },
          { name: "methotrexate", smi: "CN(CC1=CN=C2N=C(N)N=C(N)C2=N1)c1ccc(cc1)C(=O)N[C@@H](CCC(=O)O)C(=O)O" },
          { name: "aspirin", smi: "CC(=O)Oc1ccccc1C(=O)O" },
        ].map((ex) => (
          <button key={ex.name} onClick={() => setSmiles(ex.smi)} style={{ padding: "4px 10px", fontSize: 11, background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 4, color: "var(--text-2)", cursor: "pointer" }}>
            {ex.name}
          </button>
        ))}
      </div>
      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>
        {loading ? "Computing…" : "Compute real chemistry →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}

      {out && props?.parse_success && (
        <div style={{ marginTop: 18 }}>
          <div style={{ padding: 10, background: "var(--surface-2)", borderRadius: 6, fontSize: 10.5, fontFamily: "monospace", color: "var(--text-2)", marginBottom: 12, wordBreak: "break-all" }}>
            Canonical: <span style={{ color: "var(--saffron)" }}>{String(props.canonical_smiles)}</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, marginBottom: 12 }}>
            <MiniStat label="MW" value={props.molecular_weight} mono />
            <MiniStat label="LogP (Crippen)" value={props.logp_crippen} mono />
            <MiniStat label="TPSA" value={props.tpsa} mono />
            <MiniStat label="HBD" value={props.hbd} mono />
            <MiniStat label="HBA" value={props.hba} mono />
            <MiniStat label="Rot bonds" value={props.rotatable_bonds} mono />
            <MiniStat label="Heavy atoms" value={props.heavy_atoms} mono />
            <MiniStat label="Rings" value={props.ring_count} mono />
            <MiniStat label="Aromatic rings" value={props.aromatic_rings} mono />
            <MiniStat label="Stereo centers" value={props.stereo_centers} mono />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8, marginBottom: 12 }}>
            <div style={{ padding: 12, background: props.lipinski_pass ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)", border: `1px solid ${props.lipinski_pass ? "var(--green, #10b981)" : "var(--red)"}`, borderRadius: 6 }}>
              <div style={{ fontSize: 10, color: "var(--text-3)" }}>Lipinski Rule of 5</div>
              <div style={{ fontSize: 18, fontWeight: 900, color: props.lipinski_pass ? "var(--green, #10b981)" : "var(--red)" }}>{props.lipinski_pass ? "PASS" : "FAIL"}</div>
            </div>
            <div style={{ padding: 12, background: props.veber_pass ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)", border: `1px solid ${props.veber_pass ? "var(--green, #10b981)" : "var(--red)"}`, borderRadius: 6 }}>
              <div style={{ fontSize: 10, color: "var(--text-3)" }}>Veber&apos;s rules</div>
              <div style={{ fontSize: 18, fontWeight: 900, color: props.veber_pass ? "var(--green, #10b981)" : "var(--red)" }}>{props.veber_pass ? "PASS" : "FAIL"}</div>
            </div>
            <div style={{ padding: 12, background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 6 }}>
              <div style={{ fontSize: 10, color: "var(--text-3)" }}>QED (Bickerton 2012)</div>
              <div style={{ fontSize: 18, fontWeight: 900, color: "var(--saffron)" }}>{props.qed_drug_likeness_bickerton2012}</div>
            </div>
            <div style={{ padding: 12, background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 6 }}>
              <div style={{ fontSize: 10, color: "var(--text-3)" }}>SA (Ertl direction)</div>
              <div style={{ fontSize: 18, fontWeight: 900, color: "var(--text-1)" }}>{props.sa_score_heuristic}</div>
            </div>
          </div>

          {novelty?.novelty_check_success && (
            <div style={{ padding: 14, background: novelty.fto_clean_first_pass ? "rgba(16,185,129,0.05)" : "rgba(244,63,94,0.05)", border: `1px solid ${novelty.fto_clean_first_pass ? "var(--green, #10b981)" : "var(--red)"}`, borderRadius: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: "var(--text-1)" }}>Real Tanimoto novelty check</div>
                <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 3, background: novelty.fto_clean_first_pass ? "var(--green, #10b981)" : "var(--red)", color: "#fff", fontWeight: 800 }}>
                  {novelty.fto_clean_first_pass ? "FTO CLEAN (first pass)" : "PATENT REVIEW REQUIRED"}
                </span>
              </div>
              <div style={{ fontSize: 11, color: "var(--text-2)", marginBottom: 8 }}>
                Max similarity <strong style={{ color: "var(--saffron)" }}>{novelty.max_tanimoto_similarity}</strong> vs{" "}
                <code style={{ color: "var(--text-1)" }}>{novelty.max_tanimoto_similarity_vs}</code> · cutoff {novelty.similarity_cutoff_applied} · Morgan r=2 2048-bit
              </div>
              <div style={{ fontSize: 10.5, color: "var(--text-3)", fontFamily: "monospace" }}>Top 5 similar (approved autoimmune drug set):</div>
              {(novelty.top_5_similar_drugs as Array<{ drug: string; tanimoto: number }>).map((s) => (
                <div key={s.drug} style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", fontSize: 10.5, fontFamily: "monospace" }}>
                  <span style={{ color: "var(--text-2)" }}>{s.drug}</span>
                  <span style={{ color: "var(--saffron)" }}>{s.tanimoto}</span>
                </div>
              ))}
            </div>
          )}

          <div style={{ marginTop: 12, padding: 10, background: "var(--surface-2)", borderRadius: 6, fontSize: 10.5, fontFamily: "monospace", color: "var(--text-3)" }}>
            Method: {String(props.computed_by)} · {String(props.sa_score_method)}
          </div>
        </div>
      )}
      {out && props && !props.parse_success && (
        <div style={{ marginTop: 10, padding: 10, background: "rgba(239,68,68,0.06)", border: "1px solid var(--red)", borderRadius: 6, fontSize: 12, color: "var(--red)" }}>
          SMILES parse failed. Check syntax and try again.
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value, highlight = false, mono = false }: { label: string; value: string | number; highlight?: boolean; mono?: boolean }) {
  return (
    <div style={{ padding: 8, background: "var(--bg)", borderRadius: 4 }}>
      <div style={{ fontSize: 10, color: "var(--text-3)" }}>{label}</div>
      <div style={{ fontSize: highlight ? 18 : 12, fontWeight: highlight ? 900 : 700, color: highlight ? "var(--green, #10b981)" : "var(--text-1)", marginTop: 2, fontFamily: mono ? "monospace" : "inherit" }}>{value}</div>
    </div>
  );
}
