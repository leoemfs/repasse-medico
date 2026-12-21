/* ============================================================
 * Planilhas de entrada: laudos do Apolo e base auxiliar do Power BI
 * ============================================================ */

/* Pedido de 25/11/2026. ID do laudo no Apolo = coluna PATIENT_ID. ID com mais de um paciente: «DUPLICATE» (problema para
 * investigar, nunca corrigido); célula vazia: «SEM ID». Convênio (PATIENT_INSURANCE) vazio: «SEM CONVÊNIO». Nada é inventado. */
const idApolo = l => !l ? '' : l.idDuplo ? 'DUPLICATE' : (l.idPac || 'SEM ID');
const convenioApolo = l => (l && l.convenio) || 'SEM CONVÊNIO';
// Unidades do Apolo que a ferramenta ignora (não são da rede): padrão editável em Configurações → parâmetros.
const UNIDADES_IGNORADAS_PADRAO = ['ISCAL', 'GRUPO SRA LON', 'Associação da Santa Casa de Misericórdia de Ourinhos', 'Hospital Providência Apucarana'];
const chaveUnidadeIgnorada = s => norm(s).replace(/\s+/g, '');
function unidadeIgnorada(cfg, nome) {
  const k = chaveUnidadeIgnorada(nome), lista = cfg?.parametros?.unidadesIgnoradas || UNIDADES_IGNORADAS_PADRAO;
  return !!k && lista.some(x => { const c = chaveUnidadeIgnorada(x); return c && (k === c || k.includes(c)); });
}
// Tira da planilha os laudos dessas unidades (vale na leitura e ao abrir uma planilha guardada); devolve quantos saíram.
function removerUnidadesIgnoradas(ap, cfg) {
  if (!ap || !Array.isArray(ap.laudos)) return 0;
  const antes = ap.laudos.length; ap.laudos = ap.laudos.filter(l => !unidadeIgnorada(cfg, l.unidade));
  ap.laudos.forEach((l, i) => { l.i = i; });
  const n = antes - ap.laudos.length; ap.unidadesIgnoradas = (ap.unidadesIgnoradas || 0) + n; return n;
}

/* Laudos do Apolo e do Cloov (o Cloov substitui o Apolo; a partir de 02/2027 só ele). Aceita:
 * - Apolo atual (.xlsx, inglês: BRANCH_NAME, TITLE…) e o antigo (português);
 * - Cloov (.csv com «;», 21/12/2026): Paciente, ID Paciente, Descrição, Título do Laudo, Modalidade, Convênio, Médico,
 *   Unidade, Data do Exame (dd/mm/aaaa). Sem ID do laudo: a chave das decisões usa paciente + data + título.
 * Unidades, médicos, modalidades e títulos vêm escritos como no Apolo: cadastros e equivalências valem para os dois.
 * Nunca descarta laudo em silêncio: linha sem nome ou sem data entra marcada;
 * só é ignorada a linha sem nenhum dado útil, e a contagem é informada (RN-189). */
