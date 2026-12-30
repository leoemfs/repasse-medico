/* ============================================================
 * Não conformidades (SOL-F3)
 * - Nada vira NC sozinho: as análises só apontam candidatos; o usuário registra.
 * - Natureza padronizada + detalhe livre + observações: os indicadores somam pela natureza
 *   e o texto continua do jeito que a equipe escreve.
 * - Competência da NC = mês de trabalho (produção + 1), a mesma chave do Fluxo mensal.
 * - Dados de pacientes ficam só neste navegador e são apagados após o prazo de retenção
 *   (padrão 60 dias a partir do registro); o restante da NC fica para os indicadores.
 * ============================================================ */
const SCHEMA_NC = 'repasse-medico/nao-conformidades';
/* Pedido de 09/12/2026: «Em ressalva» — NC de Duplicidade nasce aqui e espera a revisão do usuário antes de virar NC
 * (confirmar → Aberta; descartar → Não procede). Enquanto em ressalva não conta como NC (indicadores, Qualiex, competência
 * seguinte) e a linha fica Pendente no fechamento. */
/* Pedido de 30/12/2026: «Enviada ao Qualiex» passa a «Encaminhada para tratativa» (o id continua «enviada»; a planilha
 * antiga com o nome velho continua sendo lida). As situações e naturezas podem ser cadastradas em Bases e regras. */
const SITUACOES_NC_PADRAO = { ressalva: 'Em ressalva', aberta: 'Aberta', enviada: 'Encaminhada para tratativa', tratativa: 'Em tratativa', regularizada: 'Regularizada', 'nao-procede': 'Não procede' };
const SITUACAO_NC = { ...SITUACOES_NC_PADRAO };   // montado de novo por aplicarCadastroNC (mesmo objeto)
const CATEGORIA_NC = { particular: 'Particular', convenio: 'Convênios (faturamento)', prestador: 'Correção de prestadores' };
// Filtro «Convênio e particular» (11/12/2026): vale em todas as abas, inclusive na correção de prestadores, para decidir
// se a NC vai para o faturamento (convênio) ou para a gestão da unidade (particular).
const TIPO_CONV_NC = { convenio: 'Convênio (faturamento)', particular: 'Particular (gestão da unidade)', sus: 'SUS', sem: 'Sem convênio informado' };
// Tipo pelo cadastro de Bases → Convênios; sem tipo cadastrado, o nome com «PARTICULAR» conta como particular e o resto como convênio.
// Usado também no filtro e na coluna «Conv.» da Conferência.
function tipoConvenioDoNome(cfg, nome) {
  if (!String(nome || '').trim()) return 'sem';
  const t = tipoConvenio(cfg, nome);
  if (t === 'SUS') return 'sus';
  if (t === 'PARTICULAR') return 'particular';
  if (t === 'CONVENIO') return 'convenio';
  return /PARTICULAR/.test(norm(nome)) ? 'particular' : 'convenio';
}
const tipoConvenioNC = (cfg, nc) => tipoConvenioDoNome(cfg, nc.convenio);
// Ordem de exibição. «impacta» é só o valor inicial de «Impacta pagamento»; o usuário decide.
const NATUREZAS_NC = [
  { id: 'prestador-incorreto', nome: 'Prestador incorreto', impacta: true },
  { id: 'nao-lancado', nome: 'Procedimento não lançado na conta', impacta: true },
  { id: 'guia-negada', nome: 'Guia negada — cobrança particular', impacta: false },
  { id: 'conta-aberta', nome: 'Conta aberta (não repassada)', impacta: true },
  { id: 'lancado-incorreto', nome: 'Procedimento lançado incorretamente na conta', impacta: true },
  { id: 'apos-geracao', nome: 'Remessa ou conta fechada após a geração do repasse', impacta: true },
  { id: 'sem-remessa', nome: 'Conta fechada sem remessa', impacta: true },
  { id: 'duplicidade', nome: 'Duplicidade', impacta: false },
  { id: 'sem-atendimento', nome: 'Laudo sem atendimento no MV', impacta: true },
  { id: 'outras', nome: 'Outras', impacta: false }
];
const NATUREZAS_NC_PADRAO = NATUREZAS_NC.map(n => ({ ...n }));
const NATUREZA_NC = Object.fromEntries(NATUREZAS_NC.map(n => [n.id, n]));

/* ---------- Cadastro de situações e naturezas (pedido de 30/12/2026) ----------
 * cfg.situacoesNC: [{id, nome, base, obs, proxima, ativo}]. As do app (SITUACOES_NC_PADRAO) só mudam a observação padrão
 * (e o nome, exceto «Em ressalva»). As cadastradas (id «sit-…») «funcionam como» uma das do app (base): é a base que
 * decide se a linha trava, se sai nas planilhas e se conta nos indicadores. proxima = além disso, o pagamento vai para a
 * competência seguinte (como o faturamento retroativo). Cadastrada não se apaga: desativada, sai da lista de escolha.
 * cfg.naturezasNC: [{id, nome, impacta, ativo}], do mesmo jeito (id «nat-…» para as cadastradas). */
