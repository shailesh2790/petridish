import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface Finding {
  rsid: string;
  gene: string | null;
  star_allele: string | null;
  severity: string;
  carrier_state: string;
  genotype_raw: string | null;
  chrom: string | null;
  pos: number | null;
  af_india: number | null;
  af_global: number | null;
  affected_drugs: string[];
  action: string | null;
  safer_alternatives: Array<{ name: string; rationale: string }>;
}

export interface ReportReaderResponse {
  api_version: string;
  engine_version: string;
  request_id: string;
  audit_log_id: string;
  timestamp: string;
  latency_ms: number;
  filename: string;
  detected_format: string;
  total_variants_parsed: number;
  actionable_findings_count: number;
  high_severity_count: number;
  moderate_severity_count: number;
  genes_affected: string[];
  drugs_affected: string[];
  findings: Finding[];
  disclaimer: string;
  guardrail: { status: string; framework: string; grounding_contract: string; phase_1_scope: string; supported_formats: string[]; phase_1_size_cap: string };
}

const C_DARK: [number, number, number]   = [31, 26, 20];
const C_GREY: [number, number, number]   = [107, 95, 79];
const C_SAFFRON: [number, number, number]= [255, 107, 53];
const C_TEAL: [number, number, number]   = [0, 191, 165];
const C_RED:   [number, number, number]  = [190, 18, 60];
const C_AMBER: [number, number, number]  = [180, 83, 9];
const C_GREEN: [number, number, number]  = [4, 120, 87];

function sevColor(s: string): [number, number, number] {
  if (s === "HIGH") return C_RED;
  if (s === "MODERATE") return C_SAFFRON;
  return C_TEAL;
}

