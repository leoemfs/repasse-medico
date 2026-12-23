/* ============================================================
 * v3.0 — Configuração compartilhada pela pasta raiz (01 - Sistema › Configurações compartilhadas › configuracao.json).
 * No núcleo comum desde a alpha.97 (27s-sync-nucleo.js): mescla de três vias com a última versão sincronizada,
 * conferência do que ficou gravado e escolha explícita quando os dois mudaram o mesmo item. Preferências individuais
 * (operador, tema, cor, menu) não vão para a pasta.
 * ============================================================ */
PASTAS_RAIZ.cfg = { nome: 'Configuração compartilhada', re: /^CONFIGURACAO/ };
const ARQ_CFG = 'configuracao.json';
const dirCfg = (criar = true) => dirSistema('cfg', criar);   // 01 - Sistema › Configurações compartilhadas (ou a pasta antiga da raiz)
const cfgGravadaLocal = () => lerLocal(CHAVES.cfg);
const cfgSemSalvar = () => { try { return JSON.stringify(S.cfg) !== JSON.stringify(cfgGravadaLocal()); } catch (e) { return false; } };
const textoCfg = c => JSON.stringify({ ...c, revisao: 0, atualizadoEm: '' });
const TELAS_CFG = ['#configuracoes', '#bases'];
const SINC_CFG = criarSincronizacao({
  id: 'cfg', rotulo: 'Configuração', idBarra: 'cfgSync', arquivo: ARQ_CFG, schema: SCHEMA_CFG_SYNC, nomeArquivo: 'a configuração compartilhada',
  telas: TELAS_CFG, quemNoConflito: true, estadosLeves: ['edicao'],
  pasta: (chave, criar) => dirCfg(criar), local: () => localSistema('cfg'),
  validarArquivo(d) {
    if (!d.cfg) throw new Error(`${ARQ_CFG} não é a configuração compartilhada`);
    const erros = validarConfig(d.cfg); if (erros.length) throw new Error(`${ARQ_CFG} inválido: ${erros.slice(0, 3).join('; ')}`);
  },
  dadosDoArquivo: d => d.cfg, ler: () => cfgGravadaLocal() || S.cfg, base: () => lerLocal(CHAVES.cfgSyncBase),
  mesclar: (local, remoto, base) => { const r = mesclarCfg(local, remoto, base); return { dados: r.cfg, conflitos: r.conflitos }; },
  aplicarEscolhas: aplicarEscolhasCfg, resumo: resumoValorCfg, texto: textoCfg,
  tituloConflito: n => `${n} item(ns) da configuração mudados pelos dois`, textoConflitoBarra: n => `${n} item(ns) da configuração mudados pelos dois para escolher`,
  textoOk: 'Configuração sincronizada', textoOff: 'dividir unidades, prestadores, aliases e regras com a outra pessoa',
  textosExtras: { edicao: 'Configuração com alterações não salvas (sincroniza ao salvar)' },
  // Edição em andamento nas Bases (S.cfg diferente do que está gravado): não mistura com a versão da pasta.
  async antes({ interativo }) {
    if (!cfgSemSalvar()) return true;
    if (!interativo || !await confirmar('Alterações não salvas', 'A configuração tem alterações que ainda não foram salvas. Salvar agora e sincronizar com a pasta?', 'Salvar e sincronizar')) { SYC.status = 'edicao'; return false; }
    gravarCfgLocal('Configuração salva.');
    return true;
  },
  antesDeChecar() { if (SYC.status === 'edicao' && !cfgSemSalvar()) SYC.status = 'ok'; },
  depoisDaMescla(cfg) {
    migrarConfig(cfg);
    const erros = validarConfig(cfg); if (erros.length) throw new Error(`a mescla não passou na validação (${erros.slice(0, 3).join('; ')}); nada foi gravado`);
  },
  aplicar(cfg, { local, base, remoto, autor }) {
    if (!base) backupAntesDeSubstituirSemReset(CHAVES.cfgAnterior, local);
    S.cfg = cfg; gravarLocal(CHAVES.cfg, S.cfg); aplicarPastasConfig?.(); aplicarRegrasConfig(S.cfg);
    if (remoto) avisar(`Configuração atualizada com as mudanças de ${autor} (pasta compartilhada).`, 'ok');
  },
  redesenhar: () => RENDER[location.hash.slice(1)](),
  paraArquivo: () => ({ cfg: S.cfg }),
  gravarBase: () => gravarLocal(CHAVES.cfgSyncBase, S.cfg)
});
const SYC = SINC_CFG.estado;
const sincronizarCfg = opc => SINC_CFG.sincronizar(opc), checarCfgPasta = () => SINC_CFG.checar();
const barraCfg = () => SINC_CFG.barra(), ligarBarraCfg = () => SINC_CFG.ligarBarra(), atualizarBarraCfg = () => SINC_CFG.atualizarBarra();
// Cópia de segurança sem apagar a base de sincronização (usada pela própria sincronização).
function backupAntesDeSubstituirSemReset(chave, valor) { gravarLocal(chave, { em: agoraISO(), valor }); }

