# Reproduzir a edição 2.6

A distribuição pronta precisa só de Python 3 e navegador. A bancada de build usou Python 3.12 e Node 24. Para reconstruir use os requisitos fixados, npm ci e python tools/build.py, em uma cópia. A opção --test executa as suítes antigas; dois contratos herdados reprovaram na variante experimental e estão no relatório. Não apague as versões anteriores.

- [Aceite e limites](../../docs/quality/v26/RELATORIO.md). [Roteiro pessoal Windows](../../docs/validacao/primeira-sessao-windows-v26.md).
- Contratos por etapa: **node tests/search26/stages.cjs**. Diagnóstico separado: **node tests/search26/oracle.cjs**. Oráculo é controle de desenvolvimento, não avaliação automática.
- Regressões: **python tests/search26/run_known.py --output RESULTADOS**. O seletor usa as métricas intactas da 2.5. Para as bases, adicione **--root BASE --label 24 --variants hybrid**, ou 25. A 209 de tests/search25 é conhecida. Conjuntos de 100, 36 e WQF H36 podem ser reexecutados com os scripts originais, listados em [reprodução 2.5](../search25/README.md).
- [Avaliação nova selada](PROTOCOLO.md), [notas sobre a reserva](../../docs/quality/v26/search-benchmark.md). A reserva 2.6 já foi aberta; ela não é independente de futuras alterações. O arquivo e os julgamentos originais foram preservados.
- [Treinar e avaliar o modelo leve](../../tools/intent26/README.md). [Recuperação e verificador](retrieval/README.md).
- [Browser, pacote, PWA, desempenho e Windows](../quality/README-V26-QA.md).
- Integridade: **sha256sum -c docs/quality/v26/FREEZE.sha256**, ou Get-FileHash no Windows. Rubrica original: **python docs/quality/v25/wqf-original/tools/score.py docs/quality/v26/audit.json**.
