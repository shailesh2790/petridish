"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

// /indoautoimmune-2 - IndoAutoImmune 2.0 · HLA precision medicine.
// Highest-risk module (SJS/TEN mortality 10-30%). Safety banner + benchmark
// gate status prominently displayed at top per PRD sec.6 / sec.7.

type Benchmark = {
  benchmark: {
    benchmark_passing: boolean;
    required_pairs_tested: number;
    required_pairs_passing: number;
    per_pair_results: {
      hla_allele: string;
      drug: string;
      expected_tier: string;
      expected_min_score: number;
      actual_tier: string;
      actual_score: number;
      passed: boolean;
    }[];
  };
};

type Tab = "full" | "impute" | "novel" | "binding" | "population" | "ayurbridge";

const TABS: { id: Tab; label: string; sub: string }[] = [
  { id: "full",       label: "Full pipeline",      sub: "5-stage end-to-end · demo" },
  { id: "impute",     label: "1 · Impute HLA",     sub: "SNP → HLA allele calls" },
  { id: "novel",      label: "2 · Novel allele",   sub: "DNABERT-2 proxy" },
  { id: "binding",    label: "3 · Binding risk",   sub: "Boltz-2 proxy · benchmark-gated" },
  { id: "population", label: "4 · Population risk", sub: "Monte Carlo · Indian HLA freqs" },
  { id: "ayurbridge", label: "5 · AyurBridge x-ref", sub: "Immunomodulatory phytochemicals" },
];

