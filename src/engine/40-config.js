/* ============================================================
 * Configuração versionada: parâmetros, unidades, prestadores e
 * regras de classificação do tipo de item. Tudo editável na tela,
 * exportável em JSON e validado antes de importar (RN-215).
 * ============================================================ */
const SCHEMA_CONFIG = 'repasse-medico/configuracao';
const SCHEMA_EQ = 'repasse-medico/equivalencias';
const SCHEMA_BACKUP = 'repasse-medico/backup';

const TIPOS_ITEM = {
  procedimento: 'Procedimento / exame',
  hm: 'HM / honorário médico',
  taxa: 'Taxa',
  medicamento: 'Medicamento',
  material: 'Material / insumo',
  pacote: 'Pacote / agrupador',
  outro: 'Serviço administrativo / outro',
  excluir: 'Não compõe o repasse — excluir do MV',
  desconhecido: 'Desconhecido — pendente de classificação'
};

const HM_DESCRICAO_PADRAO = '^HM |(^| )HM$', HM_GRUPO_PADRAO = 'HONORARIO|HONOR MED|(^| )HM( |$)';
// Padrões adotados (editáveis). A ordem importa: a primeira regra que casar define o tipo.
const CLASSIFICACAO_PADRAO = [
  // SOL-F48: o padrão é testado na descrição NORMALIZADA (sem hífen nem acento): «US TIREOIDE - HM» vira «US TIREOIDE HM».
  // O padrão antigo exigia o hífen e nunca casava — o HM lançado num grupo de exame era tratado como exame.
  // Pedido de 11/12/2026: ato de coleta (ex.: 40601099 ATO DE COLETA DE PAAF…) não é pago: notificado para exclusão do MV.
  { id: 'ato-coleta', campo: 'descricao', padrao: '^ATO DE COLETA', tipo: 'excluir', nota: 'Ato de coleta (ex.: PAAF, 40601099): não é pago; excluir do MV' },
  { id: 'hm-sufixo', campo: 'descricao', padrao: HM_DESCRICAO_PADRAO, tipo: 'hm', nota: 'Descrição começa com «HM» ou termina em «- HM»' },
  { id: 'hm-grupo', campo: 'grupo', padrao: HM_GRUPO_PADRAO, tipo: 'hm', nota: 'Grupo de honorários médicos (77 Raio X, 78 PF, 80 Ressonância, 81 Mamografia, 83 Densitometria…)' },
  { id: 'medicamento', campo: 'grupo', padrao: 'MEDICAMENTO', tipo: 'medicamento', nota: '' },
  { id: 'material', campo: 'grupo', padrao: 'MATERIA', tipo: 'material', nota: 'Materiais descartáveis e kits' },
  { id: 'pacote', campo: 'grupo', padrao: 'PACOTE', tipo: 'pacote', nota: '' },
  { id: 'taxa', campo: 'descricao', padrao: '\\bTAXA\\b|SEDACAO', tipo: 'taxa', nota: 'Taxas e sedação cobradas à parte' },
  { id: 'exames', campo: 'grupo', padrao: 'ULTRASSONOGRAFIA|TOMOGRAFIA|RESSONANCIA|RADIOLOGIA|MAMOGRAFIA|DENSITOMETRIA|ECOCARDIOGRAMA', tipo: 'procedimento', nota: 'Grupos de diagnóstico por imagem' }
].map(r => ({ ...r, ativa: true }));

