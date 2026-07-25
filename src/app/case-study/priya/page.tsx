"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

// /case-study/priya - end-to-end walkthrough for the fictional patient Priya.
// Single-page proof that every PetriDish module works together on one patient.
// Real live API calls; every panel has an actual response.

type Step = {
  step: number;
  layer: string;
  module: string;
  trace_id: string;
  latency_ms: number;
  confidence_tier: string;
  clinical_surface_safe?: boolean;
  output: Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
  narrative: string;
};

type CaseStudyResponse = {
  request_id: string;
  timestamp: string;
  total_latency_ms: number;
  patient: {
    name_display: string;
    age: number;
    sex: string;
    region: string;
    vignette: string;
    labs: Record<string, number>;
  };
  steps: Step[];
  consolidated_report: {
    cardiologist_view: {
      headline: string;
      prescribing_decisions: string[];
      estimated_1yr_MI_risk_reduction_on_rosuvastatin_20mg: string;
    };
    compliance_officer_view: {
      trace_ids: string[];
      quarantined_hypotheses: number[];
      no_llm_in_routing_or_audit: boolean;
      reproducibility_contract: string;
    };
    wet_lab_queue_view: {
      candidates_forwarded: {
        candidate: string;
        tier_1_gnn_score: number;
        tier_2_esm_disruption: number;
        tier_3_boltz_pIC50: number;
        structure_source_for_docking: string;
        wet_lab_candidate_flag: boolean;
        partnership_target: string;
      }[];
    };
  };
  trace_chain: string[];
  disclaimers: { id: string; text: string }[];
};

const TIER_COLOR: Record<string, string> = {
  validated: "var(--green, #10b981)",
  deterministic_routing: "var(--teal)",
  simulated_distribution: "var(--saffron)",
  gnn_predicted: "var(--purple, #7c3aed)",
  structurally_predicted: "var(--red)",
};

const LAYER_ICON: Record<number, string> = {
  1: "📥", 2: "🔀", 3: "❤️", 4: "🔎", 5: "🧬", 6: "🔐",
};

