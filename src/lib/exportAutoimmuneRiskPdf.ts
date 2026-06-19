import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface RiskContributor {
  locus: string; rsid: string; gene: string;
  carrier_state: string; log_or_india: number;
  contribution_log_or: number; evidence_pmid: string; note: string;
}

export interface HLAContribution {
  allele: string; or: number; log_or: number; pmid: string; cohort: string;
}

export interface DiseaseRisk {
  disease: string;
  log_or_sum: number;
  risk_tier: string;
  approx_indian_percentile: string;
  intervention_window: string;
  contributors: RiskContributor[];
  hla_contribution: { log_or_sum: number; contributions: HLAContribution[] };
  imputation_accuracy_proxy: number | null;
  rheumatologist_note?: { biomarkers: string[]; first_line: string; india_caveat: string };
}

export interface AutoimmuneRiskResponse {
  api_version: string;
  engine_version: string;
  request_id: string;
  audit_log_id: string;
  timestamp: string;
  latency_ms: number;
  patient_context: {
    state_or_population: string | null;
    endogamy_family: string | null;
    imputation_reference_panel: string;
    imputation_accuracy_HLA_class_II: number | null;
    age: number | null;
    sex: string | null;
    family_history: boolean;
    hla_alleles: string[];
    genotypes_supplied: number;
    recent_infection: string | null;
  };
  summary: {
    diseases_assessed: number;
    very_high_count: number;
    high_count: number;
    moderate_count: number;
    top_disease: string | null;
  };
  headline: string | null;
  diseases: DiseaseRisk[];
  guardrail: {
    status: string; framework: string; notice: string;
    phase_1_engine?: string;
    phase_2_pending: string[]; phase_3_frontier: string[];
    endogamy_note: string; validation_roadmap_url: string;
  };
  data_sources: string[];
}

const C_DARK: [number, number, number]   = [31, 26, 20];
const C_GREY: [number, number, number]   = [107, 95, 79];
const C_SAFFRON: [number, number, number]= [255, 107, 53];
const C_TEAL: [number, number, number]   = [0, 191, 165];
const C_PURPLE:[number, number, number]  = [109, 40, 217];
const C_RED:   [number, number, number]  = [190, 18, 60];
const C_AMBER: [number, number, number]  = [180, 83, 9];
const C_GREEN: [number, number, number]  = [4, 120, 87];

function tierColor(t: string): [number, number, number] {
  if (t === "very_high") return C_RED;
  if (t === "high") return C_SAFFRON;
  if (t === "moderate") return C_AMBER;
  if (t === "average") return C_TEAL;
  return C_GREEN;
}

