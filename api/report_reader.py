"""
PetriDish · Genomic Report Reader — VCF / CSV / 23andMe raw upload → PGx safety report.

Fills the gap called out in the petridishnextversion.pdf review (Feature #2):
"Upload 23andMe / GenomeIndia / VCF → explain variants."

The workflow the reviewer describes as "the killer workflow: Upload a genomic
report → receive a clinician-ready drug safety report in <60 seconds."

Supports three ingestion formats:
- VCF (Variant Call Format) — chrom/pos/ref/alt/id, standard NGS output
- CSV / TSV with rsID + genotype columns — most 23andMe-style raw exports
- 23andMe raw data export — 4-column format: rsid / chromosome / position / genotype

Extracts actionable PGx variants (matches against PGX_RULES from patient.py),
returns per-gene safety findings + drug-specific recommendations. Reuses the
IndoPGx safety engine — this module is the ingestion + normalization layer.
"""
from __future__ import annotations

import csv
import io
import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from api.patient import PGX_RULES
from api.pgx import SAFER_ALTERNATIVES

router = APIRouter(prefix="/report_reader", tags=["report-reader"])

API_VERSION = "1.0.0"
ENGINE_VERSION = "report-reader-2026.07"


def _request_id() -> str: return f"rr-{uuid.uuid4().hex[:16]}"
def _audit_log_id() -> str: return f"audit-{uuid.uuid4().hex[:20]}"
def _now_iso() -> str: return datetime.now(timezone.utc).isoformat()


# ── rsID → actionable PGx variant lookup ────────────────────────────────────

def _build_rsid_index() -> dict[str, dict]:
    """Index PGX_RULES by rsID for fast variant lookup."""
    return {rule["variant"]: rule for rule in PGX_RULES if rule.get("variant")}


RSID_INDEX = _build_rsid_index()


# ── Ingestion parsers — VCF, CSV, 23andMe ───────────────────────────────────


def _detect_format(filename: str, raw: str) -> str:
    """Detect which parser to use based on filename and content heuristics."""
    name = filename.lower()
    if name.endswith(".vcf") or name.endswith(".vcf.gz"):
        return "vcf"
    # 23andMe raw export starts with # comments, then tab-separated 4 cols
    if raw.startswith("# rsid") or "23andMe" in raw[:2000] or "23_c" in raw[:2000]:
        return "23andme"
    # Look for VCF header
    if raw.startswith("##fileformat=VCF"):
        return "vcf"
    # Default to CSV/TSV
    return "csv"


def _parse_vcf(raw: str) -> list[dict]:
    """Parse a VCF file. Returns list of {rsid, chrom, pos, ref, alt, genotype}.
    Genotype extracted from the FORMAT/sample column when available (GT field)."""
    variants = []
    lines = raw.splitlines()
    sample_col_start = None

    for line in lines:
        line = line.strip()
        if not line or line.startswith("##"):
            continue
        if line.startswith("#CHROM"):
            parts = line.lstrip("#").split("\t")
            # Standard VCF has 8 fixed columns; FORMAT + sample starts at index 8
            if len(parts) > 9:
                sample_col_start = 9
            continue

        parts = line.split("\t")
        if len(parts) < 8:
            continue
        chrom = parts[0].lstrip("chr")
        pos = parts[1]
        rsid = parts[2] if parts[2] != "." else None
        ref = parts[3]
        alt = parts[4]

        genotype = None
        if sample_col_start is not None and len(parts) > sample_col_start:
            fmt = parts[8].split(":")
            sample = parts[sample_col_start].split(":")
            try:
                gt_idx = fmt.index("GT")
                gt = sample[gt_idx]
                # 0/0 = ref/ref, 0/1 = het, 1/1 = hom-alt, ./. = missing
                if gt in ("0/0", "0|0"):
                    genotype = "homozygous_ref"
                elif gt in ("0/1", "1/0", "0|1", "1|0"):
                    genotype = "heterozygous"
                elif gt in ("1/1", "1|1"):
                    genotype = "homozygous_risk"
                else:
                    genotype = "unknown"
            except (ValueError, IndexError):
                genotype = "unknown"

        variants.append({
            "rsid": rsid, "chrom": chrom, "pos": int(pos) if pos.isdigit() else None,
            "ref": ref, "alt": alt, "genotype": genotype or "unknown",
        })

    return variants


