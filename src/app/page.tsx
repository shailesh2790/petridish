"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import MoleculeBackground from "@/components/MoleculeBackground";
import { Chip, CTA, Grid, Metric, Panel, SectionHead } from "@/components/ui";

// Homepage — density over prose. One thing per section, clean hierarchy.

const FAILURE_MODES = [
  { stat: "4–7 yrs", label: "Indian RA diagnostic delay", tone: "danger" as const },
  { stat: "9%",     label: "South Asians · HLA-B*15:02 SJS risk", tone: "warning" as const },
  { stat: "1 in 4", label: "Indians in TB-endemic zones", tone: "danger" as const },
  { stat: "32%",    label: "Indian variants absent from gnomAD", tone: "warning" as const },
];

const STACK = [
  { n: "01", title: "Ingest",         desc: "VCF · 23andMe · CSV" },
  { n: "02", title: "Route",           desc: "Deterministic rules · no LLM" },
  { n: "03", title: "Interpret",       desc: "IndoPGx · IndoG6PD · CardioRisk · IndoAutoImmune 2.0" },
  { n: "04", title: "Hypothesize",     desc: "Discovery · Structural · Hit-Design · schema-quarantined" },
  { n: "05", title: "Audit",           desc: "trace_id on every response" },
];

const AUTOIMMUNE = [
  { title: "IndoAutoImmune 2.0",     href: "/indoautoimmune-2",  tag: "HLA precision", live: true },
  { title: "IndoVarClassifier v1.0", href: "/indovar-classifier", tag: "Grant-research", live: true },
  { title: "Generative Hit-Design",  href: "/gen-hit-design",    tag: "CRO handoff",   live: true },
  { title: "Trigger Map",             href: "/trigger-map",       tag: "Molecular mimicry" },
  { title: "TB Differential",         href: "/tb-differential",   tag: "Safety gate" },
  { title: "AutoCure",                href: "/autocure",          tag: "Pathway rationale" },
];

const ADJACENT = [
  { title: "Case Study · Priya",       href: "/case-study/priya",   tag: "Live end-to-end" },
  { title: "Orchestration Layer",       href: "/orchestrator",       tag: "Deterministic router" },
  { title: "Trust & Audit",             href: "/trust-audit",        tag: "trace_id · reasoning chain" },
  { title: "CardioRisk India",         href: "/cardiorisk",         tag: "6 simulation engines" },
  { title: "Discovery",                 href: "/discovery",          tag: "GNN hypothesis" },
  { title: "Structural Intelligence",   href: "/structural",         tag: "ESM + Boltz-2 funnel" },
  { title: "IndoPGx",                   href: "/indopgx",            tag: "61 CPIC variants" },
  { title: "Co-Branded Report",         href: "/cobranded",          tag: "Diagnostic-lab PDF" },
  { title: "IndoG6PD",                  href: "/indog6pd",           tag: "Primaquine safety" },
  { title: "IndoVar",                   href: "/indovar",            tag: "VUS reclassification" },
  { title: "AyurBridge",                href: "/ayurbridge",         tag: "Phytochem safety" },
  { title: "EpiOnco",                   href: "/epionco",            tag: "Tumor Ability Score" },
];

const DATA = [
  { name: "IndiGen",           sub: "CSIR-IGIB" },
  { name: "PharmGKB · CPIC",    sub: "Stanford / NIH" },
  { name: "gnomAD v4",         sub: "Broad Institute" },
  { name: "ClinVar",           sub: "NCBI" },
  { name: "Ensembl VEP",       sub: "EMBL-EBI" },
  { name: "PrimeKG",           sub: "Harvard MIMS" },
  { name: "IMPPAT 2.0",        sub: "IIT Madras" },
  { name: "GenomeIndia",       sub: "DBT" },
  { name: "PDB · AlphaFold DB", sub: "Structure" },
  { name: "UniProt · Reactome", sub: "Sequence + pathway" },
];

