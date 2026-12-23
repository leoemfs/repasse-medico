/* ============================================================
 * Controle de contratos de prestadores (pedido de 16/12/2026; prévia aprovada: docs/prototipos/contratos/)
 * Substitui a planilha «CONTROLE DE CONTRATOS DE PRESTADORES.xlsx». Fica numa pasta própria, separada da do repasse.
 * Base dos contratos (arquivo próprio, gravado pela tela):
 *   {versao, prestadores:[{id, cod, nome, categoria, crm, rqe, email, razao, cnpj, obs}],
 *    contratos:[{id 'CT-024', prestadorId, tipo, empresa, situacao, situacaoDesde, pagamento, regra, unidades:['1','4'],
 *                anexadoMV, solicitacao, assinatura, inicio, prazoTipo 'indeterminado'|'determinado'|'', prazoMeses, fim,
 *                revisao, avisos:[90,60,30], renovacao, checklist:{item: 'OK'|'Pendente'|'N/A'}, arquivos:[nome], pasta, obs,
 *                historico:[{em, por, texto}], criadoEm, atualizadoEm}],
 *    aditivos:[{id 'AD-001', contrato, numero, tipo, descricao, situacao, anexadoMV, assinatura, efeitos, arquivo, obs, historico}],
 *    encerramentos:[{contrato, forma, solicitadoPor, comunicacao, efetiva, acerto, arquivo, obs, por, em}]}
 * Datas sempre 'AAAA-MM-DD'. «Hoje» é passado pela tela (testes usam clock.install).
 * Regras puras: a tela (parte 2) cuida da pasta, dos arquivos e da exportação.
 * ============================================================ */
const CONTRATOS_VERSAO = 1;
// Situações do contrato, na ordem do fluxo. grupo: pendente | andamento | vigente | suspenso | encerrado.
const SITUACOES_CONTRATO = [
  { nome: 'Pendente de solicitação', grupo: 'pendente' },
  { nome: 'A apurar', grupo: 'andamento' },
  { nome: 'Em elaboração', grupo: 'andamento' },
  { nome: 'Em análise jurídica', grupo: 'andamento' },
  { nome: 'Ajustes solicitados', grupo: 'andamento' },
  { nome: 'Aguardando assinatura', grupo: 'andamento' },
  { nome: 'Vigente', grupo: 'vigente' },
  { nome: 'Suspenso', grupo: 'suspenso' },
  { nome: 'Encerrado', grupo: 'encerrado' }
];
const TIPOS_CONTRATO = ['USG – percentual', 'Demais laudos – classe', 'Curitiba – laudos', 'Locação de equipamento USG', 'PET-CT', 'Sedação', 'Outros'];
const CATEGORIAS_PRESTADOR = ['Médico', 'Residente', 'Empresa'];
const EMPRESAS_CONTRATANTES = ['SRA – CLÍNICA DE DIAGNÓSTICO POR IMAGEM LTDA. (10.304.593/0007-29)', 'STA – DIAGNÓSTICO POR IMAGEM LTDA. (CNPJ 09.346.898/0002-00)'];
const PAGAMENTOS_CONTRATO = ['Dia 15 ou próximo dia útil', 'Último dia útil do mês'];
const ANEXADO_MV = ['Anexado', 'Não anexado'];
const RENOVACOES_CONTRATO = ['', 'Renovar – em negociação', 'Renovar', 'Não renovar'];
const AVISOS_VENCIMENTO_PADRAO = [90, 60, 30];
const TIPOS_ADITIVO = ['Alteração de valor/percentual', 'Inclusão de unidade', 'Exclusão de unidade', 'Inclusão de exame/serviço', 'Alteração de prazo', 'Alteração cadastral', 'Outros'];
const SITUACOES_ADITIVO = ['Em elaboração', 'Em análise jurídica', 'Ajustes solicitados', 'Aguardando assinatura', 'Assinado', 'Cancelado'];
const FORMAS_ENCERRAMENTO = ['Denúncia com aviso de 90 dias', 'Rescisão por descumprimento', 'Mútuo acordo', 'Caso fortuito/força maior', 'Falência/recuperação judicial', 'Fim do prazo determinado'];
const SOLICITADO_POR = ['CONTRATANTE', 'CONTRATADA', 'Ambas'];
// Unidades com a escrita da planilha de contratos (a mesma do Anexo I).
const UNIDADES_CONTRATO = [
  { cod: '1', nome: 'Ultramed Apucarana' }, { cod: '2', nome: 'Ultramed Jacarezinho' }, { cod: '4', nome: 'Ultramed Cambé' },
  { cod: '5', nome: 'Alphasonic Curitiba' }, { cod: '7', nome: 'Ultramed Arapongas' }, { cod: '10', nome: 'Alphasonic Apucarana' },
  { cod: '17', nome: 'Alphasonic Londrina' }
];
// Checklist de 16 itens. auto: calculado pelos dados (não se marca); os outros se marcam OK, Pendente ou N/A.
const CHECKLIST_CONTRATO = [
  { id: 'razaoCnpj', rotulo: 'Razão social e CNPJ', auto: true },
  { id: 'endereco', rotulo: 'Endereço da sede e CEP' },
  { id: 'representante', rotulo: 'Representante legal e CPF' },
  { id: 'regime', rotulo: 'Regime tributário' },
  { id: 'inscricao', rotulo: 'Inscrição municipal' },
  { id: 'banco', rotulo: 'Dados bancários (conta PJ)' },
  { id: 'unidadesRegra', rotulo: 'Unidades e regra de repasse definidas', auto: true },
  { id: 'empresa', rotulo: 'Empresa contratante definida', auto: true },
  { id: 'contratoSocial', rotulo: 'Contrato social' },
  { id: 'cartaoCnpj', rotulo: 'Cartão CNPJ' },
  { id: 'certidaoCrm', rotulo: 'Certidão de regularidade CRM' },
  { id: 'comprovanteRqe', rotulo: 'Comprovante RQE' },
  { id: 'apoliceRc', rotulo: 'Apólice seguro RC' },
  { id: 'certificado', rotulo: 'Certificado digital ICP-Brasil' },
  { id: 'testemunhas', rotulo: 'Testemunhas (2)' },
  { id: 'assinadoArquivado', rotulo: 'Contrato assinado arquivado' }
];
const DIAS_PARADO = 30, DIAS_REVISAO = 60, DIAS_PAINEL = 90;

const contratosVazio = () => ({ versao: CONTRATOS_VERSAO, prestadores: [], contratos: [], aditivos: [], encerramentos: [], dispensados: [] });
const grupoSituacao = s => SITUACOES_CONTRATO.find(x => x.nome === s)?.grupo || '';
const empresaCurta = e => String(e || '').split(/\s+[–-]\s+/)[0].trim();
const nomeUnidadeContrato = cod => { const u = UNIDADES_CONTRATO.find(x => x.cod === String(cod)); return u ? `${u.cod} - ${u.nome}` : String(cod); };
const textoUnidadesContrato = l => (l || []).map(nomeUnidadeContrato).join(', ');
const _hojeCt = h => paraData(h || new Date());
const _isoCt = v => { const d = paraData(v); return d ? isoDia(d) : ''; };
const _diasAte = (iso, hoje) => iso ? diaSerial(paraData(iso)) - diaSerial(_hojeCt(hoje)) : null;
const _numId = id => +(String(id || '').match(/(\d+)\s*$/) || [0, 0])[1];
const _fmtId = (pref, n) => `${pref}-${String(n).padStart(3, '0')}`;
const proximoIdContrato = base => _fmtId('CT', Math.max(0, ...base.contratos.map(c => _numId(c.id))) + 1);
const proximoIdAditivo = base => _fmtId('AD', Math.max(0, ...base.aditivos.map(a => _numId(a.id))) + 1);
const prestadorDoContrato = (base, ct) => base.prestadores.find(p => p.id === ct?.prestadorId) || null;
const contratoPorId = (base, id) => base.contratos.find(c => c.id === id) || null;
const _hist = (obj, texto, por, em) => { (obj.historico = obj.historico || []).push({ em: em || agoraISO(), por: por || '', texto }); };
const idPrestadorContrato = (cod, nome) => cod ? String(cod) : 'N:' + norm(nome || '');