export default function IndoAutoImmune2Page() {
  const [tab, setTab] = useState<Tab>("full");
  const [bench, setBench] = useState<Benchmark | null>(null);

  const loadBench = useCallback(async () => {
    try {
      const r = await fetch("/api/indoautoimmune_v2/benchmarks");
      if (r.ok) setBench((await r.json()) as Benchmark);
    } catch { /* keep null */ }
  }, []);

  useEffect(() => { loadBench(); }, [loadBench]);

  const bmPass = bench?.benchmark?.benchmark_passing === true;

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 22 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-red">IndoAutoImmune 2.0</span>
            <span className="badge badge-saffron">HLA Precision Medicine · 5-Stage Pipeline</span>
            <span className="badge badge-teal">Highest-risk module in the stack</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 14 }}>
            HLA-linked hypersensitivity.{" "}
            <span className="gradient-text-india">The one class of AI failure that can kill someone.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 900 }}>
            HLA-B*15:02 × carbamazepine — 9% of South Asians carry it. SJS/TEN mortality 10–30%.
            Every US-trained tool assumes the allele frequencies of the population it was trained on.
            This module rebuilds the pipeline — imputation, novel-allele scoring, Boltz-2 binding,
            population Monte Carlo, AyurBridge cross-reference — with Indian frequency substrates and a
            <strong> hard benchmark gate</strong> that refuses to serve novel-pair predictions unless it
            correctly flags HLA-B*57:01/abacavir + HLA-B*15:02/carbamazepine as HIGH risk first.
          </p>
        </div>

        {/* SJS/TEN safety banner */}
        <div style={{
          padding: 18, marginBottom: 22, borderRadius: 10,
          background: "rgba(239, 68, 68, 0.08)",
          border: "2px solid var(--red)",
        }}>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <div style={{ fontSize: 26 }}>⚠️</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 900, color: "var(--red)", letterSpacing: "0.05em", marginBottom: 6 }}>
                LIFE-THREATENING FAILURE MODE · SJS/TEN MORTALITY 10–30%
              </div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>
                False negatives on HLA-drug hypersensitivity risk can be fatal. This module ships with the
                strictest guardrails in the PetriDish stack: novel-pair risk scores are <strong>CAPPED below HIGH</strong>{" "}
                because a Phase 1 proxy cannot claim confidence a real Boltz-2 co-folding hasn&apos;t backed.
                HIGH tier is emitted only for pairs with FDA / CPIC / PharmGKB literature edges.
                <strong> Never a substitute for laboratory HLA typing before high-risk drug initiation.</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Benchmark validation card - the giant pass/fail */}
        <div className="card" style={{ padding: 22, marginBottom: 22, borderLeft: `6px solid ${bmPass ? "var(--green, #10b981)" : "var(--red)"}` }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ fontSize: 48, fontWeight: 900, color: bmPass ? "var(--green, #10b981)" : "var(--red)" }}>
              {bmPass ? "✓" : "✗"}
            </div>
            <div style={{ flex: 1, minWidth: 240 }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: bmPass ? "var(--green, #10b981)" : "var(--red)", marginBottom: 4 }}>
                PRD §6 BENCHMARK GATE
              </div>
              <div style={{ fontSize: 22, fontWeight: 900, color: "var(--text-1)", marginBottom: 4 }}>
                {bmPass ? "PASSING" : bench ? "FAILING" : "Loading…"}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.55 }}>
                Required: HLA-B*57:01/abacavir AND HLA-B*15:02/carbamazepine flagged HIGH.
                Failing means <code>/binding_risk</code>, <code>/population_risk</code>, and <code>/full_pipeline</code>{" "}
                return <strong>503</strong> at request time — a hard architectural guardrail, not a warning.
              </div>
            </div>
          </div>
          {bench && (
            <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 8 }}>
              {bench.benchmark.per_pair_results.map((p, i) => (
                <div key={i} style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6, borderLeft: `3px solid ${p.passed ? "var(--green, #10b981)" : "var(--red)"}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-1)" }}>
                      <code style={{ color: "var(--saffron)" }}>{p.hla_allele}</code> × {p.drug}
                    </div>
                    <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 3, background: p.passed ? "var(--green, #10b981)" : "var(--red)", color: "#fff", fontWeight: 800 }}>
                      {p.passed ? "PASS" : "FAIL"}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "monospace" }}>
                    expected: {p.expected_tier} (≥{p.expected_min_score}) · actual: {p.actual_tier} ({p.actual_score})
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              padding: "10px 14px", fontSize: 12.5, fontWeight: 700,
              background: tab === t.id ? "var(--red)" : "var(--surface-2)",
              color: tab === t.id ? "#fff" : "var(--text-2)",
              border: `1px solid ${tab === t.id ? "var(--red)" : "var(--border)"}`,
              borderRadius: 6, cursor: "pointer", textAlign: "left",
            }}>
              <div>{t.label}</div>
              <div style={{ fontSize: 9.5, opacity: 0.7, marginTop: 2 }}>{t.sub}</div>
            </button>
          ))}
        </div>

        {tab === "full" && <FullPipelinePanel />}
        {tab === "impute" && <ImputePanel />}
        {tab === "novel" && <NovelAllelePanel />}
        {tab === "binding" && <BindingPanel />}
        {tab === "population" && <PopulationPanel />}
        {tab === "ayurbridge" && <AyurBridgePanel />}

        {/* CTA */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
          <Link href="/api/indoautoimmune_v2/benchmarks" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Benchmark JSON →</Link>
          <Link href="/trust-audit" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Trace lookup</Link>
          <Link href="/structural" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Structural Intelligence</Link>
          <Link href="/pilot" className="btn-primary" style={{ padding: "12px 22px", fontSize: 13 }}>Ethics-board partnership →</Link>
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

function GuardrailFooter({ text }: { text: string }) {
  return (
    <div style={{ marginTop: 12, padding: 12, background: "rgba(239, 68, 68, 0.06)", borderRadius: 6, fontSize: 11, color: "var(--red)", lineHeight: 1.55, border: "1px solid var(--red)" }}>
      <strong>SJS/TEN hard guardrail:</strong> {text}
    </div>
  );
}

// ─── Full pipeline ─────────────────────────────────────────────────────────

const KNOWN_TAG_SNPS = ["rs2395029", "rs144012689", "rs9263726", "rs3135388", "rs4349859"];
const CANDIDATE_DRUGS = ["carbamazepine", "abacavir", "allopurinol", "dapsone", "phenytoin", "methotrexate", "adalimumab"];
const KNOWN_PHYTOCHEMS = ["curcumin", "ashwagandha_withanolide_a", "guggul_guggulsterone", "brahmi_bacoside_a", "tulsi_ursolic_acid", "st_johns_wort_hypericin"];

function FullPipelinePanel() {
  const [snps, setSnps] = useState<Record<string, string>>({ rs144012689: "CT" });
  const [drug, setDrug] = useState("carbamazepine");
  const [phy, setPhy] = useState("curcumin");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      setOut(await post("/api/indoautoimmune_v2/full_pipeline", {
        experimental_include_predictions: true,
        tag_snps: snps,
        candidate_drug: drug,
        candidate_phytochemical: phy,
        population_region: "india_urban",
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };

  const setSnp = (rsid: string, gt: string) => setSnps((s) => ({ ...s, [rsid]: gt }));
  const clearSnp = (rsid: string) => setSnps((s) => { const c = { ...s }; delete c[rsid]; return c; });

  const stages = out?.stages as { stage: number; name: string; latency_ms: number; output: Record<string, unknown> }[] | undefined;
  const verdict = out?.consolidated_verdict as { level: string; recommendation: string; regulatory_status?: string; structure_source?: string } | null | undefined;

  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>Full 5-stage pipeline · end-to-end</div>
        <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.55 }}>
          Set at least one HLA tag SNP → pick a candidate drug → optionally add a phytochemical.
          Pipeline runs impute → novel-allele → binding-risk (benchmark-gated) → population MC → AyurBridge.
        </div>
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-3)", marginBottom: 6, letterSpacing: "0.05em" }}>TAG SNPS</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8 }}>
          {KNOWN_TAG_SNPS.map((rsid) => (
            <div key={rsid} style={{ padding: 8, background: "var(--surface-2)", borderRadius: 5, borderLeft: `2px solid ${snps[rsid] ? "var(--saffron)" : "var(--border)"}` }}>
              <div style={{ fontSize: 11, color: "var(--text-2)", fontFamily: "monospace", marginBottom: 3 }}>{rsid}</div>
              <div style={{ display: "flex", gap: 4 }}>
                {["", "GT", "TT", "CT", "GA", "AA"].map((g) => (
                  <button key={g} onClick={() => g ? setSnp(rsid, g) : clearSnp(rsid)}
                    style={{ padding: "3px 6px", fontSize: 10, fontFamily: "monospace",
                      background: snps[rsid] === g ? "var(--saffron)" : "var(--bg)",
                      color: snps[rsid] === g ? "#000" : "var(--text-3)",
                      border: "1px solid var(--border)", borderRadius: 3, cursor: "pointer" }}>
                    {g || "—"}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Candidate drug
          <select value={drug} onChange={(e) => setDrug(e.target.value)} style={selectStyle}>
            {CANDIDATE_DRUGS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Phytochemical (optional)
          <select value={phy} onChange={(e) => setPhy(e.target.value)} style={selectStyle}>
            <option value="">— none —</option>
            {KNOWN_PHYTOCHEMS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      </div>

      <button className="btn-primary" onClick={run} disabled={loading || Object.keys(snps).length === 0} style={{ padding: "10px 22px", fontSize: 13 }}>
        {loading ? "Running pipeline…" : "Run full 5-stage pipeline →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}

      {stages && (
        <div style={{ marginTop: 18 }}>
          {stages.map((s) => (
            <div key={s.stage} className="card" style={{ padding: 14, marginBottom: 10, background: "var(--surface-2)", borderLeft: `3px solid ${STAGE_COLORS[s.stage]}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: STAGE_COLORS[s.stage], letterSpacing: "0.06em" }}>STAGE {s.stage} · {s.name}</div>
                <div style={{ fontSize: 10.5, color: "var(--text-3)", fontFamily: "monospace" }}>{s.latency_ms} ms</div>
              </div>
              <StageOutput stage={s.stage} output={s.output} />
            </div>
          ))}

          {verdict && (
            <div className="card" style={{ padding: 20, marginTop: 12, borderLeft: `5px solid ${VERDICT_COLORS[verdict.level] ?? "var(--text-3)"}`, background: verdict.level === "HIGH" ? "rgba(239,68,68,0.08)" : "var(--surface-2)" }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: VERDICT_COLORS[verdict.level] ?? "var(--text-3)", letterSpacing: "0.06em", marginBottom: 6 }}>
                CONSOLIDATED VERDICT · {verdict.level}
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-1)", marginBottom: 8, lineHeight: 1.55 }}>
                {verdict.recommendation}
              </div>
              {verdict.regulatory_status && (
                <div style={{ fontSize: 11, color: "var(--text-3)" }}>Regulatory: <code style={{ color: "var(--saffron)" }}>{verdict.regulatory_status}</code></div>
              )}
              {verdict.structure_source && (
                <div style={{ fontSize: 11, color: "var(--text-3)" }}>Structure: <code style={{ color: "var(--saffron)" }}>{verdict.structure_source}</code></div>
              )}
            </div>
          )}

          <div style={{ marginTop: 10, padding: 10, background: "var(--surface-2)", borderRadius: 6, fontSize: 11, fontFamily: "monospace", color: "var(--text-3)" }}>
            <Link href={`/trust-audit?tid=${out?.trace_id}`} style={{ color: "var(--saffron)", textDecoration: "none" }}>
              trace_id: {String(out?.trace_id)}
            </Link>
          </div>
          <GuardrailFooter text={String(out?.disclaimer)} />
        </div>
      )}
    </div>
  );
}

