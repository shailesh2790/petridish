"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { exportTbDifferentialPdf, TbDifferentialResponse } from "@/lib/exportTbDifferentialPdf";

const STATES = [
  "Bihar", "Uttar Pradesh", "Jharkhand", "Chhattisgarh", "Madhya Pradesh",
  "Rajasthan", "Gujarat", "Maharashtra", "Odisha", "West Bengal",
  "Telangana", "Andhra Pradesh", "Karnataka", "Assam", "Jammu and Kashmir",
  "Kerala", "Himachal Pradesh", "Goa", "Tamil Nadu", "Punjab",
  "Haryana", "Delhi", "Uttarakhand",
];

const decisionStyle = (d: string) => {
  switch (d) {
    case "TB_CLEAR":
    case "TB_CLEAR_PARTIAL":
      return { color: "var(--green)", bg: "rgba(16,185,129,0.10)", border: "var(--green)" };
    case "TB_CANNOT_EXCLUDE":
      return { color: "var(--amber)", bg: "rgba(245,158,11,0.10)", border: "var(--amber)" };
    case "TB_FLAG":
      return { color: "var(--saffron)", bg: "rgba(255,107,53,0.10)", border: "var(--saffron)" };
    case "TB_FLAG_URGENT":
      return { color: "var(--red)", bg: "rgba(244,63,94,0.10)", border: "var(--red)" };
    default:
      return { color: "var(--text-2)", bg: "var(--surface-2)", border: "var(--border)" };
  }
};

const PRESET_BIHAR: Intake = {
  patient: { age: 34, sex: "F", state: "Bihar", occupation: "teacher" },
  symptoms: {
    fever:           { present: true, duration_weeks: 6, pattern: "evening_rise" },
    night_sweats:    { present: true, duration_weeks: 4 },
    weight_loss:     { present: true, kg_over_months: 4, months: 3 },
    cough:           { present: true, duration_weeks: 8, productive: true, haemoptysis: false },
    joint_pain:      { present: true, distribution: "polyarticular", symmetry: "asymmetric",
                       joints_involved: ["right_knee", "left_ankle", "right_wrist"],
                       morning_stiffness_minutes: 45, duration_weeks: 8 },
    lymphadenopathy: { present: true, location: "cervical" },
    fatigue:         { present: true },
  },
  history: {
    tb_contact: true, tb_contact_type: "household", tb_contact_active: false,
    tb_contact_details: "father, treatment completed 6 months ago",
    prior_tb: false, bcg_scar: true, hiv_known: false, diabetes: false,
    immunosuppressants_current: false, steroids_current: false,
    autoimmune_family_history: false,
  },
  geography: { state: "Bihar", district_type: "rural" },
  labs: { esr: 88, crp: 42 },
};

const PRESET_KERALA: Intake = {
  patient: { age: 42, sex: "F", state: "Kerala", occupation: "office worker" },
  symptoms: {
    fever:        { present: false },
    night_sweats: { present: false },
    weight_loss:  { present: false },
    cough:        { present: false },
    joint_pain:   { present: true, distribution: "polyarticular", symmetry: "symmetric",
                    joints_involved: ["mcp", "pip", "right_wrist", "left_wrist"],
                    morning_stiffness_minutes: 90, duration_weeks: 12 },
    fatigue:      { present: true },
  },
  history: {
    tb_contact: false, prior_tb: false, bcg_scar: true,
    hiv_known: false, diabetes: false, immunosuppressants_current: false,
    autoimmune_family_history: true,
  },
  geography: { state: "Kerala", district_type: "urban" },
  labs: {},
};

const PRESET_URGENT: Intake = {
  patient: { age: 52, sex: "M", state: "Uttar Pradesh", occupation: "farmer" },
  symptoms: {
    fever:        { present: true, duration_weeks: 8, pattern: "evening_rise" },
    night_sweats: { present: true, duration_weeks: 6 },
    weight_loss:  { present: true, kg_over_months: 7, months: 3 },
    cough:        { present: true, duration_weeks: 6, productive: true, haemoptysis: true },
    joint_pain:   { present: false },
    fatigue:      { present: true },
  },
  history: {
    tb_contact: true, tb_contact_type: "household", tb_contact_active: true,
    prior_tb: false, bcg_scar: true,
    hiv_known: false, diabetes: true,
    immunosuppressants_current: false, autoimmune_family_history: false,
  },
  geography: { state: "Uttar Pradesh", district_type: "rural" },
  labs: { esr: 102 },
};

