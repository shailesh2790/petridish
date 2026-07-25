"""
IndoVarClassifier · core/models.py
Data models for variants, scores, and confidence-tiered outputs.
Mirrors PetriDish confidence_tier enum — same schema, portable.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional
import json


class ConfidenceTier(str, Enum):
    """
    Mirrors PetriDish graph schema confidence_tier enum.
    VALIDATED  — CPIC Level A/B evidence or experimentally confirmed.
    PREDICTED  — GNN or ESM prediction, not wet-lab confirmed.
    SPECULATIVE — Computational hypothesis, population data thin.
    UNKNOWN    — Variant absent from all reference sources.
    """
    VALIDATED   = "VALIDATED"
    PREDICTED   = "PREDICTED"
    SPECULATIVE = "SPECULATIVE"
    UNKNOWN     = "UNKNOWN"


class ClinicalSignificance(str, Enum):
    PATHOGENIC             = "Pathogenic"
    LIKELY_PATHOGENIC      = "Likely Pathogenic"
    VUS                    = "Variant of Uncertain Significance"
    LIKELY_BENIGN          = "Likely Benign"
    BENIGN                 = "Benign"
    NOT_PROVIDED           = "Not Provided"


class CPICLevel(str, Enum):
    A  = "A"   # Strong evidence — implement
    B  = "B"   # Moderate evidence — consider
    C  = "C"   # Limited evidence — optional
    D  = "D"   # Evidence conflicts
    NA = "N/A" # No CPIC guideline


@dataclass
class GeneticVariant:
    """Input unit — one variant, one patient context."""
    rsid:            Optional[str]  = None   # e.g. rs4244285
    gene:            Optional[str]  = None   # e.g. CYP2C19
    chromosome:      Optional[str]  = None   # e.g. 10
    position:        Optional[int]  = None
    ref_allele:      Optional[str]  = None
    alt_allele:      Optional[str]  = None
    hgvs_c:         Optional[str]  = None   # e.g. c.681G>A
    hgvs_p:         Optional[str]  = None   # e.g. p.Pro227Pro
    patient_state:   Optional[str]  = None   # South_Asian / Indian / unknown
    reported_drugs:  list[str]      = field(default_factory=list)

    def display_id(self) -> str:
        if self.rsid:
            return self.rsid
        if self.hgvs_c and self.gene:
            return f"{self.gene}:{self.hgvs_c}"
        return f"chr{self.chromosome}:{self.position}"


@dataclass
class ESMScore:
    """Zero-shot protein language model scoring via ESM-2."""
    variant_id:          str
    wildtype_sequence:   str
    mutant_sequence:     str
    wt_log_likelihood:   float
    mut_log_likelihood:  float
    delta_log_likelihood: float   # mut - wt; negative = destabilising
    functional_impact:   str      # "Destabilising" / "Neutral" / "Stabilising"
    model_version:       str = "esm2_t6_8M_UR50D"   # smallest; upgrade to t33_650M for prod

    @property
    def is_loss_of_function(self) -> bool:
        return self.delta_log_likelihood < -2.0

    @property
    def is_neutral(self) -> bool:
        return -2.0 <= self.delta_log_likelihood <= 1.0


@dataclass
class PopulationFrequency:
    """Allele frequency data, with Indian-specific fields."""
    variant_id:          str
    global_af:           Optional[float] = None   # gnomAD global
    south_asian_af:      Optional[float] = None   # gnomAD SAS
    indigen_af:          Optional[float] = None   # IndiGen — gold source for Indian
    genome_india_af:     Optional[float] = None   # GenomeIndia
    clinvar_significance: Optional[ClinicalSignificance] = None
    source:              str = "unknown"
    india_specific:      bool = False              # True if IndiGen/GenomeIndia data present

    @property
    def best_indian_af(self) -> Optional[float]:
        """Prefer IndiGen > GenomeIndia > SAS as proxy."""
        return self.indigen_af or self.genome_india_af or self.south_asian_af

    @property
    def is_india_enriched(self) -> bool:
        """True if Indian AF > 2× global AF — meaningful population divergence."""
        if self.best_indian_af and self.global_af and self.global_af > 0:
            return (self.best_indian_af / self.global_af) > 2.0
        return False


@dataclass
class GNNLinkScore:
    """Graph Neural Network link prediction output from PetriDish-compatible graph."""
    variant_id:      str
    target_gene:     str
    predicted_edges: list[dict]    # [{source, target, relation, score}, ...]
    top_drug_paths:  list[dict]    # [{drug, path_length, combined_score}, ...]
    model:           str = "GraphSAGE"
    graph_source:    str = "PetriDish-v2"


@dataclass
class HerbDrugFlag:
    """AyurBridge-style herb-drug interaction signal."""
    herb_name:       str
    compound_class:  str           # e.g. curcuminoids
    cyp_affected:    list[str]     # e.g. [CYP3A4, CYP1A2]
    affected_drugs:  list[str]
    severity:        str           # mild / moderate / major
    mechanism:       str
    evidence_level:  str           # established / predicted / hypothetical


@dataclass
class InterpretationReport:
    """
    Final output — confidence-tiered, audit-traceable.
    Every field is sourced; nothing generated from parametric memory alone.
    """
    variant:           GeneticVariant
    esm_score:         Optional[ESMScore]
    population:        Optional[PopulationFrequency]
    gnn_score:         Optional[GNNLinkScore]
    herb_flags:        list[HerbDrugFlag]

    # Synthesised outputs
    confidence_tier:   ConfidenceTier
    cpic_level:        CPICLevel
    clinical_summary:  str          # one-paragraph, sourced
    dosing_flags:      list[str]    # actionable flags for clinician
    research_flags:    list[str]    # what this means for the research hypothesis
    evidence_chain:    list[str]    # ordered evidence used — audit trail
    novel_india_signal: bool        # True if variant absent from gnomAD but present in IndiGen

    # Metadata
    pipeline_version:  str = "IndoVarClassifier-v1.0"
    trace_id:          str = ""

    def to_json(self) -> str:
        def _serialise(obj):
            if obj is None: return None
            if isinstance(obj, Enum): return obj.value
            if isinstance(obj, (str, int, float, bool)): return obj
            if isinstance(obj, list): return [_serialise(i) for i in obj]
            if isinstance(obj, dict): return {k: _serialise(v) for k, v in obj.items()}
            if hasattr(obj, '__dict__'): return {k: _serialise(v) for k, v in obj.__dict__.items()}
            return str(obj)
        return json.dumps(_serialise(self.__dict__), indent=2)
