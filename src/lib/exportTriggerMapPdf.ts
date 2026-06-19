import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface TriggerCandidate {
  pathogen: string; pathogen_protein: string; pathogen_peptide: string; pathogen_peptide_position: string;
  self_protein: string; self_peptide: string; self_peptide_position: string;
  target_tissue: string; candidate_disease: string; hla_class: string;
  preferred_hla_alleles: string[];
  binding_score: number; similarity_score: number; combined_score: number;
  evidence_tier: string; pmid: string; note: string;
}

export interface TriggerMapResponse {
  query: {
    hla_allele: string; infection: string; pathogen_canonical: string;
    state_or_population: string | null; min_combined_score: number;
  };
  summary: {
    candidate_count: number;
    tissue_groups: Record<string, number>;
    disease_distribution: Record<string, number>;
    top_candidate_disease: string | null;
    hla_freq_in_state: number | null;
  };
  killer_line: string | null;
  candidates: TriggerCandidate[];
  guardrail: {
    status: string; framework: string; notice: string;
    license_firewall: string; validation_roadmap_url: string;
  };
  data_sources: string[];
}

export interface TriggerMapSummary {
  summary: {
    peptide_pair_count: number; pathogen_count: number; disease_count: number;
    hla_allele_count: number; tissue_count: number;
  };
  pathogens: string[];
  pathogen_counts: Record<string, number>;
  diseases: string[];
  hla_alleles: string[];
  tissues: string[];
  scope_note: string;
  framework_source: string;
}

const C_DARK: [number, number, number]   = [31, 26, 20];
const C_GREY: [number, number, number]   = [107, 95, 79];
const C_SAFFRON: [number, number, number]= [255, 107, 53];
const C_TEAL: [number, number, number]   = [0, 191, 165];
const C_PURPLE:[number, number, number]  = [109, 40, 217];