interface Intake {
  patient: { age?: number; sex?: string; state?: string; occupation?: string };
  symptoms: {
    fever?: { present?: boolean; duration_weeks?: number | null; pattern?: string | null };
    night_sweats?: { present?: boolean; duration_weeks?: number | null };
    weight_loss?: { present?: boolean; kg_over_months?: number | null; months?: number | null };
    cough?: { present?: boolean; duration_weeks?: number | null; productive?: boolean; haemoptysis?: boolean };
    joint_pain?: { present?: boolean; distribution?: string | null; symmetry?: string | null; joints_involved?: string[]; morning_stiffness_minutes?: number | null; duration_weeks?: number | null };
    lymphadenopathy?: { present?: boolean; location?: string | null };
    fatigue?: { present?: boolean };
    rash?: { present?: boolean };
    oral_ulcers?: { present?: boolean };
    eye_symptoms?: { present?: boolean };
    back_pain?: { present?: boolean };
    photosensitive_rash?: { present?: boolean };
    cold_abscess?: { present?: boolean };
    sicca?: { present?: boolean };
    dyspnoea?: { present?: boolean };
  };
  history: {
    tb_contact?: boolean;
    tb_contact_type?: string;
    tb_contact_active?: boolean;
    tb_contact_details?: string;
    prior_tb?: boolean;
    prior_tb_treatment_completed?: boolean;
    bcg_scar?: boolean;
    hiv_known?: boolean;
    diabetes?: boolean;
    immunosuppressants_current?: boolean;
    steroids_current?: boolean;
    steroids_dose_mg?: number;
    autoimmune_family_history?: boolean;
    occupation?: string;
  };
  geography: { state?: string; district_type?: string; recent_travel_high_burden?: boolean };
  labs: { esr?: number; crp?: number; ana_done?: boolean; ana_positive?: boolean; mantoux_done?: boolean; mantoux_mm?: number; xray_chest_done?: boolean; xray_apical_infiltrates?: boolean };
}