const STAGE_COLORS: Record<number, string> = {
  1: "var(--teal)",
  2: "var(--purple, #7c3aed)",
  3: "var(--red)",
  4: "var(--saffron)",
  5: "var(--green, #10b981)",
};

const VERDICT_COLORS: Record<string, string> = {
  HIGH: "var(--red)",
  MODERATE: "var(--saffron)",
  LOW: "var(--teal)",
};

function StageOutput({ stage, output }: { stage: number; output: Record<string, unknown> }) {
  if (stage === 1) {
    const imputed = output.imputed_alleles as { allele: string; confidence: number; tag_snp: string }[] | undefined;
    return (
      <div>
        <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 4 }}>Imputed: {output.count as number} allele(s)</div>
        {imputed?.map((i, ix) => (
          <div key={ix} style={{ fontSize: 12, color: "var(--text-1)", fontFamily: "monospace", padding: "3px 0" }}>
            <span style={{ color: "var(--saffron)" }}>{i.allele}</span> · confidence {(i.confidence * 100).toFixed(0)}% · via {i.tag_snp}
          </div>
        ))}
      </div>
    );
  }
  if (stage === 3) {
    const results = output.binding_results as { hla_allele: string; drug: string; risk_score: number; risk_tier: string; provenance: string; regulatory_status?: string; structure_source?: string }[] | undefined;
    return (
      <div>
        {results?.map((r, i) => (
          <div key={i} style={{ padding: 10, background: "var(--bg)", borderRadius: 4, marginBottom: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <div style={{ fontSize: 12, color: "var(--text-1)" }}>
                <code style={{ color: "var(--saffron)" }}>{r.hla_allele}</code> × {r.drug}
              </div>
              <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 3, background: VERDICT_COLORS[r.risk_tier] ?? "var(--text-3)", color: "#fff", fontWeight: 800 }}>
                {r.risk_tier} ({r.risk_score})
              </span>
            </div>
            <div style={{ fontSize: 10.5, color: "var(--text-3)", fontFamily: "monospace" }}>{r.provenance}</div>
            {r.regulatory_status && <div style={{ fontSize: 10.5, color: "var(--text-2)", marginTop: 2 }}>Reg: {r.regulatory_status} · Structure: {r.structure_source ?? "—"}</div>}
          </div>
        ))}
      </div>
    );
  }
  if (stage === 4) {
    if (output.status) return <div style={{ fontSize: 11, color: "var(--text-3)" }}>{String(output.status)}</div>;
    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 8 }}>
        <MiniStat label="Top HLA" value={String(output.hla_allele)} mono />
        <MiniStat label="India AF" value={`${((output.af_india as number) * 100).toFixed(1)}%`} />
        <MiniStat label="N samples" value={String(output.n_samples)} />
        <MiniStat label="Carriers" value={`${output.pct_carriers}%`} highlight />
        <MiniStat label="Elevated risk" value={`${output.pct_population_elevated_risk}%`} highlight />
      </div>
    );
  }
  if (stage === 5) {
    if (output.status) return <div style={{ fontSize: 11, color: "var(--text-3)" }}>{String(output.status)}</div>;
    const imm = output.immunomodulation as { direction: string; evidence_strength: string; immune_targets: string[] } | undefined;
    return (
      <div>
        <div style={{ fontSize: 12, color: "var(--text-1)", marginBottom: 6 }}>
          <code style={{ color: "var(--green, #10b981)" }}>{String(output.phytochemical)}</code> ·{" "}
          <strong>{imm?.direction}</strong> · evidence: {imm?.evidence_strength}
        </div>
        {imm?.immune_targets && (
          <div style={{ fontSize: 11, color: "var(--text-3)" }}>Targets: {imm.immune_targets.join(", ")}</div>
        )}
        <div style={{ fontSize: 11, color: "var(--text-2)", marginTop: 6, lineHeight: 1.55 }}>{String(output.interaction_note)}</div>
      </div>
    );
  }
  return (
    <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "monospace", whiteSpace: "pre-wrap" }}>
      {JSON.stringify(output, null, 2).slice(0, 400)}
    </div>
  );
}

