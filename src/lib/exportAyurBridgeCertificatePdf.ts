import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface CYPInteractionWithGene {
  phytochemical: string;
  source_herb: string;
  cyp: string;
  effect: string;
  evidence: string;
  interaction: string;
  gene: string;
}

export interface CertificatePayload {
  certificate_id: string;
  generated_at: string;
  phytochemical: string;
  source_herb: string;
  indication: string;
  batch_id: string;
  manufacturer: string;
  cyp_interactions: CYPInteractionWithGene[];
  affected_genes: string[];
  overall_severity: string;
  decision: string;
  data_sources: string[];
}

const C_DARK: [number, number, number]   = [31, 26, 20];
const C_GREY: [number, number, number]   = [107, 95, 79];
const C_SAFFRON: [number, number, number]= [255, 107, 53];
const C_TEAL: [number, number, number]   = [0, 191, 165];
const C_RED:  [number, number, number]   = [190, 18, 60];
const C_AMBER:[number, number, number]   = [180, 83, 9];

function sevColor(s: string): [number, number, number] {
  if (s === "HIGH") return C_RED;
  if (s === "MODERATE") return C_SAFFRON;
  if (s === "LOW") return C_AMBER;
  return C_TEAL;
}

export function exportAyurBridgeCertificatePdf(c: CertificatePayload) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  let y = 50;

  // Saffron + teal brand bar
  doc.setFillColor(...C_SAFFRON);
  doc.rect(40, 40, 4, 32, "F");
  doc.setFillColor(...C_TEAL);
  doc.rect(44, 40, 4, 32, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_GREY);
  doc.text("PetriDish · AyurBridge", 56, 52);

  doc.setFontSize(20);
  doc.setTextColor(...C_DARK);
  doc.text("Phytochemical Safety Brief", 56, 72);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  doc.text(`Certificate ID: ${c.certificate_id}`, 56, 86);
  doc.text(`Generated: ${c.generated_at.slice(0, 19).replace("T", " ")} UTC`, 56, 98);

  // Severity badge top-right
  const [sr, sg, sb] = sevColor(c.overall_severity);
  doc.setFillColor(sr, sg, sb);
  doc.roundedRect(W - 130, 50, 90, 24, 4, 4, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(c.overall_severity, W - 85, 66, { align: "center" });

  y = 120;

  // Product block
  doc.setFillColor(248, 244, 236);
  doc.rect(40, y - 8, W - 80, 84, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...C_DARK);
  doc.text(c.phytochemical, 56, y + 8);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...C_GREY);
  doc.text(`Source herb: ${c.source_herb}`, 56, y + 24);
  doc.text(`Indication: ${c.indication}`, 56, y + 38);
  doc.text(`Batch: ${c.batch_id}    Manufacturer: ${c.manufacturer}`, 56, y + 52);
  doc.text(`Affected CYP genes: ${c.affected_genes.join(", ") || "—"}`, 56, y + 66);
  y += 96;

  // Label decision
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_SAFFRON);
  doc.text("Label decision", 56, y); y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...C_DARK);
  const decisionLines = doc.splitTextToSize(c.decision, W - 112);
  doc.text(decisionLines, 56, y);
  y += decisionLines.length * 14 + 16;

  // CYP interactions
  if (c.cyp_interactions.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...C_TEAL);
    doc.text(`Documented CYP interactions (${c.cyp_interactions.length})`, 56, y);

    autoTable(doc, {
      startY: y + 8,
      head: [["Gene", "Effect", "Evidence", "Interaction"]],
      body: c.cyp_interactions.map((ci) => [ci.gene, ci.effect, ci.evidence, ci.interaction]),
      headStyles: { fillColor: C_TEAL, textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 8.5, textColor: C_DARK, valign: "top" },
      alternateRowStyles: { fillColor: [240, 250, 248] },
      columnStyles: {
        0: { cellWidth: 60 },
        1: { cellWidth: 80 },
        2: { cellWidth: 90 },
      },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - autoTable runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 20;
  } else {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(10);
    doc.setTextColor(...C_GREY);
    doc.text("No CYP interactions documented in PetriDish knowledge layer.", 56, y);
    y += 24;
  }

  if (y > H - 140) { doc.addPage(); y = 50; }

  // Data sources
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_DARK);
  doc.text("Data sources", 56, y); y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  for (const s of c.data_sources) {
    doc.text(`• ${s}`, 60, y); y += 12;
  }
  y += 12;

  // Footer disclaimer
  doc.setDrawColor(...C_GREY);
  doc.line(56, y, W - 40, y); y += 14;
  doc.setFontSize(8);
  doc.setTextColor(...C_GREY);
  const disclaimer = "This Safety Brief is decision-support output from PetriDish (bioreason-india.vercel.app), aggregating PharmGKB, CPIC, and curated Indian PK literature. It is not a regulatory approval and does not substitute for a licensed CDSCO / AYUSH submission. See /methods for live data state.";
  const dlines = doc.splitTextToSize(disclaimer, W - 112);
  doc.text(dlines, 56, y);

  doc.save(`ayurbridge-certificate-${c.phytochemical.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