const BASES_SIT_NC = ['aberta', 'enviada', 'tratativa', 'regularizada', 'nao-procede'];
const OBS_SIT_NC_PADRAO = { enviada: 'Encaminhada para tratativa.', 'nao-procede': 'NC excluída durante o repasse pois não procede (não sai nas planilhas, não trava o repasse e não retira valor).' };
const SITUACOES_NC_CADASTRO_PADRAO = [{ id: 'sit-ressalva-proxima', nome: 'Ressalva', base: 'aberta', proxima: true, obs: 'Pagamento para a próxima competência.', ativo: true }];
const _sitNC = { base: {}, obs: {}, proxima: new Set(), inativas: new Set() }, _natNCInativas = new Set();
const sitBaseNC = id => _sitNC.base[id] || id;
const sitProximaNC = id => _sitNC.proxima.has(id);
const obsPadraoSitNC = id => _sitNC.obs[id] || '';
const nomeSitNC = id => SITUACAO_NC[id] || id || '';
const nomeNatNC = id => NATUREZA_NC[id]?.nome || id || '';
// Para as listas de escolha: só as ativas (mais a atual da NC, para não sumir da edição).
const situacoesEscolhaNC = (atual = '') => Object.entries(SITUACAO_NC).filter(([k]) => !_sitNC.inativas.has(k) || k === atual);
const naturezasEscolhaNC = (atual = '') => NATUREZAS_NC.filter(n => !_natNCInativas.has(n.id) || n.id === atual);
const ehSitCadastradaNC = id => /^sit-/.test(id || '');
const ehNatCadastradaNC = id => /^nat-/.test(id || '');
let _cadNCChave = null;
function aplicarCadastroNC(cfg) {
  const sits = Array.isArray(cfg?.situacoesNC) ? cfg.situacoesNC : SITUACOES_NC_CADASTRO_PADRAO, nats = Array.isArray(cfg?.naturezasNC) ? cfg.naturezasNC : [];
  const chave = JSON.stringify([sits, nats]); if (chave === _cadNCChave) return;
  _cadNCChave = chave;
  for (const k of Object.keys(SITUACAO_NC)) delete SITUACAO_NC[k];
  Object.assign(SITUACAO_NC, SITUACOES_NC_PADRAO);
  _sitNC.base = {}; _sitNC.obs = { ...OBS_SIT_NC_PADRAO }; _sitNC.proxima = new Set(); _sitNC.inativas = new Set();
  for (const s of sits) {
    if (!s || !s.id) continue;
    const padrao = !!SITUACOES_NC_PADRAO[s.id];
    if (!padrao && !ehSitCadastradaNC(s.id)) continue;
    const nome = String(s.nome || '').trim();
    if (nome && s.id !== 'ressalva') SITUACAO_NC[s.id] = nome; else if (!padrao) SITUACAO_NC[s.id] = s.id;
    if (s.obs !== undefined) _sitNC.obs[s.id] = String(s.obs || '');
    if (!padrao) {
      _sitNC.base[s.id] = BASES_SIT_NC.includes(s.base) ? s.base : 'aberta';
      if (s.proxima && ['aberta', 'enviada', 'tratativa'].includes(_sitNC.base[s.id])) _sitNC.proxima.add(s.id);
      if (s.ativo === false) _sitNC.inativas.add(s.id);
    }
  }
  NATUREZAS_NC.length = 0; _natNCInativas.clear();
  for (const n of NATUREZAS_NC_PADRAO) NATUREZAS_NC.push({ ...n });
  for (const n of nats) {
    if (!n || !n.id) continue;
    const atual = NATUREZAS_NC.find(x => x.id === n.id), nome = String(n.nome || '').trim();
    if (atual) { if (nome) atual.nome = nome; if (typeof n.impacta === 'boolean') atual.impacta = n.impacta; continue; }
    if (!ehNatCadastradaNC(n.id)) continue;
    NATUREZAS_NC.splice(NATUREZAS_NC.findIndex(x => x.id === 'outras'), 0, { id: n.id, nome: nome || n.id, impacta: !!n.impacta, cadastrada: true });
    if (n.ativo === false) _natNCInativas.add(n.id);
  }
  for (const k of Object.keys(NATUREZA_NC)) delete NATUREZA_NC[k];
  for (const n of NATUREZAS_NC) NATUREZA_NC[n.id] = n;
  for (const k of Object.keys(SITUACAO_POR_TEXTO)) delete SITUACAO_POR_TEXTO[k];
  Object.assign(SITUACAO_POR_TEXTO, Object.fromEntries(Object.entries(SITUACAO_NC).map(([k, v]) => [norm(v), k])), { [norm('Enviada ao Qualiex')]: 'enviada' });
}
// Observação ao mudar de situação: acrescenta o texto padrão da nova situação, sem apagar o que já estava escrito.
function obsComPadraoNC(obs, situacao) {
  const t = obsPadraoSitNC(situacao), atual = String(obs || '').trim();
  if (!t || atual.includes(t)) return atual;
  return atual ? `${atual} ${t}` : t;
}
// Leitura do texto livre da planilha manual. A ordem importa: a primeira regra que casar define a natureza.
const REGRAS_NATUREZA = [
  ['prestador-incorreto', /PRESTADOR INCORRETO/],
  ['apos-geracao', /APOS A GERACAO|REMESSA NAO ENTREGUE/],
  ['sem-remessa', /SEM REMESSA/],
  ['guia-negada', /GUIA NEGADA/],
  ['nao-lancado', /NAO LANCADO|FALTANTE/],
  ['lancado-incorreto', /INCORRET/],
  ['conta-aberta', /CONTA ABERTA|ATENDIMENTO ABERTO/],
  ['duplicidade', /DUPLICA|DOIS ATENDIMENTOS/],
  ['sem-atendimento', /NAO POSSUI ATENDIMENTO|SEM ATENDIMENTO/]
];
function naturezaPorTexto(texto) {
  const t = String(texto || '').trim(), n = norm(t);
  if (!n) return { natureza: 'outras', detalhe: '' };
  const id = (REGRAS_NATUREZA.find(([, re]) => re.test(n)) || ['outras'])[0];
  if (id === 'outras') return { natureza: id, detalhe: t };
  const parenteses = t.match(/\(([^)]*)\)\s*$/);
  return { natureza: id, detalhe: parenteses ? parenteses[1].trim() : '' };
}
// Texto da natureza como vai para a planilha: «PROCEDIMENTO NÃO LANÇADO NA CONTA (RX PATELA)».
function textoNatureza(nc) {
  const base = nc.natureza === 'outras' ? '' : nomeNatNC(nc.natureza).toUpperCase();
  if (!base) return nc.detalhe || 'OUTRAS';
  return nc.detalhe ? `${base} (${nc.detalhe})` : base;
}

