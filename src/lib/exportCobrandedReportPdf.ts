import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface CalibrationVariant {
  variant: string;
  af_india: number;
  af_gnomad_sas: number;
  af_gnomad_global: number;
  fold_difference_vs_global: number | null;
  evidence_pmid: string;
  cpic_level: string;
  subpopulation_breakdown?: Record<string, number | object>;
}

export interface CobrandedReportResponse {
  api_version: string;
  engine_version: string;
  request_id: string;
  audit_log_id: string;
  latency_ms: number;
  header: {
    lab_id: string; lab_name: string; lab_logo_url: string | null;
    lab_contact_email: string | null; report_id: string;
    generated_at_utc: string; powered_by: string; disclaimer: string;
  };
  result_summary: {
    gene: string; diplotype: string;
    predicted_phenotype: string; phenotype_code: string;
    drug: string; drug_capitalized: string;
    patient_age_band: string | null; indication: string | null;
    default_action_summary: string;
  };
  india_calibration: {
    variants_in_diplotype: CalibrationVariant[];
    data_sources: { india_frequencies: string; global_comparison: string };
    panel_note: string;
  };
  dosing_guidance: {
    severity: string; cpic_evidence_level: string;
    primary_recommendation: string;
    safer_alternatives: Array<{ name: string; rationale: string }>;
    monitor_for: string[];
  };
  rationale: {
    mechanism: string; multi_hop_graph_path: string[];
    grounding_contract: string;
  };
  caveats_and_references: {
    limitations: string[]; pmid_references: string[];
    cpic_guideline_version: string;
    methods_url: string; data_layer_url: string;
    licensing_url: string; status_url: string;
  };
  guardrail: {
    status: string; framework: string; grounding_contract: string;
    notice: string; indigen_licensing: string; validation_roadmap_url: string;
  };
}

const C_DARK: [number, number, number]   = [31, 26, 20];
const C_GREY: [number, number, number]   = [107, 95, 79];
const C_SAFFRON: [number, number, number]= [255, 107, 53];
const C_TEAL: [number, number, number]   = [0, 191, 165];
const C_RED:   [number, number, number]  = [190, 18, 60];
const C_AMBER: [number, number, number]  = [180, 83, 9];
const C_PURPLE:[number, number, number]  = [109, 40, 217];

function severityColor(s: string): [number, number, number] {
  if (s === "HIGH") return C_RED;
  if (s === "MODERATE") return C_SAFFRON;
  if (s === "INFO") return C_TEAL;
  return C_GREY;
}

