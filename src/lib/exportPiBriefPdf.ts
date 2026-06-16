import jsPDF from "jspdf";

// One-page Cohort PI Outreach Brief — the attachment that goes with the
// cold email. Tighter than the clinical-decision PDFs: single page,
// founder-to-PI tone, asymmetric collaboration ask front and center.

export interface PiBriefData {
  cohort_focus: "NUDT15_thiopurine" | "CYP2C19_clopidogrel";
  founder_name: string;
  founder_email: string;
  founder_phone?: string;
}

const C_DARK: [number, number, number] = [31, 26, 20];
const C_GREY: [number, number, number] = [107, 95, 79];
const C_SAFFRON: [number, number, number] = [255, 107, 53];
const C_TEAL: [number, number, number] = [0, 191, 165];
const C_GREEN: [number, number, number] = [4, 120, 87];

const COHORT_SPECS = {
  NUDT15_thiopurine: {
    title: "NUDT15 c.415C>T + thiopurine toxicity in Indian children/adults",
    wedge: "18% Indian carrier rate vs 10% global (PMID 33713620). Standard 6-MP dose causes severe myelosuppression in carriers. CPIC 1A — strongest possible evidence grade.",
    cohort: "≥100 patients with thiopurine exposure (6-MP / azathioprine / thioguanine) + ANC trajectory. Pediatric ALL maintenance or IBD maintenance — both work. Retrospective from records.",
    target_journal: "Indian J Pediatrics / Pediatric Blood & Cancer / Indian J Gastroenterology",
    headline_question: "Can pre-treatment NUDT15 genotyping reduce thiopurine-induced neutropenia events in Indian patients?",
  },
  CYP2C19_clopidogrel: {
    title: "CYP2C19*2 + clopidogrel response in Indian post-PCI patients",
    wedge: "23% Indian CYP2C19*2 carriers vs 15% global. Poor metabolisers cannot activate clopidogrel — functionally untreated. CPIC 1A.",
    cohort: "≥100 post-PCI patients on clopidogrel with CYP2C19 genotype (or DNA archived) + MACE outcomes at 6 and 12 months.",
    target_journal: "Indian Heart Journal / European Heart Journal — Cardiovascular Pharmacotherapy",
    headline_question: "Does CYP2C19*2 status predict stent thrombosis and MACE in Indian post-PCI patients on clopidogrel?",
  },
};

