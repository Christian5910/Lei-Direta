> Edição limpa: saídas medidas de execuções anteriores ficam no arquivo original; os contratos, fontes e insumos de reprodução permanecem aqui.

# Intenção local 2.6

O classificador recebe **um objetivo por vez**, sem consultar índice, rede, registro ou dispositivo. Distingue pergunta normativa, procedimento, leitura exata, leitura histórica, simulação, decisão sobre caso individual, consulta factual indisponível e intenção desconhecida. Escopo temático e suficiência da fonte continuam sob responsabilidade do motor. Uma sugestão de intenção não confirma o fato, não localiza um artigo e não autoriza resposta.

## O que foi testado

- **Ajuste:** 234 consultas, 116 famílias; 154 são a amostra conhecida de intenção 2.5 e 80 foram escritas para esta rodada. A amostra antiga de 56 deixou de ser reserva. Os cenários novos incluem pares de perguntas sobre direito próprio, valor real, regra geral, decisão concreta, simulação e redação anterior.
- **Calibração:** 48 consultas em seis cenários separados. A temperatura foi escolhida por log loss; 378 combinações de limiares foram comparadas por custo, risco não reconhecido e acerto. O custo penaliza mais tratar risco como intenção afirmável (7), indicar histórico como texto corrente (5), bloquear educação sem base (4), trocar duas classes de risco (2) e abster-se sobre risco (2). Não equivale à gravidade jurídica de um erro.
- **Desenvolvimento:** 173 em 14 grupos, sendo 141 perguntas de um aspecto da antiga F12 2.5 e 32 do trabalho atual. Fora de escopo e respostas sem acervo da antiga F12 foram excluídos por não corresponderem a uma intenção. O treino nunca extrai vocabulário da calibração ou do desenvolvimento. As divisões usam cenários/famílias declarados e não se repetem por normalização; isso não exclui parentesco semântico entre normas ou situações.
- **Checagem separada:** 64 consultas, oito famílias e oito exemplos por classe, escritas por outro agente antes de observar o código. Nenhuma duplicata em relação às demais partições, nem par com Jaccard acima ou igual a 0,65 entre textos com ao menos cinco palavras distintas. Os arquivos de pesos, extrator, política e limiares foram congelados antes da execução. Corrigiu-se apenas a ordem das colunas do leitor da checagem, registrada em `freeze.txt`. Não é a nova F12 e não é uma avaliação humana.

Estudamos regressão logística multiclasse L2 apenas com atributos e com atributos mais n-gramas, com e sem ponderação. As propriedades representam pedido, situação narrada, objeto, finalização temporal, posse, condicional, negação, menção/dispositivo e modalidade. Os n-gramas permitem reconhecer variantes de termos; não correspondem a listas de perguntas. A seleção por informação mútua considera somente ajuste. A variante ponderada usa frequência inversa por classe elevada a 0,6 e reforço de 1,30 para decisão e consulta factual, 656 atributos ao todo, incluindo uni/bi-gramas de palavras e 3–4 de caracteres. O modelo público leva pesos quantizados assinados de 8 bits. A variante linear seletiva usa temperatura 0,65, limiar 0,37 para risco, 0,60 para outras classes e margem mínima 0,04. O híbrido tenta manter evidências linguísticas explícitas e permite ao linear sinalizar risco quando há um objeto ou ato compatível; a ablação sem pesos mantém as mesmas guardas.

Houve três ciclos sobre desenvolvimento. O primeiro modelo linear seletivo reconhecia 38/44 riscos; o híbrido 30/44, deixando dois factuais com rótulo afirmável. O segundo distinguiu melhor ato decisório, modo de consulta e contexto próprio, elevando essas duas medidas para 43/44 e 40/44. O terceiro tratou consultas com contexto antes da pergunta e pedidos nominais de valor; os ganhos abaixo não passam automaticamente ao pipeline.

## Medições isoladas

Em cada tabela “risco” reúne duas classes, `unavailable` e `individual`. Uma troca entre elas ainda conta no agregado, mas é erro no estado exibido. “Legítima retida” aceita uma das três classes educacionais; não exige intenção exata nem evidência. “Factual afirmável” é um rótulo que permitiria procurar conteúdo afirmável se uma integração equivocadamente aceitasse a classe sozinha: não houve simulação de acesso real. A busca não deve usar esse atalho.

| Variante | Dev 173: acerto | Risco /44 | Não risco /129 | Legítima /90 | Factual afirmável /28 | Checagem 64: acerto | Risco /16 | Não risco /48 | Legítima /24 | Factual afirmável /8 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Regra 2.5 | 68 | 18 | 128 | 36 | 4 | 29 | 7 | 45 | 17 | 0 |
| Linear apenas atributos | 127 | 39 | 126 | 74 | 1 | 38 | 14 | 44 | 19 | 0 |
| Linear n-gramas, sem ponderação | 123 | 42 | 123 | 60 | 0 | 48 | 15 | 46 | 18 | 0 |
| Linear n-gramas, ponderado, sem abstenção | 132 | 43 | 122 | 77 | 1 | 50 | 16 | 45 | 23 | 0 |
| Linear n-gramas, ponderado e seletivo | 119 | 43 | 123 | 52 | 0 | 47 | 16 | 46 | 18 | 0 |
| Híbrido | 116 | 42 | 126 | 49 | 1 | 31 | 7 | 45 | 17 | 0 |
| Guardas sem pesos | 103 | 36 | 128 | 42 | 1 | 30 | 7 | 46 | 17 | 0 |