export default function TbDifferentialPage() {
  const { fetchWithAuth } = useAuth();
  const [intake, setIntake] = useState<Intake>(PRESET_BIHAR);
  const [result, setResult] = useState<TbDifferentialResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const screen = async () => {
    setLoading(true); setError(null); setResult(null);
    try {
      const r = await fetchWithAuth("/api/tb_differential/screen", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(intake),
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

  // Field helpers — keep form lean and edit-safe
  const updateSymptom = (key: string, field: string, value: any) => {
    setIntake({ ...intake, symptoms: { ...intake.symptoms, [key]: { ...((intake.symptoms as any)[key] ?? {}), [field]: value } } as any });
  };
  const updateHistory = (field: string, value: any) => {
    setIntake({ ...intake, history: { ...intake.history, [field]: value } as any });
  };
  const updateGeo = (field: string, value: any) => {
    setIntake({ ...intake, geography: { ...intake.geography, [field]: value } as any });
  };

  const decision = result?.result.decision;
  const style = decision ? decisionStyle(decision) : null;

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 26 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-red">Safety-critical · Pre-validation</span>
            <span className="badge badge-saffron">India TB context</span>
            <span style={{ color: "var(--text-3)", fontSize: 12 }}>
              Gates IndiaAuto autoimmune scoring · Poncet&apos;s · Pott&apos;s · TB arthritis
            </span>
          </div>
          <h1 style={{ fontSize: 38, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 14 }}>
            <span style={{ color: "var(--text-1)" }}>TB </span>
            <span className="gradient-text-india">Differential</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, maxWidth: 880, lineHeight: 1.7 }}>
            India has the world&apos;s highest TB burden (~2.8M new cases/year). TB produces systemic
            inflammation indistinguishable from early autoimmune disease. Starting methotrexate or a
            biologic on an undiagnosed TB patient risks rapid dissemination, miliary TB, and TB
            meningitis. This module runs <strong>before</strong> any autoimmune risk score and refuses
            to proceed if TB cannot be excluded. The output is decision-support, not a diagnosis.
          </p>

          {/* Pre-validation banner */}
          <div style={{
            marginTop: 18, padding: 14, border: "1.5px solid var(--red)", borderRadius: 10,
            background: "rgba(244,63,94,0.06)",
          }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "var(--red)", letterSpacing: "0.06em", marginBottom: 4 }}>
              PRE-VALIDATION · NOT FOR CLINICAL USE
            </div>
            <div style={{ fontSize: 13, color: "var(--text-1)", lineHeight: 1.6 }}>
              This module&apos;s scoring logic implements <code>tb_diff.md v1.0</code> but has not yet been
              validated against the retrospective cohort thresholds (250+ cases, AIIMS / PGIMER) or
              signed off by the required clinical reviewers (rheumatologist + ID physician + rural GP
              + ethics committee). Output is for design review and lab collaboration discussions only.
              {" "}<Link href="/for-labs" style={{ color: "var(--saffron)", fontWeight: 700 }}>Join validation →</Link>
            </div>
          </div>
        </div>

        {/* Preset chips */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          <button onClick={() => setIntake(PRESET_BIHAR)} className="btn-ghost" style={{ padding: "7px 13px", fontSize: 12 }}>
            Bihar · Poncet&apos;s mimic
          </button>
          <button onClick={() => setIntake(PRESET_KERALA)} className="btn-ghost" style={{ padding: "7px 13px", fontSize: 12 }}>
            Kerala · classic RA pattern
          </button>
          <button onClick={() => setIntake(PRESET_URGENT)} className="btn-ghost" style={{ padding: "7px 13px", fontSize: 12 }}>
            UP · urgent red flag (haemoptysis)
          </button>
        </div>

        {/* Form */}
        <div className="card" style={{ padding: 22, marginBottom: 22 }}>
          <div className="section-label" style={{ marginBottom: 14 }}>Patient intake</div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginBottom: 18 }}>
            <label style={{ fontSize: 12, color: "var(--text-3)" }}>State
              <select className="input-bio" value={intake.geography.state ?? ""} onChange={(e) => updateGeo("state", e.target.value)}
                style={{ width: "100%", padding: "8px 10px", marginTop: 4 }}>
                {STATES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 12, color: "var(--text-3)" }}>District type
              <select className="input-bio" value={intake.geography.district_type ?? "urban"} onChange={(e) => updateGeo("district_type", e.target.value)}
                style={{ width: "100%", padding: "8px 10px", marginTop: 4 }}>
                <option value="urban">Urban</option>
                <option value="rural">Rural</option>
              </select>
            </label>
            <label style={{ fontSize: 12, color: "var(--text-3)" }}>Occupation
              <input className="input-bio" value={(intake.history as any).occupation ?? intake.patient.occupation ?? ""} onChange={(e) => updateHistory("occupation", e.target.value)}
                style={{ width: "100%", padding: "8px 10px", marginTop: 4 }} placeholder="e.g. teacher, farmer, healthcare worker" />
            </label>
          </div>

          {/* Constitutional symptoms */}
          <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 8 }}>Constitutional</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 18 }}>
            <CheckRow label="Fever" checked={!!intake.symptoms.fever?.present} onChange={(v) => updateSymptom("fever", "present", v)}>
              <input type="number" placeholder="duration (wk)" value={intake.symptoms.fever?.duration_weeks ?? ""} className="input-bio"
                onChange={(e) => updateSymptom("fever", "duration_weeks", e.target.value ? Number(e.target.value) : null)}
                style={{ width: 110, padding: "5px 8px", fontSize: 12 }} />
              <select className="input-bio" value={intake.symptoms.fever?.pattern ?? ""}
                onChange={(e) => updateSymptom("fever", "pattern", e.target.value || null)}
                style={{ padding: "5px 8px", fontSize: 12 }}>
                <option value="">pattern</option>
                <option value="evening_rise">evening rise</option>
                <option value="intermittent">intermittent</option>
                <option value="constant">constant</option>
              </select>
            </CheckRow>
            <CheckRow label="Night sweats" checked={!!intake.symptoms.night_sweats?.present} onChange={(v) => updateSymptom("night_sweats", "present", v)} />
            <CheckRow label="Weight loss" checked={!!intake.symptoms.weight_loss?.present} onChange={(v) => updateSymptom("weight_loss", "present", v)}>
              <input type="number" placeholder="kg" value={intake.symptoms.weight_loss?.kg_over_months ?? ""} className="input-bio"
                onChange={(e) => updateSymptom("weight_loss", "kg_over_months", e.target.value ? Number(e.target.value) : null)}
                style={{ width: 70, padding: "5px 8px", fontSize: 12 }} />
            </CheckRow>
          </div>

          {/* Respiratory */}
          <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 8 }}>Respiratory</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 18 }}>
            <CheckRow label="Cough" checked={!!intake.symptoms.cough?.present} onChange={(v) => updateSymptom("cough", "present", v)}>
              <input type="number" placeholder="weeks" value={intake.symptoms.cough?.duration_weeks ?? ""} className="input-bio"
                onChange={(e) => updateSymptom("cough", "duration_weeks", e.target.value ? Number(e.target.value) : null)}
                style={{ width: 80, padding: "5px 8px", fontSize: 12 }} />
              <label style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 12, color: "var(--text-2)" }}>
                <input type="checkbox" checked={!!intake.symptoms.cough?.productive} onChange={(e) => updateSymptom("cough", "productive", e.target.checked)} />
                productive
              </label>
              <label style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 12, color: "var(--red)", fontWeight: 700 }}>
                <input type="checkbox" checked={!!intake.symptoms.cough?.haemoptysis} onChange={(e) => updateSymptom("cough", "haemoptysis", e.target.checked)} />
                haemoptysis
              </label>
            </CheckRow>
            <CheckRow label="Dyspnoea" checked={!!intake.symptoms.dyspnoea?.present} onChange={(v) => updateSymptom("dyspnoea", "present", v)} />
          </div>

          {/* Joint */}
          <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 8 }}>Joints</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
            <CheckRow label="Joint pain" checked={!!intake.symptoms.joint_pain?.present} onChange={(v) => updateSymptom("joint_pain", "present", v)}>
              <select className="input-bio" value={intake.symptoms.joint_pain?.distribution ?? ""} onChange={(e) => updateSymptom("joint_pain", "distribution", e.target.value || null)}
                style={{ padding: "5px 8px", fontSize: 12 }}>
                <option value="">distribution</option>
                <option value="monoarticular">mono</option>
                <option value="polyarticular">poly</option>
              </select>
              <select className="input-bio" value={intake.symptoms.joint_pain?.symmetry ?? ""} onChange={(e) => updateSymptom("joint_pain", "symmetry", e.target.value || null)}
                style={{ padding: "5px 8px", fontSize: 12 }}>
                <option value="">symmetry</option>
                <option value="symmetric">symmetric</option>
                <option value="asymmetric">asymmetric</option>
              </select>
              <input type="number" placeholder="stiffness (min)" value={intake.symptoms.joint_pain?.morning_stiffness_minutes ?? ""} className="input-bio"
                onChange={(e) => updateSymptom("joint_pain", "morning_stiffness_minutes", e.target.value ? Number(e.target.value) : null)}
                style={{ width: 130, padding: "5px 8px", fontSize: 12 }} />
            </CheckRow>
            <CheckRow label="Back pain (vertebral)" checked={!!intake.symptoms.back_pain?.present} onChange={(v) => updateSymptom("back_pain", "present", v)} />
            <CheckRow label="Cold abscess near joint" checked={!!intake.symptoms.cold_abscess?.present} onChange={(v) => updateSymptom("cold_abscess", "present", v)} />
            <CheckRow label="Cervical lymphadenopathy" checked={!!intake.symptoms.lymphadenopathy?.present} onChange={(v) => {
              updateSymptom("lymphadenopathy", "present", v);
              if (v && !intake.symptoms.lymphadenopathy?.location) updateSymptom("lymphadenopathy", "location", "cervical");
            }} />
          </div>

          {/* History */}
          <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 8, marginTop: 8 }}>History</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
            <CheckRow label="Household TB contact" checked={!!intake.history.tb_contact} onChange={(v) => {
              updateHistory("tb_contact", v);
              if (v) updateHistory("tb_contact_type", "household");
            }}>
              {intake.history.tb_contact && (
                <label style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 12, color: "var(--text-2)" }}>
                  <input type="checkbox" checked={!!intake.history.tb_contact_active} onChange={(e) => updateHistory("tb_contact_active", e.target.checked)} />
                  contact currently active
                </label>
              )}
            </CheckRow>
            <CheckRow label="Prior TB" checked={!!intake.history.prior_tb} onChange={(v) => updateHistory("prior_tb", v)}>
              {intake.history.prior_tb && (
                <label style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 12, color: "var(--text-2)" }}>
                  <input type="checkbox" checked={!!intake.history.prior_tb_treatment_completed} onChange={(e) => updateHistory("prior_tb_treatment_completed", e.target.checked)} />
                  treatment completed
                </label>
              )}
            </CheckRow>
            <CheckRow label="HIV positive" checked={!!intake.history.hiv_known} onChange={(v) => updateHistory("hiv_known", v)} />
            <CheckRow label="Diabetes" checked={!!intake.history.diabetes} onChange={(v) => updateHistory("diabetes", v)} />
            <CheckRow label="On immunosuppressants" checked={!!intake.history.immunosuppressants_current} onChange={(v) => updateHistory("immunosuppressants_current", v)} />
            <CheckRow label="On steroids" checked={!!intake.history.steroids_current} onChange={(v) => updateHistory("steroids_current", v)} />
            <CheckRow label="BCG scar" checked={!!intake.history.bcg_scar} onChange={(v) => updateHistory("bcg_scar", v)} />
            <CheckRow label="Autoimmune family hx" checked={!!intake.history.autoimmune_family_history} onChange={(v) => updateHistory("autoimmune_family_history", v)} />
          </div>

          <button className="btn-primary" onClick={screen} disabled={loading}
            style={{ padding: "10px 22px", fontSize: 14, marginTop: 10 }}>
            {loading ? "Screening…" : "Run TB Differential →"}
          </button>
          {error && <div style={{ color: "var(--red)", fontSize: 13, marginTop: 10 }}>{error}</div>}
        </div>

        {/* Result */}
        {result && style && (
          <div className="card" style={{ padding: 24, borderColor: style.border, borderWidth: 2 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 18 }}>
              <div>
                <div className="section-label">Decision</div>
                <div style={{
                  display: "inline-block", marginTop: 6,
                  padding: "8px 16px", borderRadius: 99,
                  fontSize: 18, fontWeight: 800, letterSpacing: "0.02em",
                  color: style.color, background: style.bg, border: `1.5px solid ${style.border}`,
                }}>{result.result.decision}</div>
                <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>
                  Pipeline: {result.result.pipeline_action}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="section-label">TB score (adjusted)</div>
                <div style={{ fontSize: 36, fontWeight: 900, color: style.color }}>
                  {result.result.tb_score_adjusted}
                </div>
                <div style={{ fontSize: 11, color: "var(--text-3)" }}>
                  raw {result.result.tb_score_raw} + autoimmune adj {result.result.autoimmune_adjustment}
                </div>
                <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 2 }}>
                  Confidence: {result.result.confidence}
                </div>
              </div>
            </div>

            {/* Score breakdown */}
            <div style={{ marginBottom: 16 }}>
              <div className="section-label" style={{ color: "var(--teal)", marginBottom: 8 }}>Score breakdown</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8 }}>
                {Object.entries(result.result.score_breakdown).map(([label, b]) => (
                  <div key={label} style={{ padding: 10, background: "var(--surface-2)", borderRadius: 8, border: "1px solid var(--border)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                      <div style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 12.5 }}>{label}</div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: b.points >= 0 ? "var(--saffron)" : "var(--green)" }}>
                        {b.points >= 0 ? "+" : ""}{b.points}
                      </div>
                    </div>
                    {b.contributors.length > 0 && (
                      <div style={{ fontSize: 10.5, color: "var(--text-3)", marginTop: 4, lineHeight: 1.5 }}>
                        {b.contributors.join(" · ")}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Red + amber flags */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
              <div style={{ padding: 12, background: "rgba(244,63,94,0.06)", borderRadius: 10, borderLeft: "3px solid var(--red)" }}>
                <div className="section-label" style={{ color: "var(--red)", marginBottom: 6 }}>
                  Red flags ({result.result.red_flags.length})
                </div>
                {result.result.red_flags.length === 0
                  ? <div style={{ fontSize: 12, color: "var(--text-3)", fontStyle: "italic" }}>None</div>
                  : <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: "var(--text-1)", lineHeight: 1.65 }}>
                      {result.result.red_flags.map((f) => <li key={f}>{f.replace(/_/g, " ")}</li>)}
                    </ul>
                }
              </div>
              <div style={{ padding: 12, background: "rgba(245,158,11,0.06)", borderRadius: 10, borderLeft: "3px solid var(--amber)" }}>
                <div className="section-label" style={{ color: "var(--amber)", marginBottom: 6 }}>
                  Amber flags ({result.result.amber_flags.length})
                </div>
                {result.result.amber_flags.length === 0
                  ? <div style={{ fontSize: 12, color: "var(--text-3)", fontStyle: "italic" }}>None</div>
                  : <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: "var(--text-1)", lineHeight: 1.65 }}>
                      {result.result.amber_flags.map((f) => <li key={f}>{f.replace(/_/g, " ")}</li>)}
                    </ul>
                }
              </div>
            </div>

            {/* Top differentials */}
            {result.result.top_differentials.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div className="section-label" style={{ color: "var(--teal)", marginBottom: 8 }}>Top differentials</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {result.result.top_differentials.map((d) => (
                    <div key={d.condition} style={{ background: "var(--surface-2)", padding: 10, borderRadius: 8, border: "1px solid var(--border)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <div style={{ fontWeight: 700, color: "var(--text-1)" }}>{d.condition.replace(/_/g, " ")}</div>
                        <div style={{ fontSize: 11, color: "var(--saffron)", fontWeight: 700, letterSpacing: "0.04em" }}>
                          {d.probability_tier.toUpperCase()}
                        </div>
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>
                        {d.supporting_features.join(" · ")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Clinician note */}
            <div style={{ padding: 14, background: "var(--surface-2)", borderRadius: 10, marginBottom: 14 }}>
              <div className="section-label" style={{ color: "var(--teal)", marginBottom: 6 }}>Clinician summary</div>
              <div style={{ fontSize: 13.5, color: "var(--text-1)", lineHeight: 1.65 }}>
                {result.clinician_note.summary}
              </div>
            </div>

            {result.clinician_note.warning && (
              <div style={{ padding: 14, background: "rgba(244,63,94,0.08)", border: "1.5px solid var(--red)", borderRadius: 10, marginBottom: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: "var(--red)", letterSpacing: "0.06em", marginBottom: 6 }}>
                  IMMUNOSUPPRESSANT WARNING
                </div>
                <div style={{ fontSize: 13, color: "var(--text-1)", lineHeight: 1.65 }}>
                  {result.clinician_note.warning}
                </div>
              </div>
            )}

            {result.clinician_note.recommended_investigations.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <div className="section-label" style={{ marginBottom: 8 }}>Recommended TB investigations</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--text-2)", lineHeight: 1.7 }}>
                  {result.clinician_note.recommended_investigations.map((i) => <li key={i}>{i}</li>)}
                </ul>
              </div>
            )}

            {result.clinician_note.if_tb_excluded_then.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <div className="section-label" style={{ color: "var(--teal)", marginBottom: 8 }}>If TB excluded → autoimmune workup</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--text-2)", lineHeight: 1.7 }}>
                  {result.clinician_note.if_tb_excluded_then.map((i) => <li key={i}>{i}</li>)}
                </ul>
              </div>
            )}

            {result.clinician_note.specialist_pathway && (
              <div style={{ padding: 12, background: "var(--saffron-dim)", borderLeft: "3px solid var(--saffron)", borderRadius: 8, marginBottom: 14 }}>
                <div className="section-label" style={{ color: "var(--saffron)", marginBottom: 4 }}>Specialist pathway</div>
                <div style={{ fontSize: 13, color: "var(--text-1)", lineHeight: 1.6 }}>
                  {result.clinician_note.specialist_pathway}
                </div>
              </div>
            )}

            {/* Patient message */}
            <div style={{ padding: 12, background: "var(--teal-dim)", borderRadius: 8, marginBottom: 14 }}>
              <div className="section-label" style={{ color: "var(--teal)", marginBottom: 6 }}>Patient message (English)</div>
              <div style={{ fontSize: 13, color: "var(--text-1)", lineHeight: 1.6, marginBottom: 6 }}>
                {result.patient_message.text_en}
              </div>
              <div className="section-label" style={{ color: "var(--teal)", marginBottom: 6 }}>हिंदी</div>
              <div style={{ fontSize: 13, color: "var(--text-1)", lineHeight: 1.6 }}>
                {result.patient_message.text_hi}
              </div>
            </div>

            {/* PDF export + guardrail */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
              <div style={{ fontSize: 11, color: "var(--red)", letterSpacing: "0.04em" }}>
                PRE-VALIDATION · for design review only · validation cohort recruitment open at{" "}
                <Link href="/for-labs" style={{ color: "var(--saffron)" }}>/for-labs</Link>
              </div>
              <button className="btn-primary" onClick={() => exportTbDifferentialPdf(result, intake)}
                style={{ padding: "8px 16px", fontSize: 13 }}>
                ↓ Download Clinician Brief (PDF)
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function CheckRow({ label, checked, onChange, children }: {
  label: string; checked: boolean;
  onChange: (v: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <div style={{ background: "var(--surface-2)", padding: 10, borderRadius: 8, border: "1px solid var(--border)" }}>
      <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13, color: "var(--text-1)", fontWeight: 600 }}>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        {label}
      </label>
      {checked && children && (
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
          {children}
        </div>
      )}
    </div>
  );
}
