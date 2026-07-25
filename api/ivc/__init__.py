"""IndoVarClassifier v1.0 — Indian pharmacogenomics variant interpretation.

Vendored into api/ivc/ from the original 7-file drop (2026-07-21).
Named 'ivc' (not 'indovar') to avoid Python import collision with the
existing api/indovar.py module.

Files preserve their original package layout (core/, models/) so the
imports in each module resolve without refactoring:

    from api.ivc.core.models         import ...
    from api.ivc.core.population     import ...
    from api.ivc.core.synthesiser    import ...
    from api.ivc.models.esm_scorer   import ...
    from api.ivc.models.graph_linker import ...

The public FastAPI wrapper is in api/indovar_classifier.py.
"""
