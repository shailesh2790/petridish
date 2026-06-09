"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { exportAyurBridgeCertificatePdf, CertificatePayload } from "@/lib/exportAyurBridgeCertificatePdf";

interface HerbInteraction {
  phytochemical: string;
  source_herb: string;
  cyp: string;
  effect: string;
  evidence: string;
  interaction: string;
}

interface PgxGene {
  gene: string;
  herb_interactions: HerbInteraction[];
}

interface PanelResponse {
  panel: PgxGene[];
}

// Six classical Ayurvedic actives we have rich CYP overlay data for.
const PRESETS = [
  { phyto: "Curcumin",       herb: "Curcuma longa (Haridra)",       indication: "Inflammation · Hepatoprotective" },
  { phyto: "Piperine",       herb: "Piper nigrum (Marich)",          indication: "Bioavailability enhancer · Digestive" },
  { phyto: "Berberine",      herb: "Berberis aristata (Daruharidra)",indication: "Glycaemic control · Antimicrobial" },
  { phyto: "Withaferin A",   herb: "Withania somnifera (Ashwagandha)",indication: "Adaptogen · Anti-stress" },
  { phyto: "Glycyrrhizin",   herb: "Glycyrrhiza glabra (Yashtimadhu)",indication: "Ulcer · Anti-tussive" },
  { phyto: "Andrographolide",herb: "Andrographis paniculata (Kalmegh)",indication: "Anti-pyretic · Immunomodulator" },
];

