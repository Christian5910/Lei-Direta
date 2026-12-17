<div align="center">
  <img src="assets/brand-mark.svg" alt="Logotipo do Lei Direta" width="128">
  <h1>Lei Direta</h1>
  <p><strong>A lei, em palavras comuns.</strong></p>
  <p>Uma plataforma educacional brasileira para compreender a legislação, conhecer direitos e estudar situações do cotidiano digital.</p>
  <img src="https://img.shields.io/badge/HTML5%20%26%20JavaScript-Local-123D2C?style=flat-square" alt="HTML5 e JavaScript">
  <img src="https://img.shields.io/badge/Tailwind%20CSS-3.4.19-123D2C?style=flat-square&amp;logo=tailwindcss" alt="Tailwind CSS 3.4.19">
  <img src="https://img.shields.io/badge/Python-3.10%2B-123D2C?style=flat-square&amp;logo=python" alt="Python 3.10 ou superior">
  <img src="https://img.shields.io/badge/PWA-Offline-FFDF53?style=flat-square" alt="PWA com suporte offline">
  <img src="https://img.shields.io/badge/IA-GPT--OSS--120B-FFDF53?style=flat-square" alt="GPT-OSS-120B">
</div>

## Sobre o projeto

Entender uma lei nem sempre é fácil. O Lei Direta reúne explicações em português claro, exemplos, referências oficiais e ferramentas interativas para ajudar estudantes, desenvolvedores e demais interessados a compreender a legislação brasileira.

A Lei Geral de Proteção de Dados (LGPD) é o tema central da plataforma. O acervo também aborda direitos digitais, direitos autorais, proteção de software, marcas, patentes e propriedade intelectual. As normas são apresentadas com seus principais assuntos, limites e relações com outras leis.

## O que você encontra

| Recurso | Finalidade |
| --- | --- |
| **Pesquisa global** | Encontre leis, artigos, conceitos e ferramentas por termos, números ou perguntas. |
| **Assistente IA** | Tire dúvidas com o GPT-OSS-120B via Groq, com apoio do acervo e pesquisa externa opcional. |
| **Biblioteca jurídica** | Estude temas, resumos legislativos, exemplos e fontes oficiais. |
| **Glossário contextual** | Consulte o significado de termos jurídicos sem abandonar a leitura. |
| **Ferramentas interativas** | Estude casos, organize acervos, compare modalidades de proteção e simule custos, prazos e consequências. |
| **Meu espaço** | Salve favoritos, anotações, inventários e dossiês no próprio navegador. |
| **PWA** | Instale a aplicação e acesse os recursos locais disponíveis offline após a preparação do cache. |

A interface foi desenvolvida com abordagem mobile-first, navegação adaptativa, tipografia Rawline e temas claro, escuro e de alto contraste.

## Tecnologias

- **Interface:** HTML semântico, JavaScript, Tailwind CSS 3.4.19 e Bootstrap Icons.
- **Geração e desenvolvimento:** Python, PowerShell e Tailwind Standalone CLI.
- **Inteligência artificial:** Groq API com o modelo `openai/gpt-oss-120b`.
- **Dados:** arquivos JSON e TXT, índice de pesquisa local e armazenamento no navegador.
- **PWA:** Web App Manifest, Service Worker e Cache Storage.
- **Hospedagem:** Netlify e Netlify Functions.

A arquitetura multipágina mantém a biblioteca, a pesquisa local e as ferramentas independentes da disponibilidade da IA.

## Executar localmente

Requisitos: Windows, Python 3.10 ou superior e conexão à internet na primeira configuração do compilador e das fontes.

Na raiz do projeto, execute:

```bat
CONFIGURAR-E-ABRIR.cmd
```

Para abrir uma distribuição já compilada, use `ABRIR.cmd`. O servidor local utiliza o endereço [http://127.0.0.1:8010](http://127.0.0.1:8010).

### Assistente IA (opcional)

Crie um arquivo `.env` a partir de `.env.example` e informe sua chave obtida no [console do Groq](https://console.groq.com/keys):

```env
GROQ_API_KEY=sua_chave_aqui
```

Reinicie o servidor. Sem uma chave, os recursos locais continuam disponíveis. Nunca envie o arquivo `.env` ao GitHub.

## Publicação no Netlify

Execute `PREPARAR-PUBLICACAO.cmd` para compilar os estilos, gerar a distribuição e verificar os recursos da PWA. Envie o projeto ao GitHub, incluindo `dist/`, e conecte o repositório ao Netlify.

O arquivo `netlify.toml` contém as configurações de publicação:

| Configuração | Valor |
| --- | --- |
| Build command | `python3 tools/check_prebuilt.py` |
| Publish directory | `dist` |
| Functions directory | `netlify/functions` |

Os arquivos gerados usam finais de linha LF para manter os hashes iguais no Windows e no Linux. A licença `OFL-Rawline.txt` é uma exceção: as cópias em `assets/fonts/` e `dist/` preservam os bytes exatos da origem, sem conversão pelo Git.

Para habilitar o assistente, configure `GROQ_API_KEY` nas variáveis de ambiente do Netlify, disponíveis para as Functions. Um deploy exclusivamente estático de `dist/` não inclui o backend da IA.

## Estrutura do projeto

```text
├── assets/       # Estilos, scripts, ícones e recursos visuais
├── data/         # Conhecimento jurídico e índices locais
├── design/       # Fonte do design system Tailwind
├── backend/      # Backend e corpus do assistente
├── netlify/      # Funções serverless
├── tools/        # Geradores, build e automação
├── tests/        # Testes e regressões
├── dist/         # Distribuição pública pré-compilada
└── netlify.toml  # Configuração de publicação
```

Para avaliar a interface no Windows, execute `VALIDAR-INTERFACE-WINDOWS.cmd`. O projeto utiliza o Web Quality Framework 2.0 e as diretrizes do Impeccable como referências para o desenvolvimento e a avaliação de qualidade.

## Privacidade e responsabilidade

Os favoritos, anotações e dossiês são armazenados localmente no navegador. O assistente envia a pergunta e o contexto necessário ao Groq mediante autorização do usuário. A pesquisa externa também depende de autorização.

O Lei Direta é um projeto educacional independente, sem vínculo com órgãos governamentais. As explicações e simulações têm finalidade informativa e não substituem a consulta à legislação vigente ou a orientação de um profissional habilitado. Respostas da IA podem conter erros ou informações desatualizadas.

---

<div align="center">
  <strong>Christian de Oliveira Rodrigues — 2026</strong><br>
  Desenvolvido para tornar o conhecimento jurídico mais acessível.
</div>
