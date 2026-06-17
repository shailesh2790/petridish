import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface VariantResult {
  chrom: string; pos: number; ref: string; alt: string; rsid: string | null;
  gene: string | null; consequence: string | null;
  af_india: number | null; af_gnomad: number | null; af_gnomad_sas: number | null;
  functional_score: number | null; functional_score_status: string;
  existing_call: string | null; clinvar_status: string | null;
  acmg_classification: string; confidence: string;
  criteria_triggered: string[]; reasoning: string;
  reclassified: boolean; indovar_note: string | null; pmid: string | null;
}

export interface VariantInterpretResponse {
  api_version: string;
  engine_version: string;
  acmg_framework_version: string;
  request_id: string;
  audit_log_id: string;
  timestamp: string;
  latency_ms: number;
  variants_total: number;
  variants_known: number;
  variants_reclassified: number;
  reclassification_rate: number;
  results: VariantResult[];
  source_citations: Array<{ field: string; source: string; url?: string }>;
  grounding_contract: string;
  guardrail: { status: string; framework: string; notice: string; evo2_inference_status: string; esm2_inference_status: string; indigen_licensing_status: string; validation_roadmap_url: string };
}

const C_DARK: [number, number, number]   = [31, 26, 20];
const C_GREY: [number, number, number]   = [107, 95, 79];
const C_SAFFRON: [number, number, number]= [255, 107, 53];
const C_TEAL: [number, number, number]   = [0, 191, 165];
const C_GREEN: [number, number, number]  = [4, 120, 87];
const C_RED:   [number, number, number]  = [190, 18, 60];
const C_AMBER: [number, number, number]  = [180, 83, 9];

function classColor(cls: string): [number, number, number] {
  if (cls.includes("Pathogenic") && !cls.includes("Likely")) return C_RED;
  if (cls.includes("Likely Pathogenic")) return C_SAFFRON;
  if (cls.includes("Benign") || cls.includes("RECLASSIFIED")) return C_GREEN;
  if (cls.includes("Drug response")) return C_TEAL;
  if (cls.includes("Uncertain")) return C_AMBER;
  return C_GREY;
}

