"use client";

/**
 * PetriDish shared UI primitives.
 *
 * Every page uses these instead of hand-rolled inline styles. Discipline: this
 * file defines exactly one visual language for the product. Don't invent new
 * card / chip / stat variants per page — extend here first.
 *
 * Design principles (in order of priority):
 *   1. Density over prose. Show the thing, don't explain the thing.
 *   2. Consistent spacing scale: 4 / 8 / 12 / 16 / 20 / 24 / 32 / 48.
 *   3. One chip system: solid tone-color background, uppercase, tight tracking.
 *   4. One card system: 1px border, 12px radius, 20px padding default.
 *   5. Never hard-code hex colors in a page — always a var(--*) token.
 */

import Link from "next/link";
import type { ReactNode } from "react";

// ─── Tone system ────────────────────────────────────────────────────────────
// One place where "what does 'live' look like" is defined.

export type Tone =
  | "neutral"
  | "success"    // green — validated, live, passing
  | "warning"    // saffron — attention, moderate
  | "danger"     // red — high risk, failure, blocked
  | "info"       // teal — informational
  | "accent"    // purple — hypothesis / discovery
  | "brand";     // saffron — brand primary

const TONE_COLOR: Record<Tone, string> = {
  neutral: "var(--text-3)",
  success: "var(--green)",
  warning: "var(--saffron)",
  danger:  "var(--red)",
  info:    "var(--teal)",
  accent:  "var(--purple)",
  brand:   "var(--saffron)",
};

const TONE_BG: Record<Tone, string> = {
  neutral: "var(--surface-2)",
  success: "var(--green-dim)",
  warning: "var(--saffron-dim)",
  danger:  "var(--red-dim)",
  info:    "var(--teal-dim)",
  accent:  "var(--purple-dim)",
  brand:   "var(--saffron-dim)",
};

// ─── Chip ───────────────────────────────────────────────────────────────────

export function Chip({
  children,
  tone = "neutral",
  solid = false,
  compact = false,
}: {
  children: ReactNode;
  tone?: Tone;
  solid?: boolean;
  compact?: boolean;
}) {
  return (
    <span style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 4,
      padding: compact ? "1px 6px" : "2px 8px",
      fontSize: compact ? 10 : 10.5,
      fontWeight: 700,
      letterSpacing: "0.06em",
      textTransform: "uppercase",
      borderRadius: 4,
      background: solid ? TONE_COLOR[tone] : TONE_BG[tone],
      color: solid ? "#fff" : TONE_COLOR[tone],
      border: solid ? "none" : `1px solid ${TONE_COLOR[tone]}30`,
      lineHeight: 1.3,
    }}>
      {children}
    </span>
  );
}

// ─── Metric (stat tile) ────────────────────────────────────────────────────

export function Metric({
  label,
  value,
  sub,
  tone = "neutral",
  size = "md",
  mono = false,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  tone?: Tone;
  size?: "sm" | "md" | "lg";
  mono?: boolean;
}) {
  const valSize = size === "lg" ? 28 : size === "sm" ? 14 : 20;
  return (
    <div style={{
      padding: 12,
      background: "var(--surface-2)",
      borderRadius: 8,
      border: "1px solid var(--border)",
    }}>
      <div style={{
        fontSize: 10,
        color: "var(--text-3)",
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        marginBottom: 4,
      }}>{label}</div>
      <div style={{
        fontSize: valSize,
        fontWeight: 900,
        color: tone === "neutral" ? "var(--text-1)" : TONE_COLOR[tone],
        letterSpacing: "-0.01em",
        lineHeight: 1.1,
        fontFamily: mono ? "monospace" : "inherit",
      }}>{value}</div>
      {sub && <div style={{ fontSize: 10.5, color: "var(--text-3)", marginTop: 4, lineHeight: 1.4 }}>{sub}</div>}
    </div>
  );
}

// ─── Panel (card) ──────────────────────────────────────────────────────────