export function exportTriggerMapPdf(r: TriggerMapResponse, atlas: TriggerMapSummary | null) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  let y = 50;

  // Top banner — HYPOTHESIS-ONLY (purple, distinct from clinical red)
  doc.setFillColor(...C_PURPLE);
  doc.rect(40, 36, W - 80, 22, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(
    "PREPRINT-GRADE HYPOTHESIS · COMPUTATIONAL MIMICRY · REQUIRES WET-LAB VALIDATION",
    W / 2, 51, { align: "center" }
  );
  y = 76;

  // Brand bar
  doc.setFillColor(...C_SAFFRON);
  doc.rect(40, y - 6, 4, 30, "F");
  doc.setFillColor(...C_TEAL);
  doc.rect(44, y - 6, 4, 30, "F");

  doc.setFontSize(11);
  doc.setTextColor(...C_GREY);
  doc.text("PetriDish · India Autoimmune Trigger Map", 56, y);
  doc.setFontSize(18);
  doc.setTextColor(...C_DARK);
  doc.text(`${r.query.pathogen_canonical} × ${r.query.hla_allele}`, 56, y + 18);
  y += 36;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  const populationLine = r.query.state_or_population
    ? `Population context: ${r.query.state_or_population}`
    : `Population context: All-India (no state filter)`;
  doc.text(`${populationLine} · min combined score: ${r.query.min_combined_score} · generated ${new Date().toISOString().slice(0, 10)}`, 56, y);
  y += 18;

  // Killer line — main artifact
  if (r.killer_line) {
    doc.setFillColor(252, 242, 235);
    doc.setDrawColor(...C_SAFFRON);
    doc.setLineWidth(1.5);
    const klines = doc.splitTextToSize(r.killer_line, W - 130);
    const blockH = klines.length * 14 + 28;
    doc.roundedRect(50, y, W - 100, blockH, 8, 8, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...C_SAFFRON);
    doc.text("HEADLINE FINDING", 64, y + 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.setTextColor(...C_DARK);
    doc.text(klines, 64, y + 32);
    y += blockH + 14;
  }

  // Summary metrics
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_TEAL);
  doc.text("Summary", 56, y); y += 4;
  const tissueStr = Object.entries(r.summary.tissue_groups).map(([t, n]) => `${t} (${n})`).join(" · ") || "—";
  const diseaseStr = Object.entries(r.summary.disease_distribution).map(([d, n]) => `${d.replace(/_/g, " ")} (${n})`).join(" · ") || "—";
  autoTable(doc, {
    startY: y + 6,
    head: [["Candidates", "Top tissue groups", "Candidate diseases", "Top disease"]],
    body: [[
      r.summary.candidate_count.toString(),
      tissueStr,
      diseaseStr,
      r.summary.top_candidate_disease?.replace(/_/g, " ") || "—",
    ]],
    headStyles: { fillColor: C_TEAL, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: C_DARK, valign: "top" },
    columnStyles: { 0: { cellWidth: 60, halign: "center" } },
    margin: { left: 56, right: 40 },
  });
  // @ts-expect-error - runtime field
  y = (doc.lastAutoTable?.finalY ?? y) + 14;

  // Ranked candidates table
  if (r.candidates.length > 0) {
    if (y > H - 200) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_SAFFRON);
    doc.text(`Ranked mimicry candidates (n=${r.candidates.length})`, 56, y); y += 4;

    autoTable(doc, {
      startY: y + 6,
      head: [["Pathogen peptide", "Self peptide", "Target", "Disease", "Bind/Sim/Combined", "PMID"]],
      body: r.candidates.map((c) => [
        `${c.pathogen_protein}\n${c.pathogen_peptide_position}\n${c.pathogen_peptide}`,
        `${c.self_protein}\n${c.self_peptide_position}\n${c.self_peptide}`,
        c.target_tissue,
        c.candidate_disease.replace(/_/g, " "),
        `${c.binding_score.toFixed(2)} / ${c.similarity_score.toFixed(2)}\n${c.combined_score.toFixed(2)}`,
        c.pmid,
      ]),
      headStyles: { fillColor: C_SAFFRON, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 7.8, textColor: C_DARK, valign: "top" },
      columnStyles: {
        0: { cellWidth: 95 }, 1: { cellWidth: 95 }, 2: { cellWidth: 70 },
        3: { cellWidth: 55 }, 4: { cellWidth: 60, halign: "center" }, 5: { cellWidth: 45 },
      },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 12;
  }

  // Notes per candidate (preprint-style)
  if (r.candidates.length > 0) {
    if (y > H - 160) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...C_TEAL);
    doc.text("Per-candidate notes", 56, y); y += 12;
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
    for (const c of r.candidates) {
      if (y > H - 80) { doc.addPage(); y = 50; }
      doc.setTextColor(...C_DARK);
      doc.setFont("helvetica", "bold");
      doc.text(`• ${c.pathogen_protein} ${c.pathogen_peptide} → ${c.self_protein}`, 56, y);
      y += 11;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...C_GREY);
      const note = doc.splitTextToSize(`${c.note} [${c.evidence_tier}; PMID ${c.pmid}]`, W - 112);
      doc.text(note, 60, y);
      y += note.length * 10 + 4;
    }
    y += 6;
  }

  // Atlas scope
  if (atlas) {
    if (y > H - 140) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...C_DARK);
    doc.text("Atlas scope", 56, y); y += 12;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_GREY);
    const stats = `Total peptide pairs: ${atlas.summary.peptide_pair_count} · Pathogens: ${atlas.summary.pathogen_count} (${atlas.pathogens.join(", ")}) · Candidate diseases: ${atlas.summary.disease_count} · HLA alleles: ${atlas.summary.hla_allele_count} · Tissues: ${atlas.summary.tissue_count}.`;
    const sl = doc.splitTextToSize(stats, W - 112);
    doc.text(sl, 56, y); y += sl.length * 11 + 6;
    const scope = doc.splitTextToSize(atlas.scope_note, W - 112);
    doc.text(scope, 56, y); y += scope.length * 11 + 8;
  }

  // Data sources
  if (y > H - 140) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...C_DARK);
  doc.text("Methods / data sources", 56, y); y += 12;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_GREY);
  for (const s of r.data_sources) { doc.text(`• ${s}`, 60, y); y += 11; }
  y += 6;

  // Footer
  if (y > H - 80) { doc.addPage(); y = H - 80; }
  doc.setDrawColor(...C_GREY); doc.setLineWidth(0.5);
  doc.line(56, H - 70, W - 40, H - 70);
  doc.setFontSize(7.5); doc.setTextColor(...C_GREY);
  const dl = doc.splitTextToSize(
    `${r.guardrail.notice} ${r.guardrail.license_firewall} Validation cohort + immunopeptidomics partnership recruitment: bioreason-india.vercel.app${r.guardrail.validation_roadmap_url}.`,
    W - 96,
  );
  doc.text(dl, 56, H - 56);

  doc.save(`petridish-trigger-map-${r.query.pathogen_canonical.toLowerCase().replace(/\s+/g, "-")}-${r.query.hla_allele.replace(/[:*]/g, "")}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