export function exportIndoVarReportPdf(r: VariantInterpretResponse, labName?: string) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  let y = 50;

  // Brand bar
  doc.setFillColor(...C_SAFFRON);
  doc.rect(40, 40, 4, 32, "F");
  doc.setFillColor(...C_TEAL);
  doc.rect(44, 40, 4, 32, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_GREY);
  doc.text("PetriDish · IndoVar", 56, 52);

  doc.setFontSize(20);
  doc.setTextColor(...C_DARK);
  doc.text("Variant Interpretation Report", 56, 72);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  let meta = `Generated ${r.timestamp.slice(0, 19).replace("T", " ")} UTC · IndoVar v${r.api_version} · ${r.acmg_framework_version}`;
  if (labName) meta += `\nLab: ${labName}`;
  meta += `\nrequest_id: ${r.request_id} · audit_log_id: ${r.audit_log_id} · latency ${r.latency_ms} ms`;
  const metaLines = doc.splitTextToSize(meta, W - 112);
  doc.text(metaLines, 56, 92);
  y = 92 + metaLines.length * 11 + 14;

  // Headline reclassification card
  if (r.variants_reclassified > 0) {
    doc.setFillColor(232, 250, 240);
    doc.setDrawColor(...C_GREEN);
    doc.setLineWidth(1.5);
    doc.roundedRect(50, y, W - 100, 64, 8, 8, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...C_GREEN);
    doc.text("THE WHOLE PITCH IN ONE LINE", 64, y + 18);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(...C_DARK);
    const head = `${r.variants_reclassified} of ${r.variants_total} variants are common Indian polymorphisms — Likely Benign by ACMG BS1. Your Western pipeline would have reported them as Uncertain.`;
    const lines = doc.splitTextToSize(head, W - 130);
    doc.text(lines, 64, y + 36);
    y += 80;
  }

  // Summary metrics
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_TEAL);
  doc.text("Summary", 56, y); y += 12;
  autoTable(doc, {
    startY: y + 4,
    head: [["Variants", "Known to IndoVar", "Reclassified", "Rate", "Framework"]],
    body: [[
      r.variants_total.toString(),
      r.variants_known.toString(),
      r.variants_reclassified.toString(),
      `${(r.reclassification_rate * 100).toFixed(0)}%`,
      r.acmg_framework_version,
    ]],
    headStyles: { fillColor: C_TEAL, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9.5, textColor: C_DARK, halign: "center" },
    margin: { left: 56, right: 40 },
  });
  // @ts-expect-error - runtime field
  y = (doc.lastAutoTable?.finalY ?? y) + 16;

  // Per-variant table
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_SAFFRON);
  doc.text("Per-variant interpretation", 56, y); y += 4;

  autoTable(doc, {
    startY: y + 8,
    head: [["Variant · Gene", "India / gnomAD MAF", "ACMG call", "Criteria", "Reasoning · PMID"]],
    body: r.results.map((v) => {
      const variant = v.rsid ? `${v.rsid}\n${v.gene || "—"}` : `${v.chrom}:${v.pos} ${v.ref}>${v.alt}\n${v.gene || "—"}`;
      const af = (v.af_india != null && v.af_gnomad != null)
        ? `${(v.af_india * 100).toFixed(2)}% / ${(v.af_gnomad * 100).toFixed(2)}%${v.af_gnomad_sas != null ? `\n(SAS ${(v.af_gnomad_sas * 100).toFixed(2)}%)` : ""}`
        : "—";
      const call = `${v.acmg_classification.split(" — ")[0]}\n(${v.confidence})`;
      const reasonPmid = v.reasoning + (v.pmid ? ` · PMID ${v.pmid}` : "");
      return [variant, af, call, v.criteria_triggered.join("\n") || "—", reasonPmid];
    }),
    headStyles: { fillColor: C_SAFFRON, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 7.8, textColor: C_DARK, valign: "top" },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 2) {
        const text = String(data.cell.raw || "");
        const col = classColor(text);
        data.cell.styles.textColor = col;
        data.cell.styles.fontStyle = "bold";
      }
    },
    columnStyles: {
      0: { cellWidth: 95 },
      1: { cellWidth: 80 },
      2: { cellWidth: 80 },
      3: { cellWidth: 65 },
    },
    margin: { left: 56, right: 40 },
  });
  // @ts-expect-error - runtime field
  y = (doc.lastAutoTable?.finalY ?? y) + 16;

  // Sources
  if (y > H - 140) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...C_DARK);
  doc.text("Source citations", 56, y); y += 13;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_GREY);
  for (const s of r.source_citations) {
    doc.text(`• ${s.field}: ${s.source}${s.url ? ` (${s.url})` : ""}`, 60, y);
    y += 11;
  }
  y += 6;

  // Footer disclaimer
  if (y > H - 100) { doc.addPage(); y = H - 100; }
  doc.setDrawColor(...C_GREY); doc.setLineWidth(0.5);
  doc.line(56, H - 80, W - 40, H - 80);
  doc.setFontSize(7.5); doc.setTextColor(...C_GREY);
  const dl = doc.splitTextToSize(
    `${r.guardrail.notice} IndiGen licensing: ${r.guardrail.indigen_licensing_status} ` +
    `Evo 2 / ESM-2 inference status: ${r.guardrail.evo2_inference_status}. ` +
    `Engineering details: bioreason-india.vercel.app/api-reference · Licensing: /licensing · Data: /data-layer · Status: /status. ` +
    `Validation cohort recruitment: bioreason-india.vercel.app${r.guardrail.validation_roadmap_url}.`,
    W - 96,
  );
  doc.text(dl, 56, H - 64);

  doc.save(`indovar-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}
