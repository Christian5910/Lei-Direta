> Edição limpa: saídas medidas de execuções anteriores ficam no arquivo original; os contratos, fontes e insumos de reprodução permanecem aqui.

# F12 · Recuperação e sustentação editorial, Lei Direta 2.6

Este é um ensaio isolado, sem alterar os 219 registros ou o motor 2.5, nem consultar a reserva nova da 2.6. Segue os perfis CONTENT-SEARCH e search-relevance do WQF 2.0. Partiu do erro de tomar o primeiro cartão relacionado como resposta: acompanhamento não é concessão, oposição não é renovação, e imagem só por link não requer a mesma análise de uma cópia. O apoio editorial não decide um direito ou a situação de um registro.

## Integração

`search-evidence-fast.js` é o módulo recomendado, com o mesmo contrato e o mesmo resultado do código `search-evidence-v26.js`. Não usa serviços externos, embeddings neurais, listas de frases da avaliação ou identificadores de consulta no motor.

- `prepare(SEARCH_INDEX.records)` prepara uma vez três espaços: texto inteiro por BM25, título/trecho principal e compatibilidade de tema, ação, evento e condições. Não preparar a cada tecla: use na busca submetida ou no tira-dúvidas.
- `rerank(objective, cards, {index, variant, limit, expand:false})` devolve os cartões na ordem. O objetivo aceita `text`, `research`, `action`, `object`, `topic`, `conditions` e estado. As condições podem ser strings ou objetos com texto e offsets. O módulo não edita o texto nem os offsets. `passage` prioriza os trechos, `concept` dá ênfase às relações de ação/objeto e `fusion` combina as três ordens com a original. `expand:true` ensaia até cinco trechos adicionais com cobertura mínima; não é recomendado como padrão.
- `verify(objective, card, {index, restrictedAffirmative})` separa `supported`, `context`, `missing-evidence` e `restricted`. Só um bloco editorial ou dispositivo de recorte verificado pode sustentar uma resposta; cartão pai é ponte para seus trechos identificados. Retorna razão, sinais de correspondência, trecho exato e referências elegíveis. A definição de assunto não comprova um ato, prazo ou fato. Em referência exata, a ausência de localizador confirmado é tratada como lacuna, não substituída por subdivisão parecida.
- Apresente decisões individuais apenas de modo condicional e com o estado de decisão individual intacto. `conditional:true` permite passagem educativa, não autoriza veredito. Pedidos factuais/históricos e fora do escopo não devem chegar como “normativos” ao verificador. A camada de decisão do planejador prevalece. Exiba contexto como leitura opcional, não como resposta. Não é um módulo de vigência, de classificação de pedidos reais ou de revisão jurídica.

## Comparação no corpus 2.5 fixo

| Variante | 225: top 1 / top 5 (171) | 162: top 1 / top 5 (88) | 209: top 1 / top 5 (118) | Oráculo: top 5 (92) |
| --- | ---: | ---: | ---: | ---: |
| 2.5 híbrido (controle) | 137 / 156 | 64 / 78 | 85 / 104 | 83 |
| 2.5 BM25 (controle) | 131 / 156 | 65 / 79 | 82 / 100 | 81 |
| Original + trechos | 138 / 154 | 67 / 80 | 87 / 106 | 84 |
| Fusão texto, passagem e conceito | 140 / 156 | 67 / 79 | 84 / 105 | 84 |
| Original + conceito | 134 / 156 | 66 / 78 | 84 / 107 | 84 |
| Fusão, candidatos apenas de nível pai/dispositivo | 138 / 157 | 65 / 78 | 78 / 101 | 77 |
| Fusão + até cinco trechos recuperados separadamente | 140 / 156 | 67 / 79 | 84 / 105 | 84 |

