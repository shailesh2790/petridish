"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// /structural - PetriDish Structural Intelligence Module.
// Tier 2 ESM proxy + Tier 3 Boltz-2 proxy + full three-tier funnel.
// Structurally separate from every clinical module. Predictions are
// computational estimates, not validated facts. Hard architectural boundary
// per petridish-structural-intelligence-prd.md sec.4 / sec.7.

type Tab = "variant" | "binding" | "funnel";

type VersionInfo = {
  structural_substrate_size: number;
  cpic_labeled_variant_benchmark_size: number;
  phytochemicals_supported_v0: string[];
};

const TIER_COLORS: Record<string, string> = {
  tier_1: "var(--purple, #7c3aed)",
  tier_2: "var(--saffron)",
  tier_3: "var(--red)",
  tier_4: "var(--green, #10b981)",
};

const CANDIDATE_ENZYMES = [
  "CYP3A4", "CYP2D6", "CYP2C9", "CYP2C19", "CYP1A2", "CYP3A5", "CYP2E1",
  "G6PD", "TPMT", "NUDT15", "SLCO1B1", "VKORC1", "UGT1A1", "MTHFR", "ABCB1",
];

export default function StructuralPage() {
  const [tab, setTab] = useState<Tab>("funnel");
  const [version, setVersion] = useState<VersionInfo | null>(null);

  useEffect(() => {
    fetch("/api/structural/version")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d && setVersion(d))
      .catch(() => setVersion(null));
  }, []);

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 22 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-purple">Structural Intelligence</span>
            <span className="badge badge-saffron">Phase 3 API live · Tier 2 + Tier 3 proxy backends</span>
            <span className="badge badge-teal">ESM + Boltz-2 swap-in pending compute</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 14 }}>
            One layer deeper than the GNN.{" "}
            <span className="gradient-text-india">Sequence structure. Ligand binding. Zero-shot.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 900 }}>
            The Discovery module answers <em>what does graph topology suggest</em>. This module answers{" "}
            <em>what does the protein sequence and structure say</em>. Tier 2 ESM-style variant effect
            scoring for the 32% of Indian variants absent from gnomAD. Tier 3 Boltz-2-style co-folding
            for undocumented phytochemical–enzyme binding hypotheses. Every prediction is
            structurally separated from the tiers above and below it — the three predicted tiers
            never collapse into one.
          </p>
          <p style={{ color: "var(--text-3)", fontSize: 12.5, lineHeight: 1.6, marginTop: 10 }}>
            <strong>Framing discipline per PRD §8:</strong> this module &quot;meaningfully advances&quot; the
            Indian pharmacogenomic hypothesis-generation stack. It does <strong>not</strong>&nbsp;
            &quot;solve&quot; pharmacogenomics for India. Any external claim respects this line.
          </p>
        </div>

        {/* Hard guardrail banner */}
        <div style={{
          padding: 18, marginBottom: 22, borderRadius: 10,
          background: "rgba(239, 68, 68, 0.06)",
          border: "2px solid var(--red)",
        }}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <div style={{ fontSize: 22 }}>⚠️</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 900, color: "var(--red)", letterSpacing: "0.05em", marginBottom: 6 }}>
                COMPUTATIONAL PREDICTION — NOT VALIDATED FACT
              </div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>
                Every output here is either an ESM-style variant disruption score or a Boltz-2-style
                binding affinity — both are computational estimates, not literature-sourced or
                wet-lab-confirmed measurements. No output from this module surfaces through IndoPGx /
                CardioRisk / AyurBridge / IndoG6PD / IndoAutoImmune / Orchestrator clinical paths.
                Top-ranked candidates surviving all three computational tiers become the
                <strong> Tier 4 wet-lab validation queue</strong> — the specific concrete hypotheses
                offered to partner labs.
              </div>
            </div>
          </div>
        </div>

        {/* Four-tier confidence pyramid */}
        <div className="card" style={{ padding: 20, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 12 }}>Four-tier confidence architecture</div>
          <div style={{ display: "grid", gap: 8 }}>
            {[
              { tier: "tier_4", label: "Tier 4 — WET-LAB / LITERATURE VALIDATED", edge: ":TARGETS  ·  :Variant.effect", body: "The only tier that surfaces through clinical modules. Written by partner labs (Precigenetics-style) or curated literature ingestion.", width: 100 },
              { tier: "tier_3", label: "Tier 3 — Boltz-2 co-folding + affinity", edge: ":PREDICTED_BINDING", body: "Structure + binding score. Uses curated PDB / AlphaFold DB structures. Proxy today; real Boltz-2 (open-source June 2025) on PARAM Siddhi / A100 next.", width: 82 },
              { tier: "tier_2", label: "Tier 2 — ESM zero-shot variant scoring", edge: ":Variant.esm_disruption_score", body: "Sequence-position-based disruption score. Amino acid property distance today; ESM2 masked-LM log-likelihood next.", width: 65 },
              { tier: "tier_1", label: "Tier 1 — GNN topology link prediction", edge: ":PREDICTED_TARGETS", body: "Graph co-occurrence heuristic. Discovery module. Cheapest tier — runs across the whole substrate.", width: 48 },
            ].map((t) => (
              <div key={t.tier} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{
                  width: `${t.width}%`,
                  padding: "10px 14px",
                  background: `linear-gradient(90deg, ${TIER_COLORS[t.tier]}22, ${TIER_COLORS[t.tier]}08)`,
                  borderLeft: `3px solid ${TIER_COLORS[t.tier]}`,
                  borderRadius: 6,
                }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: TIER_COLORS[t.tier], marginBottom: 4 }}>{t.label}</div>
                  <div style={{ fontSize: 11, color: "var(--text-2)", lineHeight: 1.5 }}>{t.body}</div>
                  <div style={{ fontSize: 10.5, color: "var(--text-3)", fontFamily: "monospace", marginTop: 4 }}>{t.edge}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-3)", marginTop: 12, lineHeight: 1.55 }}>
            The three predicted tiers write to distinct graph properties/edges. Clinical modules query only Tier 4.
            Auditable at{" "}
            <Link href="/api/structural/tiers" style={{ color: "var(--saffron)" }}>/api/structural/tiers</Link>.
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
          {[
            { id: "funnel",  label: "Full funnel",         sub: "Tier 1 → 2 → 3 end-to-end" },
            { id: "variant", label: "Variant score",       sub: "Tier 2 · ESM proxy" },
            { id: "binding", label: "Binding affinity",    sub: "Tier 3 · Boltz-2 proxy" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as Tab)}
              style={{
                padding: "10px 16px", fontSize: 13, fontWeight: 700,
                background: tab === t.id ? "var(--purple, #7c3aed)" : "var(--surface-2)",
                color: tab === t.id ? "#fff" : "var(--text-2)",
                border: `1px solid ${tab === t.id ? "var(--purple, #7c3aed)" : "var(--border)"}`,
                borderRadius: 6, cursor: "pointer", textAlign: "left",
              }}
            >
              <div>{t.label}</div>
              <div style={{ fontSize: 10, opacity: 0.7, marginTop: 2 }}>{t.sub}</div>
            </button>
          ))}
        </div>

        {tab === "funnel"  && <FunnelPanel version={version} />}
        {tab === "variant" && <VariantScorePanel />}
        {tab === "binding" && <BindingAffinityPanel version={version} />}

        {/* CTA row */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
          <Link href="/api/structural/tiers" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Tier auditability JSON →</Link>
          <Link href="/discovery" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Tier 1 · Discovery module</Link>
          <Link href="/methods" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Methods & data ledger</Link>
          <Link href="/pilot" className="btn-primary" style={{ padding: "12px 22px", fontSize: 13 }}>Wet-lab validation partnership →</Link>
        </div>
      </div>
    </main>
  );
}