// Inclui (ou devolve) o prestador na base dos contratos. Mesmo código do MV, ou mesmo nome sem código = mesmo prestador.
function garantirPrestadorContrato(base, dados) {
  const cod = String(dados.cod || '').trim(), id = idPrestadorContrato(cod, dados.nome);
  let p = base.prestadores.find(x => x.id === id) || (!cod ? null : base.prestadores.find(x => !x.cod && norm(x.nome) === norm(dados.nome)));
  if (p) { if (cod && !p.cod) { const antigo = p.id; p.cod = cod; p.id = id; base.contratos.forEach(c => { if (c.prestadorId === antigo) c.prestadorId = id; }); } return p; }
  p = { id, cod, nome: String(dados.nome || '').trim(), categoria: dados.categoria || '', crm: dados.crm ? String(dados.crm) : '', rqe: dados.rqe ? String(dados.rqe) : '',
    cpf: dados.cpf || '', cpfSocio: dados.cpfSocio || '', telefone: dados.telefone ? String(dados.telefone) : '',
    email: dados.email || '', razao: dados.razao || '', cnpj: dados.cnpj || '', obs: dados.obs || '' };
  base.prestadores.push(p);
  return p;
}

/* ---------- Contrato: criar, alterar, vigência ---------- */
function novoContrato(base, dados, por, hoje) {
  const id = dados.id || proximoIdContrato(base);
  if (contratoPorId(base, id)) throw new Error(`Já existe o contrato ${id}.`);
  const p = dados.prestadorId ? base.prestadores.find(x => x.id === dados.prestadorId) : garantirPrestadorContrato(base, dados.prestador || {});
  if (!p) throw new Error('Escolha o prestador do contrato.');
  const em = agoraISO(), dia = isoDia(_hojeCt(hoje));
  const ct = { id, prestadorId: p.id, tipo: dados.tipo || '', empresa: dados.empresa || '', situacao: dados.situacao || 'Pendente de solicitação', situacaoDesde: dados.situacaoDesde || dia,
    pagamento: dados.pagamento || '', regra: dados.regra || '', unidades: (dados.unidades || []).map(String), anexadoMV: dados.anexadoMV || '',
    solicitacao: _isoCt(dados.solicitacao), assinatura: _isoCt(dados.assinatura), inicio: _isoCt(dados.inicio), prazoTipo: dados.prazoTipo || '', prazoMeses: +dados.prazoMeses || 0,
    fim: _isoCt(dados.fim), revisao: _isoCt(dados.revisao), avisos: dados.avisos || AVISOS_VENCIMENTO_PADRAO.slice(), renovacao: dados.renovacao || '',
    checklist: { ...(dados.checklist || {}) }, arquivos: dados.arquivos || [], pasta: dados.pasta || '', obs: dados.obs || '', historico: [], criadoEm: em, atualizadoEm: em };
  if (!grupoSituacao(ct.situacao)) throw new Error(`Situação desconhecida: «${ct.situacao}».`);
  _hist(ct, dados.origem || `Incluído como ${ct.situacao}`, por, em);
  base.contratos.push(ct);
  return ct;
}

// Fim da vigência: prazo determinado em meses a partir do início (10/01/2025 + 24 meses = 10/01/2027). Sem prazo em meses, vale o fim informado.
function fimDaVigencia(ct) {
  if (ct.prazoTipo === 'indeterminado') return '';
  if (ct.prazoTipo === 'determinado' && ct.inicio && +ct.prazoMeses > 0) {
    const d = paraData(ct.inicio), alvo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + +ct.prazoMeses, 1));
    const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
    return isoDia(new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth(), Math.min(d.getUTCDate(), ultimo))));
  }
  return ct.fim || '';
}

/* Situação da vigência (mesma regra da planilha antiga): só conta vencimento de contrato Vigente; indeterminado não vence.
 * codigo: encerrado | suspenso | nao-vigente | sem-prazo | indeterminado | sem-fim | vencido | vence | em-vigor. */
function situacaoVigencia(ct, hoje) {
  const g = grupoSituacao(ct.situacao);
  if (g === 'encerrado') return { codigo: 'encerrado', texto: 'Encerrado', dias: null };
  if (g === 'suspenso') return { codigo: 'suspenso', texto: 'Suspenso', dias: null };
  if (g !== 'vigente') return { codigo: 'nao-vigente', texto: 'Ainda não vigente', dias: null };
  if (!ct.prazoTipo && !ct.fim) return { codigo: 'sem-prazo', texto: 'Prazo não informado', dias: null };
  if (ct.prazoTipo === 'indeterminado') return { codigo: 'indeterminado', texto: 'Indeterminado', dias: null };
  const fim = fimDaVigencia(ct);
  if (!fim) return { codigo: 'sem-fim', texto: 'Sem data de fim', dias: null };
  const dias = _diasAte(fim, hoje);
  if (dias < 0) return { codigo: 'vencido', texto: `Vencido há ${-dias} dia(s)`, dias, fim };
  const aviso = [...(ct.avisos?.length ? ct.avisos : AVISOS_VENCIMENTO_PADRAO)].sort((a, b) => a - b).find(n => dias <= n);
  if (aviso) return { codigo: 'vence', texto: `Vence em até ${aviso} dias`, dias, fim, aviso };
  return { codigo: 'em-vigor', texto: 'Em vigor', dias, fim };
}
// Situação mostrada na lista: «Vencido» no lugar de «Vigente» quando a data de fim já passou.
const situacaoExibida = (ct, hoje) => situacaoVigencia(ct, hoje).codigo === 'vencido' ? 'Vencido' : ct.situacao;

// Revisão anual de valores (cláusula 2.5 da minuta): atrasada, em até 60 dias, em dia.
function alertaRevisao(ct, hoje) {
  if (!ct.revisao || grupoSituacao(ct.situacao) === 'encerrado') return null;
  const dias = _diasAte(ct.revisao, hoje);
  if (dias < 0) return { codigo: 'atrasada', texto: 'Revisão atrasada', dias };
  if (dias <= DIAS_REVISAO) return { codigo: 'proxima', texto: `Revisar em até ${DIAS_REVISAO} dias`, dias };
  return { codigo: 'em-dia', texto: 'Em dia', dias };
}

// Campos que entram no histórico quando mudam.
const CAMPOS_HISTORICO_CT = { situacao: 'Situação', tipo: 'Tipo', empresa: 'Empresa contratante', anexadoMV: 'Anexado ao MV', solicitacao: 'Solicitação', assinatura: 'Assinatura',
  inicio: 'Início da vigência', fim: 'Fim da vigência', revisao: 'Próxima revisão', renovacao: 'Renovação', regra: 'Regra de repasse', unidades: 'Unidades' };
