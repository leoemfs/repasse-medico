/* ============================================================
 * Conferência cruzada MV × Apolo — seletor, conferir em lote, planilha da unidade, roteiro e produção
 * Parte do código da Conferência, dividido em 24/12/2026 (começa em 20-conferencia.js).
 * ============================================================ */
// Trocar o relatório no seletor leva junto a unidade dele (da pasta ou do nome do arquivo), para não conferir na unidade do relatório anterior.
document.addEventListener('change', e => {
  if (e.target.id !== 'cfRel' && e.target.id !== 'coRel') return;
  const pre = e.target.id.slice(0, 2), x = S.relatorios.find(r => r.id === e.target.value), un = x ? (x.unidadePasta || unidadeSugeridaPeloArquivo(x.nome)) : '';
  const sel = $(pre + 'Un'); if (!sel || !un || ![...sel.options].some(o => o.value === un) || sel.value === un) return;
  sel.value = un; sel.dispatchEvent(new Event('change', { bubbles: true }));
  const dica = $(pre + 'UnDica'); if (dica) dica.textContent = x.unidadePasta ? 'Pela pasta da unidade: confirme.' : 'Sugerida pelo nome do arquivo: confirme.';
}, true);

// Filtros do seletor: redesenha a página com a lista filtrada.
document.addEventListener('change', e => {
  const m = /^(cf|co)F(Un|Gr)$/.exec(e.target.id || ''); if (!m) return;
  FILTRO_REL[m[1]][m[2] === 'Un' ? 'un' : 'gr'] = e.target.value;
  if (m[1] === 'cf') RENDER.conferencia(); else RENDER.correcao();
});
// Conferir em lote os relatórios filtrados: cada um na unidade dele, com o médico do cadastro (ou todos da unidade).
document.addEventListener('click', async e => {
  if (!e.target.closest('[data-cflote]')) return;
  const F = FILTRO_REL.cf, rels = relatoriosPara('cf').filter(x => (F.un === '*' || unDoRel(x) === F.un) && (F.gr === '*' || grDoRel(x) === F.gr));
  const semUn = rels.filter(x => !unDoRel(x)), ok = rels.filter(x => unDoRel(x));
  if (!S.apolo) return avisar('Carregue a planilha de laudos no Início.', 'warn');
  const op = await exigirOperador(); if (!op) return;
  if (!await confirmar(`Conferir ${ok.length} relatório(s)?`, `Cada relatório é conferido na unidade da pasta dele, com a tolerância ${esc($('cfTol')?.value || S.cfg.parametros.tolConferencia)} dia(s) e o médico do cadastro (ou todos os médicos da unidade, quando o prestador não tem vínculo nela). Cada um vira uma rodada.${semUn.length ? `<br><b>${semUn.length} sem unidade</b> ficam de fora: escolha a unidade de cada um.` : ''}`, 'Conferir')) return;
  const tol = +($('cfTol')?.value ?? S.cfg.parametros.tolConferencia); let n = 0;
  for (const x of ok) {
    const un = unDoRel(x), ligados = medicosDoPrestador(S.cfg, x.rel.cab.prestadorCod);
    const presente = laudosDaUnidade(S.apolo, S.cfg, un).some(l => ligados.includes(l.mn));
    avisar(`Conferindo ${++n} de ${ok.length}: ${x.rel.cab.prestadorCod} - ${x.rel.cab.prestadorNome} (unidade ${un})…`, 'info');
    await rodarConferencia(x, un, tol, presente ? '@prest' : '*');
    await new Promise(r => setTimeout(r, 0));
  }
  S.rodadas = await dbRodadasJanela();
  avisar(`${ok.length} conferência(s) rodadas${semUn.length ? `; ${semUn.length} sem unidade ficaram de fora` : ''}. Acompanhe em «Prestadores por unidade» e dê o aceite em cada uma.${F.un !== '*' && F.gr !== '*' ? ' Para a planilha de controle da unidade, use «Excel único».' : ''}`, 'ok');
  RENDER.conferencia();
});

