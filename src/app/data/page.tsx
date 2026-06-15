"use client";

import Link from "next/link";

// /data — public-facing version of Build & Launch Reference §7.
// The Indian data moat declared honestly, including pending IndiGen licensing.

interface DataSource {
  name: string;
  organisation: string;
  size: string;
  value: string;
  access: string;
  status: "Open" | "Application required" | "Commercial licensing pending" | "Controlled access" | "Literature mining";
  in_use: boolean;
  url?: string;
}

const SOURCES: DataSource[] = [
  {
    name: "IndiGen",
    organisation: "CSIR-IGIB",
    size: "1,029 whole genomes · 55M variants · 32% India-unique",
    value: "Population-specific allele frequencies; PGx panel; LD reference for India PRS calibration",
    access: "Research free · Commercial license required",
    status: "Commercial licensing pending",
    in_use: true,
    url: "https://clingen.igib.res.in/indigen/",
  },
  {
    name: "IGVDB",
    organisation: "Indian Genome Variation Database",
    size: "900K+ annotated Indian variants",
    value: "Variant annotation with India-specific frequency; identifies variants absent from dbSNP/gnomAD",
    access: "Open",
    status: "Open",
    in_use: true,
    url: "http://igvdb.res.in",
  },
  {
    name: "1000 Genomes — South Asian superpopulation",
    organisation: "International Genome Project",
    size: "~500 samples · BEB/GIH/ITU/PJL/STU · 30× WGS",
    value: "Population structure analysis; LD reference complement; ancestry inference",
    access: "Open",
    status: "Open",
    in_use: true,
    url: "https://www.internationalgenome.org",
  },
  {
    name: "GenomeAsia 100K",
    organisation: "GenomeAsia Consortium",
    size: "~2,600 South Asian WGS",
    value: "Largest available South Asian WGS for rare variant frequency",
    access: "Controlled access · application required",
    status: "Controlled access",
    in_use: false,
  },
  {
    name: "DATRI",
    organisation: "Donor Awareness Trust of India",
    size: "600,000+ HLA-typed bone marrow donors",
    value: "Most comprehensive Indian HLA frequency dataset",
    access: "Application required for research access",
    status: "Application required",
    in_use: false,
  },
  {
    name: "IMGT/HLA India subset",
    organisation: "EMBL-EBI",
    size: "~15,000 Indian HLA-typed individuals (DATRI/MDRI contributions)",
    value: "HLA allele frequency reference",
    access: "Open",
    status: "Open",
    in_use: true,
    url: "https://www.ebi.ac.uk/ipd/imgt/hla/",
  },
  {
    name: "ICMR-NCD Registry",
    organisation: "Indian Council of Medical Research",
    size: "5,000+ Indian autoimmune cases with HLA typing (target)",
    value: "Clinical + partial genomic data for validation cohorts",
    access: "Application required",
    status: "Application required",
    in_use: false,
  },
  {
    name: "Published Indian GWAS",
    organisation: "Various (AIIMS, CMC, PGIMER, ICMR consortia)",
    size: "RA · SLE · AS · T1D · IBD · psoriasis (~6 published India studies)",
    value: "India-specific effect sizes; supplementary tables liftover to GRCh38",
    access: "Literature mining (PMID-cited)",
    status: "Literature mining",
    in_use: true,
  },
  {
    name: "IMPPAT 2.0",
    organisation: "IIT-Madras (curated subset)",
    size: "17,967 Indian phytochemicals · 100 currently in graph",
    value: "Ayurvedic compound knowledge layer — pathway-target mapping for AyurBridge / AutoCure",
    access: "Academic / CC-BY (curated subset)",
    status: "Open",
    in_use: true,
  },
  {
    name: "PharmGKB / CPIC",
    organisation: "Stanford / NIH",
    size: "61 PGx variants ingested · CPIC 2024 guideline corpus",
    value: "Pharmacogenomic guideline + evidence grading for IndoPGx",
    access: "Free access · commercial redistribution requires verification",
    status: "Open",
    in_use: true,
    url: "https://www.pharmgkb.org/",
  },
];

const STATUS_COLOR: Record<DataSource["status"], string> = {
  "Open": "var(--green)",
  "Application required": "var(--cyan)",
  "Controlled access": "var(--cyan)",
  "Commercial licensing pending": "var(--amber)",
  "Literature mining": "var(--purple)",
};

