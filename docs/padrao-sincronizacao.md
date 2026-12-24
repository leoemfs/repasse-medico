# Padrão único de sincronização pela pasta da rede (pedido de 23/12/2026)

Vale para **toda função que divide dados entre os dois usuários pela pasta raiz**. Hoje são cinco: Fluxo mensal, Equivalências TUSS, Configuração, Não conformidades e Conferências. Uma função nova que precise ser compartilhada **segue este padrão e usa o núcleo comum**; não ganha código de sincronização próprio.

## Por que um padrão
As cinco sincronizações nasceram em momentos diferentes e repetem o mesmo esqueleto em cinco arquivos (`src/ui/28-fluxo-sync.js`, `29-pasta-raiz.js`, `29b-cfg-sync.js`, `29d-nc-sync.js`, `29e-conf-sync.js`), cada uma com pequenas diferenças: quando dispara (ao gravar, ao abrir a tela, a cada 30 s, só pelo botão), como avisa, como trata conflito e quanto trabalho faz na tela principal. Isso gera travadas, comportamento diferente entre telas e correções que precisam ser feitas cinco vezes.

## A regra (10 pontos)

1. **Um arquivo por base, com cabeçalho igual.** `{ schema, versaoSchema, motor, atualizadoEm, atualizadoPor, ...dados }`. Base por competência fica na pasta da competência; base geral fica em `01 - Sistema`.
2. **Mescla de três vias, sempre.** Minha versão × versão da pasta × última versão sincronizada (a «base», guardada no navegador). O que só um mudou entra sozinho. O que os dois mudaram no mesmo item vira **conflito**. A mescla fica no motor (`src/engine/`), sem tela, e é testada sem navegador.
3. **Conflito: uma regra por base, declarada.** Ou «o mais recente vale» (decisões e observações da Conferência, registros com quem e quando), ou «escolha explícita» (equivalências, configuração, NCs, Fluxo). Nunca as duas na mesma base.
4. **Gravar com segurança.** Antes de gravar, confere se o arquivo da pasta ainda é o que foi lido (data). Depois de gravar, relê e confere o texto. Se a outra pessoa gravou no meio, mescla de novo (até 3 vezes) e, se não conseguir, fica em «erro» com o que fazer. Nada se perde: o que não foi para a pasta fica no navegador e vai na próxima.
5. **Só trabalha quando algo mudou.** Conferir custa só ler a **data do arquivo**. A sincronização inteira (ler, mesclar, gravar) só roda quando a data mudou ou quando há mudança minha pendente. Cada base vira texto **uma vez** por sincronização, e a base no navegador só é regravada quando mudou.
6. **Os mesmos gatilhos para todas.**
   - Ao gravar algo meu: agenda a sincronização daquela base (espera curta, junta vários cliques numa gravação só).
   - A cada 30 s, com a janela visível: só confere a data dos arquivos.
   - Ao abrir a tela da base: só confere a data, exceto se houver pendência (conflito, juntar, erro); aí sincroniza e mostra o diálogo.
   - Ao trocar a competência: sincroniza as bases da competência nova.
   - Ao abrir o app: Fluxo, Equivalências, Configuração e NCs ao mesmo tempo, sem diálogo (alpha.118).
   - Botão «Sincronizar tudo»: força todas, uma de cada vez, com diálogo.
   - Exceção declarada só quando necessária e escrita aqui (hoje: Conferências só pelo botão, desde a alpha.62; revisar quando a Conferência ficar leve).
