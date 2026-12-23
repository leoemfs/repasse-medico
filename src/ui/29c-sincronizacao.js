/* ============================================================
 * Sincronização pela pasta raiz — orquestração única (v3.0.0-alpha.11, P2 da auditoria de 16/11/2026).
 * As três bases compartilhadas têm a sua leitura/mescla/gravação no próprio arquivo:
 *   Fluxo mensal → 28-fluxo-sync.js (SY) · Conferências → 29e-conf-sync.js (SYD).
 * Desde a alpha.95, Equivalências (29-pasta-raiz.js), Configuração (29b) e NCs (29d) usam o núcleo comum
 * (28s-sync-nucleo.js) e ficam no registro SINC: o relógio e o agendamento passam por ele.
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
  return (SINC[tipo]?.estado || { conf: SYD }[tipo]).status !== 'permissao';
}
function agendarSincronizacao(tipo) {
  if (!podeSincronizar(tipo)) return;
  clearTimeout(AGENDA_SYNC[tipo]); AGENDA_SYNC[tipo] = setTimeout(() => SYNC_DE[tipo](), 800);
}
async function sincronizarTudo(opc = {}) { await sincronizarFluxo(opc); await sincronizarEq(opc); await sincronizarCfg(opc); await sincronizarNC(opc); }   // conferências: só pelo botão (29e-conf-sync.js)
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
    for (const s of Object.values(SINC)) if (s.automatica) s.checar();   // bases no núcleo comum: só conferem a data
    try { const f = await (await (await dirFluxo()).getFileHandle(arquivoSync(S.comp))).getFile(); if (f.lastModified !== SY.lm) return sincronizarFluxo(); }
    catch (e) { if (e.name === 'NotFoundError' && S.fluxo.competencias[S.comp]) return sincronizarFluxo(); }
    atualizarBarraSync();
  }, 30000);
}
