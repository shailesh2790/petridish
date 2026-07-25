"""
IndoVarClassifier · core/synthesiser.py

Synthesises ESM score + population frequency + GNN link score
into a final InterpretationReport with confidence tier.

Decision logic is DETERMINISTIC — no LLM in the clinical path.
The LLM (if used) only narrates; the tier is rule-determined.
This mirrors PetriDish's deterministic orchestration router.
"""
from __future__ import annotations
import uuid
from typing import Optional
from api.ivc.core.models import (
    GeneticVariant, ESMScore, PopulationFrequency, GNNLinkScore,
    HerbDrugFlag, InterpretationReport,
    ConfidenceTier, CPICLevel, ClinicalSignificance,
)

# CPIC-level lookup (gene → drug → level) — subset
_CPIC_LEVELS: dict[tuple, CPICLevel] = {
    ("CYP2C19","clopidogrel"):        CPICLevel.A,
    ("CYP2C19","omeprazole"):         CPICLevel.B,
    ("CYP2D6", "codeine"):            CPICLevel.A,
    ("CYP2D6", "tamoxifen"):          CPICLevel.A,
    ("NUDT15", "azathioprine"):       CPICLevel.A,
    ("NUDT15", "mercaptopurine"):     CPICLevel.A,
    ("TPMT",   "azathioprine"):       CPICLevel.A,
    ("MTHFR",  "methotrexate"):       CPICLevel.B,
    ("G6PD",   "primaquine"):         CPICLevel.A,
    ("G6PD",   "dapsone"):            CPICLevel.A,
    ("G6PD",   "hydroxychloroquine"): CPICLevel.C,
    ("HLA-B",  "abacavir"):           CPICLevel.A,
    ("HLA-B",  "carbamazepine"):      CPICLevel.A,
    ("NAT2",   "hydralazine"):        CPICLevel.B,
    ("NAT2",   "isoniazid"):          CPICLevel.B,
}

def _determine_confidence_tier(
    population: Optional[PopulationFrequency],
    esm: Optional[ESMScore],
    gnn: Optional[GNNLinkScore],
) -> ConfidenceTier:
    """
    Deterministic rule-based tier assignment.
    Priority: validated evidence > predicted > speculative > unknown.
    """
    # VALIDATED: clinically confirmed by ClinVar + CPIC + population data
    if population:
        if (population.clinvar_significance in (
                ClinicalSignificance.PATHOGENIC,
                ClinicalSignificance.LIKELY_PATHOGENIC)
            and population.best_indian_af is not None
            and gnn and gnn.predicted_edges
        ):
            return ConfidenceTier.VALIDATED

        if population.clinvar_significance in (
                ClinicalSignificance.BENIGN,
                ClinicalSignificance.LIKELY_BENIGN):
            return ConfidenceTier.VALIDATED  # benign is also validated

    # PREDICTED: GNN has strong edges + ESM signal, but no ClinVar confirmation
    gnn_strong = gnn and any(e["score"] > 0.7 for e in gnn.predicted_edges)
    esm_signal = esm and abs(esm.delta_log_likelihood) > 1.5
    population_found = population and (
        population.global_af is not None or
        population.indigen_af is not None
    )

    if gnn_strong and (esm_signal or population_found):
        return ConfidenceTier.PREDICTED

    if gnn_strong or population_found:
        return ConfidenceTier.PREDICTED

    # SPECULATIVE: ESM signal but no graph support or population data
    if esm_signal:
        return ConfidenceTier.SPECULATIVE

    return ConfidenceTier.UNKNOWN


def _determine_cpic_level(
    gene: Optional[str],
    reported_drugs: list[str],
    gnn: Optional[GNNLinkScore],
) -> CPICLevel:
    """Return highest CPIC level across reported drugs + predicted drug paths."""
    all_drugs = set(reported_drugs)
    if gnn:
        all_drugs.update(p["drug"] for p in gnn.top_drug_paths)

    best = CPICLevel.NA
    order = {CPICLevel.A:4, CPICLevel.B:3, CPICLevel.C:2, CPICLevel.D:1, CPICLevel.NA:0}
    for drug in all_drugs:
        level = _CPIC_LEVELS.get((gene, drug), CPICLevel.NA)
        if order[level] > order[best]:
            best = level
    return best