function MiniStat({ label, value, highlight = false, mono = false }: { label: string; value: string; highlight?: boolean; mono?: boolean }) {
  return (
    <div style={{ padding: 8, background: "var(--bg)", borderRadius: 4 }}>
      <div style={{ fontSize: 10, color: "var(--text-3)" }}>{label}</div>
      <div style={{ fontSize: highlight ? 18 : 12, fontWeight: highlight ? 900 : 700, color: highlight ? "var(--saffron)" : "var(--text-1)", fontFamily: mono ? "monospace" : "inherit", marginTop: 2 }}>{value}</div>
    </div>
  );
}

// ─── Individual stage panels (minimal versions) ────────────────────────────

function ImputePanel() {
  const [snps, setSnps] = useState<Record<string, string>>({ rs144012689: "CT" });
  const [out, setOut] = useState<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try { setOut(await post("/api/indoautoimmune_v2/impute_hla", { experimental_include_predictions: true, tag_snps: snps })); }
    catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };
  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>Stage 1 · HLA imputation</div>
      <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 12, lineHeight: 1.55 }}>
        Tag-SNP proxy for HIBAG-style CNN imputation. Try <code>rs144012689 = CT</code> → HLA-B*15:02 at 85% confidence.
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8, marginBottom: 12 }}>
        {KNOWN_TAG_SNPS.map((rsid) => (
          <label key={rsid} style={{ fontSize: 11, color: "var(--text-3)" }}>{rsid}
            <input value={snps[rsid] ?? ""} onChange={(e) => setSnps((s) => ({ ...s, [rsid]: e.target.value.toUpperCase() }))} style={inputStyle} maxLength={3} placeholder="e.g. CT" />
          </label>
        ))}
      </div>
      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>{loading ? "Imputing…" : "Impute →"}</button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}
      {out && <pre style={{ marginTop: 14, padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 11, color: "var(--text-1)", overflowX: "auto" }}>{JSON.stringify(out.imputed_alleles, null, 2)}</pre>}
      {out && <GuardrailFooter text={String(out.disclaimer)} />}
    </div>
  );
}

