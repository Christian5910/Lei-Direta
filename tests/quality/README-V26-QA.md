# Repetir verificações da distribuição 2.6

Extraia as versões 2.4, 2.5 e 2.6 em pastas separadas. A execução abaixo usa só localhost, perguntas fictícias e perfis descartáveis. Não precisa de permissão de hospedagem e não modifica os ZIPs. Para **usar** a distribuição basta Python 3 com `ABRIR-WINDOWS.cmd`; Node/Playwright são dependências de teste, não de uso.

## Verificações do pacote

Execute na raiz de código da 2.6:

```text
python tests/quality/release_smoke_v26.py CAMINHO/Lei-Direta-2.6.zip --output smoke.json
python tests/quality/worker_revalidation_v26.py PASTA_24 PASTA_25 .
```

O primeiro extrai em caminho temporário com espaços, confirma CRC, conteúdo e pinos, usa o servidor do ZIP de fora de sua pasta e compara gzip com os bytes originais. O segundo reproduz o falso 304 dos ZIPs antigos quando têm datas de arquivo idênticas. Na 2.6, o servidor local envia os bytes atuais dos três arquivos de atualização, em vez de decidir só pela data. Essa mudança não verifica hospedagem externa. Nenhum dos dois executa `.cmd` no Windows a partir de Linux.

## Build e regressões

Em uma cópia descartável que pode ser reconstruída:

```text
python -m pip install -r requirements-build.lock
npm ci
python tools/build.py
python tests/quality/run_release_checks_v26.py --candidate . --base24 PASTA_24 --base25 PASTA_25 --legacy11 PASTA_DIST_1_1 --output RESULTADOS --matrix
```

As verificações de browser precisam de Playwright para Python, Playwright Node e axe-core (estes últimos resolvidos por Node), mais Chromium, Firefox e WebKit disponíveis no ambiente. `PORTAL_CHROMIUM` pode indicar o executável de um Chromium existente. Omita `--legacy11` se não tiver o ZIP 1.1; o teste correspondente fica não executado. Para apenas suites JS e integridade local, use `--no-browser`. O relatório guarda cada código de saída, inclusive falhas. A suíte editorial antiga continua intacta e exige o formato compacto sem referências por seção; a suíte v2.6 verifica a extensão de referências com igualdade exata, além dos invariantes antigos.

A atualização usa duas abas abertas, simula ausência de um recurso antes da instalação, confirma os hashes dos dois motores, detecta cache incompleto, repara e testa uma reversão local. Não equivale a instalação do sistema operacional.

## Navegador, pesquisa e desempenho

```text
node tests/quality/journeys_search_v26.cjs .
node tests/quality/performance_compare_v26.cjs PASTA_25 . desempenho.json 18
```

O primeiro repete os 17 cenários de pesquisa da 2.5 preservando os IDs, adapta os seletores para a edição e a continuidade sem pergunta no endereço, e acrescenta C18, M03 e as duas verificações de privacidade. Para reproduzir o comportamento anterior, defina `SEARCH_QA_LEGACY=1` e execute apontando à pasta extraída da 2.5. Use `QUALITY_BROWSER=chromium|firefox|webkit` para selecionar o motor do navegador. Uma pendência visível não equivale a uma resposta correta; C18 exige que cada aspecto apareça separadamente ou fique explícito como pendência, e não que todo texto já tenha fundamentação.

O segundo alterna a ordem 2.5/2.6 a cada contexto, com Chromium headless, página e índice reais, sem service worker nem cache HTTP. Registra latência até a sugestão fria e quente, o primeiro resultado, pesquisa longa e abertura da revisão, quando disponível. Separa tamanho bruto, compactação equivalente e bytes recebidos na rede. Mediana, p95 e heap são estimativas de laboratório: não medem aparelho físico, INP, leitor de tela nem tempo de leitura/decisão de uma pessoa.

Para um teste pessoal no Windows, use o [roteiro de 15–20 minutos](../../docs/validacao/primeira-sessao-windows-v26.md). Não preencha o roteiro como executado sem realizar a sessão.
