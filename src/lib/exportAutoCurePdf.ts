import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface ModernDrug {
  name: string; class: string; primary_target: string;
  pathway_ids: string[]; diseases: string[]; biologic: boolean;
  india_cost_inr: number; available_india: boolean;
  pgx_flags: string[]; rationale: string;
}

export interface AyurvedicCompound {
  name: string; source: string; sanskrit: string;
  pathway_ids: string[]; primary_targets: string[]; mechanism: string;
  diseases: string[]; evidence_tier: string; best_pmid: string; best_study: string;
  safe_dose_mg: number; max_dose_mg: number;
  bioavailability_note: string; india_cost_inr: number;
  contraindications: Array<{ context: string; severity: string; reason: string }>;
  triggered_contraindications: Array<{ context: string; severity: string; reason: string }>;
  absolute_block: boolean;
}

export interface PathwayPanel {
  id: string; name: string; core_genes: string[]; diseases: string[];
  india_note: string; reactome_id: string;
  modern_drugs: ModernDrug[]; ayurvedic_candidates: AyurvedicCompound[];
  candidate_count: number;
}

export interface ResearchWedge {
  id: string; title: string; spec_section: string;
  phenotype_match: string[]; cohort_ask: string;
  grant_fit: string; novelty: string;
}

export interface AutoCureResponse {
  disease: string;
  summary: {
    pathway_count: number; modern_drug_total: number;
    biologic_count: number; ayurvedic_total: number;
    rct_grade_ayurvedic: number; triggered_contraindication_count: number;
    research_wedges_count: number;
  };
  pathway_panel: PathwayPanel[];
  triggered_contraindications: Array<{ compound: string; context: string; severity: string; reason: string }>;
  ifn_signature: {
    score: number | null; tier: string; n_genes_matched: number;
    genes_matched?: string[]; threshold_india_sle: number; interpretation: string;
  };
  research_wedges: ResearchWedge[];
  data_sources: string[];
  guardrail: { status: string; notice: string; validation_roadmap_url: string };
}

const C_DARK: [number, number, number]   = [31, 26, 20];
const C_GREY: [number, number, number]   = [107, 95, 79];
const C_SAFFRON: [number, number, number]= [255, 107, 53];
const C_TEAL: [number, number, number]   = [0, 191, 165];
const C_RED:  [number, number, number]   = [190, 18, 60];
const C_PURPLE:[number, number, number]  = [109, 40, 217];

