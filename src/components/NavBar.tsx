"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ThemeToggle from "./ThemeToggle";
import NavAuth from "./NavAuth";

// PRD §3: focus must be structurally visible.
// IndoPGx is the spearhead. /demo + /pilot + /for-labs + /methods are the
// supporting CTAs. The rest of the modules collapse into a "Modules" dropdown
// so the page no longer reads "20 modules, flat" to investors.

interface ModuleLink {
  href: string;
  label: string;
  india?: boolean;
  hot?: boolean;
  group: "Flagship India modules" | "Onco / repurpose" | "Patient / vision" | "Reasoning / search" | "Reference";
  sub?: string;
}

const MODULES: ModuleLink[] = [
  // Flagship India modules (proof the engine generalizes)
  { href: "/autocure",          label: "AutoCure",      india: true, hot: true, group: "Flagship India modules",
    sub: "Pathway-mechanism therapeutic rationale + contraindication safety" },
  { href: "/tb-differential",   label: "TB Differential",india: true, hot: true, group: "Flagship India modules",
    sub: "Safety gate before any autoimmune scoring" },
  { href: "/autoimmune",        label: "IndiaAuto",     india: true, hot: true, group: "Flagship India modules",
    sub: "HLA atlas + Ayurvedic immuno overlay" },
  { href: "/ayurbridge",        label: "AyurBridge",    india: true, hot: true, group: "Flagship India modules",
    sub: "Phytochemical safety brief — CDSCO/AYUSH ready" },
  { href: "/epionco",           label: "EpiOnco",       india: true, hot: true, group: "Flagship India modules",
    sub: "Tumour Ability Score with India delta" },

  // Onco / repurpose
  { href: "/oncorepurpose",     label: "OncoRepurpose", hot: true, group: "Onco / repurpose",
    sub: "Cancer-specific repurposing candidates" },
  { href: "/repurpose",         label: "Repurpose",     group: "Onco / repurpose",
    sub: "General drug repurposing engine" },
  { href: "/pedonco",           label: "PediOncoPGx",   india: true, hot: true, group: "Onco / repurpose",
    sub: "Pediatric oncology PGx + dosing" },
  { href: "/blastprofiler",     label: "BlastProfiler", hot: true, group: "Onco / repurpose",
    sub: "Leukemia subtype profiler" },

  // Patient / vision
  { href: "/twin",              label: "Twin",          group: "Patient / vision",
    sub: "Patient digital twin profile" },
  { href: "/vision",            label: "Vision",        group: "Patient / vision",
    sub: "Medical image analysis" },
  { href: "/rare",              label: "Rare Disease",  hot: true, group: "Patient / vision",
    sub: "Indian rare disease workup" },

  // Reasoning / search
  { href: "/query",             label: "Query",         group: "Reasoning / search",
    sub: "Free-form graph-grounded query" },
  { href: "/hypothesis",        label: "Hypothesis",    group: "Reasoning / search",
    sub: "Hypothesis generation" },
  { href: "/synergy",           label: "Synergy",       group: "Reasoning / search",
    sub: "Drug-drug synergy reasoning" },
  { href: "/search",            label: "Search",        group: "Reasoning / search",
    sub: "Graph search" },
  { href: "/batch",             label: "Batch",         group: "Reasoning / search",
    sub: "Batch processing" },

  // Reference
  { href: "/herbcheck",         label: "HerbCheck",     india: true, hot: true, group: "Reference",
    sub: "Live herb-drug interaction (192 MAMMAL DTI)" },
  { href: "/validate",          label: "Ayurveda",      india: true, group: "Reference",
    sub: "Classical formulation validation" },
  { href: "/pgx",               label: "PGx panel",     india: true, hot: true, group: "Reference",
    sub: "Full 61-variant technical panel" },
  { href: "/pgx-api",           label: "PGx API docs",  india: true, hot: true, group: "Reference",
    sub: "API reference for IndoPGx /pgx/check" },
  { href: "/pharmacogenomics",  label: "PGx overview",  india: true, group: "Reference",
    sub: "Pharmacogenomics landing" },
  { href: "/api-docs",          label: "API",           group: "Reference",
    sub: "All API endpoints" },
  { href: "/graph",             label: "Graph",         group: "Reference",
    sub: "Knowledge graph visualisation" },
  { href: "/alerts",            label: "Alerts",        group: "Reference",
    sub: "Patient alerts" },
];

const MODULE_GROUP_ORDER: ModuleLink["group"][] = [
  "Flagship India modules",
  "Onco / repurpose",
  "Patient / vision",
  "Reasoning / search",
  "Reference",
];

