# Pesquisa: reproduzir o ensaio F12 da 2.3

O arquivo `avaliacao.tsv` tem 225 perguntas editoriais internas, congeladas antes da leitura de resultados e do motor candidato. Não há registros de visitantes. Uma amostra complementar julgada por pessoas independentes ainda deve ser feita.

- SHA-256 da amostra: `d0e2cda1004c69eeac2751762f22cbdac5833899434308c8abb5876805574b23`.
- A primeira coluna indica o tema. A segunda distingue pergunta objetivo, composta, dispositivo exato, ambígua e negativa. Depois da consulta, as próximas colunas reúnem IDs de grupos de estudo com graus 3 (direto), 2 (substancial), 1 (relacionado). IDs não julgados contam como zero nas métricas, mas não foram avaliados como irrelevantes. Uma quinta coluna de avaliações separa, por aspecto, qual grupo responderia a cada metade das consultas compostas. A última contém o ID que deve ser recuperado literalmente no ensaio de dispositivos exatos.
- A bancada executa apenas o JS de busca do projeto (Node/V8) e contabiliza a primeira consulta e chamadas aquecidas. O arquivo de saída identifica tamanho e hash do índice, hash do motor e do conjunto, runtime e dados por consulta.
- A métrica top-k do projeto exige grau 2 ou 3. Explícitos casos que pedem contexto não entram no denominador primário de positivas; as negativas não têm alvo substantivo no acervo. Para questões compostas é possível recuperar um aspecto sem responder ao outro: a matriz separa esses resultados.
- Os 36 e 128 casos anteriores são regressões já conhecidas, não outro teste independente.

Rode na raiz do projeto; a 2.2 deve estar em outra pasta e o pacote WQF deve ser o original, não publicado (não há rede durante a execução).

```sh
node tests/search23/benchmark.cjs RAIZ_2.2 referencia > comparacao-2.2.json
node tests/search23/benchmark.cjs . candidato > comparacao-2.3.json
python tests/search23/summarize.py comparacao-2.2.json comparacao-2.3.json
python tests/search23/reproduce.py --base RAIZ_2.2 --candidate . --wqf RAIZ_WQF --output SAIDA --known
```

Acrescente `--browser` para medir sugestões frias/quentes, Enter→primeiro resultado e filtro de categoria. Requer Playwright no `NODE_PATH` e, quando necessário, o caminho do Chromium em `PORTAL_CHROMIUM`. Execute com servidor local, navegador idêntico e sistema ocioso. O console guarda duração de Playwright e não INP, dados de campo, WQF humano ou registro de busca real.

O avaliador original WQF considera grau 1 relevante e inclui perguntas ambíguas na amostra com julgamentos. Seu MRR/precisão terão outro denominador; as duas tabelas não devem ser convertidas entre si. O scorer não calcula Recall em positivos sem qrels completas. Um resultado bom do motor não comprova legibilidade jurídica nem valor do tira-dúvidas.

Para os comportamentos novos (artigo sem lei, artigo inexistente, pergunta composta com ou sem fontes, erro temporário e nova tentativa), execute `node tests/search23/journeys_v23.cjs .` com o ambiente de Playwright já configurado. São inspeções técnicas da interface, não medições humanas.