export function Panel({
  children,
  title,
  action,
  tone,
  padding = 20,
}: {
  children: ReactNode;
  title?: string;
  action?: ReactNode;
  tone?: Tone;
  padding?: number;
}) {
  return (
    <div style={{
      background: "var(--surface)",
      border: "1px solid var(--border)",
      borderRadius: 12,
      padding,
      borderLeft: tone ? `3px solid ${TONE_COLOR[tone]}` : undefined,
    }}>
      {(title || action) && (
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          marginBottom: 12,
        }}>
          {title && <div style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "var(--text-3)",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}>{title}</div>}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

// ─── Section header ────────────────────────────────────────────────────────

export function SectionHead({
  eyebrow,
  title,
  right,
}: {
  eyebrow?: string;
  title?: string;
  right?: ReactNode;
}) {
  return (
    <div style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-end",
      gap: 12,
      marginBottom: 14,
      flexWrap: "wrap",
    }}>
      <div>
        {eyebrow && <div style={{
          fontSize: 10.5,
          fontWeight: 700,
          color: "var(--saffron)",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          marginBottom: 4,
        }}>{eyebrow}</div>}
        {title && <h2 style={{
          fontSize: 22,
          fontWeight: 800,
          color: "var(--text-1)",
          letterSpacing: "-0.02em",
          lineHeight: 1.2,
          margin: 0,
        }}>{title}</h2>}
      </div>
      {right}
    </div>
  );
}

// ─── Grid ──────────────────────────────────────────────────────────────────

export function Grid({
  children,
  min = 220,
  gap = 12,
}: {
  children: ReactNode;
  min?: number;
  gap?: number;
}) {
  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`,
      gap,
    }}>
      {children}
    </div>
  );
}

// ─── Code inline ───────────────────────────────────────────────────────────

export function Mono({
  children,
  tone,
}: {
  children: ReactNode;
  tone?: Tone;
}) {
  return (
    <code style={{
      fontFamily: "monospace",
      fontSize: "0.92em",
      color: tone ? TONE_COLOR[tone] : "var(--text-1)",
      background: "var(--surface-2)",
      padding: "1px 5px",
      borderRadius: 3,
    }}>{children}</code>
  );
}

// ─── Row (compact data list) ───────────────────────────────────────────────

export function Row({
  label,
  value,
  tone,
}: {
  label: string;
  value: ReactNode;
  tone?: Tone;
}) {
  return (
    <div style={{
      display: "flex",
      justifyContent: "space-between",
      padding: "6px 0",
      borderBottom: "1px solid var(--border)",
      fontSize: 12,
    }}>
      <span style={{ color: "var(--text-3)" }}>{label}</span>
      <span style={{
        color: tone ? TONE_COLOR[tone] : "var(--text-1)",
        fontWeight: 600,
      }}>{value}</span>
    </div>
  );
}

// ─── CTA button ────────────────────────────────────────────────────────────

export function CTA({
  href,
  children,
  tone = "brand",
  size = "md",
  external = false,
}: {
  href: string;
  children: ReactNode;
  tone?: Tone;
  size?: "sm" | "md" | "lg";
  external?: boolean;
}) {
  const pad = size === "lg" ? "14px 26px" : size === "sm" ? "8px 14px" : "10px 20px";
  const fs = size === "lg" ? 14 : size === "sm" ? 12 : 13;
  const isSolid = tone === "brand" || tone === "success" || tone === "danger";
  const style: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: pad,
    fontSize: fs,
    fontWeight: 700,
    textDecoration: "none",
    borderRadius: 8,
    background: isSolid ? TONE_COLOR[tone] : "var(--surface)",
    color: isSolid ? "#fff" : TONE_COLOR[tone],
    border: isSolid ? "none" : `1px solid ${TONE_COLOR[tone]}`,
    transition: "transform 0.12s, opacity 0.12s",
  };
  if (external) {
    return <a href={href} target="_blank" rel="noopener noreferrer" style={style}>{children}</a>;
  }
  return <Link href={href} style={style}>{children}</Link>;
}

// ─── Empty state ───────────────────────────────────────────────────────────

export function EmptyState({
  title,
  hint,
}: {
  title: string;
  hint?: string;
}) {
  return (
    <div style={{
      padding: 32,
      textAlign: "center",
      background: "var(--surface-2)",
      borderRadius: 8,
      border: "1px dashed var(--border)",
    }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-2)", marginBottom: hint ? 4 : 0 }}>{title}</div>
      {hint && <div style={{ fontSize: 11, color: "var(--text-3)" }}>{hint}</div>}
    </div>
  );
}
