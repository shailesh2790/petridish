"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "./ThemeToggle";
import NavAuth from "./NavAuth";

// PRD §3: focus must be structurally visible.
// IndoPGx is the spearhead. /demo + /pilot + /modules + /for-labs + /methods
// are the supporting CTAs. The full 26-module catalogue lives at /modules
// (canonical explore surface) — clean linear nav, no auto-closing dropdown.

export default function NavBar() {
  const pathname = usePathname() || "/";
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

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

          {/* IndoVar — second commercial spearhead (lab VUS reclassification) */}
          <Link href="/indovar" style={{
            padding: "7px 14px",
            borderRadius: 8,
            border: `1.5px solid ${isActive("/indovar") ? "var(--teal)" : "rgba(0,191,165,0.45)"}`,
            background: isActive("/indovar") ? "var(--teal-dim)" : "transparent",
            color: "var(--teal)",
            fontSize: 13, fontWeight: 700, textDecoration: "none",
            whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 6,
            transition: "all 0.15s",
          }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--teal)", animation: "pulse-glow 2s infinite" }} />
            IndoVar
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

          <Link href="/demo"     style={navTextStyle(isActive("/demo"))}>Demo</Link>
          <Link href="/modules"  style={navTextStyle(isActive("/modules"))}>Modules</Link>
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
