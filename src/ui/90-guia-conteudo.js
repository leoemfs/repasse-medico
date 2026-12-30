/* ============================================================
 * Guia de uso: CONTEÚDO (pedido de 23/12/2026; prévia aprovada: docs/prototipos/guia-de-uso-v1.png).
 * Este arquivo é a única fonte do texto do guia. A tela (91-guia.js) só desenha o que está aqui.
 *
 * REGRA (CLAUDE.md, «Guia de uso»): toda mudança que muda o que o usuário vê ou faz numa tela (aba, subaba, botão,
 * configuração, fluxo) atualiza a seção dela aqui, no mesmo PR, e sobe GUIA_ATUALIZADO_EM. O comando /atualizar-guia
 * faz isso. O teste test/guia.mjs falha se um item do menu ficar sem seção.
 *
 * Campos de cada seção: id, grupo, titulo, pag (rota que o botão abre; vazio = sem botão), resumo, tempo (opcional),
 * passos [[título, texto]], subabas [[nome, texto]], significados [[rótulo, cor (variável CSS), texto]],
 * cuidados [texto], perguntas [[pergunta, resposta]]. Texto simples; **negrito** vira <b>.
 * ============================================================ */
const GUIA_ATUALIZADO_EM = '3.0.0-alpha.121';
const GUIA_GRUPOS = [['comece', 'Comece aqui'], ['mes', 'Trabalho do mês'], ['config', 'Configurações'], ['consulta', 'Consulta']];
const GUIA = [
  {
    id: 'mes-6-passos', grupo: 'comece', titulo: 'O mês em 6 passos', pag: 'inicio',
    resumo: 'A ferramenta ajuda a **conferir o repasse médico**: cruza o relatório de repasse do **MV** (o que foi faturado) com os laudos do **Apolo/Cloov** (o que foi laudado) e mostra o que pagar, o que corrigir e o que vira não conformidade.',
    passos: [
      ['Escolha a competência no topo', 'Competência é o mês de trabalho: a 01/2027 paga a produção de 12/2026. Use ‹ › no topo das telas do mês.'],
      ['Traga os arquivos do mês', 'Com a pasta raiz conectada, os PDFs do MV e as planilhas do Apolo e do Power BI chegam sozinhos. Confira em **Início › Arquivos do mês**.'],
      ['Resolva as equivalências pendentes', 'Em **Equivalências TUSS**, valide os títulos novos do Apolo. Sem equivalência, a linha não cruza e fica pendente.'],
      ['Confira cada relatório', 'Em **Conferência**, rode a conferência, decida as pendências (aceitar, NC ou resolvido no MV) e dê o **aceite do relatório**.'],
      ['Registre e envie as NCs', 'Em **Não conformidades**, revise os candidatos, registre o que é NC e exporte para o Qualiex.'],
      ['Feche e envie', 'Em **Fechamento e envio**, confira os valores de cada prestador, copie a prévia do e-mail, marque E-mail, NF recebida e NF ao Financeiro. No fim, **feche a competência** no Início.']
    ],
    cuidados: ['Os PDFs e planilhas são lidos só neste navegador. O que é compartilhado com a outra pessoa fica na pasta da rede.']
  },
  {
    id: 'primeira-vez', grupo: 'comece', titulo: 'Primeira vez: cadastros', pag: 'configuracoes',
    resumo: 'O que deixar pronto uma vez só, antes do primeiro mês. Depois disso, só ajustes.',
    passos: [
      ['Conecte a pasta raiz', 'Em **Configurações › Pastas e sincronização**, escolha a pasta «App repasse médico» na rede e permita o acesso. Use «Criar pastas da competência» para montar as pastas do mês.'],
      ['Seu nome', 'Em **Configurações › Geral**, informe o seu nome: ele fica registrado em cada decisão, aceite e alteração.'],
      ['Unidades', 'Em **Bases e regras › Unidades**, confira o nome de cada unidade como aparece no Apolo, o CNPJ e o % de USG.'],
      ['Prestadores e regras', 'Em **Bases e regras › Prestadores e regras**, use «Importar regras da planilha de controle» e ajuste o que for diferente em «Abrir ficha» de cada prestador: abas Identificação, Repasse, Contrato e Marcações, com um «Salvar ficha» só.'],
      ['Convênios e classes do IMG', 'Em **Bases e regras**, importe os convênios do Power BI, marque o SUS à mão e confira **Classes e valores IMG**.'],
      ['Contratos', 'Em **Contratos**, importe a planilha antiga de controle de contratos uma vez.']
    ]
  },
  {
    id: 'menu', grupo: 'comece', titulo: 'Menu, competência e favoritos', pag: '',
    resumo: 'Como andar pela ferramenta.',
    passos: [
      ['Menu lateral', 'O grupo **Trabalho do mês** tem as telas do dia a dia; **Configurações** tem os cadastros. O ☰ (ou Ctrl+B) recolhe o menu e deixa só os ícones. No pé do menu, a bolinha verde «Pronto» mostra que o aplicativo carregou.'],
      ['Topo das telas', 'Título à esquerda; no meio, o aviso de sincronização da tela, numa linha com o botão principal (clique no aviso para ver o caminho completo e as outras ações); à direita, o operador e a competência. Nas telas do mês, ‹ › troca a competência e o selo no canto diz se ela está aberta ou fechada. Bases, Equivalências, Configurações, Contratos e este guia valem para todas e não têm seletor. Ao rolar a tela, as guias ficam presas no alto; em **Configurações › Geral › Aparência** você escolhe se o topo inteiro também fica («Mais botões»).'],
      ['Favoritos', 'Abaixo do menu, o grupo **Favoritos**: clique em **+** e marque as telas que você mais usa. Cada atalho abre direto a tela, numa aba no topo. Ficam só no seu navegador.'],
      ['Busca geral (Ctrl+K)', 'Em qualquer tela, aperte **Ctrl+K** (ou clique em **Buscar**, no alto do menu lateral) e digite: acha telas, prestadores, pacientes da conferência aberta, NCs da competência e códigos TUSS. ↑↓ escolhe, Enter abre, Esc fecha.'],
      ['Números no menu', 'O número laranja ao lado de uma aba mostra o que está esperando: relatórios sem aceite (Conferência), equivalências pendentes, NCs abertas, etapas vencidas.']
    ]
  },
  {
    id: 'inicio', grupo: 'mes', titulo: 'Início', pag: 'inicio',
    resumo: 'O painel do dia: o que chegou, o que está andando e o que está parado esperando você.',
    passos: [
      ['Veja o dia e os marcos', 'No alto: a data, a competência e os próximos marcos (pagamentos, prazos). Clicar num marco abre as Etapas do mês.'],
      ['Confira os arquivos do mês', 'MV, Apolo e Power BI com «ok» ou «outro mês». Sem a pasta conectada, use «Carregar manualmente…».'],
      ['Veja o andamento', '«Andamento» resume o mês em 4 linhas: etapas, conferências, NCs e cobertura automática. O detalhe de cada etapa fica nas Etapas do mês.'],
      ['Confira a sincronização', 'Com a pasta raiz conectada, o painel **Sincronização com a pasta da rede** mostra as cinco bases divididas com a outra pessoa (Fluxo mensal, Equivalências TUSS, Configuração, Não conformidades e Conferências): o estado, quem mudou por último e quando, e o botão de cada uma («Resolver» quando os dois mudaram o mesmo item). «Sincronizar tudo» atualiza as cinco de uma vez, inclusive as Conferências, que fora daqui só sincronizam pelo botão delas.'],
      ['Resolva o «Pede você»', 'Lista o que está parado: relatórios sem conferência, rodadas sem aceite, equivalências pendentes, NCs abertas, descontos a conferir e etapas vencidas. Cada item tem o botão que leva até lá.'],
      ['Feche a competência no fim do mês', 'Depois de pago e encaminhado ao Financeiro, use «Fechar a competência…» no fim da página. Com ela fechada, nada muda sem «Reabrir…» com justificativa.']
    ],
    subabas: [['Relatórios do mês', 'A lista de PDFs do MV da competência, com a busca à vista e os outros filtros (grupo, unidade, finalidade e totais) em «Filtros ▾».']]
  },
  {
    id: 'conferencia', grupo: 'mes', titulo: 'Conferência', pag: 'conferencia', tempo: 'Uns 10 minutos por relatório',
    resumo: 'Cruza o relatório do **MV** com os laudos do **Apolo/Cloov** e mostra, linha a linha, o que está certo para pagar e o que precisa de decisão.',
    passos: [
      ['Escolha o relatório do MV', 'Em «O que conferir», selecione o PDF. Com a pasta raiz conectada, ele já aparece na lista, com o passo em que está («passo 2 de 6»).'],
      ['Confira a unidade, o médico e a tolerância', 'A unidade vem da pasta ou do nome do arquivo; o médico vem do cadastro do prestador. Clique em **Executar conferência**.'],
      ['Leia o topo do resultado', '«Para pagamento» (Devido + Aceito) em destaque e o valor de cada classe. Clique numa classe para filtrar a tabela. Se o contrato do prestador estiver vencido, vencendo, sem anexo no MV ou não existir, aparece um aviso com o link para Contratos. Se alguma linha de USG estiver com o % fora do esperado (100%, acima de 75%, abaixo de 35% ou diferente do contrato), um aviso amarelo aparece logo abaixo: corrija no MV antes do aceite; «Ver as linhas» filtra a Prévia.'],
      ['Decida as linhas pendentes', 'Abra a linha para ver MV × laudo lado a lado e escolha: **Aceitar para pagamento**, **Apontar como NC**, **Resolvido no MV** ou **Dispensar laudo**. Para várias de uma vez, marque as caixinhas e use a barra azul. A aba **Decisões** agrupa as pendências pela decisão que resolve mais linhas.'],
      ['Corrija no MV e reconfira', 'O que você marcou como «Resolvido no MV» continua pendente até reler o PDF novo: use «Reler o PDF da pasta e conferir de novo». As decisões continuam valendo.'],
      ['Peça as exclusões no MV', 'Quando o relatório tem HM, taxa, material, medicamento ou código cadastrado como não pago, aparece a aba **Excluir do MV** com o número vermelho do que falta pedir. Copie a lista para o faturamento, marque **Marcar exclusão pedida** e, depois da correção, **Reler o PDF e confirmar**: o que saiu fica verde, o que continua volta a vermelho. Esses itens já estão fora do valor.'],
      ['Faça a releitura final e dê o aceite', 'Na aba **Aceite do relatório**, confira as transferências e exclusões no relatório do MV, marque a releitura final e registre o aceite. Só o valor da rodada aceita vai para o Fechamento.']
    ],
    subabas: [
      ['Conferência cruzada', 'A tela principal, descrita acima. As abas do resultado: Prévia de conferência, Decisões, Excluir do MV (só quando há o que excluir), NCs e correções no MV, Aceite do relatório, Histórico e detalhes.'],
      ['Produção por pessoa', 'O que cada pessoa fez na competência: relatórios aceitos (e a parte de cada um), linhas decididas por tipo, NCs registradas, observações e rodadas, com a comparação com os dois meses anteriores. Conta só o que foi feito a partir de 26/11/2026; para ver o da outra pessoa, sincronize as conferências.'],
      ['Prestadores por unidade', 'Cada prestador por unidade e grupo (USG, IMG, Curitiba), com laudos no Apolo e relatório do MV: o que falta gerar ou conferir. «Abrir conferência» leva à Conferência cruzada do prestador.'],
      ['Correção de prestador', 'Para os relatórios genéricos (pasta «01 - Correção de prestador»): descobre qual médico laudou cada linha, para corrigir o prestador no MV.'],
      ['Histórico de rodadas', 'Todas as conferências feitas, com quem, quando e o valor. «Abrir na conferência» leva ao relatório para dar o aceite.']
    ],
    significados: [
      ['Devido', '--s-conferido', 'Conferido: MV e laudo batem. Entra no pagamento.'],
      ['Aceito', '--s-hm', 'Você aceitou para pagamento, com justificativa. Entra no pagamento.'],
      ['Pendente', '--s-pendente', 'Falta decidir. Não entra no pagamento até a decisão.'],
      ['Não conformidade', '--s-fat', 'NC registrada. Sai do pagamento.'],
      ['Excluído', '--s-cls', 'Taxa, material, medicamento e HM (fora da V3). Nunca entra no repasse.']
    ],
    cuidados: [
      'Se aparecer «Sem equivalência cadastrada», resolva antes em **Equivalências TUSS**: sem ela, o procedimento não cruza e a linha fica pendente.',
      'A observação na linha é só interna: não muda a classe e não vai para o e-mail do prestador.',
      '«Exportar Excel» fica em «Mais ações»; com um filtro ativo, aparece «Exportar só o filtrado».'
    ]
  },
  {
    id: 'equivalencias', grupo: 'mes', titulo: 'Equivalências', pag: 'equivalencias',
    resumo: 'As tabelas que ligam o laudo ao MV: o **título do laudo no Apolo** ao **código do procedimento no MV** (TUSS) e os **outros nomes de cada convênio e de cada médico**. É o que permite a conferência cruzar as duas pontas. Vale para todas as competências.',
    passos: [
      ['Veja as pendentes', 'O número no menu mostra quantas equivalências esperam validação. Clique em «pendentes» no topo.'],
      ['Valide ou corrija', 'Confira o par título → código. Valide, troque o código ou desative. Pode validar várias de uma vez marcando as linhas.'],
      ['Resolva os conflitos', 'Quando um título aponta para dois códigos, escolha: **Um ou outro** (qualquer código confirma), **Juntos** (regra composta: o exame gera as duas linhas, como USG + Doppler) ou **Só um código**.'],
      ['Comece pelo que mais destrava', 'A tela **O que mais destrava** ordena as pendências pelo número de linhas que cada uma libera na conferência.']
    ],
    subabas: [
      ['Base de equivalências', 'A lista completa das relações, com filtros por situação e confiança e os conflitos.'],
      ['Regras compostas', 'Títulos que valem por um código ou outro, ou por vários juntos (ex.: exame base e Doppler), e as somas.'],
      ['Títulos do Apolo', 'Um título por linha, com os códigos ligados a ele. Dá para criar uma regra composta daqui.'],
      ['O que mais destrava', 'O que resolver primeiro e a cobertura por prestador.'],
      ['Uso nas conferências', 'Quanto cada equivalência foi usada nas conferências, para achar as que sobram ou faltam.'],
      ['Nomes de convênios', 'Outros nomes do mesmo convênio (resumido no laudo, cortado no MV). As sugestões vêm dos arquivos abertos e entram como pendentes: **Validar** ou **Não é o mesmo**. Só o nome validado vale na conferência; o mesmo nome validado em dois convênios é conflito e não vale para nenhum até **Resolver…**.'],
      ['Nomes de médicos', 'Outros nomes do mesmo médico: como aparece no laudo (Apolo) e como está no cadastro do MV. Médico do laudo sem vínculo e com nome parecido no cadastro entra como pendente: **Validar** ou **Não é o mesmo**. Sem nome parecido, aparece como «sem prestador», com **Ligar a um prestador…**. O mesmo nome ligado a dois prestadores é conflito e não é aplicado até **Resolver…**.']
    ],
    cuidados: ['A base é compartilhada pela pasta da rede: o que você validar a outra pessoa também vê. Só equivalência **validada** vale na conferência.']
  },
  {
    id: 'nc', grupo: 'mes', titulo: 'Não conformidades', pag: 'nc',
    resumo: 'Registro das falhas de faturamento (procedimento não lançado, lançado errado, prestador incorreto, duplicidade) e envio para tratativa.',
    passos: [
      ['Revise os candidatos', 'A conferência separa os possíveis casos. Clique em «Revisar na aba Não conformidades», marque o que é NC e use **Registrar selecionadas como NC…**. O que não for, dispense.'],
      ['Registre à mão quando precisar', 'Use **+ Nova NC**, ou **Importar planilha manual** (abas PARTICULAR, CONVENIOS (FAT) e Correção de prestadores).'],
      ['Acompanhe e trate em lote', 'Filtre por aba e situação. A coluna **Observações** mostra o que foi registrado em cada NC (passe o mouse para ler o texto inteiro). Em lote: marcar como encaminhadas para tratativa, definir responsável, mudar situação ou levar para a competência seguinte.'],
      ['Volte à linha da Conferência', 'Clique na NC para abrir: **Abrir na Conferência** leva ao relatório do prestador com a tabela filtrada pela paciente. Se o mesmo prestador já tem NC da mesma natureza no mês, aparece o aviso «🔁 N NCs de …». No Fechamento, o botão «N NC(s)» na linha do prestador abre esta tela filtrada por ele.'],
      ['Acompanhe os indicadores', 'Em **Indicadores da competência**: NCs no mês (com a comparação com o mês anterior), quantas impactam o pagamento, % resolvidas, tempo médio até encaminhar para tratativa e até regularizar (dias úteis) e as abertas há mais de 10 dias úteis. Barras por natureza, unidade, prestador, responsável e de onde veio a NC. **Clique numa barra** para ver na tabela só as NCs daquele número; **Limpar filtro** volta a todas.'],
      ['Exporte para o Qualiex', '**Exportar para o Qualiex (.xlsx)** gera as três abas e a aba Indicadores, com os mesmos números da tela; depois, a ferramenta oferece marcar as NCs abertas como «Encaminhada para tratativa». NC «Não procede» não sai nas abas da planilha (continua nos indicadores).'],
      ['Use as situações e a observação padrão', 'Ao escolher a situação na NC, a **observação padrão** dela entra sozinha nas Observações (o que já estava escrito fica). Ex.: «Não procede» preenche «NC excluída durante o repasse pois não procede». A situação **Ressalva** manda o pagamento para a próxima competência. Para criar situações e naturezas, vá em **Bases e regras › Situações e naturezas de NC**.']
    ],
    subabas: [['Todas · Particular · Convênios · Correção de prestadores', 'As abas da lista, com a contagem de cada uma.']],
    cuidados: [
      'NC que não se confirmou: use **Não procede** em vez de excluir. A linha volta para a classe que tinha na conferência.',
      'Nome e atendimento do paciente são apagados depois do prazo de retenção (Configurações › Geral). Natureza, unidade e responsável ficam para os indicadores.'
    ]
  },
  {
    id: 'fechamento', grupo: 'mes', titulo: 'Fechamento e envio', pag: 'fechamento',
    resumo: 'Calcula o repasse de cada prestador com o valor das rodadas aceitas, acompanha as etapas do mês e controla o envio (e-mail, NF e Financeiro).',
    passos: [
      ['Acompanhe as Etapas do mês', 'Marcos da competência e o checklist de cada repasse, com os filtros Vencidas e Vencem em 3 dias.'],
      ['Abra o repasse', 'Repasse USG, IMG ou Curitiba (V3): cada prestador com o valor de cada unidade, BOARD, PLANTÃO, DESCONTOS e TOTAL. Preencha o que é do mês (plantão, descontos a conferir).'],
      ['Resolva os avisos', 'Na linha do prestador, o selo do contrato mostra «✓ Vigente» ou o problema (sem contrato, vencido, vence em N dias, não anexado ao MV), e «N NC(s)» abre as NCs dele. O selo «⚠ avisos» abre a lista embaixo do prestador: % fora da faixa, convênio sem tipo, variação acima do limite, linhas pendentes.'],
      ['Envie', '«Copiar prévia» copia o texto do e-mail. Na linha do prestador, marque **E-mail**, **NF recebida** e **NF ao Financeiro** (clicar grava a data de hoje; clicar de novo desfaz).'],
      ['Ajuste o mês', '«Ajustes do mês», embaixo da tabela, guarda descontos, NFs complementares e observações. Abre sozinho quando há desconto a conferir.'],
      ['Exporte', '«Exportar ▾», no topo, junta a planilha de controle, o resumo do mês e a pasta da competência. A data de pagamento aparece ao lado da situação.']
    ],
    subabas: [
      ['Etapas do mês', 'O checklist do mês, com as abas Acompanhamento, Quem faz o quê (divisão das unidades), Retrospectiva e Modelo e prazos.'],
      ['Repasse USG', 'Prestadores por faixa, com plantão e descontos.'],
      ['Repasse IMG', 'Produção, classe (A, B, C, D) e valor por unidade, mais as NFs complementares.'],
      ['Repasse Curitiba (V3)', 'Total da NF de cada médico V3 pela regra dele, com a memória de cálculo.'],
      ['Produção USG e classe', 'A produção de USG por unidade e a classe resultante de cada prestador do IMG.'],
      ['Resumo do mês', 'Totais por unidade, faixa e classe; prestadores por situação; variações. No fim, **Comparação com os 3 meses anteriores**: o valor de cada prestador ao lado da média dos meses anteriores, em vermelho quando passa do limite de variação; confira antes de enviar. (Antes se chamava «Indicadores».)']
    ],
    significados: [
      ['Verificar', '--s-pendente', 'Falta aceite em alguma rodada, ou há marca manual.'],
      ['Sem valores', '--s-cls', 'Nenhum relatório na competência.'],
      ['A enviar', '--s-ressalva', 'Conferido com aceite, e-mail ainda não enviado.'],
      ['Enviado', '--s-hm', 'E-mail marcado; aguardando a nota.'],
      ['Concluído', '--s-conferido', 'NF encaminhada ao Financeiro.']
    ],
    cuidados: [
      'A classe do IMG depende da produção de USG: confira e aceite todos os relatórios de USG antes de fechar o IMG.',
      'Enquanto algum prestador estiver sem aceite, a planilha sai marcada como **PRÉVIA**.',
      '«Ver como quadro» mostra as mesmas situações em colunas; «Ver como lista» volta.'
    ]
  },
  {
    id: 'contratos', grupo: 'mes', titulo: 'Contratos', pag: 'contratos',
    resumo: 'Controle dos contratos dos prestadores: situação, vencimentos, reajustes, aditivos e encerramentos. Fica numa pasta própria, separada da pasta do repasse.',
    passos: [
      ['Escolha a pasta dos contratos', 'Na primeira vez, aponte a pasta onde fica o «Controle de contratos.json». Cada contrato ganha uma subpasta para os arquivos.'],
      ['Importe a planilha antiga', 'Use **Importar planilha antiga** (CONTROLE DE CONTRATOS DE PRESTADORES) uma vez só.'],
      ['Acompanhe o Painel', 'Contratos por situação e por empresa, e os próximos vencimentos e revisões.'],
      ['Confira o cadastro com Bases', 'Código e nome do prestador vêm de **Bases → Prestadores**. Se algo diferir, o Painel mostra o cartão **Cadastro dos prestadores × Bases** (e a Lista, o selo «≠ Bases»): nome ou código diferente, «não realiza repasse» com contrato ativo, ou % de USG do contrato diferente do % de Bases. **Usar código e nome de Bases** corrige código e nome; o % você decide no contrato ou em Bases.'],
      ['Registre as mudanças', 'Novo contrato, aditivo ou encerramento, cada um na sua tela. «Exportar planilha de controle» gera o Excel.']
    ],
    subabas: [
      ['Contratos', 'Duas abas: **Painel** (resumo e próximos vencimentos) e **Lista** (busca e filtros por situação, empresa e unidade).'],
      ['Aditivos', 'Alterações de cada contrato.'],
      ['Encerramentos', 'Contratos encerrados, com forma, pedido e data efetiva.']
    ]
  },
  {
    id: 'bases', grupo: 'config', titulo: 'Bases e regras', pag: 'bases',
    resumo: 'Os cadastros que a conferência e o fechamento usam. Valem para todas as competências; cada alteração fica registrada com quem fez.',
    subabas: [
      ['Prestadores e regras', 'Código e nome de cada prestador (vêm do cabeçalho do PDF do MV), regras de USG, classe fixa, médicos V3, descontos e o lembrete do reajuste anual.'],
      ['Unidades', 'Lista das unidades. «Editar» ou «+ Unidade» abre uma janela com nome no Apolo (um por linha), CNPJ e % de USG, e um «Salvar» só; «Excluir unidade…» fica na janela, com confirmação. Embaixo, os parâmetros do fechamento.'],
      ['Faixas de USG', 'As faixas de repasse de USG (unidade, residente ou fixo) que cada prestador usa.'],
      ['Convênios', 'Tipo de cada convênio (Convênio, Particular, SUS). O tipo marcado à mão nunca é trocado por uma importação.'],
      ['Faturistas', 'Quem fecha a conta: usado como responsável nas NCs.'],
      ['Situações e naturezas de NC', 'Cadastre situações e naturezas novas. Cada situação **funciona como** uma das do app (Aberta, Encaminhada para tratativa, Em tratativa, Regularizada ou Não procede): é isso que decide se a linha trava, se sai nas planilhas e se conta nos indicadores. Marque «Paga na próxima competência» para uma situação como a **Ressalva**. A **observação padrão** entra sozinha na NC. Cadastradas não se apagam: **Desativar** tira da lista de escolha e mantém as NCs antigas.'],
      ['Classes e valores IMG', 'Cortes de produção (A, B, C, D) e valores por laudo. Fica no menu abaixo de «Avançado»: quase nunca muda.'],
      ['Tipo de item', 'Regras que separam procedimento, taxa, material e medicamento antes da equivalência. No alto, **Procedimentos que não são pagos**: cadastre o código TUSS (com o motivo) e, nas conferências seguintes, a linha fica fora do valor e vai para a aba «Excluir do MV». Atalho: «Não pagar este código…» na linha aberta da Conferência.'],
      ['Modalidades e HM V3', 'Qual modalidade do Apolo vale para cada grupo do MV e o HM que a V3 paga.'],
      ['Power BI', 'Base de consulta do faturamento. Não participa da conferência.']
    ],
    cuidados: ['Mudar uma base não muda rodadas antigas: cada rodada guarda a versão da base que usou. Para valer, rode a conferência de novo.']
  },
  {
    id: 'configuracoes', grupo: 'config', titulo: 'Configurações', pag: 'configuracoes',
    resumo: 'Preferências da ferramenta, pasta da rede, modelo do Excel e backup.',
    subabas: [
      ['Geral', 'Seu nome e a instituição ou setor (aparecem no topo, ao lado de «Operador»), os prazos (como a retenção dos dados de pacientes) e a **Aparência**: tema (automático, claro ou escuro), cor de destaque e o topo ao rolar a tela. «Mais tela» deixa só as guias presas no alto; «Mais botões» deixa o topo inteiro (aviso, operador, competência e guias). «Voltar ao padrão» desfaz as três escolhas.'],
      ['Conferência', 'Tolerâncias e o que a conferência considera por padrão.'],
      ['Pastas e sincronização', 'Pasta raiz da rede, criação das pastas da competência e do ano, e a situação da sincronização com a outra pessoa.'],
      ['Exportação', 'Colunas e modelo do Excel da conferência.'],
      ['Backup e dados', 'Exportar e restaurar backup, e cópia do histórico de rodadas.'],
      ['Sobre', 'Versão instalada e novidades.']
    ],
    cuidados: ['Faça backup com regularidade: conferências, aceites e NCs ficam neste navegador.']
  },
  {
    id: 'glossario', grupo: 'consulta', titulo: 'Glossário', pag: '',
    resumo: 'As palavras que aparecem nas telas.',
    subabas: [
      ['MV', 'O sistema de faturamento. Dele vem o relatório de repasse em PDF, por prestador e unidade.'],
      ['Apolo / Cloov', 'Onde ficam os laudos. A planilha de laudos do Apolo é o outro lado da conferência.'],
      ['Power BI', 'Planilha de consulta do faturamento: traz convênios e quem fechou a conta.'],
      ['Competência', 'Mês de trabalho do repasse. A competência paga a produção do mês anterior.'],
      ['Rodada', 'Cada vez que um relatório é conferido. Fica guardada, com quem fez e o resultado.'],
      ['Aceite', 'O fim da conferência de um relatório. Só o valor da rodada aceita vai para o Fechamento.'],
      ['Equivalência', 'O par título do laudo → código do MV.'],
      ['Regra composta', 'Um título que exige várias linhas no MV (ex.: USG com Doppler = exame + Doppler).'],
      ['Classe', 'Na conferência: Devido, Aceito, Pendente, NC ou Excluído. No IMG: faixa de produção A, B, C ou D.'],
      ['HM', 'Honorário médico lançado na conta. Fora da V3, não é pago e deve sair do MV.'],
      ['V3', 'Regra própria dos médicos de Curitiba.'],
      ['NC', 'Não conformidade: falha de faturamento que precisa ser corrigida e informada.']
    ]
  },
  {
    id: 'perguntas', grupo: 'consulta', titulo: 'Perguntas frequentes', pag: '',
    resumo: 'Dúvidas que costumam aparecer.',
    perguntas: [
      ['A linha ficou «Só no laudo». O que faço?', 'Tem laudo e não tem lançamento no MV. Se deveria ter, é NC (não lançado) ou correção de prestador. Se não precisa de lançamento (2ª página, laudo refeito), use «Dispensar laudo…».'],
      ['Corrigi no MV e a linha continua pendente.', 'Gere o PDF de novo no MV e use «Reler o PDF da pasta e conferir de novo». A linha sai quando o PDF novo não a tiver mais.'],
      ['O prestador está «Verificar» no Fechamento.', 'Falta o aceite de alguma rodada dele, há um desconto a conferir ou alguém marcou para verificar. O selo mostra o motivo.'],
      ['Os arquivos não aparecem.', 'Veja em Início › Arquivos do mês se a pasta está conectada e se o acesso foi liberado (botão «Liberar acesso»). Confira se o arquivo está na pasta da competência certa.'],
      ['A outra pessoa não vê o que eu fiz.', 'Vão para a pasta da rede o Fluxo, as NCs, as equivalências e as configurações compartilhadas. Conferências e aceites ficam no navegador de cada um.'],
      ['Mudei uma regra e o valor não mudou.', 'Rodadas antigas guardam a base que usaram. Rode a conferência de novo para valer a regra nova.']
    ]
  }
];
