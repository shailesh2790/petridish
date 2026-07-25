"use client";

import Link from "next/link";
import { useState } from "react";

// /cardiorisk - CardioRisk India: the Simulation Module instantiated for
// Indian cardiovascular risk. Four live perturbation engines + Monte Carlo
// population sim + directional immune scenario. Same auditability contract
// as sister modules (no LLM in the simulation core; every number traces to
// a curated table entry in api/cardiorisk.py).

type Tab = "antiplatelet" | "statin" | "warfarin" | "population" | "lpa" | "immune";

const TABS: { id: Tab; label: string; engine: string }[] = [
  { id: "antiplatelet", label: "Antiplatelet",       engine: "Perturbation" },
  { id: "statin",       label: "Statin myopathy",    engine: "Perturbation" },
  { id: "warfarin",     label: "Warfarin dose",      engine: "Perturbation (IWPC)" },
  { id: "population",   label: "Population MI risk", engine: "Monte Carlo" },
  { id: "lpa",          label: "Lp(a) flag",         engine: "Rule flag" },
  { id: "immune",       label: "SINAM (statin-immune)", engine: "Immune scenario · directional only" },
];

export default function CardioRiskPage() {
  const [tab, setTab] = useState<Tab>("antiplatelet");

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 26 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-red">CardioRisk India</span>
            <span className="badge badge-saffron">Simulation Module · Phase 1 live</span>
            <span className="badge badge-teal">Deterministic · No LLM in core · Reproducible on rng_seed</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 14 }}>
            Indians present with MI a decade earlier than the West.{" "}
            <span className="gradient-text-india">CardioRisk India models the cardiac risk Indian patients actually die from.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 900 }}>
            Six simulation engines wired against Indian-frequency-weighted CPIC tables:
            clopidogrel active-metabolite response (CYP2C19), statin myopathy (SLCO1B1),
            IWPC warfarin dosing (CYP2C9 × VKORC1), Lp(a) test-recommendation, Monte-Carlo
            Indian-cohort MI-risk distribution, and directional SINAM scenario (HLA-DRB1*11:01).
            Every number traces to a curated table entry — auditable at{" "}
            <Link href="/api/cardiorisk/factors" style={{ color: "var(--saffron)" }}>/api/cardiorisk/factors</Link>.
          </p>
        </div>

        {/* Killer stats strip */}
        <div className="card" style={{ padding: 18, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 10 }}>The India gap in one glance</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
            {[
              { n: "~10 yr", t: "earlier MI onset vs West (mean ~50yo, CADI-Kerala / CREATE)" },
              { n: "23%",    t: "CYP2C19*2 in Indians — clopidogrel non-response after PCI" },
              { n: "18%",    t: "NUDT15 c.415C>T — pediatric leukemia dose-critical" },
              { n: "~25%",   t: "Indians with Lp(a) >50 mg/dL, systematically under-tested" },
              { n: "68%",    t: "CYP3A5 *3/*3 — post-transplant tacrolimus dose gap" },
            ].map((s) => (
              <div key={s.n} style={{ padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                <div style={{ fontSize: 22, fontWeight: 900, color: "var(--red)" }}>{s.n}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-2)", marginTop: 4, lineHeight: 1.5 }}>{s.t}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 10 }}>
            Frequencies: PGX_RULES (IndiGen + published Indian cohort literature). Some numbers carry{" "}
            <code style={{ color: "var(--saffron)" }}>verification_required=true</code> — see{" "}
            <Link href="/methods" style={{ color: "var(--saffron)" }}>/methods</Link>.
          </div>
        </div>

        {/* Engine tabs */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                padding: "8px 14px", fontSize: 12.5, fontWeight: 700,
                background: tab === t.id ? "var(--red)" : "var(--surface-2)",
                color: tab === t.id ? "#fff" : "var(--text-2)",
                border: `1px solid ${tab === t.id ? "var(--red)" : "var(--border)"}`,
                borderRadius: 6, cursor: "pointer",
              }}
            >
              {t.label}
              <span style={{ fontSize: 10, marginLeft: 8, opacity: 0.7 }}>{t.engine}</span>
            </button>
          ))}
        </div>

        {tab === "antiplatelet" && <AntiplateletPanel />}
        {tab === "statin"       && <StatinPanel />}
        {tab === "warfarin"     && <WarfarinPanel />}
        {tab === "population"   && <PopulationPanel />}
        {tab === "lpa"          && <LpaPanel />}
        {tab === "immune"       && <ImmunePanel />}

        {/* CTA row */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 30 }}>
          <Link href="/pilot" className="btn-primary" style={{ padding: "12px 22px", fontSize: 13 }}>Pilot with a cardiac lab →</Link>
          <Link href="/orchestrator" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>See the orchestration layer</Link>
          <Link href="/methods" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Methods & data ledger</Link>
          <Link href="/api/cardiorisk/factors" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 13 }}>Raw factor tables (JSON) →</Link>
        </div>
      </div>
    </main>
  );
}

