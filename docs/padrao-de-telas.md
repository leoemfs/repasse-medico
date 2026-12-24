# Padrão de telas (aprovado pelo Leonardo em 23/12/2026)

O app tem só 3 níveis de navegação: **área**, **tela** e **aba**. Abaixo disso é conteúdo (**seção**) ou ação (**função**). **Não existe aba dentro de aba**: quando parecer preciso, vira outra tela. Prévia navegável de referência: https://claude.ai/artifact/AJsbFuRVX1fp3ugHnk7sBP (menu que abre em subitens e telas abertas em abas no topo, como no MV).

| Nível | O que é | Onde fica | Regras | Exemplos |
|---|---|---|---|---|
| Área | Um assunto do trabalho que agrupa telas. Não tem conteúdo próprio. | Item do menu com ▸/▾ | Só vira área com 2 telas ou mais; com uma só, o item do menu abre a tela direto. Nome de 1 a 3 palavras. | Conferência, Equivalências TUSS, Fechamento e envio, Contratos, Bases e regras |
| Tela | Um trabalho completo sobre um objeto (um relatório, um repasse, uma lista). | Subitem do menu; abre como aba no topo | Abre sozinha e pode ficar aberta ao lado de outras; não depende de outra estar aberta. Título = nome do menu. | Conferência cruzada, Correção de prestador, Repasse USG, Etapas do mês, Não conformidades |
| Aba | Um jeito diferente de ver o mesmo objeto da tela. | Linha de abas abaixo do título | No máximo 6. Nome de 1 a 3 palavras. Número só para pendência (vermelho quando trava o trabalho). Filtro não é aba. Conteúdo de outro objeto é outra tela. | Conferência cruzada › Prévia, Decisões, NCs e correções no MV, Aceite, Histórico |
| Seção | Um bloco de conteúdo com título dentro da aba. | Cartão | Título diz o que é, sem repetir o nome da tela. Seção de uso raro começa recolhida. | Releitura final, Ajustes do mês |
| Função | Uma ação do usuário. | Botão | Um botão principal (cheio) por aba; os outros contornados. Ações raras em «Mais ações ▾»; exportações em «Exportar ▾»; filtros em «Filtros ▾», menos a busca. Apagar/excluir sempre em vermelho e com confirmação, nunca solto em cada linha. | Registrar aceite, Reler o PDF, Exportar ▾ |
| Janela | Edição de um item só, por cima da tela. | Janela com título e botões fixos | Um «Salvar» só; obrigatórios com *; erro embaixo do campo. Muitos campos: abas dentro da janela. | Ficha do prestador, Editar unidade, Nova NC |

- **Topo da tela (23/12/2026, prévia `docs/prototipos/topo-padronizado-v3.png`):** título à esquerda; no meio, o aviso de sincronização da tela numa linha só, com o botão principal sempre à vista (clique abre os detalhes por cima, com as ações secundárias); à direita, operador e competência (selo aberta/fechada no canto). Telas abertas logo abaixo. Busca (Ctrl+K) no alto do menu lateral e estado do app no pé dele.
- **Ajuda da tela, «?» (24/12/2026; padrão entre os apps do Leonardo):** um «?» pequeno, num círculo, logo depois do título, abre o Guia de uso na seção que explica aquela tela. Já existe na Central do Faturamento (v0.8.2); **aqui ainda não foi aplicado** (ver «“?” em cada tela» em `proximas-funcoes.md`). O padrão é o lugar, o desenho e o comportamento; cada app faz o próprio código.
  - Aparece em toda tela que tem seção no guia. Não aparece no próprio guia nem em tela que ainda não funciona.
  - Se a aba tem seção própria no guia, abre a da aba; senão, a da tela.
  - Abre o guia sem busca antiga ligada. A tela continua aberta no topo, e voltar a ela traz a mesma aba.
  - Discreto: contorno neutro, com a cor de destaque só ao passar o mouse; dica «Como usar esta tela»; não sai na impressão.
  - O teste do guia confere o «?» de cada tela.
- **Avisos:** no máximo um aviso fixo por tela. Explicações em «Como funciona», recolhido, no fim da tela.
- **Nomes:** o mesmo nome não serve para duas coisas na mesma tela. Telas e abas com substantivo («Decisões»); botões com verbo («Registrar aceite»).
- **Teste para cada coisa nova:** é outro objeto? → tela. Outro jeito de ver o mesmo objeto? → aba. Um bloco de informação? → seção. Algo que o usuário faz? → função. Editar um item? → janela.
- **Prévia antes de qualquer mudança visual** (pedido de 23/12/2026), conferida contra estas regras.
