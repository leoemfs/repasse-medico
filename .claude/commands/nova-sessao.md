---
description: Monta a mensagem pronta para abrir uma sessão nova (curta, só com o que a próxima sessão precisa)
argument-hint: "[assunto da próxima sessão]"
---
Monte a mensagem para o Leonardo **colar numa sessão nova** deste repositório, sobre: $ARGUMENTS
(se vier vazio, use o próximo item pendente desta conversa ou de `docs/proximas-funcoes.md`).

Antes, confira em silêncio:
1. Tudo desta sessão está enviado (`git status`, nada sem push) e o PR dela está mesclado ou com o link pronto.
2. O que já está decidido sobre o assunto (em `docs/proximas-funcoes.md` ou nesta conversa) e o que ainda falta decidir.

Responda **só** com:
- uma linha: **«Mescle antes:»** + link do PR, se houver PR aberto desta sessão;
- o bloco da mensagem, pronto para copiar, no formato abaixo, com no máximo 12 linhas e **sem** histórico da conversa:

```
Projeto: <nome do repositório>. Leia o CLAUDE.md e siga o método (P/M/G, prévia, economia).
Tarefa: <o que fazer, em uma ou duas frases>
Tamanho: <P | M | G> — <motivo em poucas palavras>
Já decidido: <decisões e números que importam; links de prévia aprovada, PR ou SOL>
Falta decidir: <perguntas abertas, ou «nada»>
Arquivos/dados: <onde está o que importa; arquivos reais a anexar de novo, se precisar>
Ao terminar: PR mesclado + diga se a sessão já pode ser excluída.
```

- por último, uma linha: **«Depois de abrir a sessão nova, esta pode ser excluída»** — só se os critérios do `/encerrar-sessao` estiverem cumpridos; senão, diga o que falta.