function NovelAllelePanel() {
  const [novel, setNovel] = useState("HLA-B*15:99");
  const [ref, setRef] = useState("HLA-B*15:02");
  const [anchors, setAnchors] = useState("9,63,116");
  const [out, setOut] = useState<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      const anchor_position_mismatches = anchors.split(",").map((s) => parseInt(s.trim())).filter((n) => !isNaN(n));
      setOut(await post("/api/indoautoimmune_v2/classify_novel_allele", {
        experimental_include_predictions: true, novel_allele_name: novel, reference_allele_name: ref, anchor_position_mismatches,
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };
  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>Stage 2 · Novel allele classification (DNABERT-2 proxy)</div>
      <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 12, lineHeight: 1.55 }}>
        Anchor-position weighted mismatch score. Real DNABERT-2 Siamese comparator is the Phase 2 swap-in.
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8, marginBottom: 12 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Novel allele<input value={novel} onChange={(e) => setNovel(e.target.value)} style={inputStyle} /></label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Reference<input value={ref} onChange={(e) => setRef(e.target.value)} style={inputStyle} /></label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Anchor mismatches<input value={anchors} onChange={(e) => setAnchors(e.target.value)} style={inputStyle} /></label>
      </div>
      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>{loading ? "Scoring…" : "Classify →"}</button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}
      {out && (
        <div style={{ marginTop: 14 }}>
          <div style={{ padding: 14, background: "var(--surface-2)", borderRadius: 6 }}>
            <div style={{ fontSize: 12, color: "var(--text-3)" }}>Disruption score</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: "var(--purple, #7c3aed)" }}>{out.disruption_score}</div>
            <div style={{ fontSize: 11, color: "var(--saffron)", fontWeight: 700 }}>{String(out.disruption_tier).toUpperCase()}</div>
          </div>
          <GuardrailFooter text={String(out.disclaimer)} />
        </div>
      )}
    </div>
  );
}

