/* ============================================================
 * SOL-F43 (v3.0.0-alpha.6) — Classes de fechamento: o que a conferência autoriza a pagar.
 * Não é um motor novo: é a leitura da situação da linha (conferência) + as decisões já registradas.
 *   Devido      → «Conferido» (par único, nome seguro, mesma data, equivalência validada / regra composta / exame).
 *                 HM só na V3 (HM de USG/Doppler Unimed → conferido). Fora da V3 nenhum HM é pago (SOL-F48).
 *   Aceito      → decisão «Aceito para pagamento» (antes «Considerado no repasse»), com justificativa, quem e quando.
 *   NC          → NC registrada (menos «não procede»). Fora do fechamento. Exceção (09/12/2026): NC «Prestador incorreto»
 *                 em linha «Conferido» (prestador já corrigido no MV) é só anotação; a linha segue a própria classe.
 *   Excluído    → taxa, material e medicamento (nunca compõem repasse), HM sem regra do prestador (excluir do MV) e,
 *                 na V3, o exame base Bradesco a 100% substituído pelo pacote de ressonância/mamografia.
 *   Pendente    → todo o resto: ressalva sem aceite, ambíguo, só no faturamento, equivalência não validada,
 *                 composição incompleta, pacote, desconhecido e «Resolvido no MV» ainda não reconferido.
 * Valor para pagamento = Devido + Aceito. Devido + Aceito + Pendente + NC + Excluído = total do relatório do MV.
 * ============================================================ */
const CLASSES_FECH = {
  devido: { nome: 'Devido', entra: true, cor: 'C6EFCE', def: 'Conferido: par único, nome seguro, mesma data e equivalência validada' },
  aceito: { nome: 'Aceito', entra: true, cor: 'E4DCF5', def: 'Aceito para pagamento, com justificativa (quem e quando)' },
  pend: { nome: 'Pendente', entra: false, cor: 'FFEB9C', def: 'Sem decisão: não entra no fechamento até ser aceito, virar NC ou ser reconferido' },
  nc: { nome: 'Não conformidade', entra: false, cor: 'FFC7CE', def: 'NC registrada: fora do fechamento; «não procede» devolve a linha ao cálculo' },
  excluido: { nome: 'Excluído', entra: false, cor: 'E4E4E4', def: 'Não compõe repasse: taxa, material, medicamento e HM sem regra do prestador' }
};
const ORDEM_CLASSES = ['devido', 'aceito', 'pend', 'nc', 'excluido'];
const TIPOS_NUNCA_REPASSE = new Set(['taxa', 'material', 'medicamento', 'excluir']);   // excluir: ato de coleta etc. (11/12/2026)
// Rodadas feitas a partir desta versão guardam a regra de valor; as anteriores continuam com o total do MV.
const REGRA_VALOR_F43 = 'f43';

/* Classe de uma linha do MV. tipo = tipo do item (procedimento, hm, taxa…); estado = situação da conferência;
 * decisao = tipo da decisão da competência (nc, considerar, resolvido…) ou ''. */
function classeDaLinha(tipo, estado, decisao) {
  // Repasse manual do MV (11/12/2026): não tem equivalência nem laudo, então fica destacado para a conferência de coerência
  // do usuário e só entra no valor depois de aceito (decisão de 15/12/2026). NC registrada tira.
  if (estado === 'repasse-manual') return decisao === 'nc' ? 'nc' : decisao === 'considerar' ? 'aceito' : 'pend';
  if (TIPOS_NUNCA_REPASSE.has(tipo)) return 'excluido';
  if (decisao === 'nc') return 'nc';
  // 09/12/2026: duplicidade «Em ressalva» ainda não é NC: espera a revisão, fora do pagamento.
  if (decisao === 'ressalva') return 'pend';
  // V3: convênio que não compõe o repasse (CURSO CETRUS) — excluir do MV, sem decisão.
  if (estado === 'convenio-excluir' || estado === 'usg-cancelar') return 'excluido';   // 21/12/2026: USG no IMG sai e é cancelado no MV
  if (tipo === 'hm') {
    if (estado === 'conferido') return 'devido';
    // V3: HM de USG Unimed sem o exame base no relatório espera decisão (pode ser aceito); os demais HM são excluídos.
    if (estado === 'hm-sem-base') return decisao === 'considerar' ? 'aceito' : 'pend';
    return 'excluido';
  }
  if (decisao === 'considerar') return 'aceito';
  // V3: exame base Bradesco a 100% substituído pelo pacote de ressonância/mamografia não compõe repasse.
  if (estado === 'substituido-pacote') return 'excluido';
  if (decisao === 'resolvido') return 'pend';
  // 11/12/2026: laudo de outro médico com todo o resto igual já conta como NC (fora do pagamento), mesmo antes de a NC
  // ser registrada; o registro continua pedindo a confirmação do usuário (aguardaConfirmacaoNC).
  if (estado === 'prestador-incorreto') return 'nc';
  return estado === 'conferido' ? 'devido' : 'pend';
}
// NC de prestador incorreto apontada pela conferência e ainda não confirmada: continua na lista do que falta decidir.
const aguardaConfirmacaoNC = (estado, decisao) => estado === 'prestador-incorreto' && !decisao;
// Linha do resultado da conferência (só as que vêm do MV têm classe; laudos «Só no laudo» não têm valor).
const classeDaLinhaConf = x => x.r ? classeDaLinha(x.tipo, x.status, x.decisao?.tipo || '') : null;
// Linha guardada numa rodada, com as decisões atuais da competência.
// Linhas da rodada são todas do MV: a decisão vem da chave do MV (a do laudo só desempata a linha repetida). v3.0.0-alpha.9.
const decisaoDaLinhaRodada = (idx, l) => decisaoEfetiva(decisaoPorChaveMV(idx, l.kd, l.kl || ''), l.estado);
const classeDaLinhaRodada = (l, idx) => classeDaLinha(l.tipoItem || 'procedimento', l.estado, idx ? (decisaoDaLinhaRodada(idx, l)?.tipo || '') : (l.decisao || ''));

