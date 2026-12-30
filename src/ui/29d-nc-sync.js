/* ============================================================
 * SOL-F18 (v3.0.0-alpha.30) — Não conformidades compartilhadas pela pasta da rede. No núcleo comum desde a alpha.97.
 * Arquivo da competência: «AAAA-MM - Mês › 02 - Não conformidades › nao_conformidades.json» (mescla em 87b-nc-sync.js).
 * Toda gravação das NCs (salvarNC) agenda a sincronização; o relógio de 30 s confere se a outra pessoa mudou o arquivo;
 * trocar a competência sincroniza a nova. Conflito (os dois mudaram a mesma NC) → a pessoa escolhe, com o histórico das duas.
 * As NCs têm nome de paciente: ficam só na pasta da rede (como a planilha de NCs) e seguem a retenção.
 * ============================================================ */
const CHAVE_SYNC_NC = 'rm2.ncSyncBase';   // {competência: partes da última versão sincronizada}
const baseNCSync = chave => (lerLocal(CHAVE_SYNC_NC) || {})[chave] || null;
function gravarBaseNCSync(chave, partes) { const m = lerLocal(CHAVE_SYNC_NC) || {}; m[chave] = partes; gravarLocal(CHAVE_SYNC_NC, m); }
// Gravação usada pela própria sincronização (não agenda outra). As da tela usam salvarNC (35-nc.js).
function gravarNCLocal(msg = '') {
  if (!gravarLocal(CHAVES.nc, S.nc)) avisar('Não foi possível gravar as não conformidades neste navegador. Exporte a planilha para não perder o trabalho.', 'err');
  else if (msg) avisar(msg, 'ok');
  atualizarNavNC();
}
async function dirNCSync(chave, criar = true) {
  const dC = await dirCompetencia(chave, criar); if (!dC) return null;
  const d = await subpasta(dC, PASTA_NC, criar); if (d) SYN.local = `${dC.name}\\${d.name}`;
  return d;
}
const SINC_NC = criarSincronizacao({
  id: 'nc', rotulo: 'NCs', nomePainel: 'Não conformidades', idBarra: 'ncSync', arquivo: ARQ_NC_SYNC, schema: SCHEMA_NC_SYNC, nomeArquivo: 'a base de não conformidades',
  telas: ['#nc'], porCompetencia: true, extras: { local: '' },
  pode: () => !!S.nc,
  pasta: dirNCSync, local: () => SYN.local || `${nomePastaMes(S.comp)}\\${PASTA_NC.nome}`,
  dadosDoArquivo: d => ({ itens: d.itens || [], dispensados: d.dispensados || [] }),
  ler: chave => partesNCSync(S.nc, chave), base: baseNCSync,
  mesclar: (local, remoto, base) => { const r = mesclarNC(local, remoto, base); return { dados: r.partes, conflitos: r.conflitos }; },
  aplicarEscolhas: aplicarEscolhasNC, resumo: resumoValorNC, texto: p => JSON.stringify(p),
  vazio: p => !p.itens.length && !p.dispensados.length,
  tituloConflito: n => `${n} NC(s) alteradas pelos dois`, textoConflitoBarra: n => `${n} NC(s) alteradas pelos dois para escolher`,
  textoOk: 'NCs sincronizadas', textoOff: 'dividir as NCs com a outra pessoa',
  aplicar(partes, { local, remoto, autor, chave }) {
    const novas = partes.itens.filter(x => !local.itens.some(y => y.id === x.id)).length;
    aplicarPartesNC(S.nc, chave, partes); S.ncDispensados = new Set((S.nc.dispensados || []).map(d => d.chave)); gravarNCLocal();
    if (novas && remoto) avisar(`${novas} NC(s) chegaram pela pasta (${autor}).`, 'ok');
  },
  redesenhar: () => RENDER.nc(),
  // 30/12/2026: nomes das situações e naturezas (cadastráveis) vão junto, para quem só lê o arquivo (Central de Faturamento).
  // base = a situação do app com que a cadastrada funciona. Não entram na mescla.
  paraArquivo: (partes, chave) => ({ competencia: chave, ...partes, situacoes: Object.entries(SITUACAO_NC).map(([id, nome]) => ({ id, nome, base: sitBaseNC(id) })), naturezas: NATUREZAS_NC.map(({ id, nome }) => ({ id, nome })) }),
  gravarBase: gravarBaseNCSync
});
const SYN = SINC_NC.estado;
const sincronizarNC = opc => SINC_NC.sincronizar(opc), checarNCPasta = () => SINC_NC.checar();
const barraNC = () => SINC_NC.barra(), ligarBarraNC = () => SINC_NC.ligarBarra(), atualizarBarraNC = () => SINC_NC.atualizarBarra();