export default function AyurBridgePage() {
  const { fetchWithAuth } = useAuth();
  const [phyto, setPhyto] = useState("Curcumin");
  const [herb, setHerb] = useState("Curcuma longa (Haridra)");
  const [indication, setIndication] = useState("Inflammation · Hepatoprotective");
  const [batchId, setBatchId] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [certificate, setCertificate] = useState<CertificatePayload | null>(null);

  const applyPreset = (i: number) => {
    setPhyto(PRESETS[i].phyto);
    setHerb(PRESETS[i].herb);
    setIndication(PRESETS[i].indication);
  };

  const generate = async () => {
    if (!phyto.trim() || loading) return;
    setLoading(true); setError(null); setCertificate(null);
    try {
      const r = await fetchWithAuth("/api/pgx/india_panel");
      const d: PanelResponse = await r.json();
      if (!r.ok) throw new Error("Failed to load CYP overlay");

      const phytoLc = phyto.trim().toLowerCase();
      const matchedInteractions: Array<HerbInteraction & { gene: string }> = [];
      const affectedGenes = new Set<string>();
      for (const g of d.panel) {
        for (const h of g.herb_interactions) {
          if (h.phytochemical.toLowerCase() === phytoLc) {
            matchedInteractions.push({ ...h, gene: g.gene });
            affectedGenes.add(g.gene);
          }
        }
      }

      const severity = (() => {
        if (matchedInteractions.some((m) => m.effect.includes("inducer") || m.effect.includes("inhibitor") && m.evidence.toLowerCase().includes("clinical"))) return "MODERATE";
        if (matchedInteractions.length > 0) return "LOW";
        return "INFO";
      })();

      const payload: CertificatePayload = {
        certificate_id: `PD-AYB-${Date.now().toString(36).toUpperCase()}`,
        generated_at: new Date().toISOString(),
        phytochemical: phyto.trim(),
        source_herb: herb.trim(),
        indication: indication.trim(),
        batch_id: batchId.trim() || "—",
        manufacturer: manufacturer.trim() || "—",
        cyp_interactions: matchedInteractions,
        affected_genes: Array.from(affectedGenes),
        overall_severity: severity,
        decision: matchedInteractions.length === 0
          ? "No documented CYP interactions in PetriDish knowledge layer. Standard label."
          : `${matchedInteractions.length} documented CYP interaction${matchedInteractions.length === 1 ? "" : "s"}. Add label warning for concomitant CYP substrate use.`,
        data_sources: [
          "IMPPAT 2.0 (IIT-Madras curated phytochemistry)",
          "PharmGKB Clinical Annotations + CPIC guidelines",
          "Published Phase-1 PK / clinical literature (curated PMIDs)",
        ],
      };

      setCertificate(payload);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(false);
    }
  };

  const sevColor = (s: string): string => {
    if (s === "HIGH") return "var(--red)";
    if (s === "MODERATE") return "var(--saffron)";
    if (s === "LOW") return "var(--amber)";
    return "var(--teal)";
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">Flagship · AyurBridge</span>
            <span className="badge badge-teal">CDSCO-aligned · AYUSH integration</span>
            <span style={{ color: "var(--text-3)", fontSize: 12 }}>
              Phytochemical safety · CYP overlay · Certificate-ready PDF
            </span>
          </div>
          <h1 style={{ fontSize: 38, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 14 }}>
            <span className="gradient-text-india">Ayur</span>
            <span style={{ color: "var(--text-1)" }}>Bridge</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, maxWidth: 880, lineHeight: 1.7 }}>
            AYUSH formulations need CYP-interaction transparency to enter modern pharmacy and hospital
            integrative-medicine programs. AyurBridge generates a PetriDish Safety Brief — the
            phytochemical, source herb, indication, documented CYP interactions, affected drug classes,
            label recommendation — formatted for CDSCO submission, AYUSH ministry audit, or hospital P&amp;T
            committee review.
          </p>
        </div>

        {/* Pipeline */}
        <div className="card" style={{ padding: 22, marginBottom: 28 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, alignItems: "stretch" }}>
            <div>
              <div style={{ fontSize: 24, marginBottom: 6 }}>🌿</div>
              <div style={{ fontWeight: 700, color: "var(--text-1)", marginBottom: 4 }}>1 · Ingredient</div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>
                Pick the active phytochemical. IMPPAT 100-compound roster pre-loaded; 500-compound
                expansion is the next milestone with ACTREC.
              </div>
            </div>
            <div>
              <div style={{ fontSize: 24, marginBottom: 6 }}>⚗️</div>
              <div style={{ fontWeight: 700, color: "var(--text-1)", marginBottom: 4 }}>2 · CYP overlay</div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>
                We look up every documented CYP-enzyme interaction from PharmGKB + curated Indian PK
                literature. Strong inhibitors / inducers surface label warnings.
              </div>
            </div>
            <div>
              <div style={{ fontSize: 24, marginBottom: 6 }}>📜</div>
              <div style={{ fontWeight: 700, color: "var(--text-1)", marginBottom: 4 }}>3 · Certificate</div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>
                Download a PDF Safety Brief — batch ID, manufacturer, evidence grades, drug classes
                affected, label recommendation. Ready for regulatory or hospital submission.
              </div>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="card" style={{ padding: 24, marginBottom: 28 }}>
          <div className="section-label" style={{ marginBottom: 12 }}>Generate Safety Brief</div>

          {/* Preset chips */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
            {PRESETS.map((p, i) => (
              <button
                key={p.phyto}
                onClick={() => applyPreset(i)}
                style={{
                  padding: "5px 11px",
                  borderRadius: 99,
                  border: "1px solid var(--border)",
                  background: phyto === p.phyto ? "var(--saffron-dim)" : "var(--surface-2)",
                  color: phyto === p.phyto ? "var(--saffron)" : "var(--text-2)",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  transition: "all 0.15s",
                }}
              >
                {p.phyto}
              </button>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700 }}>Phytochemical</label>
              <input
                className="input-bio"
                value={phyto}
                onChange={(e) => setPhyto(e.target.value)}
                placeholder="e.g. Curcumin"
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700 }}>Source herb</label>
              <input
                className="input-bio"
                value={herb}
                onChange={(e) => setHerb(e.target.value)}
                placeholder="e.g. Curcuma longa"
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }}
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 16 }}>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700 }}>Indication</label>
              <input
                className="input-bio"
                value={indication}
                onChange={(e) => setIndication(e.target.value)}
                placeholder="e.g. Inflammation"
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700 }}>Batch ID (optional)</label>
              <input
                className="input-bio"
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
                placeholder="e.g. CUR-2026-001"
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700 }}>Manufacturer (optional)</label>
              <input
                className="input-bio"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                placeholder="e.g. Himalaya Wellness"
                style={{ width: "100%", padding: "10px 12px", marginTop: 4 }}
              />
            </div>
          </div>

          <button
            className="btn-primary"
            onClick={generate}
            disabled={loading || !phyto.trim()}
            style={{ padding: "10px 22px", fontSize: 14 }}
          >
            {loading ? "Generating…" : "Generate Safety Brief →"}
          </button>
          {error && <div style={{ color: "var(--red)", fontSize: 13, marginTop: 10 }}>{error}</div>}
        </div>

        {/* Certificate result */}
        {certificate && (
          <div className="card" style={{ padding: 24, marginBottom: 28, borderColor: sevColor(certificate.overall_severity) }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em" }}>
                  CERTIFICATE · {certificate.certificate_id}
                </div>
                <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>
                  PetriDish Safety Brief
                </div>
                <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 4 }}>
                  {certificate.phytochemical} · {certificate.source_herb}
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
                <span style={{
                  padding: "5px 14px", borderRadius: 99, fontSize: 12, fontWeight: 700,
                  color: sevColor(certificate.overall_severity),
                  background: "transparent",
                  border: `1px solid ${sevColor(certificate.overall_severity)}`,
                  letterSpacing: "0.06em",
                }}>{certificate.overall_severity}</span>
                <button
                  className="btn-primary"
                  onClick={() => exportAyurBridgeCertificatePdf(certificate)}
                  style={{ padding: "7px 14px", fontSize: 12 }}
                >
                  ↓ Download Certificate PDF
                </button>
              </div>
            </div>

            <div style={{ padding: 14, background: "var(--surface-2)", borderRadius: 10, marginBottom: 16, borderLeft: `3px solid ${sevColor(certificate.overall_severity)}` }}>
              <div className="section-label" style={{ marginBottom: 4 }}>Label decision</div>
              <div style={{ fontSize: 14, color: "var(--text-1)" }}>{certificate.decision}</div>
            </div>

            {certificate.cyp_interactions.length > 0 && (
              <>
                <div className="section-label" style={{ color: "var(--teal)", marginBottom: 10 }}>
                  Documented CYP interactions ({certificate.cyp_interactions.length})
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
                  {certificate.cyp_interactions.map((c, i) => (
                    <div key={i} style={{ background: "var(--teal-dim)", padding: 12, borderRadius: 8, border: "1px solid rgba(0,191,165,0.25)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <div style={{ fontWeight: 700, color: "var(--text-1)" }}>
                          {c.gene} — {c.effect}
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.06em" }}>
                          {c.evidence.toUpperCase()}
                        </div>
                      </div>
                      <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.55 }}>{c.interaction}</div>
                    </div>
                  ))}
                </div>
              </>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, fontSize: 12, color: "var(--text-2)" }}>
              <div><strong style={{ color: "var(--text-1)" }}>Indication:</strong> {certificate.indication}</div>
              <div><strong style={{ color: "var(--text-1)" }}>Batch:</strong> {certificate.batch_id}</div>
              <div><strong style={{ color: "var(--text-1)" }}>Manufacturer:</strong> {certificate.manufacturer}</div>
              <div><strong style={{ color: "var(--text-1)" }}>Affected genes:</strong> {certificate.affected_genes.join(", ") || "—"}</div>
            </div>
          </div>
        )}

        {/* Sister modules */}
        <div style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 12 }}>Go deeper</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
            <Link href="/herbcheck" style={{ textDecoration: "none" }}>
              <div className="card" style={{ padding: 18, cursor: "pointer" }}>
                <div style={{ fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>HerbCheck →</div>
                <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>
                  Live herb-drug interaction checker with IBM MAMMAL DTI predictions. 24 phytochemicals × 8 CYPs · 192 binding scores.
                </div>
              </div>
            </Link>
            <Link href="/validate" style={{ textDecoration: "none" }}>
              <div className="card" style={{ padding: 18, cursor: "pointer" }}>
                <div style={{ fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>Ayurveda Validation →</div>
                <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>
                  Check a classical formulation&apos;s claimed indication against published mechanism + IMPPAT phytochemistry.
                </div>
              </div>
            </Link>
            <Link href="/pgx" style={{ textDecoration: "none" }}>
              <div className="card" style={{ padding: 18, cursor: "pointer" }}>
                <div style={{ fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>IndoPGx →</div>
                <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>
                  See the variant side of the CYP overlay — 55 PGx variants across 30 genes with Indian frequencies.
                </div>
              </div>
            </Link>
          </div>
        </div>

      </div>
    </main>
  );
}