/* ---------- Competência ---------- */
// Produção de setembro é repassada (e tem as NCs tratadas) na competência de outubro.
function competenciaDaProducao(d) {
  if (!d) return '';
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  return chaveCompetencia(x.getUTCFullYear(), x.getUTCMonth() + 1);
}
function producaoDaCompetencia(chave) {
  const [a, m] = chave.split('-').map(Number), x = new Date(Date.UTC(a, m - 2, 1));
  return `${String(x.getUTCMonth() + 1).padStart(2, '0')}/${x.getUTCFullYear()}`;
}
function competenciaVizinha(chave, delta) {
  const [a, m] = chave.split('-').map(Number), d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return chaveCompetencia(d.getUTCFullYear(), d.getUTCMonth() + 1);
}

/* ---------- Base ---------- */
const ncVazia = () => ({ schema: SCHEMA_NC, versaoSchema: 1, itens: [] });
function validarNC(b) {
  const e = [];
  if (!b || b.schema !== SCHEMA_NC) e.push('arquivo não é uma base de não conformidades');
  else {
    if (b.versaoSchema !== 1) e.push(`versão de esquema ${b.versaoSchema} não suportada`);
    if (!Array.isArray(b.itens)) e.push('lista de NCs inválida');
    else for (const x of b.itens) if (!x.id || !CATEGORIA_NC[x.categoria] || !(NATUREZA_NC[x.natureza] || ehNatCadastradaNC(x.natureza)) || !(SITUACAO_NC[x.situacao] || ehSitCadastradaNC(x.situacao)) || !/^\d{4}-\d{2}$/.test(x.competencia || '')) { e.push(`NC ${x.id || '(sem id)'} inválida`); break; }
  }
  return e;
}
// Mesma NC = mesma categoria, paciente (ID ou nome), data e título (+ médico, na correção de prestador).
const chaveNC = x => [x.categoria, norm(x.idAtendimento) || norm(x.paciente), x.data || '', chaveTitulo(x.titulo || x.tituloEstudo || ''), x.categoria === 'prestador' ? norm(x.medico) : ''].join('|');
const ncDaUnidade = (cfg, nome) => (cfg.unidades.find(u => (u.apolo || []).some(a => norm(a) === norm(nome)) || norm(u.nome) === norm(nome)) || {}).cod || '';
const CAMPOS_PACIENTE_NC = ['paciente', 'idAtendimento'];
const CAMPOS_NC = ['unidade', 'unidadeCod', 'paciente', 'idAtendimento', 'data', 'tituloEstudo', 'titulo', 'convenio', 'modalidade', 'medico', 'prestadorIncorreto', 'prestadorCorrigido', 'responsavel', 'codigo', 'conta', 'detalhe', 'obs'];

// Categoria e natureza andam juntas: correção de prestador é sempre «prestador incorreto».
function ajustarCategoria(d) {
  if (d.categoria === 'prestador') d.natureza = 'prestador-incorreto';
  else if (d.natureza === 'prestador-incorreto') d.categoria = 'prestador';
  return d;
}
function novaNC(dados, operador = '') {
  const d = ajustarCategoria({ ...dados });
  if (!CATEGORIA_NC[d.categoria]) throw new Error('categoria não informada');
  if (!NATUREZA_NC[d.natureza]) throw new Error('natureza não informada');
  if (!/^\d{4}-\d{2}$/.test(d.competencia || '')) throw new Error('competência inválida');
  const sit = SITUACAO_NC[d.situacao] ? d.situacao : 'aberta';
  const nc = { id: novoId('nc'), competencia: d.competencia, categoria: d.categoria, natureza: d.natureza, situacao: d.natureza === 'duplicidade' && sit === 'aberta' ? 'ressalva' : sit };
  for (const k of CAMPOS_NC) nc[k] = String(d[k] ?? '').trim();
  nc.modalidade = nc.modalidade.toUpperCase();
  nc.impactaPagamento = d.impactaPagamento ?? NATUREZA_NC[d.natureza].impacta;
  nc.obs = obsComPadraoNC(nc.obs, nc.situacao);   // observação padrão da situação (30/12/2026)
  nc.valor = +d.valor || 0;
  nc.origem = d.origem || { tipo: 'manual' };
  nc.criadaEm = agoraISO(); nc.criadaPor = operador;
  nc.enviadaEm = d.enviadaEm || (sitBaseNC(nc.situacao) === 'enviada' ? isoDia(new Date()) : '');
  nc.regularizadaEm = ''; nc.deCompetencia = d.deCompetencia || ''; nc.levadaPara = '';
  nc.anonimizada = ''; nc.historico = [{ em: nc.criadaEm, por: operador, acao: `registrada (${nc.origem.tipo})` }];
  return nc;
}
// Registra várias NCs ignorando as que já existem na mesma competência. A contagem é por chave:
// duas linhas iguais na mesma planilha entram as duas; reimportar a planilha não repete nenhuma.
function registrarNCs(base, lista, operador = '') {
  const existentes = contar(base.itens, x => x.competencia + '#' + chaveNC(x));
  const novas = [], repetidas = [];
  for (const d of lista) {
    const nc = novaNC(d, operador), k = nc.competencia + '#' + chaveNC(nc);
    if (existentes.get(k) > 0) { existentes.set(k, existentes.get(k) - 1); repetidas.push(nc); continue; }
    base.itens.push(nc); novas.push(nc);
  }
  return { novas, repetidas };
}
function alterarNC(nc, mudancas, operador = '') {
  const d = ajustarCategoria({ ...nc, ...mudancas }), alterados = [], mudou = [];
  for (const k of ['competencia', 'categoria', 'natureza', ...CAMPOS_NC, 'impactaPagamento', 'valor']) {
    if (d[k] === undefined) continue;
    const novo = typeof nc[k] === 'string' || typeof d[k] === 'string' ? String(d[k] ?? '').trim() : d[k];
    if (novo === nc[k] || (novo === '' && (nc[k] === undefined || nc[k] === null))) continue;
    // v3.0: o histórico guarda o valor anterior e o novo (menos nome e ID do paciente, que seguem a retenção).
    mudou.push(CAMPOS_PACIENTE_NC.includes(k) ? { campo: k } : { campo: k, de: nc[k] ?? '', para: novo });
    alterados.push(k); nc[k] = novo;
  }
  if (mudancas.situacao && mudancas.situacao !== nc.situacao) mudarSituacaoNC(nc, mudancas.situacao, operador);
  if (alterados.length) { nc.historico.push({ em: agoraISO(), por: operador, acao: `alterou ${alterados.join(', ')}`, mudancas: mudou }); nc.atualizadaEm = agoraISO(); }
  return alterados.length > 0;
}
function mudarSituacaoNC(nc, nova, operador = '', data = '') {
  if (!SITUACAO_NC[nova] || nc.situacao === nova) return false;
  const hoje = data || isoDia(new Date());
  nc.historico.push({ em: agoraISO(), por: operador, acao: `${SITUACAO_NC[nc.situacao]} → ${SITUACAO_NC[nova]}` });
  const b = sitBaseNC(nova);
  if (b === 'enviada' && !nc.enviadaEm) nc.enviadaEm = hoje;
  if (b === 'aberta') nc.enviadaEm = '';
  nc.regularizadaEm = b === 'regularizada' ? hoje : '';
  nc.situacao = nova;
  nc.obs = obsComPadraoNC(nc.obs, nova);   // acrescenta a observação padrão da nova situação, sem apagar a anterior
  return true;
}
/* Pedido de 09/12/2026: NC «Prestador incorreto» corrigida no MV e validada pela conferência passa a «Regularizada» e fica
 * como histórico. Validada = a linha da NC está «Conferido» no relatório conferido agora (decisão «ncreg»), ou o laudo da NC
 * «Só no laudo» agora tem par conferido aqui ou foi lançado em outro prestador (situacaoCorrecoesMV). Devolve as NCs mudadas. */
