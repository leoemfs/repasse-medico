/* ============================================================
 * Conferências compartilhadas pela pasta da rede (pedido de 26/11/2026) — mescla em 87c-conf-sync.js.
 * Decisões de linha, observações e rodadas (com o aceite) da competência vão para
 * «AAAA-MM - Mês › conferencias_compartilhadas.json». Desde a alpha.62 só sincroniza pelo botão «Sincronizar conferências».
 * Sem escolha manual: a regra de mescla resolve (a mais recente vale), e cada registro mostra quem fez.
 * ============================================================ */
const CHAVE_SYNC_CONF = 'rm2.confSyncBase';   // {competência: {decisoes, observacoes}} da última versão sincronizada
const baseConfSync = chave => { const b = (lerLocal(CHAVE_SYNC_CONF) || {})[chave]; return b ? { ...b, rodadas: [] } : null; };
function gravarBaseConfSync(chave, partes) { const m = lerLocal(CHAVE_SYNC_CONF) || {}; m[chave] = { decisoes: partes.decisoes, observacoes: partes.observacoes, exclusoesMV: partes.exclusoesMV || [] }; gravarLocal(CHAVE_SYNC_CONF, m); }
async function dirConfSync(chave, criar = true) { const d = await dirCompetencia(chave, criar); if (d) SYD.local = d.name; return d; }
// No núcleo comum (27s-sync-nucleo.js) desde a parte 2 do padrão único. Exceções declaradas no padrão: só pelo botão
// (fora do relógio e sem conferir ao abrir a tela) e sem escolha manual (a regra de mescla resolve: a mais recente vale).
let NOVAS_CONF = { decisoes: 0, observacoes: 0, rodadas: 0 };   // o que chegou na última mescla (para o aviso)
const SINC_CONF = criarSincronizacao({
  id: 'conf', rotulo: 'Conferências', idBarra: 'confSync', arquivo: ARQ_CONF_SYNC, schema: SCHEMA_CONF_SYNC, nomeArquivo: 'a base de conferências',
  porCompetencia: true, telas: [], aoAbrirTela: false, automatica: false, textoOk: 'Conferências sincronizadas', textoConflitoBarra: () => '', rotuloBotao: 'Sincronizar conferências', extras: { autores: [], local: '' },
  pode: () => !!S.compReg,
  pasta: dirConfSync, local: () => SYD.local || nomePastaMes(S.comp),
  dadosDoArquivo: d => ({ decisoes: d.decisoes || [], observacoes: d.observacoes || [], exclusoesMV: d.exclusoesMV || [], rodadas: d.rodadas || [] }),
  ler: async chave => partesConfSync(S.compReg, await dbRodadasJanela(chave, true), chave),   // só as rodadas da competência (índice do banco)
  base: baseConfSync,
  mesclar: (local, remoto, base) => { const r = mesclarConf(local, remoto, base); NOVAS_CONF = r.novas; return { dados: r.partes, conflitos: [] }; },
  texto: p => JSON.stringify(p),
  vazio: p => !p.decisoes.length && !p.observacoes.length && !(p.exclusoesMV || []).length && !p.rodadas.length,
  // Retenção também no que vem da pasta: as repetidas apagadas aqui não voltam, e a pasta não cresce à toa.
  async depoisDaMescla(partes, { local }) {
    const ret = reterListaRodadas(partes.rodadas, rodadasCitadas()); partes.rodadas = ret.lista;
    NOVAS_CONF.rodadas = partes.rodadas.filter(r => !local.rodadas.some(x => x.id === r.id)).length;
    for (const id of ret.apagados) if (local.rodadas.some(x => x.id === id)) { await dbApagar(id); S.rodadas = S.rodadas.filter(x => x.id !== id); }
  },
  // Decisões e observações → registro da competência; rodadas novas ou mudadas → banco do navegador.
  async aplicar(partes, { local, remoto, autor, chave }) {
    if (JSON.stringify([partes.decisoes, partes.observacoes, partes.exclusoesMV || []]) !== JSON.stringify([local.decisoes, local.observacoes, local.exclusoesMV || []])) { aplicarPartesConf(S.compReg, chave, partes); salvarCompReg(); }
    const porId = new Map(local.rodadas.map(r => [r.id, JSON.stringify(r)]));
    for (const r of partes.rodadas) if (porId.get(r.id) !== JSON.stringify(r)) { await dbGravar(r); const i = S.rodadas.findIndex(x => x.id === r.id); if (i >= 0) S.rodadas[i] = r; else if (competenciaDaRodada(r) === S.comp) S.rodadas.push(r); }
    const n = NOVAS_CONF, chegou = n.decisoes + n.observacoes + n.rodadas;
    if (chegou && remoto) {
      avisar(`Chegaram pela pasta (${autor}): ${[n.decisoes && `${n.decisoes} decisão(ões)`, n.observacoes && `${n.observacoes} observação(ões)`, n.rodadas && `${n.rodadas} rodada(s)`].filter(Boolean).join(', ')}.`, 'ok');
      if (S.conf && S.conf.ctx?.chaveCompetencia === chave) { aplicarDecisoes(S.conf.res, indiceDecisoesComp()); if (location.hash === '#conferencia') desenharConferencia(); }
      else if (location.hash === '#conferencia') RENDER.conferencia();
    }
  },
  redesenhar: () => {},
  paraArquivo: (partes, chave) => ({ competencia: chave, ...partes }),
  gravarBase: gravarBaseConfSync,
  depois: partes => { SYD.autores = resumoAutoresConf(partes); },
  barraPropria: { barra: () => barraConf(), atualizar: () => atualizarBarraConf() }
});
const SYD = SINC_CONF.estado;
const sincronizarConf = opc => SINC_CONF.sincronizar(opc), checarConfPasta = () => SINC_CONF.checar();
function barraConf() {
  if (!SY.handle || SY.legado) return `<div class="sy-barra off" id="confSync"><span class="sy-dot"></span><b>Conferências só neste navegador.</b><span class="muted">Conecte a pasta raiz do aplicativo para dividir decisões, observações, rodadas e aceites com a outra pessoa.</span></div>`;
  const cls = SYD.status === 'ok' ? 'ok' : 'warn';
  const txt = SYD.ocupado ? 'Sincronizando…' : { ok: 'Conferências sincronizadas', permissao: 'Acesso à pasta precisa ser liberado', erro: `Sem acesso à pasta — guardado neste navegador (${esc(SYD.erro)})`, off: 'Ainda não sincronizado nesta sessão' }[SYD.status] || SYD.status;
  const quem = SYD.autores.filter(a => a.quem !== '—' || a.decisoes || a.rodadas).map(a => `<b>${esc(a.quem)}</b>: ${[a.decisoes && `${a.decisoes} decisão(ões)`, a.observacoes && `${a.observacoes} obs.`, a.rodadas && `${a.rodadas} rodada(s)`, a.aceites && `${a.aceites} aceite(s)`].filter(Boolean).join(', ')}`).join(' · ');
  return `<div class="sy-barra ${cls}" id="confSync"><span class="sy-dot"></span><b>${txt}</b> <code>${esc(SY.handle.name)}\\${esc(SYD.local || nomePastaMes(S.comp))}\\${ARQ_CONF_SYNC}</code><span class="muted">${quem ? ` · ${quem}` : ''} · só sincroniza quando você clicar em «Sincronizar conferências»</span><span class="sy-esp"></span><button class="${cls === 'ok' ? 'sec ' : ''}mini" data-syd="agora">${SYD.status === 'permissao' ? 'Liberar acesso' : 'Sincronizar conferências'}</button></div>`;
}
function atualizarBarraConf() { const b = $('confSync'); if (!b) return; b.outerHTML = barraConf(); ligarBarraConf(); }
function ligarBarraConf() { document.querySelectorAll('#confSync [data-syd]').forEach(b => b.onclick = () => sincronizarConf({ interativo: true })); }
// Barra no topo da Conferência (como a das NCs).
{ const desenhar = RENDER.conferencia; RENDER.conferencia = (...a) => { desenhar(...a); const p = $('pag-conferencia'); if (p && !$('confSync')) { p.insertAdjacentHTML('afterbegin', barraConf()); ligarBarraConf(); } }; }
