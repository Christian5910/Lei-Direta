# Reproduzir a avaliação técnica

Execute na raiz do pacote. A prévia usa o servidor loopback e a lista explícita de arquivos públicos. Não é necessário publicar o site para rodar os testes.

## Build, testes e comparação de dados

Recompile apenas se editar fonte: `python -m pip install -r requirements.txt`, `npm ci`, use `build.ps1` no Windows, ou chame os passos descritos nele. O pacote já inclui `dist/` pronto. Para reproduzir a comparação, extraia também a Lei Direta 2.0 em outro diretório.

- `python tests/editorial_test.py` e `python tests/public_test.py`: corpus, arquivos, URLs e política pública.
- `python tests/quality/content_regression.py CAMINHO_DA_RAIZ_2.0`: preservação de acervo, rotas e marca.
- `python tests/quality/weights.py CAMINHO_DA_RAIZ_2.0`: orçamento de dependências referidas no HTML.
- `python tests/quality/score.py`: aplica a rubrica; não executa testes.
- Para a busca, use as instruções de `docs/quality/F12-busca.md`. Não misture consultas reservadas com as de ajuste.

## Navegadores

Instale Playwright em Python (`python -m playwright install chromium`) e **opcionalmente** defina `PORTAL_CHROMIUM` para um Chromium local. Em PowerShell as variáveis de ambiente usam `$env:NOME = 'valor'`.

1. `python tests/browser_test.py`, `python tests/subpath_test.py` e `python tests/wqf_forms_browser.py`.
2. Defina `PORTAL_PREVIOUS_DIST` como a pasta `dist` da 2.0 e rode `python tests/quality/pwa_update.py`.
3. Para axe e o comparativo de renders, instale `playwright@1.57.0` e `axe-core@4.11.1` em um diretório temporário de QA, aponte `NODE_PATH` para o seu `node_modules` e instale os navegadores usando o CLI do Playwright nesse diretório. Nenhuma dependência de QA deve entrar em `dist/`.
4. `node tests/quality/measure.cjs . pasta_de_evidencias` e `node tests/quality/journeys.cjs`. Para o motor Gecko, defina `QUALITY_BROWSER=firefox`; o padrão é Chromium. CSS e número de combinações dependem do plano em `measure.cjs`; horários e desempenho naturalmente variam. A matriz testa resolução CSS, não telefones reais.
5. Capture os mesmos cenários com `measure.cjs CAMINHO_DA_RAIZ_2.0 outra_pasta` e compare. A ordem dos órgãos, IDs, termos e links disponíveis pode mudar com as fontes; justifique antes de aceitar o novo baseline.

Não envie dados pessoais aos testes. Use somente os dados fictícios controlados no código. Os formulários e snapshots desta rodada são **evidências técnicas**, não avaliações de pessoas.
