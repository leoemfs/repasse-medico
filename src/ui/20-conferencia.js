/* ============================================================
 * Conferência cruzada MV × Apolo — página, seletores, execução, colunas e Power BI
 * O resto está em 20a-conf-resultado.js, 20c-conf-linha.js, 20d-conf-decisoes.js e 20e-conf-roteiro.js.
 * ============================================================ */
const NIVEL_NOME = ['', 'semelhante', 'truncado', 'idêntico'];
const FAIXA = { 1: 'validada · mesma data', 2: 'validada · data na tolerância', 3: 'não validada · mesma data', 4: 'não validada · data na tolerância', 5: 'nome semelhante', 6: 'sem equivalência · mesma data' };

// Finalidade do PDF: o do prestador genérico vai para a Correção; os demais, para a Conferência.
const finalidadePadrao = rel => ehPrestadorGenerico(S.cfg, rel.cab.prestadorCod) ? 'correcao' : 'conferencia';
const relatoriosPara = prefixo => S.relatorios.filter(x => (x.finalidade || finalidadePadrao(x.rel)) === (prefixo === 'co' ? 'correcao' : 'conferencia'));
/* Pedido de 17/11/2026: cada aba sincroniza só a pasta dela, sem reler tudo — Conferência lê «Relatórios para conferência»;
 * Correção de prestador lê «Correção de prestador». Só aparece com a pasta raiz conectada. */