def _parse_23andme(raw: str) -> list[dict]:
    """Parse 23andMe raw export. Format: rsid \\t chromosome \\t position \\t genotype
    Genotype is two-letter (e.g. 'AA', 'AG', 'GG', '--' for missing)."""
    variants = []
    for line in raw.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split("\t") if "\t" in line else line.split()
        if len(parts) < 4:
            continue
        rsid = parts[0].strip()
        chrom = parts[1].strip().lstrip("chr")
        try:
            pos = int(parts[2].strip())
        except ValueError:
            pos = None
        gt_raw = parts[3].strip().upper()

        # Convert 23andMe two-letter genotype to carrier state
        # We don't know ref/alt from this format alone; use PGX_RULES to compare
        variants.append({
            "rsid": rsid, "chrom": chrom, "pos": pos,
            "ref": None, "alt": None, "genotype_raw": gt_raw,
        })
    return variants


def _parse_csv(raw: str) -> list[dict]:
    """Parse CSV/TSV. Expected columns: rsid (required); genotype OR
    carrier_state; optional chrom, pos, ref, alt. Comma or tab delimited."""
    lines = [l for l in raw.splitlines() if l.strip() and not l.startswith("#")]
    if not lines:
        return []
    delim = "\t" if "\t" in lines[0] else ","
    reader = csv.DictReader(io.StringIO("\n".join(lines)), delimiter=delim)
    if not reader.fieldnames:
        return []

    # Normalize column names (case-insensitive lookup)
    field_map = {f.lower().strip(): f for f in reader.fieldnames}
    def col(*names):
        for n in names:
            if n in field_map: return field_map[n]
        return None

    rsid_col = col("rsid", "id", "variant", "rs_id")
    if not rsid_col:
        raise HTTPException(400, "CSV must have an rsID column (named 'rsid', 'id', or 'variant').")
    gt_col       = col("genotype", "gt")
    carrier_col  = col("carrier_state", "carrier", "state")
    chrom_col    = col("chrom", "chromosome", "chr")
    pos_col      = col("pos", "position")
    ref_col      = col("ref", "reference")
    alt_col      = col("alt", "alternate")

    variants = []
    for row in reader:
        rsid = (row.get(rsid_col) or "").strip()
        if not rsid: continue
        v = {"rsid": rsid, "chrom": None, "pos": None, "ref": None, "alt": None,
             "genotype": "unknown", "genotype_raw": None}
        if chrom_col: v["chrom"] = (row.get(chrom_col) or "").strip().lstrip("chr") or None
        if pos_col:
            try: v["pos"] = int((row.get(pos_col) or "0").strip())
            except ValueError: v["pos"] = None
        if ref_col: v["ref"] = (row.get(ref_col) or "").strip() or None
        if alt_col: v["alt"] = (row.get(alt_col) or "").strip() or None
        if carrier_col:
            v["genotype"] = (row.get(carrier_col) or "unknown").strip().lower()
        elif gt_col:
            v["genotype_raw"] = (row.get(gt_col) or "").strip().upper() or None
        variants.append(v)
    return variants


# ── Genotype inference for 23andMe / raw genotype strings ───────────────────