const _valHist = (k, v) => k === 'unidades' ? textoUnidadesContrato(v) || '—' : /^(solicitacao|assinatura|inicio|fim|revisao)$/.test(k) ? (v ? fmtData(paraData(v)) : '—') : (v || '—');
// Altera campos do contrato e registra no histórico o que mudou. Encerrar é só por registrarEncerramento.
function alterarContrato(base, id, campos, por, hoje) {
  const ct = contratoPorId(base, id); if (!ct) throw new Error(`Contrato ${id} não encontrado.`);
  if (campos.situacao === 'Encerrado' && ct.situacao !== 'Encerrado') throw new Error('Para encerrar, use «Registrar encerramento».');
  if (campos.situacao && !grupoSituacao(campos.situacao)) throw new Error(`Situação desconhecida: «${campos.situacao}».`);
  const em = agoraISO(), mud = [];
  for (const [k, v0] of Object.entries(campos)) {
    if (k === 'id' || k === 'prestadorId' || k === 'historico') continue;
    let v = v0;
    if (/^(solicitacao|assinatura|inicio|fim|revisao)$/.test(k)) v = _isoCt(v);
    if (k === 'unidades') v = (v || []).map(String);
    if (k === 'prazoMeses') v = +v || 0;
    if (JSON.stringify(ct[k] ?? '') === JSON.stringify(v ?? '')) continue;
    if (CAMPOS_HISTORICO_CT[k]) mud.push(k === 'situacao' ? `Situação: ${v}` : `${CAMPOS_HISTORICO_CT[k]}: ${_valHist(k, ct[k])} → ${_valHist(k, v)}`);
    ct[k] = v;
    if (k === 'situacao') ct.situacaoDesde = isoDia(_hojeCt(hoje));
  }
  if (mud.length) _hist(ct, mud.join(' · '), por, em);
  ct.atualizadoEm = em;
  return mud;
}
// Dados do prestador (CRM, e-mail, razão social, CNPJ…): valem para todos os contratos dele.
function alterarPrestadorContrato(base, prestadorId, campos) {
  const p = base.prestadores.find(x => x.id === prestadorId); if (!p) throw new Error('Prestador não encontrado.');
  for (const k of ['categoria', 'crm', 'rqe', 'cpf', 'cpfSocio', 'telefone', 'email', 'razao', 'cnpj', 'obs', 'nome']) if (k in campos) p[k] = String(campos[k] ?? '').trim();
  return p;
}

/* ---------- Checklist ---------- */
const _regraIndefinida = r => !String(r || '').trim() || /definir|apurar/i.test(r);
function checklistDoContrato(base, ct) {
  const p = prestadorDoContrato(base, ct) || {};
  const auto = {
    razaoCnpj: p.razao && p.cnpj ? 'OK' : 'Pendente',
    unidadesRegra: (ct.unidades || []).length && !_regraIndefinida(ct.regra) ? 'OK' : 'Pendente',
    empresa: ct.empresa ? 'OK' : 'Pendente'
  };
  const itens = CHECKLIST_CONTRATO.map(i => ({ ...i, valor: i.auto ? auto[i.id] : (['OK', 'Pendente', 'N/A'].includes(ct.checklist?.[i.id]) ? ct.checklist[i.id] : 'Pendente') }));
  const feitos = itens.filter(i => i.valor !== 'Pendente').length;
  return { itens, pendentes: itens.filter(i => i.valor === 'Pendente'), feitos, pct: Math.round(feitos / itens.length * 100) };
}
function marcarChecklist(base, id, item, valor, por) {
  const ct = contratoPorId(base, id); if (!ct) throw new Error(`Contrato ${id} não encontrado.`);
  const def = CHECKLIST_CONTRATO.find(i => i.id === item);
  if (!def) throw new Error(`Item de checklist desconhecido: ${item}.`);
  if (def.auto) throw new Error(`«${def.rotulo}» é calculado pelos dados do contrato.`);
  if (!['OK', 'Pendente', 'N/A'].includes(valor)) throw new Error('Use OK, Pendente ou N/A.');
  if (ct.checklist[item] === valor) return false;
  ct.checklist[item] = valor; ct.atualizadoEm = agoraISO();
  _hist(ct, `Checklist: ${def.rotulo} → ${valor}`, por);
  return true;
}

/* ---------- Aditivos ---------- */
function registrarAditivo(base, dados, por) {
  const ct = contratoPorId(base, dados.contrato); if (!ct) throw new Error(`Contrato ${dados.contrato} não encontrado.`);
  const numero = +dados.numero || Math.max(0, ...base.aditivos.filter(a => a.contrato === ct.id).map(a => +a.numero || 0)) + 1;
  const ad = { id: dados.id || proximoIdAditivo(base), contrato: ct.id, numero, tipo: dados.tipo || '', descricao: dados.descricao || '', situacao: dados.situacao || 'Em elaboração',
    anexadoMV: dados.anexadoMV || '', assinatura: _isoCt(dados.assinatura), efeitos: _isoCt(dados.efeitos), arquivo: dados.arquivo || '', obs: dados.obs || '', historico: [] };
  if (!SITUACOES_ADITIVO.includes(ad.situacao)) throw new Error(`Situação de aditivo desconhecida: «${ad.situacao}».`);
  if (base.aditivos.some(a => a.id === ad.id)) throw new Error(`Já existe o aditivo ${ad.id}.`);
  base.aditivos.push(ad);
  _hist(ad, `Registrado como ${ad.situacao}`, por);
  _hist(ct, `Aditivo ${String(numero).padStart(2, '0')} registrado (${ad.tipo || 'sem tipo'}): ${ad.situacao}`, por);
  if (ad.situacao === 'Assinado') _hist(ct, `Aditivo ${String(numero).padStart(2, '0')} assinado${ad.descricao ? ` (${ad.descricao})` : ''}`, por);
  return ad;
}
function alterarAditivo(base, id, campos, por) {
  const ad = base.aditivos.find(a => a.id === id); if (!ad) throw new Error(`Aditivo ${id} não encontrado.`);
  if (campos.situacao && !SITUACOES_ADITIVO.includes(campos.situacao)) throw new Error(`Situação de aditivo desconhecida: «${campos.situacao}».`);
  const antes = ad.situacao;
  for (const k of ['tipo', 'descricao', 'situacao', 'anexadoMV', 'arquivo', 'obs']) if (k in campos) ad[k] = campos[k] || '';
  for (const k of ['assinatura', 'efeitos']) if (k in campos) ad[k] = _isoCt(campos[k]);
  if (ad.situacao !== antes) {
    _hist(ad, `Situação: ${ad.situacao}`, por);
    const ct = contratoPorId(base, ad.contrato);
    if (ct) _hist(ct, `Aditivo ${String(ad.numero).padStart(2, '0')}: ${ad.situacao}${ad.situacao === 'Assinado' && ad.descricao ? ` (${ad.descricao})` : ''}`, por);
  }
  return ad;
}
// Contagem (sem cancelados) e último aditivo assinado, como nas colunas automáticas da planilha antiga.
function aditivosDoContrato(base, id) {
  const l = base.aditivos.filter(a => a.contrato === id).sort((a, b) => a.numero - b.numero);
  const ass = l.filter(a => a.situacao === 'Assinado' && a.assinatura).map(a => a.assinatura).sort();
  return { lista: l, total: l.filter(a => a.situacao !== 'Cancelado').length, ultimoAssinado: ass.at(-1) || '' };
}

/* ---------- Encerramentos ---------- */
function registrarEncerramento(base, dados, por, hoje) {
  const ct = contratoPorId(base, dados.contrato); if (!ct) throw new Error(`Contrato ${dados.contrato} não encontrado.`);
  if (base.encerramentos.some(e => e.contrato === ct.id)) throw new Error(`O contrato ${ct.id} já tem encerramento registrado.`);
  if (!dados.forma) throw new Error('Informe a forma de encerramento.');
  const e = { contrato: ct.id, forma: dados.forma, solicitadoPor: dados.solicitadoPor || '', comunicacao: _isoCt(dados.comunicacao), efetiva: _isoCt(dados.efetiva),
    acerto: dados.acerto || '', arquivo: dados.arquivo || '', obs: dados.obs || '', por: por || '', em: agoraISO() };
  base.encerramentos.push(e);
  const antes = ct.situacao;
  ct.situacao = 'Encerrado'; ct.situacaoDesde = isoDia(_hojeCt(hoje)); ct.atualizadoEm = e.em;
  _hist(ct, `Encerrado (${e.forma}${e.efetiva ? `, efetivo em ${fmtData(paraData(e.efetiva))}` : ''}); antes: ${antes}`, por, e.em);
  return e;
}
const encerramentoDoContrato = (base, id) => base.encerramentos.find(e => e.contrato === id) || null;

