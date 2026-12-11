# ML service (experimental)

Nothing in BioTrakr calls this service, and its failure model is trained on
generated data, so its scores mean nothing yet. CI runs `poetry install`,
`ruff check src tests`, `mypy src` and `pytest` (also `make lint`, `make test`).