export function exportReportReaderPdf(r: ReportReaderResponse) {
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
  doc.text("PetriDish · IndoPGx", 56, 52);
  doc.setFontSize(20);
  doc.setTextColor(...C_DARK);
  doc.text("Consolidated PGx Safety Report", 56, 72);
  y = 90;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  doc.text(
    `Source file: ${r.filename} · Format: ${r.detected_format.toUpperCase()} · Generated ${r.timestamp.slice(0, 19).replace("T", " ")} UTC · v${r.api_version} · latency ${r.latency_ms} ms`,
    56, y,
  );
  y += 11;
  doc.text(`request_id: ${r.request_id} · audit_log_id: ${r.audit_log_id}`, 56, y);
  y += 18;

  // Headline finding card
  const headlineColor = r.high_severity_count > 0 ? C_RED : C_SAFFRON;
  doc.setFillColor(252, 244, 236);
  doc.setDrawColor(...headlineColor);
  doc.setLineWidth(1.5);
  const headline = `${r.actionable_findings_count} actionable PGx variant${r.actionable_findings_count === 1 ? "" : "s"} detected across ${r.genes_affected.length} gene${r.genes_affected.length === 1 ? "" : "s"}${r.high_severity_count > 0 ? ` — ${r.high_severity_count} require immediate clinical review` : ""}. ${r.drugs_affected.length} drug${r.drugs_affected.length === 1 ? "" : "s"} potentially affected.`;
  const hLines = doc.splitTextToSize(headline, W - 130);
  const hBoxH = hLines.length * 14 + 24;
  doc.roundedRect(50, y, W - 100, hBoxH, 8, 8, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...headlineColor);
  doc.text("HEADLINE FINDING", 64, y + 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(...C_DARK);
  doc.text(hLines, 64, y + 28);
  y += hBoxH + 14;

  // Summary block (5-metric row)
  autoTable(doc, {
    startY: y,
    head: [["Variants parsed", "Actionable", "High severity", "Moderate", "Genes", "Drugs"]],
    body: [[
      r.total_variants_parsed.toString(),
      r.actionable_findings_count.toString(),
      r.high_severity_count.toString(),
      r.moderate_severity_count.toString(),
      r.genes_affected.length.toString(),
      r.drugs_affected.length.toString(),
    ]],
    headStyles: { fillColor: C_TEAL, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 10, textColor: C_DARK, halign: "center", fontStyle: "bold" },
    margin: { left: 56, right: 40 },
  });
  // @ts-expect-error - runtime field
  y = (doc.lastAutoTable?.finalY ?? y) + 14;

  // Findings table
  if (r.findings.length > 0) {
    if (y > H - 200) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...C_SAFFRON);
    doc.text("Per-variant findings (severity-sorted)", 56, y); y += 4;

    autoTable(doc, {
      startY: y + 8,
      head: [["Gene · Allele", "rsID · Carrier", "Sev", "India / Global", "Affected drugs", "Action"]],
      body: r.findings.map((f) => [
        `${f.gene || "—"}${f.star_allele || ""}`,
        `${f.rsid}\n${f.carrier_state.replace(/_/g, " ")}`,
        f.severity,
        `${f.af_india !== null && f.af_india !== undefined ? (f.af_india * 100).toFixed(1) + "%" : "—"} / ${f.af_global !== null && f.af_global !== undefined ? (f.af_global * 100).toFixed(1) + "%" : "—"}`,
        f.affected_drugs.slice(0, 4).join(", ") + (f.affected_drugs.length > 4 ? ` +${f.affected_drugs.length - 4}` : ""),
        f.action || "—",
      ]),
      headStyles: { fillColor: C_SAFFRON, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 7.5, textColor: C_DARK, valign: "top" },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 2) {
          const sev = String(data.cell.raw || "");
          data.cell.styles.textColor = sevColor(sev);
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.halign = "center";
        }
      },
      columnStyles: {
        0: { cellWidth: 70 },
        1: { cellWidth: 75 },
        2: { cellWidth: 40 },
        3: { cellWidth: 60 },
        4: { cellWidth: 90 },
      },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 14;
  }

  // Safer alternatives block per HIGH finding
  const highFindings = r.findings.filter((f) => f.severity === "HIGH" && f.safer_alternatives.length > 0);
  if (highFindings.length > 0) {
    if (y > H - 160) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...C_GREEN);
    doc.text("Safer alternatives for HIGH-severity findings", 56, y); y += 6;

    for (const f of highFindings) {
      if (y > H - 100) { doc.addPage(); y = 50; }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...C_DARK);
      doc.text(`${f.gene}${f.star_allele || ""} (${f.rsid}) — affects ${f.affected_drugs.slice(0, 3).join(", ")}`, 56, y + 10);
      y += 16;
      autoTable(doc, {
        startY: y,
        head: [["Alternative", "Rationale"]],
        body: f.safer_alternatives.map((a) => [a.name, a.rationale]),
        headStyles: { fillColor: C_GREEN, textColor: 255, fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: C_DARK, valign: "top" },
        columnStyles: { 0: { cellWidth: 100, fontStyle: "bold" } },
        margin: { left: 60, right: 40 },
      });
      // @ts-expect-error - runtime field
      y = (doc.lastAutoTable?.finalY ?? y) + 12;
    }
  }

  // Provenance + disclaimer footer
  if (y > H - 130) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...C_DARK);
  doc.text("Provenance & disclaimer", 56, y); y += 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...C_GREY);
  const disclaimerLines = doc.splitTextToSize(r.disclaimer, W - 112);
  doc.text(disclaimerLines, 56, y); y += disclaimerLines.length * 10 + 8;
  const scopeLines = doc.splitTextToSize(`Scope: ${r.guardrail.phase_1_scope}`, W - 112);
  doc.text(scopeLines, 56, y); y += scopeLines.length * 10 + 4;
  doc.text(`Framework: ${r.guardrail.framework} · Grounding: ${r.guardrail.grounding_contract}`, 56, y); y += 10;

  // Footer band
  if (y > H - 60) { doc.addPage(); y = H - 60; }
  doc.setDrawColor(...C_GREY);
  doc.setLineWidth(0.5);
  doc.line(56, H - 56, W - 40, H - 56);
  doc.setFontSize(7.5);
  doc.setTextColor(...C_GREY);
  const fl = doc.splitTextToSize(
    `PetriDish IndoPGx · bioreason-india.vercel.app · Trust documentation: /methods · /licensing · /data-layer · /status. Pilot conversations: /pilot.`,
    W - 96,
  );
  doc.text(fl, 56, H - 44);

  const safeName = (r.filename || "report").replace(/[^A-Za-z0-9_.-]+/g, "_").slice(0, 40);
  doc.save(`indopgx-pgx-report-${safeName}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
