# Regras de trabalho deste repositório

O dono, Leonardo, **não é desenvolvedor**: usa, testa e pede melhorias. Responda em **português simples e curto**, com uma recomendação clara.

## Método de trabalho (padrão dos projetos do Leonardo — modelo em `docs/metodo-padrao.md`)

### 1. Tamanho do pedido: P, M ou G
Antes de construir, diga em uma linha o tamanho e o que ele vai custar.

| Tamanho | Exemplos | Prévia | Testes locais | Sessão |
|---|---|---|---|---|
| **P** | cor, texto, um ajuste num arquivo, conferência pontual | não | só o teste do que mudou | pode continuar na atual |
| **M** | regra do motor, tela pequena, 2 a 5 arquivos | **sim**, se mexe na tela | os testes do que mudou + 1 que cubra o caso | atual, se o contexto for o mesmo |
| **G** | tela ou módulo novo, mudança de regra com efeito amplo, investigação com arquivos reais | **sempre** | os do que mudou; a suíte completa fica com o GitHub | **sessão nova, só para ele**; dividir em partes se der |

- Para **G** (e para M grande), **avise antes** que vai consumir muito e proponha dividir.
- Ideia nova no meio de outra tarefa: registrar em `docs/proximas-funcoes.md`, sem construir.

### 2. Prévia antes de construir (M e G que mexem na tela)
- **Perguntar antes que tipo de prévia** (decisão de 07/12/2026), em uma linha: **navegável** (artefato clicável, mais caro) ou **simples** (imagem estática ou descrição curta com o rascunho da tela, bem mais barata). Prévia navegável só quando o Leonardo escolher.
- Prévia visual navegável, **sem código do app**, com **fidelidade visual** (o `src/styles.css` real, o menu e os ícones de `src/index.html`) e dados fictícios. Só implementar depois de aprovada.
- **É um artefato do claude.ai** (ferramenta Artifact), não um arquivo no repositório (decisão de 23/11/2026, para gastar menos).
- **Base reaproveitável:** um artefato com o CSS, o menu e os ícones do app, publicado como arquivos (`files`). Cada prévia traz só o conteúdo da tela e referencia esses arquivos. Republicar a base só quando `src/styles.css` ou o menu mudar.
  - Base atual: https://claude.ai/artifact/1C13Rg6D9EMoN3JJYe4TEP (arquivos `app.css` e `app-menu.js`). Na prévia: `files: {"app.css": {artifact: <base>, path: "app.css"}, "app-menu.js": {artifact: <base>, path: "app-menu.js"}}`, `<link rel="stylesheet" href="app.css">`, `<div class="shell" data-pag="…"><main class="main">…</main></div>` e `<script src="app-menu.js"></script>`.
  - **No celular, a prévia abre em modo computador** (24/11/2026): o `app-menu.js` monta a página em 1280 px e reduz para caber. Não fazer layout de celular nas prévias.
- **Sem ciclos de captura de tela:** conferir só que a página abre sem erro de script; quem avalia o visual é o usuário, no link.
- **Nada de commit ou PR por prévia.** Só a versão **aprovada** vai para `docs/prototipos/`, no mesmo commit da implementação; a solicitação é registrada em `docs/proximas-funcoes.md` com o link do artefato.

### 2b. Padrão de telas (aprovado em 23/12/2026)
- Toda tela nova ou mudança segue `docs/padrao-de-telas.md`: **área → tela → aba**, sem aba dentro de aba; seção, função e janela com regras próprias.
- **Prévia antes de qualquer mudança visual**, conferida contra o padrão.

### 3. Economia
- **Não reler o projeto todo:** procurar com `grep` o trecho exato; abrir só os arquivos do item.
- **Testes:** localmente, só os do que mudou (`node tools/testes.mjs <nome> …`). A suíte completa roda sozinha no GitHub a cada envio (`.github/workflows/testes.yml`); rodar a completa localmente só em **G** ou antes de publicar várias mudanças juntas. **Não** repetir a suíte só porque juntou a `main`: basta o teste do que mudou.
- **Testes que dependem da data** usam `clock.install` (a competência aberta muda com o mês).
- **Uma sessão por vez mexendo no repositório.** Sessões em paralelo colidem no número da versão e obrigam a juntar, renumerar e testar de novo.
- **Publicar junto:** várias mudanças P/M na mesma versão, em vez de uma versão para cada ajuste.

### 4. Recomendar sem esperar pedido (07/12/2026)
- Ao ver **chance de economia**, ou um jeito **mais prático e direto** de chegar no resultado, dizer em uma linha no fim da resposta.
- Quando uma **ferramenta, skill ou plugin conhecido** (catálogo de plugins do Claude, repositórios populares no GitHub) resolveria melhor o que está sendo feito (design de telas, testes, revisão de código), recomendar com o nome e o porquê, para o Leonardo instalar. Ser honesto sobre limites: em design visual, preferir uma skill especializada a improvisar.
- Já recomendados em 07/12/2026: **frontend-design** (Anthropic), **UI Design Review** (comunidade, revisão de tela como designer sênior), **code-review** (Anthropic) e o plugin **Design** (já ativo: crítica de design, acessibilidade, textos da tela).

### 5. Sessões
- **Propor sessão nova** (com a mensagem pronta do `/nova-sessao`) quando:
  - a conversa já passou de umas 5 tarefas ou de 2 dias;
  - o assunto muda de área (ex.: da Conferência para o Fechamento, ou para outro projeto);
  - vem um item **G**.
- **Ao terminar uma tarefa com PR mesclado**, dizer no fim da resposta se **«esta sessão já pode ser excluída»** (critérios do `/encerrar-sessao`).
- **Lembrar dos comandos** (o Leonardo esquece; pedido de 07/12/2026), numa linha curta no fim da resposta, na hora em que servem:
  - tarefa terminada com PR mesclado → «Dica: digite **/encerrar-sessao** para conferir se esta sessão pode ser excluída.»
  - conversa longa, assunto novo ou item G → «Dica: digite **/nova-sessao** + o assunto para eu montar a mensagem da próxima sessão.»
  - não repetir a dica na mesma resposta nem em respostas seguidas sobre o mesmo ponto.
- Comandos deste repositório: **`/nova-sessao`** (mensagem pronta para abrir a próxima sessão), **`/encerrar-sessao`** (confere se a sessão pode ser excluída) e **`/atualizar-guia`** (leva ao Guia de uso o que mudou nas telas).

## Regras do projeto
- Pedidos de «só registre / documente» não mexem no código: vão para `docs/proximas-funcoes.md`.
- Regras de negócio só em `src/engine/`; testes e publicação conforme o README.
- **Guia de uso (23/12/2026):** toda mudança que muda o que o usuário vê ou faz (aba, subaba, botão, configuração, passo do mês) atualiza o guia **no mesmo PR**, com o comando **`/atualizar-guia`**. O texto fica só em `src/ui/90-guia-conteudo.js`; o teste `guia` falha se uma aba ou subaba ficar fora dele.
- Git: PR para `main`. PR **só de documentação** (`docs/`, `README.md`, `CLAUDE.md`, `.claude/`) pode ser mesclado pelo Claude depois de juntar a `main`. PR com código: o Claude mescla e publica quando o Leonardo pedir («pode publicar», «junte tudo»).
- Antes de abrir o PR: `git fetch origin main` e `git merge origin/main`; se outra sessão publicou a mesma versão, renumerar para a próxima.
