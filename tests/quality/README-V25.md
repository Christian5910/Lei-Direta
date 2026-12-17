# Lei Direta 2.5 · Reproduzir

1. Para usar o pacote pronto, extraia o ZIP e abra `ABRIR-WINDOWS.cmd` com Python 3. Mantenha a janela aberta e use dados fictícios. Sem instalar bibliotecas, também pode executar `python server.py --open`. Use [o roteiro privado](../../docs/validacao/primeira-sessao-windows-v25.md).
2. Para reconstruir: `python -m pip install -r requirements-build.lock`, `npm ci` e `python tools/build.py --test`. Os scripts não baixam um modelo. Compare `dist/` em dois builds limpos e guarde a primeira linha de `sw-version.txt`. Não publique.
3. Testes em Chromium: instale Playwright Python e Chromium; opcionalmente defina `PORTAL_CHROMIUM` para o executável. Rode `python tests/quality/search_plan_v25_browser.py` e siga as [jornadas e ferramentas](../../docs/quality/v25/procedimentos-dossie.md). Para migração PWA, aponte `PORTAL_PREVIOUS_DIST` para `dist/` do ZIP imutável 2.4 e execute `python tests/quality/pwa_update.py`.
4. A matriz de navegadores usa Playwright Node e axe-core: `node tests/quality/measure.cjs . SAIDA_DIR`, com `QUALITY_BROWSER=chromium|firefox|webkit`. Viewport e axe não equivalem a zoom nativo, leitores de tela nem instalação em aparelho físico.
5. Baterias e ablações em `tests/search25`. Classificação diagnóstica isolada: `node tests/quality/intent25-compare.cjs --without-baseline --check`; para a comparação com a política 2.4, consulte [INTENCAO.md](../../docs/quality/v25/INTENCAO.md). Dados nunca saem para uma API.
6. Restauração e afinidade de código: alternar de versão não substitui backup. Para a regressão de continuidade: `python tests/quality/continuity_v22.py RAIZ_DO_ZIP_2.4`. Auditoria WQF original: `python docs/quality/v25/wqf-original/tools/score.py docs/quality/v25/audit.json`.

Sem a árvore completa do WQF, a pasta `docs/quality/v25/wqf-original` inclui o scorer, a rubrica e a ferramenta original de métricas de recuperação. Os demais materiais de método continuam na edição original.