export function exportPiBriefPdf(d: PiBriefData) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const spec = COHORT_SPECS[d.cohort_focus];

  // Brand bar
  doc.setFillColor(...C_SAFFRON);
  doc.rect(40, 40, 4, 32, "F");
  doc.setFillColor(...C_TEAL);
  doc.rect(44, 40, 4, 32, "F");

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C_GREY);
  doc.text("PetriDish · bioreason-india.vercel.app", 56, 52);

  doc.setFontSize(19);
  doc.setTextColor(...C_DARK);
  doc.text("Validation cohort co-author proposal", 56, 72);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...C_GREY);
  doc.text(`Generated ${new Date().toISOString().slice(0, 10)} · for senior PI review`, 56, 86);

  let y = 110;

  // What PetriDish is — 3 lines max
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_TEAL);
  doc.text("What PetriDish is", 56, y); y += 14;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...C_DARK);
  const wp = doc.splitTextToSize(
    "A pharmacogenomics dosing-safety platform calibrated to Indian variant frequencies. Genotype in, CPIC-graded guidance out, sub-200ms. Every recommendation auditable to its source. Built on Indian population data (IndiGen + IGVDB + published Indian cohort PMIDs), graph-grounded reasoning, and a model contract that cannot name an entity outside the result rows. Live decision-support, not a medical device.",
    W - 112,
  );
  doc.text(wp, 56, y); y += wp.length * 12 + 10;

  // Trust triad — visible chips
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_TEAL);
  doc.text("Trust triad", 56, y); y += 12;
  drawChip(doc, "CPIC-graded · level 1A/1B", 56, y, C_TEAL);
  drawChip(doc, "India freq · IndiGen / CSIR-IGIB", 200, y, C_SAFFRON);
  drawChip(doc, "Audit-logged · 365 days", 380, y, C_GREEN);
  y += 30;

  // The wedge
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_SAFFRON);
  doc.text("The India wedge", 56, y); y += 14;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...C_DARK);
  const ws = doc.splitTextToSize(spec.wedge, W - 112);
  doc.text(ws, 56, y); y += ws.length * 12 + 12;

  // Proposed validation study — block
  doc.setFillColor(252, 246, 240);
  doc.setDrawColor(...C_SAFFRON); doc.setLineWidth(1.2);
  const blockStartY = y - 4;

  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_SAFFRON);
  y += 10;
  doc.text("Proposed validation study", 64, y); y += 14;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...C_DARK);

  const fields: Array<[string, string]> = [
    ["Title",            spec.title],
    ["Question",         spec.headline_question],
    ["Cohort spec",      spec.cohort],
    ["Design",           "Retrospective cohort, single-centre or multi-centre. Ethics committee fast-track support included."],
    ["Output",           `Preprint within 12 weeks · target ${spec.target_journal}`],
  ];
  for (const [k, v] of fields) {
    doc.setFont("helvetica", "bold"); doc.setTextColor(...C_DARK);
    doc.text(`${k}:`, 64, y);
    doc.setFont("helvetica", "normal"); doc.setTextColor(50, 50, 50);
    const lines = doc.splitTextToSize(v, W - 130);
    doc.text(lines, 64 + 70, y);
    y += lines.length * 11.5 + 3;
  }
  y += 4;
  doc.setDrawColor(...C_SAFFRON); doc.setLineWidth(1.2);
  doc.roundedRect(50, blockStartY, W - 100, y - blockStartY, 8, 8, "S");
  y += 14;

  // Asymmetric ask — two-column
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_TEAL);
  doc.text("Asymmetric collaboration", 56, y); y += 14;

  const colY = y;
  // PetriDish brings
  doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); doc.setTextColor(...C_TEAL);
  doc.text("PetriDish brings", 64, y); y += 12;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_DARK);
  const we = [
    "• PGx interpretation engine + sub-200ms API",
    "• Indian variant frequency context (IndiGen)",
    "• Methods + statistical analysis drafting",
    "• Engineering for cohort-specific dashboards",
    "• Ethics committee paperwork support",
    "• Co-author credit; no IP claim on your cohort",
  ];
  for (const l of we) { doc.text(l, 64, y); y += 11; }
  const leftEnd = y;

  // You bring
  y = colY;
  doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); doc.setTextColor(...C_SAFFRON);
  doc.text("You bring", W / 2 + 10, y); y += 12;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C_DARK);
  const you = [
    "• Retrospective cohort (≥100, see spec above)",
    "• Senior-author position",
    "• Clinical interpretation",
    "• Local ethics committee submission",
    "• Cohort metadata access (de-identified)",
  ];
  for (const l of you) { doc.text(l, W / 2 + 10, y); y += 11; }
  y = Math.max(leftEnd, y) + 14;

  // Engagement steps
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C_TEAL);
  doc.text("Engagement", 56, y); y += 12;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...C_DARK);
  const steps = [
    "1. 15-min Zoom — scope fit, cohort confirmation",
    "2. One-page MoU (template shared post-call)",
    "3. Anonymised cohort handover or on-site analysis (your call)",
    "4. Preprint draft within 12 weeks",
  ];
  for (const s of steps) { doc.text(s, 64, y); y += 11.5; }
  y += 10;

  // Contact + footer
  if (y > H - 100) y = H - 100;
  doc.setDrawColor(...C_GREY); doc.setLineWidth(0.5);
  doc.line(56, H - 80, W - 40, H - 80);

  doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...C_DARK);
  doc.text(d.founder_name, 56, H - 64);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(50, 50, 50);
  doc.text("PetriDish · bioreason-india.vercel.app", 56, H - 52);
  doc.text(d.founder_email, 56, H - 40);
  if (d.founder_phone) doc.text(d.founder_phone, 56, H - 28);

  doc.setFontSize(8); doc.setTextColor(...C_GREY);
  const disclaim = "Decision-support positioning, not a medical device. Engineering details: bioreason-india.vercel.app/api-reference · Licensing: /licensing · Indian data layer: /data-layer · Status: /status.";
  const dl = doc.splitTextToSize(disclaim, W - 240);
  doc.text(dl, W / 2 + 10, H - 52);

  doc.save(`petridish-pi-brief-${d.cohort_focus.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.pdf`);
}

function drawChip(doc: jsPDF, text: string, x: number, y: number, color: [number, number, number]) {
  const w = doc.getTextWidth(text) + 22;
  doc.setDrawColor(...color); doc.setLineWidth(1);
  doc.setFillColor(255, 250, 245);
  doc.roundedRect(x, y - 8, w, 18, 9, 9, "FD");
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...color);
  doc.text(text, x + 11, y + 4);
}