function totaisPorClasse(linhas, classeDe, campo = 'vlRepasse') {
  const t = Object.fromEntries(ORDEM_CLASSES.map(k => [k, { n: 0, valor: 0 }]));
  for (const l of linhas) { const k = classeDe(l); if (!k) continue; t[k].n++; t[k].valor += +(l.r ? l.r[campo] : l[campo]) || 0; }
  for (const k of ORDEM_CLASSES) t[k].valor = r2(t[k].valor);
  t.pagar = r2(t.devido.valor + t.aceito.valor);
  t.total = r2(ORDEM_CLASSES.reduce((s, k) => s + t[k].valor, 0));
  return t;
}
const linhasParaPagamento = (rodada, idx) => rodada.linhas.filter(l => CLASSES_FECH[classeDaLinhaRodada(l, idx)]?.entra);
const usaRegraF43 = r => r?.regraValor === REGRA_VALOR_F43;

/* Pedido de 11/12/2026: NC de procedimento não lançado ou lançado incorretamente não se corrige a tempo do repasse atual:
 * o faturamento lança o atendimento retroativo e ele chega na próxima competência. A NC não espera reimportação do PDF
 * (situação «proxima»); a linha errada segue fora do valor. Conta aberta e sem remessa ainda podem ser corrigidas a tempo. */
const NATUREZAS_RETROATIVAS = new Set(['nao-lancado', 'lancado-incorreto']);

/* Reconferência (SOL-F42): o que devia ter saído do MV e continua no relatório.
 * ncs: NCs da competência; decisoes: registro de decisões da competência; res/ctx: conferência atual; rodadas: todas.
 * Devolve {ncs:[{nc, situacao, linha}], resolvidos:[{d, situacao, linha}], hm:[{linha, continua}]}. */