O oráculo recebe as descrições de objetivos respondíveis que os julgadores internos anotaram nas consultas compostas e mistas da amostra 209 já aberta. Não detecta objetivos no texto original; não se usa em produção. Uma página pai conta uma vez. Qrels parciais e grupos não vistoriados não permitem afirmar Recall completo, verdade jurídica ou precisão por enunciado. MRR@10 da fusão no 225: 0,84768→0,85836; no 162: 0,80118→0,82369; no 209: 0,78991→0,79319. No 209, a passagem dá nDCG@10 parcial 0,72953 (controle 0,71745). A ampliação do conjunto de candidatos não melhora top 5; não justifica o custo.

O mesmo ensaio com o motor e índice 2.4 deu top 5 159/171, 78/88 e 101/118 no controle, 158, 80 e 100 com passagem e 158, 78 e 100 com fusão. Portanto, não há ganho de ponta a ponta garantido por trocar só o ranking. Na 2.5, as negativas vazias seguem em 42/42, 35/43 e 22/47; o ranking não corrige o escopo. Em 15 das 47 negativas, o verificador encontra um trecho plausível se o erro da classificação anterior deixou a consulta entrar. Integrar sempre com a nova política de objetivos e manter o cartão “contexto” fora da explicação afirmativa.

Diferenças auditáveis: T04 petição/denúncia e M18 licença/offline ganham presença com fusão na 209; T39 manutenção contratual perde uma presença. A passagem recupera P03 (próprio exame nos arquivos da clínica), mas perde T40 (citação parcial de programa). Q012 (origem, finalidade e critérios) ganha na fusão; Q120 (comparação entre três direitos) sai do top 5. A perda de Q120 mostra por que não trocar o ranking de consultas de ferramentas nem usar as três ordens de forma indistinta. Em dois ciclos, os testes encontraram e corrigiram a distinção de evento “oposição / renovação”, condição link sem cópia, caixa de menores, uso de documento de versão e evita falso prefixo na subdivisão (inciso I não encontra III).

## Reproduzir e decidir

```sh
# Da pasta que contém os módulos:
node evidence.test.cjs BASE_V25
node benchmark.cjs BASE_V25 > evidencias-v25.json
EVIDENCE_MODULE="$PWD/search-evidence-fast.js" node evidence.test.cjs BASE_V25
EVIDENCE_MODULE="$PWD/search-evidence-fast.js" node benchmark.cjs BASE_V25 > evidencias-fast.json
FIXTURES_ROOT=BASE_V25 EVIDENCE_MODULE="$PWD/search-evidence-fast.js" node benchmark.cjs BASE_V24 > evidencias-v24.json
```

Evidência por consulta e aspecto: `benchmark-v26.json.gz`, `benchmark-fast.json.gz` (paridade exata do conteúdo de resultado em 692 entradas entre as duas compilações), `benchmark-alpha-verified-denominators.json.gz` (primeira iteração recalculada pelos mesmos denominadores) e `benchmark-v24-control.json.gz`. Preservam identificadores de avaliação, hash de fixture/índice/motor, estados, IDs e referências. Os testes `evidence-test*.txt` atestam apenas os contratos indicados.

Node 24.24.0/Linux x64, corpus 2.5, 219 registros/89 passagens. O módulo otimizado reduz preparo frio medido de 120,54 para 59,57 ms; em dez pares alternados no mesmo processo, medianas aproximadas de 66,8→37,6 ms. Fusão p95 de 0,18 ms depois do preparo, 692 observações, sem DOM ou tempo de pesquisa original. O teste não mede interação, hardware real nem uso offline. O complemento tem cerca de 25 kB brutos / 9,2 kB gzip.

**Recomendação:** manter BM25/LSA para sugestões e consultas literais, usar verificação e passagem no tira-dúvidas. Uma fusão reversível como alternativa pode recuperar outros cartões, mas os ganhos não cobrem simultaneamente as metas conhecidas, e o substituto geral não foi aceito neste ensaio. Não usar o resultado como aprovação de gate ou como avaliação da reserva 2.6.