// ─── Shared bits ────────────────────────────────────────────────────────────

function EngineHeader({ title, engine, hint }: { title: string; engine: string; hint: string }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 6, alignItems: "center" }}>
        <span style={{ fontSize: 14, fontWeight: 800, color: "var(--text-1)" }}>{title}</span>
        <span style={{ fontSize: 10, padding: "2px 6px", background: "var(--surface-2)", color: "var(--text-3)", borderRadius: 3, fontWeight: 700, letterSpacing: "0.06em" }}>{engine.toUpperCase()}</span>
      </div>
      <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.6 }}>{hint}</div>
    </div>
  );
}

function Row({ label, value, mono = false }: { label: string; value: string | number | boolean | null | undefined; mono?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--border)", fontSize: 12.5 }}>
      <span style={{ color: "var(--text-3)" }}>{label}</span>
      <span style={{ color: "var(--text-1)", fontWeight: 600, fontFamily: mono ? "monospace" : "inherit" }}>{value === null || value === undefined ? "—" : String(value)}</span>
    </div>
  );
}

function ResultCard({ children }: { children: React.ReactNode }) {
  return <div className="card" style={{ padding: 18, marginTop: 16 }}>{children}</div>;
}

function VerificationChip({ required }: { required?: boolean }) {
  if (!required) return null;
  return (
    <span style={{ fontSize: 10, padding: "2px 6px", background: "var(--saffron-dim)", color: "var(--saffron)", borderRadius: 3, fontWeight: 700, marginLeft: 6 }}>
      verification_required
    </span>
  );
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.detail || d.error || `Error ${r.status}`);
  return d as T;
}

// ─── Antiplatelet ───────────────────────────────────────────────────────────

function AntiplateletPanel() {
  const [a, setA] = useState("*2");
  const [b, setB] = useState("*1");
  const [ppi, setPpi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, unknown> | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try { setOut(await post("/api/cardiorisk/antiplatelet", { cyp2c19_star_a: a, cyp2c19_star_b: b, on_ppi_omeprazole_esomeprazole: ppi })); }
    catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };

  return (
    <div className="card" style={{ padding: 22 }}>
      <EngineHeader title="CYP2C19 → clopidogrel active-metabolite" engine="Perturbation"
        hint="Given a CYP2C19 diplotype, resolve phenotype, apply CPIC 2022 activity factor to baseline active-metabolite exposure. HTPR-flag intermediate/poor metabolizers, recommend prasugrel/ticagrelor per CPIC." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>CYP2C19 allele A
          <select value={a} onChange={(e) => setA(e.target.value)} style={selectStyle}>
            <option>*1</option><option>*2</option><option>*17</option>
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>CYP2C19 allele B
          <select value={b} onChange={(e) => setB(e.target.value)} style={selectStyle}>
            <option>*1</option><option>*2</option><option>*17</option>
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6, marginTop: 18 }}>
          <input type="checkbox" checked={ppi} onChange={(e) => setPpi(e.target.checked)} />
          On omeprazole / esomeprazole
        </label>
      </div>
      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px" }}>
        {loading ? "Running…" : "Run perturbation →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}
      {out && (
        <ResultCard>
          <Row label="Resolved diplotype" value={String(out.resolved_diplotype)} mono />
          <Row label="Phenotype" value={`${out.phenotype_code} (${out.phenotype_label})`} />
          <Row label="Activity factor" value={String(out.activity_factor)} />
          <Row label="Effective active-metabolite exposure" value={`${out.effective_active_metabolite_activity}× NM reference`} />
          <Row label="HTPR flag" value={out.htpr_flag ? "YES" : "no"} />
          <Row label="PPI amplification" value={out.ppi_amplification ? "YES" : "no"} />
          <Row label="Recommended agent" value={String(out.recommended_agent)} />
          <div style={{ marginTop: 12, padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 12.5, color: "var(--text-1)", lineHeight: 1.55 }}>
            <strong>CPIC action:</strong> {String(out.cpic_action)}
            <VerificationChip required={Boolean(out.verification_required)} />
          </div>
          <div style={{ marginTop: 10, fontSize: 11, color: "var(--text-3)", fontFamily: "monospace" }}>
            request_id: {String(out.request_id)} · latency: {String(out.latency_ms)} ms
          </div>
        </ResultCard>
      )}
    </div>
  );
}