function botaoSyncPasta(prefixo) {
  if (!pastaConectadaConf()) return '';
  const so = prefixo === 'co' ? 'correcao' : 'conferencia', nome = so === 'correcao' ? PASTA_CORR.nome : pastaRelDe(S.comp).nome;
  return `<button class="sec" data-syncpasta="${so}" title="Lê só «${esc(nome)}» da competência ${esc(rotuloCompetencia(S.comp))}: PDFs novos ou que mudaram">Sincronizar pasta</button>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-syncpasta]'); if (!b) return;
  const so = b.dataset.syncpasta;
  comProcessando(b, async () => { await atualizarDaPasta({ so }); (so === 'correcao' ? RENDER.correcao : RENDER.conferencia)(); }, 'a leitura da pasta');
});
function semRelatorioPara(prefixo) {
  const outro = prefixo === 'co' ? 'Conferência' : 'Correção de prestador';
  return `<div class="card"><h2>Nenhum relatório para ${prefixo === 'co' ? 'a correção de prestador' : 'a conferência'}</h2><p class="lead">${S.relatorios.length} PDF(s) carregado(s), todos marcados para ${outro}. ${prefixo === 'co' ? `Os relatórios dos prestadores genéricos (${esc(prestadoresGenericos(S.cfg).join(', '))}) entram aqui automaticamente.` : ''} Para mudar, use a coluna «Finalidade» na lista de relatórios do Início.</p><div class="acoes"><button onclick="location.hash='inicio'">Ir para o Início</button></div>${botaoSyncPasta(prefixo) ? `<div class="acoes">${botaoSyncPasta(prefixo)}</div>` : ''}</div>`;
}
// Filtro do seletor de relatórios por unidade e grupo (vários PDFs do mesmo prestador, lidos da pasta).
const FILTRO_REL = { cf: { un: '*', gr: '*' }, co: { un: '*', gr: '*' } };
const unDoRel = x => x.unidadePasta || unidadeSugeridaPeloArquivo(x.nome) || '';
const grDoRel = x => x.grupoPasta || (ehUnidadeV3(S.cfg, unDoRel(x)) ? 'curitiba' : tipoDoRelMV(x));
// Relatório que entra na conferência (21/12/2026): PDF geral sem o outro grupo e só com os repasses manuais marcados.
const manuaisDoRel = x => x.manuaisConsiderados ?? (S.rodadas || []).filter(r => r.parametros?.manuais && (r.arquivos || []).some(a => a.papel === 'MV' && a.hash === x.hash)).sort((a, b) => a.em < b.em ? -1 : 1).at(-1)?.parametros.manuais;   // escolha da última rodada deste PDF
const relDaConferencia = x => relatorioParaConferencia(x.rel, grDoRel(x), manuaisDoRel(x), S.rodadas);
const rotGr = g => g === 'curitiba' ? 'Curitiba' : String(g || '').toUpperCase();
function seletoresAnalise(prefixo, tolPadrao) {
  const todos = relatoriosPara(prefixo), F = FILTRO_REL[prefixo];
  const proximo = prefixo === 'cf' && S.cfProximo && todos.some(r => r.id === S.cfProximo.relId) ? S.cfProximo : null;
  const ultimo = proximo || S[prefixo === 'cf' ? 'conf' : 'corr']?.ctx;
  if (proximo) S.cfProximo = null;
  const passa = x => (F.un === '*' || unDoRel(x) === F.un) && (F.gr === '*' || grDoRel(x) === F.gr);
  if (proximo && !todos.filter(passa).some(r => r.id === proximo.relId)) { F.un = '*'; F.gr = '*'; }
  const rels = todos.filter(passa).sort((a, b) => (+unDoRel(a) || 999) - (+unDoRel(b) || 999) || grDoRel(a).localeCompare(grDoRel(b)) || a.rel.cab.prestadorNome.localeCompare(b.rel.cab.prestadorNome));
  const uns = [...new Set(todos.map(unDoRel).filter(Boolean))].sort((a, b) => +a - +b), grs = [...new Set(todos.map(grDoRel))];
  if (prefixo === 'cf') return cartaoOQueConferir({ todos, F, rels, uns, grs, ultimo, tolPadrao });
  const filtro = todos.length > 1 ? `<div class="filtros cf-fil"><label class="campo">Relatórios da unidade<select id="${prefixo}FUn">${opcoes([['*', 'Todas'], ...uns.map(u => [u, `${u} - ${unidadePorCod(S.cfg, u)?.nome || ''}`])], F.un)}</select></label>
    <label class="campo">Grupo<select id="${prefixo}FGr">${opcoes([['*', 'Todos'], ...grs.map(g => [g, rotGr(g)])], F.gr)}</select></label>
    <div class="campo"><span class="small muted">${rels.length} de ${todos.length} relatório(s)</span>${prefixo === 'cf' && rels.length > 1 && (F.un !== '*' || F.gr !== '*') ? `<button type="button" class="sec mini" data-cflote>Conferir os ${rels.length} relatórios filtrados</button>` : ''}${prefixo === 'cf' && rels.length && F.un !== '*' && F.gr !== '*' ? `<button type="button" class="sec mini" data-cfunica title="Todos os prestadores desta unidade e grupo num Excel só, gravado em ${esc(pastaPlanConfDe(S.comp).nome)}">Excel único: ${esc(rotGr(F.gr))} · unidade ${esc(F.un)} (${rels.length})</button>` : ''}</div></div>` : '';
  if (!rels.length) return filtro + '<p class="muted">Nenhum relatório com esse filtro.</p>';
  const relSel = ultimo?.relId && rels.some(r => r.id === ultimo.relId) ? ultimo.relId : rels[0]?.id;
  const rel = rels.find(r => r.id === relSel);
  const sugerida = rel ? (rel.unidadePasta || unidadeSugeridaPeloArquivo(rel.nome)) : '';
  const unSel = ultimo?.relId === relSel ? ultimo.unidadeCod : (sugerida && unidadePorCod(S.cfg, sugerida) ? sugerida : '');
  return `${filtro}<div class="grid4">
    <label class="campo">Relatório MV<select id="${prefixo}Rel">${opcoes(rels.map(r => [r.id, `${r.rel.cab.prestadorCod} - ${r.rel.cab.prestadorNome} · ${unDoRel(r) ? `unidade ${unDoRel(r)} ` : ''}${rotGr(grDoRel(r))} · ${r.rel.cab.descricao || r.nome}`]), relSel)}</select></label>
    <label class="campo">Unidade dos laudos<select id="${prefixo}Un"><option value="">— escolher —</option>${opcoes(S.cfg.unidades.map(u => [u.cod, `${u.cod} - ${u.nome}`]), unSel)}<option value="*"${unSel === '*' ? ' selected' : ''}>Todas as unidades (não recomendado)</option></select>
      <span class="small muted" id="${prefixo}UnDica">${sugerida && !ultimo ? (rel?.unidadePasta ? 'Pela pasta da unidade: confirme.' : 'Sugerida pelo nome do arquivo: confirme.') : 'O PDF não informa a unidade: a escolha é da sessão.'}</span></label>
    <label class="campo">Tolerância de data (dias)<input id="${prefixo}Tol" type="number" min="0" max="60" value="${ultimo?.parametros?.tol ?? tolPadrao}"></label>
    <div id="${prefixo}Extra"></div></div>${prefixo === 'cf' ? '<div class="rot-rel" id="cfRotRels"></div>' : ''}`;
}
/* Cartão «O que conferir» compacto (proposta do Leonardo, 11/12/2026): os seis filtros numa linha só, alinhados
 * (Grupo, Relatórios da unidade, Relatório MV, Unidade dos laudos, Médico do laudo e Tolerância). Os textos de ajuda
 * não ficam embaixo dos campos (quebravam a linha): viram dica ao passar o mouse. Sem gaveta (escolha do Leonardo). */
function cartaoOQueConferir({ todos, F, rels, uns, grs, ultimo, tolPadrao }) {
  const lote = `${rels.length > 1 && (F.un !== '*' || F.gr !== '*') ? `<button type="button" class="sec" data-cflote>Conferir os ${rels.length} relatórios filtrados</button>` : ''}${rels.length && F.un !== '*' && F.gr !== '*' ? `<button type="button" class="sec" data-cfunica title="Todos os prestadores desta unidade e grupo num Excel só, gravado em ${esc(pastaPlanConfDe(S.comp).nome)}">Excel único: ${esc(rotGr(F.gr))} · unidade ${esc(F.un)} (${rels.length})</button>` : ''}`;
  const filtrosRel = todos.length > 1 ? `<label class="campo oc-gr">Grupo<select id="cfFGr">${opcoes([['*', 'Todos'], ...grs.map(g => [g, rotGr(g)])], F.gr)}</select></label>
    <label class="campo oc-fun">Relatórios da unidade<select id="cfFUn">${opcoes([['*', 'Todas'], ...uns.map(u => [u, `${u} - ${unidadePorCod(S.cfg, u)?.nome || ''}`])], F.un)}</select></label>` : '';
  const cab = `<div class="oc-cab"><h2>O que conferir</h2><span class="small muted">${rels.length} de ${todos.length} relatório(s)</span></div>`;
  if (!rels.length) return { topo: `${cab}<div class="oc-linha">${filtrosRel}</div><p class="muted">Nenhum relatório com esse filtro.</p>`, lote: '' };
  const relSel = ultimo?.relId && rels.some(r => r.id === ultimo.relId) ? ultimo.relId : rels[0]?.id;
  const rel = rels.find(r => r.id === relSel);
  const sugerida = rel ? (rel.unidadePasta || unidadeSugeridaPeloArquivo(rel.nome)) : '';
  const unSel = ultimo?.relId === relSel ? ultimo.unidadeCod : (sugerida && unidadePorCod(S.cfg, sugerida) ? sugerida : '');
  return { lote, topo: `${cab}<div class="oc-linha">${filtrosRel}
      <label class="campo oc-rel">Relatório MV<select id="cfRel">${opcoes(rels.map(r => [r.id, `${r.rel.cab.prestadorCod} - ${r.rel.cab.prestadorNome} · ${unDoRel(r) ? `unidade ${unDoRel(r)} ` : ''}${rotGr(grDoRel(r))} · ${r.rel.cab.descricao || r.nome}`]), relSel)}</select></label>
      <label class="campo oc-un">Unidade dos laudos<select id="cfUn"><option value="">— escolher —</option>${opcoes(S.cfg.unidades.map(u => [u.cod, `${u.cod} - ${u.nome}`]), unSel)}<option value="*"${unSel === '*' ? ' selected' : ''}>Todas as unidades (não recomendado)</option></select>
        <span class="small muted" id="cfUnDica">${sugerida && !ultimo ? (rel?.unidadePasta ? 'Pela pasta da unidade: confirme.' : 'Sugerida pelo nome do arquivo: confirme.') : 'O PDF não informa a unidade: a escolha é da sessão.'}</span></label>
      <div class="oc-med" id="cfExtra"></div>
      <label class="campo oc-tol">Tolerância de data (dias)<input id="cfTol" type="number" min="0" max="60" value="${ultimo?.parametros?.tol ?? tolPadrao}"></label></div>` };
}
// Textos de ajuda escondidos na linha viram dica (title) dos campos.
function resumoOQueConferir() {
  if ($('cfUn') && $('cfUnDica')) $('cfUn').title = $('cfUnDica').textContent;
  const medDica = $('cfExtra')?.querySelector('.campo>span.small.muted'); if ($('cfMed') && medDica) $('cfMed').title = medDica.textContent;
}
function ligarOQueConferir() {
  $('cfUn')?.addEventListener('change', () => setTimeout(resumoOQueConferir));
  resumoOQueConferir();
}
// Decisões da competência do topo: NCs registradas (pelas chaves da linha) e linhas consideradas no repasse.
const indiceDecisoesComp = (chave = S.comp) => indiceDecisoes(S.nc.itens.filter(x => x.competencia === chave), estadoCompetencia(S.compReg, chave).decisoes);
const chipDecisao = d => d ? ` <span class="st dec-${d.tipo}" title="${esc(d.tipo === 'nc' || d.tipo === 'ncreg' || d.tipo === 'ressalva' ? `NC ${SITUACAO_NC[d.situacao] || ''}` : d.justificativa)}">${esc(TIPOS_DECISAO[d.tipo])}</span>` : '';
function relSelecionado(prefixo) { return S.relatorios.find(r => r.id === $(prefixo + 'Rel').value); }

/* ---------- Competência: produção dos arquivos e resultado de outra competência ---------- */
// Mês dominante das datas de cada arquivo, calculado uma vez por arquivo carregado.
function producaoDoArquivo(obj, datas) {
  if (!obj) return null;
  if (!obj.__producao) obj.__producao = mesDominante(datas());
  return obj.__producao;
}
function avisosProducao() {
  const esp = producaoEsperada(S.comp), out = [];
  const checar = (nome, dom) => { if (dom && dom.mes !== esp) out.push(`${nome}: produção ${rotuloMes(dom.mes)}`); };
  for (const x of S.relatorios) checar(`MV ${x.rel.cab.prestadorCod} - ${x.rel.cab.prestadorNome}`, producaoDoArquivo(x, () => x.rel.regs.map(r => r.data)));
  if (S.apolo) checar('Laudos do Apolo', producaoDoArquivo(S.apolo, () => S.apolo.laudos.map(l => l.data)));
  if (S.pbi) checar('Power BI', producaoDoArquivo(S.pbi, () => S.pbi.linhas.map(l => l.data)));
  return out;
}
function cartaoAvisoProducao() {
  const av = avisosProducao();
  return av.length ? `<div class="aviso-fixo warn">A competência ${rotuloCompetencia(S.comp)} espera produção ${rotuloMes(producaoEsperada(S.comp))}, mas há arquivo de outro mês — ${av.map(esc).join(' · ')}. Confirme antes de analisar: as rodadas e NCs serão gravadas em ${rotuloCompetencia(S.comp)}.</div>` : '';
}
function cartaoOutraCompetencia(x, nome) {
  return x && x.ctx.chaveCompetencia !== S.comp ? `<div class="card"><p class="muted">A última ${nome} desta sessão é da competência ${rotuloCompetencia(x.ctx.chaveCompetencia)}. Volte para ela no topo para ver o resultado, ou execute uma nova aqui em ${rotuloCompetencia(S.comp)}.</p></div>` : '';
}

// Subaba «Prestadores por unidade» e as abas do topo (22-prestadores-unidade.js) entram aqui, explicitamente (P2).
RENDER.conferencia = () => { if (CU.sub === 'unidades') return desenharControleUnidade(); if (CU.sub === 'pessoas') return desenharProducaoPessoas(); desenharPaginaConferencia(); complementoConferenciaUnidades(); };
function desenharPaginaConferencia() {
  const p = $('pag-conferencia');
  if (!S.relatorios.length || !S.apolo) { p.innerHTML = faltamArquivos('cf'); return; }
  if (!relatoriosPara('cf').length) { p.innerHTML = semRelatorioPara('cf'); return; }
  const oc = seletoresAnalise('cf', S.cfg.parametros.tolConferencia);
  p.innerHTML = `${cartaoAvisoProducao()}<div class="card cf-param">${oc.topo}
    <div class="acoes oc-pe"><button id="cfRodar">${S.conf && S.conf.ctx.chaveCompetencia === S.comp ? 'Conferir' : 'Executar conferência'}</button>${botaoSyncPasta('cf')}${oc.lote}</div>${oc.topo.includes('id="cfRel"') ? '<div class="rot-rel" id="cfRotRels"></div>' : ''}</div>
    <div id="cfRoteiro"></div>
    <div id="cfRes">${cartaoOutraCompetencia(S.conf, 'conferência')}</div>`;
  const extra = () => {
    const rel = relSelecionado('cf'), un = $('cfUn').value;
    const ligados = rel ? medicosDoPrestador(S.cfg, rel.rel.cab.prestadorCod) : [];
    const medUn = [...new Set(laudosDaUnidade(S.apolo, S.cfg, un || '*').map(l => l.medico).filter(Boolean))].sort();
    const presentes = ligados.filter(n => medUn.some(m => norm(m) === n));
    const nomesPresentes = presentes.map(n => medUn.find(m => norm(m) === n));
    // O médico do laudo vem do cadastro: nome do cabeçalho do MV ou alias validado. A escolha manual
    // só é lembrada para o mesmo relatório e a mesma unidade.
    const mesmo = S.conf?.ctx?.relId === rel?.id && S.conf?.ctx?.unidadeCod === un;
    const sel = mesmo ? S.conf.ctx.medicoSel : (presentes.length ? '@prest' : '*');
    const prest = S.cfg.prestadores.find(x => String(x.cod) === String(rel?.rel.cab.prestadorCod));
    const viaAlias = presentes.some(n => prest && norm(prest.nomeMV) !== n);
    const parecidos = !presentes.length && prest ? medUn.filter(m => { const a = tokensNome(norm(m)), b = tokensNome(norm(prest.nomeMV)); const [menor, maior] = a.length <= b.length ? [a, b] : [b, a]; return menor.length >= 2 && menor.every(x => maior.includes(x)); }).slice(0, 3) : [];
    $('cfExtra').innerHTML = `<label class="campo">Médico do laudo («Só no laudo»)<select id="cfMed">
      <option value="@prest"${sel === '@prest' ? ' selected' : ''}${presentes.length ? '' : ' disabled'}>${presentes.length ? `${esc(nomesPresentes.join(' + '))} (do cadastro)` : 'Prestador do relatório (sem vínculo nesta unidade)'}</option>
      <option value="*"${sel === '*' ? ' selected' : ''}>Todos os médicos da unidade</option>${opcoes(medUn.map(m => [norm(m), m]), sel)}</select>
      <span class="small muted">${presentes.length ? `Escolhido pelo cadastro do prestador ${esc(rel.rel.cab.prestadorCod)}: ${viaAlias ? 'alias validado' : 'nome igual ao do cabeçalho do MV'}.` : 'O nome do prestador não está entre os médicos do Apolo nesta unidade: crie um alias em Bases → Prestadores ou escolha o médico.'}</span>
      ${parecidos.length ? `<span class="small">Parecido no Apolo: ${parecidos.map(m => `<button type="button" class="sec mini" data-cfalias="${esc(m)}">Vincular «${esc(m)}» como alias</button>`).join(' ')}</span>` : ''}</label>`;
    $('cfExtra').querySelectorAll('[data-cfalias]').forEach(b => b.onclick = async () => {
      const op = await exigirOperador(); if (!op || !prest) return;
      if (!await confirmar('Vincular como alias?', `«${esc(b.dataset.cfalias)}» (Apolo) passa a identificar o prestador ${esc(prest.cod)} - ${esc(prest.nomeMV)}. O alias fica validado por ${esc(op)}.`, 'Vincular')) return;
      const x = alterarAliasPrestador(S.cfg, prest.cod, b.dataset.cfalias, 'validado', op, 'vinculado na Conferência', 'conferência', S.comp); if (x.erro) return avisar(x.erro, 'warn');
      salvarCfg(`Alias «${b.dataset.cfalias}» validado para o prestador ${prest.cod}.`, 'aliases'); extra();
    });    resumoOQueConferir();
  };
  if (!$('cfRel')) { $('cfRodar').disabled = true; return; }
  $('cfRel').onchange = extra; $('cfUn').onchange = extra; extra();
  ligarOQueConferir();
  const relRot = $('cfRel'); if (relRot) { const f = relRot.onchange; relRot.onchange = e => { f(e); desenharRoteiroConf(); }; const fu = $('cfUn').onchange; $('cfUn').onchange = e => { fu(e); desenharRoteiroConf(); }; }
  desenharRoteiroConf();
  $('cfRodar').onclick = () => comProcessando($('cfRodar'), executarConferencia, 'a conferência');
  if (S.conf && S.conf.ctx.chaveCompetencia === S.comp) desenharConferencia();
};
function faltamArquivos(prefixo = 'cf') {
  return `<div class="card"><h2>Faltam arquivos</h2><p class="lead">Carregue ${S.relatorios.length ? '' : 'o relatório do MV (PDF)'}${!S.relatorios.length && !S.apolo ? ' e ' : ''}${S.apolo ? '' : 'a planilha de laudos do Apolo'} no Início.</p><div class="acoes"><button onclick="location.hash='inicio'">Ir para o Início</button>${botaoSyncPasta(prefixo)}</div></div>`;
}

async function executarConferencia() {
  const x = relSelecionado('cf'), un = $('cfUn').value, tol = +$('cfTol').value, medSel = $('cfMed').value;
  if (!un) return avisar('Escolha a unidade dos laudos: o PDF não informa a unidade.', 'warn');
  if (!(tol >= 0)) return avisar('Tolerância inválida.', 'warn');
  if (!exigirAberta(S.comp, 'executar uma conferência')) return;
  // Correção de 11/12/2026: PDF que está na pasta de outra unidade não é conferido nesta sem a pessoa confirmar.
  if (x.unidadePasta && String(x.unidadePasta) !== String(un) && !await confirmar('Conferir com o PDF de outra unidade?', `${esc(x.nome)} está na pasta da unidade ${esc(x.unidadePasta)}, não da unidade ${esc(un)}. As linhas do MV seriam as da unidade ${esc(x.unidadePasta)}. Se o relatório desta unidade veio vazio, use «Sem relatório no MV…» em «Prestadores por unidade».`, 'Conferir mesmo assim')) return;
  const mesmo = S.conf && S.conf.ctx?.relId === x.id && S.conf.ctx?.unidadeCod === un, y = window.scrollY;
  const { res, rodada } = await rodarConferencia(x, un, tol, medSel);
  desenharConferencia();
  if (mesmo) window.scrollTo(window.scrollX, y);   // continua no mesmo ponto da tela
  avisar(`Conferência concluída: ${res.porStatus.conferido.n} conferidas, ${res.nMV - res.porStatus.conferido.n} linhas do MV com pendência ou ressalva.`, 'ok');
  return rodada;
}
// «Sem relatório no MV» (11/12/2026): só os laudos do grupo da linha de «Prestadores por unidade».
const filtroDoRelSemMV = x => x.semRelatorio ? filtroLaudosDoGrupo(S.cfg, x.semRelatorio.unidadeCod, x.semRelatorio.grupo, (S.cfg.prestadores || []).find(p => String(p.cod) === String(x.rel.cab.prestadorCod))) : null;
// Executa e registra uma conferência (usada pelo botão e para rodar de novo após validar equivalências).
async function rodarConferencia(x, un, tol, medSel) {
  const medicos = medSel === '*' ? null : medSel === '@prest' ? medicosDoPrestador(S.cfg, x.rel.cab.prestadorCod) : [medSel];
  const rel = relDaConferencia(x);
  const res = aplicarDecisoes(conferirCruzado(rel, S.apolo, S.cfg, S.eq, { unidadeCod: un, tol, medicos, pbi: S.pbi, filtroLaudo: filtroDoRelSemMV(x) }), indiceDecisoesComp());
  const unidade = un === '*' ? 'Todas as unidades' : `${un} - ${unidadePorCod(S.cfg, un)?.nome || ''}`;
  const medicosNomes = medicos ? [...new Set(S.apolo.laudos.filter(l => medicos.includes(l.mn)).map(l => l.medico))].join(', ') : '';
  const ctx = { chaveCompetencia: S.comp, relId: x.id, relatorio: rel, apoloNome: S.apolo.nome, unidadeCod: un, unidadeNome: unidade, medicoSel: medSel, medicosNomes, parametros: { tol, medico: medSel, ...(rel.cab.separacao?.manuais.length ? { manuais: rel.cab.separacao.manuais.filter(m => m.considerado).map(m => m.numero) } : {}) }, operador: S.operador, cfgRevisao: S.cfg.revisao,
    arquivos: [{ papel: 'MV', nome: x.nome, hash: x.hash }, { papel: 'Apolo', nome: S.apolo.nome, hash: S.apolo.hash }] };
  const rodada = registroRodada(res, ctx); ctx.rodadaId = rodada.id;
  const ant = rodadaAnterior(S.rodadas, rodada);
  await guardarRodada(rodada);
  // Mesmo relatório e unidade (ex.: rodou de novo depois de validar uma equivalência em «O que falta decidir»): fica na
  // mesma subaba, em vez de voltar para a Prévia (pedido de 24/11/2026).
  const antes = S.conf && S.conf.ctx?.relId === x.id && S.conf.ctx?.unidadeCod === un ? S.conf : null;
  S.conf = { res, ctx, rodada, comparacao: ant ? { ant, grupos: compararRodadas(ant, rodada) } : null, filtroStatus: new Set(), filtroMarc: new Set(), busca: '',
    ...(antes ? { aba: antes.aba, umaMais: antes.umaMais, soFalta: antes.soFalta } : {}) };
  // Item 8 (23/12/2026): veio de «Abrir na Conferência» numa NC → a tabela abre filtrada pela paciente da NC.
  const pend = S.confBuscaPendente; S.confBuscaPendente = null;
  if (pend && String(ctx.relatorio?.cab?.prestadorCod) === pend.cod && pend.busca) Object.assign(S.conf, { busca: pend.busca, aba: 'previa', soFalta: false });
  ctx.fonteNC = `conf|${x.id}|${un}`;
  // Conciliação com o Power BI (SOL-F9): explica os «Só no laudo» e sugere natureza e responsável.
  let cands = candidatosDaConferencia(res, ctx, S.cfg);
  if (S.pbi) {
    const opcPBI = { unidadeCod: un, tol, prestadorCod: x.rel.cab.prestadorCod, cfg: S.cfg, idxEq: indiceEquivalencias(S.eq), idxPrest: indicePrestadores(S.cfg) };
    for (const l of res.linhas) if (l.status === 'so-laudo' && l.l) { const c = conciliarLaudo(S.pbi, l.l, opcPBI); if (c) { l.pbi = c; l.motivos.push(c.texto); } const pl = ponteDoLaudo(S.pbi, l.l, opcPBI); if (pl) Object.defineProperty(l, 'ponteLaudo', { value: pl, enumerable: false }); }
    ctx.pbiResumo = enriquecerCandidatosComPBI(cands, S.pbi, opcPBI); ctx.pbiNome = S.pbi.nome;
  }
  // P1: com todos os médicos no escopo, os candidatos «Só no laudo» ficam só os do prestador (quando há cadastro dele na unidade).
  let fora = 0;
  if (!medicos) { const ligados = medicosDoPrestador(S.cfg, x.rel.cab.prestadorCod); if (ligados.length && laudosDaUnidade(S.apolo, S.cfg, un).some(l => ligados.includes(l.mn))) { const e = escopoCandidatosNC(cands, ligados); cands = e.dentro; fora = e.fora.length; } }
  // Pedido de 09/12/2026: NC «Prestador incorreto» corrigida no MV e validada aqui → «Regularizada» (fica como histórico).
  const ncsComp = S.nc.itens.filter(n => n.competencia === S.comp);
  const regs = regularizarNCsPrestadorCorrigido(res, situacaoCorrecoesMV(res, ctx, ncsComp, estadoCompetencia(S.compReg, S.comp).decisoes, S.rodadas), ncsComp, S.operador || '');
  if (regs.length) { salvarNC(`${regs.length} NC(s) «Prestador incorreto» regularizada(s): prestador corrigido no MV.`); aplicarDecisoes(res, indiceDecisoesComp()); }
  guardarCandidatosNC(ctx.fonteNC, `Conferência ${x.rel.cab.prestadorCod} - ${x.rel.cab.prestadorNome} · ${unidade}`, `Conf. ${x.rel.cab.prestadorCod} · un. ${un}`, cands, fora);
  return { res, ctx, rodada };
}
/* Depois de validar equivalências: roda de novo, com os mesmos parâmetros, a última conferência de cada
 * relatório afetado que estiver carregado nesta sessão (PDF do MV e Apolo). Devolve o que rodou e o que faltou. */
async function rodarDeNovoAfetadas(rodadas) {
  const feitas = [], faltam = [];
  for (const r of rodadas) {
    const hash = (r.arquivos || []).find(a => a.papel === 'MV')?.hash;
    const x = S.relatorios.find(y => y.hash === hash) || S.relatorios.find(y => String(y.rel.cab.prestadorCod) === String(r.prestadorCod) && y.rel.cab.repasse === r.repasse && (!unDoRel(y) || unDoRel(y) === String(r.unidadeCod)));
    if (!x || !S.apolo) { faltam.push(r); continue; }
    const novo = await rodarConferencia(x, r.unidadeCod, r.parametros?.tol ?? S.cfg.parametros.tolConferencia, r.parametros?.medico || '@prest');
    feitas.push({ antes: r, depois: novo.rodada });
  }
  return { feitas, faltam };
}

/* PDF geral da competência (21/12/2026): quadro «O que entra neste repasse» com a conta do PDF e a escolha dos manuais. */
function cartaoSeparacaoPdf(ctx) {
  const sp = ctx.relatorio.cab.separacao; if (!sp) return '';
  const nomeG = sp.grupo === 'usg' ? 'USG' : sp.grupo === 'img' ? 'IMG' : 'Curitiba';
  const td = v => `<td class="n">${v}</td>`, reps = l => esc(l.join(', ') || '—');
  const lin = [`<tr><td>Total impresso no PDF</td><td class="muted">${reps(sp.repassesPdf || [])}</td>${td(sp.linhasPdf)}${td(fmtBR(sp.totalPdf))}<td></td></tr>`];
  if (sp.geral) lin.push(`<tr><td>${sp.grupo === 'usg' ? 'Outras modalidades' : 'USG e Doppler (grupo 30 · TUSS 4090…)'}</td><td>${reps(sp.outroGrupo.repasses)}</td>${td(sp.outroGrupo.linhas)}${td('− ' + fmtBR(sp.outroGrupo.vlRepasse))}<td class="muted">Fica fora${sp.grupo === 'img' ? ' (conferido no repasse de USG)' : ' (conferido no repasse de IMG)'}</td></tr>`);
  if (sp.cancelar?.linhas) lin.push(`<tr><td>USG e Doppler dentro do repasse de IMG</td><td></td>${td(sp.cancelar.linhas)}${td(fmtBR(sp.cancelar.vlRepasse))}<td><span class="badge err">Cancelar no MV</span> <span class="small muted">fica na conferência, fora do pagamento</span></td></tr>`);
  for (const m of sp.manuais) lin.push(`<tr><td><label><input type="checkbox" data-manual="${esc(m.numero)}"${m.considerado ? ' checked' : ''}> Repasse manual ${esc(m.numero)} «${esc(m.descricao)}»</label></td><td>${esc(m.numero)}</td>${td(m.linhas)}${td((m.considerado ? '' : '− ') + fmtBR(m.vlRepasse))}<td class="muted">${m.considerado ? 'Considerado · desmarque para tirar' : 'Fora · marque para considerar'}</td></tr>`);
  lin.push(`<tr class="cf-sep-tot"><td><b>Conferido ${sp.geral ? 'no ' + nomeG : 'nesta conferência'}</b></td><td><b>${reps(sp.conferido.repasses)}</b></td>${td('<b>' + sp.conferido.linhas + '</b>')}${td('<b>' + fmtBR(sp.conferido.vlRepasse) + '</b>')}<td></td></tr>`);
  return `<div class="card" id="cfSeparacao"><h2>O que entra neste repasse${sp.geral ? ` de ${nomeG} <span class="badge warn">PDF com USG e IMG</span>` : ''}</h2>
    <p class="lead">${sp.geral ? `O PDF traz a competência inteira do prestador. Para o ${nomeG}, a ferramenta tirou as linhas de ${sp.grupo === 'usg' ? 'outras modalidades' : 'USG e Doppler (grupo 30 ou TUSS 4090…)'}.` : 'O PDF traz repasse(s) manual(is).'} Os repasses manuais só entram se você marcar «considerar».</p>
    <div class="tw"><table><thead><tr><th>Parte do PDF</th><th>Repasses</th><th class="n">Linhas</th><th class="n">Vl Repasse</th><th>Neste repasse</th></tr></thead><tbody>${lin.join('')}</tbody></table></div>
    ${sp.manuais.length ? '<p class="small muted">Ao marcar ou desmarcar um repasse manual, a conferência é refeita.</p>' : ''}</div>`;
}
function ligarSeparacaoPdf(c) {
  c.querySelectorAll('[data-manual]').forEach(ch => ch.onchange = async () => {
    const { ctx } = S.conf, x = S.relatorios.find(r => r.id === ctx.relId);
    if (!x || !exigirAberta(ctx.chaveCompetencia || S.comp, 'refazer a conferência')) { ch.checked = !ch.checked; return; }
    x.manuaisConsiderados = [...c.querySelectorAll('[data-manual]')].filter(y => y.checked).map(y => y.dataset.manual);
    await rodarConferencia(x, ctx.unidadeCod, ctx.parametros?.tol ?? S.cfg.parametros.tolConferencia, ctx.medicoSel || '@prest');
    desenharConferencia();
    avisar(`Conferência refeita ${ch.checked ? 'considerando' : 'sem'} o repasse manual ${ch.dataset.manual}.`, 'ok');
  });
}

/* SOL-F43 — A prévia de conferência é a conferência oficial: o que entra no fechamento é Devido + Aceito.
 * Resultado em abas (Prévia · O que falta decidir · NCs e correções no MV · Aceite do relatório · Detalhes e equivalências),
 * para não rolar uma página longa. A aba escolhida fica na sessão. */
// Item 13 (23/12/2026): «Excluir do MV» só aparece quando há o que excluir (src/ui/20b-excluir-mv.js).
const ABAS_CONF = [['previa', 'Prévia de conferência'], ['decidir', 'Decisões'], ['excluir', 'Excluir do MV'], ['nc', 'NCs e correções no MV'], ['aceite', 'Aceite do relatório'], ['detalhes', 'Histórico e detalhes']];
const pillClasse = k => k ? `<span class="st cl-${k}" title="${esc(CLASSES_FECH[k].def)}">${esc(CLASSES_FECH[k].nome)}</span>` : '<span class="small muted">sem valor</span>';
function irAbaConf(k) { if (!S.conf) return; S.conf.aba = k; desenharConferencia(); $('cfAbas')?.scrollIntoView({ block: 'start' }); }
/* Coluna ocultável «% USG · Vl Total» (pedido de 11/12/2026): % aplicado só em USG/Doppler e o Vl Total de toda linha do MV.
 * Em amarelo quando o % foge do contrato ou dos limites (mesma regra da validação do Fechamento). Lembrada neste navegador. */
const colPctConf = () => { try { return localStorage.getItem('rm2.conf.colPct') !== '0'; } catch (_) { return true; } };
const guardarColPctConf = v => { try { localStorage.setItem('rm2.conf.colPct', v ? '1' : '0'); } catch (_) { /* sem armazenamento: só nesta tela */ } };
const NOME_SIT_PCT = { 'pct-100': '100% (nenhum prestador recebe 100%)', 'pct-acima': 'acima de 75%', 'pct-abaixo': 'abaixo de 35%', 'pct-divergente': 'diferente do contrato' };
/* Item 14 da lista de 23/12/2026: o aviso do % de USG que o Fechamento já dava (100%, acima de 75%, abaixo de 35%,
 * diferente do contrato), num cartão no topo da Conferência, para corrigir no MV antes do aceite. Mesma regra
 * (pctUSGDaLinha, src/engine/45-regras.js) e mesma tolerância do Fechamento. «Ver as linhas» filtra a Prévia. */
// Item 7 (23/12/2026): aviso do contrato do prestador no topo do resultado (só quando há o que avisar).
function avisoContratoConf(ctx) {
  const a = avisoContratoPrestador(ctx.relatorio?.cab?.prestadorCod); if (!a || a.cls === 'ok') return '';
  return `<div class="small ct-conf ${a.cls}" style="margin-top:8px;padding:6px 10px;border-radius:8px;background:var(--${a.cls}bg);color:var(--${a.cls})">⚠ <b>Contrato: ${esc(a.texto)}</b>${a.id ? ` (${esc(a.id)}${a.fim ? `, fim em ${fmtData(paraData(a.fim))}` : ''})` : ''} · <a href="#contratos">abrir em Contratos</a></div>`;
}
function cartaoPctUSGConf(ctx, res) {
  const prest = (S.cfg.prestadores || []).find(y => String(y.cod) === String(ctx.relatorio.cab.prestadorCod)), tol = S.cfg.fechamento?.toleranciaPct ?? 0.5;
  const grupos = new Map(), fora = new Set(); let esperado = null;
  for (const x of res?.linhas || []) {
    if (!x.r) continue;
    const u = pctUSGDaLinha(S.cfg, prest, ctx.unidadeCod, x.r, x.tipo, tol); if (!u) continue;
    if (u.esperado !== null) esperado = u.esperado;
    if (!u.situacao) continue;
    fora.add(x); const g = grupos.get(u.situacao) || grupos.set(u.situacao, { n: 0, pcts: new Set() }).get(u.situacao);
    g.n++; g.pcts.add(r2(u.pct * 100));
  }
  if (S.conf) S.conf.pctFora = fora;
  if (!fora.size) return '';
  const fmtP = v => fmtPct(v) + '%';
  const itens = Object.keys(NOME_SIT_PCT).filter(k => grupos.has(k)).map(k => { const g = grupos.get(k), l = [...g.pcts].sort((a, b) => a - b);
    return `${g.n} linha(s) ${esc(NOME_SIT_PCT[k])}: aplicado <b>${l.slice(0, 4).map(fmtP).join(', ')}${l.length > 4 ? '…' : ''}</b>`; });
  return `<div class="aviso-fixo warn cf-pct-usg" style="margin-top:8px">⚠ <b>% de USG fora do esperado</b> em ${fora.size} linha(s)${esperado !== null ? ` · contrato <b>${fmtP(r2(esperado * 100))}</b>` : ''}. ${itens.join(' · ')}. Corrija no MV antes do aceite. <button type="button" class="sec mini" data-m-v3="pct-usg-fora">Ver as linhas</button></div>`;
}
function colunaPctConf(ctx) {
  const prest = (S.cfg.prestadores || []).find(y => String(y.cod) === String(ctx.relatorio.cab.prestadorCod)), tol = S.cfg.fechamento?.toleranciaPct ?? 0.5;
  return { t: '% USG · Vl Total', n: true, html: x => {
    if (!x.r) return '<span class="muted">—</span>';
    const u = pctUSGDaLinha(S.cfg, prest, ctx.unidadeCod, x.r, x.tipo, tol);
    const pct = !u ? '<span class="muted">—</span>' : `<span class="pct-usg${u.situacao ? ' fora' : ''}" title="${u.situacao ? `Fora do esperado: ${esc(NOME_SIT_PCT[u.situacao])}` : 'Percentual de repasse aplicado'}${u.esperado !== null ? ` · contrato ${fmtPct(u.esperado * 100)}%` : ''}">${fmtPct(u.pct * 100)}%${u.situacao === 'pct-divergente' && u.esperado !== null ? ` ≠ ${fmtPct(u.esperado * 100)}%` : ''}</span>`;
    return `${pct}<div class="pct-tot"><span class="muted">de</span> ${fmtBR(x.r.vlTotal)}</div>`;
  } };
}
const comColPct = (cols, ctx) => colPctConf() ? [...cols.slice(0, -1), colunaPctConf(ctx), cols.at(-1)] : cols;
/* Coluna ocultável «Convênio» e filtro «Convênio ou particular» (pedido de 11/12/2026): o convênio vem do MV ou, no
 * «Só no laudo», do Apolo. Particular e SUS ganham etiqueta; o tipo vem de Bases → Convênios. */
const convenioDaLinhaConf = x => x.r?.convenio || x.l?.convenio || '';
const colConvConf = () => { try { return localStorage.getItem('rm2.conf.colConv') !== '0'; } catch (_) { return true; } };
const guardarColConvConf = v => { try { localStorage.setItem('rm2.conf.colConv', v ? '1' : '0'); } catch (_) { /* sem armazenamento: só nesta tela */ } };
const colunaConvConf = () => ({ t: 'Convênio', html: x => { const nome = convenioDaLinhaConf(x), k = tipoConvenioDoNome(S.cfg, nome);
  return k === 'sem' ? '<span class="muted">—</span>' : `<span class="small">${esc(nome)}</span>${k === 'particular' ? ' <span class="badge warn">Particular</span>' : k === 'sus' ? ' <span class="badge">SUS</span>' : ''}`; } });
const comColConv = cols => colConvConf() ? [...cols.slice(0, -2), colunaConvConf(), ...cols.slice(-2)] : cols;

/* Power BI em cartão alternante (pedido de 11/12/2026): no espaço de hoje, mostra uma informação por vez (o arquivo,
 * depois cada situação dos laudos «Só no laudo»), troca sozinho a cada 4 s (para com o mouse em cima) e tem ‹ › para
 * passar à mão. Todo o texto fica no cartão (e na dica), só um item aparece por vez. */
let PBI_ALT = { i: 0, timer: null };
const CURTO_PBI = { 'sem-lancamento': 'Sem lançamento', 'outro-prestador': 'Outro prestador', 'outro-relatorio': 'No relatório do médico do laudo', 'conta-aberta': 'Conta aberta' };
function cartaoPbiAlternante(ctx) {
  const sit = Object.entries(ctx.pbiResumo).filter(([, n]) => n);
  const itens = [`<b>Power BI</b> <span class="small muted">${esc(ctx.pbiNome || '')}</span>`,
    ...(sit.length ? sit.map(([k, n]) => `<span class="muted">Só no laudo:</span> <span class="marc">${esc(CURTO_PBI[k] || SITUACAO_PBI[k].nome)} · ${n}</span>`) : ['<span class="muted">Só no laudo:</span> nenhum no Power BI'])];
  const dica = `Power BI (${ctx.pbiNome || ''}) — laudos «Só no laudo»: ${sit.map(([k, n]) => `${SITUACAO_PBI[k].nome} · ${n}`).join('; ') || 'nenhum'}`;
  if (PBI_ALT.i >= itens.length) PBI_ALT.i = 0;
  return `<div class="pbi-resumo pbi-linha pbi-alt" id="cfPBI" title="${esc(dica)}"><button type="button" class="pbi-nav" data-pbinav="-1" aria-label="Anterior">‹</button>
    <span class="pbi-itens" aria-live="polite">${itens.map((h, i) => `<span class="pbi-item"${i === PBI_ALT.i ? '' : ' hidden'}>${h}</span>`).join('')}</span>
    <button type="button" class="pbi-nav" data-pbinav="1" aria-label="Próximo">›</button><span class="pbi-pos small muted">${PBI_ALT.i + 1}/${itens.length}</span>
    <details class="pbi-det"><summary>detalhes</summary><div class="pbi-pop"><p class="small">${esc(dica)}.</p><p class="small muted">A natureza e o responsável (quem fechou a conta) já vêm sugeridos nos candidatos a NC; abra a linha para ver a conta e o atendimento.</p></div></details></div>`;
}
// «detalhes» do Power BI abre num painel por cima (fundo sólido); fecha ao clicar fora.
document.addEventListener('click', e => { const det = document.querySelector('#cfPBI .pbi-det[open]'); if (det && !det.contains(e.target)) det.open = false; });
function ligarPbiAlternante() {
  clearInterval(PBI_ALT.timer); const c = $('cfPBI'); if (!c) return;
  const itens = [...c.querySelectorAll('.pbi-item')], ir = d => { PBI_ALT.i = (PBI_ALT.i + d + itens.length) % itens.length; itens.forEach((e, i) => e.hidden = i !== PBI_ALT.i); c.querySelector('.pbi-pos').textContent = `${PBI_ALT.i + 1}/${itens.length}`; };
  c.querySelectorAll('[data-pbinav]').forEach(b => b.onclick = () => ir(+b.dataset.pbinav));
  if (itens.length < 2) { c.querySelectorAll('.pbi-nav,.pbi-pos').forEach(e => e.hidden = true); return; }
  PBI_ALT.timer = setInterval(() => { if (!document.body.contains(c)) return clearInterval(PBI_ALT.timer); if (!c.matches(':hover') && !c.querySelector('details[open]')) ir(1); }, 4000);
}
