# F12 · Reproduzir a comparação do Lei Direta 2.4

A [reserva congelada](reserva.tsv) contém 162 consultas internas novas. SHA-256: `f27c2a740ae77be83815cef3d4cd2b0fc5b3b846c92e6bc706e07d9840e9e382`. Foi escrita e revisada por assistência de IA olhando apenas a 2.3 e os conjuntos anteriores, antes de observar a implementação 2.4. Nenhuma consulta vem de visitante, participante ou lista real de dados. A cobertura de famílias não representa a frequência de tráfego. Conjunto de engenharia não equivale a avaliação por pessoa independente.

A fixture tem classe/tema, texto, relevância graduada para IDs do acervo, facetas, referências literais e modo esperado. Nota 3 = alvo direto, 2 = substancial, 1 = contexto. Documentos não julgados contam zero nas contas, não explicitamente irrelevantes. Em uma pergunta composta, cada faceta é OU entre as rotas aceitas, e o conjunto é E. Em uma pergunta mista, as partes com suporte vêm primeiro e a indisponível por último: só se aprova o resultado se recuperar a parte legítima e não afirmar a outra. O avaliador não consolida arbitrariamente tipos de “sem resposta”: lei ambígua, tema amplo, falta de apoio e pedido real/privado são observados separadamente.

O novo top-k de 2.4 usa 88 perguntas respondíveis temáticas, inclusive as completas ou parcialmente respondíveis; os 19 casos de citação são medidos à parte por resolução e ID literal. A régua legada das 225 é preservada (171 respondíveis e 42 negativas). As 128 anteriores mais 36 históricas são regressões distintas; não somar números ou chamá-las de independentes. Não confundir top-k parcial com Recall. No WQF original, grau 1 também é relevante, e o denominador do MRR difere.

## CLI

Descompacte separadamente a versão 2.2, a 2.3 e o WQF original. Na raiz da 2.4, já compilada:

```powershell
python tests/search24/reproduce.py --base22 CAMINHO_2.2 --base23 CAMINHO_2.3 --candidate . --wqf CAMINHO_WQF --output SAIDA --include-historical
node tests/search24/benchmark.cjs . . 24 hybrid reserva
```

Variações `bm25`, `no-scope` e `no-segmentation` chamam as APIs expostas pela 2.4; os cruzamentos usam o motor de uma edição e o índice da outra. `--without-candidate` roda apenas referências. O pacote WQF deve fornecer seu `tools/search_metrics.py` não modificado. O avaliador interno e o WQF medem coisas diferentes; registre divergências e cobertura dos julgamentos.

Em laboratório Chromium, configure `NODE_PATH` com Playwright e o executável em `PORTAL_CHROMIUM` (se necessário), então:

```powershell
node tests/search24/interaction.cjs CAMINHO_DA_VERSAO 18
```

Nos tempos de digitação, p95 de 18 amostras fica perto do máximo; não é compromisso. Testes de acessibilidade, uso por pessoas e INP de campo não são estimados por este ensaio.

`node tests/search24/journeys.cjs .` testa a interface 2.4, não as versões anteriores. A execução retorna código 1 se houver caso observado com problema, mas grava o JSON de todos os casos — na versão avaliada, a consulta mista de estudo e pedido real ainda não separa as duas partes. Não troque o caso por outro para obter apenas aprovações.

Para reproduzir a referência logística, rode `python tests/search24/calibration.py CAMINHO_2.3` no ambiente de build que já contém NumPy e scikit-learn. A calibração não abre nem treina na reserva e não é aplicada ao portal.