function BindingPanel() {
  const [hla, setHla] = useState("HLA-B*15:02");
  const [drug, setDrug] = useState("carbamazepine");
  const [out, setOut] = useState<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try { setOut(await post("/api/indoautoimmune_v2/binding_risk", { experimental_include_predictions: true, hla_allele: hla, drug })); }
    catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };
  const br = out?.binding_risk as { risk_score: number; risk_tier: string; provenance: string; documented_reaction?: string; reported_odds_ratio?: number; regulatory_status?: string; structure_source?: string; cap_note?: string } | undefined;
  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>Stage 3 · Boltz-2 HLA-drug binding risk</div>
      <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 12, lineHeight: 1.55 }}>
        Benchmark-gated. Novel pairs capped below HIGH per PRD §7. Try HLA-B*15:02 × carbamazepine (documented HIGH) vs HLA-A*31:01 × methotrexate (novel).
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8, marginBottom: 12 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>HLA allele<input value={hla} onChange={(e) => setHla(e.target.value)} style={inputStyle} /></label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Drug<input value={drug} onChange={(e) => setDrug(e.target.value)} style={inputStyle} /></label>
      </div>
      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>{loading ? "Predicting…" : "Predict binding risk →"}</button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}
      {out && br && (
        <div style={{ marginTop: 14 }}>
          <div style={{ padding: 16, background: "var(--surface-2)", borderRadius: 6, borderLeft: `4px solid ${VERDICT_COLORS[br.risk_tier]}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <div style={{ fontSize: 12, color: "var(--text-3)" }}>Risk tier</div>
              <span style={{ fontSize: 12, padding: "3px 10px", background: VERDICT_COLORS[br.risk_tier], color: "#fff", borderRadius: 3, fontWeight: 800 }}>{br.risk_tier}</span>
            </div>
            <div style={{ fontSize: 26, fontWeight: 900, color: VERDICT_COLORS[br.risk_tier] }}>{br.risk_score}</div>
            {br.documented_reaction && <div style={{ fontSize: 12, color: "var(--text-1)", marginTop: 8 }}>Reaction: <strong>{br.documented_reaction}</strong> · OR: {br.reported_odds_ratio}</div>}
            {br.regulatory_status && <div style={{ fontSize: 11, color: "var(--text-3)" }}>Reg: {br.regulatory_status}</div>}
            {br.structure_source && <div style={{ fontSize: 11, color: "var(--text-3)" }}>Structure: <code style={{ color: "var(--saffron)" }}>{br.structure_source}</code></div>}
            <div style={{ fontSize: 11, color: "var(--text-2)", marginTop: 8, fontFamily: "monospace" }}>Provenance: {br.provenance}</div>
            {br.cap_note && <div style={{ fontSize: 11, color: "var(--saffron)", marginTop: 8, lineHeight: 1.55 }}>⚠ {br.cap_note}</div>}
          </div>
          <GuardrailFooter text={String(out.disclaimer)} />
        </div>
      )}
    </div>
  );
}

function PopulationPanel() {
  const [hla, setHla] = useState("HLA-B*15:02");
  const [drug, setDrug] = useState("carbamazepine");
  const [n, setN] = useState(5000);
  const [out, setOut] = useState<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try { setOut(await post("/api/indoautoimmune_v2/population_risk", { experimental_include_predictions: true, hla_allele: hla, drug, n_samples: n })); }
    catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };
  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>Stage 4 · Population risk Monte Carlo</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, marginBottom: 12 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>HLA<input value={hla} onChange={(e) => setHla(e.target.value)} style={inputStyle} /></label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Drug<input value={drug} onChange={(e) => setDrug(e.target.value)} style={inputStyle} /></label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>N samples<input type="number" value={n} onChange={(e) => setN(Number(e.target.value))} style={inputStyle} /></label>
      </div>
      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>{loading ? "Sampling…" : "Run Monte Carlo →"}</button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}
      {out && (
        <div style={{ marginTop: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8 }}>
            <MiniStat label="India AF" value={`${(out.hla_allele_frequency_india * 100).toFixed(1)}%`} />
            <MiniStat label="Carriers" value={`${out.pct_carriers}%`} highlight />
            <MiniStat label="Elevated risk" value={`${out.pct_population_elevated_risk_combined}%`} highlight />
          </div>
          {out.region_note && <div style={{ fontSize: 12, color: "var(--text-2)", marginTop: 10 }}>{out.region_note}</div>}
          <GuardrailFooter text={String(out.disclaimer)} />
        </div>
      )}
    </div>
  );
}

function AyurBridgePanel() {
  const [hla, setHla] = useState("HLA-DRB1*15:01");
  const [phy, setPhy] = useState("curcumin");
  const [out, setOut] = useState<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try { setOut(await post("/api/indoautoimmune_v2/ayurbridge_cross_reference", { experimental_include_predictions: true, hla_allele: hla, phytochemical: phy })); }
    catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };
  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>Stage 5 · AyurBridge cross-reference</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8, marginBottom: 12 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>HLA<input value={hla} onChange={(e) => setHla(e.target.value)} style={inputStyle} /></label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Phytochemical
          <select value={phy} onChange={(e) => setPhy(e.target.value)} style={selectStyle}>
            {KNOWN_PHYTOCHEMS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      </div>
      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px", fontSize: 13 }}>{loading ? "Checking…" : "Cross-reference →"}</button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}
      {out && (
        <div style={{ marginTop: 14 }}>
          <pre style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 10.5, color: "var(--text-1)", overflowX: "auto" }}>{JSON.stringify({ immunomodulation: out.phytochem_immunomodulation, interaction_flag: out.interaction_flag }, null, 2)}</pre>
          <GuardrailFooter text={String(out.disclaimer)} />
        </div>
      )}
    </div>
  );
}