export function exportAutoCurePdf(d: AutoCureResponse) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  let y = 50;

  // Brand bar
  doc.setFillColor(...C_SAFFRON);
  doc.rect(40, 36, 4, 28, "F");
  doc.setFillColor(...C_TEAL);
  doc.rect(44, 36, 4, 28, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...C_DARK);
  doc.text(`AutoCure — ${d.disease} therapeutic rationale`, 56, 56);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...C_GREY);
  y = 78;
  doc.text(
    `${d.summary.pathway_count} pathways · ${d.summary.modern_drug_total} modern drugs (${d.summary.biologic_count} biologic) · ${d.summary.ayurvedic_total} Ayurvedic (${d.summary.rct_grade_ayurvedic} RCT-grade) · ${d.summary.triggered_contraindication_count} contraindicated`,
    56, y,
  );
  y += 16;
  doc.setFontSize(9);
  doc.text(`Generated ${new Date().toISOString().slice(0, 19).replace("T", " ")} UTC · PetriDish · bioreason-india.vercel.app`, 56, y);
  y += 22;

  // Contraindications first — safety-first
  if (d.triggered_contraindications.length > 0) {
    doc.setFillColor(252, 232, 235);
    doc.setDrawColor(...C_RED); doc.setLineWidth(1.5);
    autoTable(doc, {
      startY: y,
      head: [["⚠ DO NOT PRESCRIBE", "Severity", "Reason"]],
      body: d.triggered_contraindications.map((c) => [
        `${c.compound}\n(${c.context})`, c.severity, c.reason,
      ]),
      headStyles: { fillColor: C_RED, textColor: 255, fontSize: 9.5 },
      bodyStyles: { fontSize: 8.5, textColor: C_DARK, valign: "top" },
      columnStyles: { 0: { cellWidth: 130 }, 1: { cellWidth: 55, halign: "center" } },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 18;
  }

  // IFN
  if (d.ifn_signature.score !== null) {
    if (y > H - 100) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_TEAL);
    doc.text("India-calibrated IFN signature", 56, y); y += 14;
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...C_DARK);
    doc.text(`Score: ${d.ifn_signature.score?.toFixed(2)} · tier: ${d.ifn_signature.tier} · threshold (India SLE): ${d.ifn_signature.threshold_india_sle}`, 56, y);
    y += 12;
    const intLines = doc.splitTextToSize(d.ifn_signature.interpretation, W - 112);
    doc.setFontSize(9); doc.text(intLines, 56, y); y += intLines.length * 11 + 14;
  }

  // Per-pathway panel
  for (const p of d.pathway_panel) {
    if (y > H - 200) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(...C_TEAL);
    doc.text(`${p.name}`, 56, y);
    doc.setFontSize(9); doc.setTextColor(...C_GREY);
    doc.text(`(${p.id}) · core genes: ${p.core_genes.join(", ")}`, 56 + doc.getTextWidth(p.name) + 8, y);
    y += 14;
    doc.setFont("helvetica", "italic"); doc.setFontSize(9); doc.setTextColor(...C_SAFFRON);
    const inLines = doc.splitTextToSize(`India context: ${p.india_note}`, W - 112);
    doc.text(inLines, 56, y); y += inLines.length * 11 + 6;
    doc.setFont("helvetica", "normal");

    if (p.modern_drugs.length > 0) {
      autoTable(doc, {
        startY: y,
        head: [["Modern drug", "Class · Target", "₹/mo (India)", "PGx flag · Rationale"]],
        body: p.modern_drugs.map((dr) => [
          `${dr.name}${dr.biologic ? " (biologic)" : ""}`,
          `${dr.class} · ${dr.primary_target}`,
          dr.available_india ? `₹${dr.india_cost_inr}` : "—",
          [dr.pgx_flags.join(" · "), dr.rationale].filter(Boolean).join(" — "),
        ]),
        headStyles: { fillColor: C_TEAL, textColor: 255, fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: C_DARK, valign: "top" },
        columnStyles: { 0: { cellWidth: 100 }, 1: { cellWidth: 100 }, 2: { cellWidth: 55 } },
        margin: { left: 56, right: 40 },
      });
      // @ts-expect-error - runtime field
      y = (doc.lastAutoTable?.finalY ?? y) + 8;
    }

    if (p.ayurvedic_candidates.length > 0) {
      autoTable(doc, {
        startY: y,
        head: [["Ayurvedic", "Source", "Evidence · PMID", "Mechanism · Targets · ⚠"]],
        body: p.ayurvedic_candidates.map((a) => {
          const warn = a.absolute_block ? " ⚠ CONTRAINDICATED" : "";
          const contraText = a.triggered_contraindications.map((c) => `[${c.severity}] ${c.context}`).join(" · ");
          return [
            `${a.name}${warn}`,
            `${a.source}${a.sanskrit !== "—" ? ` (${a.sanskrit})` : ""}`,
            `${a.evidence_tier}\nPMID ${a.best_pmid}`,
            [a.mechanism, contraText && `⚠ ${contraText}`].filter(Boolean).join("\n"),
          ];
        }),
        headStyles: { fillColor: C_SAFFRON, textColor: 255, fontSize: 8.5 },
        bodyStyles: { fontSize: 7.8, textColor: C_DARK, valign: "top" },
        didParseCell: (data) => {
          if (data.section === "body" && data.column.index === 0) {
            const txt = String(data.cell.raw || "");
            if (txt.includes("CONTRAINDICATED")) data.cell.styles.textColor = C_RED;
          }
        },
        columnStyles: { 0: { cellWidth: 90 }, 1: { cellWidth: 80 }, 2: { cellWidth: 75 } },
        margin: { left: 56, right: 40 },
      });
      // @ts-expect-error - runtime field
      y = (doc.lastAutoTable?.finalY ?? y) + 16;
    } else {
      y += 6;
    }
  }

  // Research wedges
  if (d.research_wedges.length > 0) {
    if (y > H - 180) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(...C_PURPLE);
    doc.text("Open research wedges (BIRAC / ICMR / AYUSH grant candidates)", 56, y); y += 8;
    autoTable(doc, {
      startY: y + 6,
      head: [["Title", "Spec", "Novelty", "Cohort ask", "Grant fit"]],
      body: d.research_wedges.map((w) => [w.title, w.spec_section, w.novelty, w.cohort_ask, w.grant_fit]),
      headStyles: { fillColor: C_PURPLE, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: C_DARK, valign: "top" },
      columnStyles: { 0: { cellWidth: 90 }, 1: { cellWidth: 30 }, 4: { cellWidth: 90 } },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 14;
  }

  // Footer
  if (y > H - 80) { doc.addPage(); y = H - 80; }
  doc.setDrawColor(...C_GREY); doc.setLineWidth(0.5);
  doc.line(56, H - 60, W - 40, H - 60);
  doc.setFontSize(7.5); doc.setTextColor(...C_GREY);
  const dl = doc.splitTextToSize(
    `${d.guardrail.notice} Sources: ${d.data_sources.join("; ")}. Validation cohort recruitment: bioreason-india.vercel.app${d.guardrail.validation_roadmap_url}.`,
    W - 96,
  );
  doc.text(dl, 56, H - 48);

  doc.save(`autocure-${d.disease.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