def _build_dosing_flags(
    variant: GeneticVariant,
    population: Optional[PopulationFrequency],
    esm: Optional[ESMScore],
    gnn: Optional[GNNLinkScore],
) -> list[str]:
    flags = []
    gene = variant.gene or ""

    if gnn:
        for edge in gnn.predicted_edges:
            if edge.get("relation") in ("LOF_allele","deficiency_allele","risk_allele"):
                flags.append(
                    f"⚠ {gene} {edge['relation'].replace('_',' ')} detected "
                    f"(score {edge['score']:.2f}, evidence: {edge['evidence']})"
                )
        for path in gnn.top_drug_paths[:3]:
            flags.append(
                f"💊 Drug affected: {path['drug']} via {path['path']} "
                f"(link score {path['combined_score']:.2f})"
            )

    if population:
        if population.is_india_enriched:
            flags.append(
                f"🇮🇳 Indian AF ({population.best_indian_af:.3f}) is "
                f"{population.best_indian_af/population.global_af:.1f}× global AF — "
                f"India-enriched variant; global dosing tables underrepresent this."
            )
        if population.indigen_af and population.indigen_af > 0.1:
            flags.append(
                f"📊 High IndiGen frequency: {population.indigen_af:.1%} — "
                f"affects approximately 1 in {int(1/population.indigen_af)} Indian patients."
            )
        if population.global_af is None and population.indigen_af is None:
            flags.append(
                "⚠ Variant absent from gnomAD global database — novel signal "
                "or severely under-represented in reference panels."
            )

    if esm:
        if esm.is_loss_of_function:
            flags.append(
                f"🔬 ESM-2 zero-shot: {esm.functional_impact} "
                f"(ΔLL = {esm.delta_log_likelihood:.2f}) — "
                f"predicted protein destabilisation consistent with LOF phenotype."
            )
        elif esm.is_neutral:
            flags.append(
                f"🔬 ESM-2 zero-shot: {esm.functional_impact} "
                f"(ΔLL = {esm.delta_log_likelihood:.2f}) — "
                f"predicted neutral; does not suggest functional disruption."
            )

    return flags


def _build_clinical_summary(
    variant: GeneticVariant,
    population: Optional[PopulationFrequency],
    esm: Optional[ESMScore],
    gnn: Optional[GNNLinkScore],
    tier: ConfidenceTier,
    cpic: CPICLevel,
) -> str:
    gene = variant.gene or "unknown gene"
    vid  = variant.display_id()

    summary_parts = [
        f"Variant {vid} in {gene}.",
    ]

    if population:
        if population.indigen_af:
            summary_parts.append(
                f"Observed at {population.indigen_af:.1%} frequency in the IndiGen Indian population cohort"
                + (f" vs {population.global_af:.1%} globally" if population.global_af else "")
                + "."
            )
        elif population.south_asian_af:
            summary_parts.append(
                f"South Asian allele frequency: {population.south_asian_af:.1%} (gnomAD)."
            )
        if population.clinvar_significance:
            summary_parts.append(
                f"ClinVar classification: {population.clinvar_significance.value}."
            )

    if gnn and gnn.top_drug_paths:
        drugs = ", ".join(p["drug"] for p in gnn.top_drug_paths[:3])
        summary_parts.append(
            f"Knowledge graph link prediction identifies {drugs} as clinically relevant "
            f"via {gene}-mediated pathways (CPIC Level {cpic.value})."
        )

    if esm:
        summary_parts.append(
            f"ESM-2 protein language model scores this substitution at "
            f"ΔLL = {esm.delta_log_likelihood:.2f}: {esm.functional_impact}."
        )

    summary_parts.append(
        f"Overall confidence tier: {tier.value}. "
        + ("Clinical action recommended — consult CPIC guidelines." if cpic in (CPICLevel.A, CPICLevel.B)
           else "Monitor; limited evidence for specific dose adjustment.")
    )

    return " ".join(summary_parts)


