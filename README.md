# Lei Direta — edição de entrega

Biblioteca jurídica brasileira independente. Consulte a LGPD e outras leis em linguagem comum, pesquise o acervo no navegador, use ferramentas de estudo e, quando autorizado, converse com o assistente Groq. Christian de Oliveira Rodrigues — 2026.

## Abrir no Windows

- `ABRIR.cmd`: abre a distribuição pronta na porta 8010 (Python 3.10+).
- `CONFIGURAR-E-ABRIR.cmd`: prepara Rawline e Tailwind 3.4.19, reconstrói e verifica a distribuição.
- `VALIDAR-INTERFACE-WINDOWS.cmd --quick --current-only`: testes locais da interface, com Playwright instalado mediante autorização. Use `--full` para a matriz ampliada.
- `DIAGNOSTICAR-GROQ.cmd`: diagnóstico opcional da API. Configure a chave local no `.env`, com base em `.env.example`.

## Configurar o assistente

Crie `.env` na raiz (ao lado de `ABRIR.cmd`) copiando `.env.example`. A única linha necessária é `GROQ_API_KEY=sua_chave`. Sem chave, a IA fica indisponível e o acervo funciona normalmente. No Netlify, cadastre apenas `GROQ_API_KEY` nas variáveis de ambiente do painel, disponíveis para Functions. O modo online e o provedor Groq são selecionados automaticamente; a pesquisa externa ainda exige consentimento. Flags antigas são opcionais para testes; remova-as da instalação normal. Nunca publique `.env`.

## Publicar no Netlify

Use o repositório privado com `netlify.toml` na raiz. Execute `PREPARAR-PUBLICACAO.cmd` no Windows e inclua `dist/` no Git. O Netlify verifica os arquivos com `python3 tools/check_prebuilt.py`, publica `dist` e empacota `netlify/functions`. Configure os segredos no painel, nunca no Git. **Não arraste a pasta completa para Netlify Drop.** Somente `dist/` é público, e deploy estático isolado não inclui a IA. Consulte [o guia de publicação](docs/manual/PUBLICAR-NETLIFY.md).

A distribuição entregue usa o Tailwind 3.4.19 compilado anteriormente, com CSS editorial atualizado e fonte de sistema até a preparação da Rawline. O build local recompila o Tailwind e recalcula os hashes da PWA; o Netlify verifica a distribuição sem recompilá-la. Não altere `dist/` após o build.

[Documentação](docs/INDEX.md) · [Verificações da entrega](docs/quality/ENTREGA.md)