export default function HomePage() {
  const [benchOK, setBenchOK] = useState<boolean | null>(null);
  const [chemOK, setChemOK] = useState<boolean | null>(null);
  const [traces, setTraces] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/indoautoimmune_v2/benchmarks")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => setBenchOK(Boolean(d?.benchmark?.benchmark_passing)))
      .catch(() => setBenchOK(false));
    fetch("/api/gen_hit/real_chemistry_info")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => setChemOK(Boolean(d?.real_chemistry_available)))
      .catch(() => setChemOK(false));
    fetch("/api/trace/recent?limit=1")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => setTraces(d?.total_in_buffer ?? null))
      .catch(() => {});
  }, []);

  return (
    <div style={{ background: "var(--bg)", minHeight: "100vh" }}>
      <style>{`
        @keyframes pulse {
          0%,100% { opacity: 0.85; transform: scale(1); }
          50%     { opacity: 1;    transform: scale(1.3); }
        }
        .live-dot {
          display: inline-block; width: 7px; height: 7px; border-radius: 4px;
          animation: pulse 2s ease-in-out infinite;
        }
        .hero-grad {
          background: linear-gradient(92deg, var(--saffron) 0%, var(--red) 55%, var(--saffron) 100%);
          background-size: 200% 100%;
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
        }
      `}</style>

      {/* ── HERO ─────────────────────────────────────────────────── */}
      <section style={{ position: "relative", overflow: "hidden", padding: "72px 24px 60px" }}>
        <MoleculeBackground opacity={0.55} />
        <div style={{
          position: "absolute", inset: 0,
          background: "radial-gradient(ellipse 65% 50% at 50% 0%, rgba(244,63,94,0.10) 0%, transparent 65%)",
          pointerEvents: "none",
        }} />

        <div style={{ position: "relative", maxWidth: 980, margin: "0 auto", textAlign: "center" }}>

          {/* Status pills */}
          <div style={{ display: "inline-flex", gap: 8, marginBottom: 24, flexWrap: "wrap", justifyContent: "center" }}>
            <StatusPill label="Benchmark" ok={benchOK} okText="passing" failText="failing" />
            <StatusPill label="Real chemistry" ok={chemOK} okText="live" failText="loading" />
            {traces !== null && (
              <span style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                padding: "4px 10px", borderRadius: 99,
                background: "var(--surface)", border: "1px solid var(--border)",
                fontSize: 11, color: "var(--text-3)", fontWeight: 600,
              }}>
                <span className="live-dot" style={{ background: "var(--teal)" }} />
                {traces} traces
              </span>
            )}
          </div>

          <h1 style={{
            fontSize: "clamp(38px, 5.8vw, 68px)",
            fontWeight: 900, lineHeight: 1.02, letterSpacing: "-0.03em",
            marginBottom: 18, color: "var(--text-1)",
          }}>
            Indian patients wait{" "}
            <span className="hero-grad">four years</span>{" "}
            for an autoimmune diagnosis.
          </h1>

          <p style={{
            fontSize: "clamp(15px, 1.9vw, 18px)",
            color: "var(--text-2)", maxWidth: 620, margin: "0 auto 32px",
            lineHeight: 1.5,
          }}>
            PetriDish is the pharmacogenomic + autoimmune decision-support infrastructure calibrated to the Indian genome.
          </p>

          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <CTA href="/case-study/priya" tone="brand" size="lg">
              See the live proof →
            </CTA>
            <CTA href="/indoautoimmune-2" tone="info" size="lg">
              IndoAutoImmune 2.0
            </CTA>
          </div>
        </div>
      </section>

      {/* ── FAILURE MODES ────────────────────────────────────────── */}
      <section style={{ borderTop: "1px solid var(--border)", background: "var(--surface)", padding: "40px 24px" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto" }}>
          <SectionHead eyebrow="What we prevent" />
          <Grid min={220}>
            {FAILURE_MODES.map((f) => (
              <div key={f.label} style={{
                padding: 18, background: "var(--bg)", borderRadius: 10,
                border: "1px solid var(--border)",
                borderTop: `3px solid ${f.tone === "danger" ? "var(--red)" : "var(--saffron)"}`,
              }}>
                <div style={{
                  fontSize: 30, fontWeight: 900, letterSpacing: "-0.02em",
                  color: f.tone === "danger" ? "var(--red)" : "var(--saffron)",
                  lineHeight: 1,
                }}>{f.stat}</div>
                <div style={{ fontSize: 12, color: "var(--text-2)", marginTop: 6, lineHeight: 1.45 }}>{f.label}</div>
              </div>
            ))}
          </Grid>
        </div>
      </section>

      {/* ── STACK ────────────────────────────────────────────────── */}
      <section style={{ padding: "56px 24px" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <SectionHead eyebrow="The stack" title="Five layers · one reasoning chain" />
          <div style={{ position: "relative", display: "flex", gap: 0, flexWrap: "wrap" }}>
            <div style={{
              position: "absolute", top: 22, left: "calc(10% + 20px)", right: "calc(10% + 20px)",
              height: 1, background: "linear-gradient(90deg, var(--teal), var(--purple), var(--saffron), var(--red), var(--green))",
              opacity: 0.4, zIndex: 0,
            }} />
            {STACK.map((s) => (
              <div key={s.n} style={{ flex: "1 1 180px", textAlign: "center", position: "relative", zIndex: 1, padding: "0 8px" }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 22,
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  margin: "0 auto 10px",
                  fontSize: 11, fontWeight: 800, color: "var(--saffron)",
                  letterSpacing: "0.06em",
                }}>{s.n}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-1)", marginBottom: 4 }}>{s.title}</div>
                <div style={{ fontSize: 11, color: "var(--text-3)", lineHeight: 1.5 }}>{s.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── AUTOIMMUNE MODULES ───────────────────────────────────── */}
      <section style={{ borderTop: "1px solid var(--border)", padding: "56px 24px" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto" }}>
          <SectionHead eyebrow="Autoimmune · the north star" title="Six modules · one trust layer" />
          <Grid min={260}>
            {AUTOIMMUNE.map((m) => <ModuleCard key={m.href} {...m} tone="danger" />)}
          </Grid>
        </div>
      </section>

      {/* ── ADJACENT MODULES ─────────────────────────────────────── */}
      <section style={{ padding: "56px 24px", background: "var(--surface)" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto" }}>
          <SectionHead eyebrow="Adjacent · the platform proof" title="Same graph · same envelope · same audit chain" />
          <Grid min={220}>
            {ADJACENT.map((m) => <ModuleCard key={m.href} {...m} compact />)}
          </Grid>
        </div>
      </section>

      {/* ── DATA SOURCES ─────────────────────────────────────────── */}
      <section style={{ borderTop: "1px solid var(--border)", padding: "40px 24px" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <SectionHead eyebrow="Built on open science" />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
            {DATA.map((s) => (
              <div key={s.name} style={{
                padding: "8px 14px", background: "var(--surface)",
                border: "1px solid var(--border)", borderRadius: 8,
                textAlign: "center",
              }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-1)" }}>{s.name}</div>
                <div style={{ fontSize: 10, color: "var(--text-3)" }}>{s.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ────────────────────────────────────────────── */}
      <section style={{ padding: "72px 24px", textAlign: "center", borderTop: "1px solid var(--border)", background: "var(--bg)", position: "relative", overflow: "hidden" }}>
        <MoleculeBackground opacity={0.30} />
        <div style={{ position: "relative", maxWidth: 720, margin: "0 auto" }}>
          <h2 style={{ fontSize: "clamp(24px, 4vw, 40px)", fontWeight: 900, color: "var(--text-1)", marginBottom: 24, letterSpacing: "-0.025em", lineHeight: 1.1 }}>
            Software calibrated to <span className="hero-grad">Indian genetics.</span>
          </h2>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <CTA href="/case-study/priya" tone="brand" size="lg">Live proof</CTA>
            <CTA href="/pilot" tone="neutral">Pilot</CTA>
            <CTA href="/for-labs" tone="neutral">Collaborate</CTA>
          </div>
        </div>
      </section>
    </div>
  );
}

function StatusPill({ label, ok, okText, failText }: { label: string; ok: boolean | null; okText: string; failText: string }) {
  const color = ok === null ? "var(--text-3)" : ok ? "var(--green)" : "var(--red)";
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 6,
      padding: "4px 10px", borderRadius: 99,
      background: "var(--surface)", border: `1px solid ${color}40`,
      fontSize: 11, color, fontWeight: 700, letterSpacing: "0.03em",
    }}>
      <span className="live-dot" style={{ background: color }} />
      {label}: {ok === null ? "…" : ok ? okText : failText}
    </span>
  );
}

function ModuleCard({
  title, href, tag, live, compact, tone,
}: { title: string; href: string; tag: string; live?: boolean; compact?: boolean; tone?: "danger" }) {
  return (
    <Link href={href} style={{ textDecoration: "none" }}>
      <div style={{
        padding: compact ? 14 : 18,
        background: "var(--bg)",
        border: "1px solid var(--border)",
        borderRadius: 10,
        height: "100%",
        transition: "border-color 0.15s, transform 0.15s",
        position: "relative",
      }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = tone === "danger" ? "var(--red)" : "var(--saffron)";
          e.currentTarget.style.transform = "translateY(-1px)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = "var(--border)";
          e.currentTarget.style.transform = "translateY(0)";
        }}>
        {live && (
          <span style={{ position: "absolute", top: 10, right: 10 }}>
            <Chip tone="success" solid compact>LIVE</Chip>
          </span>
        )}
        <div style={{
          fontSize: compact ? 13.5 : 14.5,
          fontWeight: 800, color: "var(--text-1)",
          marginBottom: 4, lineHeight: 1.25,
          paddingRight: live ? 44 : 0,
        }}>{title}</div>
        <div style={{ fontSize: 11.5, color: "var(--text-3)", lineHeight: 1.4 }}>{tag}</div>
      </div>
    </Link>
  );
}
