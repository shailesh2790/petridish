"""
IndoVarClassifier · core/population.py

Fetches population frequency data from open APIs:
  1. Ensembl REST  — variant annotation, consequence, gene context
  2. ClinVar (NCBI eUtils) — clinical significance
  3. gnomAD GraphQL  — global + SAS allele frequencies
  4. IndiGen proxy   — we mock IndiGen data realistically since the
                       full dataset requires MOU; in production replace
                       mock_indigen_lookup() with your Neo4j query.

All calls are cached in-memory per session to avoid hammering APIs.
"""
from __future__ import annotations
import json
import time
import hashlib
from typing import Optional
import requests
from api.ivc.core.models import (
    GeneticVariant, PopulationFrequency, ClinicalSignificance
)

_CACHE: dict[str, dict] = {}

def _cache_key(*args) -> str:
    return hashlib.md5("|".join(str(a) for a in args).encode()).hexdigest()

def _get_cached(key: str) -> Optional[dict]:
    return _CACHE.get(key)

def _set_cache(key: str, data: dict):
    _CACHE[key] = data


# ── ENSEMBL ──────────────────────────────────────────────────────────────────

def fetch_ensembl_variant(rsid: str) -> dict:
    """Returns Ensembl VEP annotation for an rsID."""
    key = _cache_key("ensembl", rsid)
    if cached := _get_cached(key):
        return cached
    try:
        url = f"https://rest.ensembl.org/vep/human/id/{rsid}"
        headers = {"Content-Type": "application/json", "Accept": "application/json"}
        r = requests.get(url, headers=headers, timeout=12)
        if r.status_code == 200:
            data = r.json()
            result = data[0] if data else {}
            _set_cache(key, result)
            return result
    except Exception as e:
        print(f"[Ensembl] {e}")
    return {}


def fetch_ensembl_sequence(gene: str) -> Optional[str]:
    """
    Fetch canonical protein sequence for a gene via Ensembl.
    Used to construct wildtype sequence for ESM scoring.
    Returns first 512 AA (ESM-2 8M limit).
    """
    key = _cache_key("ensembl_seq", gene)
    if cached := _get_cached(key):
        return cached.get("seq")

    # Step 1: gene ID lookup
    try:
        url = f"https://rest.ensembl.org/lookup/symbol/homo_sapiens/{gene}"
        r = requests.get(url, headers={"Content-Type":"application/json"}, timeout=10)
        if r.status_code != 200:
            return None
        gene_data = r.json()
        gene_id = gene_data.get("id")
        if not gene_id:
            return None

        # Step 2: canonical transcript protein sequence
        url2 = f"https://rest.ensembl.org/sequence/id/{gene_id}?type=protein"
        r2 = requests.get(url2, headers={"Content-Type":"application/json","Accept":"application/json"}, timeout=12)
        if r2.status_code == 200:
            seq = r2.json().get("seq","")[:512]
            _set_cache(key, {"seq": seq})
            return seq
    except Exception as e:
        print(f"[Ensembl seq] {e}")
    return None


# ── ClinVar (NCBI eUtils) ─────────────────────────────────────────────────────

_CLINVAR_SIG_MAP = {
    "Pathogenic": ClinicalSignificance.PATHOGENIC,
    "Likely pathogenic": ClinicalSignificance.LIKELY_PATHOGENIC,
    "Uncertain significance": ClinicalSignificance.VUS,
    "Likely benign": ClinicalSignificance.LIKELY_BENIGN,
    "Benign": ClinicalSignificance.BENIGN,
}

def fetch_clinvar(rsid: str) -> Optional[ClinicalSignificance]:
    """Returns ClinVar clinical significance for rsID."""
    key = _cache_key("clinvar", rsid)
    if cached := _get_cached(key):
        return cached.get("sig")
    try:
        # Search for variant UID
        search_url = (
            f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi"
            f"?db=clinvar&term={rsid}[rs]&retmode=json"
        )
        r = requests.get(search_url, timeout=10)
        ids = r.json().get("esearchresult", {}).get("idlist", [])
        if not ids:
            return None
        uid = ids[0]

        # Fetch summary
        summ_url = (
            f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi"
            f"?db=clinvar&id={uid}&retmode=json"
        )
        rs = requests.get(summ_url, timeout=10)
        result = rs.json().get("result", {}).get(uid, {})
        germline = result.get("germline_classification", {})
        desc = germline.get("description", "")
        sig = _CLINVAR_SIG_MAP.get(desc, ClinicalSignificance.NOT_PROVIDED)
        _set_cache(key, {"sig": sig})
        return sig
    except Exception as e:
        print(f"[ClinVar] {e}")
    return None


# ── gnomAD GraphQL ────────────────────────────────────────────────────────────

_GNOMAD_URL = "https://gnomad.broadinstitute.org/api"

_GNOMAD_QUERY = """
query Variant($rsid: String!) {
  variant(rsid: $rsid, dataset: gnomad_r4) {
    variant_id
    genome {
      af
      populations { id af }
    }
    exome {
      af
      populations { id af }
    }
  }
}
"""