function regularizarNCsPrestadorCorrigido(res, corr, ncs, operador = '') {
  const alvo = new Map(), porId = new Map((ncs || []).map(n => [n.id, n]));
  for (const x of res?.linhas || []) if (x.decisao?.tipo === 'ncreg' && porId.has(x.decisao.ncId)) alvo.set(x.decisao.ncId, porId.get(x.decisao.ncId));
  for (const c of corr?.ncs || []) if (c.nc?.natureza === 'prestador-incorreto' && (c.situacao === 'lancada-outro' || (c.situacao === 'lancada' && c.linha?.status === 'conferido'))) alvo.set(c.nc.id, c.nc);
  const feitas = [];
  for (const nc of alvo.values()) {
    if (['regularizada', 'nao-procede'].includes(sitBaseNC(nc.situacao))) continue;
    mudarSituacaoNC(nc, 'regularizada', operador);
    nc.historico.push({ em: agoraISO(), por: operador, acao: 'regularizada pela conferência: prestador corrigido no MV' });
    nc.atualizadaEm = agoraISO(); feitas.push(nc);
  }
  return feitas;
}
// Duplicidades «Aberta» de antes da situação «Em ressalva» passam para ela, uma vez: a que já saiu da ressalva (histórico)
// não volta. Devolve quantas mudaram.
function migrarDuplicidadesParaRessalva(base, operador = '') {
  let n = 0;
  for (const nc of base?.itens || []) {
    if (nc.natureza !== 'duplicidade' || nc.situacao !== 'aberta' || (nc.historico || []).some(h => /Em ressalva/.test(h.acao || ''))) continue;
    nc.historico = nc.historico || [];
    mudarSituacaoNC(nc, 'ressalva', operador || 'sistema');
    nc.historico.push({ em: agoraISO(), por: operador || 'sistema', acao: 'duplicidade passa por ressalva antes de virar NC' });
    n++;
  }
  return n;
}
// Pendência não resolvida segue para a competência seguinte como cópia ligada à original.
function levarParaSeguinte(base, nc, operador = '') {
  if (nc.levadaPara || ['regularizada', 'nao-procede', 'ressalva'].includes(sitBaseNC(nc.situacao))) return null;
  const destino = competenciaVizinha(nc.competencia, 1);
  const copia = { ...clone(nc), id: novoId('nc'), competencia: destino, deCompetencia: nc.competencia, levadaPara: '', criadaEm: nc.criadaEm,
    historico: [...clone(nc.historico), { em: agoraISO(), por: operador, acao: `trazida de ${rotuloCompetencia(nc.competencia)}` }] };
  nc.levadaPara = destino; nc.historico.push({ em: agoraISO(), por: operador, acao: `levada para ${rotuloCompetencia(destino)}` });
  base.itens.push(copia);
  return copia;
}

/* ---------- Retenção dos dados de pacientes ---------- */
const idadeDias = (iso, hoje = new Date()) => Math.floor((hoje.getTime() - new Date(iso).getTime()) / 86400000);
function anonimizarNC(nc) { nc.paciente = ''; nc.idAtendimento = ''; nc.anonimizada = agoraISO(); }
// Apaga nome e ID/atendimento das NCs registradas há mais de «dias»; devolve quantas foram apagadas.
function aplicarRetencaoNC(base, dias, hoje = new Date()) {
  let n = 0;
  for (const nc of base.itens) if (!nc.anonimizada && (nc.paciente || nc.idAtendimento) && idadeDias(nc.criadaEm, hoje) > dias) { anonimizarNC(nc); n++; }
  // Candidatos guardados (SOL-F17) têm dados de pacientes: mesma retenção das NCs (a análise inteira sai).
  if (Array.isArray(base.candidatos)) base.candidatos = base.candidatos.filter(f => idadeDias(f.em, hoje) <= dias);
  if (Array.isArray(base.dispensados)) base.dispensados = base.dispensados.filter(d => idadeDias(d.em, hoje) <= dias);
  return n;
}
const vencendoRetencaoNC = (base, dias, janela = 7, hoje = new Date()) =>
  base.itens.filter(nc => !nc.anonimizada && (nc.paciente || nc.idAtendimento) && dias - idadeDias(nc.criadaEm, hoje) <= janela);