def _infer_carrier_state(rsid: str, genotype_raw: Optional[str]) -> str:
    """Given raw genotype ('AA', 'AG', 'GG') + rsID, look up ref/alt from
    PGX_RULES (where possible) to determine carrier state."""
    if not genotype_raw or genotype_raw in ("--", "??", ""):
        return "unknown"
    rule = RSID_INDEX.get(rsid)
    if not rule:
        return "unknown"

    # PGX_RULES doesn't currently store ref/alt directly per rsID, but the
    # star_allele + variant name typically implies the risk allele. This is
    # a best-effort inference — for known variants where we have ref/alt
    # metadata, use it. Otherwise mark as "unknown" (honest).
    #
    # For a subset of well-characterized rsIDs, we know ref → alt:
    known_ref_alt = {
        # CYP2C19
        "rs4244285":   ("G", "A"),  # *2
        "rs4986893":   ("G", "A"),  # *3
        "rs12248560":  ("C", "T"),  # *17
        # CYP2C9
        "rs1799853":   ("C", "T"),  # *2
        "rs1057910":   ("A", "C"),  # *3
        # NUDT15
        "rs116855232": ("C", "T"),
        # TPMT
        "rs1142345":   ("A", "G"),
        # G6PD
        "rs1050828":   ("G", "A"),
        # CYP2D6
        "rs1065852":   ("G", "A"),  # *10
        # VKORC1
        "rs9923231":   ("C", "T"),
        # HLA (tag SNP examples)
        "rs2395029":   ("T", "G"),  # HLA-B*57:01 tag
        # DPYD
        "rs67376798":  ("T", "A"),
        "rs3918290":   ("C", "T"),
        # SLCO1B1
        "rs4149056":   ("T", "C"),
        # MTHFR
        "rs1801133":   ("C", "T"),
        # ABCB1 (typo-corrected common variant)
        "rs1045642":   ("G", "A"),
    }
    ra = known_ref_alt.get(rsid)
    if not ra:
        return "unknown"
    ref, alt = ra

    gt = genotype_raw.upper().strip()
    if len(gt) == 2:
        alleles = list(gt)
    elif len(gt) == 1:
        alleles = [gt, gt]
    else:
        return "unknown"

    n_alt = sum(1 for a in alleles if a == alt)
    if n_alt == 0: return "homozygous_ref"
    if n_alt == 1: return "heterozygous"
    if n_alt == 2: return "homozygous_risk"
    return "unknown"


# ── Match parsed variants to actionable PGx rules ───────────────────────────


def _match_actionable(parsed_variants: list[dict]) -> list[dict]:
    """For each parsed variant, if it appears in PGX_RULES, produce an
    actionable finding with drug list + severity + India frequency."""
    findings = []
    for v in parsed_variants:
        rsid = v.get("rsid")
        if not rsid: continue
        rule = RSID_INDEX.get(rsid)
        if not rule: continue

        # Determine carrier state
        carrier = v.get("genotype")
        if not carrier or carrier == "unknown":
            if v.get("genotype_raw"):
                carrier = _infer_carrier_state(rsid, v["genotype_raw"])

        # Skip homozygous_ref carriers (no risk)
        if carrier == "homozygous_ref":
            continue

        # Build finding
        drugs = rule.get("drugs", [])
        primary_drug = drugs[0] if drugs else None
        finding = {
            "rsid": rsid,
            "gene": rule.get("gene"),
            "star_allele": rule.get("star"),
            "severity": rule.get("severity", "INFO"),
            "carrier_state": carrier,
            "genotype_raw": v.get("genotype_raw"),
            "chrom": v.get("chrom"),
            "pos": v.get("pos"),
            "af_india": rule.get("af_india"),
            "af_global": rule.get("af_global"),
            "affected_drugs": drugs,
            "action": rule.get("action"),
            "safer_alternatives": SAFER_ALTERNATIVES.get(primary_drug.lower(), []) if primary_drug else [],
        }
        findings.append(finding)

    # Sort by severity (HIGH > MODERATE > INFO)
    severity_rank = {"HIGH": 0, "MODERATE": 1, "INFO": 2, "LOW": 2}
    findings.sort(key=lambda f: (severity_rank.get(f["severity"], 3), -(f["af_india"] or 0)))
    return findings


# ── Endpoint ────────────────────────────────────────────────────────────────


class ReportReaderResponse(BaseModel):
    api_version: str = API_VERSION
    engine_version: str = ENGINE_VERSION
    request_id: str
    audit_log_id: str
    timestamp: str
    latency_ms: int
    filename: str
    detected_format: str
    total_variants_parsed: int
    actionable_findings_count: int
    high_severity_count: int
    moderate_severity_count: int
    genes_affected: list[str]
    drugs_affected: list[str]
    findings: list[dict]
    disclaimer: str
    guardrail: dict


