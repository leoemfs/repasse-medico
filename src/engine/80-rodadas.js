/* ============================================================
 * Rodadas: cada execução é registrada com entradas, versões e resultado (RN-186).
 * O registro guarda só chaves de linha e estados, sem nomes de pacientes.
 * ============================================================ */
function registroRodada(res, ctx) {
  const linhasMV = res.tipo === 'conferencia' ? res.linhas.filter(x => x.r) : res.linhas;
  return {
    id: novoId('rod'), tipo: res.tipo, em: agoraISO(), operador: ctx.operador || '',
    arquivos: ctx.arquivos, unidadeCod: ctx.unidadeCod, prestadorCod: ctx.relatorio.cab.prestadorCod, prestadorNome: ctx.relatorio.cab.prestadorNome,
    repasse: ctx.relatorio.cab.repasse, competencia: ctx.relatorio.cab.competencia, chaveCompetencia: ctx.chaveCompetencia || '', descricao: ctx.relatorio.cab.descricao, ...(ctx.relatorio.cab.grupoPdfGeral ? { grupoPdfGeral: ctx.relatorio.cab.grupoPdfGeral } : {}),
    parametros: ctx.parametros, versoes: { motor: MOTOR_VERSAO, equivalencias: res.eqRevisao, configuracao: ctx.cfgRevisao },
    contagens: res.tipo === 'conferencia' ? Object.fromEntries(Object.entries(res.porStatus).map(([k, v]) => [k, v.n])) : Object.fromEntries(Object.entries(res.porEstado).map(([k, v]) => [k, v.n])),
    // Por linha, sem nome de paciente: estado, valores e o que o fechamento precisa (grupo, descrição, convênio, tipo de item).
    linhas: linhasMV.map(x => ({ chave: x.r.chave, estado: x.status || x.estado, medico: x.medico || '', codigo: x.r.codigo, vlRepasse: x.r.vlRepasse,
      vlTotal: x.r.vlTotal, quant: x.r.quant, grupo: x.r.grupoNome, desc: x.r.procDesc, convenio: x.r.convenio, tipoItem: x.tipo || '', ...(x.baseConvenio !== undefined ? { baseConvenio: x.baseConvenio } : {}),
      kd: chaveMVDecisao(x.r), kl: chaveLaudoDecisao(x.l || x.laudo), decisao: x.decisao?.tipo || '', ...infoEquivalencia(x) })),
    regraValor: res.tipo === 'conferencia' ? REGRA_VALOR_F43 : undefined,
    chavesV: 2,   // v3.0.0-alpha.9: kd com a ordem da linha repetida (ver normalizarChavesRodada)   // SOL-F43: só Devido + Aceito compõem o fechamento
    aceite: null
  };
}

// Rodada anterior comparável: mesma competência, tipo, unidade e prestador do cabeçalho.
function rodadaAnterior(rodadas, atual) {
  return rodadas.filter(r => r.id !== atual.id && !r.resumida && competenciaDaRodada(r) === competenciaDaRodada(atual) && r.tipo === atual.tipo && r.unidadeCod === atual.unidadeCod && r.prestadorCod === atual.prestadorCod && r.em < atual.em)
    .sort((a, b) => b.em.localeCompare(a.em))[0] || null;
}

/* Compara duas rodadas pela chave estável da linha (RN-212). A nova extração é evidência
 * de mudança nos dados; não prova quem fez a correção no sistema externo. */
function compararRodadas(ant, atual) {
  const A = new Map(ant.linhas.map(l => [l.chave, l])), B = new Map(atual.linhas.map(l => [l.chave, l]));
  const grupos = { agoraIdentificados: [], continuamPendentes: [], mudaramEstado: [], mudaramMedico: [], desapareceram: [], novos: [], semMudanca: [] };
  const ok = e => e === 'identificado' || e === 'conferido';
  for (const [k, b] of B) {
    const a = A.get(k);
    if (!a) { grupos.novos.push(b); continue; }
    if (a.estado !== b.estado) { (ok(b.estado) && !ok(a.estado) ? grupos.agoraIdentificados : grupos.mudaramEstado).push({ antes: a, depois: b }); continue; }
    if (a.medico !== b.medico) { grupos.mudaramMedico.push({ antes: a, depois: b }); continue; }
    (ok(b.estado) ? grupos.semMudanca : grupos.continuamPendentes).push(b);
  }
  for (const [k, a] of A) if (!B.has(k)) grupos.desapareceram.push(a);
  return grupos;
}

/* Equivalência que trava a linha (SOL-F15): título do laudo pareado, situação do par e se a linha seria
 * conferida com a equivalência validada (mesmo paciente, mesma data, sem outro bloqueio). Sem paciente. */
const EQ_TRAVA = ['pendente', 'sem-cadastro', 'conflito'];
function infoEquivalencia(x) {
  const comp = { ...(x.composta ? { composta: x.composta } : {}), ...(x.compostaFalta ? { compostaFalta: true } : {}), ...(x.compostaSobra ? { compostaSobra: x.compostaSobra } : {}) };
  if (!x.par || !x.r) return comp;
  const est = x.par.proc?.estado || '', m = x.marcadores || new Set();
  const outros = ['ambiguo', 'outro-medico', 'data-divergente', 'nome-semelhante', 'convenio-divergente', 'id-duplo'].some(k => m.has(k));
  // SOL-F50: id da relação que sustentou a linha (uso das equivalências nas conferências).
  return { ...comp, ...(x.par.proc?.relacao?.id ? { eqId: x.par.proc.relacao.id } : {}), titulo: x.par.l?.titulo || '', eq: est, eqTrava: EQ_TRAVA.includes(est) && x.par.nm >= 2 && !x.par.dd && !outros, data: isoDia(x.r.data) };
}

