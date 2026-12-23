/* ============================================================
 * Item 13 da lista de 23/12/2026 (prévia aprovada: https://claude.ai/artifact/C2uBAC2VrZc7iwskbSdffU)
 * 1. «Procedimentos que não são pagos» (Bases e regras › Tipo de item): cadastro por código TUSS, com motivo. O código
 *    cadastrado é classificado como «excluir» (Não compõe o repasse — excluir do MV) antes das regras de classificação:
 *    a linha fica na classe Excluído, fora do valor, como o ato de coleta. Vai para a pasta com a configuração.
 *    Só vale nas conferências feitas depois do cadastro: rodadas já guardadas (e aceites) não mudam.
 * 2. Aba «Excluir do MV» na Conferência cruzada: as linhas da classe Excluído que precisam sair do MV (HM, taxa,
 *    material, medicamento, código não pago, convênio fora da V3) com a situação de cada uma:
 *      a pedir → pedida (aguardando o PDF novo) → confirmada (saiu do PDF).
 *    O pedido fica na competência (exclusoesMV), vai para a pasta com as conferências e não muda classe nem valor.
 *    Pedida e reimportada com outro PDF, se a linha continua no relatório, volta para «a pedir» com o aviso.
 * Nada aqui muda o cálculo do repasse: a classe da linha continua vindo de classeDaLinha (63-classes.js).
 * ============================================================ */
const ROTULO_NAO_PAGO = 'Cadastrado como não pago';
const TIPOS_EXCLUIR_MV = { hm: 'HM', taxa: 'Taxa', material: 'Material / medicamento', medicamento: 'Material / medicamento', excluir: 'Não é pago' };
const SIT_EXCLUIR_MV = { pedir: 'A pedir', pedida: 'Pedida · aguardando PDF', confirmada: 'Confirmada (saiu do PDF)' };

/* ---------- Cadastro de procedimentos que não são pagos ---------- */
// Código comparado sem espaços e sem zeros à esquerda (o MV às vezes traz «00010014», a planilha «10014»).
const chaveCodNaoPago = c => String(c ?? '').trim().replace(/\s+/g, '').replace(/^0+(?=\d)/, '');
function naoPagoDoCodigo(cfg, codigo) {
  const k = chaveCodNaoPago(codigo); if (!k) return null;
  return (cfg?.naoPagos || []).find(n => n && n.ativo !== false && chaveCodNaoPago(n.cod) === k) || null;
}
// Classificação com o cadastro: código não pago vem antes das regras (é a escolha explícita do usuário).
function classificarItemCfg(reg, cfg) {
  const np = naoPagoDoCodigo(cfg, reg?.codigo);
  if (np) return { tipo: 'excluir', regra: 'nao-pago', naoPago: np };
  return classificarItem(reg, cfg?.classificacao || []);
}
function adicionarNaoPago(cfg, dados, por) {
  const cod = String(dados?.cod ?? '').trim();
  if (!/^\d{3,12}$/.test(cod)) throw new Error('Informe o código TUSS do procedimento (só números).');
  if (!Array.isArray(cfg.naoPagos)) cfg.naoPagos = [];
  if (naoPagoDoCodigo(cfg, cod)) throw new Error(`O código ${cod} já está na lista de procedimentos que não são pagos.`);
  const item = { cod, desc: String(dados?.desc || '').trim(), motivo: String(dados?.motivo || '').trim(), por: por || '', em: agoraISO(), ativo: true };
  cfg.naoPagos.push(item);
  return item;
}
function removerNaoPago(cfg, cod) {
  const k = chaveCodNaoPago(cod), antes = (cfg.naoPagos || []).length;
  cfg.naoPagos = (cfg.naoPagos || []).filter(n => chaveCodNaoPago(n.cod) !== k);
  return antes !== cfg.naoPagos.length;
}
// Texto do motivo para a linha da conferência.
const motivoNaoPago = np => `${ROTULO_NAO_PAGO} (Bases e regras)${np?.motivo ? `: ${np.motivo}` : ''}. Não compõe o repasse: excluir do MV.`;

/* ---------- Aba «Excluir do MV» ---------- */
// Linhas do MV que precisam sair do MV: classe Excluído, menos USG no IMG (é cancelamento, na releitura final) e exame
// base da V3 substituído pelo pacote (sai do valor, mas fica no MV).
const ehLinhaExcluirMV = x => !!x?.r && x.status !== 'usg-cancelar' && x.status !== 'substituido-pacote' && classeDaLinhaConf(x) === 'excluido';
function tipoExcluirMV(x) {
  if (x.regraTipo === 'nao-pago') return ROTULO_NAO_PAGO;
  if (x.status === 'convenio-excluir') return 'Convênio fora do repasse';
  return TIPOS_EXCLUIR_MV[x.tipo] || TIPOS_ITEM[x.tipo] || 'Outro';
}
const relatorioDoCtx = ctx => `${ctx?.relatorio?.cab?.prestadorCod ?? ''}|${ctx?.unidadeCod ?? ''}`;
const hashMVDoCtx = ctx => (ctx?.arquivos || []).find(a => a.papel === 'MV')?.hash || '';
// Resumo guardado no pedido, sem nome de paciente (como as chaves das decisões).
const resumoPedidoExcluir = x => ({ codigo: x.r.codigo || '', desc: x.r.procDesc || '', data: isoDia(x.r.data), atendimento: x.r.atendimento || '', conta: x.r.conta || '', valor: +x.r.vlRepasse || 0, tipo: tipoExcluirMV(x) });

