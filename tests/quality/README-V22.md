# Lei Direta 2.2 · Reprodução

Pré-requisitos de build: Python 3.12, Node, `python -m pip install -r requirements-build.lock`, `npm ci`. Para gerar e testar: `python tools/build.py --test`. Um navegador não é necessário para servir `dist/` ou abrir o arquivo fonte, mas é necessário para testar interações. O pacote pronto já inclui o build público.

Mantenha um diretório com a 2.1 original, separadamente. Aponte o comando comparativo para a pasta que contém seu `data/` e `dist/`. Antes: SHA-256 do ZIP 2.1 = `2c0d617ddcd0eefddc09fef2fcbe62c6057640a3f689f2cce89a4c76ab6d1d37`.

- `python tests/quality/continuity_v22.py RAIZ_2.1` e `python tests/quality/weights.py RAIZ_2.1`.
- Para os navegadores Python: instale Playwright/Chromium. Execute `python tests/browser_test.py`, `python tests/subpath_test.py`, `python tests/wqf_forms_browser.py`, `python tests/quality/case_flow_browser.py`, `python tests/quality/privacy_v22.py`. Execute `python tests/quality/pwa_update.py` com `PORTAL_PREVIOUS_DIST` apontando para a 2.1. Para a regressão da migração da 1.1, use `python tests/migration_test.py` e a pasta `dist` original da 1.1.
- Para os três motores: instale `playwright@1.57.0` e `axe-core@4.11.1` fora de `dist/`. Defina `NODE_PATH`; instale Chromium, Firefox e WebKit com as dependências do sistema. Rode `node tests/quality/measure.cjs . EVIDENCIAS` e `node tests/quality/journeys.cjs`. Defina `QUALITY_BROWSER=firefox` ou `webkit`. No Linux, os resultados são de navegador sem interface de sistema, não de Safari em iPhone ou Edge em Windows.
- `node tests/quality/interaction_v22.cjs .`: tempo navegador→sugestão, tamanho de texto/espaçamento em CSS a 320 px e mídia de impressão simulada; nenhum destes é INP de campo.
- `python tests/quality/score.py docs/quality/v22/audit.json`: recalcula ficha e gates, não testa o site.
- Consulte F12/F14 da 2.2 para repetir resultados de busca e regras. `tools/audit_sources.py` usa somente URLs oficiais catalogadas; modo de rede opt-in. Não use dados reais nos testes.

No Windows PowerShell, atribua variáveis com `$env:NOME = 'valor'`. Para abrir a edição pronta no Windows continue usando `ABRIR-WINDOWS.cmd`.

Adicionais: `python tests/quality/new_flows_v22.py` cobre tira-dúvidas, arts. 5º/57, indicação geográfica e custos do INPI. `node tests/search22/historical.cjs RAIZ_2.1` reaplica os 36 casos históricos, sem rotulá-los de cegos. `python tests/search22/summary.py EVIDENCIAS/search-dev-baseline.json ...` agrega os rankings, sem calcular Recall de julgamentos parciais.
