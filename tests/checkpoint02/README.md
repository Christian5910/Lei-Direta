# Laboratório CP02 — conhecido, não reserva

Na raiz do portal, Node 22.16 e Python 3.13 foram usados nesta sessão. Para reconstrução parcial com dependências Python já instaladas: `python tools/assemble_search26.py`, `python tools/sync_data.py`, `python tools/build_guided.py`, `python tools/build_index.py`, `python tools/build_public.py`. CSS e ícones originais reutilizados. Não altere fixtures históricas.

```
node tests/checkpoint02/guided.test.cjs
node tests/checkpoint02/security.test.cjs
python tests/checkpoint02/compact_contract.py
python tests/editorial_v26_test.py
python tests/public_test.py
node tests/search26/stages.cjs
node tests/checkpoint02/oracles.cjs ../evidencias-m1/gold-known.json > oracles-local.json
node tests/search26/collect.cjs ../evidencias-m1/gold-known.json . . cp02 hybrid > observado-local.json
python tests/search26/assess.py --gold ../evidencias-m1/gold-known.json --raw observado-local.json --manifest tests/search26/manifest.json --families tests/search26/families.tsv --out avaliacao-local
python tests/search26/run_known.py --output known-local --variants hybrid --label cp02
```

A: automático, avaliado com julgamentos originais. B: spans anotados e contexto, via revisão; C: impõe objetivos/ação/objeto/intenção/condições, mas recuperação textual; D: força candidatos de seção previamente julgados substantivos, não equivale a oráculo perfeito de trecho. D2: seis aspectos cobertos pelo piloto recebem parágrafos canônicos selecionados e o verificador é executado isoladamente. E: resolução estruturada sem parser. O hook é inserido exclusivamente na VM do laboratório. Nenhum oráculo faz parte da produção. A amostra é interna e conhecida, não é representativa nem comparável à reserva completa; métricas B/C/D de estado e seção com referência direta são proxies, não aprovação de pertinência jurídica. D2 testa verificação, não composição. Os registros por aspecto permitem inspecionar todos os erros. Consulte ../evidencias-m1/oracle-summary.json.

Falhas originais mantidas: `node tests/search_plan_v25.test.js` (relevância do logotipo) e `python tests/editorial_test.py` (contrato 1 estrito, superado pelo 2). Não desabilitar. Não confundir as 26 suítes aprovadas de 28 selecionadas com cobertura total; navegador bloqueado, dispositivos e revisão humana pendentes.