// ─── Statin ────────────────────────────────────────────────────────────────

function StatinPanel() {
  const [statin, setStatin] = useState("simvastatin");
  const [dose, setDose] = useState(40);
  const [gt, setGt] = useState("TC");
  const [amiod, setAmiod] = useState(false);
  const [gem, setGem] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, unknown> | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      setOut(await post("/api/cardiorisk/statin_myopathy", {
        statin, dose_mg_daily: dose, slco1b1_genotype: gt,
        concomitant_amiodarone: amiod, concomitant_gemfibrozil: gem,
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };

  return (
    <div className="card" style={{ padding: 22 }}>
      <EngineHeader title="SLCO1B1 × statin × dose → myopathy risk"
        engine="Perturbation"
        hint="rs4149056 CC/TC/TT drives OATP1B1-mediated statin exposure. Multiplies statin-class baseline myopathy rate by CPIC AUC / OR factor, then by drug-interaction multiplier (amiodarone, gemfibrozil)." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Statin
          <select value={statin} onChange={(e) => setStatin(e.target.value)} style={selectStyle}>
            <option>simvastatin</option><option>atorvastatin</option><option>rosuvastatin</option><option>pravastatin</option>
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Dose (mg/day)
          <input type="number" value={dose} onChange={(e) => setDose(Number(e.target.value))} style={inputStyle} />
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>SLCO1B1 rs4149056
          <select value={gt} onChange={(e) => setGt(e.target.value)} style={selectStyle}>
            <option value="CC">CC (reference)</option>
            <option value="TC">TC (het)</option>
            <option value="TT">TT (risk homozygote)</option>
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6, marginTop: 18 }}>
          <input type="checkbox" checked={amiod} onChange={(e) => setAmiod(e.target.checked)} /> Amiodarone
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6, marginTop: 18 }}>
          <input type="checkbox" checked={gem} onChange={(e) => setGem(e.target.checked)} /> Gemfibrozil
        </label>
      </div>
      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px" }}>
        {loading ? "Running…" : "Run perturbation →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}
      {out && (
        <ResultCard>
          <Row label="SLCO1B1 genotype" value={String(out.slco1b1_genotype_label)} />
          <Row label="Systemic AUC multiplier" value={`${out.systemic_exposure_auc_multiplier}×`} />
          <Row label="Myopathy OR multiplier" value={`${out.myopathy_odds_ratio_multiplier}×`} />
          <Row label="Baseline myopathy rate" value={`${out.baseline_myopathy_pct_per_year}% / year`} />
          <Row label="Adjusted myopathy rate" value={`${out.adjusted_myopathy_pct_per_year}% / year`} />
          <Row label="Interaction multiplier" value={`${out.interaction_multiplier_applied}×`} />
          <div style={{ marginTop: 12, padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 12.5, color: "var(--text-1)", lineHeight: 1.55 }}>
            <strong>CPIC action:</strong> {String(out.cpic_action)}
            <VerificationChip required={Boolean(out.verification_required)} />
          </div>
        </ResultCard>
      )}
    </div>
  );
}

// ─── Warfarin ───────────────────────────────────────────────────────────────

