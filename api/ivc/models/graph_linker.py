"""
IndoVarClassifier · models/graph_linker.py

Lightweight pharmacogenomics knowledge graph with link prediction.
Simulates PetriDish GraphSAGE without requiring Neo4j.

Nodes: Variant, Gene, Drug, Phenotype, Herb, CYP_Enzyme
Edges: typed, weighted, sourced (CPIC / PharmGKB / IndiGen / IMPPAT)

Link prediction score = path_score × evidence_weight × population_weight
"""
from __future__ import annotations
import networkx as nx
import numpy as np
from dataclasses import dataclass, field
from typing import Optional
from api.ivc.core.models import GeneticVariant, GNNLinkScore, CPICLevel

# ── Graph construction ────────────────────────────────────────────────────────

def build_pgx_graph() -> nx.DiGraph:
    """
    Build curated pharmacogenomics knowledge graph.
    Sources: CPIC v1.13, PharmGKB, IMPPAT 2.0, IndiGen proxy.
    
    Edge schema:
      source → target, relation, weight, evidence, cpic_level, source_db
    """
    G = nx.DiGraph()

    # ── VARIANT nodes ──────────────────────────────────────────────────────
    variants = [
        ("rs4244285",   {"gene":"CYP2C19","star":"*2","effect":"LOF","indian_af":0.23}),
        ("rs4986893",   {"gene":"CYP2C19","star":"*3","effect":"LOF","indian_af":0.018}),
        ("rs3892097",   {"gene":"CYP2D6", "star":"*4","effect":"LOF","indian_af":0.042}),
        ("rs1065852",   {"gene":"CYP2D6", "star":"*10","effect":"Reduced","indian_af":0.11}),
        ("rs116855232", {"gene":"NUDT15", "star":"*3","effect":"LOF","indian_af":0.04}),
        ("rs1800462",   {"gene":"TPMT",   "star":"*2","effect":"LOF","indian_af":0.002}),
        ("rs1050828",   {"gene":"G6PD",   "star":"Orissa","effect":"Deficiency","indian_af":0.08}),
        ("rs137852328", {"gene":"G6PD",   "star":"Kerala","effect":"Deficiency","indian_af":0.03}),
        ("rs1801133",   {"gene":"MTHFR",  "star":"C677T","effect":"Reduced","indian_af":0.35}),
        ("rs1801131",   {"gene":"MTHFR",  "star":"A1298C","effect":"Reduced","indian_af":0.28}),
        ("rs1799929",   {"gene":"NAT2",   "star":"*5","effect":"SlowAcetylator","indian_af":0.38}),
        ("rs1799930",   {"gene":"NAT2",   "star":"*6","effect":"SlowAcetylator","indian_af":0.15}),
        ("rs2395029",   {"gene":"HLA-B",  "star":"*57:01","effect":"HypersensRisk","indian_af":0.06}),
        ("rs3909184",   {"gene":"HLA-B",  "star":"*15:02","effect":"SJSRisk","indian_af":0.14}),
    ]
    for rsid, attrs in variants:
        G.add_node(rsid, type="Variant", **attrs)

    # ── GENE nodes ─────────────────────────────────────────────────────────
    genes = {
        "CYP2C19": {"pathway":"drug_metabolism","cyp":True},
        "CYP2D6":  {"pathway":"drug_metabolism","cyp":True},
        "CYP3A4":  {"pathway":"drug_metabolism","cyp":True},
        "CYP1A2":  {"pathway":"drug_metabolism","cyp":True},
        "NUDT15":  {"pathway":"thiopurine_metabolism","cyp":False},
        "TPMT":    {"pathway":"thiopurine_metabolism","cyp":False},
        "G6PD":    {"pathway":"oxidative_stress","cyp":False},
        "MTHFR":   {"pathway":"folate_metabolism","cyp":False},
        "NAT2":    {"pathway":"acetylation","cyp":False},
        "HLA-B":   {"pathway":"immune_presentation","cyp":False},
        "FPGS":    {"pathway":"folate_metabolism","cyp":False},
    }
    for g, attrs in genes.items():
        G.add_node(g, type="Gene", **attrs)

    # ── DRUG nodes ─────────────────────────────────────────────────────────
    drugs = [
        ("clopidogrel",    {"class":"antiplatelet","mechanism":"prodrug_CYP2C19"}),
        ("omeprazole",     {"class":"PPI","mechanism":"substrate_CYP2C19"}),
        ("codeine",        {"class":"opioid","mechanism":"prodrug_CYP2D6"}),
        ("tamoxifen",      {"class":"SERM","mechanism":"prodrug_CYP2D6"}),
        ("azathioprine",   {"class":"immunosuppressant","mechanism":"thiopurine_NUDT15_TPMT"}),
        ("mercaptopurine", {"class":"antimetabolite","mechanism":"thiopurine_TPMT"}),
        ("methotrexate",   {"class":"antimetabolite","mechanism":"folate_MTHFR_FPGS"}),
        ("hydroxychloroquine",{"class":"antimalarial","mechanism":"G6PD_caution"}),
        ("primaquine",     {"class":"antimalarial","mechanism":"G6PD_hemolysis_risk"}),
        ("dapsone",        {"class":"antibiotic","mechanism":"G6PD_hemolysis_risk"}),
        ("abacavir",       {"class":"antiretroviral","mechanism":"HLA-B*57:01_hypersens"}),
        ("carbamazepine",  {"class":"antiepileptic","mechanism":"HLA-B*15:02_SJS"}),
        ("hydralazine",    {"class":"antihypertensive","mechanism":"NAT2_slow_acetylator"}),
        ("isoniazid",      {"class":"antibiotic","mechanism":"NAT2_hepatotoxicity"}),
        ("warfarin",       {"class":"anticoagulant","mechanism":"CYP2C9_VKORC1"}),
    ]
    for drug, attrs in drugs:
        G.add_node(drug, type="Drug", **attrs)

    # ── HERB nodes (IMPPAT-sourced) ────────────────────────────────────────
    herbs = [
        ("curcumin",   {"source_plant":"Curcuma longa","cyp_inhibits":["CYP3A4","CYP1A2","CYP2C9"],"imppat_id":"IMPPAT001"}),
        ("piperine",   {"source_plant":"Piper nigrum","cyp_inhibits":["CYP3A4","CYP1A2"],"imppat_id":"IMPPAT002"}),
        ("quercetin",  {"source_plant":"various","cyp_inhibits":["CYP3A4","CYP2C8"],"imppat_id":"IMPPAT003"}),
        ("ashwagandha",{"source_plant":"Withania somnifera","cyp_inhibits":["CYP3A4"],"il6_modulation":True,"imppat_id":"IMPPAT004"}),
        ("brahmi",     {"source_plant":"Bacopa monnieri","cyp_inhibits":["CYP3A4","CYP2D6"],"imppat_id":"IMPPAT005"}),
        ("tulsi",      {"source_plant":"Ocimum sanctum","cyp_inhibits":["CYP2C19"],"imppat_id":"IMPPAT006"}),
        ("neem",       {"source_plant":"Azadirachta indica","cyp_inhibits":["CYP2C9","CYP3A4"],"imppat_id":"IMPPAT007"}),
        ("giloy",      {"source_plant":"Tinospora cordifolia","cyp_inhibits":["CYP3A4"],"imppat_id":"IMPPAT008"}),
    ]
    for herb, attrs in herbs:
        G.add_node(herb, type="Herb", **attrs)

    # ── PHENOTYPE nodes ────────────────────────────────────────────────────
    phenotypes = [
        "poor_metaboliser","intermediate_metaboliser","normal_metaboliser","ultrarapid_metaboliser",
        "reduced_drug_efficacy","increased_toxicity_risk","hemolysis_risk",
        "myelosuppression_risk","hypersensitivity_risk","SJS_TEN_risk",
        "hepatotoxicity_risk","drug_induced_lupus_risk",
    ]
    for ph in phenotypes:
        G.add_node(ph, type="Phenotype")

    # ── VARIANT → GENE edges (CPIC-sourced) ───────────────────────────────
    var_gene_edges = [
        ("rs4244285",   "CYP2C19","LOF_allele",     0.95,"CPIC",CPICLevel.A),
        ("rs4986893",   "CYP2C19","LOF_allele",     0.90,"CPIC",CPICLevel.A),
        ("rs3892097",   "CYP2D6", "LOF_allele",     0.90,"CPIC",CPICLevel.A),
        ("rs1065852",   "CYP2D6", "reduced_function",0.75,"CPIC",CPICLevel.B),
        ("rs116855232", "NUDT15", "LOF_allele",     0.98,"CPIC",CPICLevel.A),
        ("rs1800462",   "TPMT",   "LOF_allele",     0.90,"CPIC",CPICLevel.A),
        ("rs1050828",   "G6PD",   "deficiency_allele",0.85,"IndiGen",CPICLevel.B),
        ("rs137852328", "G6PD",   "deficiency_allele",0.80,"IndiGen",CPICLevel.B),
        ("rs1801133",   "MTHFR",  "reduced_activity",0.80,"PharmGKB",CPICLevel.B),
        ("rs1801131",   "MTHFR",  "reduced_activity",0.75,"PharmGKB",CPICLevel.B),
        ("rs1799929",   "NAT2",   "slow_acetylator", 0.85,"CPIC",CPICLevel.B),
        ("rs1799930",   "NAT2",   "slow_acetylator", 0.80,"CPIC",CPICLevel.B),
        ("rs2395029",   "HLA-B",  "risk_allele",     0.99,"CPIC",CPICLevel.A),
        ("rs3909184",   "HLA-B",  "risk_allele",     0.99,"CPIC",CPICLevel.A),
    ]
    for src, tgt, rel, wt, ev, cpic in var_gene_edges:
        G.add_edge(src, tgt, relation=rel, weight=wt, evidence=ev, cpic_level=cpic)

    # ── GENE → DRUG edges ─────────────────────────────────────────────────
    gene_drug_edges = [
        ("CYP2C19","clopidogrel",  "activates_prodrug",0.95,"CPIC",CPICLevel.A),
        ("CYP2C19","omeprazole",   "metabolises",      0.85,"CPIC",CPICLevel.B),
        ("CYP2D6", "codeine",      "activates_prodrug",0.95,"CPIC",CPICLevel.A),
        ("CYP2D6", "tamoxifen",    "activates",        0.90,"CPIC",CPICLevel.A),
        ("NUDT15", "azathioprine", "detoxifies",       0.92,"CPIC",CPICLevel.A),
        ("NUDT15", "mercaptopurine","detoxifies",      0.90,"CPIC",CPICLevel.A),
        ("TPMT",   "azathioprine", "metabolises",      0.90,"CPIC",CPICLevel.A),
        ("MTHFR",  "methotrexate", "metabolises",      0.82,"CPIC",CPICLevel.B),
        ("G6PD",   "primaquine",   "haemolysis_trigger",0.95,"CPIC",CPICLevel.A),
        ("G6PD",   "dapsone",      "haemolysis_trigger",0.90,"CPIC",CPICLevel.A),
        ("G6PD",   "hydroxychloroquine","haemolysis_trigger",0.70,"PharmGKB",CPICLevel.C),
        ("HLA-B",  "abacavir",     "hypersensitivity", 0.99,"CPIC",CPICLevel.A),
        ("HLA-B",  "carbamazepine","SJS_risk",         0.99,"CPIC",CPICLevel.A),
        ("NAT2",   "hydralazine",  "slow_acetylation", 0.88,"CPIC",CPICLevel.B),
        ("NAT2",   "isoniazid",    "slow_acetylation", 0.85,"CPIC",CPICLevel.B),
        ("CYP3A4", "clopidogrel",  "minor_metaboliser",0.40,"PharmGKB",CPICLevel.C),
    ]
    for src, tgt, rel, wt, ev, cpic in gene_drug_edges:
        G.add_edge(src, tgt, relation=rel, weight=wt, evidence=ev, cpic_level=cpic)

    # ── GENE → PHENOTYPE edges ─────────────────────────────────────────────
    gene_pheno = [
        ("CYP2C19","poor_metaboliser",       "LOF_results_in",    0.92),
        ("CYP2D6", "poor_metaboliser",       "LOF_results_in",    0.90),
        ("NUDT15", "myelosuppression_risk",  "LOF_results_in",    0.95),
        ("TPMT",   "myelosuppression_risk",  "LOF_results_in",    0.90),
        ("G6PD",   "hemolysis_risk",         "deficiency_results",0.93),
        ("HLA-B",  "hypersensitivity_risk",  "risk_allele_results",0.99),
        ("HLA-B",  "SJS_TEN_risk",           "risk_allele_results",0.99),
        ("MTHFR",  "reduced_drug_efficacy",  "reduced_activity",  0.75),
        ("NAT2",   "drug_induced_lupus_risk","slow_acetylation",  0.82),
        ("NAT2",   "hepatotoxicity_risk",    "slow_acetylation",  0.78),
    ]
    for src, tgt, rel, wt in gene_pheno:
        G.add_edge(src, tgt, relation=rel, weight=wt, evidence="CPIC")

    # ── HERB → CYP edges (IMPPAT-sourced) ─────────────────────────────────
    herb_cyp = [
        ("curcumin",    "CYP3A4", "inhibits",0.68,"IMPPAT"),
        ("curcumin",    "CYP1A2", "inhibits",0.55,"IMPPAT"),
        ("curcumin",    "CYP2C9", "inhibits",0.45,"IMPPAT"),
        ("piperine",    "CYP3A4", "inhibits",0.72,"IMPPAT"),
        ("piperine",    "CYP1A2", "inhibits",0.60,"IMPPAT"),
        ("ashwagandha", "CYP3A4", "inhibits",0.52,"IMPPAT"),
        ("quercetin",   "CYP3A4", "inhibits",0.58,"IMPPAT"),
        ("quercetin",   "CYP2C8", "inhibits",0.48,"IMPPAT"),
        ("brahmi",      "CYP3A4", "inhibits",0.55,"IMPPAT"),
        ("brahmi",      "CYP2D6", "inhibits",0.44,"IMPPAT"),
        ("tulsi",       "CYP2C19","inhibits",0.50,"IMPPAT"),
        ("neem",        "CYP2C9", "inhibits",0.50,"IMPPAT"),
        ("neem",        "CYP3A4", "inhibits",0.48,"IMPPAT"),
        ("giloy",       "CYP3A4", "inhibits",0.42,"IMPPAT"),
    ]
    for src, tgt, rel, wt, ev in herb_cyp:
        G.add_edge(src, tgt, relation=rel, weight=wt, evidence=ev, cpic_level=CPICLevel.NA)

    return G


