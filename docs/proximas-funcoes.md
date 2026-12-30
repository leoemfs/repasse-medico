# Próximas funções — requisitos registrados

Só o que ainda está **aberto** (aguardando aprovação, ideias e melhorias para depois) e as decisões que valem para as próximas. O que já foi feito, com as regras e os detalhes de cada versão, está em `docs/arquivo-proximas-funcoes.md` (arquivado em 24/12/2026); procure lá com `grep` quando precisar do histórico. Item novo entra aqui; quando for feito, vai para o arquivo.

**Entrar no Flow, o sistema da empresa** (pedido em 30/12/2026; plano futuro, **só documentado**): documento para a TI em `docs/integracao-flow.md`, com o que publicar, o backend proposto, cuidados com dados de pacientes, migração e perguntas.

**Revisão geral de 24/12/2026, o que NÃO precisa ser feito (medido):** (1) rolagem: o topo preso gasta cerca de 0,2 ms por movimento e, com ou sem o desfoque, a tela mantém 60 quadros por segundo mesmo com o processador 6 vezes mais lento (navegador de teste, não o computador real); (2) «mandar menos rodadas» na sincronização das conferências: **já existe** (retenção de 11/12/2026, `reterListaRodadas`): ficam só a última de cada relatório, as com aceite e a última do PDF anterior. Se a sincronização das conferências ainda pesar, medir o tamanho de `conferencias_compartilhadas.json` e partir para o Web Worker.

## Aguardando aprovação — Parte 2 da padronização: excesso de informação, cadastros e design (pedido de 23/12/2026; tamanho G; prévias simples em `/mnt/project-files/previas/padronizacao/`; lista: https://claude.ai/artifact/B42W9a9Dn5jcxy7daSCvEz)
Fechamento enxuto, Início com Andamento curto, ficha única do prestador (com máscaras, campos obrigatórios e exceções do IMG em linhas) e edição de unidades/faixas/convênios em janela. Construir numa sessão nova depois da aprovação.

## «?» em cada tela (registrado em 24/12/2026; tamanho P; **só documentado, ainda não aplicado**)
- Pedido do Leonardo: o «?» ao lado do título, que abre o Guia de uso na seção da tela, vira padrão entre os apps. Feito primeiro na Central do Faturamento (v0.8.2). Regras em `padrao-de-telas.md`, item «Ajuda da tela».
- Diferença daqui: o guia tem uma seção por área do menu, então as telas da mesma área (ex.: Repasse USG e Repasse IMG) abrem a mesma seção. `areaDaTela` (`src/ui/07-menu-abas.js`) já dá a área de cada tela, com o mesmo nome da seção em `GUIA`.
- Ao aplicar: conferir o lugar do «?» com o aviso de sincronização, que fica no meio da linha do título; prévia simples antes (regra das mudanças visuais); explicar o botão no guia e incluir a conferência no teste `guia`.

## ⚑ Lista de melhorias para fazer uma a uma (pedido de 23/12/2026; ordem recomendada)
Pedido do Leonardo: mais navegação, mais conteúdo útil na tela, sincronização estável (hoje dá uma leve travada), integração entre módulos (NC × Conferência × Bases × Contratos), melhor uso das bases e o ícone de Configurações. Fazer **um item por vez**, na ordem abaixo, marcando aqui quando entrar.