/* SOL-F45 (v3.0.0-alpha.17) — Excel único da unidade × grupo: todos os prestadores dos relatórios filtrados (unidade e
 * grupo escolhidos no seletor) e quem laudou sem relatório, num arquivo só, gravado em «09 - Planilhas de repasse
 * conferidos › IMG | USG › unidade» (Curitiba: «09 › Curitiba»). Cada relatório é conferido de novo na hora, com os
 * parâmetros da última rodada dele na competência; nenhuma rodada é gravada. Relatório sem rodada entra como «sem conferência». */
function itensPlanilhaUnidade(un, gr, ch = S.comp) {
  const rels = relatoriosPara('cf').filter(x => unDoRel(x) === un && grDoRel(x) === gr), idxDec = indiceDecisoesComp(ch), uNome = `${un} - ${unidadePorCod(S.cfg, un)?.nome || ''}`;
  return rels.map(x => {
    const rod = (S.rodadas || []).filter(r => r.tipo === 'conferencia' && competenciaDaRodada(r) === ch && String(r.unidadeCod) === String(un) && (r.arquivos || []).some(a => a.papel === 'MV' && a.hash === x.hash))
      .sort((a, b) => b.em.localeCompare(a.em))[0] || null;
    const ctx = { chaveCompetencia: ch, relId: x.id, relatorio: { ...x.rel, arquivo: x.rel.arquivo || x.nome }, apoloNome: S.apolo?.nome || '', unidadeCod: un, unidadeNome: uNome, parametros: rod?.parametros || {}, operador: S.operador, rodadaId: rod?.id || '' };
    if (!rod || !S.apolo) return { res: null, ctx, rodada: null };
    const medSel = rod.parametros?.medico || '@prest', medicos = medSel === '*' ? null : medSel === '@prest' ? medicosDoPrestador(S.cfg, x.rel.cab.prestadorCod) : [medSel];
    const res = aplicarDecisoes(conferirCruzado(x.rel, S.apolo, S.cfg, S.eq, { unidadeCod: un, tol: rod.parametros?.tol ?? S.cfg.parametros.tolConferencia, medicos, pbi: S.pbi }), idxDec);
    return { res, ctx, rodada: rod };
  });
}
const nomePlanilhaUnidade = (un, gr, ch = S.comp) => `conferidos_${gr === 'curitiba' ? 'curitiba' : gr}_unidade_${String(un).replace(/[^\w-]/g, '')}_comp_${ch.slice(5)}-${ch.slice(0, 4)}.xlsx`;
const subpastaPlanilhaUnidade = (un, gr) => { const u = unidadePorCod(S.cfg, un); return gr === 'curitiba' ? [GRUPOS_REL.curitiba] : [GRUPOS_REL[gr], ...(u ? [nomePastaUnidadeRel(u)] : [])]; };
async function gerarPlanilhaUnidade(bt, un, gr) {
  if (!S.apolo) return avisar('Carregue a planilha de laudos no Início.', 'warn');
  return comProcessando(bt, async () => {
    S.rodadas = await dbRodadasJanela();
    const itens = itensPlanilhaUnidade(un, gr), ctl = controleAtual();
    const G = ctl?.unidades.find(u => String(u.cod) === String(un))?.grupos.find(g => g.grupo === gr);
    const xlsx = xlsxConferenciaUnidade(itens, G?.itens || [], { chave: S.comp, unidadeCod: un, unidadeNome: `${un} - ${unidadePorCod(S.cfg, un)?.nome || ''}`, grupo: gr, operador: S.operador, apoloNome: S.apolo.nome, eqRevisao: S.eq.revisao,
      colunasExportacao: colunasExportacaoAtuais(), compostas: S.eq.compostas || [], idxObs: indiceObservacoes(estadoCompetencia(S.compReg, S.comp).observacoes) });
    const sem = itens.filter(x => !x.res).length;
    await entregarArquivo(xlsx, nomePlanilhaUnidade(un, gr), 'conferidos', S.comp, subpastaPlanilhaUnidade(un, gr));
    if (sem) avisar(`${sem} de ${itens.length} relatório(s) ainda sem conferência nesta competência: entram na aba «Prestadores» como «Relatório sem conferência». Use «Conferir os relatórios filtrados» e gere de novo.`, 'warn');
  }, 'o Excel único da unidade');
}
document.addEventListener('click', e => {
  const bt = e.target.closest('[data-cfunica]'); if (!bt) return;
  const F = FILTRO_REL.cf; if (F.un === '*' || F.gr === '*') return avisar('Escolha a unidade e o grupo no filtro dos relatórios.', 'warn');
  gerarPlanilhaUnidade(bt, F.un, F.gr);
});