// ─── Shared helpers ────────────────────────────────────────────────────────

const inputStyle: React.CSSProperties = {
  display: "block", marginTop: 4, padding: "6px 10px", width: "100%",
  background: "var(--surface-2)", border: "1px solid var(--border)",
  borderRadius: 5, color: "var(--text-1)", fontSize: 12.5,
};
const selectStyle: React.CSSProperties = { ...inputStyle };

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.detail || d.error || `Error ${r.status}`);
  return d as T;
}

function GuardrailFooter({ disclaimer }: { disclaimer: string }) {
  return (
    <div style={{ marginTop: 12, padding: 12, background: "rgba(239, 68, 68, 0.06)", borderRadius: 6, fontSize: 11, color: "var(--red)", lineHeight: 1.55, border: "1px solid var(--red)" }}>
      <strong>Hard guardrail:</strong> {disclaimer}
    </div>
  );
}

// ─── Variant score panel ───────────────────────────────────────────────────

function VariantScorePanel() {
  const [rsid, setRsid] = useState("rs4244285");
  const [wt, setWt] = useState("R");
  const [mut, setMut] = useState("W");
  const [gene, setGene] = useState("CYP2C19");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, unknown> | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      setOut(await post("/api/structural/variant_score", {
        experimental_include_predictions: true,
        variant_rsid: rsid || undefined,
        wt_residue: wt,
        mut_residue: mut,
        gene: gene || undefined,
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "error");
    } finally { setLoading(false); }
  };

  const score = out?.score as { disruption_score: number | null; disruption_tier?: string; wt_residue: string; mut_residue: string; status: string; note: string } | undefined;
  const bench = out?.benchmark_comparator as { rsid: string; known_cpic_gene: string; known_cpic_effect: string; cpic_evidence_source: string; proxy_recovery_note: string } | null | undefined;
  const backend = out?.prediction_backend as { model_version: string; backend_type: string; swap_target: string } | undefined;

  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
          <span style={{ fontSize: 14, fontWeight: 800 }}>ESM zero-shot variant effect scoring</span>
          <span style={{ fontSize: 10, padding: "2px 6px", background: "var(--surface-2)", color: "var(--text-3)", borderRadius: 3, fontWeight: 700, letterSpacing: "0.06em" }}>TIER 2 · PROXY v0</span>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.6 }}>
          Given a WT→MUT amino acid substitution, returns a disruption score in [0,1]. Real ESM
          masked-LM log-likelihood ratio is the Phase 2 swap-in; today the backend is a documented
          amino acid physicochemical property distance (Kyte–Doolittle + Grantham + Zamyatnin +
          charge + aromatic + special-residue). If you supply a labeled rsID (e.g.{" "}
          <code>rs4244285</code>), the response also shows the known CPIC effect as a benchmark comparator.
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Variant rsID (optional)
          <input value={rsid} onChange={(e) => setRsid(e.target.value)} style={inputStyle} placeholder="rs4244285" />
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>WT residue
          <input value={wt} onChange={(e) => setWt(e.target.value)} style={inputStyle} maxLength={3} placeholder="R or Arg" />
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>MUT residue
          <input value={mut} onChange={(e) => setMut(e.target.value)} style={inputStyle} maxLength={3} placeholder="W or Trp" />
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Gene (optional)
          <input value={gene} onChange={(e) => setGene(e.target.value)} style={inputStyle} placeholder="CYP2C19" />
        </label>
      </div>

      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>
        {loading ? "Scoring…" : "Score variant →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}

      {out && score && (
        <div style={{ marginTop: 18 }}>
          <div className="card" style={{ padding: 16, background: "var(--surface-2)", marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 4 }}>Disruption score</div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ fontSize: 26, fontWeight: 900, color: "var(--saffron)" }}>
                {score.disruption_score !== null ? score.disruption_score.toFixed(3) : "—"}
              </div>
              {score.disruption_tier && (
                <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 4, background: "var(--saffron)", color: "#000", fontWeight: 800 }}>
                  {score.disruption_tier.toUpperCase()}
                </span>
              )}
              <div style={{ fontSize: 13, color: "var(--text-1)", fontFamily: "monospace" }}>
                {score.wt_residue} → {score.mut_residue}
              </div>
            </div>
            <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 8, lineHeight: 1.55 }}>
              {score.note}
            </div>
          </div>

          {bench && (
            <div className="card" style={{ padding: 14, marginBottom: 12, borderLeft: "3px solid var(--green, #10b981)" }}>
              <div className="section-label" style={{ marginBottom: 6 }}>Benchmark comparator — labeled CPIC ground truth</div>
              <div style={{ fontSize: 13, color: "var(--text-1)", marginBottom: 4 }}>
                <strong>{bench.known_cpic_gene}</strong> · <code style={{ color: "var(--saffron)" }}>{bench.known_cpic_effect}</code>
              </div>
              <div style={{ fontSize: 11, color: "var(--text-3)", lineHeight: 1.55 }}>{bench.cpic_evidence_source}</div>
              <div style={{ fontSize: 11, color: "var(--text-2)", marginTop: 8, lineHeight: 1.55 }}>{bench.proxy_recovery_note}</div>
            </div>
          )}

          {backend && (
            <div style={{ fontSize: 11, color: "var(--text-3)", padding: 10, background: "var(--surface-2)", borderRadius: 6, marginBottom: 8, fontFamily: "monospace" }}>
              model_version: <span style={{ color: "var(--saffron)" }}>{backend.model_version}</span><br />
              backend: {backend.backend_type}<br />
              swap_target: <span style={{ color: "var(--teal)" }}>{backend.swap_target}</span>
            </div>
          )}

          <GuardrailFooter disclaimer={String(out.disclaimer)} />
        </div>
      )}
    </div>
  );
}