7. **Nunca travar a tela.** Uma sincronização por vez por base (fila de «pendente»), nenhuma espera bloqueante, e o trabalho pesado (mesclar e converter bases grandes) **fora da tela principal** (Web Worker) quando a base passar de um tamanho combinado.
8. **Estados com os mesmos nomes e textos.** `off` (só neste navegador) · `ok` (sincronizado) · `sincronizando` · `permissao` (liberar acesso) · `conflito` (N para escolher) · `juntar` (primeira vez com as duas bases) · `erro` (sem acesso, mudanças guardadas no navegador). Cada estado tem um único texto e um único botão.
9. **Um lugar só para ver.** Uma barra/painel de sincronização com as cinco bases: estado, última mudança (quem e quando) e «Sincronizar tudo». As barras de cada tela mostram a mesma informação, com o mesmo componente.
10. **Testado do mesmo jeito.** Cada base tem o mesmo roteiro de teste com dois usuários e a pasta simulada: mudança só de um, dos dois em itens diferentes, conflito no mesmo item, gravação simultânea, sem acesso à pasta, e «sem mudança não regrava nada».

## Núcleo comum (como fica no código)
- `src/ui/27s-sync-nucleo.js` (o nome com «27s» faz o núcleo carregar antes das bases, inclusive do Fluxo, que o usam ao carregar): `criarSincronizacao(spec)` faz os pontos 4 a 9 uma vez só. Cada base passa só o que é dela:
  `{ id, rotulo, arquivo, schema, pasta(chave, criar), porCompetencia, ler() → partes locais, base(chave), mesclar(local, remoto, base), aplicar(partes), gravarBase(chave, partes), regraConflito, dialogoConflito?, telas: ['#nc'] }`.
- A mescla de cada base continua no motor (`51-eq-sync.js`, `56-cfg-sync.js`, `85-fluxo-sync.js`, `87b-nc-sync.js`, `87c-conf-sync.js`).
- `29c-sincronizacao.js` passa a ser só o registro das bases, o relógio e o «Sincronizar tudo».

## Ordem de implementação (item G, em partes; cada parte numa versão)
1. **Parte 1:** núcleo comum + Equivalências, Configuração e NCs migradas para ele (as três mais parecidas). Mesmo comportamento, menos código. Teste do roteiro comum para as três. **FEITA na v3.0.0-alpha.97** (`test/sync_padrao.mjs`, 34 verificações). O teste achou e a parte 1 corrigiu um vai e vem antigo: com os mesmos itens em ordem diferente, os dois navegadores regravavam a pasta a cada 30 s; agora mesmo conteúdo em outra ordem não conta como mudança. Também passou a valer para as três: a base guardada no navegador só é regravada quando mudou, e abrir a tela com pendência (conflito, juntar, erro) sincroniza já com o diálogo.
2. **Parte 2:** Fluxo e Conferências no núcleo. Conferências mais leves (só a última rodada de cada relatório e as com aceite) e decisão sobre voltar a sincronizar sozinha. **Núcleo FEITO junto, na v3.0.0-alpha.97:** Fluxo e Conferências passaram para o núcleo sem mudar a tela (cada uma mantém a sua barra até o painel único da parte 3) e o roteiro de `test/sync_padrao.mjs` cobre as cinco bases (54 verificações). Ficam para depois, com medição e prévia: Conferências mais leves e a decisão sobre voltar a sincronizar sozinha. Na troca, abrir o Fluxo com tudo em dia passou a só conferir a data do arquivo (antes sincronizava inteiro), como as outras bases.
3. **Parte 3:** painel único de sincronização e Web Worker para as bases grandes, se a medição com a pasta real mostrar que ainda trava. **Painel FEITO na v3.0.0-alpha.107** (prévia aprovada em 23/12/2026): no Início, abaixo do cartão da pasta raiz, as cinco bases numa tabela com estado, quem mudou e quando, arquivo, o botão de cada uma e «Sincronizar tudo» (que inclui Conferências). O resumo «Fluxo: … · Equivalências: …» do cartão da pasta raiz saiu (repetia o painel). Web Worker: só se a medição com a pasta real mostrar que ainda trava.

Já feito antes do padrão (v3.0.0-alpha.94): abrir Equivalências, Bases, Configurações e NCs só confere a data quando está tudo em dia; equivalências convertidas em texto uma vez e base do navegador regravada só quando muda.
