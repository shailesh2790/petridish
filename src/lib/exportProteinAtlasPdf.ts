import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface Autoantigen {
  id: string; self_protein: string; modification: string;
  diseases: string[]; antibody: string;
  shared_epitope_binding: string; india_status: string; pmid: string;
}

export interface MimicryCandidate {
  pathogen: string; india_burden: string;
  self_protein_candidates: Array<{ self: string; rationale: string }>;
  associated_autoimmune: string[];
  hla_restricted_in_india: string; pmid: string;
}

export interface OpenQuestion {
  id: string; title: string; spec_section: string;
  background: string; approach: string;
  publication_target: string; grant_fit: string;
}

export interface ProteinProfileResponse {
  disease: string;
  hla_input: string[];
  recent_infection: string | null;
  population: string;
  timestamp: string;
  summary: {
    autoantigen_count: number;
    citrullinated_targets: number;
    mimicry_pathogens: number;
    open_questions: number;
  };
  presentation_layer_note: string;
  autoantigens: Autoantigen[];
  mimicry_candidates: MimicryCandidate[];
  matched_open_questions: OpenQuestion[];
  shared_epitope_hypothesis: { classical_model: string; roudier_model: string; status_for_india: string };
  data_sources: string[];
  guardrail: { status: string; notice: string; validation_roadmap_url: string; research_lane_firewall: string };
}

const C_DARK: [number, number, number]   = [31, 26, 20];
const C_GREY: [number, number, number]   = [107, 95, 79];
const C_SAFFRON: [number, number, number]= [255, 107, 53];
const C_TEAL: [number, number, number]   = [0, 191, 165];
const C_PURPLE:[number, number, number]  = [109, 40, 217];

