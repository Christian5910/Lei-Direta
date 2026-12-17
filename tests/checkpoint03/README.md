# Reprodução N1

Da raiz do portal, use Python 3 e Node. O pacote pronto não exige Node para usar. Para repetir a distribuição parcial mantendo os ativos Tailwind/ícones CP02: `python tools/build_public.py`. Para rebuild integral com dependências fixadas: `npm ci`, instalar requirements-build.lock, `python tools/build.py`; não substituir dependências para obter sucesso artificial. O build integral continua não demonstrado.

- `python tests/checkpoint03/navigation_static.py "CAMINHO/Lei-Direta-Checkpoint-02-M1-M2.zip"` (base opcional; sem ZIP, verifica somente invariantes atuais).
- `python tests/public_test.py` — HTTP, allowlist e hashes offline.
- `node tests/checkpoint02/guided.test.cjs` e `node tests/checkpoint02/security.test.cjs`.
- `python tests/checkpoint03/regression.py` — executa a mesma lista de 28 suítes e guarda logs, não esconde duas falhas históricas.
- `node tests/search26/collect.cjs ../evidencias-m1/gold-known.json . . cp03 hybrid > observado-local.json` e `python tests/search26/assess.py --gold ../evidencias-m1/gold-known.json --raw observado-local.json --manifest tests/search26/manifest.json --families tests/search26/families.tsv --out comparacao-local` (conhecida, não reserva).

### Navegador autorizado

Instale Playwright no ambiente de desenvolvimento (`python -m pip install playwright`, `python -m playwright install chromium`), sem alterar políticas administrativas. Extraia CP02 em outro diretório. `python tests/checkpoint03/navigation_browser.py --before "CAMINHO/CP02/portal-juridico" --out "CAMINHO/evidencia-cp03"`. `--full` amplia a matriz; `--browser firefox`/`webkit` se instalados e autorizados. O comparativo usa a mesma janela/tema, dez templates, medição de overflow, foco, links e estados. O arquivo results.json explicita falhas e bloqueio. A suíte não certifica zoom nativo, leitor de tela, PWA física, CSS compilado, revisão jurídica nem usabilidade humana. Nesta interação, o navegador parou antes da primeira página por ERR_BLOCKED_BY_ADMINISTRATOR. Não há capturas novas. Testes antigos de browser preservados: seletores/jornadas do menu e índice antigos precisam de avaliação versionada no N1; não trocar expectativa silenciosamente.
