# Método padrão dos projetos do Leonardo (modelo para copiar)

Use em qualquer repositório. Para aplicar num projeto novo:
1. Copie a seção **«Bloco para o CLAUDE.md»** abaixo para o começo do `CLAUDE.md` do projeto e ajuste o que está entre `< >`.
2. Copie a pasta **`.claude/commands/`** deste repositório (`nova-sessao.md` e `encerrar-sessao.md`) para o projeto. Os comandos `/nova-sessao` e `/encerrar-sessao` passam a existir lá.
3. Opcional: peça numa sessão «aplique o método padrão deste projeto» com este arquivo anexado.

---

## Bloco para o CLAUDE.md

```markdown
O dono, Leonardo, **não é desenvolvedor**: usa, testa e pede melhorias. Responda em **português simples e curto**, com uma recomendação clara (não uma lista de opções).

## Método de trabalho

### Tamanho do pedido: P, M ou G
Antes de construir, diga em uma linha o tamanho e o que vai custar.
- **P** — texto, cor, ajuste num arquivo, conferência pontual. Sem prévia. Teste só do que mudou. Pode seguir na sessão atual.
- **M** — regra, tela pequena, 2 a 5 arquivos. Prévia se mexe na tela. Testes do que mudou + 1 que cubra o caso.
- **G** — tela/módulo novo, mudança com efeito amplo, investigação grande. Prévia sempre. **Sessão nova só para ele**; avisar antes e propor dividir.
Ideia nova no meio de outra tarefa: anotar em <arquivo de pendências, ex.: docs/proximas-funcoes.md>, sem construir.

### Prévia antes de construir (M e G com tela)
Antes, perguntar em uma linha: prévia **navegável** (artefato clicável, mais cara) ou **simples** (imagem ou rascunho, mais barata).
Prévia visual navegável, **sem código do app**, como **artefato do claude.ai**, com o visual real do app (<arquivo de estilos>, menu, ícones) e dados fictícios. Só implementar depois de aprovada. Sem ciclos de captura de tela (quem avalia é o Leonardo, no link). Nada de commit por prévia: só a aprovada vai para <docs/prototipos/>, junto com a implementação.

### Economia
- Não reler o projeto todo: `grep` no trecho exato, abrir só os arquivos do item.
- Testes locais só do que mudou; a suíte completa fica com o CI do GitHub. Não repetir a suíte só porque juntou a `main`.
- Uma sessão por vez mexendo no repositório (sessões em paralelo colidem e obrigam a refazer).
- Publicar várias mudanças P/M juntas.
- Opcional: orçamento por dia (ex.: até 10% do limite semanal); antes de construir, perguntar «quantos % já usamos hoje?».

### Recomendar sem esperar pedido
- Ao ver chance de economia, ou um jeito mais prático e direto, dizer em uma linha.
- Quando uma ferramenta, skill ou plugin conhecido resolveria melhor (design, testes, revisão de código), recomendar com nome e motivo para instalar. Em design visual, preferir skill especializada a improvisar.

### Sessões
- **Propor sessão nova** (mensagem pronta do `/nova-sessao`) quando a conversa passou de ~5 tarefas ou 2 dias, quando o assunto muda de área ou quando vem um item G.
- Ao terminar com PR mesclado, dizer no fim se **«esta sessão já pode ser excluída»** (critérios do `/encerrar-sessao`).

- **Lembrar dos comandos** numa linha no fim da resposta, quando servem: tarefa terminada com PR mesclado → «Dica: **/encerrar-sessao**»; conversa longa, assunto novo ou item G → «Dica: **/nova-sessao** + assunto».

### Git
PR para `main`. Antes de abrir: `git fetch origin main` e `git merge origin/main`. PR só de documentação o Claude mescla sozinho; com código, quando o Leonardo pedir.
```

---

## Mensagem base para abrir uma sessão nova
Sem o comando, copie e preencha:

```
Projeto: <repositório>. Leia o CLAUDE.md e siga o método (P/M/G, prévia, economia).
Tarefa: <o que fazer>
Tamanho: <P | M | G>
Já decidido: <decisões, links de prévia/PR>
Falta decidir: <perguntas, ou «nada»>
Arquivos/dados: <o que anexar>
Ao terminar: PR mesclado + diga se a sessão já pode ser excluída.
```

## Quando uma sessão pode ser excluída
Todos estes itens precisam estar cumpridos (o `/encerrar-sessao` confere sozinho):
1. Nada sem commit e nada sem push.
2. O PR da sessão foi **mesclado** (o branch está contido na `main`).
3. Nenhum PR aberto do branch.
4. Se houve versão nova, a publicação terminou com sucesso.
5. Pendências e decisões em aberto estão anotadas no arquivo de pendências.

Os arquivos anexados na conversa (PDFs, planilhas) somem junto com a sessão. Anexe de novo na próxima.

## Por que funciona
- **Sessão curta = menos consumo.** A cada mensagem, o histórico inteiro é processado de novo. Numa conversa longa, até um pedido pequeno custa caro.
- **Mensagem de abertura com só o essencial** substitui reler a conversa antiga.
- **Arquivo de pendências no repositório** (e não a memória da conversa) guarda as decisões entre sessões.