export function exportAutoimmuneRiskPdf(r: AutoimmuneRiskResponse) {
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
  doc.text("PetriDish · IndiaAuto Risk Panel", 56, 52);

  doc.setFontSize(20);
  doc.setTextColor(...C_DARK);
  doc.text("Early Autoimmune Risk Panel", 56, 72);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  let meta = `Generated ${r.timestamp.slice(0, 19).replace("T", " ")} UTC · v${r.api_version} · latency ${r.latency_ms} ms`;
  meta += `\nrequest_id: ${r.request_id} · audit_log_id: ${r.audit_log_id}`;
  const metaLines = doc.splitTextToSize(meta, W - 112);
  doc.text(metaLines, 56, 92);
  y = 92 + metaLines.length * 11 + 12;

  // Patient context block
  doc.setFillColor(248, 244, 236);
  const ctxBlockStart = y;
  doc.rect(50, y, W - 100, 56, "F");
  doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...C_DARK);
  doc.text("Patient context", 60, y + 14);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  let ctxY = y + 28;
  const ctxLines = [
    `Sub-population: ${r.patient_context.state_or_population || "All-India"}${r.patient_context.endogamy_family ? ` (${r.patient_context.endogamy_family})` : ""}`,
    `Age / sex: ${r.patient_context.age || "—"} / ${r.patient_context.sex || "—"} · Family history: ${r.patient_context.family_history ? "POSITIVE (×2 modifier)" : "negative"}`,
    `HLA: ${r.patient_context.hla_alleles.join(", ") || "—"} · Genotypes supplied: ${r.patient_context.genotypes_supplied}`,
    `Imputation reference: ${r.patient_context.imputation_reference_panel}${r.patient_context.imputation_accuracy_HLA_class_II ? ` (HLA Class II accuracy proxy ${(r.patient_context.imputation_accuracy_HLA_class_II * 100).toFixed(0)}%)` : ""}`,
  ];
  for (const line of ctxLines) {
    const wrap = doc.splitTextToSize(line, W - 130);
    doc.text(wrap, 60, ctxY);
    ctxY += wrap.length * 10;
  }
  y = ctxY + 8;

  // Headline
  if (r.headline) {
    doc.setFillColor(252, 242, 235);
    doc.setDrawColor(...C_SAFFRON); doc.setLineWidth(1.5);
    const hlines = doc.splitTextToSize(r.headline, W - 130);
    const blockH = hlines.length * 14 + 24;
    doc.roundedRect(50, y, W - 100, blockH, 8, 8, "FD");
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...C_SAFFRON);
    doc.text("HEADLINE FINDING", 64, y + 14);
    doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(...C_DARK);
    doc.text(hlines, 64, y + 28);
    y += blockH + 14;
  }

  // Summary
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_TEAL);
  doc.text("Summary", 56, y); y += 4;
  autoTable(doc, {
    startY: y + 6,
    head: [["Diseases", "Very High", "High", "Moderate", "Top"]],
    body: [[
      r.summary.diseases_assessed.toString(),
      r.summary.very_high_count.toString(),
      r.summary.high_count.toString(),
      r.summary.moderate_count.toString(),
      r.summary.top_disease || "—",
    ]],
    headStyles: { fillColor: C_TEAL, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9.5, textColor: C_DARK, halign: "center" },
    margin: { left: 56, right: 40 },
  });
  // @ts-expect-error - runtime field
  y = (doc.lastAutoTable?.finalY ?? y) + 14;

  // Per-disease blocks
  for (const d of r.diseases) {
    if (y > H - 200) { doc.addPage(); y = 50; }

    // Disease header + tier badge
    const [tr, tg, tb] = tierColor(d.risk_tier);
    doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(...C_DARK);
    doc.text(d.disease, 56, y);
    doc.setFillColor(tr, tg, tb);
    doc.roundedRect(56 + doc.getTextWidth(d.disease) + 12, y - 12, 80, 18, 4, 4, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(255, 255, 255);
    doc.text(d.risk_tier.replace(/_/g, " ").toUpperCase(), 96 + doc.getTextWidth(d.disease) + 12, y);
    y += 14;

    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_GREY);
    doc.text(`log_OR sum ${d.log_or_sum} · Indian percentile ~${d.approx_indian_percentile}`, 56, y); y += 11;
    doc.setTextColor(tr, tg, tb);
    const intLines = doc.splitTextToSize(`Intervention window: ${d.intervention_window}`, W - 112);
    doc.text(intLines, 56, y); y += intLines.length * 11 + 4;

    // Top contributors table
    autoTable(doc, {
      startY: y,
      head: [["Locus / gene", "rsID", "Carrier state", "log_OR (India)", "Contribution", "PMID"]],
      body: d.contributors.slice(0, 6).map((c) => [
        c.locus + "\n" + c.gene, c.rsid, c.carrier_state.replace(/_/g, " "),
        c.log_or_india.toFixed(2), `+${c.contribution_log_or.toFixed(2)}`, c.evidence_pmid,
      ]),
      headStyles: { fillColor: C_TEAL, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 7.8, textColor: C_DARK, valign: "top" },
      columnStyles: { 0: { cellWidth: 110 }, 4: { halign: "center" } },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 6;

    // HLA contributions
    if (d.hla_contribution.contributions.length > 0) {
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...C_SAFFRON);
      doc.text("HLA contribution", 56, y); y += 10;
      doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...C_DARK);
      for (const h of d.hla_contribution.contributions) {
        doc.text(`• ${h.allele} · OR ${h.or} · PMID ${h.pmid} (${h.cohort})`, 60, y);
        y += 10;
      }
      y += 4;
    }

    // Rheumatologist note
    if (d.rheumatologist_note && d.rheumatologist_note.biomarkers) {
      if (y > H - 100) { doc.addPage(); y = 50; }
      doc.setFillColor(232, 250, 247);
      doc.setDrawColor(...C_TEAL); doc.setLineWidth(0.8);
      const note = d.rheumatologist_note;
      const noteText = [
        `Biomarkers: ${note.biomarkers.join(" · ")}`,
        `First-line: ${note.first_line}`,
        `INDIA CAVEAT: ${note.india_caveat}`,
      ].join("\n");
      const noteLines = doc.splitTextToSize(noteText, W - 130);
      const blockH = noteLines.length * 11 + 14;
      doc.roundedRect(50, y, W - 100, blockH, 6, 6, "FD");
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...C_TEAL);
      doc.text("Rheumatologist note", 60, y + 12);
      doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...C_DARK);
      doc.text(noteLines, 60, y + 24);
      y += blockH + 10;
    }
    y += 8;
  }

  // Methodology + phase pending
  if (y > H - 160) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...C_DARK);
  doc.text("Methodology", 56, y); y += 12;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_GREY);
  doc.text(r.guardrail.phase_1_engine || r.guardrail.framework, 56, y);
  y += 12;
  doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...C_SAFFRON);
  doc.text("Phase 2 pending", 56, y); y += 10;
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...C_DARK);
  for (const p of r.guardrail.phase_2_pending) {
    const lines = doc.splitTextToSize(`• ${p}`, W - 112);
    doc.text(lines, 60, y); y += lines.length * 10;
  }
  y += 4;
  doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...C_PURPLE);
  doc.text("Phase 3 frontier", 56, y); y += 10;
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...C_DARK);
  for (const p of r.guardrail.phase_3_frontier) {
    const lines = doc.splitTextToSize(`• ${p}`, W - 112);
    doc.text(lines, 60, y); y += lines.length * 10;
  }
  y += 8;

  // Footer
  if (y > H - 80) { doc.addPage(); y = H - 80; }
  doc.setDrawColor(...C_GREY); doc.setLineWidth(0.5);
  doc.line(56, H - 70, W - 40, H - 70);
  doc.setFontSize(7.5); doc.setTextColor(...C_GREY);
  const dl = doc.splitTextToSize(
    `${r.guardrail.notice} ${r.guardrail.endogamy_note} Validation cohort + UK Biobank SAS partnership: bioreason-india.vercel.app${r.guardrail.validation_roadmap_url} (Track 7).`,
    W - 96,
  );
  doc.text(dl, 56, H - 56);

  doc.save(`petridish-autoimmune-risk-${(r.summary.top_disease || "panel").toLowerCase()}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
