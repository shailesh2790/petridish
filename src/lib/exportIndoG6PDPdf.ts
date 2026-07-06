import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface IndoG6PDResponse {
  api_version: string;
  engine_version: string;
  request_id: string;
  audit_log_id: string;
  timestamp: string;
  latency_ms: number;
  variant_id: string;
  hgvs_protein: string;
  hgvs_coding: string;
  position: number;
  wt_residue: string;
  mut_residue: string;
  esm_score: number;
  esm_score_source: string;
  severity_tier: string;
  severity_tier_calibration_status: string;
  who_class: string;
  who_class_label: string;
  reported_frequency_pct: number | null;
  population: string;
  source_citation: string;
  evidence_pmid: string | null;
  verification_required: boolean;
  notes: string;
  regional_context: {
    region: string;
    state: string | null;
    population_type: string;
    prevalence_range_pct: { low: number; high: number };
    prevalence_note: string;
    dominant_variant: string | null;
    dominant_variant_pct_of_deficient: number | null;
  } | null;
  primaquine_tafenoquine_guidance: {
    recommendation: string;
    rationale: string;
    action: string[];
    monitor_for: string[];
  };
  disclaimer: string;
  guardrail: {
    status: string; framework: string;
    phase_1_engine: string; phase_1b_pending: string;
    phase_2_pending: string; phase_3_frontier: string;
    no_fabrication_policy: string;
    esm_score_placeholder_notice: string;
    canonical_sequence: string; positioning: string;
    validation_roadmap_url: string;
  };
}

const C_DARK: [number, number, number]   = [31, 26, 20];
const C_GREY: [number, number, number]   = [107, 95, 79];
const C_SAFFRON: [number, number, number]= [255, 107, 53];
const C_TEAL: [number, number, number]   = [0, 191, 165];
const C_RED:   [number, number, number]  = [190, 18, 60];
const C_AMBER: [number, number, number]  = [180, 83, 9];
const C_GREEN: [number, number, number]  = [4, 120, 87];

function tierColor(t: string): [number, number, number] {
  if (t === "High") return C_RED;
  if (t === "Moderate") return C_AMBER;
  if (t === "Low") return C_GREEN;
  return C_GREY;
}

function whoClassColor(c: string): [number, number, number] {
  if (c === "I" || c === "II") return C_RED;
  if (c === "III") return C_AMBER;
  if (c === "IV") return C_GREEN;
  return C_GREY;
}