export function exportProteinAtlasPdf(p: ProteinProfileResponse) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  let y = 50;

  // Top banner — HYPOTHESIS-ONLY
  doc.setFillColor(...C_PURPLE);
  doc.rect(40, 36, W - 80, 22, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text("HYPOTHESIS-ONLY · WET-LAB VALIDATION REQUIRED", W / 2, 51, { align: "center" });
  y = 76;

  // Brand bar
  doc.setFillColor(...C_SAFFRON);
  doc.rect(40, y - 6, 4, 30, "F");
  doc.setFillColor(...C_TEAL);
  doc.rect(44, y - 6, 4, 30, "F");

  doc.setFontSize(11);
  doc.setTextColor(...C_GREY);
  doc.text("PetriDish · Protein Atlas", 56, y);
  doc.setFontSize(18);
  doc.setTextColor(...C_DARK);
  doc.text(`${p.disease} protein-recognition profile`, 56, y + 18);
  y += 36;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...C_GREY);
  doc.text(`Generated ${p.timestamp.slice(0, 19).replace("T", " ")} UTC · ${p.population} population frame`, 56, y);
  y += 12;
  if (p.hla_input.length > 0) {
    doc.text(`HLA input: ${p.hla_input.join(" · ")}`, 56, y); y += 12;
  }
  if (p.recent_infection) {
    doc.text(`Recent infection: ${p.recent_infection}`, 56, y); y += 12;
  }
  y += 6;

  // Summary line
  doc.setFontSize(10);
  doc.setTextColor(...C_DARK);
  doc.text(
    `${p.summary.autoantigen_count} autoantigens (${p.summary.citrullinated_targets} citrullinated) · ${p.summary.mimicry_pathogens} mimicry pathogens · ${p.summary.open_questions} open wedges`,
    56, y,
  );
  y += 16;

  // Shared epitope hypothesis
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_SAFFRON);
  doc.text("Shared-epitope hypothesis · Indian HLA status", 56, y); y += 12;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...C_DARK);
  const seFields: Array<[string, string]> = [
    ["Classical model",  p.shared_epitope_hypothesis.classical_model],
    ["Roudier model",    p.shared_epitope_hypothesis.roudier_model],
    ["Status for India", p.shared_epitope_hypothesis.status_for_india],
  ];
  for (const [k, v] of seFields) {
    doc.setFont("helvetica", "bold"); doc.text(`${k}:`, 60, y);
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(v, W - 180);
    doc.text(lines, 60 + 100, y);
    y += Math.max(lines.length * 11.5, 12) + 2;
  }
  y += 6;

  // Autoantigens
  if (p.autoantigens.length > 0) {
    if (y > H - 200) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_TEAL);
    doc.text(`Candidate autoantigens (${p.autoantigens.length})`, 56, y); y += 4;

    autoTable(doc, {
      startY: y + 6,
      head: [["Self-protein · PTM", "Antibody", "SE binding", "India status", "PMID"]],
      body: p.autoantigens.map((a) => [
        `${a.self_protein}\n${a.modification}`,
        a.antibody,
        a.shared_epitope_binding,
        a.india_status,
        a.pmid,
      ]),
      headStyles: { fillColor: C_TEAL, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: C_DARK, valign: "top" },
      columnStyles: { 0: { cellWidth: 100 }, 1: { cellWidth: 90 }, 2: { cellWidth: 80 }, 4: { cellWidth: 45 } },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 14;
  }

  // Mimicry
  if (p.mimicry_candidates.length > 0) {
    if (y > H - 200) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_PURPLE);
    doc.text(`Molecular mimicry · India pathogen burden (${p.mimicry_candidates.length})`, 56, y); y += 4;

    autoTable(doc, {
      startY: y + 6,
      head: [["Pathogen · India burden", "Self-protein candidates", "Associated autoimmune", "India HLA status"]],
      body: p.mimicry_candidates.map((m) => [
        `${m.pathogen}\n${m.india_burden}`,
        m.self_protein_candidates.map((s) => `• ${s.self}`).join("\n"),
        m.associated_autoimmune.join(", "),
        m.hla_restricted_in_india,
      ]),
      headStyles: { fillColor: C_PURPLE, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 7.8, textColor: C_DARK, valign: "top" },
      columnStyles: { 0: { cellWidth: 110 }, 1: { cellWidth: 100 } },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 14;
  }

  // Open questions
  if (p.matched_open_questions.length > 0) {
    if (y > H - 200) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_PURPLE);
    doc.text(`Open research wedges (${p.matched_open_questions.length})`, 56, y); y += 4;

    autoTable(doc, {
      startY: y + 6,
      head: [["Title", "Approach", "Publication target", "Grant fit"]],
      body: p.matched_open_questions.map((q) => [
        `${q.title}\n${q.spec_section}`, q.approach, q.publication_target, q.grant_fit,
      ]),
      headStyles: { fillColor: C_PURPLE, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: C_DARK, valign: "top" },
      columnStyles: { 0: { cellWidth: 110 }, 2: { cellWidth: 90 }, 3: { cellWidth: 70 } },
      margin: { left: 56, right: 40 },
    });
    // @ts-expect-error - runtime field
    y = (doc.lastAutoTable?.finalY ?? y) + 16;
  }

  // Sources
  if (y > H - 120) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...C_DARK);
  doc.text("Data sources", 56, y); y += 13;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_GREY);
  for (const s of p.data_sources) { doc.text(`• ${s}`, 60, y); y += 11; }

  // Footer
  if (y > H - 70) { doc.addPage(); y = H - 70; }
  doc.setDrawColor(...C_GREY); doc.setLineWidth(0.5);
  doc.line(56, H - 60, W - 40, H - 60);
  doc.setFontSize(7.5); doc.setTextColor(...C_GREY);
  const dl = doc.splitTextToSize(
    `${p.guardrail.notice} ${p.guardrail.research_lane_firewall} Validation cohort + immunopeptidomics partnership recruitment: bioreason-india.vercel.app${p.guardrail.validation_roadmap_url}.`,
    W - 96,
  );
  doc.text(dl, 56, H - 48);

  doc.save(`petridish-protein-atlas-${p.disease.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