async function lerApolo(bytes, nome, onProgresso) {
  const t0 = Date.now();
  const rows = await lerPlanilhaOuCsv(bytes, { onProgresso });
  if (!rows.length) throw new Error('Planilha vazia.');
  const X = mapearColunas(rows[0], {
    unidade: ['BRANCH_NAME', 'UNIDADE'], paciente: ['PATIENT_NAME', 'NOME DO PACIENTE', 'PACIENTE'], idPac: ['PATIENT_ID', 'ID DO PACIENTE', 'ID PACIENTE'],
    titulo: ['TITLE', 'TITULO DO PROCEDIMENTO', 'TITULO DO LAUDO'], descricao: ['STUDY_DESCRIPTION', 'DESCRICAO DO PROCEDIMENTO', 'DESCRICAO'],
    data: ['STUDY_DATETIME', 'DATA', 'DATA DO EXAME'], convenio: ['PATIENT_INSURANCE', 'CONVENIO'], modalidade: ['MODALITY', 'GRUPO DE PROCEDIMENTO', 'MODALIDADE'],
    medico: ['NAME_MEDICO', 'NOME DO MEDICO', 'MEDICO'], idLaudo: ['ID'], acesso: ['ACCESSION_NUMBER'], status: ['STATUS'], versao: ['VERSION']
  });
  const falta = ['paciente', 'titulo', 'data'].filter(k => X[k] < 0);
  if (falta.length) throw new Error(`Não parece a planilha de laudos (Apolo ou Cloov). Faltam as colunas: ${falta.join(', ')}. Cabeçalho lido: ${(rows[0] || []).filter(Boolean).join(' | ')}`);
  const formato = rows.csv ? 'cloov' : 'apolo';
  const g = (r, k) => X[k] < 0 || r[X[k]] === undefined ? '' : r[X[k]];
  const txt = (r, k) => String(fixMojibake(g(r, k))).trim();
  const laudos = []; let ignoradas = 0, semNome = 0, semData = 0, semMedico = 0, semTitulo = 0;
  rows.slice(1).forEach((r, k) => {
    const paciente = txt(r, 'paciente'), titulo = txt(r, 'titulo'), bruto = g(r, 'data');
    if (!paciente && !titulo && (bruto === '' || bruto === undefined)) { ignoradas++; return; }
    const data = paraData(bruto), medico = txt(r, 'medico');
    if (!paciente) semNome++; if (!data) semData++; if (!medico) semMedico++; if (!titulo) semTitulo++;
    laudos.push({
      i: laudos.length, linhaPlanilha: r.linha || k + 2, idLaudo: String(g(r, 'idLaudo')), acesso: String(g(r, 'acesso')),
      unidade: txt(r, 'unidade') || '(sem unidade)', paciente, pn: norm(paciente), idPac: String(g(r, 'idPac')),
      titulo, tituloOriginal: String(g(r, 'titulo')), tn: norm(titulo), descricao: txt(r, 'descricao'),
      data, dia: diaSerial(data), convenio: txt(r, 'convenio'), modalidade: txt(r, 'modalidade').toUpperCase(), medico, mn: norm(medico)
    });
  });
  // PATIENT_ID com mais de um nome (cadastro duplicado conhecido): marcado, nunca corrigido.
  const nomesPorId = new Map();
  for (const l of laudos) if (l.idPac && l.pn) { const s = nomesPorId.get(l.idPac) || new Set(); s.add(l.pn); nomesPorId.set(l.idPac, s); }
  const idsDuplos = new Set([...nomesPorId].filter(([, s]) => s.size > 1).map(([id]) => id));
  for (const l of laudos) l.idDuplo = idsDuplos.has(l.idPac);
  return {
    nome, formato, laudos, ignoradas, semNome, semData, semMedico, semTitulo, idsDuplos: idsDuplos.size,
    ultimaLinha: rows.ultima, colunas: X, temMedico: X.medico >= 0, temUnidade: X.unidade >= 0, segundos: (Date.now() - t0) / 1000
  };
}

/* Power BI: base auxiliar de consulta. Não participa das decisões dos motores.
 * CPF_PACIENTE nunca é lido. */
async function lerPowerBI(bytes, nome) {
  const rows = await lerXlsx(bytes);
  if (!rows.length) throw new Error('Planilha vazia.');
  const X = mapearColunas(rows[0], {
    empresa: ['Nome Empresa'], convenio: ['Nome Convenio'], grupo: ['Grupo Procedimento'], atendimento: ['Cod. Atendimento'],
    conta: ['Cod. Conta'], paciente: ['Nome Paciente'], codigo: ['Cod. Procedimento'], desc: ['Desc. Procedimento'],
    data: ['Data Atendimento'], quant: ['Quant. Lancamento'], valor: ['Valor Total Conta'], prestador: ['CD_PRESTADOR'], tipoConv: ['Tipo Convenio'],
    contaFechada: ['Conta Fechada?', 'Conta Fechada'], remessa: ['Cod. Remessa', 'Remessa'], guia: ['Numero Guia', 'Nr. Guia'],
    // Opcional: quem fechou a conta. Só é usado para sugerir o responsável de uma NC.
    faturista: ['Nome do Usuario que Fechou a Conta', 'Usuario que Fechou a Conta', 'Faturista', 'Usuario Fechamento', 'Usuario Fechamento Conta', 'Usuario Fech. Conta', 'Responsavel Fechamento', 'Responsavel Pelo Fechamento', 'NM_USUARIO_FECHAMENTO', 'CD_USUARIO_FECHAMENTO', 'Usuario Faturamento', 'Faturado Por']
  });
  const falta = ['empresa', 'atendimento', 'codigo', 'data'].filter(k => X[k] < 0);
  if (falta.length) throw new Error(`Não parece a planilha do Power BI. Faltam: ${falta.join(', ')}.`);
  const g = (r, k) => X[k] < 0 || r[X[k]] === undefined ? '' : r[X[k]];
  const linhas = []; let ignoradas = 0;
  for (const r of rows.slice(1)) {
    const emp = String(g(r, 'empresa'));
    if (!/^\s*\d+\s*-/.test(emp)) { ignoradas++; continue; }   // linhas «Total» e «Filtros aplicados»
    const cod = String(g(r, 'codigo')).replace(/\.0+$/, '');
    linhas.push({
      empresa: emp.trim(), unidadeCod: emp.match(/^\s*(\d+)/)[1], grupo: String(fixMojibake(g(r, 'grupo'))).trim(),
      atendimento: String(g(r, 'atendimento')).replace(/\.0+$/, ''), conta: String(g(r, 'conta')).replace(/\.0+$/, ''),
      codigo: cod, desc: String(fixMojibake(g(r, 'desc'))).trim(), data: paraData(g(r, 'data')),
      prestador: String(g(r, 'prestador')).replace(/\.0+$/, ''), convenio: String(fixMojibake(g(r, 'convenio'))).trim(),
      faturista: String(fixMojibake(g(r, 'faturista'))).trim(), tipoConvenio: String(g(r, 'tipoConv')).trim().toUpperCase(),
      // Conciliação (SOL-F9): só na memória da sessão. O nome do paciente nunca é gravado a partir do Power BI.
      pn: norm(g(r, 'paciente')), contaFechada: X.contaFechada < 0 ? '' : String(g(r, 'contaFechada')).trim(), remessa: String(g(r, 'remessa')).replace(/\.0+$/, '').trim(), guia: String(g(r, 'guia')).replace(/\.0+$/, '').trim()
    });
  }
  const datas = linhas.map(l => l.data).filter(Boolean).map(d => d.getTime());
  return {
    nome, linhas, ignoradas, temFaturista: X.faturista >= 0,
    convenios: [...linhas.reduce((m, l) => { if (l.convenio && !m.has(l.convenio)) m.set(l.convenio, l.tipoConvenio); return m; }, new Map())],
    faturistas: X.faturista >= 0 ? [...contar(linhas.filter(l => l.faturista), l => l.faturista)].sort((a, b) => b[1] - a[1]) : [],
    // Unidades em que cada faturista fechou contas (código da unidade → nº de lançamentos).
    unidadesDoFaturista: X.faturista >= 0 ? linhas.reduce((m, l) => { if (l.faturista) { const u = m[l.faturista] || (m[l.faturista] = {}); u[l.unidadeCod] = (u[l.unidadeCod] || 0) + 1; } return m; }, {}) : {},
    periodo: datas.length ? [new Date(Math.min(...datas)), new Date(Math.max(...datas))] : null,
    unidades: [...contar(linhas, l => l.empresa)].sort((a, b) => b[1] - a[1]),
    grupos: [...contar(linhas, l => l.grupo)].sort((a, b) => b[1] - a[1]),
    prestadores: [...contar(linhas, l => l.prestador)].sort((a, b) => b[1] - a[1]),
    procedimentos: [...linhas.reduce((m, l) => { const k = l.codigo; const e = m.get(k) || { codigo: k, desc: l.desc, grupo: l.grupo, n: 0 }; e.n++; m.set(k, e); return m; }, new Map()).values()]
      .sort((a, b) => a.codigo.localeCompare(b.codigo))
  };
}