function situacaoCorrecoesMV(res, ctx, ncs, decisoes, rodadas) {
  const hashAtual = (ctx.arquivos || []).find(a => a.papel === 'MV')?.hash || '';
  const doMV = res.linhas.filter(x => x.r), porKd = new Map(doMV.map(x => [chaveMVDecisao(x.r), x]));
  const porLaudo = new Map(); for (const x of res.linhas) { const k = chaveLaudoDecisao(x.l); if (k && !porLaudo.has(k)) porLaudo.set(k, x); }
  const hashDaRodada = id => (rodadas.find(r => r.id === id)?.arquivos || []).find(a => a.papel === 'MV')?.hash || '';
  const doRelatorio = k => String(k).startsWith('M|');
  // Linha do relatório atual que leva a decisão gravada nas chaves (a mesma regra da classe, também para a linha repetida).
  const linhaDaChave = (kd, chaves, dup) => {
    if (porKd.has(kd)) return porKd.get(kd);
    const idx = new Map([[kd, { kls: (chaves || []).filter(k => String(k).startsWith('L|')), dup }]]);
    return doMV.find(x => decisaoPorChaveMV(idx, chaveMVDecisao(x.r), chaveLaudoDecisao(x.l))) || null;
  };
  // Última conferência (com linhas) de cada outro relatório da mesma competência.
  let ultOutros = null;
  const lancadoEmOutro = kl => {
    if (!ultOutros) {
      const m = new Map(), esteRel = `${ctx.relatorio.cab.prestadorCod}|${ctx.unidadeCod}`;
      for (const r of rodadas || []) {
        if (r.tipo !== 'conferencia' || !r.linhas?.length || (ctx.chaveCompetencia && r.chaveCompetencia && r.chaveCompetencia !== ctx.chaveCompetencia)) continue;
        const k = `${r.prestadorCod}|${r.unidadeCod}`; if (k === esteRel) continue;
        if (!m.has(k) || String(m.get(k).em) < String(r.em)) m.set(k, r);
      }
      ultOutros = [...m.values()];
    }
    for (const r of ultOutros) if (r.linhas.some(l => l.kl === kl && l.kd)) return { prestadorCod: r.prestadorCod, prestadorNome: r.prestadorNome || '', unidadeCod: r.unidadeCod };
    return null;
  };
  const avaliar = (chaves, hashOrigem, dup = false) => {
    const kd = (chaves || []).find(doRelatorio);
    if (!kd) {
      // v3.0.0-alpha.9: NC de laudo sem lançamento («Só no laudo»). Se o laudo agora tem par no MV, o lançamento foi feito:
      // a NC está corrigida e a linha segue a própria classe (a NC não passa para ela).
      const kl = (chaves || []).find(k => String(k).startsWith('L|')), x = kl && porLaudo.get(kl);
      if (!x) return null;
      if (x.r) return { situacao: 'lancada', linha: x };
      // Pedido de 09/12/2026: «Prestador incorreto» corrigido no MV passando a linha para outro prestador. O laudo continua
      // sem par aqui, mas tem par na conferência mais recente de outro relatório da competência: a NC está corrigida.
      const outro = lancadoEmOutro(kl);
      return outro ? { situacao: 'lancada-outro', linha: null, outro } : { situacao: 'aguardando', linha: null };
    }
    const x = linhaDaChave(kd, chaves, dup);
    if (!x) return { situacao: 'corrigida', linha: null };
    return { situacao: hashOrigem && hashOrigem !== hashAtual ? 'continua' : 'aguardando', linha: x };
  };
  const out = { ncs: [], resolvidos: [], hm: [], excluir: [] };
  // Só as NCs deste relatório (prestador × unidade da rodada em que nasceram); sem rodada, só se a linha está aqui.
  const desteRelatorio = nc => { const r = rodadas.find(y => y.id === nc.origem?.rodadaId); return r ? String(r.prestadorCod) === String(ctx.relatorio.cab.prestadorCod) && String(r.unidadeCod) === String(ctx.unidadeCod) : null; };
  for (const nc of ncs || []) {
    if (['nao-procede', 'ressalva'].includes(sitBaseNC(nc.situacao))) continue;
    let a = avaliar(nc.origem?.chavesLinha, hashDaRodada(nc.origem?.rodadaId), nc.origem?.tipoCandidato === 'duplicidade'); if (!a) continue;
    // 30/12/2026: situação que paga na próxima competência (ex.: «Ressalva») vai junto com o faturamento retroativo.
    if ((NATUREZAS_RETROATIVAS.has(nc.natureza) || sitProximaNC(nc.situacao)) && (a.situacao === 'aguardando' || a.situacao === 'continua')) a = { ...a, situacao: 'proxima' };
    const deste = desteRelatorio(nc);
    if (deste === true || (deste === null && a.linha)) out.ncs.push({ nc, ...a });
  }
  for (const d of decisoes || []) if (d.tipo === 'resolvido' && (!d.resumo?.relatorio || d.resumo.relatorio === `${ctx.relatorio.cab.prestadorCod}|${ctx.unidadeCod}`)) { const a = avaliar(d.chaves, d.resumo?.hashMV || ''); if (a) out.resolvidos.push({ d, ...a }); }
  // HM sem regra: «continua» quando uma rodada anterior do mesmo relatório (outro PDF) já tinha a mesma linha.
  const anteriores = rodadas.filter(r => r.tipo === 'conferencia' && r.id !== ctx.rodadaId && String(r.prestadorCod) === String(ctx.relatorio.cab.prestadorCod) && String(r.unidadeCod) === String(ctx.unidadeCod) && (r.arquivos || []).find(a => a.papel === 'MV')?.hash !== hashAtual);
  const kdsAntes = new Set(anteriores.flatMap(r => r.linhas.map(l => l.kd)));
  for (const x of res.linhas) if (x.r && x.tipo === 'hm' && classeDaLinhaConf(x) === 'excluido') out.hm.push({ linha: x, continua: kdsAntes.has(chaveMVDecisao(x.r)) });
  // 11/12/2026: procedimento que não é pago (ato de coleta…): notificado para exclusão do MV, como o HM.
  for (const x of res.linhas) if (x.r && x.tipo === 'excluir') out.excluir.push({ linha: x, continua: kdsAntes.has(chaveMVDecisao(x.r)) });
  return out;
}

