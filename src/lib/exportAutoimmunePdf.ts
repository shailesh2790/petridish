import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface HLAAssociation {
  allele: string;
  af_india: number;
  af_european: number;
  or: number;
  pmid: string;
  cohort: string;
  subpop: Record<string, number>;
}

export interface AyurvedicImmunoCompound {
  phytochemical: string;
  source_herb: string;
  targets: string[];
  diseases: string[];
  evidence: string;
  pmid: string;
  note: string;
}

export interface DiseaseCard {
  id: string;
  name: string;
  india_prevalence_pct: number;
  global_prevalence_pct: number;
  india_vs_global_ratio: number;
  burden_note: string;
  india_phenotype: string;
  key_hla: string[];
  first_line_drugs: string[];
  biologics: string[];
  ayurvedic_candidates: string[];
  pgx_flags: string[];
  pmids: string[];
  hla_associations: HLAAssociation[];
  ayurvedic_overlay: AyurvedicImmunoCompound[];
}

export interface HLAWedge {
  allele: string;
  af_india: number;
  af_european: number;
  ratio: number;
  direction: string;
  top_disease: string | null;
  top_or: number | null;
}

export interface AutoimmunePanel {
  summary: {
    disease_count: number;
    hla_allele_count: number;
    hla_wedge_count: number;
    ayurvedic_compound_count: number;
    rct_grade_compound_count: number;
    pathway_target_count: number;
  };
  hla_wedges: HLAWedge[];
  diseases: DiseaseCard[];
  hla_atlas: Array<{
    allele: string;
    af_india: number;
    af_european: number;
    diseases: Array<{ name: string; or: number; pmid: string; cohort: string }>;
    subpop: Record<string, number>;
    note: string;
  }>;
  ayurvedic_overlay: AyurvedicImmunoCompound[];
  pathway_target_counts: Record<string, number>;
  data_sources: string[];
  disclaimer: string;
}

const C_DARK: [number, number, number]   = [31, 26, 20];
const C_GREY: [number, number, number]   = [107, 95, 79];
const C_SAFFRON: [number, number, number]= [255, 107, 53];
const C_TEAL: [number, number, number]   = [0, 191, 165];

export function exportAutoimmunePdf(data: AutoimmunePanel) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  let y = 50;

  // Brand bar
  doc.setFillColor(...C_SAFFRON);
  doc.rect(40, 36, 4, 28, "F");
  doc.setFillColor(...C_TEAL);
  doc.rect(44, 36, 4, 28, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...C_DARK);
  doc.text("IndiaAuto — Autoimmune Intelligence Brief", 56, 56);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...C_GREY);
  y = 80;
  doc.text(
    `${data.summary.disease_count} diseases · ${data.summary.hla_allele_count} HLA alleles · ${data.summary.hla_wedge_count} India wedges · ${data.summary.ayurvedic_compound_count} Ayurvedic compounds (${data.summary.rct_grade_compound_count} RCT-grade)`,
    56, y,
  );
  y += 16;
  doc.setFontSize(9);
  doc.text(`Generated ${new Date().toISOString().slice(0, 19).replace("T", " ")} UTC · bioreason-india.vercel.app`, 56, y);
  y += 22;

  // HLA wedges table
  if (data.hla_wedges.length > 0) {
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...C_SAFFRON);
    doc.text("HLA wedges — India vs Europe", 56, y);
    autoTable(doc, {
      startY: y + 8,
      head: [["Allele", "Direction", "India %", "Europe %", "Ratio", "Top disease", "OR"]],
      body: data.hla_wedges.map((w) => [
        w.allele, w.direction,
        (w.af_india * 100).toFixed(1),
        (w.af_european * 100).toFixed(1),
        `${w.ratio.toFixed(1)}x`,
        w.top_disease || "—",
        w.top_or?.toString() || "—",
      ]),
      headStyles: { fillColor: C_SAFFRON, textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 8.5, textColor: C_DARK },
      alternateRowStyles: { fillColor: [253, 246, 240] },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 20;
  }

  // Per-disease pages
  for (const d of data.diseases) {
    if (y > 660) { doc.addPage(); y = 50; }
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...C_TEAL);
    doc.text(`${d.name}`, 56, y);
    doc.setFontSize(9);
    doc.setTextColor(...C_GREY);
    const ratio = d.india_vs_global_ratio;
    doc.text(`India ${d.india_prevalence_pct}% · Global ${d.global_prevalence_pct}% · ${ratio}×`, 56 + doc.getTextWidth(d.name) + 14, y);
    y += 14;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...C_DARK);
    const phenoLines = doc.splitTextToSize(`India phenotype: ${d.india_phenotype}`, W - 112);
    doc.text(phenoLines, 56, y); y += phenoLines.length * 11 + 6;

    const burdenLines = doc.splitTextToSize(d.burden_note, W - 112);
    doc.text(burdenLines, 56, y); y += burdenLines.length * 11 + 8;

    // HLA + therapeutic table
    if (d.hla_associations.length > 0) {
      autoTable(doc, {
        startY: y,
        head: [["HLA allele", "OR", "India %", "Europe %", "PMID", "Cohort"]],
        body: d.hla_associations.map((h) => [
          h.allele, h.or.toString(),
          (h.af_india * 100).toFixed(1),
          (h.af_european * 100).toFixed(1),
          h.pmid, h.cohort,
        ]),
        headStyles: { fillColor: C_TEAL, textColor: 255, fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: C_DARK },
        margin: { left: 56, right: 40 },
      });
      // @ts-expect-error - runtime field
      y = (doc.lastAutoTable?.finalY ?? y) + 8;
    }

    doc.setFontSize(9);
    doc.setTextColor(...C_DARK);
    doc.text(`First-line: ${d.first_line_drugs.join(", ")}`, 56, y); y += 11;
    doc.text(`Biologics:  ${d.biologics.join(", ")}`, 56, y); y += 11;
    doc.setTextColor(...C_SAFFRON);
    doc.text(`PGx flags:  ${d.pgx_flags.join(", ")}`, 56, y); y += 11;
    doc.setTextColor(...C_TEAL);
    const ayurNames = d.ayurvedic_overlay.map((a) => a.evidence.includes("RCT") ? `${a.phytochemical}*` : a.phytochemical).join(", ");
    const ayurLines = doc.splitTextToSize(`Ayurvedic (${d.ayurvedic_overlay.length}): ${ayurNames}`, W - 112);
    doc.text(ayurLines, 56, y); y += ayurLines.length * 11 + 12;
  }

  if (y > 700) { doc.addPage(); y = 50; }
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...C_DARK);
  doc.text("Data sources", 56, y); y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  for (const s of data.data_sources) { doc.text(`• ${s}`, 60, y); y += 12; }
  y += 8;
  doc.setFontSize(8);
  const disclaim = doc.splitTextToSize(`* = RCT-grade clinical evidence. ${data.disclaimer}`, W - 112);
  doc.text(disclaim, 56, y);

  doc.save(`indiaauto-brief-${new Date().toISOString().slice(0, 10)}.pdf`);
}
