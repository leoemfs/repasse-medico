/* ============================================================
 * Sincronização pela pasta raiz — orquestração única (v3.0.0-alpha.11, P2 da auditoria de 16/11/2026).
 * As três bases compartilhadas têm a sua leitura/mescla/gravação no próprio arquivo:
 *   Fluxo mensal → 28-fluxo-sync.js (SY) · Equivalências → 29-pasta-raiz.js (SYQ) · Configuração → 29b (SYC)
 *   · NCs → 29d (SYN) · Conferências → 29e (SYD).
 * Desde a alpha.97 todas usam o núcleo comum (27s-sync-nucleo.js) e ficam no registro SINC: o relógio e o
 * agendamento passam por ele. Conferências ficam fora do relógio (só pelo botão, exceção desde a alpha.62).
 * Aqui fica o que é comum às três, chamado explicitamente (antes, cada arquivo redefinia salvarCfg, salvarEq,
 * salvarFluxo e restaurarPastaSync por cima do anterior, e o resultado dependia da ordem dos arquivos):
 *   - agendarSincronizacao(tipo): toda gravação (salvarCfg, salvarEq, salvarFluxo) agenda a da sua base;
 *   - sincronizarTudo, liberarPastaSync, definirPastaSync, restaurarPastaSync e o relógio de checagem.
 * ============================================================ */
const AGENDA_SYNC = { fluxo: 0, eq: 0, cfg: 0, nc: 0, conf: 0 };
const SYNC_DE = { fluxo: () => sincronizarFluxo(), eq: () => sincronizarEq(), cfg: () => sincronizarCfg(), nc: () => sincronizarNC(), conf: () => sincronizarConf() };
// Pode agendar: há pasta e acesso; Equivalências e Configuração não vão para a pasta antiga do Fluxo («legado»).
function podeSincronizar(tipo) {
  if (!SY.handle) return false;
  if (tipo === 'fluxo') return SY.status !== 'permissao';
  if (SY.legado) return false;
  return SINC[tipo].estado.status !== 'permissao';
}
function agendarSincronizacao(tipo) {
  if (!podeSincronizar(tipo)) return;
  clearTimeout(AGENDA_SYNC[tipo]); AGENDA_SYNC[tipo] = setTimeout(() => SYNC_DE[tipo](), 800);
}
// Conferências: só pelo botão (29e-conf-sync.js). Ao abrir o app (sem interação), as quatro bases vão juntas: cada uma tem
// o seu arquivo, e na rede o tempo é quase todo de espera. Com interação, uma de cada vez: cada base pode abrir a janela de
// escolha de conflitos, e só há uma janela.
async function sincronizarTudo(opc = {}) {
  const bases = [sincronizarFluxo, sincronizarEq, sincronizarCfg, sincronizarNC];
  if (!opc.interativo) { await Promise.all(bases.map(f => f(opc))); return; }
  for (const f of bases) await f(opc);
}
// Botões «Liberar acesso» (Início, Fluxo, Configurações): mesma ação nos três lugares.
async function liberarPastaSync() {
  if (!(await temPermissaoPasta(true))) { avisar('O acesso à pasta não foi liberado.', 'warn'); return false; }
  SY.status = 'ok'; iniciarTimerSync(); await sincronizarTudo({ interativo: true });
  return true;
}
async function definirPastaSync(handle) {
  SY.handle = handle; SY.lm = 0; SY.meta = null; SY.legado = ehPastaLegadaFluxo(handle);
  for (const s of Object.values(SINC)) { Object.assign(s.estado, { lm: 0, comp: '' }); s.esquecerBase(); }
  SYQ.status = handle ? 'ok' : 'off';
  if (handle) await dbSync('gravar', handle).catch(() => {}); else await dbSync('apagar').catch(() => {});
  iniciarTimerSync();
  // Ao conectar (ou trocar) a pasta raiz, já lê os PDFs e as planilhas da competência: antes só as bases eram sincronizadas
  // e a Conferência ficava em «Faltam arquivos» até alguém clicar em «Atualizar da pasta» no Início.
  if (handle) { await sincronizarTudo({ interativo: true }); if (!SY.legado) await atualizarDaPasta(); }
  else { SY.status = 'off'; SYC.status = 'off'; atualizarBarraSync(); }
  if (location.hash === '#inicio' || !location.hash) RENDER.inicio();
}
// Ao abrir: volta a pasta guardada, sincroniza as três bases, lê a pasta da competência e faz o backup do dia.
async function restaurarPastaSync() {
  try {
    const h = await dbSync('ler'); if (!h) return;
    SY.handle = h; SY.legado = ehPastaLegadaFluxo(h); SY.status = await temPermissaoPasta() ? 'ok' : 'permissao'; iniciarTimerSync();
    if (SY.status === 'ok') {
      await sincronizarTudo();
      if (S.cfg.parametros.lerPastaAoAbrir !== false) atualizarDaPasta({ silencioso: true });
      setTimeout(() => backupAutomaticoDiario().catch(() => {}), 3000);
    } else atualizarBarraSync();
    if (location.hash === '#inicio' || !location.hash) RENDER.inicio();
  } catch (e) { /* sem pasta guardada */ }
}
// A cada 30 s, com a janela visível: as bases conferem se o arquivo da pasta mudou (só a data).
function iniciarTimerSync() {
  clearInterval(SY.timer); if (!SY.handle) return;
  SY.timer = setInterval(async () => {
    if (document.visibilityState !== 'visible' || SY.ocupado || SY.status === 'permissao') return atualizarBarraSync();
    for (const s of Object.values(SINC)) if (s.automatica) s.checar();   // todas as bases (menos Conferências): só conferem a data
    atualizarBarraSync();
  }, 30000);
}