const UNIDADES_PADRAO = [
  { cod: '1', nome: 'ULTRAMED APUCARANA (HPA)', apolo: ['GrupoSRA HPA'], pbi: '1 - ULTRAMED APUCARANA', empresa: 'SRA' },
  { cod: '2', nome: 'ALPHASONIC JACAREZINHO', apolo: ['GrupoSRA Jacarezinho'], pbi: '2 - ALPHASONIC - JACAREZINHO', empresa: 'SRA' },
  { cod: '4', nome: 'ULTRAMED CAMBÉ', apolo: ['Ultramed Cambe'], pbi: '4 - ULTRAMED CAMBE', empresa: 'STA' },
  { cod: '5', nome: 'ALPHASONIC CURITIBA', apolo: ['AlphaSonic Curitiba'], pbi: '5 - ALPHASONIC CURITIBA', empresa: 'V3' },
  { cod: '7', nome: 'ULTRAMED ARAPONGAS', apolo: ['Ultramed Arapongas Filial'], pbi: '7 - ULTRAMED ARAPONGAS FILIAL', empresa: 'SI2M' },
  { cod: '10', nome: 'ALPHASONIC APUCARANA', apolo: ['AlphaSonic Apucarana'], pbi: '10 - ALPHASONIC APUCARANA', empresa: 'SRA' },
  { cod: '11', nome: 'ULTRASONIC LONDRINA', apolo: [], pbi: '11 - ULTRASONIC LONDRI PR', empresa: '' },
  { cod: '17', nome: 'ALPHASONIC LONDRINA (PALHANO)', apolo: ['AlphaSonic Palhano', 'MedicalShare'], pbi: '17 - ALPHASONIC LONDRINA', empresa: '' }
];

// Responsáveis pelo fechamento da conta (faturistas). Os genéricos valem para qualquer unidade.
const FATURISTAS_PADRAO = [
  { nome: 'FATURISTA DA UNIDADE', unidades: '', generico: true, ativo: true, origem: 'padrão' },
  { nome: 'PARTICULAR - EQUIPE UNIDADE', unidades: '', generico: true, ativo: true, origem: 'padrão' }
];
const RETENCAO_NC_PADRAO = 60;

function configPadrao() {
  return {
    schema: SCHEMA_CONFIG, versaoSchema: 1, revisao: 1, atualizadoEm: agoraISO(),
    parametros: { tolConferencia: 7, tolCorrecao: 0, minTruncamento: 20, valorSimbolico: 0.01, retencaoNC: RETENCAO_NC_PADRAO, prestadorGenerico: '2', prestadoresGenericos: ['2'], unidadesIgnoradas: clone(UNIDADES_IGNORADAS_PADRAO), prestadoresForaCorrecao: PRESTADORES_FORA_CORRECAO_PADRAO.map(p => p[0]) },
    unidades: UNIDADES_PADRAO.map(u => ({ ...clone(u), cnpj: UNIDADES_REGRAS[u.cod]?.cnpj || '', pctUSG: UNIDADES_REGRAS[u.cod]?.pctUSG ? { ...UNIDADES_REGRAS[u.cod].pctUSG } : null })),
    prestadores: [],
    faturistas: clone(FATURISTAS_PADRAO),
    faixasUSG: clone(FAIXAS_USG_PADRAO), classes: classesPadrao(), convenios: [], fechamento: { ...FECHAMENTO_PADRAO }, reajusteAnual: reajustePadrao(),
    classificacao: clone(CLASSIFICACAO_PADRAO), naoPagos: [],
    situacoesNC: clone(SITUACOES_NC_CADASTRO_PADRAO), naturezasNC: []
  };
}