/* SOL-F51 (v3.0.0-alpha.26) — Roteiro deste relatório: em que passo ele está e o botão do próximo passo.
 * O passo vem do motor (roteiroDoRelatorio, 64-roteiro.js), pelo que já existe; nada a preencher. */
function rodadasDoRelatorio(cod, un) {
  return (S.rodadas || []).filter(r => r.tipo === 'conferencia' && competenciaDaRodada(r) === S.comp && String(r.prestadorCod) === String(cod) && String(r.unidadeCod) === String(un));
}
function enviadoDoRelatorio(x) {
  const g = grDoRel(x), d = S.fluxo?.competencias?.[S.comp]?.grupos?.[g]?.documental?.[x.rel.cab.prestadorCod];
  return d?.relatorio || '';
}
function roteiroDe(x, un) {
  const rods = rodadasDoRelatorio(x.rel.cab.prestadorCod, un);
  return roteiroDoRelatorio({ pdf: { nome: x.nome, hash: x.hash }, rodadas: rods, idx: indiceDecisoesComp(), enviado: enviadoDoRelatorio(x) });
}
// Unidade do relatório para o roteiro: a escolhida (se for o selecionado), a da pasta/nome, ou a da última rodada.
function unidadeParaRoteiro(x) {
  if ($('cfRel') && $('cfRel').value === x.id && $('cfUn')?.value) return $('cfUn').value;
  const u = unDoRel(x); if (u) return u;
  const r = (S.rodadas || []).filter(y => y.tipo === 'conferencia' && competenciaDaRodada(y) === S.comp && String(y.prestadorCod) === String(x.rel.cab.prestadorCod)).sort((a, b) => b.em.localeCompare(a.em))[0];
  return r?.unidadeCod || '';
}
function desenharRoteiroConf() {
  const c = $('cfRoteiro'); if (!c) return;
  const x = $('cfRel') ? relSelecionado('cf') : null, un = $('cfUn')?.value || '';
  if (!x || !un) { c.innerHTML = ''; return; }
  const rt = roteiroDe(x, un), mesmo = S.conf && S.conf.ctx.chaveCompetencia === S.comp && S.conf.ctx.relId === x.id && String(S.conf.ctx.unidadeCod) === String(un);
  const ult = rt.rodada, sub = `${esc(x.rel.cab.prestadorCod)} - ${esc(x.rel.cab.prestadorNome)}${ult ? ` · ${rodadasDoRelatorio(x.rel.cab.prestadorCod, un).length} rodada(s), última ${new Date(ult.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ' · nenhuma rodada nesta competência'}`;
  const bt = (k, t, sec = false) => `<button type="button"${sec ? ' class="sec"' : ''} data-rot="${k}">${t}</button>`;
  const rodar = mesmo ? '' : bt('rodar', ult ? 'Abrir a última conferência' : 'Executar conferência');
  const texto = [
    () => [`<b>Passo 1:</b> gere no MV a <b>versão hospitalar</b> (com o valor total) e salve na pasta da competência, em «Relatórios para conferência». ${pastaConectadaConf() ? 'Depois, sincronize a pasta.' : 'Ou carregue o PDF no Início.'}`, pastaConectadaConf() ? botaoSyncPasta('cf') : bt('inicio', 'Ir para o Início')],
    () => [ult ? `<b>Passo 2:</b> faltam <b>${rt.pendentes} decisão(ões)</b>. Na aba «Decisões», aceite para pagamento, registre NC ou marque «Resolvido no MV» o que você vai corrigir lá.` : '<b>Passo 2:</b> execute a conferência deste relatório e decida o que ficar pendente.', ult ? (mesmo ? bt('decidir', 'Começar pelas decisões') : rodar) : bt('rodar', 'Executar conferência')],
    () => [`<b>Passo 3:</b> ${rt.alerta ? '<b style="color:var(--err)">o PDF novo ainda traz</b>' : 'você marcou'} ${[rt.resolvidos && `<b>${rt.resolvidos} linha(s) «Resolvido no MV»</b>`, rt.ncs && `<b>${rt.ncs} NC</b>`].filter(Boolean).join(' e ')} ${rt.alerta ? '— corrija no MV antes de seguir.' : 'para corrigir.'} Depois de corrigir no MV, gere a versão hospitalar de novo, substitua o PDF na pasta e confira de novo: as decisões já tomadas continuam valendo.`, mesmo ? `${bt('nc', 'Ver o que corrigir', true)}${botaoReconferir(S.conf.ctx)}` : rodar],
    () => ['<b>Passo 4:</b> há um <b>PDF novo</b> deste relatório. Confira de novo: a ferramenta reaplica as decisões e mostra se as correções saíram do MV.', bt('rodar', 'Conferir o PDF novo')],
    () => ['<b>Passo 5:</b> nada falta decidir nem corrigir. Registre o aceite: o valor desta rodada passa a ser o do Fechamento.', mesmo ? bt('aceite', 'Ir para o aceite') : rodar],
    () => ['<b>Passo 6:</b> o relatório está aceito. Tire no MV a <b>versão final</b> (sem o valor total e sem a %), salve e envie por e-mail com a prévia de todas as unidades. Depois, marque <b>E-mail</b> na linha do prestador em Fechamento e envio.', bt('fechamento', 'Abrir no Fechamento')],
    () => ['<b>Concluído:</b> aceito e e-mail marcado. Depois vêm NF recebida e NF ao Financeiro, na linha do prestador em Fechamento e envio.', bt('fechamento', 'Abrir no Fechamento', true)]
  ][rt.passo]();
  // Compacto (11/12/2026): as 6 etapas numa linha; o detalhe aparece no passo atual e, nos outros, ao passar o mouse.
  c.innerHTML = `<section class="card roteiro" aria-labelledby="cfRotTit"><div class="rot-cab"><h2 id="cfRotTit">Roteiro</h2>
    <ol class="rot-passos">${PASSOS_ROTEIRO.map((ps, i) => { const cls = i < rt.passo ? 'feito' : i === rt.passo ? `atual${rt.alerta ? ' alerta' : ''}` : '', det = rt.detalhes[i] || ps.dica;
      return `<li class="rot-passo ${cls}"${i === rt.passo ? ' aria-current="step"' : ''} title="${esc(ps.nome)}: ${esc(det)}"><span class="n">${i < rt.passo ? '✓' : i + 1}</span><b>${esc(ps.nome)}</b><small>${esc(det)}</small></li>`; }).join('')}</ol>
    <span class="small muted rot-sub">${sub}</span></div>
    <div class="rot-agora"><p>${texto[0]}</p><div class="acoes">${texto[1]}</div></div></section>`;
  c.querySelectorAll('[data-rot]').forEach(b => b.onclick = () => {
    const k = b.dataset.rot;
    if (k === 'rodar') return $('cfRodar')?.click();
    if (k === 'inicio') { location.hash = 'inicio'; return; }
    if (k === 'fechamento') { FH.sub = ['usg', 'img', 'curitiba'].includes(grDoRel(x)) ? grDoRel(x) : 'usg'; FH.fSit = null; location.hash = 'fechamento'; return; }
    irAbaConf(k);
  });
  if (mesmo) ligarReconferir(c);
  desenharRoteiroRelatorios();
}
// Passo de cada relatório da lista (filtro de unidade e grupo), em «O que conferir». Pedido de 24/11/2026: com dezenas de
// relatórios os botões ocupavam a tela toda; agora é uma linha com a contagem por passo e uma lista recolhível, com rolagem
// e busca (prévia em docs/prototipos/roteiro-relatorios-compacto.html). Clicar numa linha escolhe o relatório.
const RR = { aberto: null, passo: null, q: '' };
function desenharRoteiroRelatorios() {
  const alvo = $('cfRotRels'); if (!alvo || !$('cfRel')) return;
  const ids = [...$('cfRel').options].map(o => o.value), lista = ids.map(id => S.relatorios.find(r => r.id === id)).filter(Boolean);
  if (lista.length < 2) { alvo.innerHTML = ''; return; }
  const itens = lista.map(x => { const un = unidadeParaRoteiro(x), rt = un ? roteiroDe(x, un) : null;
    const k = !rt ? 'sem' : rt.passo >= 6 ? 'env' : 'p' + (rt.passo + 1);
    return { x, un, k, rot: !rt ? 'sem unidade' : rt.passo >= 6 ? '✓ enviado' : `passo ${rt.passo + 1}` }; });
  const cont = {}; itens.forEach(i => { cont[i.k] = cont[i.k] || { n: 0, rot: i.rot }; cont[i.k].n++; });
  const ordem = Object.keys(cont).sort((a, b) => (a === 'sem' ? -1 : b === 'sem' ? 1 : a === 'env' ? 1 : b === 'env' ? -1 : a.localeCompare(b, 'pt', { numeric: true })));
  if (RR.passo && !cont[RR.passo]) RR.passo = null;
  const aberto = RR.aberto ?? lista.length <= 8, sel = $('cfRel').value, q = norm(RR.q);
  const vis = itens.filter(i => (!RR.passo || i.k === RR.passo) && (!q || norm(`${i.x.rel.cab.prestadorCod} ${i.x.rel.cab.prestadorNome} UN ${i.un} ${rotGr(grDoRel(i.x))}`).includes(q)));
  alvo.innerHTML = `<div class="rr-topo"><span class="small muted">Em que passo está cada relatório:</span>${ordem.map(k => `<button type="button" class="marc${RR.passo === k ? ' sel' : ''}" data-rrpasso="${k}">${esc(cont[k].rot)} <i>${cont[k].n}</i></button>`).join('')}
    <button type="button" class="sec mini" data-rrabrir aria-expanded="${aberto}">${aberto ? 'Recolher ▴' : 'Ver lista ▾'}</button></div>
    ${aberto ? `<div class="rr-lista"><div class="rr-busca"><input id="rrBusca" placeholder="Buscar prestador ou unidade…" value="${esc(RR.q)}"><span class="small muted">${vis.length} de ${lista.length}${RR.passo ? ' · ' + esc(cont[RR.passo].rot) : ''}</span></div>
      <div class="rr-rolar"><table><thead><tr><th>Prestador</th><th>Un.</th><th>Grupo</th><th>Passo</th></tr></thead><tbody>${vis.map(i => `<tr data-rotrel="${esc(i.x.id)}"${i.x.id === sel ? ' class="sel"' : ''}><td>${esc(i.x.rel.cab.prestadorCod)} - ${esc(i.x.rel.cab.prestadorNome)}</td><td>${esc(i.un || '—')}</td><td>${esc(rotGr(grDoRel(i.x)))}</td><td>${esc(i.rot)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}`;
  alvo.querySelectorAll('[data-rrpasso]').forEach(b => b.onclick = () => { const k = b.dataset.rrpasso; RR.passo = RR.passo === k ? null : k; if (RR.passo) RR.aberto = true; desenharRoteiroRelatorios(); });
  alvo.querySelector('[data-rrabrir]').onclick = () => { RR.aberto = !aberto; desenharRoteiroRelatorios(); };
  const bu = $('rrBusca'); if (bu) bu.oninput = () => { RR.q = bu.value; const pos = bu.selectionStart; desenharRoteiroRelatorios(); const n = $('rrBusca'); n.focus(); n.setSelectionRange(pos, pos); };
  alvo.querySelectorAll('[data-rotrel]').forEach(t => t.onclick = () => { $('cfRel').value = t.dataset.rotrel; $('cfRel').dispatchEvent(new Event('change')); });
  const linhaSel = alvo.querySelector('tr.sel'), rolar = alvo.querySelector('.rr-rolar'); if (linhaSel && rolar) rolar.scrollTop = Math.max(0, linhaSel.offsetTop - 60);
}

/* ---------- Produção por pessoa (item 16 da lista de 23/12/2026; prévia aprovada: docs/prototipos/melhorias-23-12-v1.png) ----------
 * Tela da área Conferência: o que cada pessoa fez na competência e nas duas anteriores (o que já é guardado com autor). */
async function desenharProducaoPessoas() {
  const pg = $('pag-conferencia'); if (!pg) return;
  pg.innerHTML = '<div class="card"><p class="muted">Lendo as rodadas…</p></div>';
  const comps = [S.comp, competenciaVizinha(S.comp, -1), competenciaVizinha(S.comp, -2)], res = [];
  for (const ch of comps) {
    const rods = await dbRodadasJanela(ch, true);
    res.push({ ch, ...producaoPorPessoa(partesConfSync(S.compReg, rods, ch), (S.nc?.itens || []).filter(x => x.competencia === ch)) });
  }
  if (CU.sub !== 'pessoas' || location.hash !== '#conferencia') return;
  const [atual, ...ant] = res, NOMES = { considerar: 'aceitar para pagamento', resolvido: 'resolvido no MV', dispensado: 'dispensar laudo' };
  const cartao = a => `<div class="card" style="margin:0"><h3>${esc(a.quem)}${a.quem === S.operador ? ' <span class="badge ok">você</span>' : ''}</h3><dl class="kv small">
    <div><dt>Relatórios aceitos</dt><dd><b>${a.aceites}</b>${atual.totais.aceites ? ` (${a.parteAceites}%)` : ''}</dd></div>
    <div><dt>Linhas decididas</dt><dd><b>${a.decisoes}</b>${Object.keys(a.porTipo).length ? ` <span class="muted">${Object.entries(a.porTipo).map(([k, n]) => `${esc(NOMES[k] || TIPOS_DECISAO[k] || k)} ${n}`).join(' · ')}</span>` : ''}</dd></div>
    <div><dt>NCs registradas</dt><dd><b>${a.ncs}</b></dd></div><div><dt>Observações</dt><dd><b>${a.observacoes}</b></dd></div><div><dt>Rodadas importadas</dt><dd><b>${a.rodadas}</b></dd></div></dl></div>`;
  const quem = [...new Set(res.flatMap(r => r.pessoas.map(a => a.quem)))];
  const linha = r => `<tr><td>${esc(rotuloCompetencia(r.ch))}</td>${quem.map(q => { const a = r.pessoas.find(x => x.quem === q); return `<td class="n">${a ? `${a.aceites} · ${a.decisoes}` : '—'}</td>`; }).join('')}</tr>`;
  pg.innerHTML = `<div class="card"><h2>Competência ${esc(rotuloCompetencia(S.comp))}</h2>
    ${atual.pessoas.length ? `<div class="grid2">${atual.pessoas.map(cartao).join('')}</div>` : '<p class="muted">Nada registrado com autor nesta competência.</p>'}</div>
    <div class="card"><h3>Comparação com os meses anteriores</h3><p class="small muted" style="margin:0 0 8px">Relatórios aceitos · linhas decididas, por pessoa.</p>
    <div class="tw" style="max-height:none"><table><thead><tr><th>Competência</th>${quem.map(q => `<th class="n">${esc(q)}</th>`).join('')}</tr></thead><tbody>${res.map(linha).join('')}</tbody></table></div></div>
    <details class="card small"><summary><b>Como funciona</b></summary><p>Conta o que fica guardado com o nome de quem fez: decisões e observações da Conferência, rodadas importadas, aceites (por relatório, o da última rodada) e NCs registradas. Só existe a partir de 26/11/2026; antes disso, o que foi feito ficou só no navegador de cada um. Para ver o da outra pessoa, use «Sincronizar conferências».</p></details>`;
}
