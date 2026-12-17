# Contratos canônicos

- `knowledge.json`: objetos, textos, fontes, glossário e metadados editoriais; `laws.json`: extrações normativas locais, não certificação de vigência.
- `tariffs.json`, `tariff-sources.json`, `source-review.json`, `legal-device-review.json`: entradas canônicas de preços e revisão; `tools/sync_data.py` gera mirrors JS.
- `knowledge-compact.js` contrato **2** (desde 2.6): mesmas páginas/IDs/títulos do contrato 1, acrescidos de até quatro `refs` por seção na ordem canônica. Não promete o conjunto completo. `knowledge.js` contém o conjunto integral. `editorial_test.py` é contrato histórico 1; `editorial_v26_test.py` valida contrato 2 e invariantes anteriores. Não mudar os testes antigos.
- `guided-units.json` esquema 1: índices explícitos de par objeto/ação, referências aos parágrafos com SHA-256, metadados de escopo e revisão. `guided-units.js` é derivado; textos não são replicados no índice guiado, resolvidos em `knowledge.js`. Mudança de parágrafo exige rever a unidade e atualizar hash. `search.js` é gerado por `build_index.py`.
- `tools/intent26/search26-intent.js`: artefato exportado de `model.json` via treino/exportação fixados. Usado diretamente por `assemble_search26.py`; não há mais cópia de trabalho em `tools/search26/intent-model.js`.
- `tools/build_pages.py` gera HTML e `tools/pages.json`; `build_worker.py` gera os dois nomes compatíveis do SW e lista de hashes. `dist/` é a cópia pública allowlisted. Não editar derivados como fonte.