/* ---------- Candidatos vindos das análises ---------- */
const TIPOS_CANDIDATO_NC = {
  // 25/11/2026: na prática, o «Só no laudo» quase sempre está lançado para outro médico; conta aberta, fora de remessa ou
  // código TUSS errado na conta também acontecem (o Power BI, quando carregado, ajusta a natureza).
  'so-laudo': { nome: 'Só no laudo', natureza: 'prestador-incorreto', dica: 'laudo sem lançamento no MV: em geral lançado para outro prestador; ou conta aberta, fora de remessa ou código TUSS errado na conta' },
  'so-faturamento': { nome: 'Só no faturamento', natureza: '', dica: 'lançado no MV sem laudo correspondente' },
  'eq-divergente': { nome: 'Procedimento diverge', natureza: 'lancado-incorreto', dica: 'procedimento do MV diferente do laudo' },
  'outro-medico': { nome: 'Laudo de outro médico', natureza: 'prestador-incorreto', dica: 'par encontrado com laudo assinado por outro médico' },
  duplicidade: { nome: 'Linha repetida / possível duplicidade', natureza: 'duplicidade', dica: 'linha repetida no MV ou cobrança do mesmo código sem laudo próprio' },
  'prestador-identificado': { nome: 'Prestador identificado', natureza: 'prestador-incorreto', dica: 'correção de prestador: médico do laudo diferente do relatório' },
  manual: { nome: 'Apontada na análise', natureza: '', dica: 'linha escolhida pelo usuário' }
};
function camposDaLinha(r, l, ctx, cfg) {
  const un = ctx.unidadeCod && ctx.unidadeCod !== '*' ? unidadePorCod(cfg, ctx.unidadeCod) : null;
  const unidade = l?.unidade || un?.apolo?.[0] || un?.nome || '';
  return {
    unidade, unidadeCod: un?.cod || ncDaUnidade(cfg, unidade), paciente: l?.paciente || r?.paciente || '',
    idAtendimento: r?.atendimento || l?.idPac || '', data: isoDia(l?.data || r?.data || null),
    tituloEstudo: l?.descricao || '', titulo: l?.titulo || (r ? `${r.codigo} - ${r.procDesc}` : ''),
    convenio: l?.convenio || r?.convenio || '', modalidade: l?.modalidade || (r ? (modalidadesDoGrupo(r.grupoNome) || [])[0] || '' : ''),
    medico: l?.medico || r?.prestadorNome || '', codigo: r?.codigo || '', conta: r?.conta || '', valor: r ? r.vlRepasse : 0
  };
}
const categoriaSugerida = (campos, natureza) => natureza === 'prestador-incorreto' ? 'prestador' : /PARTICULAR/.test(norm(campos.convenio)) ? 'particular' : 'convenio';
function montarCandidato(tipo, campos, ctx, motivo, extra = {}) {
  const natureza = extra.natureza ?? TIPOS_CANDIDATO_NC[tipo].natureza;
  const c = { tipo, natureza, categoria: categoriaSugerida(campos, natureza), campos: { ...campos, ...(extra.campos || {}) }, motivo,
    competencia: ctx.competencia || competenciaDaProducao(paraData(campos.data)),
    origem: { tipo: ctx.tipoAnalise, rodadaId: ctx.rodadaId || '', relatorio: ctx.relatorio ? `${ctx.relatorio.cab.prestadorCod} - ${ctx.relatorio.cab.prestadorNome} · ${ctx.relatorio.cab.repasse}` : '' } };
  c.chave = chaveNC({ ...c.campos, categoria: c.categoria });
  c.chavesLinha = extra.chavesLinha || [];
  return c;
}
function tipoCandidatoConferencia(x) {
  if (x.status === 'so-laudo') return 'so-laudo';
  // 09/12/2026: a repetida com o próprio laudo conferido (ex.: lado direito e esquerdo) não é sugerida como duplicidade.
  if (x.r?.repeticao && x.r.repeticao.i > 1 && x.status !== 'conferido') return 'duplicidade';
  if (x.status === 'so-faturamento') return x.marcadores.has('possivel-bilateral') ? 'duplicidade' : 'so-faturamento';
  if (x.marcadores.has('eq-divergente')) return 'eq-divergente';
  if (x.marcadores.has('outro-medico')) return 'outro-medico';
  return null;
}
// Competência das NCs de uma análise: produção do relatório + 1.
const competenciaDoRelatorio = rel => { const p = periodoDoRelatorio(rel.regs); return p ? competenciaDaProducao(p[1]) : ''; };
function candidatoDaLinhaConferencia(x, ctx, cfg, tipo = null) {
  const t = tipo || tipoCandidatoConferencia(x) || 'manual';
  return montarCandidato(t, camposDaLinha(x.r, x.l, ctx, cfg), { ...ctx, tipoAnalise: 'conferencia', competencia: ctx.chaveCompetencia || competenciaDoRelatorio(ctx.relatorio) }, x.motivos.join(' · '), { chavesLinha: chavesDaLinha(x.r, x.l) });
}
function candidatosDaConferencia(res, ctx, cfg) {
  const out = [];
  // Linha com decisão na competência (NC registrada ou considerada no repasse) não volta como candidata.
  for (const x of res.linhas) { const t = !x.decisao && tipoCandidatoConferencia(x); if (t) out.push(candidatoDaLinhaConferencia(x, ctx, cfg, t)); }
  return out;
}
/* P1 (auditoria 16/11/2026) — Candidatos guardados sem crescer à toa.
 * Escopo: na conferência com «Todos os médicos da unidade», os laudos «Só no laudo» de médicos que não são do prestador
 * (pelo cadastro) pertencem ao relatório de outro médico: ficam na tabela, mas não viram candidatos a NC deste relatório.
 * Ficam os do prestador, os sem médico e os que o Power BI mostra lançados para outro prestador (correção de prestador). */
function escopoCandidatosNC(cands, medicosPrest) {
  const meus = new Set(medicosPrest || []), dentro = [], fora = [];
  if (!meus.size) return { dentro: cands, fora };
  for (const c of cands) {
    const m = norm(c.campos?.medico || '');
    (c.tipo !== 'so-laudo' || !m || meus.has(m) || c.pbi?.situacao === 'outro-prestador' ? dentro : fora).push(c);
  }
  return { dentro, fora };
}
/* Guardar compacto: origem e competência (iguais em toda a análise) ficam uma vez na análise; campos vazios e o motivo
 * longo não são guardados repetidos. expandirCandidatoNC devolve o candidato completo para a revisão e o registro. */