def _build_evidence_chain(
    population: Optional[PopulationFrequency],
    esm: Optional[ESMScore],
    gnn: Optional[GNNLinkScore],
    herb_flags: list,
) -> list[str]:
    chain = []
    if population:
        chain.append(f"[1] Population: {population.source or 'gnomAD/IndiGen'} — "
                     f"IndianAF={population.best_indian_af}, GlobalAF={population.global_af}, "
                     f"ClinVar={population.clinvar_significance.value if population.clinvar_significance else 'N/A'}")
    if gnn:
        chain.append(f"[2] Graph (PGx NetworkX): {len(gnn.predicted_edges)} direct edges, "
                     f"{len(gnn.top_drug_paths)} drug paths identified")
        for edge in gnn.predicted_edges[:3]:
            chain.append(f"    Edge: {edge['source']} → {edge['target']} "
                        f"({edge['relation']}, score={edge['score']:.2f}, {edge['evidence']})")
    if esm:
        chain.append(f"[3] ESM-2 ({esm.model_version}): ΔLL={esm.delta_log_likelihood:.4f} → {esm.functional_impact}")
    if herb_flags:
        chain.append(f"[4] AyurBridge: {len(herb_flags)} herb-drug conflict(s) detected")
    return chain


def synthesise(
    variant: GeneticVariant,
    esm: Optional[ESMScore],
    population: Optional[PopulationFrequency],
    gnn: Optional[GNNLinkScore],
    herb_flags: Optional[list] = None,
) -> InterpretationReport:
    """
    Main synthesis function — deterministic, auditable.
    Combines all evidence tiers into a final report.
    """
    herb_flags = herb_flags or []

    tier = _determine_confidence_tier(population, esm, gnn)
    cpic = _determine_cpic_level(variant.gene, variant.reported_drugs, gnn)

    dosing_flags  = _build_dosing_flags(variant, population, esm, gnn)
    clinical_sum  = _build_clinical_summary(variant, population, esm, gnn, tier, cpic)
    evidence_chain = _build_evidence_chain(population, esm, gnn, herb_flags)

    # Novel India signal: in IndiGen but absent from gnomAD global
    novel_india = (
        population is not None
        and population.indigen_af is not None
        and population.indigen_af > 0.01
        and (population.global_af is None or population.global_af < 0.001)
    )

    research_flags = []
    if novel_india:
        research_flags.append(
            "Novel India signal: variant present in IndiGen but absent or ultra-rare in gnomAD global. "
            "Candidate for DNABERT-2 novel allele classification and ESM structural scoring."
        )
    if population and population.is_india_enriched:
        research_flags.append(
            f"Population divergence detected ({variant.gene}): Indian AF is "
            f"{population.best_indian_af/population.global_af:.1f}× global. "
            "Supports India-specific dosing guideline update."
        )
    if esm and esm.is_loss_of_function and tier == ConfidenceTier.SPECULATIVE:
        research_flags.append(
            "ESM predicts LOF but population and graph evidence is thin — "
            "priority candidate for wet-lab validation via Boltz-2 co-folding."
        )

    return InterpretationReport(
        variant=variant,
        esm_score=esm,
        population=population,
        gnn_score=gnn,
        herb_flags=herb_flags,
        confidence_tier=tier,
        cpic_level=cpic,
        clinical_summary=clinical_sum,
        dosing_flags=dosing_flags,
        research_flags=research_flags,
        evidence_chain=evidence_chain,
        novel_india_signal=novel_india,
        trace_id=str(uuid.uuid4())[:8],
    )