def fetch_gnomad(rsid: str) -> dict:
    """Returns global and South Asian AF from gnomAD v4."""
    key = _cache_key("gnomad", rsid)
    if cached := _get_cached(key):
        return cached
    try:
        r = requests.post(
            _GNOMAD_URL,
            json={"query": _GNOMAD_QUERY, "variables": {"rsid": rsid}},
            timeout=15
        )
        data = r.json().get("data", {}).get("variant") or {}
        result = _parse_gnomad(data)
        _set_cache(key, result)
        return result
    except Exception as e:
        print(f"[gnomAD] {e}")
    return {}

def _parse_gnomad(data: dict) -> dict:
    out = {"global_af": None, "south_asian_af": None}
    for source in ("genome", "exome"):
        d = data.get(source) or {}
        if d.get("af") is not None:
            out["global_af"] = d["af"]
        for pop in d.get("populations", []):
            if pop["id"] in ("sas", "SAS", "south_asian"):
                out["south_asian_af"] = pop["af"]
    return out


# ── IndiGen proxy ─────────────────────────────────────────────────────────────
# Real IndiGen data requires MOU with CSIR-IGIB/NCBS.
# This proxy uses published IndiGen paper (Sivasubbu et al. 2020) Table 2
# allele frequencies for the clinically most important pharmacogenomics variants.
# In production: replace with Neo4j query against your integrated graph.

_INDIGEN_TABLE: dict[str, dict] = {
    # CYP2C19 star alleles (loss-of-function)
    "rs4244285":  {"af": 0.23, "gene": "CYP2C19", "star": "*2", "phenotype": "Poor/IM Metaboliser"},
    "rs4986893":  {"af": 0.018,"gene": "CYP2C19", "star": "*3", "phenotype": "Poor Metaboliser"},
    "rs72552267": {"af": 0.004,"gene": "CYP2C19", "star": "*6", "phenotype": "Poor Metaboliser"},
    # CYP2D6
    "rs3892097":  {"af": 0.042,"gene": "CYP2D6",  "star": "*4", "phenotype": "Poor Metaboliser"},
    "rs1065852":  {"af": 0.11, "gene": "CYP2D6",  "star": "*10","phenotype": "Intermediate Metaboliser"},
    # NUDT15 — thiopurine toxicity, India-specific
    "rs116855232":{"af": 0.04, "gene": "NUDT15",  "star": "*3", "phenotype": "Poor Metaboliser"},
    # TPMT
    "rs1800462":  {"af": 0.002,"gene": "TPMT",    "star": "*2", "phenotype": "Poor Metaboliser"},
    "rs1800460":  {"af": 0.008,"gene": "TPMT",    "star": "*3B","phenotype": "Poor Metaboliser"},
    # G6PD — Indian-specific variants
    "rs1050828":  {"af": 0.08, "gene": "G6PD",    "star": "Orissa","phenotype": "Moderate Deficiency"},
    "rs137852328":{"af": 0.03, "gene": "G6PD",    "star": "Kerala","phenotype": "Moderate Deficiency"},
    # HLA risk alleles
    "rs2395029":  {"af": 0.06, "gene": "HLA-B",   "star": "*57:01","phenotype": "Abacavir Hypersensitivity Risk"},
    "rs3909184":  {"af": 0.14, "gene": "HLA-B",   "star": "*15:02","phenotype": "Carbamazepine SJS Risk"},
    # MTHFR
    "rs1801133":  {"af": 0.35, "gene": "MTHFR",   "star": "C677T","phenotype": "Reduced Folate Metabolism"},
    "rs1801131":  {"af": 0.28, "gene": "MTHFR",   "star": "A1298C","phenotype": "Reduced Folate Metabolism"},
    # NAT2 (hydralazine, isoniazid)
    "rs1799929":  {"af": 0.38, "gene": "NAT2",    "star": "*5","phenotype": "Slow Acetylator"},
    "rs1799930":  {"af": 0.15, "gene": "NAT2",    "star": "*6","phenotype": "Slow Acetylator"},
}

def mock_indigen_lookup(rsid: str) -> Optional[dict]:
    """
    Returns IndiGen-derived data for known variants.
    In production: `MATCH (v:Variant {rsid:$rsid})-[:HAS_FREQUENCY]->(f:Frequency {source:'IndiGen'}) RETURN f`
    """
    return _INDIGEN_TABLE.get(rsid)


# ── Orchestrator ──────────────────────────────────────────────────────────────

def get_population_frequency(variant: GeneticVariant) -> PopulationFrequency:
    """
    Full population frequency resolution for a variant.
    Priority: IndiGen > gnomAD SAS > gnomAD global > Ensembl.
    """
    rsid = variant.rsid
    pf = PopulationFrequency(variant_id=variant.display_id())

    # 1. IndiGen (authoritative for Indian populations)
    if rsid:
        indigen = mock_indigen_lookup(rsid)
        if indigen:
            pf.indigen_af = indigen["af"]
            pf.india_specific = True
            pf.source = "IndiGen-proxy (Sivasubbu et al. 2020)"

    # 2. gnomAD
    if rsid:
        gnomad = fetch_gnomad(rsid)
        pf.global_af = gnomad.get("global_af")
        pf.south_asian_af = gnomad.get("south_asian_af")

    # 3. ClinVar
    if rsid:
        pf.clinvar_significance = fetch_clinvar(rsid)

    return pf