export function exportIndoG6PDPdf(r: IndoG6PDResponse) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  let y = 50;

  // PRD §11 pre-validation banner (like clinical modules)
  doc.setFillColor(...C_SAFFRON);
  doc.rect(40, 36, W - 80, 22, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text("PHASE 1 · CURATED KNOWLEDGE · ESM SCORES ARE WHO-CLASS PLACEHOLDERS", W / 2, 51, { align: "center" });
  y = 76;

  // Brand bar
  doc.setFillColor(...C_SAFFRON);
  doc.rect(40, y - 6, 4, 30, "F");
  doc.setFillColor(...C_TEAL);
  doc.rect(44, y - 6, 4, 30, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_GREY);
  doc.text("PetriDish · IndoG6PD", 56, y);
  doc.setFontSize(18);
  doc.setTextColor(...C_DARK);
  doc.text("Primaquine/Tafenoquine Safety Brief", 56, y + 18);
  y += 36;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  doc.text(`Generated ${r.timestamp.slice(0, 19).replace("T", " ")} UTC · v${r.api_version} · latency ${r.latency_ms} ms`, 56, y);
  y += 11;
  doc.text(`request_id: ${r.request_id} · audit_log_id: ${r.audit_log_id}`, 56, y);
  y += 18;

  // Variant identity block
  doc.setFillColor(248, 244, 236);
  const idBlockH = 78;
  doc.rect(50, y, W - 100, idBlockH, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...C_DARK);
  doc.text(r.variant_id, 60, y + 24);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...C_GREY);
  doc.text(`${r.hgvs_coding} · ${r.hgvs_protein}`, 60, y + 42);
  doc.setFontSize(9);
  doc.text(`Position ${r.position} · ${r.wt_residue}→${r.mut_residue} · UniProt ${r.guardrail.canonical_sequence.replace("UniProt ", "")}`, 60, y + 58);
  doc.text(r.population, 60, y + 72);

  // WHO class badge
  const [wr, wg, wb] = whoClassColor(r.who_class);
  doc.setFillColor(wr, wg, wb);
  doc.roundedRect(W - 200, y + 12, 60, 24, 4, 4, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(`WHO ${r.who_class}`, W - 170, y + 27, { align: "center" });

  // Severity tier badge
  const [tr, tg, tb] = tierColor(r.severity_tier);
  doc.setFillColor(tr, tg, tb);
  doc.roundedRect(W - 130, y + 12, 70, 24, 4, 4, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(r.severity_tier.toUpperCase(), W - 95, y + 27, { align: "center" });

  // ESM score
  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.setTextColor(tr, tg, tb);
  doc.text(r.esm_score.toFixed(2), W - 60, y + 62, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...C_GREY);
  doc.text("ESM (placeholder)", W - 60, y + 74, { align: "right" });

  y += idBlockH + 14;

  // Verification required warning if applicable
  if (r.verification_required) {
    doc.setFillColor(252, 232, 220);
    doc.setDrawColor(...C_SAFFRON);
    doc.setLineWidth(1);
    const vrH = 34;
    doc.roundedRect(50, y, W - 100, vrH, 4, 4, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...C_SAFFRON);
    doc.text("VERIFICATION REQUIRED · citation pending PMID confirmation", 60, y + 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...C_DARK);
    doc.text("Per PRD §11 no-fabrication policy — verify against primary literature before customer-facing use.", 60, y + 28);
    y += vrH + 12;
  }

  // Reported frequency + regional context
  if (r.reported_frequency_pct !== null || r.regional_context) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...C_TEAL);
    doc.text("EPIDEMIOLOGY", 56, y);
    y += 4;

    const rows: [string, string][] = [];
    if (r.reported_frequency_pct !== null) {
      rows.push(["Reported frequency", `${r.reported_frequency_pct}% (${r.population})`]);
    }
    if (r.regional_context) {
      rows.push(["Region", r.regional_context.region]);
      rows.push(["Population type", r.regional_context.population_type]);
      rows.push([
        "Prevalence range",
        `${r.regional_context.prevalence_range_pct.low}% – ${r.regional_context.prevalence_range_pct.high}%`,
      ]);
      if (r.regional_context.dominant_variant) {
        rows.push([
          "Dominant variant",
          `${r.regional_context.dominant_variant} · ${r.regional_context.dominant_variant_pct_of_deficient}% of G6PD-deficient`,
        ]);
      }
    }
    autoTable(doc, {
      startY: y + 6,
      body: rows,
      bodyStyles: { fontSize: 9, textColor: C_DARK, valign: "top" },
      columnStyles: { 0: { cellWidth: 140, fontStyle: "bold", textColor: C_GREY } },
      margin: { left: 56, right: 40 },
      theme: "plain",
    });
    // @ts-expect-error - runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 12;

    if (r.regional_context) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8);
      doc.setTextColor(...C_GREY);
      const noteLines = doc.splitTextToSize(r.regional_context.prevalence_note, W - 112);
      doc.text(noteLines, 56, y); y += noteLines.length * 10 + 8;
    }
  }

  // Primaquine guidance — the actionable centerpiece
  if (y > H - 260) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_RED);
  doc.text("PRIMAQUINE · TAFENOQUINE GUIDANCE", 56, y); y += 14;

  // Recommendation box
  doc.setFillColor(253, 232, 235);
  doc.setDrawColor(...C_RED);
  doc.setLineWidth(1.2);
  const recLines = doc.splitTextToSize(r.primaquine_tafenoquine_guidance.recommendation, W - 130);
  const recBoxH = recLines.length * 13 + 22;
  doc.roundedRect(50, y, W - 100, recBoxH, 6, 6, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...C_RED);
  doc.text("RECOMMENDATION", 60, y + 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(...C_DARK);
  doc.text(recLines, 60, y + 28);
  y += recBoxH + 12;

  // Rationale
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  doc.text("Rationale", 56, y); y += 11;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_DARK);
  const ratLines = doc.splitTextToSize(r.primaquine_tafenoquine_guidance.rationale, W - 112);
  doc.text(ratLines, 56, y); y += ratLines.length * 11 + 10;

  // Action bullets
  if (y > H - 140) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...C_SAFFRON);
  doc.text("ACTION", 56, y); y += 11;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_DARK);
  for (const a of r.primaquine_tafenoquine_guidance.action) {
    const lines = doc.splitTextToSize(`• ${a}`, W - 116);
    doc.text(lines, 60, y);
    y += lines.length * 11 + 2;
  }
  y += 6;

  // Monitor for
  if (y > H - 120) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...C_SAFFRON);
  doc.text("MONITOR FOR", 56, y); y += 11;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_DARK);
  for (const m of r.primaquine_tafenoquine_guidance.monitor_for) {
    doc.text(`• ${m}`, 60, y); y += 11;
  }
  y += 12;

  // Notes + provenance
  if (y > H - 140) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...C_DARK);
  doc.text("Provenance", 56, y); y += 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...C_GREY);
  const notesLines = doc.splitTextToSize(`Notes: ${r.notes}`, W - 112);
  doc.text(notesLines, 56, y); y += notesLines.length * 10 + 4;
  const srcLines = doc.splitTextToSize(`Source citation: ${r.source_citation}${r.evidence_pmid ? ` · PMID ${r.evidence_pmid}` : " · PMID pending verification"}`, W - 112);
  doc.text(srcLines, 56, y); y += srcLines.length * 10 + 4;
  const calibLines = doc.splitTextToSize(`Calibration status: ${r.severity_tier_calibration_status}`, W - 112);
  doc.text(calibLines, 56, y); y += calibLines.length * 10 + 4;
  const esmSrcLines = doc.splitTextToSize(`ESM score source: ${r.esm_score_source}`, W - 112);
  doc.text(esmSrcLines, 56, y); y += esmSrcLines.length * 10 + 12;

  // Mandatory disclaimer per PRD §11
  if (y > H - 100) { doc.addPage(); y = 50; }
  doc.setFillColor(240, 240, 240);
  const dLines = doc.splitTextToSize(r.disclaimer, W - 116);
  const dBoxH = dLines.length * 10 + 22;
  doc.rect(50, y, W - 100, dBoxH, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...C_DARK);
  doc.text("MANDATORY DISCLAIMER (PRD §11)", 60, y + 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(dLines, 60, y + 28);
  y += dBoxH + 10;

  // Footer
  if (y > H - 60) { doc.addPage(); y = H - 60; }
  doc.setDrawColor(...C_GREY);
  doc.setLineWidth(0.5);
  doc.line(56, H - 56, W - 40, H - 56);
  doc.setFontSize(7.5);
  doc.setTextColor(...C_GREY);
  const fl = doc.splitTextToSize(
    `${r.guardrail.no_fabrication_policy} ${r.guardrail.esm_score_placeholder_notice} ` +
    `Trust documentation: /methods · /licensing · /data-layer · /status. Validation partnership: bioreason-india.vercel.app${r.guardrail.validation_roadmap_url}.`,
    W - 96,
  );
  doc.text(fl, 56, H - 44);

  doc.save(`indog6pd-${r.variant_id.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