function validarConfig(c) {
  const erros = [];
  if (!c || c.schema !== SCHEMA_CONFIG) erros.push('arquivo não é uma configuração do Repasse Médico');
  else {
    if (c.versaoSchema !== 1) erros.push(`versão de esquema ${c.versaoSchema} não suportada`);
    const p = c.parameters || c.parametros;
    if (!p || [p.tolConferencia, p.tolCorrecao, p.minTruncamento].some(v => !Number.isFinite(+v) || +v < 0)) erros.push('parâmetros ausentes ou inválidos');
    if (!Array.isArray(c.unidades) || c.unidades.some(u => !u.cod)) erros.push('tabela de unidades inválida');
    if (!Array.isArray(c.prestadores)) erros.push('tabela de prestadores inválida');
    if (c.faturistas !== undefined && (!Array.isArray(c.faturistas) || c.faturistas.some(f => !f.nome))) erros.push('tabela de faturistas inválida');
    if (p && p.retencaoNC !== undefined && !(+p.retencaoNC >= 1 && +p.retencaoNC <= 366)) erros.push('retenção de dados das NCs fora de 1 a 366 dias');
    if (c.modelosExportacao !== undefined && (!Array.isArray(c.modelosExportacao) || c.modelosExportacao.some(m => !m || !m.id || !Array.isArray(m.colunas)))) erros.push('modelos de exportação inválidos');
    if (c.naoPagos !== undefined && (!Array.isArray(c.naoPagos) || c.naoPagos.some(n => !n || !String(n.cod || '').trim()))) erros.push('lista de procedimentos que não são pagos inválida');
    if (!Array.isArray(c.classificacao)) erros.push('regras de classificação inválidas');
    else for (const r of c.classificacao) { try { new RegExp(r.padrao); } catch (e) { erros.push(`regra «${r.id}» com padrão inválido`); } if (!TIPOS_ITEM[r.tipo]) erros.push(`regra «${r.id}» com tipo desconhecido`); }
    const cods = contar(c.unidades || [], u => String(u.cod));
    for (const [k, n] of cods) if (n > 1) erros.push(`unidade ${k} repetida`);
    const nomesApolo = contar((c.unidades || []).flatMap(u => (u.apolo || []).map(norm)), x => x);
    for (const [k, n] of nomesApolo) if (n > 1) erros.push(`nome do Apolo «${k}» ligado a mais de uma unidade`);
  }
  return erros;
}

// Configurações gravadas por versões anteriores ganham os campos novos sem perder o que o usuário editou.
function migrarConfig(c) {
  let mudou = false;
  if (!Array.isArray(c.faturistas)) { c.faturistas = clone(FATURISTAS_PADRAO); mudou = true; }
  if (c.parametros && c.parametros.retencaoNC === undefined) { c.parametros.retencaoNC = RETENCAO_NC_PADRAO; mudou = true; }
  // Prestador genérico: lançado antes de se saber quem lauda; o relatório dele vai para a Correção de prestador.
  if (c.parametros && c.parametros.prestadorGenerico === undefined) { c.parametros.prestadorGenerico = '2'; mudou = true; }
  if (c.parametros && !Array.isArray(c.parametros.prestadoresGenericos)) { c.parametros.prestadoresGenericos = [String(c.parametros.prestadorGenerico || '2')]; mudou = true; }
  if (c.parametros && !Array.isArray(c.parametros.prestadoresForaCorrecao)) { c.parametros.prestadoresForaCorrecao = PRESTADORES_FORA_CORRECAO_PADRAO.map(p => p[0]); mudou = true; }
  if (c.parametros && !Array.isArray(c.parametros.unidadesIgnoradas)) { c.parametros.unidadesIgnoradas = clone(UNIDADES_IGNORADAS_PADRAO); mudou = true; }
  // MedicalShare: nome antigo no Apolo da unidade 17 (Palhano), faturada pela AlphaSonic Londrina.
  const u17 = (c.unidades || []).find(u => String(u.cod) === '17');
  if (u17 && !(c.unidades || []).some(u => (u.apolo || []).some(a => norm(a) === 'MEDICALSHARE'))) { u17.apolo = [...(u17.apolo || []), 'MedicalShare']; mudou = true; }
  if (migrarRegras(c)) mudou = true;
  // SOL-F48: regras de HM antigas (padrão do sufixo que nunca casava; grupo só com «HONORARIO») passam ao padrão novo.
  // Regra que o usuário editou fica como está.
  for (const r of c.classificacao || []) {
    if (r.id === 'hm-sufixo' && r.padrao === '(^|\\s)-\\s*HM\\s*$') { r.padrao = HM_DESCRICAO_PADRAO; r.nota = 'Descrição começa com «HM» ou termina em «- HM»'; mudou = true; }
    if (r.id === 'hm-grupo' && r.padrao === 'HONORARIO') { r.padrao = HM_GRUPO_PADRAO; mudou = true; }
  }
  // 11/12/2026: regra do ato de coleta (excluir do MV) entra no começo das regras de quem já tinha a configuração.
  if (Array.isArray(c.classificacao) && !c.classificacao.some(r => r.id === 'ato-coleta')) { c.classificacao.unshift({ ...CLASSIFICACAO_PADRAO.find(r => r.id === 'ato-coleta') }); mudou = true; }
  if (!Array.isArray(c.naoPagos)) { c.naoPagos = []; mudou = true; }
  // 30/12/2026: cadastro de situações e naturezas de NC (já vem com a «Ressalva», que paga na próxima competência).
  if (!Array.isArray(c.situacoesNC)) { c.situacoesNC = clone(SITUACOES_NC_CADASTRO_PADRAO); mudou = true; }
  if (!Array.isArray(c.naturezasNC)) { c.naturezasNC = []; mudou = true; }   // item 13 (23/12/2026): procedimentos que não são pagos
  if (!Array.isArray(c.descontos)) { c.descontos = []; mudou = true; }   // descontos parcelados (SOL-F31)
  if (!c.reajusteAnual) { c.reajusteAnual = reajustePadrao(); mudou = true; }   // SOL-F49: lembrete do reajuste anual (janeiro, a partir do ano seguinte)
  // v3.0: nomes das pastas e modelos de exportação da equipe (vão com a configuração compartilhada).
  if (!c.pastas || typeof c.pastas !== 'object' || Array.isArray(c.pastas)) { c.pastas = {}; mudou = true; }
  if (!Array.isArray(c.modelosExportacao)) { c.modelosExportacao = []; mudou = true; }
  return mudou;
}
// Inclui responsáveis novos (ex.: lidos da planilha manual ou do Power BI); devolve quantos entraram.
function registrarFaturistas(cfg, nomes, origem) {
  let n = 0;
  for (const bruto of nomes) {
    const nome = String(bruto || '').trim(); if (!nome) continue;
    if (cfg.faturistas.some(f => norm(f.nome) === norm(nome))) continue;
    cfg.faturistas.push({ nome, unidades: '', generico: false, ativo: true, origem, em: agoraISO() }); n++;
  }
  return n;
}