/* ---------- Nomes das pastas: padronizados (v3.0.0-alpha.14) ----------
 * Antes os nomes das subpastas eram configuráveis (cfg.pastas). Com a estrutura padronizada, os nomes são fixos e
 * iguais para todos; cfg.pastas fica guardado, mas não é mais usado. */
function aplicarPastasConfig() { }

/* ---------- Onde gravar o que a ferramenta gera (estrutura padronizada, v3.0.0-alpha.14) ----------
 * Com a pasta raiz conectada e a opção ligada, o Excel também é gravado na pasta da competência (estrutura nova):
 *   NCs → 02 - Não conformidades · correção → 01 - Correção de prestador · conferência → 05 - Relatórios de repasse MV ›
 *   USG | IMG | Curitiba › unidade (ao lado do PDF) · planilha de controle do Fechamento → raiz da competência. Nunca substitui: se o nome já existe, grava com « (2)», « (3)»…
 * Sem pasta, sem permissão ou com erro, o arquivo é só baixado, como antes. */
// Nome que ainda não existe na pasta (nunca sobrescreve um arquivo): «nome.xlsx», «nome (2).xlsx»…
async function nomeLivre(d, nome) {
  const ext = (nome.match(/\.[^.]+$/) || [''])[0], base = nome.slice(0, nome.length - ext.length);
  for (let i = 1; i < 100; i++) { const n = i === 1 ? nome : `${base} (${i})${ext}`; try { await d.getFileHandle(n); } catch (e) { return n; } }
  return `${base} (${Date.now()})${ext}`;
}
const exportarNaPasta = () => !!SY.handle && !SY.legado && S.cfg?.parametros?.exportarNaPasta !== false;
// soPasta (planilha de controle do Fechamento, pedido de 14/12/2026): com a pasta conectada, grava só na pasta, sem
// baixar; só baixa se não houver pasta, acesso ou se a gravação falhar. A permissão deve ser pedida antes, no clique.
async function entregarArquivo(zipOuBlob, nome, destino = 'conf', chave = S.comp, sub = [], { soPasta = false } = {}) {
  // O arquivo é SEMPRE baixado. Com a pasta conectada e o acesso já liberado, também é gravado na pasta da competência.
  // (Pedir permissão aqui falhava: depois de gerar o Excel o Edge já não considera o clique, e a exportação parava sem aviso.)
  let blob;
  try { blob = zipOuBlob instanceof Blob ? zipOuBlob : await zipOuBlob.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' }); }
  catch (e) { avisar(`Não foi possível gerar o Excel (${e.message}).`, 'err'); return 'erro'; }
  const baixar = () => { if (soPasta) baixarBlob(blob, nome); };
  if (!soPasta) baixarBlob(blob, nome);
  if (!exportarNaPasta()) { baixar(); return 'download'; }
  try {
    if (!(await temPermissaoPasta(false))) { baixar(); avisar(`Excel baixado. Para gravar ${soPasta ? '' : 'também '}na pasta da competência, libere o acesso à pasta (Configurações → Pastas e sincronização).`, 'warn'); return 'download'; }
    const dC = await dirCompetenciaNova(chave, true), alvo = destino === 'raiz' ? null : { conf: pastaRelDe(chave), nc: PASTA_NC, corr: PASTA_CORR, conferidos: pastaPlanConfDe(chave) }[destino] || pastaRelDe(chave);
    let d = alvo ? await subpasta(dC, alvo, true) : dC; for (const p of sub) d = await subpasta(d, p, true);
    const livre = await nomeLivre(d, nome), fh = await d.getFileHandle(livre, { create: true });
    const w = await fh.createWritable(); await w.write(blob); await w.close();
    if ((await fh.getFile()).size !== blob.size) throw new Error('o arquivo gravado ficou com tamanho diferente');
    avisar(`Excel ${soPasta ? '' : 'baixado e '}gravado na pasta: ${textoCaminho([pastaAno(+chave.slice(0, 4)), dC.name, d === dC ? '' : alvo, ...sub].filter(Boolean))} › ${livre}`, 'ok');
    return 'pasta';
  } catch (e) { baixar(); avisar(`Excel baixado, mas não foi gravado na pasta (${e.message}).`, 'warn'); return 'download'; }
}