/* Pedido de 11/12/2026 — releitura final antes do aceite: o que precisava sair do MV ou mudar de prestador, com a situação
 * de cada item no relatório atual. As NCs que vão para a próxima competência (faturamento retroativo) e as que são tarefa do
 * faturista (procedimento fora do relatório) vêm à parte e não pedem releitura. continua = itens que ainda estão no relatório reimportado (observação obrigatória no aceite). */
const FEITOS_MV = new Set(['corrigida', 'lancada', 'lancada-outro']);
/* Correção de 11/12/2026: NC de conta aberta, sem remessa, não lançado etc. quer dizer que o procedimento NÃO está no relatório
 * de repasse (não está sendo pago): é tarefa do faturista, não existe exclusão. Exclusão só para linha que está no relatório
 * do MV (duplicidade, lançamento indevido…); transferência para a NC de prestador incorreto. */
const NATUREZAS_FATURAMENTO = new Set(['nao-lancado', 'conta-aberta', 'sem-remessa', 'apos-geracao', 'sem-atendimento', 'guia-negada']);
function releituraFinal(corr, res) {
  const itens = [], retro = [], faturamento = [];
  // 21/12/2026: USG/Doppler no repasse de IMG: cancelamento no MV (o procedimento volta na próxima geração).
  for (const x of res?.linhas || []) if (x.status === 'usg-cancelar') itens.push({ tipo: 'cancelamento', situacao: 'aguardando', linha: x });
  for (const x of corr?.ncs || []) {
    if (x.situacao === 'proxima') { retro.push(x); continue; }
    if (x.nc.natureza === 'prestador-incorreto') { itens.push({ tipo: 'transferencia', situacao: x.situacao, nc: x.nc, linha: x.linha, outro: x.outro || null }); continue; }
    if (NATUREZAS_FATURAMENTO.has(x.nc.natureza) || !x.linha) { faturamento.push(x); continue; }
    itens.push({ tipo: 'exclusao', situacao: x.situacao, nc: x.nc, linha: x.linha, outro: null });
  }
  for (const x of corr?.resolvidos || []) itens.push({ tipo: 'resolvido', situacao: x.situacao, d: x.d, linha: x.linha });
  for (const x of corr?.excluir || []) itens.push({ tipo: 'exclusao', situacao: x.continua ? 'continua' : 'aguardando', linha: x.linha, item: true });
  const hm = corr?.hm || [];
  if (hm.length) itens.push({ tipo: 'hm', situacao: hm.some(x => x.continua) ? 'continua' : 'aguardando', n: hm.length, valor: r2(hm.reduce((s, x) => s + (+x.linha?.r?.vlRepasse || 0), 0)) });
  const cont = itens.filter(i => i.situacao === 'continua');
  return { itens, retro, faturamento, continua: cont.length, valorContinua: r2(cont.reduce((s, i) => s + (i.tipo === 'hm' ? i.valor : +i.linha?.r?.vlRepasse || 0), 0)), feitos: itens.filter(i => FEITOS_MV.has(i.situacao)).length };
}

/* Pedido de 11/12/2026 — faturamento retroativo. Na conferência da competência C, linhas do MV com data do mês anterior à
 * produção (no máximo um mês para trás) são comparadas com as NCs registradas na competência C-1 (paciente e data; o ID do
 * atendimento quando o nome já foi apagado). Devolve { mes: 'MM/AAAA', comNC: [{ i, x, nc }], semNC: [{ i, x }], aceitos: [{ i, x, d }] }
 * (aceitos = sem NC, mas já aceitos para pagamento: retroativo atrasado pago nesta competência). */