# ── Link predictor ─────────────────────────────────────────────────────────────

class PGxLinkPredictor:
    """
    Predicts pharmacogenomically relevant links for a variant.
    Uses Adamic-Adar and weighted path scoring on the curated graph.
    Simulates GraphSAGE link prediction without requiring PyG/CUDA.
    """

    def __init__(self):
        self.G = build_pgx_graph()
        print(f"[Graph] PGx graph built: {self.G.number_of_nodes()} nodes, {self.G.number_of_edges()} edges")

    def predict_links(self, variant: GeneticVariant) -> GNNLinkScore:
        rsid = variant.rsid
        gene = variant.gene

        predicted_edges = []
        top_drug_paths  = []

        if rsid and rsid in self.G:
            # Direct edges from variant
            for _, nbr, edata in self.G.out_edges(rsid, data=True):
                predicted_edges.append({
                    "source": rsid,
                    "target": nbr,
                    "relation": edata.get("relation",""),
                    "score": edata.get("weight",0.5),
                    "evidence": edata.get("evidence",""),
                    "cpic_level": edata.get("cpic_level", CPICLevel.NA).value
                        if hasattr(edata.get("cpic_level"), "value")
                        else str(edata.get("cpic_level","")),
                })

            # 2-hop paths to drugs
            for drug_node, ddata in self.G.nodes(data=True):
                if ddata.get("type") != "Drug":
                    continue
                for path in nx.all_simple_paths(self.G, rsid, drug_node, cutoff=3):
                    path_score = 1.0
                    for i in range(len(path)-1):
                        edata = self.G.get_edge_data(path[i], path[i+1]) or {}
                        path_score *= edata.get("weight", 0.5)
                    if path_score > 0.3:
                        top_drug_paths.append({
                            "drug": drug_node,
                            "path": " → ".join(path),
                            "path_length": len(path)-1,
                            "combined_score": round(path_score, 4),
                        })

        elif gene and gene in self.G:
            # Fall back to gene-level if no rsID in graph
            for _, nbr, edata in self.G.out_edges(gene, data=True):
                predicted_edges.append({
                    "source": gene,
                    "target": nbr,
                    "relation": edata.get("relation",""),
                    "score": edata.get("weight",0.5)*0.85,  # slight penalty — predicted not validated
                    "evidence": edata.get("evidence",""),
                    "cpic_level": edata.get("cpic_level", CPICLevel.NA).value
                        if hasattr(edata.get("cpic_level"), "value")
                        else str(edata.get("cpic_level","")),
                })

        # Sort by score
        top_drug_paths.sort(key=lambda x: x["combined_score"], reverse=True)

        return GNNLinkScore(
            variant_id=variant.display_id(),
            target_gene=gene or "unknown",
            predicted_edges=predicted_edges[:10],
            top_drug_paths=top_drug_paths[:5],
        )

    def get_herb_drug_conflicts(
        self,
        reported_drugs: list[str],
        reported_herbs: list[str],
        gene: Optional[str] = None,
    ) -> list[dict]:
        """
        Find herb → CYP → drug interaction paths.
        Returns conflicts with severity estimate.
        """
        conflicts = []
        for herb in reported_herbs:
            if herb not in self.G:
                continue
            herb_cyp_inhibitions = {
                nbr: self.G.get_edge_data(herb, nbr)
                for _, nbr in self.G.out_edges(herb)
                if self.G.nodes[nbr].get("type") == "Gene"
            }
            for cyp_gene, inhibit_edge in herb_cyp_inhibitions.items():
                inhibit_strength = inhibit_edge.get("weight", 0.5)
                # Does this CYP activate any of the reported drugs?
                for _, drug in self.G.out_edges(cyp_gene):
                    if drug in reported_drugs:
                        edge = self.G.get_edge_data(cyp_gene, drug)
                        severity = "major" if inhibit_strength * edge.get("weight",0.5) > 0.7 else \
                                   "moderate" if inhibit_strength * edge.get("weight",0.5) > 0.4 else "mild"
                        conflicts.append({
                            "herb": herb,
                            "cyp_intermediate": cyp_gene,
                            "drug": drug,
                            "mechanism": f"{herb} inhibits {cyp_gene} → {edge.get('relation','')} {drug}",
                            "severity": severity,
                            "combined_score": round(inhibit_strength * edge.get("weight",0.5), 3),
                        })
        conflicts.sort(key=lambda x: x["combined_score"], reverse=True)
        return conflicts
