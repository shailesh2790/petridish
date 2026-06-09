import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface PgxPanelVariant {
  rsid: string;
  star_allele: string;
  af_india: number;
  af_global: number;
  ratio_india_vs_global: number | null;
  wedge: boolean;
  severity: string;
  cpic_level: string;
  drugs: string[];
  action: string;
  alternatives: string[];
}

export interface PgxHerbInteraction {
  phytochemical: string;
  source_herb: string;
  cyp: string;
  effect: string;
  evidence: string;
  interaction: string;
}

export interface PgxPanelGene {
  gene: string;
  variant_count: number;
  variants: PgxPanelVariant[];
  herb_interactions: PgxHerbInteraction[];
}

export interface PgxPanelResponse {
  summary: {
    variant_count: number;
    gene_count: number;
    wedge_count: number;
    cpic_1a_count: number;
    herb_interaction_count: number;
  };
  top_wedges: PgxPanelVariant[];
  panel: PgxPanelGene[];
  data_sources: string[];
}

const C_DARK: [number, number, number]   = [31, 26, 20];
const C_GREY: [number, number, number]   = [107, 95, 79];
const C_SAFFRON: [number, number, number]= [255, 107, 53];
const C_TEAL: [number, number, number]   = [0, 191, 165];
const C_RED:  [number, number, number]   = [190, 18, 60];

export function exportPgxPanelPdf(data: PgxPanelResponse) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  let y = 48;

  // Brand bar
  doc.setFillColor(...C_SAFFRON);
  doc.rect(40, 36, 4, 28, "F");
  doc.setFillColor(...C_TEAL);
  doc.rect(44, 36, 4, 28, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...C_DARK);
  doc.text("IndoPGx — Indian Pharmacogenomic Panel", 56, 56);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...C_GREY);
  y = 78;
  doc.text(
    `${data.summary.variant_count} variants · ${data.summary.gene_count} genes · ${data.summary.wedge_count} India wedges · ${data.summary.cpic_1a_count} CPIC 1A · ${data.summary.herb_interaction_count} herb–CYP entries`,
    56, y,
  );
  y += 18;
  doc.setFontSize(9);
  doc.text(`Generated ${new Date().toISOString().slice(0, 19).replace("T", " ")} UTC · PetriDish · bioreason-india.vercel.app`, 56, y);
  y += 22;

  // Top wedges table
  if (data.top_wedges.length > 0) {
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...C_SAFFRON);
    doc.text("Top India-specific wedge variants", 56, y);
    y += 6;

    autoTable(doc, {
      startY: y + 8,
      head: [["rsID", "Allele", "India %", "Global %", "Ratio", "CPIC", "Drugs"]],
      body: data.top_wedges.map((v) => [
        v.rsid,
        v.star_allele,
        (v.af_india * 100).toFixed(1),
        (v.af_global * 100).toFixed(1),
        v.ratio_india_vs_global ? `${v.ratio_india_vs_global.toFixed(1)}×` : "—",
        v.cpic_level,
        v.drugs.slice(0, 3).join(", "),
      ]),
      headStyles: { fillColor: C_SAFFRON, textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 8.5, textColor: C_DARK },
      alternateRowStyles: { fillColor: [253, 246, 240] },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - autoTable adds finalY at runtime
    y = (doc.lastAutoTable?.finalY ?? y) + 20;
  }

  // Per-gene panel
  for (const g of data.panel) {
    if (y > 720) { doc.addPage(); y = 50; }

    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...C_TEAL);
    doc.text(`${g.gene}`, 56, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...C_GREY);
    doc.text(`${g.variant_count} variant${g.variant_count === 1 ? "" : "s"} · ${g.herb_interactions.length} herb interaction${g.herb_interactions.length === 1 ? "" : "s"}`, 56 + doc.getTextWidth(g.gene) + 8, y);

    autoTable(doc, {
      startY: y + 8,
      head: [["rsID · Allele", "India / Global", "CPIC", "Severity", "Drugs", "Action"]],
      body: g.variants.map((v) => [
        `${v.rsid}\n${v.star_allele}`,
        `${(v.af_india * 100).toFixed(1)}% / ${(v.af_global * 100).toFixed(1)}%`,
        v.cpic_level,
        v.severity,
        v.drugs.slice(0, 4).join(", "),
        v.action,
      ]),
      headStyles: { fillColor: C_TEAL, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: C_DARK, valign: "top" },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 3) {
          const sev = data.cell.raw as string;
          if (sev === "HIGH") data.cell.styles.textColor = C_RED;
          else if (sev === "MODERATE") data.cell.styles.textColor = C_SAFFRON;
        }
      },
      columnStyles: {
        0: { cellWidth: 70 },
        1: { cellWidth: 80 },
        2: { cellWidth: 35 },
        3: { cellWidth: 50 },
        4: { cellWidth: 110 },
      },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - autoTable runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 10;

    if (g.herb_interactions.length > 0) {
      if (y > 720) { doc.addPage(); y = 50; }
      doc.setFontSize(9.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...C_TEAL);
      doc.text(`Ayurvedic ${g.gene} interactions`, 60, y);
      autoTable(doc, {
        startY: y + 6,
        head: [["Phytochemical", "Herb", "Effect", "Evidence", "Interaction"]],
        body: g.herb_interactions.map((h) => [
          h.phytochemical, h.source_herb, h.effect, h.evidence, h.interaction,
        ]),
        headStyles: { fillColor: [200, 230, 225], textColor: C_DARK, fontSize: 8 },
        bodyStyles: { fontSize: 7.5, textColor: C_DARK },
        margin: { left: 60, right: 40 },
      });
      // @ts-expect-error - autoTable runtime field
      y = (doc.lastAutoTable?.finalY ?? y) + 18;
    } else {
      y += 8;
    }
  }

  // Data sources
  if (y > 700) { doc.addPage(); y = 50; }
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...C_DARK);
  doc.text("Data sources", 56, y); y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  for (const s of data.data_sources) {
    doc.text(`• ${s}`, 60, y); y += 12;
  }
  y += 10;
  doc.setFontSize(8);
  doc.setTextColor(...C_GREY);
  doc.text(
    "PetriDish IndoPGx is decision support, not a substitute for clinical PGx testing. See /methods for live data state.",
    56, y, { maxWidth: W - 96 },
  );

  doc.save(`indopgx-panel-${new Date().toISOString().slice(0, 10)}.pdf`);
}
