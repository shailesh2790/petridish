import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface TbDifferentialResponse {
  module: string;
  version: string;
  timestamp: string;
  patient_id: string | null;
  result: {
    decision: string;
    tb_score_raw: number;
    autoimmune_adjustment: number;
    tb_score_adjusted: number;
    confidence: string;
    red_flags: string[];
    amber_flags: string[];
    top_differentials: Array<{ condition: string; probability_tier: string; supporting_features: string[] }>;
    pipeline_action: string;
    urgent: boolean;
    score_breakdown: Record<string, { points: number; contributors: string[] }>;
    data_completeness: Record<string, any>;
  };
  clinician_note: {
    summary: string;
    recommended_investigations: string[];
    if_tb_excluded_then: string[];
    specialist_pathway: string;
    warning: string;
  };
  patient_message: { language: string; text_en: string; text_hi: string };
  guardrail: { status: string; notice: string; validation_roadmap_url: string };
}

const C_DARK: [number, number, number]   = [31, 26, 20];
const C_GREY: [number, number, number]   = [107, 95, 79];
const C_SAFFRON: [number, number, number]= [255, 107, 53];
const C_TEAL: [number, number, number]   = [0, 191, 165];
const C_RED:  [number, number, number]   = [190, 18, 60];
const C_AMBER:[number, number, number]   = [180, 83, 9];
const C_GREEN:[number, number, number]   = [4, 120, 87];

function decisionColor(d: string): [number, number, number] {
  if (d.startsWith("TB_FLAG_URGENT")) return C_RED;
  if (d.startsWith("TB_FLAG")) return C_SAFFRON;
  if (d === "TB_CANNOT_EXCLUDE") return C_AMBER;
  return C_GREEN;
}