| # | Item | Tamanho | O que muda |
|---|---|---|---|
| 1 | **Ícone de engrenagem** em Configurações — **FEITO na v3.0.0-alpha.94** | P | Hoje o desenho (`src/index.html`, menu) parece um sol/brilho. Trocar por engrenagem e republicar a base das prévias (`app-menu.js`). |
| 2 | **Acabar com a travada de 30 s** — **1ª parte na v3.0.0-alpha.94** (abrir Equivalências, Bases, Configurações e NCs só confere a data do arquivo quando está tudo em dia; a sincronização das equivalências converte a base em texto uma vez, não dez, e só regrava a base do navegador quando mudou; teste: `test/consolidacao_v3.mjs`). Se ainda travar no uso real, a 2ª parte é o Web Worker | M | A cada 30 s o relógio da sincronização (`iniciarTimerSync`, `src/ui/29c-sincronizacao.js`) confere Equivalências, Configuração e NCs, e as junções comparam as bases inteiras com `JSON.stringify` na tela principal (ex.: `src/ui/29-pasta-raiz.js:280-296`). Plano: medir; olhar só a data do arquivo e pular quando nada mudou; levar a junção pesada para um Web Worker. |
| 3 | **Sincronização das conferências mais leve** — itens 3 e 4 viram o **padrão único de sincronização** (`docs/padrao-sincronizacao.md`, pedido de 23/12/2026; tamanho G em 3 partes, conversa própria) | M | O plano de 26/11 (seção «PRIORIDADE» abaixo): Web Worker, mandar só a última rodada de cada relatório e as com aceite; se precisar, um arquivo por pessoa.  **Partes 1 e 2 (núcleo) FEITAS na v3.0.0-alpha.97**: as cinco bases no núcleo comum. Falta: Conferências mais leves e o painel único (parte 3, com prévia). |
| 4 | **Um lugar só para a sincronização** | M | Um indicador com as 5 bases (Fluxo, Equivalências, Configuração, NCs, Conferências): última sincronização, quem gravou, conflitos e um botão «Sincronizar tudo». |
| 5 | **Projeto mais barato de manter** — **FEITO em 24/12/2026** (o que já foi feito desta lista foi para `docs/arquivo-proximas-funcoes.md`; o código da Conferência foi dividido em `src/ui/20-conferencia.js`, `20a-conf-resultado.js`, `20c-conf-linha.js`, `20d-conf-decisoes.js` e `20e-conf-roteiro.js`, sem mudar o uso; a pendência do teste `quadro_fechamento` que só falhava no GitHub saiu, porque ele passa) | P/M | Arquivar os itens já feitos desta lista em `docs/arquivo-proximas-funcoes.md` e dividir `src/ui/20-conferencia.js` (138 KB) em partes, sem mudar o uso. Cada sessão passa a ler menos. |
| 6 | **Contratos × Bases: um cadastro só de prestadores** — **FEITO na v3.0.0-alpha.113** (prévia aprovada em 23/12/2026: `docs/prototipos/cadastro-unico-23-12-v1.png`; teste: `test/cadastro_unico.mjs`) | M | Contratos tem a própria lista de prestadores (`src/engine/95-contratos.js`). Usar o cadastro de Bases e conferir o % do contrato com a faixa de repasse de Bases, com aviso quando divergir. |
| 7 | **Avisos do contrato na Conferência e no Fechamento** — **FEITO na v3.0.0-alpha.109** (teste: `test/contrato_avisos.mjs`) | M | Ao conferir ou fechar um prestador: «sem contrato», «contrato vencido ou vencendo», «não anexado ao MV». |
| 8 | **NC ida e volta com a Conferência e o Fechamento** — **FEITO na v3.0.0-alpha.109** (prévia aprovada em 23/12/2026; teste: `test/nc_ligacoes.mjs`) | M | Hoje só a Conferência leva para NCs. Da NC, abrir a linha exata na Conferência; no Fechamento, ver as NCs abertas do prestador; NC repetida do mesmo prestador gera alerta. |
| 9 | **Ficha do prestador** | G (em partes) | Clicar no nome em qualquer tela abre uma ficha: contrato e vigência, regra e % de Bases, NCs, relatórios da competência e valores dos últimos meses. |
| 10 | **Busca geral (Ctrl+K)** — **FEITO na v3.0.0-alpha.109** (teste: `test/busca_geral.mjs`) | M | Digitar prestador, paciente, atendimento ou código e ir direto para a tela certa. |
| 11 | **Contador na Conferência do menu** — **FEITO na v3.0.0-alpha.109** (teste: `test/menu_abas.mjs`) | P | Como já há em TUSS, NCs, Fechamento e Contratos: número de relatórios sem aceite. |
| 12 | **Voltar para onde estava** — **FEITO na v3.0.0-alpha.94** (cada tela guarda a posição da rolagem; abas e filtros já ficavam na memória; teste: `test/menu.mjs`) | M | Ao sair de uma tela e voltar, manter aba, filtros e rolagem (conferir o que já é lembrado antes de construir). |
| 13 | **Aba «Excluir do MV»** — **FEITO na v3.0.0-alpha.114** (prévia aprovada: https://claude.ai/artifact/C2uBAC2VrZc7iwskbSdffU; teste: `test/excluir_mv.mjs`) | M | Seção «Aba Excluir do MV» abaixo. |
| 14 | **Aviso do % de USG na Conferência** — **FEITO na v3.0.0-alpha.109** (prévia aprovada em 23/12/2026: `docs/prototipos/melhorias-23-12-v1.png`; teste: `test/pct_usg.mjs`) | M, prévia | Os avisos de 100%, acima de 75% e fora do contrato, hoje só no Fechamento. |
| 15 | **Comparação com os meses anteriores** — **FEITO na v3.0.0-alpha.109** (seção em Fechamento › Resumo do mês; teste: `test/comparacao_meses.mjs`) | M | No Fechamento, valor de cada prestador × média dos últimos 3 meses, com alerta de variação grande antes de enviar. |
| 16 | **Indicadores por pessoa** — **FEITO na v3.0.0-alpha.109** (tela «Produção por pessoa» na área Conferência, conforme o padrão de telas; teste: `test/producao_pessoa.mjs`) | M grande | Seção «Ideia: indicadores de conferência por usuário» abaixo. |
| 17 | **Revisão de design da Conferência e do Fechamento** | P (só revisão) | Com a skill UI Design Review (já instalada): lista de ajustes de hierarquia, textos e espaço; depois o Leonardo escolhe o que fazer. |

## Melhoria futura: Divisão do trabalho — meus cartões na cor de destaque (pedido de 09/12/2026; tamanho P; deixada para depois)
- Na Divisão do trabalho, os cartões do usuário ficam marcados com a cor de destaque escolhida em Configurações (borda de 2 px, faixa de 6 px à esquerda, fundo `color-mix(in srgb,var(--accent) 12%,var(--card))` e «Você» na cor). Os do outro usuário ficam neutros (fundo do cartão, borda `--line`, nome em `--muted`), sem o lilás atual.
- Já foi feito e desfeito (commit df18a83): basta reaplicar em `src/styles.css` (`git cherry-pick df18a83`; regras `.dv-cel.eu`, `.dv-cel.outro`, `.dv-quem` e o tema escuro do `.dv-cel.outro`). Teste: `test/fluxo_sync.mjs`.
## Ideia: indicadores de conferência por usuário (registrada em 09/12/2026; tamanho M grande, quase G; deixada para depois)
- Objetivo: ver a produção de cada pessoa na Conferência, ou seja, quem conferiu mais e quanto cada um fez.
- **A sincronização já existe** (v3.0.0-alpha.60): decisões, observações, rodadas e aceites vão para `conferencias_compartilhadas.json` com quem fez (`por` / `operador`), e qualquer lado sincroniza. Hoje só aparece um resumo na barra da Conferência (`resumoAutoresConf` em `src/engine/87c-conf-sync.js`). Não precisa de sincronização nova, só dos indicadores.
- Indicadores propostos, por pessoa e na competência escolhida: linhas decididas por tipo (aceitar para pagamento, resolvido no MV, dispensar laudo), observações, rodadas importadas, relatórios aceitos, ranking com a parte de cada um em %, e comparação com os meses anteriores já sincronizados. A confirmar: incluir as NCs registradas por pessoa?
- Limite: só conta o que foi feito a partir de 26/11/2026. Antes disso, o que foi feito ficou só no navegador de cada um e não guarda quem fez.
- Ao retomar: decidir se fica numa aba dentro da Conferência (recomendado, mais barato) ou numa tela nova de Indicadores, e o tipo de prévia (simples ou navegável). Fazer numa sessão nova, só para isso.

## Ideia: skill «método do Leonardo» no claude.ai (registrada em 07/12/2026; tamanho M; deixada para depois)
- Transformar o método (P/M/G, prévia, economia, recomendar sem pedido, /nova-sessao com o mesmo nome na continuação, /encerrar-sessao) numa skill pessoal do claude.ai, a partir de `docs/metodo-padrao.md` e do CLAUDE.md, para valer em qualquer projeto sem conectar este repositório.
- Cada projeto mantém um CLAUDE.md curto com as regras dele + «siga o método do Leonardo». Repositório universal (plugin com os comandos) fica para depois, se precisar.
## ⚑ PRIORIDADE da próxima melhoria — sincronização das conferências mais leve (pedido de 26/11/2026)
A v3.0.0-alpha.61 só sincroniza no aceite, mas quando roda ainda faz tudo na tela (lê rodadas, junta, monta e grava um JSON grande na rede). Plano, nesta ordem:
1. **Medir antes** com dados reais (relatório do Dr. Marcelo M. Yoshida, Ultramed Apucarana, 11/2026): tamanho de `conferencias_compartilhadas.json` e tempo da junção.
2. **Web Worker**: junção, JSON.parse/stringify fora da tela; só a barra mostra «Sincronizando…». (maior ganho na sensação de travar)
3. **Mandar menos rodadas**: só a última de cada relatório × unidade e as com aceite (o que o Fechamento e o histórico usam). **JÁ FEITO** pela retenção de 11/12/2026 (`reterListaRodadas`, aplicada depois da mescla).
4. Se ainda pesar: **um arquivo por pessoa** (`conferencias_<operador>.json`, cada um grava só o seu e lê o do outro) e **gzip** (CompressionStream).
Código atual: `src/engine/87c-conf-sync.js` (mescla) e `src/ui/29e-conf-sync.js` (pasta, barra, gatilhos); teste `test/conf_sync.mjs`.

## Nota de comunicação
O usuário prefere poucas perguntas por vez, sem listas numeradas longas. Ao responder, o campo de texto dele continua a numeração sozinho.

## Melhoria futura: botão «Filtros» em todas as telas (pedido de 11/12/2026; só registrar)
- Em toda tela com muitos filtros, mostrar só os principais e um botão **«Filtros»** que expande os demais.
- Um **seletor de quais filtros ficam à mostra** (ex.: «Mostrar sempre» em cada filtro da gaveta), lembrado no navegador.
- Exemplo da ideia na prévia do cartão «O que conferir» acima.
- **alpha.78:** o resumo do Power BI na linha das abas vira um cartão alternante, no mesmo espaço: mostra o arquivo e depois cada situação dos laudos «Só no laudo», troca a cada 4 s (para com o mouse em cima), tem ‹ › e «detalhes» com o texto completo. Prévia: `previas/power-bi-alternante-v1.png` (pasta do projeto).
