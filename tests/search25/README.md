# F12 · suíte de pesquisa 2.5

**Reserve esta avaliação somente até congelar código, corpus e parâmetros.** Os 209 casos de `reserva.tsv` são consultas sintéticas brasileiras, escritas e anotadas separadamente da implementação (não humanas). Já foram usados para avaliar a 2.5; para futuras versões, são regressões conhecidas. Consulte o relatório em `docs/quality/v24/search-benchmark.md` para os conjuntos anteriores, agora todos usados como regressão.

## Reproduzir

Pré-requisitos: Node.js, Python 3.10+ e o Web Quality Framework 2.0 original ao lado das versões preservadas. A execução não consulta serviços externos.

```text
python tests/search25/reproduce.py --base24 CAMINHO_2.4 --candidate . --wqf CAMINHO_WQF --output CAMINHO_SAIDA
```

Se disponíveis, passe `--base23 CAMINHO_2.3 --base22 CAMINHO_2.2` para incluir comparações adicionais da matriz de 128 consultas. Não acrescente essas observações às demais amostras. `--only` seleciona conjuntos; `--lanes` seleciona configurações; `--baseline-only` omite a candidata; `--skip-history` omite os testes históricos complementares, mas mantém as baterias conhecidas de 225/162. Preserve e inspecione `execucao.json` se alguma configuração gerar erro.

`benchmark.cjs` retém os IDs ordenados, grupos pais normalizados, estados por aspecto, evidências e citações, sem registrar consultas de nenhum visitante. `summary.py` separa cartões, sugestões e resposta. Não compare tempos de Node com tempos de navegador. O anotador marcou graus 3 (direto), 2 (substancial) e 1 (contextual) por aspecto; itens não anotados contam zero no cálculo, mas não são atestados irrelevantes. Um documento relevante no top 5 não significa que o tira-dúvidas respondeu todos os objetivos. Rótulos textuais auxiliam auditoria e não foram entradas do motor.

Não complete ou aprove protocolo jurídico, UX com participantes, dispositivo físico ou validação Windows somente com esta suíte.