/* ---------- Classificação do tipo de item (RN-199) ---------- */
// P2: cada padrão é compilado uma vez (antes, a cada linha do relatório). Padrão inválido fica em cache como null.
const _cacheRegex = new Map();
function regexClassificacao(padrao) {
  if (_cacheRegex.has(padrao)) return _cacheRegex.get(padrao);
  let re = null; try { re = new RegExp(padrao); } catch (e) { re = null; }
  if (_cacheRegex.size > 1000) _cacheRegex.clear();
  _cacheRegex.set(padrao, re); return re;
}
function classificarItem(reg, regras) {
  const campos = { grupo: norm(reg.grupoNome), descricao: norm(reg.procDesc), codigo: String(reg.codigo) };
  for (const r of regras) {
    if (!r.ativa) continue;
    const alvo = campos[r.campo]; if (alvo === undefined) continue;
    const re = regexClassificacao(r.padrao); if (!re) continue;
    if (re.test(alvo)) return { tipo: r.tipo, regra: r.id };
  }
  return { tipo: 'desconhecido', regra: '' };
}

/* ---------- Unidades e prestadores ---------- */
const unidadePorCod = (cfg, cod) => cfg.unidades.find(u => String(u.cod) === String(cod)) || null;
const nomesApoloDaUnidade = (cfg, cod) => new Set((unidadePorCod(cfg, cod)?.apolo || []).map(norm));

/* Prestadores: o par código ↔ nome vem do cabeçalho do relatório MV (fonte oficial).
 * O médico do Apolo só é ligado ao prestador por nome normalizado idêntico ou por alias validado (RN-208). */