function retroativosDaConferencia(res, chave, ncs) {
  if (!chave || !/^\d{4}-\d{2}$/.test(chave)) return { mes: '', comNC: [], semNC: [], aceitos: [] };
  const anterior = competenciaVizinha(chave, -1), mes = producaoDaCompetencia(anterior), [mm, aa] = mes.split('/');
  const doMes = d => { const k = isoDia(d); return !!k && k.slice(0, 7) === `${aa}-${mm}`; };
  const cands = (ncs || []).filter(n => n.competencia === anterior && !['nao-procede', 'ressalva'].includes(sitBaseNC(n.situacao)) && n.natureza !== 'prestador-incorreto' && n.natureza !== 'duplicidade');
  const out = { mes, comNC: [], semNC: [], aceitos: [] };
  (res?.linhas || []).forEach((x, i) => {
    if (!x.r || TIPOS_NUNCA_REPASSE.has(x.tipo) || !doMes(x.r.data)) return;
    const dia = isoDia(x.r.data), pn = norm(x.r.paciente), at = norm(x.r.atendimento);
    const nc = cands.find(n => n.data === dia && ((pn && norm(n.paciente) === pn) || (at && norm(n.idAtendimento) === at)));
    // Pedido de 11/12/2026: retroativo atrasado sem NC, aceito para pagamento nesta competência → sai do alerta.
    if (nc) out.comNC.push({ i, x, nc }); else if (x.decisao?.tipo === 'considerar') out.aceitos.push({ i, x, d: x.decisao }); else out.semNC.push({ i, x });
  });
  return out;
}
// Confirmação do usuário: as NCs que bateram passam a «Regularizada», com o motivo no histórico. Devolve as NCs mudadas.
function regularizarNCsRetroativas(ret, operador = '') {
  const feitas = [];
  for (const { nc } of ret?.comNC || []) {
    if (['regularizada', 'nao-procede'].includes(sitBaseNC(nc.situacao)) || feitas.includes(nc)) continue;
    mudarSituacaoNC(nc, 'regularizada', operador);
    nc.historico.push({ em: agoraISO(), por: operador, acao: 'regularizada: faturamento retroativo lançado na competência seguinte' });
    nc.atualizadaEm = agoraISO(); feitas.push(nc);
  }
  return feitas;
}

/* v3.0.0-alpha.38 — Ordem da tabela da Conferência (pedido de 24/11/2026, prévia aprovada). Só muda a ordem em que as linhas
 * aparecem (na tela e na aba principal do Excel); nada da conferência muda. «rel» = ordem do relatório do MV (a de antes;
 * laudos «Só no laudo» vêm depois, na ordem em que a conferência os listou). */
const ORDENS_CONF = { rel: 'Ordem do relatório', pac: 'Paciente (A→Z)', data: 'Data', proc: 'Procedimento', laudo: 'Laudo (Apolo)', vl: 'Vl Repasse (maior primeiro)' };
function ordenarLinhasConf(linhas, ordem = {}) {
  const k = ORDENS_CONF[ordem.k] ? ordem.k : 'rel', pos = new Map(linhas.map((x, i) => [x, i]));
  const pac = x => norm(x.r?.paciente || x.l?.paciente || ''), dia = x => isoDia(x.r?.data || x.l?.data) || '9999', rel = (a, b) => pos.get(a) - pos.get(b);
  const proc = x => x.r ? `${x.r.codigo} ${x.r.procDesc || ''}` : '~', laudo = x => x.l?.titulo ? norm(x.l.titulo) : '~';
  const cmp = {
    rel, pac: (a, b) => pac(a).localeCompare(pac(b)) || dia(a).localeCompare(dia(b)) || rel(a, b),
    data: (a, b) => dia(a).localeCompare(dia(b)) || pac(a).localeCompare(pac(b)) || rel(a, b),
    proc: (a, b) => proc(a).localeCompare(proc(b)) || pac(a).localeCompare(pac(b)) || rel(a, b),
    laudo: (a, b) => laudo(a).localeCompare(laudo(b)) || pac(a).localeCompare(pac(b)) || rel(a, b),
    vl: (a, b) => (b.r?.vlRepasse ?? -1) - (a.r?.vlRepasse ?? -1) || pac(a).localeCompare(pac(b)) || rel(a, b)
  }[k];
  const out = [...linhas].sort(cmp);
  return ordem.inv ? out.reverse() : out;
}
// Faixa alternada por paciente quando a ordem é «Paciente»: devolve Map linha → {banda, inicio, n (linhas do paciente)}.
function gruposPorPaciente(linhasOrdenadas) {
  const m = new Map(), n = new Map(), pac = x => norm(x.r?.paciente || x.l?.paciente || '');
  for (const x of linhasOrdenadas) n.set(pac(x), (n.get(pac(x)) || 0) + 1);
  let banda = false, ant = null;
  for (const x of linhasOrdenadas) { const p = pac(x), ini = p !== ant; if (ini) banda = !banda; ant = p; m.set(x, { banda, inicio: ini, n: n.get(p) }); }
  return m;
}