const MAX_MOTIVO_CAND = 300;
function compactarCandidatosNC(itens) {
  const igual = f => { const v = itens.map(f).map(x => JSON.stringify(x ?? null)); return v.length && v.every(x => x === v[0]) ? JSON.parse(v[0]) : undefined; };
  const comum = { origem: igual(c => c.origem), competencia: igual(c => c.competencia) };
  const out = itens.map(c => {
    const k = { ...c, campos: Object.fromEntries(Object.entries(c.campos || {}).filter(([, v]) => v !== '' && v !== null && v !== undefined)) };
    if (comum.origem !== undefined) delete k.origem;
    if (comum.competencia !== undefined) delete k.competencia;
    if (k.motivo && k.motivo.length > MAX_MOTIVO_CAND) k.motivo = k.motivo.slice(0, MAX_MOTIVO_CAND - 1) + '…';
    if (!k.chavesLinha?.length) delete k.chavesLinha;
    return k;
  });
  return { itens: out, comum };
}
const expandirCandidatoNC = (c, f) => c.origem && c.competencia !== undefined && c.chavesLinha ? c
  : { ...c, origem: c.origem || f?.comum?.origem || {}, competencia: c.competencia ?? f?.comum?.competencia ?? '', chavesLinha: c.chavesLinha || [] };
function candidatoDaLinhaCorrecao(o, ctx, cfg, tipo = null) {
  const campos = camposDaLinha(o.r, o.laudo, ctx, cfg);
  const ehPrestador = tipo === 'prestador-identificado' || o.estado === 'identificado';
  const extra = ehPrestador ? { chavesLinha: chavesDaLinha(o.r, o.laudo), campos: { prestadorIncorreto: o.r.prestadorCod, prestadorCorrigido: o.prestador ? `${o.medico} (${o.prestador.cod})` : o.medico, medico: o.medico } } : { natureza: '', chavesLinha: chavesDaLinha(o.r, o.laudo) };
  return montarCandidato(tipo || (ehPrestador ? 'prestador-identificado' : 'manual'), campos, { ...ctx, tipoAnalise: 'correcao', competencia: ctx.chaveCompetencia || competenciaDoRelatorio(ctx.relatorio) }, o.detalhe, extra);
}
// Só vira candidato o laudo de médico diferente do prestador do relatório.
function candidatosDaCorrecao(res, ctx, cfg) {
  return res.linhas.filter(o => o.estado === 'identificado' && !(o.prestador && String(o.prestador.cod) === String(o.r.prestadorCod)) && norm(o.medico) !== norm(o.r.prestadorNome))
    .map(o => candidatoDaLinhaCorrecao(o, ctx, cfg, 'prestador-identificado'));
}
// Candidato → dados de uma NC nova, com as escolhas do usuário por cima da sugestão.
const dadosDoCandidato = (c, escolha) => ({ ...c.campos, categoria: escolha.categoria || c.categoria, natureza: escolha.natureza || c.natureza, competencia: escolha.competencia || c.competencia,
  responsavel: escolha.responsavel ?? c.campos.responsavel ?? '', detalhe: escolha.detalhe || '', obs: escolha.obs || '', impactaPagamento: escolha.impactaPagamento,
  origem: { ...c.origem, tipoCandidato: c.tipo, motivo: c.motivo, chaveCandidato: c.chave, chavesLinha: c.chavesLinha || [] } });

/* ---------- Faturista do atendimento (Power BI, quando a planilha trouxer a coluna) ---------- */
function faturistaDoAtendimento(pbi, atendimento, conta) {
  if (!pbi?.temFaturista || (!atendimento && !conta)) return '';
  const nomes = new Set(pbi.linhas.filter(l => l.faturista && ((atendimento && l.atendimento === String(atendimento)) || (conta && l.conta === String(conta)))).map(l => l.faturista));
  return nomes.size === 1 ? [...nomes][0] : '';
}