/* ---------- Prestadores da base sem contrato ---------- */
// Prestadores do cadastro da ferramenta (Bases → Prestadores) sem contrato, ou só com contratos encerrados.
// Fora: genéricos (faturista, equipe) e os marcados «não realiza repasse».
// dispensados (16/12/2026): prestadores da base marcados «Não precisa de contrato» saem da lista e da contagem (opcoes.dispensados: só eles).
function prestadoresSemContrato(base, cfg, opcoes = {}) {
  const disp = new Set((base.dispensados || []).map(d => String(d.cod)));
  const ativos = new Set(base.contratos.filter(c => grupoSituacao(c.situacao) !== 'encerrado').map(c => prestadorDoContrato(base, c)).filter(Boolean)
    .flatMap(p => [p.cod ? 'C:' + p.cod : '', 'N:' + norm(p.nome)]).filter(Boolean));
  const genericos = new Set((cfg?.parametros?.prestadoresGenericos || [cfg?.parametros?.prestadorGenerico || '2']).map(String));
  return (cfg?.prestadores || []).filter(p => p.cod && p.nomeMV && !p.naoRealizaRepasse && !genericos.has(String(p.cod))
    && !ativos.has('C:' + p.cod) && !ativos.has('N:' + norm(p.nomeMV)) && disp.has(String(p.cod)) === !!opcoes.dispensados)
    .map(p => ({ cod: String(p.cod), nome: p.nomeMV, categoria: p.regras?.tipo === 'residente' ? 'Residente' : 'Médico' }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
// «Incluir prestadores da base»: cada um vira um contrato «Pendente de solicitação». unidades: {cod: ['1','17']} (opcional, vem da tela).
function incluirPrestadoresDaBase(base, cfg, cods, por, hoje, unidades = {}) {
  const sem = new Map(prestadoresSemContrato(base, cfg).map(p => [p.cod, p]));
  const criados = [];
  for (const cod of cods || []) {
    const p = sem.get(String(cod)); if (!p) continue;
    criados.push(novoContrato(base, { prestador: p, situacao: 'Pendente de solicitação', unidades: unidades[p.cod] || [], origem: 'Incluído da base como Pendente de solicitação' }, por, hoje));
  }
  return criados;
}

// «Não precisa de contrato»: tira da lista da base (pode desfazer com voltarPrestadoresDispensados).
function dispensarPrestadoresDaBase(base, cfg, cods, por) {
  base.dispensados = base.dispensados || [];
  const sem = new Map(prestadoresSemContrato(base, cfg).map(p => [p.cod, p])), feitos = [];
  for (const cod of cods || []) { const p = sem.get(String(cod)); if (!p) continue; base.dispensados.push({ cod: p.cod, nome: p.nome, por: por || '', em: agoraISO() }); feitos.push(p.cod); }
  return feitos;
}
function voltarPrestadoresDispensados(base, cods) {
  const l = new Set((cods || []).map(String)), antes = (base.dispensados || []).length;
  base.dispensados = (base.dispensados || []).filter(d => !l.has(String(d.cod)));
  return antes - base.dispensados.length;
}
/* ---------- Cadastro único com Bases (item 6 da lista de melhorias, 23/12/2026) ----------
 * O cadastro de Bases → Prestadores manda no código e no nome; os contratos guardam só o que é deles (CRM, CNPJ, e-mail…).
 * divergenciasCadastroContratos: compara cada prestador com contrato não encerrado com o cadastro de Bases.
 *   codigo:  sem código do MV, ou com código que não está em Bases;
 *   nome:    nome diferente do nome do MV em Bases;
 *   repasse: Bases marca «não realiza repasse», mas o contrato não está encerrado;
 *   pct:     contrato de USG com % na regra («44%») diferente do % que Bases usa na unidade do contrato. */
const pctDaRegraContrato = regra => { const m = String(regra || '').match(/(\d+(?:[.,]\d+)?)\s*%/); return m ? +m[1].replace(',', '.') / 100 : null; };
const _pctTxt = v => `${String(r2(v * 10000) / 100).replace('.', ',')}%`;
function divergenciasCadastroContratos(base, cfg) {
  const porCod = new Map((cfg?.prestadores || []).filter(p => p.cod).map(p => [String(p.cod), p]));
  const porNome = new Map((cfg?.prestadores || []).filter(p => p.nomeMV).map(p => [norm(p.nomeMV), p]));
  const saida = [];
  for (const p of base.prestadores) {
    const cts = base.contratos.filter(c => c.prestadorId === p.id && grupoSituacao(c.situacao) !== 'encerrado');
    if (!cts.length) continue;
    const pb = p.cod ? porCod.get(String(p.cod)) : null, itens = [];
    if (!p.cod) { const s = porNome.get(norm(p.nome)); itens.push({ codigo: 'codigo', texto: s ? `Sem código do MV. Em Bases há «${s.nomeMV}» com o código ${s.cod}.` : 'Sem código do MV e sem nome igual em Bases.', sugestao: s ? String(s.cod) : '' }); }
    else if (!pb) itens.push({ codigo: 'codigo', texto: `O código ${p.cod} não está em Bases → Prestadores.` });
    if (pb && pb.nomeMV && norm(pb.nomeMV) !== norm(p.nome)) itens.push({ codigo: 'nome', texto: `Nome no contrato «${p.nome}»; em Bases «${pb.nomeMV}».`, sugestao: pb.nomeMV });
    if (pb?.naoRealizaRepasse) itens.push({ codigo: 'repasse', texto: 'Em Bases está como «não realiza repasse», mas o contrato não está encerrado.' });
    if (pb) for (const ct of cts) {
      const pc = /usg/i.test(ct.tipo || '') ? pctDaRegraContrato(ct.regra) : null; if (pc === null) continue;
      for (const un of ct.unidades || []) {
        const pe = pctUSGEsperado(cfg, pb, un);
        if (pe !== null && Math.abs(pe - pc) > 0.00005) itens.push({ codigo: 'pct', contrato: ct.id, unidade: String(un), texto: `${ct.id}: contrato diz ${_pctTxt(pc)}; Bases usa ${_pctTxt(pe)} na unidade ${un}.` });
      }
    }
    if (itens.length) saida.push({ prestadorId: p.id, cod: p.cod, nome: p.nome, contrato: cts[0].id, itens });
  }
  return saida.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
// «Usar o cadastro de Bases»: põe o código (quando o nome bate) e o nome do MV nos prestadores dos contratos. Não mexe no %.
function alinharCadastroComBases(base, cfg) {
  const feitos = [];
  for (const d of divergenciasCadastroContratos(base, cfg)) {
    let p = base.prestadores.find(x => x.id === d.prestadorId); if (!p) continue;
    const cod = d.itens.find(i => i.codigo === 'codigo' && i.sugestao)?.sugestao;
    if (cod && !base.prestadores.some(x => x.cod === cod || x.id === cod)) { const antigo = p.id; p.cod = cod; p.id = cod; base.contratos.forEach(c => { if (c.prestadorId === antigo) c.prestadorId = cod; }); feitos.push(`${p.nome}: código ${cod}`); }
    const pb = (cfg?.prestadores || []).find(x => p.cod && String(x.cod) === String(p.cod));
    if (pb?.nomeMV && norm(pb.nomeMV) !== norm(p.nome)) { feitos.push(`${p.nome} → ${pb.nomeMV}`); p.nome = pb.nomeMV; }
  }
  return feitos;
}

// Excluir contrato criado por engano: só sem aditivo e sem encerramento. O prestador sai junto se não tiver outro contrato.
function excluirContrato(base, id) {
  const ct = contratoPorId(base, id); if (!ct) throw new Error(`Contrato ${id} não encontrado.`);
  if (base.aditivos.some(a => a.contrato === id)) throw new Error(`${id} tem aditivo: não pode ser excluído (use «Registrar encerramento»).`);
  if (encerramentoDoContrato(base, id)) throw new Error(`${id} já foi encerrado: não pode ser excluído.`);
  base.contratos = base.contratos.filter(c => c.id !== id);
  if (!base.contratos.some(c => c.prestadorId === ct.prestadorId)) base.prestadores = base.prestadores.filter(p => p.id !== ct.prestadorId);
  return ct;
}
const podeExcluirContrato = (base, id) => !base.aditivos.some(a => a.contrato === id) && !encerramentoDoContrato(base, id);

/* ---------- Lista e filtros ---------- */
function linhaContrato(base, ct, hoje) {
  const p = prestadorDoContrato(base, ct) || {}, vig = situacaoVigencia(ct, hoje), ck = checklistDoContrato(base, ct), ad = aditivosDoContrato(base, ct.id);
  return { id: ct.id, ct, prestador: p.nome || '', cod: p.cod || '', tipo: ct.tipo, empresa: empresaCurta(ct.empresa), situacao: situacaoExibida(ct, hoje), grupo: grupoSituacao(ct.situacao),
    fim: vig.codigo === 'indeterminado' ? 'Indeterminado' : (fimDaVigencia(ct) || ''), vigencia: vig, revisao: alertaRevisao(ct, hoje), checklistPct: ck.pct, pendentes: ck.pendentes.length,
    aditivos: ad.total, anexadoMV: ct.anexadoMV, encerrado: !!encerramentoDoContrato(base, ct.id) };
}
// filtro: {busca (nome, CRM, CNPJ, ID ou código), situacao (inclui «Vencido»), empresa (sigla ou texto), unidade (código)}
const FILTROS_FIM_CONTRATO = {
  vencido: { rotulo: 'Vencidos', teste: l => l.vigencia.codigo === 'vencido' },
  vence: { rotulo: 'Vencem em até 90 dias', teste: l => l.vigencia.codigo === 'vence' || (l.vigencia.codigo === 'em-vigor' && l.vigencia.dias <= DIAS_PAINEL) },
  indeterminado: { rotulo: 'Indeterminado', teste: l => l.vigencia.codigo === 'indeterminado' },
  com: { rotulo: 'Com data de fim', teste: l => !!l.fim && l.fim !== 'Indeterminado' },
  sem: { rotulo: 'Sem data', teste: l => !l.fim }
};
function filtrarContratos(base, filtro = {}, hoje) {
  const q = norm(filtro.busca || ''), dig = String(filtro.busca || '').replace(/\D/g, '');
  return base.contratos.map(ct => linhaContrato(base, ct, hoje)).filter(l => {
    if (filtro.situacao && l.situacao !== filtro.situacao) return false;
    if (filtro.empresa && l.empresa !== empresaCurta(filtro.empresa)) return false;
    if (filtro.unidade && !(l.ct.unidades || []).includes(String(filtro.unidade))) return false;
    // Filtros do cabeçalho da lista (16/12/2026).
    if (filtro.id && !norm(l.id).includes(norm(filtro.id))) return false;
    if (filtro.prestador && !norm(l.prestador).includes(norm(filtro.prestador))) return false;
    if (filtro.tipo && (filtro.tipo === '—' ? !!l.tipo : l.tipo !== filtro.tipo)) return false;
    if (filtro.fim && FILTROS_FIM_CONTRATO[filtro.fim] && !FILTROS_FIM_CONTRATO[filtro.fim].teste(l)) return false;
    if (filtro.checklist === 'completo' && l.checklistPct < 100) return false;
    if (filtro.checklist === 'incompleto' && l.checklistPct >= 100) return false;
    if (filtro.mv && (filtro.mv === '—' ? !!l.anexadoMV : l.anexadoMV !== filtro.mv)) return false;
    if (filtro.aditivos === 'com' && !l.aditivos) return false;
    if (filtro.aditivos === 'sem' && l.aditivos) return false;
    if (!q) return true;
    const p = prestadorDoContrato(base, l.ct) || {};
    if (norm(`${l.id} ${p.nome} ${p.razao || ''}`).includes(q)) return true;
    return dig.length >= 3 && [p.crm, p.cnpj, p.cod, p.cpf, p.cpfSocio, p.telefone].some(v => String(v || '').replace(/\D/g, '').includes(dig));
  }).sort((a, b) => _numId(b.id) - _numId(a.id));
}

/* ---------- Painel ---------- */
// Pendências de cada contrato não encerrado: documentos do checklist, vencimento e revisão.
function pendenciasDosContratos(base, hoje) {
  const out = [];
  for (const ct of base.contratos) {
    if (grupoSituacao(ct.situacao) === 'encerrado') continue;
    const p = prestadorDoContrato(base, ct) || {}, vig = situacaoVigencia(ct, hoje), rev = alertaRevisao(ct, hoje);
    for (const i of checklistDoContrato(base, ct).pendentes) out.push({ contrato: ct.id, prestador: p.nome, tipo: 'Documento', item: i.rotulo, data: '' });
    if (vig.codigo === 'vencido' || vig.codigo === 'vence') out.push({ contrato: ct.id, prestador: p.nome, tipo: 'Vencimento', item: vig.texto, data: vig.fim });
    if (rev && rev.codigo !== 'em-dia') out.push({ contrato: ct.id, prestador: p.nome, tipo: 'Revisão de valores', item: rev.texto, data: ct.revisao });
    if (ct.anexadoMV !== 'Anexado' && grupoSituacao(ct.situacao) === 'vigente') out.push({ contrato: ct.id, prestador: p.nome, tipo: 'MV', item: 'Assinado e não anexado ao MV', data: '' });
  }
  return out;
}
/* Indicadores do painel. arquivosPorContrato (opcional, da tela): {CT-024: n de arquivos na subpasta}; sem ele, usa ct.arquivos. */
function painelContratos(base, cfg, hoje, arquivosPorContrato = null) {
  const h = _hojeCt(hoje), ano = h.getUTCFullYear(), linhas = base.contratos.map(ct => linhaContrato(base, ct, h));
  const ativos = linhas.filter(l => l.grupo !== 'encerrado');
  const conta = f => linhas.filter(f).length;
  const porSituacao = [...SITUACOES_CONTRATO.map(s => s.nome), 'Vencido'].map(nome => ({ nome, n: conta(l => l.situacao === nome) })).filter(x => x.n);
  const porEmpresa = [...new Set(linhas.map(l => l.empresa || 'Sem empresa'))].map(nome => ({ nome, n: conta(l => (l.empresa || 'Sem empresa') === nome) })).sort((a, b) => b.n - a.n);
  const proximos = [];
  for (const l of ativos) {
    if ((l.vigencia.codigo === 'vencido' || l.vigencia.codigo === 'vence' || (l.vigencia.dias !== null && l.vigencia.dias <= DIAS_PAINEL)))
      proximos.push({ contrato: l.id, prestador: l.prestador, oque: 'Fim da vigência', data: l.vigencia.fim, dias: l.vigencia.dias });
    if (l.revisao && l.revisao.dias <= DIAS_PAINEL) proximos.push({ contrato: l.id, prestador: l.prestador, oque: 'Revisão de valores', data: l.ct.revisao, dias: l.revisao.dias });
  }
  proximos.sort((a, b) => a.dias - b.dias);
  const faltam = new Map();
  for (const l of ativos) for (const i of checklistDoContrato(base, l.ct).pendentes) faltam.set(i.rotulo, (faltam.get(i.rotulo) || 0) + 1);
  const ad = s => base.aditivos.filter(a => a.situacao === s).length;
  const semArquivo = ativos.filter(l => l.grupo === 'vigente' && !(arquivosPorContrato ? arquivosPorContrato[l.id] : (l.ct.arquivos || []).length)).length;
  const parados = ativos.filter(l => (l.grupo === 'pendente' || l.grupo === 'andamento') && l.ct.situacaoDesde && -_diasAte(l.ct.situacaoDesde, h) > DIAS_PARADO);
  return {
    hoje: isoDia(h), total: linhas.length,
    kpis: {
      pendentesSolicitacao: conta(l => l.grupo === 'pendente'),
      emAndamento: conta(l => l.grupo === 'andamento'),
      vigentes: conta(l => l.grupo === 'vigente'),
      vencem90: conta(l => l.vigencia.codigo === 'vence' || (l.vigencia.codigo === 'em-vigor' && l.vigencia.dias <= DIAS_PAINEL)),
      vencidos: conta(l => l.vigencia.codigo === 'vencido' && l.ct.renovacao !== 'Renovar'),
      // Média do % do checklist dos contratos não encerrados.
      checklistPct: ativos.length ? Math.round(ativos.reduce((s, l) => s + l.checklistPct, 0) / ativos.length) : 0
    },
    porSituacao, porEmpresa, proximos,
    documentosQueMaisFaltam: [...faltam].map(([rotulo, n]) => ({ rotulo, n })).sort((a, b) => b.n - a.n),
    aditivos: { emElaboracao: ad('Em elaboração'), emAnaliseJuridica: ad('Em análise jurídica'), ajustes: ad('Ajustes solicitados'), aguardandoAssinatura: ad('Aguardando assinatura'),
      assinadosNoAno: base.aditivos.filter(a => a.situacao === 'Assinado' && String(a.assinatura).startsWith(ano + '-')).length },
    atencao: {
      naoAnexadosMV: ativos.filter(l => l.grupo === 'vigente' && l.anexadoMV !== 'Anexado').length,
      semArquivo,
      parados: parados.length, paradosLista: parados.map(l => ({ contrato: l.id, prestador: l.prestador, situacao: l.situacao, desde: l.ct.situacaoDesde })),
      semContrato: prestadoresSemContrato(base, cfg).length
    }
  };
}

// Subpasta do contrato dentro da pasta dos contratos: «CT-024 Ricardo Tavares Neto» (sem caracteres proibidos no Windows).
function pastaDoContrato(base, ct) {
  const p = prestadorDoContrato(base, ct) || {};
  const nome = String(p.nome || '').toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E)\b/g, s => s.toLowerCase());
  return `${ct.id} ${nome}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/* ---------- Importar a planilha antiga ---------- */
// Abas PRESTADORES, CONTRATOS, CHECKLIST, ADITIVOS e ENCERRAMENTOS; PAINEL e LISTAS são só fórmulas.
const _COL_CHECK_ANTIGA = { endereco: ['Endereço da sede e CEP'], representante: ['Representante legal e CPF'], regime: ['Regime tributário'], inscricao: ['Inscrição municipal'],
  banco: ['Dados bancários (conta PJ)'], contratoSocial: ['Contrato social'], cartaoCnpj: ['Cartão CNPJ'], certidaoCrm: ['Certidão de regularidade CRM'], comprovanteRqe: ['Comprovante RQE'],
  apoliceRc: ['Apólice seguro RC'], certificado: ['Certificado digital ICP-Brasil'], testemunhas: ['Testemunhas (2)'], assinadoArquivado: ['Contrato assinado arquivado'] };
const _txt = v => v === undefined || v === null ? '' : String(v).trim();
const _semFormula = v => { const t = _txt(v); return /^(=|#N\/A|ID não encontrado|Sem checklist)/.test(t) ? '' : t; };
function _unidadesDoTexto(t, avisos, onde) {
  const out = [];
  for (const m of String(t || '').matchAll(/(\d+)\s*-\s*([^,%\d]+?)(?=\s*(?:,|\d+%|$))/g)) {
    // Código e nome que não batem: vale o nome (decisão de 16/12/2026, CT-055 «1 - Ultramed Jacarezinho» → 2).
    let cod = m[1], u = UNIDADES_CONTRATO.find(x => x.cod === cod);
    const peloNome = norm(m[2]) ? UNIDADES_CONTRATO.find(x => norm(x.nome) === norm(m[2])) : null;
    if (peloNome && peloNome !== u) { avisos.push(`${onde}: «${m[0].trim()}» — o código ${cod} não é ${peloNome.nome}; ficou ${peloNome.cod} - ${peloNome.nome} (pelo nome).`); u = peloNome; cod = u.cod; }
    if (!u) { avisos.push(`${onde}: unidade «${m[0].trim()}» não reconhecida.`); continue; }
    if (norm(m[2]) && norm(m[2]) !== norm(u.nome)) avisos.push(`${onde}: «${m[0].trim()}» — o nome não bate com ${u.cod} - ${u.nome}; ficou ${cod}, conferir.`);
    if (!out.includes(cod)) out.push(cod);
  }
  return out;
}
const _prazoAntigo = t => { const n = norm(t); if (!n) return { prazoTipo: '', prazoMeses: 0 }; if (n.startsWith('INDETERMINADO')) return { prazoTipo: 'indeterminado', prazoMeses: 0 };
  const m = n.match(/(\d+)\s*MES/); return { prazoTipo: 'determinado', prazoMeses: m ? +m[1] : 0 }; };
const _simNao = t => { const n = norm(t); return n === 'ANEXADO' || n === 'SIM' ? 'Anexado' : n === 'NAO ANEXADO' || n === 'NAO' ? 'Não anexado' : ''; };
const _escolha = (t, lista) => lista.find(x => norm(x) === norm(t)) || '';

/* abas: {NOME: [[célula]]} (primeira linha = cabeçalho), como sai de lerXlsx. Devolve {base, avisos, resumo}. */
function interpretarPlanilhaContratos(abas, hoje) {
  const base = contratosVazio(), avisos = [], dia = isoDia(_hojeCt(hoje));
  const aba = n => abas[Object.keys(abas).find(k => norm(k) === norm(n))] || null;
  const linhasDe = (nome, campos) => { const r = aba(nome); if (!r || !r.length) return null; const c = mapearColunas(r[0], campos); return r.slice(1).map(l => Object.fromEntries(Object.entries(c).map(([k, i]) => [k, i >= 0 ? l[i] : undefined]))); };
  const pr = linhasDe('PRESTADORES', { cod: ['Código interno (MV)', 'Código'], nome: ['Nome do prestador', 'Prestador'], categoria: ['Categoria'], crm: ['CRM nº', 'CRM'], rqe: ['RQE nº', 'RQE'],
    email: ['E-mail'], razao: ['Razão social (emissor NF)', 'Razão social'], cnpj: ['CNPJ'], obs: ['Observações'],
    cpf: ['CPF', 'CPF do prestador'], cpfSocio: ['CPF do sócio', 'CPF sócio'], telefone: ['Telefone / WhatsApp', 'Telefone/WhatsApp', 'WhatsApp', 'Telefone'] });
  const ct = linhasDe('CONTRATOS', { id: ['ID do contrato'], prestador: ['Prestador'], tipo: ['Tipo de contrato'], empresa: ['Empresa contratante'], situacao: ['Status do contrato'],
    anexadoMV: ['Anexado ao MV?'], assinatura: ['Data de assinatura'], inicio: ['Início da vigência'], prazo: ['Prazo'], fim: ['Fim da vigência'], revisao: ['Próxima revisão de valores'],
    pagamento: ['Pagamento'], unidades: ['Unidades'], regra: ['Regra de repasse'], pasta: ['Local do arquivo (pasta/link)'], obs: ['Observações'], solicitacao: ['Data da solicitação', 'Solicitação'] });
  if (!ct) throw new Error('A planilha não tem a aba CONTRATOS.');
  const porNome = new Map();
  for (const l of pr || []) {
    const nome = _semFormula(l.nome); if (!nome) continue;
    const cod = _txt(l.cod).replace(/\.0+$/, '');
    const p = garantirPrestadorContrato(base, { cod, nome, categoria: _escolha(l.categoria, CATEGORIAS_PRESTADOR) || _txt(l.categoria), crm: _txt(l.crm).replace(/\.0+$/, ''), rqe: _txt(l.rqe).replace(/\.0+$/, ''),
      email: _txt(l.email), razao: _txt(l.razao), cnpj: _txt(l.cnpj), obs: _txt(l.obs), cpf: _txt(l.cpf), cpfSocio: _txt(l.cpfSocio), telefone: _txt(l.telefone).replace(/\.0+$/, '') });
    porNome.set(norm(nome), p);
  }
  for (const l of ct) {
    const id = _txt(l.id).toUpperCase(); if (!id) continue;
    const nome = _semFormula(l.prestador); if (!nome) { avisos.push(`${id}: sem prestador, não importado.`); continue; }
    if (contratoPorId(base, id)) { avisos.push(`${id}: ID repetido na planilha, só a primeira linha foi importada.`); continue; }
    let p = porNome.get(norm(nome));
    if (!p) { p = garantirPrestadorContrato(base, { nome }); porNome.set(norm(nome), p); avisos.push(`${id}: ${nome} não está na aba PRESTADORES; incluído só com o nome.`); }
    let situacao = _escolha(l.situacao, SITUACOES_CONTRATO.map(s => s.nome));
    if (!situacao) { avisos.push(`${id}: ${_txt(l.situacao) ? `situação «${_txt(l.situacao)}» desconhecida` : 'sem situação'}; ficou Pendente de solicitação.`); situacao = 'Pendente de solicitação'; }
    const tipo = _escolha(l.tipo, TIPOS_CONTRATO) || _txt(l.tipo), empresa = _escolha(l.empresa, EMPRESAS_CONTRATANTES) || _txt(l.empresa);
    const c = novoContrato(base, { id, prestadorId: p.id, tipo, empresa, situacao, situacaoDesde: dia, anexadoMV: _simNao(l.anexadoMV), assinatura: l.assinatura, inicio: l.inicio,
      ..._prazoAntigo(l.prazo), fim: l.fim, revisao: l.revisao, solicitacao: l.solicitacao, pagamento: _escolha(l.pagamento, PAGAMENTOS_CONTRATO) || _txt(l.pagamento),
      unidades: _unidadesDoTexto(l.unidades, avisos, id), regra: _txt(l.regra), pasta: _txt(l.pasta), obs: _txt(l.obs), origem: `Importado da planilha antiga como ${situacao}` }, '', hoje);
    if (situacao === 'Encerrado') c.situacaoDesde = '';
  }
  const ck = linhasDe('CHECKLIST', Object.fromEntries([['id', ['ID do contrato']], ...Object.entries(_COL_CHECK_ANTIGA)]));
  let nCk = 0;
  for (const l of ck || []) {
    const c = contratoPorId(base, _txt(l.id).toUpperCase()); if (!c) { if (_txt(l.id)) avisos.push(`Checklist de ${_txt(l.id)}: contrato não encontrado.`); continue; }
    for (const k of Object.keys(_COL_CHECK_ANTIGA)) { const v = _escolha(l[k], ['OK', 'Pendente', 'N/A']); if (v) c.checklist[k] = v; }
    nCk++;
  }
  const ad = linhasDe('ADITIVOS', { id: ['ID do aditivo'], contrato: ['ID do contrato'], numero: ['Nº do aditivo'], tipo: ['Tipo de alteração'], descricao: ['Descrição da alteração'],
    situacao: ['Status do aditivo'], anexadoMV: ['Anexado ao MV?'], assinatura: ['Data de assinatura'], efeitos: ['Início dos efeitos'], arquivo: ['Local do arquivo (pasta/link)'], obs: ['Observações'] });
  for (const l of ad || []) {
    const cid = _txt(l.contrato).toUpperCase(); if (!cid) continue;
    if (!contratoPorId(base, cid)) { avisos.push(`Aditivo ${_txt(l.id) || '?'}: contrato ${cid} não encontrado.`); continue; }
    const situacao = _escolha(l.situacao, SITUACOES_ADITIVO) || 'Em elaboração';
    registrarAditivo(base, { id: _txt(l.id).toUpperCase() || undefined, contrato: cid, numero: +l.numero || 0, tipo: _escolha(l.tipo, TIPOS_ADITIVO) || _txt(l.tipo), descricao: _txt(l.descricao),
      situacao, anexadoMV: _simNao(l.anexadoMV), assinatura: l.assinatura, efeitos: l.efeitos, arquivo: _txt(l.arquivo), obs: _txt(l.obs) }, '');
  }
  const en = linhasDe('ENCERRAMENTOS', { contrato: ['ID do contrato'], forma: ['Forma de encerramento'], solicitadoPor: ['Solicitado por'], comunicacao: ['Data da comunicação'],
    efetiva: ['Data efetiva de encerramento'], acerto: ['Acerto financeiro concluído?'], arquivo: ['Local do arquivo (pasta/link)'], obs: ['Observações'] });
  for (const l of en || []) {
    const cid = _txt(l.contrato).toUpperCase(); if (!cid) continue;
    if (!contratoPorId(base, cid)) { avisos.push(`Encerramento: contrato ${cid} não encontrado.`); continue; }
    registrarEncerramento(base, { contrato: cid, forma: _txt(l.forma) || 'Não informada', solicitadoPor: _escolha(l.solicitadoPor, SOLICITADO_POR) || _txt(l.solicitadoPor), comunicacao: l.comunicacao,
      efetiva: l.efetiva, acerto: _txt(l.acerto), arquivo: _txt(l.arquivo), obs: _txt(l.obs) }, '', hoje);
  }
  // Contratos da planilha que já estavam encerrados ficam com a situação Encerrado mesmo sem a aba ENCERRAMENTOS preenchida.
  const resumo = { prestadores: base.prestadores.length, contratos: base.contratos.length, checklists: nCk, aditivos: base.aditivos.length, encerramentos: base.encerramentos.length,
    porSituacao: Object.fromEntries(SITUACOES_CONTRATO.map(s => [s.nome, base.contratos.filter(c => c.situacao === s.nome).length]).filter(([, n]) => n)) };
  return { base, avisos, resumo };
}
async function lerPlanilhaContratos(bytes, hoje) {
  const zip = await JSZip.loadAsync(bytes), nomes = (await abasXlsx(zip)).map(a => a.nome), abas = {};
  for (const n of ['PRESTADORES', 'CONTRATOS', 'CHECKLIST', 'ADITIVOS', 'ENCERRAMENTOS']) {
    const real = nomes.find(x => norm(x) === norm(n));
    if (real) abas[n] = await lerXlsx(bytes, { aba: real });
  }
  return interpretarPlanilhaContratos(abas, hoje);
}
/* Junta a importação a uma base que já tem dados: contratos com ID já existente não são substituídos (ficam listados).
 * Prestadores iguais (mesmo código, ou mesmo nome) são reaproveitados; dados vazios do existente são completados. */
function mesclarImportacaoContratos(base, imp) {
  const out = { novos: [], existentes: [], aditivos: 0, encerramentos: 0 };
  for (const c of imp.contratos) {
    if (contratoPorId(base, c.id)) { out.existentes.push(c.id); continue; }
    const pi = prestadorDoContrato(imp, c), p = garantirPrestadorContrato(base, pi || { nome: '?' });
    for (const k of ['categoria', 'crm', 'rqe', 'cpf', 'cpfSocio', 'telefone', 'email', 'razao', 'cnpj', 'obs']) if (!p[k] && pi?.[k]) p[k] = pi[k];
    base.contratos.push({ ...clone(c), prestadorId: p.id }); out.novos.push(c.id);
  }
  const novos = new Set(out.novos);
  for (const a of imp.aditivos) if (novos.has(a.contrato)) { const ad = clone(a); if (base.aditivos.some(x => x.id === ad.id)) ad.id = proximoIdAditivo(base); base.aditivos.push(ad); out.aditivos++; }
  for (const e of imp.encerramentos) if (novos.has(e.contrato)) { base.encerramentos.push(clone(e)); out.encerramentos++; }
  return out;
}
// Confere uma base lida do arquivo (antes de usar).
function validarBaseContratos(b) {
  const erros = [];
  if (!b || typeof b !== 'object') return ['arquivo vazio ou inválido'];
  for (const k of ['prestadores', 'contratos', 'aditivos', 'encerramentos']) if (!Array.isArray(b[k])) erros.push(`lista «${k}» ausente`);
  if (erros.length) return erros;
  const ids = new Set();
  for (const c of b.contratos) { if (!c.id) erros.push('contrato sem ID'); else if (ids.has(c.id)) erros.push(`ID repetido: ${c.id}`); ids.add(c.id);
    if (!b.prestadores.some(p => p.id === c.prestadorId)) erros.push(`${c.id}: prestador não encontrado`); }
  return erros;
}

/* ---------- Exportar planilha de controle ---------- */
const ABAS_EXPORTACAO_CONTRATOS = [['resumo', 'Resumo'], ['contratos', 'Contratos'], ['aditivos', 'Aditivos'], ['pendencias', 'Pendências'], ['encerramentos', 'Encerramentos']];
const nomeExportacaoContratos = hoje => `Controle de contratos – ${fmtData(_hojeCt(hoje)).replace(/\//g, '-')}.xlsx`;
// Abas da planilha para criarXlsx. abas: lista de chaves de ABAS_EXPORTACAO_CONTRATOS (padrão: todas).
function xlsxControleContratos(base, cfg, hoje, abas = ABAS_EXPORTACAO_CONTRATOS.map(a => a[0])) {
  const h = _hojeCt(hoje), dt = iso => iso ? { v: paraData(iso), st: { fmt: 'date', al: 'center' } } : '', sheets = [];
  const quem = id => (prestadorDoContrato(base, contratoPorId(base, id) || {}) || {}).nome || '';
  if (abas.includes('resumo')) {
    const pn = painelContratos(base, cfg, h), k = pn.kpis, T = { b: true, fc: '1F4E78' };
    sheets.push({ nome: 'Resumo', congelar: false, larguras: [44, 14], linhas: [
      [{ v: 'CONTROLE DE CONTRATOS DE PRESTADORES', st: { b: true, fc: '1F4E78' } }], [`Posição em ${fmtData(h)}`], [],
      cabecalho(['Indicador', 'Quantidade']),
      ['Total de contratos', pn.total], ['Pendentes de solicitação', k.pendentesSolicitacao], ['Em andamento (elaboração, jurídico, assinatura)', k.emAndamento], ['Vigentes', k.vigentes],
      ['Vencem em até 90 dias', k.vencem90], ['Vencidos sem renovação', k.vencidos], ['Checklist de documentos (média)', { v: k.checklistPct / 100, st: { fmt: 'pct' } }],
      ['Assinados e não anexados ao MV', pn.atencao.naoAnexadosMV], ['Parados há mais de 30 dias', pn.atencao.parados], ['Prestadores da base sem contrato', pn.atencao.semContrato], [],
      [{ v: 'Por situação', st: T }], ...pn.porSituacao.map(x => [x.nome, x.n]), [],
      [{ v: 'Por empresa contratante', st: T }], ...pn.porEmpresa.map(x => [x.nome, x.n]), [],
      [{ v: 'Aditivos', st: T }], ['Em elaboração', pn.aditivos.emElaboracao], ['Em análise jurídica', pn.aditivos.emAnaliseJuridica], ['Ajustes solicitados', pn.aditivos.ajustes],
      ['Aguardando assinatura', pn.aditivos.aguardandoAssinatura], [`Assinados em ${h.getUTCFullYear()}`, pn.aditivos.assinadosNoAno]] });
  }
  if (abas.includes('contratos')) {
    const linhas = [...base.contratos].sort((a, b) => _numId(a.id) - _numId(b.id)).map(ct => {
      const l = linhaContrato(base, ct, h), p = prestadorDoContrato(base, ct) || {};
      return [ct.id, p.nome || '', p.cod || '', p.categoria || '', p.crm || '', p.cpf || '', p.cpfSocio || '', p.telefone || '', p.email || '', p.razao || '', p.cnpj || '', ct.tipo, ct.empresa, l.situacao, ct.anexadoMV, dt(ct.solicitacao), dt(ct.assinatura), dt(ct.inicio),
        ct.prazoTipo === 'indeterminado' ? 'Indeterminado' : ct.prazoTipo === 'determinado' ? `Determinado${ct.prazoMeses ? ` – ${ct.prazoMeses} meses` : ''}` : '', dt(fimDaVigencia(ct)), l.vigencia.texto,
        dt(ct.revisao), l.revisao?.texto || '', ct.pagamento, textoUnidadesContrato(ct.unidades), ct.regra, { v: l.checklistPct / 100, st: { fmt: 'pct' } }, l.aditivos, ct.renovacao, ct.obs];
    });
    sheets.push({ nome: 'Contratos', filtro: true, congelar: 'C2', larguras: [9, 34, 9, 11, 9, 15, 15, 16, 28, 34, 20, 24, 30, 22, 12, 12, 12, 12, 20, 12, 22, 12, 22, 24, 40, 36, 10, 9, 22, 40],
      linhas: [cabecalho(['ID', 'Prestador', 'Código MV', 'Categoria', 'CRM', 'CPF', 'CPF do sócio', 'Telefone / WhatsApp', 'E-mail', 'Razão social', 'CNPJ', 'Tipo', 'Empresa contratante', 'Situação', 'Anexado ao MV', 'Solicitação', 'Assinatura', 'Início',
        'Prazo', 'Fim da vigência', 'Situação da vigência', 'Próxima revisão', 'Alerta de revisão', 'Pagamento', 'Unidades', 'Regra de repasse', 'Checklist', 'Aditivos', 'Renovação', 'Observações']), ...linhas] });
  }
  if (abas.includes('aditivos')) sheets.push({ nome: 'Aditivos', filtro: true, congelar: 'A2', larguras: [9, 10, 34, 6, 26, 40, 22, 12, 12, 12, 30],
    linhas: [cabecalho(['ID', 'Contrato', 'Prestador', 'Nº', 'Tipo de alteração', 'Descrição', 'Situação', 'Anexado ao MV', 'Assinatura', 'Início dos efeitos', 'Observações']),
      ...[...base.aditivos].sort((a, b) => _numId(a.id) - _numId(b.id)).map(a => [a.id, a.contrato, quem(a.contrato), a.numero, a.tipo, a.descricao, a.situacao, a.anexadoMV, dt(a.assinatura), dt(a.efeitos), a.obs])] });
  if (abas.includes('pendencias')) sheets.push({ nome: 'Pendências', filtro: true, congelar: 'A2', larguras: [10, 34, 20, 40, 12],
    linhas: [cabecalho(['Contrato', 'Prestador', 'Tipo', 'Pendência', 'Data']), ...pendenciasDosContratos(base, h).map(x => [x.contrato, x.prestador, x.tipo, x.item, dt(x.data)])] });
  if (abas.includes('encerramentos')) sheets.push({ nome: 'Encerramentos', filtro: true, congelar: 'A2', larguras: [10, 34, 30, 14, 12, 12, 10, 30],
    linhas: [cabecalho(['Contrato', 'Prestador', 'Forma', 'Solicitado por', 'Comunicação', 'Efetivo', 'Acerto', 'Observações']),
      ...base.encerramentos.map(e => [e.contrato, quem(e.contrato), e.forma, e.solicitadoPor, dt(e.comunicacao), dt(e.efetiva), e.acerto, e.obs])] });
  return sheets;
}