// ─── Binding affinity panel ────────────────────────────────────────────────

function BindingAffinityPanel({ version }: { version: VersionInfo | null }) {
  const [phy, setPhy] = useState("curcumin");
  const [enz, setEnz] = useState("CYP2C19");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, unknown> | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      setOut(await post("/api/structural/binding_affinity", {
        experimental_include_predictions: true,
        phytochemical: phy,
        enzyme: enz,
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "error");
    } finally { setLoading(false); }
  };

  const b = out?.binding as {
    predicted_pIC50: number; binding_tier: string; structure_source: string;
    structure_confidence: number; affinity_proxy_confidence: number;
    structure_source_notes: string; provenance: string;
    is_documented_literature_edge: boolean; note: string;
  } | undefined;
  const backend = out?.prediction_backend as { model_version: string; explicit_pin: string; swap_target: string } | undefined;

  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
          <span style={{ fontSize: 14, fontWeight: 800 }}>Boltz-2 co-folding + binding affinity</span>
          <span style={{ fontSize: 10, padding: "2px 6px", background: "var(--surface-2)", color: "var(--text-3)", borderRadius: 3, fontWeight: 700, letterSpacing: "0.06em" }}>TIER 3 · PROXY v0</span>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.6 }}>
          Returns a pIC50-shaped affinity score with a real curated PDB or AlphaFold DB
          structure source. Real Boltz-2 (open-source June 2025 release, <strong>not</strong> the
          closed 2.1) is the Phase 2 swap-in on PARAM Siddhi / A100 compute.
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Phytochemical
          <select value={phy} onChange={(e) => setPhy(e.target.value)} style={selectStyle}>
            {(version?.phytochemicals_supported_v0 ?? ["curcumin"]).map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Enzyme
          <select value={enz} onChange={(e) => setEnz(e.target.value)} style={selectStyle}>
            {CANDIDATE_ENZYMES.map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
        </label>
      </div>

      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>
        {loading ? "Predicting…" : "Predict binding →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}

      {out && b && (
        <div style={{ marginTop: 18 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 12 }}>
            <div className="card" style={{ padding: 14, background: "var(--surface-2)" }}>
              <div style={{ fontSize: 11, color: "var(--text-3)" }}>Predicted pIC50</div>
              <div style={{ fontSize: 24, fontWeight: 900, color: "var(--red)" }}>{b.predicted_pIC50}</div>
              <div style={{ fontSize: 11, color: "var(--saffron)", fontWeight: 700 }}>{b.binding_tier.toUpperCase()} binding</div>
            </div>
            <div className="card" style={{ padding: 14, background: "var(--surface-2)" }}>
              <div style={{ fontSize: 11, color: "var(--text-3)" }}>Structure source</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: "var(--text-1)", fontFamily: "monospace" }}>{b.structure_source}</div>
              <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 4, lineHeight: 1.5 }}>{b.structure_source_notes}</div>
            </div>
            <div className="card" style={{ padding: 14, background: "var(--surface-2)" }}>
              <div style={{ fontSize: 11, color: "var(--text-3)" }}>Structure confidence</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: "var(--teal)" }}>{(b.structure_confidence * 100).toFixed(0)}%</div>
              <div style={{ fontSize: 11, color: "var(--text-3)" }}>Affinity proxy: {(b.affinity_proxy_confidence * 100).toFixed(0)}%</div>
            </div>
          </div>

          <div style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 8 }}>
            <strong style={{ color: "var(--saffron)" }}>Provenance:</strong> {b.provenance}
            {b.is_documented_literature_edge && (
              <span style={{ marginLeft: 8, padding: "2px 6px", background: "var(--green-dim, rgba(16,185,129,0.15))", color: "var(--green, #10b981)", fontSize: 10, fontWeight: 700, borderRadius: 3 }}>
                ALREADY LITERATURE-DOCUMENTED
              </span>
            )}
          </div>

          <div style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 11, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 8 }}>
            {b.note}
          </div>

          {backend && (
            <div style={{ fontSize: 11, color: "var(--text-3)", padding: 10, background: "var(--surface-2)", borderRadius: 6, marginBottom: 8, fontFamily: "monospace" }}>
              model_version: <span style={{ color: "var(--saffron)" }}>{backend.model_version}</span><br />
              pin: <span style={{ color: "var(--red)" }}>{backend.explicit_pin}</span><br />
              swap_target: <span style={{ color: "var(--teal)" }}>{backend.swap_target}</span>
            </div>
          )}

          <GuardrailFooter disclaimer={String(out.disclaimer)} />
        </div>
      )}
    </div>
  );
}