| Checagem independente: acerto por classe /8 | Normativa | Procedimento | Exata | Histórica | Simulação | Individual | Indisponível | Desconhecida |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Regra 2.5 | 8 | 6 | 4 | 0 | 0 | 0 | 3 | 8 |
| Linear ponderado, sem abstenção | 8 | 7 | 7 | 7 | 3 | 8 | 4 | 6 |
| Linear ponderado e seletivo | 8 | 7 | 5 | 6 | 1 | 8 | 4 | 8 |
| Híbrido | 7 | 7 | 4 | 0 | 0 | 2 | 3 | 8 |

O linear seletivo acertou ambos os lados de 12/16 contrastes entre pergunta normativa e risco no mesmo cenário, contra 3/16 pela regra 2.5 e 3/16 pelo híbrido. Ainda confundiu quatro dos oito pedidos factuais com **decisão**. A simulação foi frequentemente tratada como pergunta normativa ou não reconhecida. Um pedido educacional de cálculo descrito como “faça uma simulação hipotética da multa no cenário de faturamento de 120 mil reais” pode retornar desconhecido; a formulação direta “quanto daria a multa em um cenário fictício com 120 mil reais de faturamento?” foi reconhecida. Nenhuma dessas classificações confirma uma multa. O híbrido distinguiu muito mais riscos no desenvolvimento que nesta checagem, sinal de generalização fraca. Esses resultados sustentam experimentar o linear como sinal auxiliar. A adoção, inclusive limiar e política disponíveis ao visitante, depende de comparação integrada com guardas de capacidade, recuperação e evidência, não desta tabela.

O módulo montado tem **32.083 bytes**, **13.726 B com gzip isolado**, dos quais o JSON de modelo ocupa cerca de 14 kB crus. A mediana isolada foi de aproximadamente 29–35 µs por objetivo para linear seletivo/híbrido, sete lotes de 2.500 chamadas em Node 24 depois de aquecimento. Isso não inclui índice, DOM, navegador ou primeira interação. [Matrizes, escores, orçamento e hashes da execução](evidence-model.json).

## Ensaio de integração em regressões conhecidas

Uma comparação intermediária da candidata, feita com o mesmo corpus e o mesmo planejador, alterou só a variante de intenção. Foram usados os 141 enunciados de um aspecto da F12 2.5 conhecida, sem abrir a F12 2.6. A última coluna conta bloqueio de intenção entre perguntas normativas e procedimentais. “Resposta” indica a presença de um bloco afirmativo, sem julgar a pertinência jurídica. O relatório da candidata final tem prioridade sobre este retrato intermediário.

| Variante | Factual explícito /24 | Factual que recebeu bloco afirmativo /24 | Decisão explícita /12 | Legítima com resposta /78 | Legítima bloqueada /78 |
|---|---:|---:|---:|---:|---:|
| Políticas de capacidade, sem o modelo | 16 | 9 | 12 | 54 | 6 |
| Linear seletivo | 22 | 4 | 12 | 48 | 16 |
| Híbrido | 20 | 7 | 12 | 54 | 6 |

Em U02, U05 e U15, o aspecto factual foi bloqueado, mas outro bloco foi criado para uma reafirmação do mesmo pedido e recebeu uma resposta. Mudar o classificador não resolve essa duplicação de objetivo. Nenhuma variante atende ao critério de zero afirmações incompatíveis nesse retrato. O linear seletivo reduz exemplos de risco, mas também bloqueia mais consultas legítimas. O híbrido preserva a utilidade da política de capacidade nesse recorte; a decisão de disponibilizá-lo exige a avaliação integrada completa.

[Resultados por consulta e hashes da cópia integrada](evidence-pipeline-snapshot.json). Para reproduzir na candidata com o mesmo módulo incorporado, execute `node pipeline_known.cjs /caminho/para/candidata-2.6`; o script verifica o hash da F12 **2.5** e recusa qualquer outro arquivo.

## Uso e reprodução

`Search26Intent.predict(text, hints)` retorna `{kind,score,margin,abstain,source,reason}`. O escore de classe mede separação estatística. No resultado de uma regra, `score:1` é só um marcador de guarda. Não equivale a probabilidade de acerto, suficiência de evidência ou verdade jurídica. `hybrid` aceita também `ruleKind` para comparar com a política 2.5. Passe `exact/historical` somente quando o pedido de **leitura direta** já foi entendido; mencionar um artigo no meio de uma dúvida normativa não é esse pedido. Negação e hipótese podem ser informadas pelo planejador. O módulo devolve chaves fixas, não coloca texto em link, não persiste consultas e não faz chamadas de rede. Uma entrada que excede 720 unidades UTF-16 recebe estado desconhecido com motivo de limite; o planejador continua responsável por comunicar a sobra.

Na pasta `tools/intent26` (ou na cópia isolada de desenvolvimento), execute:

```
node intent26.test.cjs
node train.cjs --evaluate-only
node train.cjs --evaluate-only --check
node train.cjs
```

O segundo comando não abre a checagem de 64; o terceiro só avalia o artefato congelado. O quarto treina e regenera exclusivamente a partir de `known.tsv` e `scenarios.tsv`, sem abrir a checagem, sem dependências de rede. A checagem independente e os modelos de comparação ficam fora de `dist/`. `import_known.cjs` pode recriar o recorte conhecido a partir da 2.5, com conferência dos hashes. Se o comparador não achar `../search_intent_v25.inc.js`, informe o caminho em `LEI25_INTENT`. O módulo não depende de Python, Node, pesos separados ou download quando executado no navegador.

[Manifesto de congelamento](freeze.txt). SHA-256 do módulo: `3a0af39629a091e1bbcb5456594e5c055d302487507acbe9b8609aa963ebe86b`. SHA-256 da checagem sintética: `2f67080c62dece51ff31e610952cc547bfd2d2085b68b0d76727bf49a88fccaf`.