export default function DataPage() {
  const inUseCount = SOURCES.filter((s) => s.in_use).length;

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "40px 24px" }}>

        <div style={{ marginBottom: 26 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <span className="badge badge-saffron">Indian data layer</span>
            <span className="badge badge-teal">{inUseCount} of {SOURCES.length} integrated</span>
          </div>
          <h1 style={{ fontSize: 34, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 12 }}>
            The <span className="gradient-text-india">moat</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: 15, lineHeight: 1.65, maxWidth: 820 }}>
            The edge is not the foundation models — they are commoditised. The edge is the <strong>combination</strong> of
            Indian population data, graph-constrained reasoning that cannot hallucinate entities, and clinical
            validation in Indian cohorts. This page declares the data layer state honestly, including what
            is pending.
          </p>
          <div style={{ marginTop: 14, fontSize: 12, color: "var(--text-3)" }}>
            Source: Build &amp; Launch Reference §1 (strategic principle) + §7 (Indian Data Layer).
          </div>
        </div>

        {/* IndiGen disclosure card — front and center */}
        <div className="card" style={{ padding: 22, marginBottom: 26, borderColor: "var(--amber)", borderWidth: 2 }}>
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ fontSize: 28 }}>🇮🇳</div>
            <div style={{ flex: 1, minWidth: 280 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: "var(--amber)", letterSpacing: "0.06em", marginBottom: 4 }}>
                INDIGEN COMMERCIAL LICENSING · IN ACTIVE CONVERSATION
              </div>
              <div style={{ fontSize: 17, fontWeight: 700, color: "var(--text-1)", marginBottom: 6 }}>
                CSIR-IGIB IndiGen (1,029 genomes · 55M variants)
              </div>
              <div style={{ fontSize: 13.5, color: "var(--text-1)", lineHeight: 1.65, marginBottom: 8 }}>
                IndiGen is the single most important Indian population dataset in PetriDish — it&apos;s where
                the &quot;23% CYP2C19*2 in South Asians&quot; comes from. Research-tier use is free.
                Commercial licensing with CSIR-IGIB Business Development is in active conversation and will
                be resolved before paid product launch. We disclose this here because customer due-diligence
                will surface it — better proactively than late.
              </div>
              <div style={{ fontSize: 12, color: "var(--text-3)" }}>
                Reference: Build &amp; Launch Reference §7 + §10 landmine #1.
              </div>
            </div>
          </div>
        </div>

        {/* Sources grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(330px, 1fr))", gap: 14 }}>
          {SOURCES.map((s) => (
            <div key={s.name} className="card" style={{ padding: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, alignItems: "baseline" }}>
                <div>
                  <div style={{ fontWeight: 700, color: "var(--text-1)", fontSize: 15 }}>
                    {s.url ? (
                      <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--text-1)", textDecoration: "none" }}>
                        {s.name} <span style={{ fontSize: 11, color: "var(--text-3)" }}>↗</span>
                      </a>
                    ) : s.name}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-3)" }}>{s.organisation}</div>
                </div>
                <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 99, color: STATUS_COLOR[s.status], border: `1px solid ${STATUS_COLOR[s.status]}`, fontWeight: 700, letterSpacing: "0.04em" }}>
                  {s.in_use ? "INTEGRATED" : "PLANNED"}
                </span>
              </div>
              <div style={{ fontSize: 12, color: "var(--saffron)", marginBottom: 6, fontWeight: 600 }}>
                {s.size}
              </div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 10 }}>
                {s.value}
              </div>
              <div style={{ fontSize: 11, color: STATUS_COLOR[s.status], fontWeight: 700, letterSpacing: "0.04em" }}>
                {s.access}
              </div>
            </div>
          ))}
        </div>

        {/* Roadmap pointer */}
        <div className="card" style={{ padding: 18, marginTop: 24 }}>
          <div className="section-label" style={{ marginBottom: 8, color: "var(--teal)" }}>Roadmap</div>
          <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-2)", fontSize: 13, lineHeight: 1.7 }}>
            <li>Resolve IndiGen commercial licensing with CSIR-IGIB BD (Build &amp; Launch §9 Phase 2)</li>
            <li>Apply for DATRI HLA dataset for India HLA Atlas validation</li>
            <li>Apply for GenomeAsia 100K for rare-variant fine-mapping</li>
            <li>Apply for ICMR-NCD Registry access for autoimmune validation cohorts</li>
            <li>Close ACTREC partnership for IMPPAT 17,967-compound expansion (currently 100)</li>
          </ul>
        </div>

        {/* Sister CTAs */}
        <div style={{ marginTop: 22, display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/licensing"     style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Dependency licensing →</button></Link>
          <Link href="/api-reference" style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>API reference →</button></Link>
          <Link href="/status"        style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Engine status →</button></Link>
          <Link href="/methods"       style={{ textDecoration: "none" }}><button className="btn-ghost" style={{ padding: "9px 16px", fontSize: 13 }}>Live data state (/methods) →</button></Link>
        </div>
      </div>
    </main>
  );
}