function WarfarinPanel() {
  const [age, setAge] = useState(55);
  const [height, setHeight] = useState(165);
  const [weight, setWeight] = useState(70);
  const [c9a, setC9a] = useState("*1");
  const [c9b, setC9b] = useState("*3");
  const [vkorc, setVkorc] = useState("GA");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, unknown> | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      setOut(await post("/api/cardiorisk/warfarin_dose", {
        age_years: age, height_cm: height, weight_kg: weight,
        cyp2c9_star_a: c9a, cyp2c9_star_b: c9b, vkorc1_1639: vkorc,
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };

  return (
    <div className="card" style={{ padding: 22 }}>
      <EngineHeader title="IWPC warfarin pharmacogenetic dose"
        engine="Perturbation (IWPC 2009)"
        hint="Deterministic IWPC equation. Age × height × weight × CYP2C9 diplotype × VKORC1 -1639G>A → weekly-dose estimate. India-specific coefficient refit flagged verification_required — treat as first cut for the ordering cardiologist, not final." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Age (yr)
          <input type="number" value={age} onChange={(e) => setAge(Number(e.target.value))} style={inputStyle} />
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Height (cm)
          <input type="number" value={height} onChange={(e) => setHeight(Number(e.target.value))} style={inputStyle} />
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Weight (kg)
          <input type="number" value={weight} onChange={(e) => setWeight(Number(e.target.value))} style={inputStyle} />
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>CYP2C9 A
          <select value={c9a} onChange={(e) => setC9a(e.target.value)} style={selectStyle}>
            <option>*1</option><option>*2</option><option>*3</option>
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>CYP2C9 B
          <select value={c9b} onChange={(e) => setC9b(e.target.value)} style={selectStyle}>
            <option>*1</option><option>*2</option><option>*3</option>
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>VKORC1 -1639
          <select value={vkorc} onChange={(e) => setVkorc(e.target.value)} style={selectStyle}>
            <option>GG</option><option>GA</option><option>AA</option>
          </select>
        </label>
      </div>
      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px" }}>
        {loading ? "Running…" : "Compute IWPC dose →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}
      {out && (
        <ResultCard>
          <Row label="Predicted weekly dose" value={`${out.predicted_weekly_dose_mg} mg`} />
          <Row label="Predicted daily dose"  value={`${out.predicted_daily_dose_mg} mg`} />
          <Row label="Sensitivity tier"       value={String(out.sensitivity_tier)} />
          <div style={{ marginTop: 12, padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 12.5, color: "var(--text-1)", lineHeight: 1.55 }}>
            <strong>Starting regimen:</strong> {String(out.starting_regimen_note)}
            <VerificationChip required={Boolean(out.india_refit_verification_required)} />
          </div>
        </ResultCard>
      )}
    </div>
  );
}

// ─── Population MC ─────────────────────────────────────────────────────────

function PopulationPanel() {
  const [region, setRegion] = useState("urban");
  const [sex, setSex] = useState("male");
  const [age, setAge] = useState("50_59");
  const [n, setN] = useState(10000);
  const [statin, setStatin] = useState("");
  const [statinDose, setStatinDose] = useState(40);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, unknown> | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      const body: Record<string, unknown> = { region, sex, age_band: age, n_samples: n };
      if (statin) { body.proposed_statin = statin; body.proposed_statin_dose = statinDose; }
      setOut(await post("/api/cardiorisk/population_mi", body));
    } catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };

  const sim = out?.simulation as Record<string, unknown> | undefined;
  const arm = out?.statin_arm_trade_off as Record<string, unknown> | undefined;
  const pct = sim?.percentiles_annual_p_per_1000py as Record<string, number> | undefined;

  return (
    <div className="card" style={{ padding: 22 }}>
      <EngineHeader title="Monte Carlo Indian-cohort MI-risk distribution"
        engine="Monte Carlo · rng_seed reproducible"
        hint="Samples N virtual patients from Indian allele frequencies (9p21 rs10757278, LPA rs10455872, LDLR rs688, SLCO1B1 rs4149056) and INTERHEART South-Asian modifiable-factor prevalences. Optional statin arm produces a cohort-level ARR + NNT + NNH trade-off." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Region
          <select value={region} onChange={(e) => setRegion(e.target.value)} style={selectStyle}>
            <option>urban</option><option>rural</option>
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Sex
          <select value={sex} onChange={(e) => setSex(e.target.value)} style={selectStyle}>
            <option>male</option><option>female</option>
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Age band
          <select value={age} onChange={(e) => setAge(e.target.value)} style={selectStyle}>
            <option value="40_49">40–49</option><option value="50_59">50–59</option>
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>N samples
          <input type="number" value={n} onChange={(e) => setN(Number(e.target.value))} style={inputStyle} />
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>Proposed statin (optional)
          <select value={statin} onChange={(e) => setStatin(e.target.value)} style={selectStyle}>
            <option value="">— none —</option>
            <option>simvastatin</option><option>atorvastatin</option>
            <option>rosuvastatin</option><option>pravastatin</option>
          </select>
        </label>
        {statin && (
          <label style={{ fontSize: 12, color: "var(--text-3)" }}>Statin dose (mg/day)
            <input type="number" value={statinDose} onChange={(e) => setStatinDose(Number(e.target.value))} style={inputStyle} />
          </label>
        )}
      </div>
      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px" }}>
        {loading ? "Simulating…" : `Run Monte Carlo on ${n.toLocaleString()} patients →`}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}
      {out && sim && (
        <ResultCard>
          <Row label="Baseline stratum" value={String(out.baseline_stratum_key)} mono />
          <Row label="Baseline annual MI / 100k" value={String(out.baseline_annual_mi_per_100k)} />
          <Row label="Simulated cohort MI events" value={String(sim.annual_mi_events_no_statin_arm)} />
          <Row label="Baseline MI incidence per 1000 py" value={String(sim.mi_incidence_per_1000_person_years_baseline_cohort)} />
          {pct && (
            <div style={{ marginTop: 12, padding: 12, background: "var(--surface-2)", borderRadius: 6 }}>
              <div className="section-label" style={{ marginBottom: 8 }}>Per-patient annual MI-probability distribution (per 1000 py)</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(80px, 1fr))", gap: 6, fontSize: 11.5 }}>
                {["p10", "p25", "p50", "p75", "p90", "p95", "p99"].map((k) => (
                  <div key={k} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>{k}</div>
                    <div style={{ fontWeight: 800, color: "var(--red)" }}>{pct[k]}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {arm && (
            <div style={{ marginTop: 12, padding: 12, background: "var(--surface-2)", borderRadius: 6 }}>
              <div className="section-label" style={{ marginBottom: 6 }}>Statin arm trade-off</div>
              <Row label="Absolute risk reduction" value={`${arm.absolute_risk_reduction_pct}%`} />
              <Row label="Number needed to treat (1 yr)" value={String(arm.number_needed_to_treat_1yr)} />
              <Row label="Number needed to harm (myopathy, 1 yr)" value={String(arm.number_needed_to_harm_myopathy_1yr)} />
            </div>
          )}
        </ResultCard>
      )}
    </div>
  );
}

// ─── Lp(a) ─────────────────────────────────────────────────────────────────

function LpaPanel() {
  const [fh, setFh] = useState(true);
  const [rec, setRec] = useState(false);
  const [ldl, setLdl] = useState(160);
  const [sa, setSa] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, unknown> | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      setOut(await post("/api/cardiorisk/lpa_flag", {
        family_history_premature_cad: fh, recurrent_ascvd: rec,
        ldl_c_mg_dl: ldl, ethnic_south_asian: sa,
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };

  return (
    <div className="card" style={{ padding: 22 }}>
      <EngineHeader title="Lp(a) test-recommendation flag"
        engine="Rule flag (AHA 2021 + ESC 2019 + India cohort priors)"
        hint="Deterministic guideline flag. ~25% of Indian adults have Lp(a) >50 mg/dL and it is systematically under-tested; a one-time measurement changes prevention strategy in high-risk carriers." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6 }}>
          <input type="checkbox" checked={fh} onChange={(e) => setFh(e.target.checked)} /> Family history of premature CAD
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6 }}>
          <input type="checkbox" checked={rec} onChange={(e) => setRec(e.target.checked)} /> Recurrent ASCVD event
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6 }}>
          <input type="checkbox" checked={sa} onChange={(e) => setSa(e.target.checked)} /> South-Asian ancestry
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>LDL-C (mg/dL)
          <input type="number" value={ldl} onChange={(e) => setLdl(Number(e.target.value))} style={inputStyle} />
        </label>
      </div>
      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px" }}>
        {loading ? "Running…" : "Check Lp(a) recommendation →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}
      {out && (
        <ResultCard>
          <Row label="Recommend Lp(a) test?" value={out.recommend_lpa_test ? "YES" : "no"} />
          <div style={{ marginTop: 10 }}>
            <div className="section-label" style={{ marginBottom: 6 }}>Reasons</div>
            {(out.reasons as string[]).map((r, i) => (
              <div key={i} style={{ fontSize: 12.5, color: "var(--text-2)", padding: "6px 0", borderBottom: "1px solid var(--border)" }}>· {r}</div>
            ))}
          </div>
        </ResultCard>
      )}
    </div>
  );
}

// ─── Immune (SINAM) ────────────────────────────────────────────────────────

function ImmunePanel() {
  const [hla, setHla] = useState("negative");
  const [statin, setStatin] = useState(true);
  const [intol, setIntol] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, unknown> | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setOut(null);
    try {
      setOut(await post("/api/cardiorisk/immune_myopathy", {
        hla_drb1_11_01: hla, on_statin: statin, prior_statin_intolerance: intol,
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "error"); }
    finally { setLoading(false); }
  };

  return (
    <div className="card" style={{ padding: 22, borderLeft: "3px solid var(--saffron)" }}>
      <EngineHeader title="SINAM — statin-induced immune-mediated necrotizing myopathy"
        engine="Immune scenario · DIRECTIONAL ONLY"
        hint="Per PRD §3.3, this engine returns a direction (elevated / neutral / unknown) with a mandatory evidence-strength label. It NEVER emits a clinical probability. SINAM is rare (~2–3 per 100k statin users); HLA-DRB1*11:01 raises reported OR ~4–8× across cohorts." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)" }}>HLA-DRB1*11:01
          <select value={hla} onChange={(e) => setHla(e.target.value)} style={selectStyle}>
            <option>negative</option><option>positive</option><option>unknown</option>
          </select>
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6, marginTop: 18 }}>
          <input type="checkbox" checked={statin} onChange={(e) => setStatin(e.target.checked)} /> Currently on statin
        </label>
        <label style={{ fontSize: 12, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6, marginTop: 18 }}>
          <input type="checkbox" checked={intol} onChange={(e) => setIntol(e.target.checked)} /> Prior statin intolerance
        </label>
      </div>
      <button className="btn-primary" onClick={run} disabled={loading} style={{ padding: "10px 22px" }}>
        {loading ? "Running…" : "Assess directional risk →"}
      </button>
      {error && <div style={{ color: "var(--red)", marginTop: 10, fontSize: 12 }}>{error}</div>}
      {out && (
        <ResultCard>
          <Row label="Risk direction" value={String(out.risk_direction).toUpperCase()} />
          <Row label="Evidence strength" value={String(out.evidence_strength)} />
          <div style={{ marginTop: 12, padding: 12, background: "var(--surface-2)", borderRadius: 6, fontSize: 12.5, color: "var(--text-1)", lineHeight: 1.55 }}>
            {String(out.summary)}
            <VerificationChip required={Boolean(out.verification_required)} />
          </div>
          <div style={{ marginTop: 12, padding: 12, background: "var(--red-dim, rgba(239,68,68,0.08))", borderRadius: 6, fontSize: 11.5, color: "var(--red)", lineHeight: 1.55, border: "1px solid var(--red)" }}>
            <strong>Hard guardrail:</strong> {String(out.hard_guardrail)}
          </div>
        </ResultCard>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  display: "block", marginTop: 4, padding: "6px 10px", width: "100%",
  background: "var(--surface-2)", border: "1px solid var(--border)",
  borderRadius: 5, color: "var(--text-1)", fontSize: 12.5,
};
const selectStyle: React.CSSProperties = { ...inputStyle };