/* Situação de cada item no relatório atual. pedidos = exclusoesMV da competência.
 * Devolve { itens:[{linha, pedido, situacao, continua, tipo}], n:{pedir, pedida, confirmada}, valor }. */
function situacaoExcluirMV(res, ctx, pedidos) {
  const rel = relatorioDoCtx(ctx), hash = hashMVDoCtx(ctx);
  const deste = (pedidos || []).filter(p => p && p.relatorio === rel);
  const porKd = new Map(); for (const p of deste) for (const k of p.chaves || []) porKd.set(k, p);
  const kdsNoRelatorio = new Set((res?.linhas || []).filter(x => x.r).flatMap(x => [chaveMVDecisao(x.r), chaveMVBase(x.r)]));
  const itens = [];
  for (const x of res?.linhas || []) {
    if (!ehLinhaExcluirMV(x)) continue;
    const kd = chaveMVDecisao(x.r), p = porKd.get(kd) || (x.r.ordDecisao ? null : porKd.get(chaveMVBase(x.r))) || null;
    const continua = !!(p && p.hashMV && hash && p.hashMV !== hash);
    itens.push({ linha: x, pedido: p, situacao: p && !continua ? 'pedida' : 'pedir', continua, tipo: tipoExcluirMV(x) });
  }
  // Pedido cuja linha não está mais no relatório (reimportado com outro PDF): confirmada.
  for (const p of deste) {
    if ((p.chaves || []).some(k => kdsNoRelatorio.has(k))) continue;
    if (!p.hashMV || !hash || p.hashMV === hash) continue;
    itens.push({ linha: null, pedido: p, situacao: 'confirmada', continua: false, tipo: p.resumo?.tipo || '' });
  }
  const ordem = { pedir: 0, pedida: 1, confirmada: 2 };
  itens.sort((a, b) => ordem[a.situacao] - ordem[b.situacao]);
  const n = { pedir: 0, pedida: 0, confirmada: 0 }; for (const i of itens) n[i.situacao]++;
  const valor = r2(itens.filter(i => i.linha).reduce((s, i) => s + (+i.linha.r.vlRepasse || 0), 0));
  return { itens, n, valor };
}
// Marca «exclusão pedida» nas linhas (do resultado atual). Linha que já tinha pedido ganha o PDF atual (pedida de novo).
function marcarExclusaoPedida(reg, chave, ctx, linhas, por) {
  const c = itemCompetencia(reg, chave); c.exclusoesMV = c.exclusoesMV || [];
  const rel = relatorioDoCtx(ctx), hash = hashMVDoCtx(ctx), em = agoraISO(); let n = 0;
  for (const x of linhas || []) {
    if (!ehLinhaExcluirMV(x)) continue;
    const kd = chaveMVDecisao(x.r), p = c.exclusoesMV.find(e => e.relatorio === rel && (e.chaves || []).includes(kd));
    if (p) { if (p.hashMV === hash) continue; p.hashMV = hash; p.por = por || ''; p.em = em; p.resumo = resumoPedidoExcluir(x); n++; continue; }
    c.exclusoesMV.push({ id: novoId('exc'), chaves: [kd], relatorio: rel, hashMV: hash, resumo: resumoPedidoExcluir(x), por: por || '', em }); n++;
  }
  return n;
}
// Volta para «a pedir» (tira o pedido das linhas).
function desfazerExclusaoPedida(reg, chave, ctx, linhas) {
  const c = itemCompetencia(reg, chave), rel = relatorioDoCtx(ctx), kds = new Set((linhas || []).filter(x => x?.r).map(x => chaveMVDecisao(x.r)));
  const antes = (c.exclusoesMV || []).length;
  c.exclusoesMV = (c.exclusoesMV || []).filter(e => !(e.relatorio === rel && (e.chaves || []).some(k => kds.has(k))));
  return antes - c.exclusoesMV.length;
}
// Texto para mandar ao faturamento (uma linha por item).
const textoListaExcluirMV = itens => itens.filter(i => i.linha).map(({ linha: x, tipo }) =>
  `${x.r.paciente || '—'} · atend. ${x.r.atendimento || '—'} · conta ${x.r.conta || '—'} · ${fmtData(x.r.data)} · ${x.r.codigo || ''} ${x.r.procDesc || ''} · R$ ${fmtBR(x.r.vlRepasse)} · ${tipo}`).join('\n');
