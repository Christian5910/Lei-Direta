# Reproduzir a Lei Direta 2.3

Extraia a edição 2.2 sem modificá-la e use a raiz contendo dist/ como BASE. Os ZIPs entregues trazem dist/ pronto. No Windows, abra ABRIR-WINDOWS.cmd em cada versão separadamente, nunca com o mesmo endereço/porta ocupados ao mesmo tempo.

## Build e suíte local

Na raiz 2.3, use Python 3.12 e Node/npm. Execute:

    python -m pip install -r requirements-build.lock
    npm ci
    python tools/build.py --test
    python tests/quality/continuity_v22.py BASE
    python tests/quality/editorial_v23.py BASE
    python tests/quality/weights_v23.py BASE

Instale Playwright Python e Chromium. Configure PORTAL_CHROMIUM se for usar Chrome de teste local. Execute:

    python tests/browser_test.py
    python tests/subpath_test.py
    python tests/quality/privacy_v22.py
    python tests/quality/case_flow_browser.py
    python tests/wqf_forms_browser.py
    python tests/quality/reading_v23.py
    python tests/quality/dossie-simulacoes-v23.py
    python tests/quality/new_flows_v22.py

Aponte PORTAL_PREVIOUS_DIST para dist da 2.2 antes de executar tests/quality/pwa_update.py. Aponte para dist da 1.1 original antes de executar tests/migration_test.py. Não use bases de teste com dados pessoais. O novo esquema não grava sobre a chave da 2.2.

## Outros motores e métricas

Com Playwright Node 1.57.0, axe-core 4.11.1 e browsers, configure NODE_PATH e, em Linux, bibliotecas correspondentes ao navegador. Rode node tests/quality/measure.cjs . EVIDENCIAS e node tests/quality/journeys.cjs. Defina QUALITY_BROWSER=firefox ou webkit. O arquivo performance_v23.cjs mede interação e corte de bloqueio da thread no Chromium local, não INP de campo. Para zoom nativo, veja [roteiro](../../docs/validacao/acessibilidade-pwa.md). O ensaio com extensão de QA e Chrome para teste requer ambiente que suporte o navegador completo e perfil persistente.

[Pesquisa](../../docs/quality/v23/search-benchmark.md), [laboratório neural separado](../../docs/quality/v23/neural.md) e [comparação editorial](../../docs/quality/v23/editorial.md) documentam seus comandos. O scorer original pode ser repetido com python docs/quality/v23/wqf-original/tools/score.py docs/quality/v23/audit.json (sem -O). As cópias oficiais de pesquisa não estão no ZIP; os caminhos e hashes do catálogo permitem capturas autorizadas novas.

Para produzir ZIP da edição: python tools/package_v23.py Lei-Direta-2.3.zip.