/* ---------- Importação da planilha manual ---------- */
const COLUNAS_NC_PLANILHA = {
  unidade: ['UNIDADE'], natureza: ['NATUREZA DA NÃO CONFORMIDADE', 'NATUREZA'], paciente: ['NOME DO PACIENTE', 'PACIENTE'],
  idAtendimento: ['ID ou atendimento', 'ID-ATENDIMENTO', 'ID / ATENDIMENTO', 'ID', 'ATENDIMENTO'],
  responsavel: ['RESPONSAVEL PELO FAT. DA CONTA', 'RESPONSAVEL PELO FECHA. DA CONTA', 'RESPONSÁVEL PELO FECHAMENTO DA CONTA', 'RESPONSAVEL'],
  data: ['DATA'], tituloEstudo: ['TITULO DO ESTUDO'], titulo: ['TITULO DO LAUDO'], convenio: ['CONVE.', 'CONVENIO', 'CONVÊNIO'], modalidade: ['MOD.', 'MODALIDADE'],
  medico: ['NOME DO MEDICO', 'MÉDICO'], prestadorIncorreto: ['PRESTADOR INCORRETO'], prestadorCorrigido: ['PRESTADOR CORRIGIDO'],
  situacao: ['SITUAÇÃO', 'SITUACAO'], impacta: ['IMPACTA PAGAMENTO'], obs: ['OBSERVAÇÕES', 'OBSERVACOES'], enviadaEm: ['ENCAMINHADA EM', 'ENVIADA AO QUALIEX EM'], detalhe: ['DETALHE']
};
function categoriaDaAba(nome, cab) {
  const n = norm(nome);
  if (/PARTICULAR/.test(n)) return 'particular';
  if (/CORRECAO|PRESTADOR/.test(n) || cab.prestadorIncorreto >= 0) return 'prestador';
  if (/CONVENIO|FAT/.test(n)) return 'convenio';
  return null;
}
// Montado de novo por aplicarCadastroNC; o nome antigo «Enviada ao Qualiex» continua sendo lido.
const SITUACAO_POR_TEXTO = { ...Object.fromEntries(Object.entries(SITUACAO_NC).map(([k, v]) => [norm(v), k])), [norm('Enviada ao Qualiex')]: 'enviada' };
// abas: [{nome, rows}] já lidas. Devolve os dados prontos para registrarNCs e o resumo da leitura.
function interpretarPlanilhaNC(abas, competencia, cfg) {
  const dados = [], resumo = [], responsaveis = new Map(), unidadesSemCadastro = new Map();
  for (const { nome, rows } of abas) {
    if (!rows.length) continue;
    const X = mapearColunas(rows[0], COLUNAS_NC_PLANILHA), cat = categoriaDaAba(nome, X);
    if (!cat) { resumo.push({ aba: nome, categoria: '', lidas: 0, ignorada: 'aba não reconhecida' }); continue; }
    const g = (r, k) => X[k] < 0 || r[X[k]] === undefined || r[X[k]] === null ? '' : r[X[k]];
    const txt = (r, k) => String(fixMojibake(g(r, k))).replace(/\.0+$/, '').trim();
    let lidas = 0, vazias = 0;
    for (const r of rows.slice(1)) {
      const paciente = txt(r, 'paciente'), titulo = txt(r, 'titulo') || txt(r, 'tituloEstudo'), textoNat = txt(r, 'natureza');
      if (!paciente && !titulo && !textoNat) { vazias++; continue; }
      const nat = cat === 'prestador' ? { natureza: 'prestador-incorreto', detalhe: '' } : naturezaPorTexto(textoNat);
      const detalhe = txt(r, 'detalhe') || nat.detalhe;
      const unidade = txt(r, 'unidade'), unidadeCod = ncDaUnidade(cfg, unidade);
      if (unidade && !unidadeCod) unidadesSemCadastro.set(unidade, (unidadesSemCadastro.get(unidade) || 0) + 1);
      const responsavel = cat === 'prestador' ? '' : txt(r, 'responsavel');
      if (responsavel) responsaveis.set(responsavel, (responsaveis.get(responsavel) || 0) + 1);
      const d = { competencia, categoria: cat, natureza: nat.natureza, detalhe, unidade, unidadeCod, paciente, idAtendimento: txt(r, 'idAtendimento'),
        data: isoDia(paraData(g(r, 'data'))), tituloEstudo: txt(r, 'tituloEstudo'), titulo: txt(r, 'titulo'), convenio: txt(r, 'convenio'), modalidade: txt(r, 'modalidade'),
        medico: cat === 'prestador' ? txt(r, 'prestadorCorrigido') : txt(r, 'medico'), prestadorIncorreto: txt(r, 'prestadorIncorreto'), prestadorCorrigido: txt(r, 'prestadorCorrigido'),
        responsavel, obs: txt(r, 'obs'), situacao: SITUACAO_POR_TEXTO[norm(txt(r, 'situacao'))] || 'aberta', enviadaEm: isoDia(paraData(g(r, 'enviadaEm'))),
        origem: { tipo: 'importada', aba: nome } };
      const imp = norm(txt(r, 'impacta')); if (imp) d.impactaPagamento = /^(SIM|S|X|1|TRUE)$/.test(imp);
      // O texto original fica nas observações quando não é exatamente o texto padronizado.
      if (cat !== 'prestador' && textoNat && norm(textoNat) !== norm(textoNatureza(d))) d.obs = [d.obs, `Texto original: ${textoNat}`].filter(Boolean).join(' · ');
      dados.push(d); lidas++;
    }
    resumo.push({ aba: nome, categoria: cat, lidas, vazias });
  }
  return { dados, resumo, responsaveis: [...responsaveis].sort((a, b) => b[1] - a[1]), unidadesSemCadastro: [...unidadesSemCadastro] };
}
async function lerPlanilhaNC(bytes, competencia, cfg) {
  const zip = await JSZip.loadAsync(bytes), abas = await abasXlsx(zip), lidas = [];
  for (const a of abas) lidas.push({ nome: a.nome, rows: await lerXlsx(bytes, { aba: a.nome }) });
  return interpretarPlanilhaNC(lidas, competencia, cfg);
}
// Competência pelo nome do arquivo: «NÃO CONFORMIDADES 09-2026.xlsx» → 2026-09.
function competenciaDoNomeNC(nome) {
  const m = String(nome).match(/(\d{1,2})[-_. /](\d{4})/);
  return m && +m[1] >= 1 && +m[1] <= 12 ? chaveCompetencia(+m[2], +m[1]) : '';
}

/* ---------- Indicadores ---------- */
// Prazo de envio que vale para a NC no Fluxo mensal: Curitiba tem fluxo próprio; nas demais unidades, USG × IMG.
const GRUPOS_PRAZO_NC = { usg: { nome: 'NCs de USG', marco: 'ncUSG', tarefa: 'usg' }, img: { nome: 'NCs de IMG e demais', marco: 'ncIMG', tarefa: 'img' }, curitiba: { nome: 'NCs de Curitiba', marco: 'fimCuritiba', tarefa: 'curitiba' } };
const grupoPrazoNC = nc => String(nc.unidadeCod) === '5' ? 'curitiba' : nc.modalidade === 'US' ? 'usg' : 'img';
/* Pedido de 30/12/2026 («indicadores mais eficientes, com maior rastreabilidade»; prévia aprovada: docs/prototipos/indicadores-nc-v1.png).
 * opcoes: anteriores (NCs da competência anterior, para a comparação), rodadas (para achar o prestador), hoje e opcoesCal
 * (calendário de dias úteis do modelo do fluxo). Tempos em dias úteis, contados do registro da NC. Só conta, não muda regra. */
