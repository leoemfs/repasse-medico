/* ============================================================
 * Núcleo comum da sincronização pela pasta da rede (padrão único, pedido de 23/12/2026 — docs/padrao-sincronizacao.md).
 * criarSincronizacao(spec) faz uma vez só o que antes era repetido em cada base:
 *   gravação segura (confere a data antes, relê depois, até 3 tentativas), conferência leve pela data do arquivo,
 *   gatilhos (ao abrir a tela, relógio, botão), estados com os mesmos nomes e textos, barra e diálogo de conflito.
 * Cada base passa só o que é dela (a mescla continua no motor, src/engine/):
 *   { id, rotulo, idBarra, arquivo (nome ou chave → nome), schema, porCompetencia, telas, pasta(chave, criar), local(),
 *     dadosDoArquivo(d), validarArquivo?(d, chave), ler(chave), base(chave), mesclar(local, remoto, base) → { dados, conflitos },
 *     aplicarEscolhas(dados, conflitos, escolhas), resumo(valor), texto(dados), aplicar(dados, ctx), paraArquivo(dados, chave),
 *     gravarBase(chave, dados), vazio?(dados), antes?(opc), juntar?(ctx), depoisDaMescla?(dados, ctx), depois?(dados), redesenhar(),
 *     tituloConflito(n), textoConflitoBarra(n), quemNoConflito?, textoOk, textoOff, extras? }
 * Opcionais para as bases com jeito próprio (Fluxo e Conferências, parte 2):
 *   estado (objeto de estado já existente), aceitaLegado (vale também na pasta antiga do Fluxo), dialogoConflito(conflitos, remoto),
 *   barraPropria: { barra(), atualizar() } (barra com botões próprios), aoAbrirTela: false (não confere ao abrir a tela),
 *   automatica: false (fica fora do relógio de 30 s: só pelo botão). ler, aplicar, gravarBase e os ganchos podem ser assíncronos.
 * Estados (iguais em todas): off · ok · permissao · conflito · juntar · erro (+ «sincronizando» enquanto ocupado).
 * ============================================================ */