/* ---------- Modalidade ---------- */
// Grupo de procedimento do MV → modalidades do Apolo (MODALITY) que podem conter o laudo.
/* Modalidade do Apolo esperada para cada grupo de procedimento do MV. P3 (v3.0.0-alpha.12): configurável em
 * Bases e regras → «Modalidades e HM V3» (cfg.modalidadesGrupo); o padrão abaixo é o de sempre. Cada padrão é uma lista
 * de trechos separados por «|», procurados no nome do grupo (sem acento, maiúsculas). A primeira linha que casar vale. */
const MODALIDADES_GRUPO_PADRAO = [
  { padrao: 'ULTRASSONOGRAFIA|DOPPLER|ECOCARDIOGRAMA', modalidades: 'US' },   // Doppler é sempre do grupo de USG
  { padrao: 'TOMOGRAFIA', modalidades: 'CT' },
  { padrao: 'RESSONANCIA', modalidades: 'MR' },
  { padrao: 'RADIOLOGIA', modalidades: 'CR, DX' },
  { padrao: 'MAMOGRAFIA', modalidades: 'MG' },
  { padrao: 'DENSITOMETRIA', modalidades: 'OT' }
];
const trechosPadrao = p => String(p || '').split('|').map(norm).filter(Boolean);
const casaTrechos = (trechos, texto) => { const t = norm(texto); return trechos.some(x => t.includes(x)); };
const compilarModalidades = lista => (lista || []).map(x => ({ trechos: trechosPadrao(x.padrao), mods: String(x.modalidades || '').split(/[\s,;|]+/).map(m => m.trim().toUpperCase()).filter(Boolean) })).filter(x => x.trechos.length && x.mods.length);
let _modalidadesAtivas = compilarModalidades(MODALIDADES_GRUPO_PADRAO), _cacheModGrupo = new Map();
function modalidadesDoGrupo(grupoNome) {
  const k = String(grupoNome ?? ''); if (_cacheModGrupo.has(k)) return _cacheModGrupo.get(k);
  const n = norm(k), r = _modalidadesAtivas.find(x => x.trechos.some(t => n.includes(t)))?.mods || null;   // null: desconhecido, não restringe
  _cacheModGrupo.set(k, r); return r;
}
const NOME_MODALIDADE = { US: 'Ultrassonografia', CT: 'Tomografia', MR: 'Ressonância', CR: 'Radiografia (CR)', DX: 'Radiografia (DX)', MG: 'Mamografia', OT: 'Densitometria / outros' };
