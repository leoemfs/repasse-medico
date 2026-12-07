---
description: Monta a mensagem pronta para abrir uma sessão nova (curta, só com o que a próxima sessão precisa)
argument-hint: "[assunto da próxima sessão]"
---
Monte a mensagem para o Leonardo **colar numa sessão nova** deste repositório, sobre: $ARGUMENTS
(se vier vazio, use o próximo item pendente desta conversa ou de `docs/proximas-funcoes.md`).

Antes, confira em silêncio:
1. Tudo desta sessão está enviado (`git status`, nada sem push) e o PR dela está mesclado ou com o link pronto.
2. O que já está decidido sobre o assunto (em `docs/proximas-funcoes.md` ou nesta conversa) e o que ainda falta decidir.

**Nome da sessão:** se a próxima sessão **continua o mesmo assunto** desta (ex.: a parte G de uma melhoria), use **o mesmo nome desta sessão**, sem «parte 2» nem outro nome; só um assunto novo ganha nome novo. O app dá o nome à sessão pelas **primeiras palavras** da mensagem: por isso a mensagem **começa só com o nome**, sozinho na primeira linha, sem rótulo («Sessão:») nem pontuação. Exemplo: sessão atual «Conferência cruzada de USG», melhoria G → a nova também se chama «Conferência cruzada de USG».

Responda **só** com:
- uma linha: **«Nome da sessão nova:»** + o nome (o mesmo desta, se for continuação);
- uma linha: **«Mescle antes:»** + link do PR, se houver PR aberto desta sessão;
- o bloco da mensagem, pronto para copiar, no formato abaixo, com no máximo 13 linhas e **sem** histórico da conversa:

```
<nome da sessão — o mesmo desta, se for continuação>
Projeto: <nome do repositório>. Leia o CLAUDE.md e siga o método (P/M/G, prévia, economia).
Tarefa: <o que fazer, em uma ou duas frases>
Tamanho: <P | M | G> — <motivo em poucas palavras>
Já decidido: <decisões e números que importam; links de prévia aprovada, PR ou SOL>
Falta decidir: <perguntas abertas, ou «nada»>
Arquivos/dados: <onde está o que importa; arquivos reais a anexar de novo, se precisar>
Ao terminar: PR mesclado + diga se a sessão já pode ser excluída.
```

- por último, uma linha no formato **«Excluir sessão atual «<nome>»: sem PR aberto, merges concluídos, nada pendente.»** — só se os critérios do `/encerrar-sessao` estiverem cumpridos; senão, **«Ainda não excluir «<nome>»:»** + o que falta.