@router.post("/upload", response_model=ReportReaderResponse)
async def upload_genomic_report(file: UploadFile = File(...)) -> ReportReaderResponse:
    """Upload a genomic report (VCF, CSV, TSV, or 23andMe raw export) and
    receive a per-gene PGx safety report.

    Format auto-detection:
    - .vcf / VCF header → VCF parser (handles standard NGS VCF with GT sample column)
    - '# rsid' header or '23andMe' in first 2KB → 23andMe raw parser
    - Otherwise → CSV/TSV parser (rsid + optional genotype/carrier_state columns)

    Actionable findings extracted by cross-referencing against 61 curated
    PGx variants (CYP2C19, NUDT15, TPMT, G6PD, CYP2D6, CYP2C9, VKORC1,
    HLA-B*57:01, DPYD, SLCO1B1, MTHFR, ABCB1).
    """
    t0 = time.perf_counter()
    rid = _request_id()
    aid = _audit_log_id()

    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename supplied.")

    raw_bytes = await file.read()
    if len(raw_bytes) > 25 * 1024 * 1024:  # 25 MB cap for Phase 1
        raise HTTPException(status_code=413, detail="File too large. Phase 1 cap: 25 MB. Contact us for larger cohort uploads.")

    try:
        raw = raw_bytes.decode("utf-8", errors="replace")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not decode file as UTF-8: {e}")

    fmt = _detect_format(file.filename, raw)

    try:
        if fmt == "vcf":
            parsed = _parse_vcf(raw)
        elif fmt == "23andme":
            parsed = _parse_23andme(raw)
        else:
            parsed = _parse_csv(raw)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse {fmt.upper()} file: {e}")

    if not parsed:
        raise HTTPException(status_code=400, detail="No variants parsed from file. Check format — VCF requires ##fileformat header; CSV requires rsID column.")

    findings = _match_actionable(parsed)

    genes_affected = sorted({f["gene"] for f in findings if f.get("gene")})
    drugs_affected: set[str] = set()
    for f in findings:
        for d in f.get("affected_drugs", []):
            drugs_affected.add(d)

    latency_ms = int((time.perf_counter() - t0) * 1000)

    return ReportReaderResponse(
        request_id=rid, audit_log_id=aid, timestamp=_now_iso(),
        latency_ms=latency_ms, filename=file.filename, detected_format=fmt,
        total_variants_parsed=len(parsed),
        actionable_findings_count=len(findings),
        high_severity_count=sum(1 for f in findings if f["severity"] == "HIGH"),
        moderate_severity_count=sum(1 for f in findings if f["severity"] == "MODERATE"),
        genes_affected=genes_affected,
        drugs_affected=sorted(drugs_affected),
        findings=findings,
        disclaimer=(
            "Decision support only. Not a diagnostic claim. Actionable findings are derived from "
            "the patient's parsed genotype cross-referenced against 61 curated CPIC-graded PGx "
            "variants with India-calibrated frequencies. Every prescribing decision remains the "
            "treating clinician's responsibility."
        ),
        guardrail={
            "status": "decision_support_cpic_framed",
            "framework": "CPIC-2024 + India-calibrated frequency overlay",
            "grounding_contract": "Findings emerge from PGX_RULES graph entries; no entity outside the rule set is named.",
            "phase_1_scope": "61 PGx variants across CYP2C19, NUDT15, TPMT, G6PD, CYP2D6, CYP2C9, VKORC1, HLA-B*57:01, DPYD, SLCO1B1, MTHFR, ABCB1.",
            "supported_formats": ["VCF (standard NGS output)", "23andMe raw export", "CSV/TSV with rsID + genotype"],
            "phase_1_size_cap": "25 MB per upload; larger cohort uploads via /pilot conversation.",
        },
    )


@router.get("/supported_formats")
async def supported_formats() -> dict:
    return {
        "formats": [
            {"name": "VCF", "extensions": [".vcf", ".vcf.gz"], "notes": "Standard NGS output. Genotype extracted from GT field."},
            {"name": "23andMe", "extensions": [".txt"], "notes": "Raw export. 4 tab-separated columns: rsid, chromosome, position, genotype."},
            {"name": "CSV/TSV", "extensions": [".csv", ".tsv"], "notes": "Required column: rsid. Optional: genotype, carrier_state, chrom, pos, ref, alt."},
        ],
        "actionable_variants_count": len(PGX_RULES),
        "size_cap_mb": 25,
    }


@router.get("/version")
async def version() -> dict:
    return {
        "api_version": API_VERSION,
        "engine_version": ENGINE_VERSION,
        "actionable_variants_indexed": len(RSID_INDEX),
        "supported_ingestion_formats": ["VCF", "23andMe", "CSV", "TSV"],
        "target_workflow": "Upload → variant extraction → PGx safety findings → PDF export in <60 seconds",
    }
