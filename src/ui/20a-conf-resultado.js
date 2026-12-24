/* ============================================================
 * Conferência cruzada MV × Apolo — resultado: a tabela e as abas da conferência (desenharConferencia)
 * Parte do código da Conferência, dividido em 24/12/2026 (começa em 20-conferencia.js).
 * ============================================================ */
function desenharConferencia() {
  const { res, ctx, comparacao } = S.conf, c = $('cfRes'); if (!c) return;
  aplicarDecisoes(res, indiceDecisoesComp(ctx.chaveCompetencia));
  let aba = S.conf.aba || 'previa'; const chave = ctx.chaveCompetencia || S.comp, idxObs = indiceObservacoes(estadoCompetencia(S.compReg, chave).observacoes);
  const sx = situacaoExcluirMV(res, ctx, estadoCompetencia(S.compReg, chave).exclusoesMV); S.conf.excluir = sx;
  if (aba === 'excluir' && !sx.itens.length) aba = 'previa';
  const CZ = causasDaConferencia(res, S.eq.compostas || []), T = totaisPorClasse(res.linhas, classeDaLinhaConf);
  const corr = situacaoCorrecoesMV(res, ctx, S.nc.itens.filter(x => x.competencia === chave), estadoCompetencia(S.compReg, chave).decisoes, S.rodadas);
  const ret = retroativosDaConferencia(res, chave, S.nc.itens); S.conf.retro = ret;
  const nRetro = ret.semNC.length + ret.comNC.filter(y => y.nc.situacao !== 'regularizada').length;
  const alertasNC = corr.ncs.filter(x => x.situacao === 'continua').length + corr.resolvidos.filter(x => x.situacao === 'continua').length;
  const alertas = corr.ncs.filter(x => x.situacao === 'continua').length + corr.hm.filter(x => x.continua).length + (corr.excluir || []).filter(x => x.continua).length + corr.resolvidos.filter(x => x.situacao === 'continua').length;
  const ehSL = g => g.tipo === 'so-laudo' || g.tipo.startsWith('sl-'), nLote = CZ.grupos.filter(g => !ehSL(g)).reduce((t, g) => t + g.linhas.length, 0);
  const barra = T.total ? ORDEM_CLASSES.map(k => `<span class="cl-${k}" style="width:${T[k].valor / T.total * 100}%" title="${esc(CLASSES_FECH[k].nome)}: R$ ${fmtBR(T[k].valor)}"></span>`).join('') : '';
  const ordem = Object.keys(STATUS_CONF).sort((a, b) => STATUS_CONF[a].ordem - STATUS_CONF[b].ordem);
  const comV = res.linhas.filter(x => x.r), opc = (f, rot) => [...new Map(comV.map(x => [f(x), rot(x)])).entries()].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  // SOL-F41 (v3.0.0-alpha.13): dias de todas as linhas (MV e «Só no laudo»), título e médico do laudo, observação com/sem.
  const diasF = [...new Map(res.linhas.map(x => x.r?.data || x.l?.data).filter(Boolean).map(d => [isoDia(d), fmtData(d)])).entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const opcL = f => [...contar(res.linhas.filter(x => x.l && f(x.l)), x => f(x.l))].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  const tile = k => `<button class="tot-cl${S.conf.filtroClasse === k ? ' sel' : ''}" data-cl="${k}" title="${esc(CLASSES_FECH[k].def)} · ${CLASSES_FECH[k].entra ? 'entra no fechamento' : 'fora do fechamento'} · clique para filtrar"><span class="faixa cl-${k}"></span><small>${esc(CLASSES_FECH[k].nome)}</small><b>R$ ${fmtBR(T[k].valor)}</b><small>${T[k].n} linha(s)${k === 'pend' && T[k].n ? ' · fora até decidir' : ''}</small></button>`;
  // v3.0.0-alpha.20 (simplificação): filtros ativos viram etiquetas; os 8 filtros ficam na gaveta «Filtros».
  const fAtivos = [['fProc', 'Procedimento'], ['fData', 'Data'], ['fDataAte', 'até'], ['fConv', 'Convênio'], ['fTipoConv', 'Convênio ou particular'], ['fTit', 'Título'], ['fMed', 'Médico']].filter(([k]) => S.conf[k] && S.conf[k] !== '*');
  const nFiltros = fAtivos.length + (fObsAtual() ? 1 : 0);
  if (nFiltros) S.conf.verFiltros = true;
  const rotData = v => fmtData(new Date(v + 'T12:00:00'));
  const etiquetas = [...fAtivos.map(([k, t]) => `<button type="button" class="cf-etq" data-tirar="${k}" title="Tirar este filtro">${t}: ${esc(k.startsWith('fData') ? rotData(S.conf[k]) : k === 'fTipoConv' ? TIPO_CONV_NC[S.conf[k]] : S.conf[k])} ✕</button>`), ...(fObsAtual() ? [`<button type="button" class="cf-etq" data-tirar="fObs">${fObsAtual() === 'com' ? 'Com' : 'Sem'} observação ✕</button>`] : []), ...(S.conf.filtroClasse ? [`<button type="button" class="cf-etq" data-tirar="filtroClasse">Classe: ${esc(CLASSES_FECH[S.conf.filtroClasse].nome)} ✕</button>`] : [])].join('');
  const secao = (k, html) => `<section class="cf-sec" data-cfsec="${k}"${aba === k ? '' : ' hidden'} role="tabpanel" aria-labelledby="cfAba-${k}">${html}</section>`;
  c.innerHTML = `${cartaoSeparacaoPdf(ctx)}<div class="card cf-frase"><div class="cf-res-topo"><div class="cf-res-tit"><h2>${esc(ctx.relatorio.cab.prestadorCod)} - ${esc(ctx.relatorio.cab.prestadorNome)} · ${esc(ctx.unidadeNome)} <span class="muted small">rodada ${esc(ctx.rodadaId)}</span></h2>
      <div class="tot-cl pagar"><small>PARA PAGAMENTO (Devido + Aceito)</small><b>R$ ${fmtBR(T.pagar)}</b><small>de R$ ${fmtBR(T.total)} no relatório do MV</small></div></div>
      <div class="cf-cls">${ORDEM_CLASSES.map(tile).join('')}</div></div>
    <div class="cf-barra cf-barra-cl">${barra}</div>
    <p class="small" style="margin:6px 0">${CZ.conferidas} de ${CZ.totalMV} linhas do MV conferidas${CZ.ressalvasDecididas ? ' (contando as já decididas)' : ''} · ${CZ.totalMV ? Math.round(CZ.conferidas / CZ.totalMV * 100) : 0}%. ${CZ.faltam ? `Faltam <b>${CZ.faltam} decisão(ões)</b>${nLote ? `: ${CZ.grupos.filter(g => !ehSL(g)).length} resolvem ${nLote} linha(s) de uma vez` : ''}.` : 'Nada falta decidir: é só registrar o aceite.'}${alertas ? ` <b style="color:var(--err)">${alertas} item(ns) que deviam ter saído do MV continuam no relatório.</b>` : ''}${nRetro ? ` <b style="color:var(--warn)">${nRetro} procedimento(s) de ${esc(ret.mes)} (mês anterior) para conferir com as NCs: veja «NCs e correções no MV».</b>` : ''} <span class="muted">Clique numa classe para filtrar.</span></p>
    ${ehUnidadeV3(S.cfg, ctx.unidadeCod) ? cartaoAvisosV3(avisosConferenciaV3(res)) : cartaoPctUSGConf(ctx, res)}${avisoContratoConf(ctx)}</div>
    <div class="cf-abas-linha" id="cfAbas"><nav class="cf-abas" role="tablist" aria-label="Áreas da conferência">${ABAS_CONF.filter(([k]) => k !== 'excluir' || sx.itens.length).map(([k, t]) => { const n = k === 'decidir' ? CZ.faltam : k === 'nc' ? alertasNC + nRetro : k === 'excluir' ? sx.n.pedir : 0; return `<button role="tab" id="cfAba-${k}" data-cfaba="${k}" aria-selected="${aba === k}" class="${aba === k ? 'on' : ''}">${t}${n ? `<span class="n${k === 'nc' || k === 'excluir' ? ' alerta' : ''}"${k === 'excluir' ? ' title="ainda falta pedir"' : ''}>${n}</span>` : ''}</button>`; }).join('')}</nav>
      <div class="acoes cf-acoes">${botaoReconferir(ctx)}
      <details class="cf-menu"><summary class="sec">Mais ações ▾</summary><div class="cf-menu-itens"><button class="sec" id="cfVerTodas">Ver todas as linhas</button><button class="sec" id="cfExcel" data-cfexcel>Exportar Excel</button><button class="sec" id="cfMVExtraido" title="O PDF do MV como foi lido, sem a conferência (veio do Início em 23/12/2026)">Exportar o PDF lido (Excel)</button></div></details>
      ${ctx.pbiResumo ? cartaoPbiAlternante(ctx) : ''}</div></div>
    ${secao('previa', `<div class="card"><h2 class="sr-only">Linhas do relatório</h2>
      <div class="cf-rapido"><input type="search" id="cfBusca" aria-label="Buscar" placeholder="Buscar paciente, código, título ou médico…" value="${esc(S.conf.busca)}">
        <label class="small cf-sofalta"><input type="checkbox" id="cfSoFalta"${S.conf.soFalta !== false ? ' checked' : ''}> só o que falta decidir</label>
        <label class="small cf-ordem" for="cfOrdem">Ordenar por <select id="cfOrdem">${opcoes(Object.entries(ORDENS_CONF), ordemConf().k)}</select></label>
        <div class="marcadores" style="margin:0">${ordem.filter(k => res.porStatus[k].n).map(k => `<button class="marc st-chip${S.conf.filtroStatus.has(k) ? ' sel' : ''}" data-st="${k}" title="Situação: ${esc(STATUS_CONF[k].nome)}${res.porStatus[k].vlRepasse ? ` · R$ ${fmtBR(res.porStatus[k].vlRepasse)}` : ''}">${esc(STATUS_CONF[k].nome)} · ${res.porStatus[k].n}</button>`).join('')}${Object.entries(res.porDecisao || {}).filter(([, n]) => n).map(([k, n]) => `<button class="marc dec-${k}${S.conf.filtroMarc.has('dec-' + k) ? ' sel' : ''}" data-m="dec-${k}">${esc(TIPOS_DECISAO[k])} · ${n}</button>`).join('')}${Object.entries(res.porMarcador).filter(([, n]) => n).map(([k, n]) => `<button class="marc${S.conf.filtroMarc.has(k) ? ' sel' : ''}" data-m="${k}">${esc(MARCADORES[k])} · ${n}</button>`).join('')}</div>
        <span class="sy-esp"></span><details class="cf-menu cf-cols"><summary class="sec mini">Colunas ▾</summary><div class="cf-menu-itens"><label class="small"><input type="checkbox" id="cfColConv"${colConvConf() ? ' checked' : ''}> Convênio</label><label class="small"><input type="checkbox" id="cfColPct"${colPctConf() ? ' checked' : ''}> % de repasse (USG) e Vl Total</label><span class="small muted">Fica lembrado neste navegador.</span></div></details><button type="button" class="sec mini" id="cfFiltrosBt" aria-expanded="${!!S.conf.verFiltros}" aria-controls="cfGaveta">Filtros${nFiltros ? ` (${nFiltros})` : ''}</button></div>
      ${etiquetas ? `<div class="cf-etqs">${etiquetas}</div>` : ''}
      <div class="cf-filtros cf-gaveta" id="cfGaveta"${S.conf.verFiltros ? '' : ' hidden'}>
        <label class="campo">Procedimento<select id="cfFProc"><option value="*">Todos</option>${opc(x => x.r.codigo, x => `${x.r.codigo} · ${x.r.procDesc}`).map(([v, t]) => `<option value="${esc(v)}"${S.conf.fProc === v ? ' selected' : ''}>${esc(t)} (${comV.filter(x => x.r.codigo === v).length})</option>`).join('')}</select></label>
        <label class="campo">Data${S.conf.fDataAte && S.conf.fDataAte !== '*' ? ' (de)' : ''}<select id="cfFData"><option value="*">${S.conf.fDataAte && S.conf.fDataAte !== '*' ? 'Desde o início' : 'Todas'}</option>${diasF.map(([v, t]) => `<option value="${esc(v)}"${S.conf.fData === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <label class="campo">até<select id="cfFDataAte" aria-label="Data até"><option value="*">—</option>${diasF.map(([v, t]) => `<option value="${esc(v)}"${S.conf.fDataAte === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <label class="campo">Convênio ou particular<select id="cfFTipoConv"><option value="*">Todos</option>${Object.entries(TIPO_CONV_NC).map(([v, t]) => `<option value="${v}"${S.conf.fTipoConv === v ? ' selected' : ''}>${esc(t.replace(/ \(.*\)/, ''))} (${res.linhas.filter(x => tipoConvenioDoNome(S.cfg, convenioDaLinhaConf(x)) === v).length})</option>`).join('')}</select></label>
        <label class="campo">Convênio<select id="cfFConv"><option value="*">Todos</option>${[...new Set(res.linhas.map(convenioDaLinhaConf).filter(Boolean))].sort().map(v => [v, v]).map(([v, t]) => `<option value="${esc(v)}"${S.conf.fConv === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <label class="campo">Título do laudo<select id="cfFTit"><option value="*">Todos</option>${opcL(l => l.titulo).map(([v, n]) => `<option value="${esc(v)}"${S.conf.fTit === v ? ' selected' : ''}>${esc(v)} (${n})</option>`).join('')}</select></label>
        <label class="campo">Médico do laudo<select id="cfFMed"><option value="*">Todos</option>${opcL(l => l.medico).map(([v, n]) => `<option value="${esc(v)}"${S.conf.fMed === v ? ' selected' : ''}>${esc(v)} (${n})</option>`).join('')}</select></label>
        <label class="campo">Observação<select id="cfFObs">${opcoes([['', 'Todas'], ['com', 'Com observação'], ['sem', 'Sem observação']], fObsAtual())}</select></label></div>
      <div class="cf-selinfo small" id="cfSelInfo"></div>
      ${S.conf.filtroLinhas ? `<div class="cf-fl small"><b>Mostrando as ${S.conf.filtroLinhas.idx.length} linha(s) de:</b> ${esc(S.conf.filtroLinhas.titulo)} <button class="sec mini" id="cfFlLimpar">Mostrar todas</button></div>` : ''}
      <div id="cfTab" style="margin-top:10px"></div></div>`)}
    ${secao('decidir', CZ.faltam ? cartaoCausas(CZ, res) : '<div class="card"><h2>Decisões</h2><p class="muted">Nada falta decidir neste relatório.</p></div>')}
    ${sx.itens.length ? secao('excluir', cartaoExcluirMV(sx)) : ''}
    ${secao('nc', cartaoRetroativos(ret) + cartaoCorrecoesMV(corr) + (ctx.fonteNC ? cartaoCandidatosNC(ctx.fonteNC) : ''))}
    ${secao('aceite', `<div class="card cf-aceite-card">${quadroAceite(corr)}</div>`)}
    ${secao('detalhes', `${cartaoHistoricoRelatorio(ctx)}<div class="card"><h2>Detalhes da rodada</h2>
      <dl class="kv"><dt>Relatório</dt><dd>${esc(ctx.relatorio.cab.prestadorCod)} - ${esc(ctx.relatorio.cab.prestadorNome)} · repasse ${esc(textoRepasses(ctx.relatorio.cab))}</dd>
      <dt>Unidade</dt><dd>${esc(ctx.unidadeNome)}</dd><dt>Médico(s) no escopo</dt><dd>${esc(ctx.medicosNomes || 'Todos os médicos')}</dd>
      <dt>Período de produção</dt><dd>${res.periodo ? `${fmtData(res.periodo[0])} a ${fmtData(res.periodo[1])}` : '—'} · modalidades ${esc(res.modalidades.join(', ') || '—')}</dd>
      <dt>Volume</dt><dd>${res.nMV} linhas do MV (${res.nProcedimentos} procedimentos) · ${res.nLaudosEscopo} laudos no escopo · ${res.nPares} pares</dd>
      <dt>Equivalências</dt><dd>${res.eqValidadas} validadas (revisão ${res.eqRevisao})${res.eqValidadas ? '' : ' — <span style="color:var(--warn)">nenhuma validada: nada pode ser confirmado</span>'}</dd></dl>
      ${comparacao ? resumoComparacao(comparacao) : ''}</div>
      <div class="card"><h2>Equivalências desta rodada</h2><div id="cfEq"></div></div>`)}`;
  ligarCartaoCandidatosNC(c);
  ligarPbiAlternante();
  ligarSeparacaoPdf(c);
  c.querySelectorAll('[data-cfaba]').forEach(b => b.onclick = () => irAbaConf(b.dataset.cfaba));
  c.querySelectorAll('[data-cl]').forEach(b => b.onclick = () => { S.conf.filtroClasse = S.conf.filtroClasse === b.dataset.cl ? null : b.dataset.cl; if (S.conf.filtroClasse) S.conf.soFalta = false; desenharConferencia(); });
  c.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const s = S.conf.filtroStatus; s.has(b.dataset.st) ? s.delete(b.dataset.st) : s.add(b.dataset.st); desenharConferencia(); });
  c.querySelectorAll('[data-tirar]').forEach(b => b.onclick = () => { const k = b.dataset.tirar; S.conf[k] = k === 'fObs' ? '' : k === 'filtroClasse' ? null : '*'; desenharConferencia(); });
  $('cfFiltrosBt').onclick = () => { S.conf.verFiltros = !S.conf.verFiltros; $('cfGaveta').hidden = !S.conf.verFiltros; $('cfFiltrosBt').setAttribute('aria-expanded', String(S.conf.verFiltros)); };
  c.querySelectorAll('[data-m-v3]').forEach(b => b.onclick = () => { S.conf.filtroMarc = new Set([b.dataset.mV3]); S.conf.soFalta = false; S.conf.aba = 'previa'; desenharConferencia(); $('cfTab')?.scrollIntoView({ block: 'start' }); });
  c.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const s = S.conf.filtroMarc; s.has(b.dataset.m) ? s.delete(b.dataset.m) : s.add(b.dataset.m); desenharConferencia(); });
  // Os dois botões de Excel (topo e tabela) exportam tudo; «só o filtrado» fica na faixa do filtro. Com «Processando…» (P1).
  c.querySelectorAll('[data-cfexcel]').forEach(bt => bt.onclick = () => exportarExcelConf(bt, res, ctx));
  ligarReconferir(c);
  // «Mais ações ▾» e «Colunas ▾» (11/12/2026): fecham ao escolher um item ou ao clicar fora.
  c.querySelectorAll('.cf-menu-itens button').forEach(b => b.addEventListener('click', () => b.closest('details').open = false));
  $('cfColPct').onchange = e => { guardarColPctConf(e.target.checked); desenharConferencia(); };
  $('cfColConv').onchange = e => { guardarColConvConf(e.target.checked); desenharConferencia(); };
  if ($('cfMVExtraido')) $('cfMVExtraido').onclick = () => { const x = S.relatorios.find(y => y.id === S.conf?.ctx?.relId); if (!x) return avisar('O PDF deste relatório não está carregado nesta sessão.', 'warn'); baixarZip(xlsxExtracao(x.rel), `MV_extraido_${nomeSeguro(x.rel.cab.prestadorNome)}_${x.rel.cab.repasse}.xlsx`); };
  $('cfVerTodas').onclick = () => { Object.assign(S.conf, { soFalta: false, filtroLinhas: null, filtroClasse: null, aba: 'previa' }); desenharConferencia(); $('cfTab')?.scrollIntoView({ block: 'start' }); };
  if ($('cfFlLimpar')) $('cfFlLimpar').onclick = () => { S.conf.filtroLinhas = null; desenharConferencia(); };
  ligarCausas(c, CZ, res, ctx);
  ligarQuadroAceite();
  // Um dia, ou de… até… (só «até»: desde o início).
  const naFaixaDeData = d => { const de = S.conf.fData && S.conf.fData !== '*' ? S.conf.fData : '', ate = S.conf.fDataAte && S.conf.fDataAte !== '*' ? S.conf.fDataAte : '';
    if (!de && !ate) return true; if (!ate) return d === de; return (!de || d >= de) && d <= ate; };
  const filtrarSemOrdem = () => {
    const q = norm(S.conf.busca);
    const fl = S.conf.filtroLinhas ? new Set(S.conf.filtroLinhas.idx) : null, soFalta = S.conf.soFalta !== false && !fl && !S.conf.filtroStatus.size && !S.conf.filtroClasse;
    return res.linhas.filter((x, i) => (!fl || fl.has(i)) && (!soFalta || (x.r ? classeDaLinhaConf(x) === 'pend' && x.decisao?.tipo !== 'resolvido' : !x.decisao && x.status !== 'conferido'))
      && (!S.conf.filtroClasse || classeDaLinhaConf(x) === S.conf.filtroClasse)
      && (!S.conf.filtroStatus.size || S.conf.filtroStatus.has(x.status))
      && (!S.conf.filtroMarc.size || [...S.conf.filtroMarc].every(m => m === 'pct-usg-fora' ? !!S.conf.pctFora?.has(x) : m.startsWith('dec-') ? x.decisao?.tipo === m.slice(4) : x.marcadores.has(m)))
      && (!S.conf.fProc || S.conf.fProc === '*' || x.r?.codigo === S.conf.fProc)
      && naFaixaDeData(isoDia(x.r?.data || x.l?.data))
      && (!S.conf.fConv || S.conf.fConv === '*' || convenioDaLinhaConf(x) === S.conf.fConv)
      && (!S.conf.fTipoConv || S.conf.fTipoConv === '*' || tipoConvenioDoNome(S.cfg, convenioDaLinhaConf(x)) === S.conf.fTipoConv)
      && (!S.conf.fTit || S.conf.fTit === '*' || x.l?.titulo === S.conf.fTit)
      && (!S.conf.fMed || S.conf.fMed === '*' || x.l?.medico === S.conf.fMed)
      && (!fObsAtual() || (observacoesDaLinha(idxObs, x.r, x.l).length > 0) === (fObsAtual() === 'com'))
      && (!q || norm([x.r?.paciente, x.r?.codigo, x.r?.procDesc, x.l?.paciente, x.l?.titulo, x.l?.medico].join(' ')).includes(q)));
  };
  const filtrar = () => ordenarLinhasConf(filtrarSemOrdem(), ordemConf());   // v3.0.0-alpha.38: ordem escolhida (padrão: a do relatório)
  let grupos = new Map();
  const comGrupos = v => { grupos = ordemConf().k === 'pac' ? gruposPorPaciente(v) : new Map(); return v; };
  // Contagem e soma do filtro + ações em lote sobre as linhas pendentes visíveis.
  /* v3.0.0-alpha.20 (simplificação): as ações em lote só aparecem quando há linhas marcadas ou um filtro escolhido.
   * Com linhas marcadas, valem para as marcadas; sem marcação, para as do filtro (como antes). */
  S.conf.sel = S.conf.sel || new Set();
  const filtroAtivo = () => !!(S.conf.busca || S.conf.filtroStatus.size || S.conf.filtroMarc.size || S.conf.filtroClasse || S.conf.filtroLinhas || nFiltros);
  const infoSel = vis => {
    const el = $('cfSelInfo'); if (!el) return;
    const visSet = new Set(vis.map(x => res.linhas.indexOf(x)));
    for (const i of [...S.conf.sel]) if (!visSet.has(i)) S.conf.sel.delete(i);
    const marcadas = S.conf.sel.size ? vis.filter(x => S.conf.sel.has(res.linhas.indexOf(x))) : null, alvo = marcadas || vis;
    const pend = alvo.filter(x => x.r && (classeDaLinhaConf(x) === 'pend' || aguardaConfirmacaoNC(x.status, x.decisao?.tipo)) && !x.decisao);
    const slVis = alvo.filter(x => x.l && !x.r && x.status === 'so-laudo' && !x.decisao);   // SOL-F41: dispensar em lote
    const lote = !!marcadas || filtroAtivo();
    el.classList.toggle('cf-selbar', !!marcadas);
    el.innerHTML = `<b>${marcadas ? `${marcadas.length} marcada(s)` : `${vis.length} linha(s)${filtroAtivo() ? ' no filtro' : ''}`} · R$ ${fmtBR(alvo.reduce((s, x) => s + (x.r?.vlRepasse || 0), 0))}</b>${S.conf.filtroClasse ? ` · ${esc(CLASSES_FECH[S.conf.filtroClasse].nome)}` : ''}${marcadas ? ' <button class="sec mini" id="cfDesmarcar">Desmarcar</button>' : ''}<span class="sy-esp"></span>
      ${lote ? `<button class="mini" id="cfLoteAceitar"${pend.length ? '' : ' disabled'}>Aceitar para pagamento as ${pend.length} pendente(s)…</button><button class="sec mini" id="cfLoteNC"${pend.length ? '' : ' disabled'}>Registrar NC das ${pend.length} pendente(s)…</button>${slVis.length ? `<button class="sec mini" id="cfLoteDisp">Dispensar os ${slVis.length} laudo(s) «Só no laudo»…</button>` : ''}<button class="sec mini" id="cfLoteObs"${alvo.length ? '' : ' disabled'}>Observação nas ${alvo.length} linha(s)…</button>` : '<span class="muted">Marque linhas (ou filtre) para decidir em lote.</span>'}
      ${filtroAtivo() ? '<button class="sec mini" id="cfLimpar">Limpar filtros</button>' : ''}${alvo.length < res.linhas.length ? `<button class="sec mini" id="cfExcelFiltro">Exportar só ${marcadas ? 'as marcadas' : 'o filtrado'} (${alvo.length})</button>` : ''}`;
    if ($('cfDesmarcar')) $('cfDesmarcar').onclick = () => { S.conf.sel.clear(); refiltrar(); };
    if ($('cfExcelFiltro')) $('cfExcelFiltro').onclick = () => exportarExcelConf($('cfExcelFiltro'), resultadoFiltrado(res, alvo), { ...ctx, filtroTexto: marcadas ? `${alvo.length} linha(s) marcada(s)` : textoFiltroConf(vis) });
    if ($('cfLimpar')) $('cfLimpar').onclick = () => { S.conf.filtroStatus.clear(); S.conf.filtroMarc.clear(); S.conf.sel.clear(); Object.assign(S.conf, { busca: '', filtroLinhas: null, filtroClasse: null, fProc: '*', fData: '*', fDataAte: '*', fConv: '*', fTipoConv: '*', fTit: '*', fMed: '*', fObs: '' }); desenharConferencia(); };
    if (!lote) return;
    const fim = () => { S.conf.sel.clear(); aplicarDecisoes(res, indiceDecisoesComp()); desenharConferencia(); };
    $('cfLoteAceitar').onclick = async () => { if (await considerarLinhas(res, pend.map(x => res.linhas.indexOf(x)), `${pend.length} linha(s) pendente(s) ${marcadas ? 'marcada(s)' : 'do filtro'} · R$ ${fmtBR(pend.reduce((s, x) => s + x.r.vlRepasse, 0))}`, '')) fim(); };
    $('cfLoteNC').onclick = async () => { if (await abrirRegistroNC(pend.map(x => candidatoComObservacao(x, ctx)))) fim(); };
    if ($('cfLoteDisp')) $('cfLoteDisp').onclick = async () => { if (await dispensarLaudos(res, slVis.map(x => res.linhas.indexOf(x)))) fim(); };
    $('cfLoteObs').onclick = async () => { if (await observacaoEmLote(alvo)) { S.conf.sel.clear(); desenharConferencia(); } };
  };
  const textoFalta = x => x.decisao ? `${TIPOS_DECISAO[x.decisao.tipo] || ''}${x.decisao.justificativa ? ': ' + x.decisao.justificativa : ''}` : classeDaLinhaConf(x) === 'excluido' ? (x.tipo === 'hm' ? 'HM a excluir do MV: não compõe repasse (fora da V3 nenhum HM é pago)' : `${TIPOS_ITEM[x.tipo] || x.tipo}: não compõe repasse`) : x.status === 'conferido' || x.status === 'nao-procedimental' ? '' : (CZ.porLinha.get(res.linhas.indexOf(x)) || x.motivos[0] || '');
  const t = tabela($('cfTab'), { ordenar: false,   // a Conferência tem a ordenação dela (seletor e títulos)
    linhas: comGrupos(filtrar()), colunas: comColPct(comColConv([
      { t: '', th: ls => { const n = ls.filter(x => S.conf.sel.has(res.linhas.indexOf(x))).length;
        return `<input type="checkbox" class="cf-sel" data-seltodos aria-label="Selecionar todas as linhas do filtro" title="Selecionar todas as linhas do filtro"${ls.length && n === ls.length ? ' checked' : ''}>`; },
        html: x => { const i = res.linhas.indexOf(x); return `<input type="checkbox" class="cf-sel" data-sel="${i}" aria-label="Marcar a linha"${S.conf.sel.has(i) ? ' checked' : ''}>`; } },
      { t: 'Classe · situação', html: x => `${pillClasse(classeDaLinhaConf(x))}<div class="cf-sit">${chipStatus(x.status, STATUS_CONF[x.status].nome)}${chipDecisao(x.decisao)}${observacoesDaLinha(idxObs, x.r, x.l).length ? ' <span class="obs-i" title="tem observação">✎</span>' : ''}</div>` },
      { t: 'Paciente', th: () => thOrdem('pac', 'Paciente'), html: x => { const nome = x.r?.paciente || x.l?.paciente || '', g = grupos.get(x); return `<span class="pac">${esc(nome)}${nome ? `<button type="button" class="cp-nome" data-copiar="${esc(nome)}" title="Copiar o nome" aria-label="Copiar o nome">${ICONE_COPIAR}</button>` : ''}</span>${g?.inicio && g.n > 1 ? `<span class="grp-tag">${g.n} linhas</span>` : ''}`; } }, { t: 'Data', th: () => thOrdem('data', 'Data'), html: x => comCopia(fmtData(x.r?.data || x.l?.data), 'a data') },
      { t: 'Procedimento no MV', th: () => thOrdem('proc', 'Procedimento no MV'), html: x => x.r ? `${comCopia(x.r.codigo, 'o código')} · ${x.r.procDesc ? comCopia(x.r.procDesc, 'o procedimento') : ''}` : '—' }, { t: 'Laudo (Apolo)', th: () => thOrdem('laudo', 'Laudo (Apolo)'), html: x => comCopia(x.l?.titulo, 'o laudo') },
      // 11/12/2026: laudo de outro médico com todo o resto igual ganha destaque e o botão «Confirmar NC» na própria linha.
      { t: 'O que falta / por quê', v: textoFalta, html: x => aguardaConfirmacaoNC(x.status, x.decisao?.tipo) ? `<div class="cf-nc-bloco"><b>⚠ Laudo assinado por outro médico</b><small>Assinado por: ${esc(x.l?.medico || '(sem médico)')}${CZ.porLinha.get(res.linhas.indexOf(x))?.match(/\(decisão \d+\)/) ? ' ' + esc(CZ.porLinha.get(res.linhas.indexOf(x)).match(/\(decisão \d+\)/)[0]) : ''}</small><button type="button" class="mini perigo" data-nc-linha="${res.linhas.indexOf(x)}">Confirmar NC</button></div>` : esc(textoFalta(x)) },
      { t: 'Vl Repasse', n: true, th: () => thOrdem('vl', 'Vl Repasse'), v: x => x.r ? fmtBR(x.r.vlRepasse) : '' }
    ]), ctx),
    classeLinha: x => { const g = grupos.get(x), nc = aguardaConfirmacaoNC(x.status, x.decisao?.tipo) ? ' cf-nc-prest' : ''; return (g ? `${g.banda ? 'grp-b' : ''}${g.inicio ? ' grp-ini' : ''}` : '') + nc; },
    detalhe: x => detalheLinhaConf(x, res.linhas.indexOf(x), classeDaLinhaConf(x), observacoesDaLinha(idxObs, x.r, x.l), ctx)
  });
  // Caixa do cabeçalho (pedido de 24/11/2026): marca ou desmarca todas as linhas do filtro.
  const caixaTodos = v => { const cb = $('cfTab').querySelector('[data-seltodos]'); if (!cb) return; const n = v.filter(x => S.conf.sel.has(res.linhas.indexOf(x))).length; cb.checked = !!v.length && n === v.length; cb.indeterminate = n > 0 && n < v.length; };
  const refiltrar = () => { const v = comGrupos(filtrar()); t.atualizar(v); infoSel(v); caixaTodos(v); };
  // Ordem: seletor e títulos clicáveis (clicar de novo no mesmo título inverte). Fica lembrada neste navegador.
  const mudarOrdem = (k, inv) => { guardarOrdemConf({ k, inv }); $('cfOrdem').value = k; refiltrar(); };
  $('cfOrdem').onchange = e => mudarOrdem(e.target.value, false);
  $('cfTab').addEventListener('click', e => { const h = e.target.closest('[data-ordk]'); if (!h) return; const o = ordemConf(); mudarOrdem(h.dataset.ordk, o.k === h.dataset.ordk ? !o.inv : false); });
  $('cfTab').addEventListener('keydown', e => { const h = e.target.closest('[data-ordk]'); if (!h || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); h.click(); });
  infoSel(filtrar()); caixaTodos(filtrar());
  // «Decidir e ir para a próxima»: depois de uma decisão na linha aberta, abre a linha que ficou na mesma posição.
  if (S.conf.abrirPos != null) { const v = filtrar(); if (v.length) t.abrir(Math.min(S.conf.abrirPos, v.length - 1)); S.conf.abrirPos = null; }
  $('cfTab').addEventListener('change', e => {
    const v = filtrar();
    if (e.target.closest('[data-seltodos]')) {
      if (e.target.checked) v.forEach(x => S.conf.sel.add(res.linhas.indexOf(x))); else S.conf.sel.clear();
      $('cfTab').querySelectorAll('[data-sel]').forEach(c => c.checked = S.conf.sel.has(+c.dataset.sel));
    } else { const cb = e.target.closest('[data-sel]'); if (!cb) return; const i = +cb.dataset.sel; cb.checked ? S.conf.sel.add(i) : S.conf.sel.delete(i); }
    infoSel(v); caixaTodos(v);
  });
  // Copiar o nome do paciente com um clique (sem abrir a linha).
  $('cfTab').addEventListener('click', async e => {
    const b = e.target.closest('[data-copiar]'); if (!b) return;
    e.stopPropagation();
    try { await navigator.clipboard.writeText(b.dataset.copiar); const alvoOk = b.closest('.cpv') || b; alvoOk.classList.add('ok'); setTimeout(() => alvoOk.classList.remove('ok'), 1200); }
    catch (_) { avisar('Não foi possível copiar: selecione o texto e use Ctrl+C.', 'warn'); }
  });
  $('cfBusca').oninput = e => { S.conf.busca = e.target.value; refiltrar(); };
  $('cfFProc').onchange = e => { S.conf.fProc = e.target.value; S.conf.soFalta = false; desenharConferencia(); };
  $('cfFData').onchange = e => { S.conf.fData = e.target.value; S.conf.soFalta = false; desenharConferencia(); };
  $('cfFConv').onchange = e => { S.conf.fConv = e.target.value; S.conf.soFalta = false; desenharConferencia(); };
  $('cfFTipoConv').onchange = e => { S.conf.fTipoConv = e.target.value; S.conf.soFalta = false; desenharConferencia(); };
  $('cfSoFalta').onchange = e => { S.conf.soFalta = e.target.checked; desenharConferencia(); };
  $('cfFObs').onchange = e => { S.conf.fObs = e.target.value; if (e.target.value) S.conf.soFalta = false; desenharConferencia(); };
  $('cfFDataAte').onchange = e => { S.conf.fDataAte = e.target.value; S.conf.soFalta = false; desenharConferencia(); };
  $('cfFTit').onchange = e => { S.conf.fTit = e.target.value; S.conf.soFalta = false; desenharConferencia(); };
  $('cfFMed').onchange = e => { S.conf.fMed = e.target.value; S.conf.soFalta = false; desenharConferencia(); };
  $('cfTab').addEventListener('click', async e => {
    const b = e.target.closest('[data-nc-linha],[data-considerar],[data-desconsiderar],[data-dispensar],[data-resolvido],[data-escolher],[data-obs-salvar]'); if (!b) return;
    let ok = false;
    if (b.dataset.ncLinha !== undefined) ok = await abrirRegistroNC([candidatoComObservacao(res.linhas[+b.dataset.ncLinha], ctx)]);
    else if (b.dataset.considerar !== undefined) ok = await considerarNoRepasse(res.linhas[+b.dataset.considerar]);
    else if (b.dataset.dispensar !== undefined) ok = await dispensarLaudos(res, [+b.dataset.dispensar]);
    else if (b.dataset.resolvido !== undefined) ok = await resolvidoNoMV(res.linhas[+b.dataset.resolvido], ctx);
    else if (b.dataset.escolher !== undefined) { const [i, j] = b.dataset.escolher.split('|').map(Number), x = res.linhas[i], cd = x.cands[j]; ok = await considerarNoRepasse(x, `Laudo escolhido entre ${x.cands.length} candidatos: «${cd.l.titulo}» (${cd.l.medico || 'sem médico'}, ${fmtData(cd.l.data)})`); }
    else if (b.dataset.obsSalvar !== undefined) ok = await salvarObservacaoLinha(res.linhas[+b.dataset.obsSalvar], $('cfTab').querySelector(`[data-obs="${b.dataset.obsSalvar}"]`)?.value || '');
    else ok = await removerDecisaoConsiderar(res.linhas[+b.dataset.desconsiderar]);
    if (ok) { if (b.dataset.obsSalvar === undefined && b.dataset.desconsiderar === undefined) { const v = filtrar(), pos = v.indexOf(res.linhas[+(b.dataset.ncLinha ?? b.dataset.considerar ?? b.dataset.dispensar ?? b.dataset.resolvido ?? String(b.dataset.escolher).split('|')[0])]); if (pos >= 0) S.conf.abrirPos = pos; }
      aplicarDecisoes(res, indiceDecisoesComp()); desenharConferencia(); }
  });
  painelEqRodada($('cfEq'), paresDaConferencia(res), executarConferencia);
  desenharRoteiroConf();
}
/* v3.0.0-alpha.20 (simplificação): MV × laudo lado a lado, campo por campo, com a diferença destacada. */