export function exportCobrandedReportPdf(r: CobrandedReportResponse) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  let y = 50;

  // ── SECTION 1 · Header — lab logo + co-brand ───────────────────────────────
  doc.setFillColor(...C_SAFFRON);
  doc.rect(40, 40, 4, 50, "F");
  doc.setFillColor(...C_TEAL);
  doc.rect(44, 40, 4, 50, "F");

  // Lab name (top-left, the co-brand)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...C_DARK);
  doc.text(r.header.lab_name, 56, 60);

  if (r.header.lab_contact_email) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...C_GREY);
    doc.text(r.header.lab_contact_email, 56, 74);
  }

  // "Powered by PetriDish IndoPGx" — top-right
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...C_GREY);
  doc.text("powered by", W - 56, 50, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_DARK);
  doc.text("PetriDish · IndoPGx", W - 56, 64, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...C_GREY);
  doc.text("bioreason-india.vercel.app/indopgx", W - 56, 76, { align: "right" });

  // Report ID strip
  y = 100;
  doc.setDrawColor(...C_GREY);
  doc.setLineWidth(0.5);
  doc.line(56, y, W - 40, y);
  y += 12;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...C_GREY);
  doc.text(`Report ID: ${r.header.report_id}`, 56, y);
  doc.text(`Generated: ${r.header.generated_at_utc.slice(0, 19).replace("T", " ")} UTC`, 250, y);
  doc.text(`Latency: ${r.latency_ms} ms · API v${r.api_version}`, W - 56, y, { align: "right" });
  y += 12;
  doc.text(`Lab ID: ${r.header.lab_id} · request_id: ${r.request_id}`, 56, y);
  doc.text(`audit_log_id: ${r.audit_log_id}`, W - 56, y, { align: "right" });
  y += 10;

  // Disclaimer in italic
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.setTextColor(...C_GREY);
  doc.text(r.header.disclaimer, 56, y); y += 10;

  doc.line(56, y, W - 40, y);
  y += 16;

  // ── SECTION 2 · Result summary ─────────────────────────────────────────────
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_TEAL);
  doc.text("RESULT SUMMARY", 56, y); y += 6;

  // Big diplotype + phenotype + CPIC badge
  const [sr, sg, sb] = severityColor(r.dosing_guidance.severity);
  doc.setFillColor(248, 244, 236);
  doc.setDrawColor(sr, sg, sb);
  doc.setLineWidth(1.2);
  doc.roundedRect(50, y + 4, W - 100, 70, 6, 6, "FD");

  // Diplotype
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  doc.text("DIPLOTYPE", 64, y + 22);
  doc.setFontSize(18);
  doc.setTextColor(...C_DARK);
  doc.text(`${r.result_summary.gene} ${r.result_summary.diplotype}`, 64, y + 42);

  // Phenotype
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  doc.text("PREDICTED PHENOTYPE", 240, y + 22);
  doc.setFontSize(13);
  doc.setTextColor(sr, sg, sb);
  doc.text(r.result_summary.predicted_phenotype, 240, y + 40);
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  doc.text(`(${r.result_summary.phenotype_code})`, 240, y + 54);

  // CPIC badge
  doc.setFillColor(0, 191, 165);
  doc.roundedRect(W - 130, y + 24, 70, 28, 4, 4, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(`CPIC ${r.dosing_guidance.cpic_evidence_level}`, W - 95, y + 42, { align: "center" });

  // Drug + indication line
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_DARK);
  let drugLine = `Drug: ${r.result_summary.drug_capitalized}`;
  if (r.result_summary.indication) drugLine += ` · Indication: ${r.result_summary.indication}`;
  if (r.result_summary.patient_age_band) drugLine += ` · Age band: ${r.result_summary.patient_age_band}`;
  doc.text(drugLine, 64, y + 65);

  y += 90;

  // ── SECTION 3 · India Calibration — THE differentiator ────────────────────
  if (y > H - 250) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_SAFFRON);
  doc.text("INDIA CALIBRATION · THE DIFFERENTIATOR", 56, y); y += 14;

  doc.setFont("helvetica", "italic");
  doc.setFontSize(8.5);
  doc.setTextColor(...C_GREY);
  const noteLines = doc.splitTextToSize(r.india_calibration.panel_note, W - 112);
  doc.text(noteLines, 56, y); y += noteLines.length * 10 + 8;

  for (const v of r.india_calibration.variants_in_diplotype) {
    if (y > H - 130) { doc.addPage(); y = 50; }

    // Variant header
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...C_DARK);
    doc.text(v.variant, 56, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...C_GREY);
    doc.text(`PMID ${v.evidence_pmid} · CPIC ${v.cpic_level}`, W - 56, y, { align: "right" });
    y += 8;

    // The bar chart panel — India / SAS / Global
    const barAreaX = 56;
    const barAreaW = W - 112;
    const labelW = 90;
    const valueW = 50;
    const barW = barAreaW - labelW - valueW - 16;

    const drawBar = (label: string, value: number, color: [number, number, number]) => {
      doc.setFont("helvetica", "bold"); doc.setFontSize(7.5);
      doc.setTextColor(...color);
      doc.text(label, barAreaX, y + 8);

      // Bar track
      doc.setFillColor(240, 235, 225);
      doc.roundedRect(barAreaX + labelW, y, barW, 12, 2, 2, "F");

      // Filled bar
      const fillW = Math.max((value / 0.5) * barW, 3);  // scale to 50% max for clear viz
      const clampedW = Math.min(fillW, barW);
      doc.setFillColor(...color);
      doc.roundedRect(barAreaX + labelW, y, clampedW, 12, 2, 2, "F");

      // Value
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...color);
      doc.text(`${(value * 100).toFixed(1)}%`, barAreaX + labelW + barW + 6, y + 8);
      y += 16;
    };

    drawBar("INDIA", v.af_india, C_SAFFRON);
    drawBar("gnomAD SAS", v.af_gnomad_sas, C_TEAL);
    drawBar("gnomAD GLOBAL", v.af_gnomad_global, C_GREY);

    if (v.fold_difference_vs_global && v.fold_difference_vs_global !== 1.0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...C_SAFFRON);
      doc.text(`${v.fold_difference_vs_global}× India vs Global — Western dosing miscalibrates here`, 56, y + 4);
      y += 12;
    }

    // Subpopulation breakdown
    if (v.subpopulation_breakdown) {
      const subEntries = Object.entries(v.subpopulation_breakdown).filter(([, val]) => typeof val === "number");
      if (subEntries.length > 0) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(...C_GREY);
        doc.text("SUBPOPULATION BREAKDOWN", 56, y + 4); y += 8;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(...C_DARK);
        const subText = subEntries.map(([k, val]) => `${k.replace(/_/g, " ")}: ${((val as number) * 100).toFixed(1)}%`).join(" · ");
        const sl = doc.splitTextToSize(subText, W - 112);
        doc.text(sl, 56, y); y += sl.length * 9;
      }
    }
    y += 8;
  }

  // Sources note
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7);
  doc.setTextColor(...C_GREY);
  const srcText = `Sources · India: ${r.india_calibration.data_sources.india_frequencies} · Global: ${r.india_calibration.data_sources.global_comparison}`;
  const srcLines = doc.splitTextToSize(srcText, W - 112);
  doc.text(srcLines, 56, y); y += srcLines.length * 9 + 12;

  // ── SECTION 4 · Dosing guidance ────────────────────────────────────────────
  if (y > H - 200) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_TEAL);
  doc.text("DOSING GUIDANCE", 56, y); y += 12;

  // Severity badge + primary recommendation
  doc.setFillColor(sr, sg, sb);
  doc.roundedRect(56, y, 80, 16, 3, 3, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(r.dosing_guidance.severity, 96, y + 11, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...C_DARK);
  const recLines = doc.splitTextToSize(r.dosing_guidance.primary_recommendation, W - 156);
  doc.text(recLines, 144, y + 11);
  y += Math.max(recLines.length * 12, 22);

  if (r.dosing_guidance.safer_alternatives && r.dosing_guidance.safer_alternatives.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...C_GREY);
    doc.text("Safer alternatives", 56, y); y += 10;
    autoTable(doc, {
      startY: y,
      head: [["Drug", "Rationale"]],
      body: r.dosing_guidance.safer_alternatives.map((a) => [a.name, a.rationale]),
      headStyles: { fillColor: [4, 120, 87], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: C_DARK },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - runtime
    y = (doc.lastAutoTable?.finalY ?? y) + 10;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...C_SAFFRON);
  doc.text("Monitor for", 56, y); y += 10;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...C_DARK);
  for (const m of r.dosing_guidance.monitor_for) {
    doc.text(`• ${m}`, 60, y); y += 10;
  }
  y += 12;

  // ── SECTION 5 · Rationale ─────────────────────────────────────────────────
  if (y > H - 160) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_PURPLE);
  doc.text("RATIONALE · MECHANISM + GRAPH-DERIVED PATH", 56, y); y += 12;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_DARK);
  const mechLines = doc.splitTextToSize(r.rationale.mechanism, W - 112);
  doc.text(mechLines, 56, y); y += mechLines.length * 11 + 10;

  // Graph path in monospace box
  doc.setFillColor(248, 246, 251);
  doc.setDrawColor(...C_PURPLE);
  doc.setLineWidth(0.5);
  const pathLines = r.rationale.multi_hop_graph_path;
  const boxH = pathLines.length * 11 + 12;
  doc.roundedRect(56, y, W - 112, boxH, 4, 4, "FD");
  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...C_DARK);
  for (let i = 0; i < pathLines.length; i++) {
    const wrapped = doc.splitTextToSize(pathLines[i], W - 130);
    doc.text(wrapped, 62, y + 12 + i * 11);
  }
  y += boxH + 8;

  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(...C_GREY);
  doc.text(r.rationale.grounding_contract, 56, y); y += 14;

  // ── SECTION 6 · Caveats & references ──────────────────────────────────────
  if (y > H - 140) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_DARK);
  doc.text("CAVEATS & REFERENCES", 56, y); y += 12;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...C_GREY);
  doc.text("Limitations", 56, y); y += 10;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...C_DARK);
  for (const l of r.caveats_and_references.limitations) {
    const wrap = doc.splitTextToSize(`• ${l}`, W - 116);
    doc.text(wrap, 60, y);
    y += wrap.length * 10;
  }
  y += 6;

  if (r.caveats_and_references.pmid_references.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...C_GREY);
    doc.text("PMID References", 56, y); y += 10;
    doc.setFont("courier", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...C_TEAL);
    doc.text(r.caveats_and_references.pmid_references.join(" · "), 56, y);
    y += 12;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...C_DARK);
  doc.text(`Guideline corpus: ${r.caveats_and_references.cpic_guideline_version}`, 56, y); y += 10;
  doc.text("Trust documentation: /methods · /data-layer · /licensing · /status", 56, y); y += 14;

  // ── Footer disclaimer ─────────────────────────────────────────────────────
  if (y > H - 60) { doc.addPage(); y = H - 60; }
  doc.setDrawColor(...C_GREY);
  doc.setLineWidth(0.5);
  doc.line(56, H - 56, W - 40, H - 56);
  doc.setFontSize(7);
  doc.setTextColor(...C_GREY);
  const fl = doc.splitTextToSize(
    `${r.guardrail.notice} IndiGen licensing: ${r.guardrail.indigen_licensing}. ` +
    `For trial pilots, validation, and partnership: bioreason-india.vercel.app/pilot · /for-labs.`,
    W - 96,
  );
  doc.text(fl, 56, H - 44);

  // Filename: lab-id + gene + diplotype + date
  const dt = r.result_summary.diplotype.replace(/[\/\\*]/g, "");
  doc.save(`${r.header.lab_id}-${r.result_summary.gene}-${dt}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