// Mesmo conteúdo, ainda que em outra ordem? Compara o texto; só quando difere, compara a forma ordenada (caminho raro).
function formaOrdenadaSync(x) {
  if (Array.isArray(x)) return x.map(formaOrdenadaSync).map(v => [JSON.stringify(v), v]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).map(p => p[1]);
  if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).sort().map(k => [k, formaOrdenadaSync(x[k])]));
  return x;
}
const mesmoConteudoSync = (a, b) => a === b || (!!a && !!b && JSON.stringify(formaOrdenadaSync(JSON.parse(a))) === JSON.stringify(formaOrdenadaSync(JSON.parse(b))));
const SINC = {};   // id → sincronização (registro usado pelo relógio, pelo «Sincronizar tudo» e pelo agendamento)
function criarSincronizacao(spec) {
  const padrao = { status: 'off', erro: '', lm: 0, meta: null, ocupado: false, pendente: false, conferidoEm: 0, conflitos: 0, comp: '', baseTxt: {}, ...(spec.extras || {}) };
  const E = spec.estado ? Object.assign(spec.estado, Object.fromEntries(Object.entries(padrao).filter(([k]) => !(k in spec.estado)))) : padrao;
  const conectada = () => !!SY.handle && (spec.aceitaLegado || !SY.legado);
  const arq = chave => typeof spec.arquivo === 'function' ? spec.arquivo(chave) : spec.arquivo;
  const quando = iso => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const chaveAtual = () => spec.porCompetencia ? S.comp : '';

  async function lerArquivo(dir, chave) {
    if (!dir) return { remoto: null, lm: 0 };
    try {
      const f = await (await dir.getFileHandle(arq(chave))).getFile(), d = JSON.parse(await f.text());
      if (d.schema !== spec.schema) throw new Error(`${arq(chave)} não é ${spec.nomeArquivo}`);
      spec.validarArquivo?.(d, chave);
      return { remoto: d, lm: f.lastModified };
    } catch (e) { if (e.name !== 'NotFoundError') throw e; return { remoto: null, lm: 0 }; }
  }
  // Grava e confere: se a outra pessoa gravou no meio (data mudou) ou o texto não confere, devolve null (mescla de novo).
  async function gravarSeguro(dir, chave, lm, texto) {
    const fh = await dir.getFileHandle(arq(chave), { create: true });
    if (lm && (await fh.getFile()).lastModified !== lm) return null;
    const w = await fh.createWritable(); await w.write(texto); await w.close();
    const gravado = await fh.getFile(); if (await gravado.text() !== texto) return null;
    return gravado.lastModified;
  }
  async function escolherConflitos(conflitos, remoto, base) {
    const quem = remoto?.atualizadoPor || 'outra pessoa', deQuem = spec.quemNoConflito ? `A de ${esc(quem)}` : 'A da pasta';
    const r = await dialogo(spec.tituloConflito(conflitos.length), `<p class="small">Você e ${esc(quem)} mudaram os mesmos itens${base ? ' desde a última sincronização' : ' (primeira sincronização ou backup restaurado)'}. Escolha qual versão fica em cada um; nada é trocado sem a sua escolha e o histórico das duas é guardado.</p>
      ${conflitos.map((x, i) => `<div class="sy-conf"><b>${esc(x.rotulo)}</b><label class="small"><input type="radio" name="c${i}" value="local" checked> A minha: ${esc(spec.resumo(x.local))}</label><label class="small"><input type="radio" name="c${i}" value="remoto"> ${deQuem}: ${esc(spec.resumo(x.remoto))}</label></div>`).join('')}`,
      [['', 'Decidir depois', 'sec'], ['ok', 'Aplicar escolhas']]);
    return r.botao === 'ok' ? conflitos.map((x, i) => r.campos[`c${i}`] === 'remoto' ? 'remoto' : 'local') : null;
  }

  async function sincronizar({ interativo = false } = {}) {
    if (!conectada()) { E.status = 'off'; return; }
    if (spec.pode && !spec.pode()) return;
    if (E.ocupado) { E.pendente = true; return; }
    if (!(await temPermissaoPasta(interativo))) { E.status = 'permissao'; atualizarBarra(); return; }
    if (spec.antes && (await spec.antes({ interativo })) === false) { atualizarBarra(); return; }
    const chave = chaveAtual(); E.ocupado = true; atualizarBarra();
    try {
      for (let t = 0; t < 3; t++) {
        let dir = await spec.pasta(chave, false);   // a pasta só é criada quando houver o que gravar
        const { remoto, lm } = await lerArquivo(dir, chave);
        const local = await spec.ler(chave), base = spec.base(chave), remDados = remoto ? spec.dadosDoArquivo(remoto) : null;
        let { dados, conflitos } = spec.mesclar(local, remDados, base);
        // Primeira vez com as duas bases (só quem declara «juntar»): mostra o resultado antes de juntar.
        if (spec.juntar && !base && remoto && (await spec.juntar({ local, remoto: remDados, autor: remoto.atualizadoPor, dados, conflitos, interativo })) === false) { E.status = 'juntar'; return; }
        if (conflitos.length) {
          if (!interativo && !spec.telas.includes(location.hash)) { E.status = 'conflito'; E.conflitos = conflitos.length; return; }
          const escolhas = spec.dialogoConflito ? await spec.dialogoConflito(conflitos, remoto) : await escolherConflitos(conflitos, remoto, base);
          if (!escolhas) { E.status = 'conflito'; E.conflitos = conflitos.length; return; }
          dados = spec.aplicarEscolhas(dados, conflitos, escolhas);
        }
        await spec.depoisDaMescla?.(dados, { local, remoto, chave });
        // Cada base vira texto uma vez só por tentativa. Mesmo conteúdo em outra ordem não conta como mudança
        // (antes, os dois navegadores regravavam a pasta a cada 30 s só porque a ordem dos itens era diferente).
        const txt = spec.texto(dados);
        if (!mesmoConteudoSync(txt, spec.texto(local))) {
          await spec.aplicar(dados, { local, base, remoto, autor: remoto?.atualizadoPor || 'outra pessoa', chave });
          if (spec.telas.includes(location.hash)) spec.redesenhar();
        }
        if (!(remoto && mesmoConteudoSync(spec.texto(remDados), txt)) && (remoto || !spec.vazio?.(dados))) {
          dir = dir || await spec.pasta(chave, true);
          const meta = { atualizadoEm: agoraISO(), atualizadoPor: S.operador || '' };
          const texto = JSON.stringify({ schema: spec.schema, versaoSchema: 1, motor: MOTOR_VERSAO, ...meta, ...spec.paraArquivo(dados, chave) });
          const novoLm = await gravarSeguro(dir, chave, lm, texto); if (novoLm === null) continue;
          E.lm = novoLm; E.meta = meta;
        } else { E.lm = lm; E.meta = remoto ? { atualizadoEm: remoto.atualizadoEm, atualizadoPor: remoto.atualizadoPor } : E.meta; }
        // A base da última sincronização (no navegador) só é regravada quando mudou.
        if (E.baseTxt[chave] !== txt) { await spec.gravarBase(chave, dados); E.baseTxt[chave] = txt; }
        Object.assign(E, { status: 'ok', erro: '', conflitos: 0, conferidoEm: Date.now(), comp: chave });
        spec.depois?.(dados);
        return;
      }
      E.status = 'erro'; E.erro = 'o arquivo da pasta mudou durante a gravação; tente de novo';
    } catch (e) { E.status = 'erro'; E.erro = e.message || String(e); }
    finally { E.ocupado = false; atualizarBarra(); atualizarPainelSync(); if (E.pendente) { E.pendente = false; setTimeout(() => sincronizar(), 50); } }
  }
  // Conferência leve (relógio de 30 s e abrir a tela com tudo em dia): só lê a data do arquivo.
  async function checar() {
    if (!conectada() || E.ocupado || E.status === 'permissao') return;
    if (spec.pode && !spec.pode()) return;
    spec.antesDeChecar?.();
    if (spec.porCompetencia && E.comp !== S.comp) return sincronizar();
    try {
      const d = await spec.pasta(chaveAtual(), false);
      if (!d) { if (!spec.vazio?.(await spec.ler(chaveAtual()))) sincronizar(); return; }
      const f = await (await d.getFileHandle(arq(chaveAtual()))).getFile(); if (f.lastModified !== E.lm) sincronizar();
    } catch (e) { if (e.name === 'NotFoundError' && !spec.vazio?.(await spec.ler(chaveAtual()))) sincronizar(); }
  }

  // Barra: o mesmo componente e os mesmos textos em todas as telas.
  function textoEstado() {
    if (E.ocupado) return 'Sincronizando…';
    return ({ ok: spec.textoOk, permissao: 'Acesso à pasta precisa ser liberado', erro: `Sem acesso à pasta — mudanças guardadas neste navegador (${esc(E.erro)})`,
      conflito: spec.textoConflitoBarra(E.conflitos), juntar: 'Falta juntar a sua base com a da pasta', off: 'Conectando…', ...(spec.textosExtras || {}) })[E.status] || E.status;
  }
  const BOTAO = { conflito: 'Resolver', permissao: 'Liberar acesso', juntar: 'Juntar agora…' };
  function barra() {
    if (spec.barraPropria) return spec.barraPropria.barra();
    if (!conectada()) return `<div class="sy-barra off" id="${spec.idBarra}"><span class="sy-dot"></span><b>${spec.rotulo} só neste navegador.</b><span class="muted">Conecte a pasta raiz do aplicativo (Configurações → Pastas e sincronização) para ${spec.textoOff}.</span></div>`;
    const cls = E.status === 'ok' ? 'ok' : 'warn', ult = E.meta?.atualizadoEm ? ` · última mudança de <b>${esc(E.meta.atualizadoPor || '—')}</b> em ${quando(E.meta.atualizadoEm)}` : '';
    return `<div class="sy-barra ${cls}" id="${spec.idBarra}"><span class="sy-dot"></span><b>${textoEstado()}</b> <code>${esc(SY.handle.name)}\\${esc(spec.local())}\\${arq(chaveAtual())}</code><span class="muted">${ult}</span><span class="sy-esp"></span><button class="${cls === 'ok' ? 'sec ' : ''}mini" data-sync-agora="${spec.id}">${BOTAO[E.status] || 'Sincronizar agora'}</button></div>`;
  }
  function ligarBarra() { document.querySelectorAll(`#${spec.idBarra} [data-sync-agora]`).forEach(b => b.onclick = () => sincronizar({ interativo: true })); }
  function atualizarBarra() { if (spec.barraPropria) return spec.barraPropria.atualizar(); const b = $(spec.idBarra); if (!b) return; b.outerHTML = barra(); ligarBarra(); }
  // Mostra a barra no topo da página da tela (uma vez só).
  function mostrarBarra(idPagina) { const pg = $(idPagina); if (pg && !$(spec.idBarra)) { pg.insertAdjacentHTML('afterbegin', barra()); spec.barraPropria ? spec.barraPropria.atualizar() : ligarBarra(); } }

  // Ao abrir a tela da base: com tudo em dia, só confere a data; com pendência (conflito, juntar, erro), sincroniza com diálogo.
  if (spec.aoAbrirTela !== false) window.addEventListener('hashchange', () => {
    if (!spec.telas.includes(location.hash) || !conectada() || E.status === 'permissao') return;
    if (E.status === 'ok' || (spec.estadosLeves || []).includes(E.status)) checar(); else sincronizar({ interativo: true });
  });

  // A base inteira vai ser trocada (backup, desfazer): a próxima sincronização regrava a base guardada no navegador.
  const esquecerBase = () => { E.baseTxt = {}; };
  // Linha da base no painel único do Início (mesma informação da barra).
  function resumo() {
    return { id: spec.id, nome: spec.nomePainel || spec.rotulo, ok: E.status === 'ok' && !E.ocupado, texto: textoEstado() + (spec.automatica === false && !E.ocupado ? ' · só pelo botão' : ''),
      quem: E.meta?.atualizadoPor || '', quando: E.meta?.atualizadoEm ? quando(E.meta.atualizadoEm) : '', arquivo: `${spec.local() ? spec.local() + '\\' : ''}${arq(chaveAtual())}`,
      botao: BOTAO[E.status] || spec.rotuloBotao || 'Sincronizar agora', pendente: ['conflito', 'juntar', 'erro', 'edicao'].includes(E.status), conferidoEm: E.conferidoEm || 0 };
  }
  const sinc = { id: spec.id, rotulo: spec.rotulo, estado: E, resumo, sincronizar, checar, barra, ligarBarra, atualizarBarra, mostrarBarra, esquecerBase, automatica: spec.automatica !== false };
  SINC[spec.id] = sinc;
  return sinc;
}