function registrarPrestadorDoMV(cfg, cod, nome) {
  if (!cod || !nome) return false;
  let p = cfg.prestadores.find(x => String(x.cod) === String(cod));
  if (p) { if (!p.nomeMV) p.nomeMV = nome; return false; }
  cfg.prestadores.push({ cod: String(cod), nomeMV: nome, aliases: [], naoRealizaRepasse: false, origem: 'cabeçalho do relatório MV', em: agoraISO(), regras: regrasPrestadorVazias() });
  return true;
}
// Índice: nome normalizado do Apolo → [{prestador, via}]. Duas entradas para o mesmo nome = conflito.
function indicePrestadores(cfg) {
  const idx = new Map();
  const add = (n, p, via) => { if (!n) return; const a = idx.get(n) || []; if (!a.some(x => x.p.cod === p.cod)) a.push({ p, via }); idx.set(n, a); };
  for (const p of cfg.prestadores) {
    add(norm(p.nomeMV), p, 'nome idêntico ao cabeçalho do MV');
    for (const a of p.aliases || []) if (a.status === 'validado') add(norm(a.nome), p, `alias validado (${a.responsavel || 'sem responsável'})`);
  }
  return idx;
}
function prestadorDoMedico(idx, medicoApolo) {
  const a = idx.get(norm(medicoApolo)) || [];
  if (a.length === 1) return { estado: 'ok', prestador: a[0].p, via: a[0].via };
  if (a.length > 1) return { estado: 'conflito', candidatos: a.map(x => x.p) };
  return { estado: 'sem-cadastro' };
}
/* ---------- Equivalências de nomes de médico (aliases), v3.0.0-alpha.108, parte 2 (prévia aprovada em 23/12/2026) ----------
 * A mesma rotina das equivalências TUSS e dos nomes de convênio: sugestão (médico do Apolo sem vínculo com nome parecido
 * no cadastro) entra como pendente → alguém valida (fica quem e quando) → só o alias «validado» identifica o prestador
 * (RN-208, como antes). «Não é o mesmo» guarda o alias como «desativado» e a sugestão não volta. O mesmo nome ligado a
 * dois prestadores já era conflito em prestadorDoMedico (não é aplicado); aqui ele aparece para resolver. */