const ROTULO_ORIGEM_NC = { conferencia: 'Conferência cruzada', correcao: 'Correção de prestador', manual: 'Cadastro manual', importada: 'Planilha importada' };
const LIMITE_ABERTA_NC = 10;   // dias úteis: NC aberta há mais que isso entra no indicador «abertas há mais de 10 dias úteis»
function indicadoresNC(itens, opcoes = {}) {
  const { anteriores = null, rodadas = [], hoje = new Date(), opcoesCal = {} } = opcoes;
  const r = { total: itens.length, impactam: 0, valorImpacto: 0, porSituacao: {}, porCategoria: {}, porNatureza: [], porResponsavel: [], porUnidade: [], porMedico: [], porPrestador: [], porOrigem: [], porPrazo: { usg: { total: 0, abertas: 0 }, img: { total: 0, abertas: 0 }, curitiba: { total: 0, abertas: 0 } }, anonimizadas: 0, trazidas: 0,
    nc: 0, resolvidas: 0, pctResolvidas: null, diasEnvio: null, diasRegularizar: null, abertasAntigas: 0, abertasAntigasTrazidas: 0, totalAnterior: null };
  for (const k of Object.keys(SITUACAO_NC)) r.porSituacao[k] = 0;
  r.porBase = Object.fromEntries(Object.keys(SITUACOES_NC_PADRAO).map(k => [k, 0]));   // pelo «funciona como» (30/12/2026)
  for (const k of Object.keys(CATEGORIA_NC)) r.porCategoria[k] = 0;
  const du = (a, b) => { const x = paraData(a), y = paraData(b); return x && y ? Math.max(0, diasUteisEntre(x, y, opcoesCal)) : null; };
  const envio = [], regul = [];
  for (const nc of itens) {
    r.porSituacao[nc.situacao] = (r.porSituacao[nc.situacao] || 0) + 1; r.porBase[sitBaseNC(nc.situacao)] = (r.porBase[sitBaseNC(nc.situacao)] || 0) + 1; r.porCategoria[nc.categoria] = (r.porCategoria[nc.categoria] || 0) + 1;
    if (nc.situacao === 'ressalva') continue;   // ainda não é NC: fica fora dos indicadores
    r.nc++;
    if (nc.impactaPagamento) { r.impactam++; r.valorImpacto = r2(r.valorImpacto + (+nc.valor || 0)); }
    const g = r.porPrazo[grupoPrazoNC(nc)]; if (g) { g.total++; if (sitBaseNC(nc.situacao) === 'aberta') g.abertas++; }
    if (nc.anonimizada) r.anonimizadas++; if (nc.deCompetencia) r.trazidas++;
    if (['regularizada', 'nao-procede'].includes(sitBaseNC(nc.situacao))) r.resolvidas++;
    if (nc.enviadaEm && nc.criadaEm) envio.push(du(nc.criadaEm, nc.enviadaEm));
    if (nc.regularizadaEm && nc.criadaEm) regul.push(du(nc.criadaEm, nc.regularizadaEm));
    if (sitBaseNC(nc.situacao) === 'aberta' && nc.criadaEm && du(nc.criadaEm, hoje) > LIMITE_ABERTA_NC) { r.abertasAntigas++; if (nc.deCompetencia) r.abertasAntigasTrazidas++; }
  }
  const med = l => { const v = l.filter(x => x !== null); return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length * 10) / 10 : null; };
  r.diasEnvio = med(envio); r.diasRegularizar = med(regul);
  r.pctResolvidas = r.nc ? Math.round(r.resolvidas / r.nc * 100) : null;
  const valem = l => l.filter(nc => nc.situacao !== 'ressalva');
  const ranking = (f, l = itens) => [...contar(valem(l), f)].filter(([k]) => k).sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
  const natAnt = anteriores ? new Map(ranking(nc => nc.natureza, anteriores)) : null;
  if (anteriores) r.totalAnterior = valem(anteriores).length;
  // [nome, quantidade, id da natureza, diferença para o mês anterior (null sem comparação)]
  r.porNatureza = ranking(nc => nc.natureza).map(([k, n]) => [nomeNatNC(k), n, k, natAnt ? n - (natAnt.get(k) || 0) : null]);
  r.porResponsavel = ranking(nc => nc.categoria === 'prestador' ? '' : (nc.responsavel || '(sem responsável)'));
  r.porUnidade = ranking(nc => nc.unidade || '(sem unidade)');
  r.porMedico = ranking(nc => nc.medico);
  // Prestador: [«cód - nome», quantidade, cód]. O nome vem do relatório de origem; sem ele, só o código.
  const nomes = new Map();
  r.porPrestador = ranking(nc => { const p = prestadorDaNC(nc, rodadas); if (!p) return '';
    if (!nomes.has(p.cod)) { const m = /^\s*\d+\s*-\s*([^·]+?)\s*(·|$)/.exec(nc.origem?.relatorio || ''); if (m) nomes.set(p.cod, m[1]); }
    return p.cod; }).map(([cod, n]) => [nomes.has(cod) ? `${cod} - ${nomes.get(cod)}` : cod, n, cod]);
  r.porOrigem = ranking(nc => nc.origem?.tipo || 'manual').map(([k, n]) => [ROTULO_ORIGEM_NC[k] || k, n, k]);
  return r;
}

/* Item 8 da lista de 23/12/2026 — NC ligada à Conferência e ao Fechamento.
 * De qual prestador (e unidade) é a NC: pela rodada de origem (NC vinda da conferência) ou pelo «cód - nome» do
 * relatório de origem. NC manual ou importada sem essa origem não tem prestador (devolve null). Não muda nenhuma regra. */
function prestadorDaNC(nc, rodadas = []) {
  const o = nc?.origem || {};
  const rod = o.rodadaId ? rodadas.find(r => r.id === o.rodadaId) : null;
  if (rod?.prestadorCod) return { cod: String(rod.prestadorCod), unidade: rod.unidadeCod && rod.unidadeCod !== '*' ? String(rod.unidadeCod) : String(nc.unidadeCod || ''), rodadaId: rod.id };
  const m = /^\s*(\d+)\s*-/.exec(o.relatorio || '');
  return m ? { cod: m[1], unidade: String(nc.unidadeCod || ''), rodadaId: o.rodadaId || '' } : null;
}
// NCs da competência de um prestador (todas as situações), na ordem em que foram criadas.
const ncsDoPrestador = (itens, chave, cod, rodadas = []) => (itens || []).filter(x => x.competencia === chave && prestadorDaNC(x, rodadas)?.cod === String(cod))
  .sort((a, b) => String(a.criadaEm || '').localeCompare(String(b.criadaEm || '')));