export function exportTbDifferentialPdf(r: TbDifferentialResponse, intake: any) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  let y = 50;

  // ── PRE-VALIDATION BANNER (full width, red) ───────────────────────────────
  doc.setFillColor(...C_RED);
  doc.rect(40, 36, W - 80, 26, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text("PRE-VALIDATION · NOT FOR CLINICAL USE", W / 2, 53, { align: "center" });
  y = 80;

  // Brand bar
  doc.setFillColor(...C_SAFFRON);
  doc.rect(40, y - 6, 4, 30, "F");
  doc.setFillColor(...C_TEAL);
  doc.rect(44, y - 6, 4, 30, "F");

  doc.setFontSize(11);
  doc.setTextColor(...C_GREY);
  doc.text("PetriDish · BioReason", 56, y);
  doc.setFontSize(18);
  doc.setTextColor(...C_DARK);
  doc.text("TB Differential — Clinician Brief", 56, y + 18);
  y += 36;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  doc.text(`Generated ${r.timestamp.slice(0, 19).replace("T", " ")} UTC · module v${r.version}`, 56, y);
  y += 14;
  doc.text(`Confidence: ${r.result.confidence} · State: ${intake.geography?.state ?? "—"}`, 56, y);
  y += 18;

  // Decision badge
  const [dr, dg, db] = decisionColor(r.result.decision);
  doc.setFillColor(dr, dg, db);
  doc.roundedRect(56, y, 230, 36, 6, 6, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(255, 255, 255);
  doc.text(r.result.decision, 171, y + 23, { align: "center" });
  doc.setFontSize(10);
  doc.setTextColor(...C_DARK);
  doc.setFont("helvetica", "normal");
  doc.text(`Adjusted score: ${r.result.tb_score_adjusted}  (raw ${r.result.tb_score_raw} · autoimmune adj ${r.result.autoimmune_adjustment})`, 300, y + 16);
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  doc.text(`Pipeline action: ${r.result.pipeline_action}`, 300, y + 30);
  y += 50;

  // Score breakdown table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_TEAL);
  doc.text("Score breakdown", 56, y); y += 4;
  autoTable(doc, {
    startY: y + 4,
    head: [["Component", "Points", "Contributors"]],
    body: Object.entries(r.result.score_breakdown).map(([k, b]) => [
      k, (b.points >= 0 ? "+" : "") + b.points, b.contributors.join(" · ") || "—",
    ]),
    headStyles: { fillColor: C_TEAL, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: C_DARK },
    columnStyles: { 0: { cellWidth: 120 }, 1: { cellWidth: 55, halign: "center" } },
    margin: { left: 56, right: 40 },
  });
  // @ts-expect-error - runtime field
  y = (doc.lastAutoTable?.finalY ?? y) + 16;

  // Flags
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_RED);
  doc.text(`Red flags (${r.result.red_flags.length})`, 56, y); y += 12;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_DARK);
  if (r.result.red_flags.length === 0) {
    doc.setTextColor(...C_GREY); doc.text("None", 60, y); y += 12;
  } else {
    for (const f of r.result.red_flags) { doc.text(`• ${f.replace(/_/g, " ")}`, 60, y); y += 11; }
  }
  y += 4;
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_AMBER);
  doc.text(`Amber flags (${r.result.amber_flags.length})`, 56, y); y += 12;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_DARK);
  if (r.result.amber_flags.length === 0) {
    doc.setTextColor(...C_GREY); doc.text("None", 60, y); y += 12;
  } else {
    for (const f of r.result.amber_flags) { doc.text(`• ${f.replace(/_/g, " ")}`, 60, y); y += 11; }
  }
  y += 8;

  if (y > H - 200) { doc.addPage(); y = 50; }

  // Top differentials
  if (r.result.top_differentials.length > 0) {
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_TEAL);
    doc.text("Top differentials", 56, y); y += 4;
    autoTable(doc, {
      startY: y + 4,
      head: [["Condition", "Tier", "Supporting features"]],
      body: r.result.top_differentials.map((d) => [
        d.condition.replace(/_/g, " "), d.probability_tier, d.supporting_features.join(" · "),
      ]),
      headStyles: { fillColor: C_TEAL, textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 8.5, textColor: C_DARK },
      columnStyles: { 0: { cellWidth: 130 }, 1: { cellWidth: 60 } },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 16;
  }

  if (y > H - 200) { doc.addPage(); y = 50; }

  // Clinician summary
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_DARK);
  doc.text("Clinician summary", 56, y); y += 14;
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  const lines = doc.splitTextToSize(r.clinician_note.summary, W - 112);
  doc.text(lines, 56, y); y += lines.length * 13 + 10;

  // Warning box
  if (r.clinician_note.warning) {
    if (y > H - 160) { doc.addPage(); y = 50; }
    doc.setFillColor(252, 232, 235);
    doc.setDrawColor(...C_RED); doc.setLineWidth(1.5);
    const warnLines = doc.splitTextToSize(r.clinician_note.warning, W - 124);
    doc.roundedRect(50, y, W - 100, warnLines.length * 12 + 24, 6, 6, "FD");
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...C_RED);
    doc.text("IMMUNOSUPPRESSANT WARNING", 60, y + 14);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_DARK);
    doc.text(warnLines, 60, y + 28);
    y += warnLines.length * 12 + 32;
  }

  // Investigations
  if (r.clinician_note.recommended_investigations.length > 0) {
    if (y > H - 160) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_SAFFRON);
    doc.text("Recommended TB investigations", 56, y); y += 14;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_DARK);
    for (const i of r.clinician_note.recommended_investigations) {
      const wrap = doc.splitTextToSize(`• ${i}`, W - 112);
      doc.text(wrap, 60, y); y += wrap.length * 11;
    }
    y += 8;
  }

  if (r.clinician_note.if_tb_excluded_then.length > 0) {
    if (y > H - 160) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_TEAL);
    doc.text("If TB excluded — autoimmune workup", 56, y); y += 14;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_DARK);
    for (const i of r.clinician_note.if_tb_excluded_then) {
      doc.text(`• ${i}`, 60, y); y += 11;
    }
    y += 8;
  }

  if (r.clinician_note.specialist_pathway) {
    if (y > H - 120) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_SAFFRON);
    doc.text("Specialist pathway", 56, y); y += 14;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_DARK);
    const pwLines = doc.splitTextToSize(r.clinician_note.specialist_pathway, W - 112);
    doc.text(pwLines, 56, y); y += pwLines.length * 11 + 10;
  }

  // Footer disclaimer
  if (y > H - 80) { doc.addPage(); y = H - 80; }
  doc.setDrawColor(...C_GREY); doc.setLineWidth(0.5);
  doc.line(56, H - 60, W - 40, H - 60);
  doc.setFontSize(7.5); doc.setTextColor(...C_GREY);
  const dl = doc.splitTextToSize(
    `${r.guardrail.notice} Validation cohort recruitment: bioreason-india.vercel.app${r.guardrail.validation_roadmap_url}. Module spec: tb_diff.md v${r.version}.`,
    W - 96,
  );
  doc.text(dl, 56, H - 48);

  doc.save(`tb-differential-${(r.result.decision || "screen").toLowerCase()}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