/* Aceite (SOL-F11): o mesmo registro feito em Rodadas ou na Conferência. Desfazer guarda o histórico. */
function aceitarRodada(r, por, obs, pendencias) {
  r.aceite = { por, em: agoraISO(), obs: String(obs || '').trim(), pendencias };
  return r.aceite;
}
function desfazerAceiteRodada(r, por, motivo = '') {
  if (!r.aceite) return false;
  r.aceitesDesfeitos = [...(r.aceitesDesfeitos || []), { ...r.aceite, desfeitoPor: por, desfeitoEm: agoraISO(), motivo }];
  r.aceite = null;
  return true;
}

/* ============================================================
 * Retenção das rodadas (pedido de 11/12/2026; antes P1 de 16/11/2026, que só resumia).
 * - Janela: as telas leem só as rodadas da competência aberta e das vizinhas (4 antes, 1 depois), que é o que o Início
 *   (histórico de cobertura), o Fluxo e o Fechamento usam. «Rodadas → todas as competências» e a restauração leem tudo.
 * - Por relatório (competência × tipo × prestador × unidade) ficam INTEIRAS só: a última execução, as com aceite e a
 *   última do PDF anterior do MV (é com ela que «Gerar de novo e reconferir» compara).
 * - As outras são APAGADAS. Exceção: a rodada citada por uma NC ou por uma tarefa do fluxo, ou que teve aceite desfeito,
 *   fica «resumida» (sem as linhas, com arquivos, contagens, versões e aceite), para o id continuar valendo.
 * ============================================================ */
const somarMeses = (ch, n) => { const [a, m] = ch.split('-').map(Number), d = new Date(Date.UTC(a, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
const janelaCompetencias = (ch, antes = 4, depois = 1) => [somarMeses(ch, -antes), somarMeses(ch, depois)];
const grupoRodada = r => [competenciaDaRodada(r), r.tipo, r.prestadorCod, r.unidadeCod].join('|');
const hashMVRodada = r => (r.arquivos || []).find(a => a.papel === 'MV')?.hash || r.id;
// Rodadas que ficam inteiras num relatório: a última, as com aceite e a última do PDF anterior (lista de um grupo só).
function rodadasMantidas(lista) {
  const ord = [...lista].sort((a, b) => String(b.em).localeCompare(String(a.em))), manter = new Set();
  if (!ord.length) return manter;
  manter.add(ord[0]);
  const h0 = hashMVRodada(ord[0]), ant = ord.find(r => hashMVRodada(r) !== h0);
  if (ant) manter.add(ant);
  for (const r of ord) if (r.aceite) manter.add(r);
  return manter;
}
/* refs: ids citados por NCs ou tarefas do fluxo. Devolve { apagar: [rodadas], resumir: [rodadas] } (as já resumidas
 * que continuam citadas não voltam para a lista). */
function rodadasParaRetencao(rodadas, grupos = null, refs = new Set()) {
  const porGrupo = new Map();
  for (const r of rodadas) { const g = grupoRodada(r); if (grupos && !grupos.has(g)) continue; (porGrupo.get(g) || porGrupo.set(g, []).get(g)).push(r); }
  const apagar = [], resumir = [];
  for (const lista of porGrupo.values()) {
    const manter = rodadasMantidas(lista);
    for (const r of lista) {
      if (manter.has(r)) continue;
      if (refs.has(r.id) || (r.aceitesDesfeitos || []).length) { if (!r.resumida && (r.linhas || []).length) resumir.push(r); }
      else apagar.push(r);
    }
  }
  return { apagar, resumir };
}
// Aplica a retenção a uma lista (sincronização pela pasta): devolve a lista que fica e os ids apagados.
function reterListaRodadas(rodadas, refs = new Set()) {
  const { apagar, resumir } = rodadasParaRetencao(rodadas, null, refs), fora = new Set(apagar.map(r => r.id)), res = new Set(resumir.map(r => r.id));
  return { lista: rodadas.filter(r => !fora.has(r.id)).map(r => res.has(r.id) ? resumirRodada(clone(r)) : r), apagados: [...fora] };
}
// Ids de rodadas citados por NCs (origem.rodadaId) e por tarefas do fluxo (rodada vinculada).
function idsRodadasCitadas(nc, fluxo) {
  const s = new Set();
  for (const x of nc?.itens || []) if (x.origem?.rodadaId) s.add(x.origem.rodadaId);
  for (const c of Object.values(fluxo?.competencias || {})) for (const g of Object.values(c?.grupos || {})) for (const t of Object.values(g?.tarefas || {})) if (t?.rodada) s.add(t.rodada);
  return s;
}
/* Tela «Histórico de rodadas»: uma linha por relatório (a última execução) e as outras guardadas como «anteriores». */
function gruposDeRodadas(rodadas) {
  const m = new Map();
  for (const r of rodadas) { const g = grupoRodada(r); (m.get(g) || m.set(g, []).get(g)).push(r); }
  return [...m].map(([grupo, l]) => { const o = [...l].sort((a, b) => String(b.em).localeCompare(String(a.em))); return { grupo, ultima: o[0], anteriores: o.slice(1) }; })
    .sort((a, b) => String(b.ultima.em).localeCompare(String(a.ultima.em)));
}
function resumirRodada(r) {
  r.nLinhas = (r.linhas || []).length; r.linhas = []; r.resumida = agoraISO();
  return r;
}