/* ---------- Painel único de sincronização no Início (parte 3 do padrão, prévia aprovada em 23/12/2026) ----------
 * As cinco bases numa tabela: estado, última mudança (quem e quando), arquivo e o botão certo de cada uma, com
 * «Sincronizar tudo» (inclui Conferências, que fora daqui só sincronizam pelo botão). Mesma informação das barras. */
const ORDEM_PAINEL_SYNC = ['fluxo', 'eq', 'cfg', 'nc', 'conf'];
const PAINEL_SYNC = { ocupado: false };
function cartaoSincronizacao() {
  if (!SY.handle || SY.legado || SY.status === 'permissao') return '';
  const rs = ORDEM_PAINEL_SYNC.filter(id => SINC[id]).map(id => SINC[id].resumo()), pend = rs.filter(r => r.pendente);
  const conf = Math.max(0, ...rs.map(r => r.conferidoEm)), ha = conf ? Math.round((Date.now() - conf) / 1000) : null;
  const quando = ha === null ? '' : ` · conferido há ${ha < 60 ? `${ha} s` : `${Math.round(ha / 60)} min`}`;
  return `<div class="card" id="painelSync"><div class="fx-topo"><h2 style="margin:0">Sincronização com a pasta da rede</h2><div class="acoes" style="margin:0"><span class="small muted">Pasta raiz: <code>${esc(SY.handle.name)}</code>${quando}</span><button id="psTudo"${PAINEL_SYNC.ocupado ? ' disabled' : ''}>${PAINEL_SYNC.ocupado ? 'Sincronizando…' : 'Sincronizar tudo'}</button></div></div>
    ${pend.length ? `<p class="small"><span class="badge warn">${pend.length} pendência(s)</span> ${pend.map(r => `${esc(r.nome)}: ${esc(r.texto)}`).join(' · ')}</p>` : ''}
    <table class="ps-tab"><thead><tr><th>Base</th><th>Estado</th><th>Última mudança</th><th>Arquivo</th><th></th></tr></thead><tbody>
    ${rs.map(r => `<tr><td><span class="sy-dot ${r.ok ? 'ok' : 'warn'}"></span> <b>${esc(r.nome)}</b></td><td>${esc(r.texto)}</td><td class="small">${r.quem ? `<b>${esc(r.quem)}</b> · ${esc(r.quando)}` : '<span class="muted">—</span>'}</td><td class="small muted"><code>${esc(r.arquivo)}</code></td><td><button class="${r.ok ? 'sec ' : ''}mini" data-ps="${r.id}">${esc(r.botao)}</button></td></tr>`).join('')}</tbody></table>
    <p class="small muted" style="margin-bottom:0">Confere sozinho a cada 30 s (só a data do arquivo); Conferências só pelo botão. As barras no topo de cada tela mostram a mesma informação.</p></div>`;
}
function ligarPainelSync() {
  if ($('psTudo')) $('psTudo').onclick = async () => {
    PAINEL_SYNC.ocupado = true; atualizarPainelSync();
    try { await sincronizarTudo({ interativo: true }); await sincronizarConf({ interativo: true }); } finally { PAINEL_SYNC.ocupado = false; atualizarPainelSync(); }
  };
  document.querySelectorAll('#painelSync [data-ps]').forEach(b => b.onclick = () => SINC[b.dataset.ps].sincronizar({ interativo: true }));
}
function atualizarPainelSync() { const c = $('painelSync'); if (!c) return; const html = cartaoSincronizacao(); if (!html) return c.remove(); c.outerHTML = html; ligarPainelSync(); }