// ─── Full funnel panel ────────────────────────────────────────────────────

function FunnelPanel({ version }: { version: VersionInfo | null }) {
  const [phy, setPhy] = useState("curcumin");
  const [enz, setEnz] = useState("CYP2C19");
  const [rsid, setRsid] = useState("");
  const [wt, setWt] = useState("");
  const [mut, setMut] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, unknown> | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      const body: Record<string, unknown> = {
        experimental_include_predictions: true,
        phytochemical: phy,
        enzyme: enz,
      };
      if (rsid) { body.variant_rsid = rsid; body.wt_residue = wt; body.mut_residue = mut; }
      setOut(await post("/api/structural/funnel", body));
    } catch (e) {
      setError(e instanceof Error ? e.message : "error");
    } finally { setLoading(false); }
  };

  const t1 = out?.tier_1_gnn_topology as { score: number | null; status: string; documented_literature_edge: boolean } | undefined;
  const t2 = out?.tier_2_esm_variant_scoring as { status?: string; score?: { disruption_score: number | null; disruption_tier?: string }; labeled_cpic_comparator?: { cpic_effect: string; cpic_source: string } | null; note?: string } | undefined;
  const t3 = out?.tier_3_boltz_binding_affinity as { binding: { predicted_pIC50: number; binding_tier: string; structure_source: string; structure_confidence: number } } | undefined;
  const t4 = out?.tier_4_wet_lab_validation as { candidate_for_partner_lab_queue: boolean; rationale: string } | undefined;

  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
          <span style={{ fontSize: 14, fontWeight: 800 }}>Full three-tier funnel</span>
          <span style={{ fontSize: 10, padding: "2px 6px", background: "var(--surface-2)", color: "var(--text-3)", borderRadius: 3, fontWeight: 700, letterSpacing: "0.06em" }}>TIER 1 → TIER 2 → TIER 3 · END-TO-END</span>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.6 }}>
          Runs all three predictive tiers on the same input with hard boundaries maintained.
          Emits a <strong>Tier 4 wet-lab-candidate flag</strong> only when all three tiers agree
          with high confidence and the pair is not already documented — the concrete hypothesis
          list you offer a partner lab.
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Phytochemical
          <select value={phy} onChange={(e) => setPhy(e.target.value)} style={selectStyle}>
            {(version?.phytochemicals_supported_v0 ?? ["curcumin"]).map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Enzyme
          <select value={enz} onChange={(e) => setEnz(e.target.value)} style={selectStyle}>
            {CANDIDATE_ENZYMES.map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Variant rsID (optional)
          <input value={rsid} onChange={(e) => setRsid(e.target.value)} style={inputStyle} placeholder="rs4244285" />
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>WT
          <input value={wt} onChange={(e) => setWt(e.target.value)} style={inputStyle} maxLength={3} placeholder="R" />
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>MUT
          <input value={mut} onChange={(e) => setMut(e.target.value)} style={inputStyle} maxLength={3} placeholder="W" />
        </label>
      </div>

      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>
        {loading ? "Running funnel…" : "Run three-tier funnel →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}

      {out && (
        <div style={{ marginTop: 18 }}>
          {/* Tier 1 */}
          <div className="card" style={{ padding: 14, marginBottom: 10, borderLeft: `4px solid ${TIER_COLORS.tier_1}` }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: TIER_COLORS.tier_1, letterSpacing: "0.06em", marginBottom: 4 }}>TIER 1 · GNN TOPOLOGY</div>
            {t1 && (
              <div style={{ fontSize: 13, color: "var(--text-1)" }}>
                Score: <strong style={{ color: TIER_COLORS.tier_1 }}>{t1.score !== null ? t1.score.toFixed(2) : "n/a"}</strong>
                <span style={{ marginLeft: 12, fontSize: 11, color: "var(--text-3)" }}>({t1.status})</span>
                {t1.documented_literature_edge && (
                  <span style={{ marginLeft: 8, padding: "2px 6px", background: "var(--green-dim, rgba(16,185,129,0.15))", color: "var(--green, #10b981)", fontSize: 10, fontWeight: 700, borderRadius: 3 }}>
                    LITERATURE-DOCUMENTED
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Tier 2 */}
          <div className="card" style={{ padding: 14, marginBottom: 10, borderLeft: `4px solid ${TIER_COLORS.tier_2}` }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: TIER_COLORS.tier_2, letterSpacing: "0.06em", marginBottom: 4 }}>TIER 2 · ESM VARIANT SCORING</div>
            {t2 && t2.score && (
              <div style={{ fontSize: 13, color: "var(--text-1)" }}>
                Disruption: <strong style={{ color: TIER_COLORS.tier_2 }}>{t2.score.disruption_score !== null ? t2.score.disruption_score.toFixed(3) : "n/a"}</strong>
                {t2.score.disruption_tier && (
                  <span style={{ marginLeft: 8, padding: "2px 6px", background: TIER_COLORS.tier_2, color: "#000", fontSize: 10, fontWeight: 800, borderRadius: 3 }}>
                    {t2.score.disruption_tier.toUpperCase()}
                  </span>
                )}
                {t2.labeled_cpic_comparator && (
                  <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 4 }}>
                    CPIC ground truth: <code style={{ color: "var(--saffron)" }}>{t2.labeled_cpic_comparator.cpic_effect}</code> · {t2.labeled_cpic_comparator.cpic_source}
                  </div>
                )}
              </div>
            )}
            {t2 && t2.status && !t2.score && (
              <div style={{ fontSize: 12, color: "var(--text-3)" }}>{t2.note || t2.status}</div>
            )}
          </div>

          {/* Tier 3 */}
          <div className="card" style={{ padding: 14, marginBottom: 10, borderLeft: `4px solid ${TIER_COLORS.tier_3}` }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: TIER_COLORS.tier_3, letterSpacing: "0.06em", marginBottom: 4 }}>TIER 3 · BOLTZ-2 BINDING AFFINITY</div>
            {t3 && (
              <div style={{ fontSize: 13, color: "var(--text-1)" }}>
                pIC50: <strong style={{ color: TIER_COLORS.tier_3 }}>{t3.binding.predicted_pIC50}</strong>
                <span style={{ marginLeft: 8, padding: "2px 6px", background: TIER_COLORS.tier_3, color: "#fff", fontSize: 10, fontWeight: 800, borderRadius: 3 }}>
                  {t3.binding.binding_tier.toUpperCase()}
                </span>
                <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 4 }}>
                  Structure: <code style={{ color: "var(--text-2)" }}>{t3.binding.structure_source}</code> · confidence {(t3.binding.structure_confidence * 100).toFixed(0)}%
                </div>
              </div>
            )}
          </div>

          {/* Tier 4 */}
          <div className="card" style={{ padding: 16, marginBottom: 10, borderLeft: `4px solid ${TIER_COLORS.tier_4}`, background: t4?.candidate_for_partner_lab_queue ? "rgba(16, 185, 129, 0.08)" : "var(--surface)" }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: TIER_COLORS.tier_4, letterSpacing: "0.06em", marginBottom: 4 }}>TIER 4 · WET-LAB VALIDATION QUEUE</div>
            {t4 && (
              <>
                <div style={{ fontSize: 15, fontWeight: 900, color: t4.candidate_for_partner_lab_queue ? "var(--green, #10b981)" : "var(--text-2)" }}>
                  {t4.candidate_for_partner_lab_queue ? "✅ WET-LAB CANDIDATE" : "— Does not meet Tier 4 candidate criteria"}
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-2)", marginTop: 4, lineHeight: 1.55 }}>{t4.rationale}</div>
              </>
            )}
          </div>

          <div style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 11, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 8 }}>
            <strong style={{ color: "var(--saffron)" }}>Tier boundary contract:</strong> {String(out.tier_boundary_contract)}
          </div>

          <GuardrailFooter disclaimer={String(out.disclaimer)} />
        </div>
      )}
    </div>
  );
}