export default function NavBar() {
  const pathname = usePathname() || "/";
  const [modulesOpen, setModulesOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Close modules dropdown on route change
  useEffect(() => { setModulesOpen(false); }, [pathname]);

  // Click-outside
  useEffect(() => {
    if (!modulesOpen) return;
    const onClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setModulesOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [modulesOpen]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <nav style={{
      borderBottom: "1px solid var(--border)",
      background: "var(--nav-bg)",
      backdropFilter: "blur(20px)",
      position: "sticky",
      top: 0,
      zIndex: 50,
    }}>
      <div style={{
        maxWidth: 1280, margin: "0 auto", padding: "0 20px", height: 56,
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
      }}>
        {/* Logo */}
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", flexShrink: 0 }}>
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
            <circle cx="14" cy="14" r="13" stroke="rgba(0,191,165,0.3)" strokeWidth="1" />
            <path d="M8 6 C12 9 16 9 20 6" stroke="#00BFA5" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
            <path d="M8 10 C12 13 16 13 20 10" stroke="#00BFA5" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.7"/>
            <path d="M8 14 C12 17 16 17 20 14" stroke="#00BFA5" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.5"/>
            <path d="M8 18 C12 21 16 21 20 18" stroke="#FF6B35" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.7"/>
            <path d="M8 22 C12 25 16 25 20 22" stroke="#FF6B35" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
            <line x1="8" y1="6" x2="8" y2="22" stroke="rgba(0,191,165,0.4)" strokeWidth="1"/>
            <line x1="20" y1="6" x2="20" y2="22" stroke="rgba(255,107,53,0.4)" strokeWidth="1"/>
          </svg>
          <span style={{ fontWeight: 800, fontSize: 17, letterSpacing: "-0.02em", color: "var(--text-1)" }}>
            Petri<span style={{ color: "var(--teal)" }}>Dish</span>
          </span>
        </Link>

        {/* Primary nav */}
        <div style={{ display: "flex", alignItems: "center", gap: 4, overflowX: "auto", flex: 1, justifyContent: "center" }}>
          {/* IndoPGx — primary CTA (saffron border, spearhead per PRD §3) */}
          <Link href="/indopgx" style={{
            padding: "7px 14px",
            borderRadius: 8,
            border: `1.5px solid ${isActive("/indopgx") ? "var(--saffron)" : "rgba(255,107,53,0.45)"}`,
            background: isActive("/indopgx") ? "var(--saffron-dim)" : "transparent",
            color: "var(--saffron)",
            fontSize: 13, fontWeight: 700, textDecoration: "none",
            whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 6,
            transition: "all 0.15s",
          }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--saffron)", animation: "pulse-glow 2s infinite" }} />
            IndoPGx
          </Link>

          {/* Pilot */}
          <Link href="/pilot" style={{
            padding: "7px 14px",
            borderRadius: 8,
            background: isActive("/pilot") ? "var(--saffron)" : "transparent",
            color: isActive("/pilot") ? "#FFF" : "var(--saffron)",
            fontSize: 13, fontWeight: 700, textDecoration: "none",
            border: isActive("/pilot") ? "1.5px solid var(--saffron)" : "1.5px solid transparent",
            whiteSpace: "nowrap",
          }}>
            Start a pilot
          </Link>

          {/* Demo */}
          <Link href="/demo" style={navTextStyle(isActive("/demo"))}>Demo</Link>

          {/* Modules dropdown */}
          <div ref={dropdownRef} style={{ position: "relative" }}>
            <button
              onClick={() => setModulesOpen((v) => !v)}
              style={{
                ...navTextStyle(false),
                background: modulesOpen ? "var(--surface-2)" : "transparent",
                color: modulesOpen ? "var(--text-1)" : "var(--text-2)",
                cursor: "pointer", border: "none",
                display: "flex", alignItems: "center", gap: 4,
              }}
            >
              Modules <span style={{ fontSize: 9, opacity: 0.7 }}>{modulesOpen ? "▴" : "▾"}</span>
            </button>
            {modulesOpen && (
              <div style={{
                position: "absolute", top: "calc(100% + 6px)", right: 0,
                width: 720, maxWidth: "92vw", maxHeight: "70vh", overflowY: "auto",
                background: "var(--surface)", border: "1px solid var(--border)",
                borderRadius: 12, boxShadow: "0 12px 40px rgba(0,0,0,0.4)",
                padding: 18, zIndex: 100,
              }}>
                <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", marginBottom: 12 }}>
                  PROOF THE ENGINE GENERALIZES — {MODULES.length} MODULES
                </div>
                {MODULE_GROUP_ORDER.map((group) => {
                  const items = MODULES.filter((m) => m.group === group);
                  return (
                    <div key={group} style={{ marginBottom: 16 }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: "var(--teal)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8 }}>
                        {group}
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                        {items.map((m) => (
                          <Link key={m.href} href={m.href} style={{
                            padding: "8px 10px", borderRadius: 8, textDecoration: "none",
                            background: isActive(m.href) ? "var(--surface-2)" : "transparent",
                            border: "1px solid transparent",
                            transition: "all 0.15s",
                          }}
                            className="hover:bg-[var(--surface-2)]"
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                              {m.hot && <span style={{ width: 5, height: 5, borderRadius: "50%", background: "var(--cyan)", flexShrink: 0 }} />}
                              {m.india && !m.hot && <span style={{ width: 5, height: 5, borderRadius: "50%", background: "var(--saffron)", flexShrink: 0 }} />}
                              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-1)" }}>{m.label}</span>
                            </div>
                            {m.sub && <div style={{ fontSize: 11, color: "var(--text-3)", lineHeight: 1.4 }}>{m.sub}</div>}
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right-side persistent */}
          <Link href="/for-labs" style={navTextStyle(isActive("/for-labs"))}>For Labs</Link>
          <Link href="/methods"  style={navTextStyle(isActive("/methods"))}>Methods</Link>
        </div>

        {/* Right accessories */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <ThemeToggle />
          <NavAuth />
        </div>
      </div>
    </nav>
  );
}

function navTextStyle(active: boolean): React.CSSProperties {
  return {
    fontSize: 13, fontWeight: 500,
    padding: "7px 12px", borderRadius: 8,
    textDecoration: "none", whiteSpace: "nowrap",
    color: active ? "var(--text-1)" : "var(--text-2)",
    background: active ? "var(--surface-2)" : "transparent",
    transition: "all 0.15s",
  };
}