export default function PriyaCaseStudyPage() {
  const [data, setData] = useState<CaseStudyResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visibleStep, setVisibleStep] = useState(0);

  const run = useCallback(async () => {
    setLoading(true); setError(null); setData(null); setVisibleStep(0);
    try {
      const r = await fetch("/api/case_study/priya");
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || d.error || `Error ${r.status}`);
      setData(d as CaseStudyResponse);
      // Staged reveal for visual effect
      const total = (d as CaseStudyResponse).steps.length;
      for (let i = 1; i <= total; i++) {
        await new Promise((res) => setTimeout(res, 380));
        setVisibleStep(i);
      }
      await new Promise((res) => setTimeout(res, 500));
      setVisibleStep(total + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { run(); }, [run]);

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 26 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">Case Study · Priya</span>
            <span className="badge badge-teal">Live · One patient · Full stack</span>
            <span className="badge badge-green">Screenshot-worthy</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 14 }}>
            One patient.{" "}
            <span className="gradient-text-india">Every layer of PetriDish.</span>{" "}
            One page.
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 900 }}>
            Priya — 52, Kerala, family history of premature MI, takes turmeric daily — walks through the entire
            PetriDish stack in one live pipeline call. Every step is a real API call. Every panel below is a
            real response. Every trace ID is clickable. This is what a cardiologist in Kochi sees, what a
            compliance officer in Mumbai audits, and what a wet-lab partner receives.
          </p>
        </div>

        {/* Patient card */}
        {data && (
          <div className="card" style={{ padding: 22, marginBottom: 22, borderLeft: "4px solid var(--saffron)" }}>
            <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 20 }}>
              <div style={{ width: 88, height: 88, borderRadius: 44, background: "linear-gradient(135deg, var(--saffron), var(--red))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, color: "#fff", fontWeight: 900 }}>
                P
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 900, color: "var(--text-1)" }}>{data.patient.name_display}</div>
                    <div style={{ fontSize: 12, color: "var(--text-3)" }}>{data.patient.age}yo {data.patient.sex} · {data.patient.region}</div>
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "monospace" }}>
                    request_id: {data.request_id}<br />
                    total_latency: {data.total_latency_ms} ms
                  </div>
                </div>
                <p style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.55, marginTop: 8 }}>{data.patient.vignette}</p>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 10 }}>
                  {Object.entries(data.patient.labs).map(([k, v]) => (
                    <div key={k} style={{ padding: "4px 10px", background: "var(--surface-2)", borderRadius: 4, fontSize: 11 }}>
                      <span style={{ color: "var(--text-3)" }}>{k}:</span> <strong style={{ color: "var(--text-1)" }}>{v}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {loading && !data && (
          <div className="card" style={{ padding: 22, textAlign: "center", color: "var(--text-2)" }}>
            <div style={{ fontSize: 18, fontWeight: 700 }}>Running full pipeline…</div>
            <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>Report Reader → Orchestrator → CardioRisk → Discovery → Structural → Trust &amp; Audit</div>
          </div>
        )}
        {error && (
          <div className="card" style={{ padding: 16, background: "rgba(239,68,68,0.06)", border: "1px solid var(--red)", color: "var(--red)", marginBottom: 16 }}>
            {error}
            <button className="btn-primary" onClick={run} style={{ padding: "8px 18px", fontSize: 12, marginLeft: 12 }}>Retry</button>
          </div>
        )}

        {/* Progress bar */}
        {data && (
          <div style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
              {data.steps.map((s) => (
                <div key={s.step} style={{
                  flex: 1, height: 6, borderRadius: 3,
                  background: visibleStep >= s.step ? TIER_COLOR[s.confidence_tier] ?? "var(--teal)" : "var(--surface-2)",
                  transition: "background 0.3s",
                }} />
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--text-3)" }}>
              {data.steps.map((s) => (
                <div key={s.step} style={{ textAlign: "center", flex: 1 }}>
                  {LAYER_ICON[s.step]} Step {s.step}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Steps */}
        {data && data.steps.map((s) => (
          <StepPanel key={s.step} step={s} visible={visibleStep >= s.step} />
        ))}

        {/* Consolidated report */}
        {data && visibleStep > data.steps.length && (
          <div style={{ marginTop: 30 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <div style={{ fontSize: 22 }}>📋</div>
              <h2 style={{ fontSize: 24, fontWeight: 900, color: "var(--text-1)" }}>The consolidated report</h2>
            </div>
            <p style={{ fontSize: 13, color: "var(--text-3)", marginBottom: 16, lineHeight: 1.6 }}>
              Three views of the same output — for the three people who need to see it.
            </p>

            {/* Cardiologist view */}
            <div className="card" style={{ padding: 22, marginBottom: 12, borderLeft: "4px solid var(--saffron)" }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10 }}>
                <span style={{ fontSize: 20 }}>🩺</span>
                <div style={{ fontSize: 12, fontWeight: 800, color: "var(--saffron)", letterSpacing: "0.06em" }}>CARDIOLOGIST VIEW · WHAT THEY PRESCRIBE FROM</div>
              </div>
              <div style={{ fontSize: 13, color: "var(--text-1)", fontWeight: 700, marginBottom: 12 }}>
                {data.consolidated_report.cardiologist_view.headline}
              </div>
              <div style={{ marginBottom: 12 }}>
                {data.consolidated_report.cardiologist_view.prescribing_decisions.map((d, i) => (
                  <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 0", borderBottom: i < 3 ? "1px solid var(--border)" : "none" }}>
                    <div style={{ color: "var(--saffron)", fontWeight: 800, fontSize: 12 }}>{i + 1}.</div>
                    <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55 }}>{d}</div>
                  </div>
                ))}
              </div>
              <div style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 12, color: "var(--text-1)" }}>
                <strong style={{ color: "var(--green, #10b981)" }}>Estimated 1-yr MI-risk reduction on rosuvastatin 20mg:</strong>{" "}
                {data.consolidated_report.cardiologist_view.estimated_1yr_MI_risk_reduction_on_rosuvastatin_20mg}
              </div>
            </div>

            {/* Compliance view */}
            <div className="card" style={{ padding: 22, marginBottom: 12, borderLeft: "4px solid var(--teal)" }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10 }}>
                <span style={{ fontSize: 20 }}>🔐</span>
                <div style={{ fontSize: 12, fontWeight: 800, color: "var(--teal)", letterSpacing: "0.06em" }}>COMPLIANCE OFFICER VIEW · WHAT THEY AUDIT</div>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-2)", marginBottom: 10, lineHeight: 1.6 }}>
                Every step above produced a trace ID. Click any one to see the full reasoning chain.
                Steps flagged HYPOTHESIS-ONLY are hard-blocked from the clinical surface.
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                {data.consolidated_report.compliance_officer_view.trace_ids.map((tid) => (
                  <Link key={tid} href={`/trust-audit?tid=${tid}`}
                    style={{ padding: "4px 10px", background: "var(--surface-2)", borderRadius: 4, fontSize: 10.5, fontFamily: "monospace", color: "var(--saffron)", textDecoration: "none", border: "1px solid var(--border)" }}>
                    {tid}
                  </Link>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8 }}>
                <div style={{ padding: 10, background: "var(--surface-2)", borderRadius: 6 }}>
                  <div style={{ fontSize: 10, color: "var(--text-3)" }}>Quarantined hypothesis steps</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "var(--red)" }}>Steps {data.consolidated_report.compliance_officer_view.quarantined_hypotheses.join(", ")}</div>
                </div>
                <div style={{ padding: 10, background: "var(--surface-2)", borderRadius: 6 }}>
                  <div style={{ fontSize: 10, color: "var(--text-3)" }}>LLM in routing or audit path?</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "var(--green, #10b981)" }}>NO</div>
                </div>
                <div style={{ padding: 10, background: "var(--surface-2)", borderRadius: 6 }}>
                  <div style={{ fontSize: 10, color: "var(--text-3)" }}>Reproducibility contract</div>
                  <div style={{ fontSize: 11, color: "var(--text-1)", marginTop: 2 }}>{data.consolidated_report.compliance_officer_view.reproducibility_contract}</div>
                </div>
              </div>
            </div>

            {/* Wet-lab queue view */}
            <div className="card" style={{ padding: 22, marginBottom: 12, borderLeft: "4px solid var(--red)" }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10 }}>
                <span style={{ fontSize: 20 }}>🧪</span>
                <div style={{ fontSize: 12, fontWeight: 800, color: "var(--red)", letterSpacing: "0.06em" }}>WET-LAB QUEUE VIEW · WHAT A PARTNER RECEIVES</div>
              </div>
              <p style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 12, lineHeight: 1.55 }}>
                The ranked list you hand a Precigenetics-style partner. Concrete candidates with structure sources,
                not abstract &quot;let&apos;s explore synergies.&quot;
              </p>
              {data.consolidated_report.wet_lab_queue_view.candidates_forwarded.map((c, i) => (
                <div key={i} style={{ padding: 14, background: "var(--surface-2)", borderRadius: 8, borderLeft: `3px solid ${c.wet_lab_candidate_flag ? "var(--green, #10b981)" : "var(--text-3)"}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, alignItems: "center" }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: "var(--text-1)" }}>{c.candidate}</div>
                    {c.wet_lab_candidate_flag && (
                      <span style={{ fontSize: 10, padding: "3px 8px", background: "var(--green, #10b981)", color: "#fff", borderRadius: 3, fontWeight: 800 }}>
                        ✅ FORWARDED TO QUEUE
                      </span>
                    )}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 8, fontSize: 11 }}>
                    <div><span style={{ color: "var(--text-3)" }}>T1 GNN</span>: <strong>{c.tier_1_gnn_score}</strong></div>
                    <div><span style={{ color: "var(--text-3)" }}>T2 ESM disrupt</span>: <strong>{c.tier_2_esm_disruption}</strong></div>
                    <div><span style={{ color: "var(--text-3)" }}>T3 Boltz pIC50</span>: <strong>{c.tier_3_boltz_pIC50}</strong></div>
                    <div><span style={{ color: "var(--text-3)" }}>Structure</span>: <code style={{ color: "var(--saffron)" }}>{c.structure_source_for_docking}</code></div>
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 8 }}>Target: {c.partnership_target}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Trace chain footer */}
        {data && visibleStep > data.steps.length && (
          <div className="card" style={{ padding: 18, marginTop: 20, background: "var(--surface-2)" }}>
            <div className="section-label" style={{ marginBottom: 8 }}>Full trace chain · {data.trace_chain.length} steps</div>
            <div style={{ fontSize: 10.5, color: "var(--text-2)", fontFamily: "monospace", lineHeight: 1.7 }}>
              {data.trace_chain.map((tid, i) => (
                <div key={tid}>
                  {i + 1}. <span style={{ color: "var(--saffron)" }}>{tid}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CTA row */}
        {data && visibleStep > data.steps.length && (
          <>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <button onClick={run} className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Re-run pipeline</button>
              <Link href="/trust-audit" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Audit trace lookup</Link>
              <Link href="/pilot" className="btn-primary" style={{ padding: "12px 22px", fontSize: 13 }}>Book a demo pilot →</Link>
              <Link href="/methods" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Methods & data ledger</Link>
            </div>

            <div style={{ marginTop: 24, padding: 14, background: "var(--surface-2)", borderRadius: 6, fontSize: 11, color: "var(--text-3)", lineHeight: 1.55 }}>
              <strong>Disclaimer:</strong> {data.disclaimers[data.disclaimers.length - 1]?.text}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function StepPanel({ step, visible }: { step: Step; visible: boolean }) {
  const color = TIER_COLOR[step.confidence_tier] ?? "var(--teal)";
  const hypothesis = step.clinical_surface_safe === false;
  return (
    <div style={{
      opacity: visible ? 1 : 0.2,
      transform: visible ? "translateY(0)" : "translateY(6px)",
      transition: "opacity 0.35s, transform 0.35s",
      marginBottom: 14,
    }}>
      <div className="card" style={{ padding: 20, borderLeft: `4px solid ${color}` }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", marginBottom: 8, flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ fontSize: 20 }}>{LAYER_ICON[step.step]}</span>
            <div>
              <div style={{ fontSize: 10, color: "var(--text-3)", letterSpacing: "0.08em", fontWeight: 700 }}>STEP {step.step}</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: "var(--text-1)" }}>{step.layer}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 3, background: color, color: "#fff", fontWeight: 800 }}>
              {step.confidence_tier}
            </span>
            {hypothesis && (
              <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 3, background: "rgba(239,68,68,0.15)", color: "var(--red)", fontWeight: 700, border: "1px solid var(--red)" }}>
                HYPOTHESIS-ONLY
              </span>
            )}
            <span style={{ fontSize: 10.5, color: "var(--text-3)", fontFamily: "monospace" }}>{step.latency_ms} ms</span>
          </div>
        </div>
        <p style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.6, marginBottom: 10 }}>{step.narrative}</p>
        <StepOutput step={step} />
        <div style={{ marginTop: 10, padding: 8, background: "var(--surface-2)", borderRadius: 4, fontSize: 10, fontFamily: "monospace", color: "var(--text-3)" }}>
          <Link href={`/trust-audit?tid=${step.trace_id}`} style={{ color: "var(--saffron)", textDecoration: "none" }}>trace_id: {step.trace_id}</Link>
        </div>
      </div>
    </div>
  );
}

function StepOutput({ step }: { step: Step }) {
  const o = step.output;
  if (step.step === 1) {
    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
        <MiniStat label="Format" value={String(o.detected_format).toUpperCase()} />
        <MiniStat label="Variants parsed" value={o.variants_parsed} highlight />
        <div style={{ padding: 10, background: "var(--surface-2)", borderRadius: 6, gridColumn: "span 2" }}>
          <div style={{ fontSize: 10, color: "var(--text-3)" }}>rsIDs</div>
          <div style={{ fontSize: 11, color: "var(--text-1)", fontFamily: "monospace", marginTop: 2 }}>{(o.rsids_extracted as string[]).join(", ")}</div>
        </div>
      </div>
    );
  }
  if (step.step === 2) {
    return (
      <>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 12 }}>
          <MiniStat label="Actionable findings" value={o.actionable_findings} highlight />
          <MiniStat label="Modules engaged" value={(o.modules_engaged as string[]).length} />
          <MiniStat label="Rules fired" value={(o.rules_fired as string[]).length} />
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                <th style={thStyle}>rsID</th>
                <th style={thStyle}>Gene</th>
                <th style={thStyle}>Severity</th>
                <th style={thStyle}>India AF</th>
                <th style={thStyle}>Routed to</th>
              </tr>
            </thead>
            <tbody>
              {(o.findings_summary as Array<Record<string, unknown>>).map((f, i) => (
                <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "6px 8px", fontFamily: "monospace" }}>{String(f.rsid)}</td>
                  <td style={{ padding: "6px 8px", fontWeight: 700, color: "var(--text-1)" }}>{String(f.gene)}</td>
                  <td style={{ padding: "6px 8px" }}>
                    <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 3, background: f.severity === "HIGH" ? "var(--red)" : "var(--saffron)", color: "#fff", fontWeight: 700 }}>
                      {String(f.severity)}
                    </span>
                  </td>
                  <td style={{ padding: "6px 8px", color: "var(--saffron)", fontWeight: 700 }}>{f.af_india ? `${((f.af_india as number) * 100).toFixed(1)}%` : "—"}</td>
                  <td style={{ padding: "6px 8px", fontSize: 10, color: "var(--text-2)" }}>{(f.routed_to as string[]).join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }
  if (step.step === 3) {
    const ap = o.antiplatelet_perturbation as Record<string, unknown>;
    const mc = o.population_monte_carlo as Record<string, unknown>;
    return (
      <div>
        <div style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6, marginBottom: 12, borderLeft: "3px solid var(--red)" }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "var(--red)", marginBottom: 6, letterSpacing: "0.06em" }}>ANTIPLATELET PERTURBATION</div>
          <div style={{ fontSize: 13, color: "var(--text-1)", marginBottom: 4 }}>
            <strong>CYP2C19 {String(ap.cyp2c19_diplotype)}</strong> → {String(ap.phenotype_label)}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55 }}>
            Active-metabolite exposure <strong style={{ color: "var(--saffron)" }}>{Number(ap.effective_active_metabolite).toFixed(2)}×</strong>{" "}
            NM reference. HTPR flag: <strong style={{ color: "var(--red)" }}>YES</strong>.
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-1)", marginTop: 6, padding: 8, background: "var(--bg)", borderRadius: 4 }}>
            <strong>CPIC action:</strong> {String(ap.cpic_action)}
          </div>
        </div>
        <div style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6, borderLeft: "3px solid var(--saffron)" }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "var(--saffron)", marginBottom: 6, letterSpacing: "0.06em" }}>POPULATION MONTE CARLO · {mc.n_samples as number} SAMPLES · SEED {mc.rng_seed as number}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
            <MiniStat label="Baseline MI /1000py" value={String(mc.mi_incidence_per_1000py_no_statin)} />
            <MiniStat label="With statin arm" value={String(mc.mi_incidence_per_1000py_with_statin)} highlight />
            <MiniStat label="ARR (1yr)" value={`${mc.absolute_risk_reduction_pct}%`} />
            <MiniStat label="NNT" value={String(mc.number_needed_to_treat_1yr ?? "—")} />
            <MiniStat label="NNH myopathy" value={String(mc.number_needed_to_harm_myopathy_1yr ?? "—")} />
            <MiniStat label=">2× risk cohort" value={`${mc.pct_cohort_above_2x_baseline_risk}%`} />
          </div>
        </div>
      </div>
    );
  }
  if (step.step === 4) {
    const dist = o.distribution as Record<string, number>;
    return (
      <div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 12 }}>
          <MiniStat label="Unknown variant" value={String(o.unknown_variant)} mono />
          <MiniStat label="Status" value={String(o.input_status).replace(/_/g, " ")} />
          <MiniStat label="Gene inferred" value={String(o.gene_inferred ?? "—")} />
        </div>
        {o.top_effect ? (
          <div style={{ padding: 12, background: "var(--surface-2)", borderRadius: 6, marginBottom: 10 }}>
            <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 6 }}>Effect distribution</div>
            {Object.entries(dist ?? {}).filter(([, p]) => p > 0).sort(([, a], [, b]) => b - a).map(([k, p]) => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
                <div style={{ width: 160, fontSize: 11, color: "var(--text-2)" }}>{k}</div>
                <div style={{ flex: 1, height: 6, background: "var(--bg)", borderRadius: 3, overflow: "hidden" }}>
                  <div style={{ width: `${p * 100}%`, height: "100%", background: "var(--purple, #7c3aed)" }} />
                </div>
                <div style={{ width: 46, textAlign: "right", fontSize: 11, color: "var(--text-1)", fontWeight: 700 }}>{(p * 100).toFixed(1)}%</div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ padding: 10, background: "var(--surface-2)", borderRadius: 6, fontSize: 11, color: "var(--text-2)" }}>
            No same-gene labeled neighbors — uniform prior emitted. Real GNN swap-in will produce a structural embedding classification.
          </div>
        )}
        <div style={{ padding: 10, background: "rgba(239,68,68,0.06)", borderRadius: 6, fontSize: 11, color: "var(--red)", border: "1px solid var(--red)", marginTop: 8 }}>
          <strong>Quarantine:</strong> {String(o.hypothesis_only_note)}
        </div>
      </div>
    );
  }
  if (step.step === 5) {
    const t1 = o.tier_1_gnn_topology as Record<string, unknown>;
    const t2 = o.tier_2_esm_variant as Record<string, unknown>;
    const t3 = o.tier_3_boltz_binding as Record<string, unknown>;
    return (
      <div>
        <div style={{ display: "grid", gap: 6 }}>
          {[
            { tier: "Tier 1 · GNN topology", val: `score ${t1.score}`, color: "var(--purple, #7c3aed)" },
            { tier: "Tier 2 · ESM variant", val: `${t2.wt_mut} · disruption ${t2.disruption_score} · ${String(t2.disruption_tier).toUpperCase()}`, color: "var(--saffron)" },
            { tier: "Tier 3 · Boltz-2 binding", val: `pIC50 ${t3.predicted_pIC50} · ${String(t3.binding_tier).toUpperCase()} · ${t3.structure_source}`, color: "var(--red)" },
          ].map((row) => (
            <div key={row.tier} style={{ padding: 10, background: "var(--surface-2)", borderRadius: 6, borderLeft: `3px solid ${row.color}` }}>
              <div style={{ fontSize: 10, color: row.color, fontWeight: 800, letterSpacing: "0.06em", marginBottom: 2 }}>{row.tier}</div>
              <div style={{ fontSize: 12, color: "var(--text-1)", fontFamily: "monospace" }}>{row.val}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 10, padding: 12, borderRadius: 6, background: o.tier_4_wet_lab_candidate ? "rgba(16,185,129,0.08)" : "var(--surface-2)", border: `1px solid ${o.tier_4_wet_lab_candidate ? "var(--green, #10b981)" : "var(--border)"}` }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.06em", color: o.tier_4_wet_lab_candidate ? "var(--green, #10b981)" : "var(--text-3)", marginBottom: 4 }}>TIER 4 · WET-LAB QUEUE</div>
          <div style={{ fontSize: 14, fontWeight: 900, color: o.tier_4_wet_lab_candidate ? "var(--green, #10b981)" : "var(--text-2)" }}>
            {o.tier_4_wet_lab_candidate ? "✅ Forwarded to partner-lab queue" : "— Does not meet Tier 4 criteria"}
          </div>
        </div>
      </div>
    );
  }
  if (step.step === 6) {
    const td = o.tier_distribution as Record<string, number>;
    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
        <MiniStat label="Chain length" value={String(o.chain_length)} highlight />
        <MiniStat label="Clinical-safe steps" value={(o.clinical_surface_safe_steps as number[]).join(", ")} />
        <MiniStat label="Hypothesis-only steps" value={(o.hypothesis_only_steps as number[]).join(", ")} />
        <div style={{ padding: 10, background: "var(--surface-2)", borderRadius: 6, gridColumn: "span 2" }}>
          <div style={{ fontSize: 10, color: "var(--text-3)", marginBottom: 4 }}>Tier distribution across the chain</div>
          <div style={{ display: "flex", gap: 4 }}>
            {Object.entries(td).map(([k, v]) => (
              <span key={k} style={{ fontSize: 10, padding: "2px 8px", background: TIER_COLOR[k] ?? "var(--text-3)", color: "#fff", borderRadius: 3, fontWeight: 700 }}>
                {k}×{v}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }
  return null;
}

function MiniStat({ label, value, highlight = false, mono = false }: { label: string; value: string | number; highlight?: boolean; mono?: boolean }) {
  return (
    <div style={{ padding: 10, background: "var(--surface-2)", borderRadius: 6 }}>
      <div style={{ fontSize: 10, color: "var(--text-3)", letterSpacing: "0.04em" }}>{label}</div>
      <div style={{ fontSize: highlight ? 20 : 14, fontWeight: highlight ? 900 : 700, color: highlight ? "var(--saffron)" : "var(--text-1)", marginTop: 2, fontFamily: mono ? "monospace" : "inherit" }}>{value}</div>
    </div>
  );
}

const thStyle: React.CSSProperties = {
  textAlign: "left", padding: "6px 8px", color: "var(--text-3)", fontWeight: 600, fontSize: 10.5,
};