const STATUS_ALIAS = { pendente: 'Pendente', validado: 'Validado', desativado: 'Desativado' };
// Prestadores do cadastro com nome parecido (todas as palavras do nome menor, com 2 ou mais, estão no maior). Só dica.
function prestadoresParecidos(cfg, nome) {
  const t = tokensNome(norm(nome));
  return (cfg.prestadores || []).filter(p => {
    const q = tokensNome(norm(p.nomeMV)); if (!q.length) return false;
    const [menor, maior] = q.length <= t.length ? [q, t] : [t, q];
    return menor.length >= 2 && menor.every(x => maior.includes(x));
  }).slice(0, 3);
}
// Nomes (normalizados) que identificam mais de um prestador: nome do MV ou alias validado.
function conflitosAliasPrestador(cfg) {
  return [...indicePrestadores(cfg)].filter(([, a]) => a.length > 1).map(([n, a]) => ({ nome: n, prestadores: a.map(x => x.p) }));
}
// Muda a situação de um alias (cria o registro se não existir). Devolve {ok, alias} ou {erro}.
function alterarAliasPrestador(cfg, cod, nome, novoStatus, responsavel = '', motivo = '', origem = '', competencia = '') {
  const p = (cfg.prestadores || []).find(x => String(x.cod) === String(cod)), v = String(nome || '').trim();
  if (!p) return { erro: `Prestador ${cod} não está cadastrado.` };
  if (!v) return { erro: 'Nome vazio.' };
  if (norm(v) === norm(p.nomeMV)) return { erro: `«${v}» já é o nome do prestador no MV.` };
  if (!STATUS_ALIAS[novoStatus]) return { erro: `Situação inválida «${novoStatus}».` };
  p.aliases = p.aliases || [];
  let a = p.aliases.find(x => norm(x.nome) === norm(v));
  if (!a) { a = { nome: v, status: 'pendente', responsavel: '', em: '', motivo: '', origem: origem || 'cadastro manual', competencia, historico: [] }; p.aliases.push(a); }
  const em = agoraISO();
  a.historico = [...(a.historico || []), { em, por: responsavel || '', de: a.status || '', para: novoStatus, motivo }];
  a.status = novoStatus;
  if (novoStatus === 'validado') { a.responsavel = responsavel || ''; a.em = em; if (motivo) a.motivo = motivo; if (competencia) a.competencia = competencia; }
  return { ok: true, prestador: p, alias: a };
}
// Uma linha por alias registrado, por sugestão (médico do Apolo sem vínculo, nome parecido) e por médico sem prestador.
// medicos: [[nome no Apolo, nº de laudos], …] da planilha aberta.
function listaEquivalenciasPrestador(cfg, medicos = []) {
  const idx = indicePrestadores(cfg), conf = new Set(conflitosAliasPrestador(cfg).map(c => c.nome));
  const uso = new Map((medicos || []).map(([m, n]) => [norm(m), n])), linhas = [];
  const base = p => ({ cod: String(p.cod), nomeMV: p.nomeMV || '' });
  for (const p of cfg.prestadores || []) for (const a of p.aliases || []) {
    const status = STATUS_ALIAS[a.status] ? a.status : 'pendente';
    linhas.push({ ...base(p), nome: a.nome, status, responsavel: a.responsavel || '', em: a.em || '', origem: a.origem || '', motivo: a.motivo || '', historico: a.historico || [],
      conflito: status === 'validado' && conf.has(norm(a.nome)), uso: uso.get(norm(a.nome)) || 0 });
  }
  // Médico do Apolo que não identifica ninguém: sugestão para cada prestador parecido (menos onde já foi decidido);
  // sem parecido, ou com todos recusados, fica «sem prestador», para ligar à mão. Alias pendente já aparece acima.
  const registrados = new Set((cfg.prestadores || []).flatMap(p => (p.aliases || []).map(a => `${p.cod}|${norm(a.nome)}`)));
  const pendentes = new Set((cfg.prestadores || []).flatMap(p => (p.aliases || []).filter(a => a.status === 'pendente').map(a => norm(a.nome))));
  for (const [m, n] of medicos || []) {
    const k = norm(m); if (!k || idx.has(k) || pendentes.has(k)) continue;
    const par = prestadoresParecidos(cfg, m).filter(p => !registrados.has(`${p.cod}|${k}`));
    if (par.length) for (const p of par) linhas.push({ ...base(p), nome: m, status: 'pendente', sugestao: true, origem: 'sugestão: nome parecido no cadastro', responsavel: '', em: '', historico: [], conflito: false, uso: n });
    else linhas.push({ cod: '', nomeMV: '', nome: m, status: 'sem-prestador', origem: 'médico só no Apolo', responsavel: '', em: '', historico: [], conflito: false, uso: n });
  }
  return linhas;
}
// Resolve um conflito: o nome fica só no prestador escolhido; nos outros, o alias é desativado (o nome do MV não muda).
function resolverConflitoAlias(cfg, nome, codManter, responsavel = '', motivo = '') {
  const k = norm(nome); let n = 0;
  for (const p of cfg.prestadores || []) {
    if (String(p.cod) === String(codManter)) continue;
    const a = (p.aliases || []).find(x => norm(x.nome) === k && x.status === 'validado');
    if (a && alterarAliasPrestador(cfg, p.cod, a.nome, 'desativado', responsavel, motivo || `conflito: o nome fica no prestador ${codManter}`).ok) n++;
  }
  return n;
}
// Médicos do Apolo ligados a um prestador do MV (para filtrar «Só no laudo» na conferência).
function medicosDoPrestador(cfg, cod) {
  const p = cfg.prestadores.find(x => String(x.cod) === String(cod));
  if (!p) return [];
  return [norm(p.nomeMV), ...(p.aliases || []).filter(a => a.status === 'validado').map(a => norm(a.nome))].filter(Boolean);
}
