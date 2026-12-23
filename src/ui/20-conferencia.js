/* ============================================================
 * Conferência cruzada MV × Apolo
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
/* v3.0.0-alpha.40 (prévia aprovada em 24/11/2026: docs/prototipos/quadro-comparacao/) — Comparação 1 a 1 MV × laudo num
 * quadro marcado, como planilha: faixa de título, colunas MV | Laudo | Resultado, diferença destacada e resumo no rodapé. */
/* Linha aberta da conferência, reorganizada (prévia aprovada em 25/11/2026: docs/prototipos/linha-aberta/):
 * situação numa linha → diagnóstico em uma frase → MV × laudo (com identificação) | esperado × lançado e candidatos
 * → evidências completas recolhidas → decisão e observação. */
const identMV = r => r ? `atendimento ${copiavel(r.atendimento)}<br><span class="small muted">conta ${esc(r.conta || '—')} · página ${esc(r.pagina ?? '—')}${r.repasse ? ` · repasse ${esc(r.repasse)}` : ''}${r.repeticao ? ` · repetida ${r.repeticao.i}/${r.repeticao.n}` : ''}</span>` : '—';
const identLaudo = l => {
  if (!l) return '—';
  const id = idApolo(l), v = id === 'DUPLICATE' ? `<span class="badge err">DUPLICATE</span> ${copiavel(l.idPac)}` : l.idPac ? copiavel(l.idPac) : '<span class="badge warn">SEM ID</span>';
  return `ID Apolo ${v}<br><span class="small muted">${esc(l.unidade || '')} · ${esc(l.modalidade || '')} · linha ${esc(l.linhaPlanilha ?? '—')} da planilha</span>`;
};
// Lado único (só no MV ou só no laudo): o quadro 1 a 1 não se aplica; mostra o que existe.
function ladoUnicoConf(x) {
  const r = x.r, l = x.l, lin = r
    ? [['Paciente', esc(r.paciente)], ['Data', fmtData(r.data)], ['Procedimento', esc(`${r.codigo} · ${r.procDesc || ''}`)], ['Convênio', esc(r.convenio || '—')], ['Identificação', identMV(r)]]
    : [['Paciente', esc(l.paciente)], ['Data', fmtData(l.data)], ['Laudo', esc(`${l.titulo}${l.descricao ? ` · ${l.descricao}` : ''}`)], ['Convênio', esc(convenioApolo(l))], ['Médico', esc(l.medico || '—')], ['Identificação', identLaudo(l)]];
  return `<section class="cf-cmp qd"><div class="qd-tit"><b>${r ? 'Linha do MV' : 'Laudo (Apolo)'}</b><span>sem par ${r ? 'no laudo' : 'no MV'}</span></div><div class="qd-rol"><table class="qd-tab"><tbody>${lin.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function quadroComposta(x) {
  const c = x.compostaDet; if (!c || !c.itens.length) return '';
  const linhas = c.itens.map(i => { const falta = i.lancado !== null && i.lancado < i.esperado;
    return `<tr class="${falta ? 'falta' : ''}"><td>${esc(i.rotulo)}</td><td class="n">${i.esperado}</td><td class="n">${i.lancado ?? '—'}</td><td>${falta ? 'falta' : i.lancado === null ? '' : 'ok'}</td></tr>`; });
  if (c.fora && x.r) linhas.push(`<tr class="sobra"><td>${esc(`${x.r.codigo} ${x.r.procDesc || ''}`)}</td><td class="n">0</td><td class="n">1</td><td>fora da regra</td></tr>`);
  return `<div><h4 class="la-h">Regra composta «${esc(c.nome)}»: esperado × lançado</h4><table class="la-esp"><thead><tr><th>Procedimento</th><th class="n">Esperado</th><th class="n">Lançado</th><th></th></tr></thead><tbody>${linhas.join('')}</tbody></table></div>`;
}
function cartoesCandidatos(x, i, k) {
  if (!x.cands.length) return `<div><h4 class="la-h">Laudos candidatos</h4><p class="muted small">Nenhum laudo do paciente na tolerância de data.</p></div>`;
  const ch = (nivel, t) => `<span class="chip-s ${nivel}">${esc(t)}</span>`;
  const escolher = x.r && k === 'pend' && !x.decisao && x.cands.length > 1;
  return `<div><h4 class="la-h">Laudos candidatos (${x.cands.length})</h4><div class="la-cands">${x.cands.map((cd, j) => {
    const af = Math.round((cd.af || 0) * 100), est = cd.proc?.estado, dd = Math.abs(cd.dd ?? 0);
    const chips = [dd === 0 ? ch('ok', 'mesma data') : ch('warn', `data ±${dd} dia(s)`),
      cd.nm >= 3 ? ch('ok', 'nome idêntico') : cd.nm === 2 ? ch('warn', 'nome truncado') : ch('err', 'nome semelhante'),
      est === 'validada' ? ch('ok', 'equivalência validada') : ch(est === 'divergente' ? 'err' : 'warn', ROTULO_EQ[est] || est || 'sem equivalência'),
      cd.mesmoMedico === false ? ch('err', 'outro médico') : '',
      ch(af >= 70 ? 'ok' : af >= 40 ? 'warn' : 'err', `título ${af}%`)].join('');
    return `<div class="la-cand${cd.l === x.l ? ' escolhido' : ''}"><b>«${esc(cd.l.titulo)}» · ${fmtData(cd.l.data)}</b><span class="small muted">${esc(cd.l.medico || 'sem médico')} · faixa ${cd.tier} (${esc(FAIXA[cd.tier] || '')})${cd.l === x.l ? ' · <b>par escolhido</b>' : ''}</span><div class="chips-s">${chips}</div>${escolher ? `<div><button class="sec mini" data-escolher="${i}|${j}">Este é o laudo certo</button></div>` : ''}</div>`;
  }).join('')}</div></div>`;
}
// Ponte pelo atendimento (25/11/2026): uma linha só, com os critérios recolhidos — para não poluir a tela.
function linhaPonte(x) {
  if (!S.pbi) return x.status === 'so-laudo' ? '<div class="la-ponte muted">Power BI não carregado: a busca do atendimento pelo laudo não foi feita.</div>' : '';
  const opc = { cfg: S.cfg, idxEq: indiceEquivalencias(S.eq), unidadeCod: S.conf?.ctx?.unidadeCod };
  const crit = cr => `<details class="la-crit"><summary>${pontosCriterios(cr)} de 6 critérios</summary><span>${cr.map(c => `<span class="chip-s ${c.ok === true ? 'ok' : c.ok === false ? 'err' : 'na'}">${esc(c.k)}${c.ok === null ? ' ?' : ''}</span>`).join('')}</span></details>`;
  const prest = at => at.prestadores.size ? ` · faturado para ${[...at.prestadores].map(esc).join(', ')} <span class="muted">(só informativo)</span>` : '';
  const noRel = at => { const y = (S.conf?.res?.linhas || []).find(z => z.r && String(z.r.atendimento) === String(at.atendimento)); return y ? ` · está na linha ${y.r.seq} deste relatório` : ' · <b>não está neste relatório</b>'; };
  if (x.r && x.ponte) {
    const at = x.ponte, cd = x.l ? x.cands.find(c => c.l === x.l) : null;
    return `<div class="la-ponte"><b>Power BI</b> atendimento ${copiavel(at.atendimento)} · ${esc(at.nome)}${cd?.ponte ? ' · <span class="chip-s ok">laudo achado pelo nome do Power BI</span>' : ''}${prest(at)}${x.l ? crit(criteriosPonte(x.l, at, opc)) : ''}</div>`;
  }
  const p = x.ponteLaudo; if (!x.l || !p) return '';
  if (p.nivel === 'nenhum') return '<div class="la-ponte"><b>Power BI</b> nenhum atendimento com nome e data compatíveis com o laudo.</div>';
  const um = (a, tit) => `<div class="la-ponte"><b>${tit}</b> atendimento ${copiavel(a.at.atendimento)} · ${esc(a.at.nome)}${noRel(a.at)}${prest(a.at)}${crit(a.criterios)}</div>`;
  if (p.nivel === 'firme') return um(p.melhor, 'Power BI');
  return `<div class="la-ponte-duvida">${um(p.melhor, 'Power BI · mais provável')}${p.alternativas.map(a => um(a, 'ou')).join('')}</div>`;
}
function detalheLinhaConf(x, i, k, obs, ctx) {
  const d = diagnosticoLinha(x), tags = [...x.marcadores].map(m => MARCADORES[m]).filter(Boolean);
  const meta = [`Linha ${x.r ? x.r.seq : '—'}${x.r ? ' do relatório' : ''}`, `origem ${x.origem}`, x.decisao ? 'com decisão' : k === 'pend' ? 'sem decisão (não entra no fechamento)' : ''].filter(Boolean).join(' · ');
  return `<div class="la">
    <div class="la-topo">${k ? pillClasse(k) : ''}${tags.map(t => `<span class="la-tag">${esc(t)}</span>`).join('')}<span class="la-meta">${esc(meta)}</span></div>
    <div class="la-diag ${d.nivel}"><b>${esc(d.titulo)}</b>${d.texto ? `<p>${atendimentosCopiaveis(esc(d.texto))}</p>` : ''}</div>
    <div class="la-grid"><div>${x.r && x.l ? comparacaoMVLaudo(x, ctx) : ladoUnicoConf(x)}${linhaPonte(x)}</div><div class="la-col">${quadroComposta(x)}${cartoesCandidatos(x, i, k)}</div></div>
    <details class="la-mais"><summary>Ver as evidências completas (${x.motivos.length})</summary><ul>${x.motivos.map(m => `<li>${atendimentosCopiaveis(esc(m))}</li>`).join('')}</ul></details>
    <div class="la-acoes">${botoesDecisao(x, i)}${k === 'pend' && !x.decisao ? '<span class="small muted">Depois de decidir, a próxima linha que falta decidir abre sozinha.</span>' : ''}</div>
    <div><label class="campo">Observação<textarea class="cf-obs" data-obs="${i}" rows="2" placeholder="anotação sua sobre esta linha (não muda a classe; fica na competência)"></textarea></label><div class="acoes" style="margin-top:4px"><button class="sec mini" data-obs-salvar="${i}">Salvar observação</button></div>
    ${obs.length ? `<div class="small muted">${obs.map(o => `${new Date(o.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${esc(o.por || '—')}: «${esc(o.texto)}»`).join('<br>')}</div>` : ''}</div>
  </div>`;
}
function comparacaoMVLaudo(x, ctx = null) {
  if (!x.r || !x.l) return '';
  const cd = (x.cands || []).find(c => c.l === x.l), igual = (a, b) => norm(a || '') === norm(b || '');
  const b = (ok, t) => `<span class="badge ${ok ? 'ok' : 'warn'}">${esc(t)}</span>`;
  const mesmoDia = isoDia(x.r.data) === isoDia(x.l.data), eqOk = cd?.proc?.estado === 'validada';
  const cv = convenioCompativel(x.r.convenio, x.l.convenio, S.cfg);   // o MV corta o nome do convênio (mesma regra do motor)
  const cab = ctx?.relatorio?.cab, medMV = cab ? `${cab.prestadorCod} - ${cab.prestadorNome}` : '';
  const mesmoMed = cab && x.l.medico ? medicosDoPrestador(S.cfg, cab.prestadorCod).includes(norm(x.l.medico)) : null;
  const linhas = [
    ['Paciente', x.r.paciente, x.l.paciente, b(!cd || cd.nm >= 3, cd ? `nome ${NIVEL_NOME[cd.nm] || '—'}` : 'igual'), !!(cd && cd.nm < 3)],
    ['Data', fmtData(x.r.data), fmtData(x.l.data), b(mesmoDia, mesmoDia ? 'igual' : 'diferente'), !mesmoDia],
    ['Procedimento', `${x.r.codigo} · ${x.r.procDesc || ''}`, x.l.titulo, cd ? b(eqOk, eqOk ? 'equivalência validada' : (ROTULO_EQ[cd.proc.estado] || cd.proc.estado)) : '', !!(cd && !eqOk)],
    ['Convênio', x.r.convenio, convenioApolo(x.l), cv === false ? b(false, 'diferente') : b(true, igual(x.r.convenio, x.l.convenio) || cv === null ? 'igual' : 'mesmo convênio (nome cortado no MV)'), cv === false],
    ['Médico', medMV, x.l.medico, mesmoMed === null ? '' : b(mesmoMed, mesmoMed ? 'mesmo prestador' : 'outro médico'), mesmoMed === false],
    ['Identificação', { html: identMV(x.r) }, { html: identLaudo(x.l) }, '', false]
  ];
  const difs = linhas.filter(l => l[4]), iguais = linhas.filter(l => !l[4] && l[3]).length;
  const origem = [x.r.seq ? `linha ${x.r.seq} do relatório` : '', x.l.idLaudo ? `laudo ${x.l.idLaudo}${x.l.linhaPlanilha ? ` (linha ${x.l.linhaPlanilha} da planilha)` : ''}` : ''].filter(Boolean).join(' · ');
  return `<section class="cf-cmp qd" aria-label="Comparação 1 a 1 MV × laudo">
    <div class="qd-tit"><b>Comparação 1 a 1 · MV × laudo</b>${origem ? `<span>${esc(origem)}</span>` : ''}</div>
    <div class="qd-rol"><table class="qd-tab"><thead><tr><th></th><th class="mv">MV (relatório de repasse)</th><th>Laudo (Apolo)</th><th class="res">Resultado</th></tr></thead><tbody>
    ${linhas.map(([rot, mv, la, res, dif]) => `<tr${dif ? ' class="dif"' : ''}><td>${rot}</td><td class="mv">${mv?.html ?? esc(mv || '—')}</td><td>${la?.html ?? esc(la || '—')}</td><td class="res">${res}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="qd-rod"><b>${iguais} igua${iguais === 1 ? 'l' : 'is'} · ${difs.length ? `${difs.length} diferença${difs.length > 1 ? 's' : ''}:` : 'nenhuma diferença'}</b>${difs.length ? ` ${esc(difs.map(l => l[0]).join(', '))} <span class="muted">— decida abaixo</span>` : ''}</div>
  </section>`;
}
/* Histórico deste relatório (antes só na tela «Rodadas»): cada rodada, o valor para pagamento e o aceite. */
function cartaoHistoricoRelatorio(ctx) {
  const idx = indiceDecisoesComp(ctx.chaveCompetencia);
  const rs = (S.rodadas || []).filter(r => r.tipo === 'conferencia' && competenciaDaRodada(r) === ctx.chaveCompetencia && String(r.prestadorCod) === String(ctx.relatorio.cab.prestadorCod) && String(r.unidadeCod) === String(ctx.unidadeCod)).sort((a, b) => b.em.localeCompare(a.em));
  if (!rs.length) return '';
  const pagar = r => r.resumida || !usaRegraF43(r) ? '—' : fmtBR(totaisPorClasse(r.linhas, l => classeDaLinhaRodada(l, idx)).pagar);
  return `<div class="card"><h2>Histórico deste relatório <span class="small muted">${rs.length} rodada(s) · <a href="#rodadas">todas as rodadas</a></span></h2><div class="tw"><table><thead><tr><th>Quando</th><th>Quem</th><th>PDF do MV</th><th class="n">Para pagamento</th><th>Resultado</th><th>Aceite</th></tr></thead><tbody>
    ${rs.map(r => `<tr${r.id === ctx.rodadaId ? ' class="cf-hist-atual"' : ''}><td>${new Date(r.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${r.id === ctx.rodadaId ? ' <span class="badge info">esta</span>' : ''}</td><td>${esc(r.operador || '—')}</td><td class="small">${esc((r.arquivos || []).find(a => a.papel === 'MV')?.nome || '—')}</td><td class="n">${pagar(r)}</td>
      <td class="small">${esc(Object.entries(r.contagens || {}).filter(([, n]) => n).map(([k, n]) => `${STATUS_CONF[k]?.nome || k}: ${n}`).join(' · '))}</td><td>${r.aceite ? `<span class="badge ok">${esc(r.aceite.por)} · ${new Date(r.aceite.em).toLocaleDateString('pt-BR')}</span>` : r.resumida ? '<span class="small muted">resumida</span>' : '<span class="badge warn">sem aceite</span>'}</td></tr>`).join('')}</tbody></table></div></div>`;
}
// Excel da conferência ao lado do PDF: 05 - Relatórios de repasse MV › USG | IMG | Curitiba › unidade (estrutura padronizada).
function subpastaDaConferencia(ctx) {
  const x = S.relatorios.find(r => r.id === ctx.relId), g = x ? grDoRel(x) : '', u = unidadePorCod(S.cfg, ctx.unidadeCod);
  if (!GRUPOS_REL[g]) return [];
  return g === 'curitiba' ? [GRUPOS_REL.curitiba] : [GRUPOS_REL[g], ...(u ? [nomePastaUnidadeRel(u)] : [])];
}
const fObsAtual = () => S.conf?.fObs === true ? 'com' : (S.conf?.fObs || '');
/* P1 (auditoria 16/11/2026) — Excel sem congelar a tela sem retorno: o botão mostra «Processando…» enquanto monta e gera.
 * «Exportar só o filtrado» leva só as linhas visíveis (o Resumo e as abas são do filtro, e a aba Informações diz qual). */
// v3.0.0-alpha.38: ordem da tabela da Conferência — preferência de cada pessoa (fica neste navegador).
const ordemConf = () => { const o = lerLocal(CHAVES.ordemConf); return o && ORDENS_CONF[o.k] ? o : { k: 'rel', inv: false }; };
const guardarOrdemConf = o => gravarLocal(CHAVES.ordemConf, o);
const thOrdem = (k, rot) => { const o = ordemConf(), on = o.k === k; return `<span class="th-ord" data-ordk="${k}" role="button" tabindex="0" aria-sort="${on ? (o.inv ? 'descending' : 'ascending') : 'none'}" title="Ordenar por ${esc(rot)}">${esc(rot)}${on ? `<span class="seta">${o.inv ? '▼' : '▲'}</span>` : ''}</span>`; };
function exportarExcelConf(bt, res, ctx) {
  const idxObs = indiceObservacoes(estadoCompetencia(S.compReg, ctx.chaveCompetencia || S.comp).observacoes);
  return comProcessando(bt, () => entregarArquivo(xlsxConferencia(res, { ...ctx, idxObs, compostas: S.eq.compostas || [], colunasExportacao: colunasExportacaoAtuais(), ordem: ordemConf() }),
    nomeArquivoAnalise('conferencia', ctx).replace(/\.xlsx$/i, ctx.filtroTexto ? '_filtrado.xlsx' : '.xlsx'), 'conf', ctx.chaveCompetencia || S.comp, subpastaDaConferencia(ctx)), 'a exportação do Excel');
}
function textoFiltroConf(vis) {
  const c = S.conf, partes = [];
  if (c.filtroClasse) partes.push(`classe ${CLASSES_FECH[c.filtroClasse].nome}`);
  if (c.filtroStatus.size) partes.push(`situação ${[...c.filtroStatus].map(k => STATUS_CONF[k]?.nome || k).join(', ')}`);
  if (c.filtroMarc.size) partes.push(`marcador ${[...c.filtroMarc].map(k => k === 'pct-usg-fora' ? '% de USG fora do esperado' : k.startsWith('dec-') ? TIPOS_DECISAO[k.slice(4)] : MARCADORES[k] || k).join(', ')}`);
  if (c.fProc && c.fProc !== '*') partes.push(`procedimento ${c.fProc}`);
  if (c.fDataAte && c.fDataAte !== '*') partes.push(`data ${c.fData && c.fData !== '*' ? `de ${fmtData(paraData(c.fData))} ` : ''}até ${fmtData(paraData(c.fDataAte))}`);
  else if (c.fData && c.fData !== '*') partes.push(`data ${fmtData(paraData(c.fData))}`);
  if (c.fConv && c.fConv !== '*') partes.push(`convênio ${c.fConv}`);
  if (c.fTipoConv && c.fTipoConv !== '*') partes.push(TIPO_CONV_NC[c.fTipoConv].replace(/ \(.*\)/, '').toLowerCase());
  if (c.fTit && c.fTit !== '*') partes.push(`título «${c.fTit}»`);
  if (c.fMed && c.fMed !== '*') partes.push(`médico ${c.fMed}`);
  if (fObsAtual()) partes.push(fObsAtual() === 'com' ? 'com observação' : 'sem observação');
  if (c.busca) partes.push(`busca «${c.busca}»`);
  if (c.filtroLinhas) partes.push(c.filtroLinhas.titulo);
  if (c.soFalta !== false && !c.filtroLinhas && !c.filtroStatus.size && !c.filtroClasse) partes.push('só o que falta decidir');
  return `${vis.length} linha(s) · ${partes.join(' · ') || 'filtro da tela'}`;
}
/* P1 — Reconferir em um clique: relê o PDF (da pasta da competência, ou um arquivo escolhido) e confere de novo com a mesma
 * unidade, médico, tolerância e aba. Antes eram 4 ou 5 passos (Início → atualizar → Conferência → escolher → executar). */
const pastaConectadaConf = () => typeof SY !== 'undefined' && !!SY.handle && !SY.legado;
function botaoReconferir(ctx) {
  const x = S.relatorios.find(r => r.id === ctx.relId), daPasta = pastaConectadaConf() && !!x?.caminhoPasta;
  return `<button class="sec" id="cfReconferir" title="Mantém unidade, médico, tolerância e a aba aberta">${daPasta ? 'Reler o PDF da pasta e conferir de novo' : 'Carregar o PDF novo e conferir de novo'}</button><input type="file" id="cfReArq" accept=".pdf,application/pdf" hidden>`;
}
function ligarReconferir(c) {
  const bt = c.querySelector('#cfReconferir'), arq = c.querySelector('#cfReArq'); if (!bt) return;
  bt.onclick = () => {
    const x = S.relatorios.find(r => r.id === S.conf.ctx.relId);
    if (pastaConectadaConf() && x?.caminhoPasta) return comProcessando(bt, () => reconferir(null), 'a reconferência');
    arq.value = ''; arq.click();
  };
  arq.onchange = () => arq.files[0] && comProcessando(bt, () => reconferir(arq.files[0]), 'a reconferência');
}
async function reconferir(arquivo) {
  if (!exigirAberta(S.comp, 'executar uma conferência')) return;
  const { ctx } = S.conf, aba = S.conf.aba || 'previa', atual = S.relatorios.find(r => r.id === ctx.relId);
  const prest = String(ctx.relatorio.cab.prestadorCod), hashAntes = (ctx.arquivos || []).find(a => a.papel === 'MV')?.hash || '';
  let x = null;
  if (!arquivo) {
    await atualizarDaPasta({ silencioso: true });
    x = S.relatorios.find(r => r.caminhoPasta && r.caminhoPasta === atual?.caminhoPasta)
      || S.relatorios.find(r => r.caminhoPasta && String(r.rel.cab.prestadorCod) === prest && r.unidadePasta === atual?.unidadePasta && (r.grupoPasta || '') === (atual?.grupoPasta || ''));
    if (!x) return avisar('O PDF deste relatório não foi encontrado na pasta da competência. Use «Carregar o PDF novo» ou confira no Início.', 'warn');
  } else {
    const n0 = S.relatorios.length; await carregarPDFs([arquivo]);
    if (S.relatorios.length === n0) { x = S.relatorios.find(r => r.nome === arquivo.name && String(r.rel.cab.prestadorCod) === prest); if (!x) return; }
    else {
      x = S.relatorios.at(-1);
      if (String(x.rel.cab.prestadorCod) !== prest) { S.relatorios.pop(); return avisar(`${arquivo.name} é do prestador ${x.rel.cab.prestadorCod} - ${x.rel.cab.prestadorNome}, não do ${prest}. Nada foi conferido.`, 'warn'); }
      if (atual) { for (const k of ['unidadePasta', 'grupoPasta', 'caminhoPasta']) if (atual[k] !== undefined) x[k] = atual[k]; x.finalidade = atual.finalidade || x.finalidade; S.relatorios = S.relatorios.filter(r => r !== atual); }
    }
  }
  await rodarConferencia(x, ctx.unidadeCod, ctx.parametros?.tol ?? S.cfg.parametros.tolConferencia, ctx.medicoSel || '@prest');
  S.conf.aba = aba;
  RENDER.conferencia();
  avisar(x.hash === hashAntes ? 'Conferido de novo com o mesmo PDF (o arquivo não mudou). As decisões e equivalências atuais já valem.' : 'PDF novo lido e conferido de novo: veja a aba «NCs e correções no MV» para a reconferência.', x.hash === hashAntes ? 'info' : 'ok');
}
// Curitiba (V3): avisos para agir no MV — HM a excluir, HM sem exame base, pacotes e exames fora do que a V3 faz.
function cartaoAvisosV3(a) {
  if (!a.total) return '<div class="v3-avisos small muted"><b>Curitiba (V3):</b> nenhum HM a excluir, pacote ou exame fora do que a V3 faz neste relatório.</div>';
  const R = v => `R$ ${fmtBR(v)}`, filtro = (m, t) => `<button class="sec mini" data-m-v3="${m}">${t}</button>`;
  const itens = [];
  if (a.convExcluir.n) itens.push(`<li><b class="v3-exc">⚠ ${a.convExcluir.n} linha(s) de convênio que não compõe o repasse (${R(a.convExcluir.valor)})</b> — ${esc(a.convExcluir.convenios.join(', '))}: fora da contagem de exames e do cálculo. Peça a exclusão no MV e reconfira. ${filtro('conv-excluir-v3', 'Ver linhas')}</li>`);
  if (a.hmExcluir.n) itens.push(`<li><b class="v3-exc">⚠ ${a.hmExcluir.n} HM a excluir do MV (${R(a.hmExcluir.valor)})</b> — não são pagos a ninguém: ${a.hmExcluir.grupos.map(g => `${esc(g.grupo)} · ${g.n}${g.rotuloMotivo ? ` <span class="muted">(${esc(g.rotuloMotivo)})</span>` : ''}`).join('; ')}. Peça a exclusão no MV e reconfira. ${filtro('hm-v3-excluir', 'Ver linhas')}${a.hmExcluir.usgUnimed.n ? `<br><b>Atenção:</b> ${a.hmExcluir.usgUnimed.n} deles (${R(a.hmExcluir.usgUnimed.valor)}) são HM de USG/Doppler Unimed lançados num desses grupos: confira se o grupo do MV está certo antes de excluir.` : ''}</li>`);
  if (a.hmSemBase.n) itens.push(`<li><b>${a.hmSemBase.n} HM de USG Unimed sem o exame base no relatório (${R(a.hmSemBase.valor)})</b> — ficam pendentes: ache o exame de USG ou aceite com justificativa. ${filtro('hm-v3-sem-base', 'Ver linhas')}</li>`);
  if (a.pacotes.n) itens.push(`<li><b>${a.pacotes.n} pacote(s) de ressonância/mamografia considerados (${R(a.pacotes.valor)})</b> pelo valor de repasse do MV${a.substituidos.n ? `; ${a.substituidos.n} exame(s) base Bradesco a 100% substituídos (${R(a.substituidos.valor)}, fora do fechamento)` : ''}. Confira se cada pacote corresponde ao exame base. ${filtro('pacote-v3', 'Ver pacotes')}${a.substituidos.n ? ' ' + filtro('base-pacote-v3', 'Ver bases') : ''}</li>`);
  else if (a.substituidos.n) itens.push(`<li><b>${a.substituidos.n} exame(s) base substituídos pelo pacote</b>. ${filtro('base-pacote-v3', 'Ver linhas')}</li>`);
  if (a.foraEscopo.n) itens.push(`<li><b>${a.foraEscopo.n} linha(s) de modalidade que a V3 não faz</b> (ex.: tomografia): verifique o lançamento. ${filtro('fora-escopo-v3', 'Ver linhas')}</li>`);
  return `<div class="v3-avisos" id="cfAvisosV3" role="status"><b>Curitiba (V3) — avisos para o MV</b><ul class="small">${itens.join('')}</ul></div>`;
}
// Aba «NCs e correções no MV»: o que devia ter saído do MV e o que já saiu (reconferência, SOL-F42).
/* Pedido de 11/12/2026 — faturamento retroativo: procedimentos com data do mês anterior à produção × NCs da competência
 * passada. Bateu: confirmar regulariza a NC e aceita a linha para pagamento. Não bateu: alerta para conferir. */
function cartaoRetroativos(ret) {
  if (!ret || (!ret.comNC.length && !ret.semNC.length)) return '';
  const lin = x => `${esc(x.r.paciente)} · ${esc(fmtData(x.r.data))} · ${esc(x.r.codigo)} ${esc(x.r.procDesc || '')} · R$ ${fmtBR(x.r.vlRepasse)}`;
  const pend = ret.comNC.filter(y => y.nc.situacao !== 'regularizada');
  return `<div class="card rt-card"><h2>Procedimentos de ${esc(ret.mes)} (mês anterior)</h2>
    ${ret.comNC.length ? `<div class="aviso-mv ok"><b>✓ ${ret.comNC.length} procedimento(s) com data de ${esc(ret.mes)} batem com NC registrada na competência passada</b> — faturamento retroativo.${pend.length ? ' Confirme para a NC passar a «Regularizada» e a linha entrar no repasse.' : ' NCs já regularizadas.'}
      <ul class="small rl-lista">${ret.comNC.map(y => `<li>${lin(y.x)} — NC «${esc(NATUREZA_NC[y.nc.natureza]?.nome || y.nc.natureza)}» (${esc(rotuloCompetencia(y.nc.competencia))})${y.nc.situacao === 'regularizada' ? ' <span class="badge ok">regularizada</span>' : ''}</li>`).join('')}</ul>
      ${pend.length ? '<div class="acoes" style="margin:6px 0 0"><button id="rtConfirmar">Confirmar faturamento retroativo</button></div>' : ''}</div>` : ''}
    ${ret.semNC.length ? `<div class="aviso-mv"><b>⚠ ${ret.semNC.length} procedimento(s) com data de ${esc(ret.mes)} sem NC registrada</b> — confira antes de aceitar. Se for retroativo atrasado que deve ser pago agora, marque e aceite.
      <ul class="small rl-lista rt-sel">${ret.semNC.map(y => `<li><label><input type="checkbox" data-rtsel="${y.i}"> ${lin(y.x)}</label></li>`).join('')}</ul>
      <div class="acoes" style="margin:6px 0 0"><button id="rtAceitar" disabled>Aceitar como retroativo nesta competência</button><button class="sec" id="rtTodos">Marcar todos</button></div></div>` : ''}
    ${ret.aceitos?.length ? `<div class="aviso-mv ok"><b>✓ ${ret.aceitos.length} procedimento(s) de ${esc(ret.mes)} aceitos como retroativo, pagos na competência ${esc(rotuloCompetencia(S.conf?.ctx?.chaveCompetencia || S.comp))}</b>
      <ul class="small rl-lista">${ret.aceitos.map(y => `<li>${lin(y.x)} — «${esc(y.d.justificativa || '')}»${y.d.por ? ` · ${esc(y.d.por)}` : ''}${y.d.em ? ` · ${new Date(y.d.em).toLocaleDateString('pt-BR')}` : ''}</li>`).join('')}</ul></div>` : ''}</div>`;
}
// Pedido de 11/12/2026: aceitar como retroativo atrasado os procedimentos do mês anterior sem NC (aceite de sempre, justificativa sugerida).
const rtAtualizarBotao = () => { const b = $('rtAceitar'); if (!b) return; const n = document.querySelectorAll('[data-rtsel]:checked').length; b.disabled = !n; b.textContent = `Aceitar como retroativo nesta competência${n ? ` (${n})` : ''}`; };
document.addEventListener('change', e => { if (e.target.closest('[data-rtsel]')) rtAtualizarBotao(); });
document.addEventListener('click', async e => {
  if (e.target.closest('#rtTodos')) { const cx = [...document.querySelectorAll('[data-rtsel]')], todos = cx.every(c => c.checked); cx.forEach(c => { c.checked = !todos; }); e.target.textContent = todos ? 'Marcar todos' : 'Desmarcar todos'; rtAtualizarBotao(); return; }
  if (!e.target.closest('#rtAceitar')) return;
  const ret = S.conf?.retro, idxs = [...document.querySelectorAll('[data-rtsel]:checked')].map(c => +c.dataset.rtsel); if (!idxs.length) return;
  const comp = rotuloCompetencia(S.conf.ctx.chaveCompetencia || S.comp);
  if (await considerarLinhas(S.conf.res, idxs, `Procedimento(s) de ${ret.mes} sem NC: retroativo atrasado, pago na competência ${comp}.`, `Retroativo atrasado de ${ret.mes}, pago na competência ${comp}`)) { aplicarDecisoes(S.conf.res, indiceDecisoesComp()); desenharConferencia(); }
});
document.addEventListener('click', async e => {
  if (!e.target.closest('#rtConfirmar')) return;
  const ret = S.conf?.retro, pend = (ret?.comNC || []).filter(y => y.nc.situacao !== 'regularizada'); if (!pend.length) return;
  const aceitar = [...new Set(pend.filter(y => !CLASSES_FECH[classeDaLinhaConf(y.x)]?.entra).map(y => y.i))];
  if (aceitar.length && !await considerarLinhas(S.conf.res, aceitar, `Faturamento retroativo de ${ret.mes}: procedimento que tinha NC na competência passada.`, `Faturamento retroativo da NC da competência passada (${ret.mes})`)) return;
  if (!aceitar.length && !await exigirOperador()) return;
  const feitas = regularizarNCsRetroativas({ comNC: pend }, S.operador || '');
  salvarNC(`${feitas.length} NC(s) regularizada(s): faturamento retroativo.`);
  desenharConferencia();
});

function cartaoCorrecoesMV(corr) {
  const lin = x => x ? `${esc(x.r.paciente)} · ${esc(fmtData(x.r.data))} · ${esc(x.r.codigo)} ${esc(x.r.procDesc)} · R$ ${fmtBR(x.r.vlRepasse)}` : '';
  const cont = [...corr.ncs.filter(x => x.situacao === 'continua'), ...corr.resolvidos.filter(x => x.situacao === 'continua')];   // HM e não pagos: aba «Excluir do MV»
  const SIT = { corrigida: ['ok', 'Corrigida no MV (não está mais no relatório)'], aguardando: ['warn', 'Aguardando correção no MV (reimporte o PDF depois de corrigir)'], continua: ['err', 'Não corrigida: continua no MV'], lancada: ['ok', 'Corrigida: lançada no MV (o laudo agora tem par; a NC não passa para a linha)'], 'lancada-outro': ['ok', 'Corrigida: lançada no MV em outro prestador'], proxima: ['info', 'Próxima competência (faturamento retroativo): não precisa reimportar'] };
  return `<div class="card cm-card"><h2>Correções no MV</h2>
    ${cont.length ? `<div class="aviso-mv" role="alert"><b>⚠ ${cont.length} item(ns) que deviam ter saído do MV continuam no relatório reimportado — R$ ${fmtBR(cont.reduce((s, x) => s + (x.linha?.r?.vlRepasse || 0), 0))} ainda compõem a produção que o MV vai pagar.</b> A ferramenta já tira esses valores do fechamento. Retire no MV e reimporte o PDF; se a NC estava errada, marque «não procede».</div>` : '<p class="small muted">Nada que devia ter saído do MV continua no relatório.</p>'}
    <h3>NCs deste relatório</h3>${corr.ncs.length ? `<div class="tw"><table class="cm-tab"><thead><tr><th>Situação no MV</th><th>Linha</th><th>NC</th></tr></thead><tbody>${corr.ncs.map((x, i) => `<tr class="cm-l" data-cmab="nc${i}"><td><span class="badge ${SIT[x.situacao][0]}">${SIT[x.situacao][1]}</span></td><td class="small">${x.linha ? lin(x.linha) : esc(`${x.nc.paciente || '—'} · ${x.nc.codigo || ''} ${x.nc.titulo || ''}`)}${x.outro ? ` <span class="muted">— agora no relatório de ${esc(`${x.outro.prestadorCod}${x.outro.prestadorNome ? ' - ' + x.outro.prestadorNome : ''}`)}</span>` : ''}</td><td class="small">${esc(NATUREZA_NC[x.nc.natureza]?.nome || x.nc.natureza || '')} · ${esc(x.nc.criadaPor || '—')} · ${new Date(x.nc.criadaEm).toLocaleDateString('pt-BR')}</td></tr><tr class="cm-det" data-cmdet="nc${i}" hidden><td colspan="3">${detalheCorrecaoMV(x.linha, x.nc, null, `nc${i}`)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="small muted">Nenhuma NC registrada para linhas deste relatório.</p>'}
    <h3>Resolvidos no MV</h3>${corr.resolvidos.length ? `<ul class="small cm-res">${corr.resolvidos.map((x, i) => `<li class="cm-l" data-cmab="rs${i}"><span class="badge ${SIT[x.situacao][0]}">${['corrigida', 'lancada', 'lancada-outro'].includes(x.situacao) ? 'Confirmado pela reconferência' : x.situacao === 'continua' ? 'Não confirmado: continua no MV' : 'Aguardando reconferência'}</span> ${x.linha ? lin(x.linha) : esc(x.d.resumo?.codigo || '')} — «${esc(x.d.justificativa)}» (${esc(x.d.por || '—')})<div class="cm-det" data-cmdet="rs${i}" hidden>${detalheCorrecaoMV(x.linha, null, x.d, `rs${i}`)}</div></li>`).join('')}</ul><p class="small muted">Ficam pendentes até a reconferência confirmar (a linha sai do novo PDF) ou até você aceitar para pagamento.</p>` : '<p class="small muted">Nenhum.</p>'}
    ${corr.hm.length || corr.excluir?.length ? `<p class="small muted">HM e procedimentos que não são pagos ficam na aba «Excluir do MV».</p>` : ''}</div>`;
}

/* NCs e resolvidos no MV abrem ao clicar (prévia aprovada em 25/11/2026: docs/prototipos/ncs-do-relatorio/): dados da linha
 * e da NC, paciente / ID / conta copiáveis, «Copiar tudo» e «Abrir a NC». */
const CM_ITENS = new Map();   // chave → { nc, texto } para «Copiar tudo» e «Abrir a NC»
function detalheCorrecaoMV(x, nc, d, chave) {
  const r = x?.r || {}, pac = r.paciente || nc?.paciente || '', id = r.atendimento || nc?.idAtendimento || '', conta = r.conta || nc?.conta || '';
  const proc = r.codigo ? `${r.codigo} · ${r.procDesc || ''}` : `${nc?.codigo || ''} ${nc?.titulo || ''}`.trim();
  const data = r.data ? fmtData(r.data) : nc?.data ? fmtData(paraData(nc.data)) : '—';
  const nat = nc ? (NATUREZA_NC[nc.natureza]?.nome || nc.natureza || '') : 'Resolvido no MV';
  const det = nc ? (nc.detalhe || '') : (d?.justificativa || '');
  const texto = [pac, id && `ID ${id}`, conta && `conta ${conta}`, data, proc, r.vlRepasse != null ? `R$ ${fmtBR(r.vlRepasse)}` : '', `${nat}${det ? `: ${det}` : ''}`].filter(Boolean).join(' · ');
  CM_ITENS.set(chave, { nc, texto });
  const cv = v => v ? copiavel(v) : '—';
  return `<dl class="cm-dl"><div><dt>Paciente</dt><dd>${cv(pac)}</dd><dt>ID / atendimento</dt><dd>${cv(id)}</dd><dt>Conta</dt><dd>${cv(conta)}</dd></div>
    <div><dt>Data</dt><dd>${esc(data)}</dd><dt>Procedimento</dt><dd>${esc(proc || '—')}</dd><dt>Valor do repasse</dt><dd>${r.vlRepasse != null ? `R$ ${fmtBR(r.vlRepasse)}` : '—'}</dd></div>
    <div><dt>${nc ? 'Natureza' : 'Situação'}</dt><dd>${esc(nat)}</dd><dt>${nc ? 'Detalhe' : 'Justificativa'}</dt><dd>${esc(det || '—')}</dd>${nc ? `<dt>Responsável · situação da NC</dt><dd>${esc(nc.responsavel || '—')} · ${esc(SITUACAO_NC[nc.situacao] || nc.situacao || '')}</dd><dt>Unidade · convênio</dt><dd>${esc(nc.unidade || '—')} · ${esc(nc.convenio || r.convenio || '—')}</dd>` : `<dt>Por</dt><dd>${esc(d?.por || '—')}</dd>`}</div>
    <div class="cm-acoes"><button type="button" class="mini" data-cmtudo="${chave}">Copiar tudo</button>${nc ? `<button type="button" class="sec mini" data-cmnc="${chave}">Abrir a NC</button>` : ''}${nc ? `<span class="small muted">Registrada por ${esc(nc.criadaPor || '—')} em ${new Date(nc.criadaEm).toLocaleDateString('pt-BR')}</span>` : ''}</div></dl>`;
}
document.addEventListener('click', async e => {
  const card = e.target.closest('.cm-card'); if (!card) return;
  const cp = e.target.closest('[data-copiar]');
  if (cp) { e.stopPropagation(); try { await navigator.clipboard.writeText(cp.dataset.copiar); const k = cp.closest('.cpv') || cp; k.classList.add('ok'); setTimeout(() => k.classList.remove('ok'), 1200); } catch (_) { avisar('Não foi possível copiar: selecione o texto e use Ctrl+C.', 'warn'); } return; }
  const tudo = e.target.closest('[data-cmtudo]');
  if (tudo) { try { await navigator.clipboard.writeText(CM_ITENS.get(tudo.dataset.cmtudo)?.texto || ''); tudo.textContent = 'Copiado ✓'; setTimeout(() => { tudo.textContent = 'Copiar tudo'; }, 1500); } catch (_) { avisar('Não foi possível copiar.', 'warn'); } return; }
  const abrir = e.target.closest('[data-cmnc]');
  if (abrir) { const nc = CM_ITENS.get(abrir.dataset.cmnc)?.nc; if (nc) { location.hash = 'nc'; setTimeout(() => editarNC(nc), 150); } return; }
  if (e.target.closest('.cm-det')) return;
  const l = e.target.closest('[data-cmab]'); if (!l) return;
  const det = card.querySelector(`[data-cmdet="${l.dataset.cmab}"]`); if (!det) return;
  det.hidden = !det.hidden; l.classList.toggle('aberto', !det.hidden);
});

function resumoComparacao({ ant, grupos }) {
  const n = k => grupos[k].length;
  return `<div class="card" style="background:var(--infobg);border-color:transparent;margin-top:12px"><strong>Comparação com a rodada de ${new Date(ant.em).toLocaleString('pt-BR')}</strong>
    <div class="small" style="margin-top:4px">${n('agoraIdentificados')} passaram a conferido/identificado · ${n('continuamPendentes')} continuam pendentes · ${n('mudaramEstado')} mudaram de categoria · ${n('mudaramMedico')} mudaram de médico · ${n('novos')} linhas novas · ${n('desapareceram')} saíram da extração · ${n('semMudanca')} sem mudança.</div>
    <div class="small muted">A nova extração mostra o que mudou nos dados; não prova quem fez a correção no MV.</div></div>`;
}

/* ---------- Decisões por linha (memória da competência) ---------- */
function botoesDecisao(x, i) {
  const k = classeDaLinhaConf(x);
  if (x.decisao?.tipo === 'nc') return `<span class="small">NC registrada (${esc(SITUACAO_NC[x.decisao.situacao] || '')}) — fora do fechamento. <a href="#nc">Ver na aba Não conformidades</a>; «Não procede» devolve a linha ao cálculo.</span>`;
  if (x.decisao?.tipo === 'ressalva') return `<span class="small">Duplicidade em ressalva: ainda não é NC e fica fora do pagamento até você decidir. <a href="#nc">Na aba Não conformidades</a>, «Confirmar como NC» ou «Não procede» (a linha volta ao cálculo).</span>`;
  if (x.decisao?.tipo === 'ncreg') return `<span class="small">NC «Prestador incorreto» (${esc(SITUACAO_NC[x.decisao.situacao] || '')}): o prestador foi corrigido no MV e a conferência validou a linha — entra no fechamento; a NC fica como histórico. <a href="#nc">Ver na aba Não conformidades</a>.</span>`;
  if (x.decisao?.tipo === 'resolvido') return `<span class="small">Resolvido no MV por ${esc(x.decisao.por || '—')}: «${esc(x.decisao.justificativa)}» — pendente até a reconferência confirmar.</span> <button class="mini" data-considerar="${i}">Aceitar para pagamento…</button> <button class="sec mini" data-desconsiderar="${i}">Remover decisão</button>`;
  if (x.decisao?.tipo === 'considerar' || x.decisao?.tipo === 'dispensado') return `<span class="small">${x.decisao.tipo === 'dispensado' ? 'Laudo dispensado' : 'Aceito para pagamento'} por ${esc(x.decisao.por || '—')}: «${esc(x.decisao.justificativa)}»</span> <button class="sec mini" data-desconsiderar="${i}">Remover decisão</button>`;
  const naoPagar = x.r?.codigo && !naoPagoDoCodigo(S.cfg, x.r.codigo) ? ` <button class="sec mini" data-naopagar="${i}" title="Cadastrar em Bases e regras › Procedimentos que não são pagos">Não pagar este código…</button>` : '';
  if (k === 'excluido') return `<span class="small muted">${x.b?.naoPago ? `${esc(ROTULO_NAO_PAGO)}${x.b.naoPago.motivo ? `: ${esc(x.b.naoPago.motivo)}` : ''}. Peça a exclusão na aba «Excluir do MV».` : x.tipo === 'hm' ? 'HM a excluir do MV: não compõe repasse (fora da V3 nenhum HM é pago). Veja a aba «Excluir do MV».' : 'Não compõe repasse: nenhuma decisão necessária. Veja a aba «Excluir do MV».'}</span> <button class="sec mini" data-nc-linha="${i}">Apontar como NC…</button>${naoPagar}`;
  if (aguardaConfirmacaoNC(x.status, x.decisao?.tipo)) return `<span class="small">Laudo de outro médico com todo o resto igual: NC de prestador incorreto, fora do fechamento. Corrija o prestador no MV.</span> <button class="mini" data-nc-linha="${i}">Confirmar NC de prestador incorreto…</button> <button class="sec mini" data-resolvido="${i}">Resolvido no MV…</button> <button class="sec mini" data-considerar="${i}">Aceitar para pagamento…</button>`;
  if (k === 'devido') return `<span class="small muted">Conferido: entra no fechamento sem decisão.</span> <button class="sec mini" data-nc-linha="${i}">Apontar como NC…</button>`;
  return `${x.r ? `<button class="mini" data-considerar="${i}">Aceitar para pagamento…</button> ` : ''}<button class="sec mini" data-nc-linha="${i}">Apontar como NC…</button>${x.r ? ` <button class="sec mini" data-resolvido="${i}">Resolvido no MV…</button>` : ''}${!x.r && x.l ? ` <button class="sec mini" data-dispensar="${i}">Dispensar laudo…</button>` : ''}${naoPagar}`;
}
async function considerarNoRepasse(x, sugestao = '') {
  if (!exigirAberta(S.comp, 'registrar decisões')) return false;
  const op = await exigirOperador(); if (!op) return false;
  const r = await dialogo('Aceitar para pagamento', `<p class="small">${esc(x.r.codigo)} - ${esc(x.r.procDesc)} · ${esc(fmtData(x.r.data))} · R$ ${fmtBR(x.r.vlRepasse)}</p>
    <p class="small muted">A linha passa a «Aceito» e <b>entra no fechamento</b>. A decisão é sua, fica registrada (quem e quando) e vale para toda nova rodada da competência ${rotuloCompetencia(S.comp)}.</p>
    <label class="campo">Justificativa (obrigatória)<input type="text" name="just" value="${esc(sugestao)}"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Aceitar para pagamento']]);
  if (r.botao !== 'ok') return false;
  if (!r.campos.just.trim()) { avisar('Informe a justificativa.', 'warn'); return false; }
  registrarConsiderar(S.compReg, S.comp, chavesDaLinha(x.r, x.l), r.campos.just, op, { codigo: x.r.codigo, desc: x.r.procDesc, titulo: x.l?.titulo || '' });
  salvarCompReg(); avisar('Linha aceita para pagamento nesta competência: entra no fechamento.', 'ok');
  return true;
}
// «Resolvido no MV»: a correção foi feita no MV; a linha fica pendente até o novo PDF confirmar (ou aceite manual).
async function resolvidoNoMV(x, ctx) {
  if (!exigirAberta(S.comp, 'registrar decisões')) return false;
  const op = await exigirOperador(); if (!op) return false;
  const r = await dialogo('Resolvido no MV', `<p class="small">${esc(x.r.codigo)} - ${esc(x.r.procDesc)} · ${esc(fmtData(x.r.data))} · R$ ${fmtBR(x.r.vlRepasse)}</p>
    <p class="small muted">A linha continua <b>pendente</b> (fora do fechamento) até você reimportar o PDF do MV e a ferramenta confirmar a correção, ou até você aceitar para pagamento. Se a linha continuar no novo PDF, a ferramenta avisa.</p>
    <label class="campo">O que foi corrigido no MV (obrigatório)<input type="text" name="just" placeholder="ex.: lançamento duplicado retirado da conta"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Registrar']]);
  if (r.botao !== 'ok') return false;
  if (!r.campos.just.trim()) { avisar('Informe o que foi corrigido no MV.', 'warn'); return false; }
  registrarConsiderar(S.compReg, S.comp, chavesDaLinha(x.r, null), r.campos.just, op, { codigo: x.r.codigo, desc: x.r.procDesc, hashMV: (ctx.arquivos || []).find(a => a.papel === 'MV')?.hash || '', relatorio: `${ctx.relatorio.cab.prestadorCod}|${ctx.unidadeCod}` }, 'resolvido');
  salvarCompReg(); avisar('Registrado como resolvido no MV: reimporte o PDF para a ferramenta confirmar.', 'ok');
  return true;
}
async function salvarObservacaoLinha(x, texto) {
  if (!String(texto).trim()) { avisar('Escreva a observação antes de salvar.', 'warn'); return false; }
  if (!exigirAberta(S.comp, 'registrar observações')) return false;
  const op = await exigirOperador(); if (!op) return false;
  registrarObservacao(S.compReg, S.comp, chavesDaLinha(x.r, x.l), texto, op);
  salvarCompReg(); avisar('Observação salva na competência.', 'ok');
  return true;
}
// «Só no laudo» que não precisa de lançamento: dispensa com justificativa (como o aceite de uma ressalva). Vale para toda nova
// rodada da competência, não entra no repasse e deixa de contar como pendência no aceite. «Remover decisão» desfaz.
const MOTIVOS_DISPENSA = ['2ª página / parte de um exame já lançado', 'Laudo refeito ou retificado (o original já foi lançado)', 'Exame sem cobrança (cortesia, repetição, controle)', 'Laudo de outra competência (já pago ou a pagar em outra)'];
async function dispensarLaudos(res, idxs) {
  if (!exigirAberta(S.comp, 'registrar decisões')) return false;
  const op = await exigirOperador(); if (!op) return false;
  const ls = idxs.map(i => res.linhas[i]).filter(x => x && x.l && !x.r && !x.decisao); if (!ls.length) return false;
  const r = await dialogo(ls.length > 1 ? `Dispensar ${ls.length} laudos` : 'Dispensar o laudo', `${ls.length === 1 ? `<p class="small"><b>«${esc(ls[0].l.titulo)}»</b> · ${esc(fmtData(ls[0].l.data))} · ${esc(ls[0].l.medico || 'sem médico')}</p>` : `<p class="small">${ls.slice(0, 6).map(x => `«${esc(x.l.titulo)}» (${esc(fmtData(x.l.data))})`).join(' · ')}${ls.length > 6 ? ' …' : ''}</p>`}
    <p class="small muted">O laudo não tem lançamento neste relatório e não precisa ter. Ele deixa de aparecer como pendência (inclusive no aceite) em toda nova rodada da competência ${rotuloCompetencia(S.comp)}. Não vira NC e não entra no repasse. «Remover decisão», na linha, desfaz.</p>
    <label class="campo">Motivo<select name="mot">${MOTIVOS_DISPENSA.map(m => `<option>${esc(m)}</option>`).join('')}<option value="">Outro (escrever abaixo)</option></select></label>
    <label class="campo">Justificativa / complemento<input type="text" name="just" placeholder="obrigatório se escolher «Outro»"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Dispensar']]);
  if (r.botao !== 'ok') return false;
  const just = [r.campos.mot, r.campos.just.trim()].filter(Boolean).join(': ');
  if (!just) { avisar('Informe o motivo para dispensar.', 'warn'); return false; }
  for (const x of ls) registrarConsiderar(S.compReg, S.comp, chavesDaLinha(null, x.l), just, op, { titulo: x.l.titulo, data: isoDia(x.l.data) }, 'dispensado');
  salvarCompReg(); avisar(`${ls.length} laudo(s) dispensado(s) nesta competência.`, 'ok');
  return true;
}
/* SOL-F41 (v3.0.0-alpha.13) — A observação da linha vai para a NC registrada a partir dela (no campo Observações). */
function candidatoComObservacao(x, ctx) {
  const c = candidatoDaLinhaConferencia(x, ctx, S.cfg);
  const obs = observacoesDaLinha(indiceObservacoes(estadoCompetencia(S.compReg, ctx.chaveCompetencia || S.comp).observacoes), x.r, x.l);
  if (obs.length) c.obsLinha = textoObservacoes(obs);
  return c;
}
// Observação em lote: o mesmo texto em todas as linhas visíveis do filtro (cada uma pela sua chave, sem nome de paciente).
async function observacaoEmLote(vis) {
  if (!exigirAberta(S.comp, 'registrar observações')) return false;
  const op = await exigirOperador(); if (!op) return false;
  const r = await dialogo(`Observação em ${vis.length} linha(s)`, `<p class="small muted">O texto entra em cada linha visível do filtro, com quem e quando. Fica na competência ${rotuloCompetencia(S.comp)} e aparece nas próximas rodadas; não muda a classe nem a situação.</p>
    <label class="campo">Observação<textarea name="txt" rows="3"></textarea></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Salvar']]);
  if (r.botao !== 'ok') return false;
  if (!r.campos.txt.trim()) { avisar('Escreva a observação.', 'warn'); return false; }
  for (const x of vis) registrarObservacao(S.compReg, S.comp, chavesDaLinha(x.r, x.l), r.campos.txt, op);
  salvarCompReg(); avisar(`Observação registrada em ${vis.length} linha(s).`, 'ok');
  return true;
}
async function removerDecisaoConsiderar(x) {
  if (!exigirAberta(S.comp, 'alterar decisões')) return false;
  if (!await confirmar('Remover decisão?', 'A linha volta a aparecer como pendente na conferência.', 'Remover')) return false;
  removerConsiderar(S.compReg, S.comp, x.decisao.id); salvarCompReg(); avisar('Decisão removida.', 'ok');
  return true;
}

/* ---------- Aceite na própria Conferência (SOL-F11) ----------
 * Mesmas regras de Rodadas: observação obrigatória quando há pendências (já descontadas as decisões).
 * O aceite fica na rodada (aparece em Rodadas e muda a situação no Fechamento). Desfazer guarda o histórico. */
const rodadaDaConf = () => S.conf && (S.rodadas.find(r => r.id === S.conf.ctx.rodadaId) || S.conf.rodada);
// 25/11/2026: o «próximo» segue a lista do roteiro («Em que passo está cada relatório»): a mesma ordem do seletor
// «Relatório MV» (unidade, grupo, prestador), com o filtro de unidade e grupo e, se escolhido, o do passo.
function proximoRelatorioConf() {
  const cur = S.conf?.ctx.relId, sel = $('cfRel');
  const lista = (sel ? [...sel.options].map(o => o.value) : relatoriosPara('cf').map(r => r.id)).map(id => S.relatorios.find(r => r.id === id)).filter(Boolean);
  const passoDe = x => { const un = unidadeParaRoteiro(x), rt = un ? roteiroDe(x, un) : null; return !rt ? 'sem' : rt.passo >= 6 ? 'env' : 'p' + (rt.passo + 1); };
  const i = lista.findIndex(r => r.id === cur);
  return lista.slice(i + 1).find(x => x.id !== cur && (!RR.passo || passoDe(x) === RR.passo)) || null;
}
// Pedido de 11/12/2026: releitura final do relatório do MV antes do aceite (transferências e exclusões).
function blocoReleitura(rl) {
  if (!rl.itens.length && !rl.retro.length && !rl.faturamento?.length) return '';
  const SITR = { corrigida: ['ok', 'Já saiu'], lancada: ['ok', 'Feita'], 'lancada-outro': ['ok', 'Feita'], aguardando: ['warn', 'Aguardando'], continua: ['err', 'Continua no MV'] };
  const TIPO = { transferencia: 'Transferência', exclusao: 'Exclusão', cancelamento: 'Cancelamento no MV (USG no IMG)', resolvido: 'Resolvido no MV', hm: 'Exclusão de HM' };
  const lin = (x, nc) => x?.r ? `${esc(x.r.paciente)} · ${esc(fmtData(x.r.data))} · ${esc(x.r.codigo)} ${esc(x.r.procDesc || '')} · R$ ${fmtBR(x.r.vlRepasse)}` : esc(`${nc?.paciente || '—'} · ${nc?.codigo || ''} ${nc?.titulo || ''}`);
  const item = i => `<li><span class="badge ${SITR[i.situacao]?.[0] || 'warn'}">${SITR[i.situacao]?.[1] || i.situacao}</span> <b>${TIPO[i.tipo]}</b> · ${i.tipo === 'hm' ? `${i.n} HM sem regra · R$ ${fmtBR(i.valor)}` : lin(i.linha, i.nc)}${i.nc ? ` (${esc(NATUREZA_NC[i.nc.natureza]?.nome || '')})` : ''}${i.outro ? ` → ${esc(i.outro.prestadorCod)}${i.outro.prestadorNome ? ' - ' + esc(i.outro.prestadorNome) : ''}` : ''}</li>`;
  return `${rl.continua ? `<div class="aviso-mv" role="alert"><b>⚠ ${rl.continua} item(ns) indicado(s) por você continuam no relatório do MV — R$ ${fmtBR(rl.valorContinua)} ainda compõem a produção que o MV vai pagar.</b> A ferramenta já tira esses valores do fechamento.</div>` : ''}
    ${rl.itens.length ? `<h3 style="margin:10px 0 4px">Releitura final antes do aceite</h3><p class="small muted" style="margin:0 0 6px">Abra o relatório do MV e confira se as transferências, exclusões e cancelamentos abaixo foram feitos.</p><ul class="small rl-lista">${rl.itens.map(item).join('')}</ul>` : ''}
    ${rl.retro.length ? `<p class="small" style="margin:8px 0 2px"><b>Vão para a próxima competência (faturamento retroativo)</b> — não precisam de reimportação; já estão fora do valor deste mês:</p><ul class="small rl-lista">${rl.retro.map(x => `<li><span class="badge info">Próxima competência</span> <b>${esc(NATUREZA_NC[x.nc.natureza]?.nome || '')}</b> · ${lin(x.linha, x.nc)}</li>`).join('')}</ul>` : ''}
    ${rl.faturamento?.length ? `<p class="small" style="margin:8px 0 2px"><b>NCs com o faturamento</b> — o procedimento não está no relatório de repasse (não está sendo pago); não há o que excluir, é o faturista que resolve (fechar a conta, lançar, enviar a remessa):</p><ul class="small rl-lista">${rl.faturamento.map(x => `<li><span class="badge ${['lancada', 'lancada-outro'].includes(x.situacao) ? 'ok">Lançada' : 'info">Com o faturamento'}</span> <b>${esc(NATUREZA_NC[x.nc.natureza]?.nome || '')}</b> · ${lin(x.linha, x.nc)}</li>`).join('')}</ul>` : ''}`;
}
function quadroAceite(corr) {
  const r = rodadaDaConf(); if (!r) return '';
  const rl = releituraFinal(corr, S.conf?.ctx?.rodadaId === r.id ? S.conf.res : null); S.conf.releitura = rl;
  const chave = competenciaDaRodada(r), fechada = compFechada(chave), idx = indiceDecisoesComp(chave);
  const abertas = r.linhas.filter(l => !linhaResolvida(l)), comDecisao = abertas.filter(l => decisaoDaLinhaRodada(idx, l));
  // SOL-F41: quantas linhas desta conferência têm observação.
  const idxObsA = indiceObservacoes(estadoCompetencia(S.compReg, chave).observacoes), nObs = S.conf?.ctx?.rodadaId === r.id ? S.conf.res.linhas.filter(x => observacoesDaLinha(idxObsA, x.r, x.l).length).length : 0;
  const TC = totaisPorClasse(r.linhas, l => classeDaLinhaRodada(l, idx)), resumoCl = `<p class="small" style="margin:6px 0"><b>Para pagamento: R$ ${fmtBR(TC.pagar)}</b> (Devido R$ ${fmtBR(TC.devido.valor)} + Aceito R$ ${fmtBR(TC.aceito.valor)}) · fora do fechamento: pendente R$ ${fmtBR(TC.pend.valor)} · NC R$ ${fmtBR(TC.nc.valor)} · excluído R$ ${fmtBR(TC.excluido.valor)}${nObs ? ` · <span id="cfAceiteObsN">${nObs} linha(s) com observação</span>` : ''}</p>`;
  const pend = pendenciasDaRodada(r, idx).length, prox = proximoRelatorioConf(), nNC = comDecisao.filter(l => decisaoDaLinhaRodada(idx, l)?.tipo === 'nc').length;
  if (r.aceite) return `<div class="aceite-box feito" id="cfAceite"><b>Aceite do relatório</b> <span class="badge ok">aceito</span>${resumoCl}
    <p class="small" style="margin:6px 0">${esc(r.aceite.por)} · ${new Date(r.aceite.em).toLocaleString('pt-BR')}${r.aceite.obs ? ` — «${esc(r.aceite.obs)}»` : ''} · ${r.aceite.pendencias} pendência(s) no aceite</p>
    <div class="acoes" style="margin:0">${fechada ? '<span class="small muted">Competência fechada: reabra no Início para desfazer.</span>' : '<button class="sec mini" id="cfDesfazer">Desfazer aceite</button>'}<a href="#rodadas" class="small">Ver em Rodadas</a>
    ${prox ? `<button class="sec mini" id="cfProximo">Ir para o próximo relatório (${esc(prox.rel.cab.prestadorCod)} - ${esc(prox.rel.cab.prestadorNome)})</button>` : ''}</div></div>`;
  return `<div class="aceite-box" id="cfAceite"><b>Aceite do relatório</b> <span class="badge warn">sem aceite</span>${resumoCl}
    <p class="small" style="margin:6px 0">${abertas.length} linha(s) com pendência ou ressalva · <b>${comDecisao.length} já com decisão</b>${comDecisao.length ? ` (${nNC} NC, ${comDecisao.length - nNC} considerada(s) no repasse)` : ''} · <b>${pend} pendente(s)</b></p>
    ${fechada ? `<div class="acoes" style="margin:0"><button disabled>Registrar aceite</button><span class="small muted">Competência ${rotuloCompetencia(chave)} fechada: reabra no Início para registrar aceite.</span></div>` : `
    ${blocoReleitura(rl)}${rl.itens.length ? '<label class="rl-chk"><input type="checkbox" id="cfReli"> Reli o relatório do MV e confirmo que as transferências e exclusões acima foram feitas (ou anotei o motivo abaixo).</label>' : ''}
    <label class="campo">Observação do aceite${pend ? ' (obrigatória: há pendências)' : rl.continua ? ' (obrigatória: há item que continua no MV)' : ' (opcional)'}<textarea id="cfAceiteObs" rows="2" style="min-height:0;height:58px"></textarea></label>
    <div class="acoes" style="margin:0"><button id="cfAceitar">Registrar aceite</button>${prox ? `<button class="sec" id="cfAceitarProx">Registrar aceite e ir para o próximo relatório</button>` : ''}</div>
    <p class="small muted" style="margin:6px 0 0">O aceite aparece em Rodadas e muda a situação no Fechamento para «Conferido · a enviar».${prox ? ` Próximo relatório: ${esc(prox.rel.cab.prestadorCod)} - ${esc(prox.rel.cab.prestadorNome)}.` : ''}</p>`}</div>`;
}
function ligarQuadroAceite() {
  const irProximo = () => {
    const prox = proximoRelatorioConf(); if (!prox) return;
    S.cfProximo = { relId: prox.id, unidadeCod: unDoRel(prox) || S.conf.ctx.unidadeCod };
    S.conf = null; RENDER.conferencia(); window.scrollTo(0, 0);
    avisar(`Próximo relatório: ${prox.rel.cab.prestadorCod} - ${prox.rel.cab.prestadorNome}. Confira a unidade e o médico e execute a conferência.`, 'ok');
  };
  const aceitar = async proximo => {
    const r = rodadaDaConf(), chave = competenciaDaRodada(r);
    if (!exigirAberta(chave, 'registrar aceite')) return;
    const op = await exigirOperador(); if (!op) return;
    const pend = pendenciasDaRodada(r, indiceDecisoesComp(chave)).length, obs = ($('cfAceiteObs')?.value || '').trim();
    if (pend && !obs) { avisar('Com pendências abertas, informe uma observação para o aceite.', 'warn'); $('cfAceiteObs')?.focus(); return; }
    const rl = S.conf?.releitura;
    if (rl?.itens.length && !$('cfReli')?.checked) { avisar('Faça a releitura final do relatório do MV e marque a confirmação antes do aceite.', 'warn'); $('cfReli')?.focus(); return; }
    if (rl?.continua && !obs) { avisar('Há item que continua no MV: informe uma observação para o aceite.', 'warn'); $('cfAceiteObs')?.focus(); return; }
    aceitarRodada(r, op, obs, pend); await guardarRodada(r);
    avisar(`Aceite registrado (${r.prestadorCod} - ${r.prestadorNome} · unidade ${r.unidadeCod}).`, 'ok');
    if (proximo) irProximo(); else desenharConferencia();
  };
  if ($('cfAceitar')) $('cfAceitar').onclick = () => aceitar(false);
  if ($('cfAceitarProx')) $('cfAceitarProx').onclick = () => aceitar(true);
  if ($('cfProximo')) $('cfProximo').onclick = irProximo;
  if ($('cfDesfazer')) $('cfDesfazer').onclick = async () => {
    const r = rodadaDaConf();
    if (!exigirAberta(competenciaDaRodada(r), 'desfazer o aceite')) return;
    const op = await exigirOperador(); if (!op) return;
    if (!await confirmar('Desfazer o aceite?', `O aceite de ${esc(r.aceite.por)} sai desta rodada e fica no histórico. O Fechamento volta a mostrar «Verificar» para este prestador e unidade, se não houver outra rodada aceita.`, 'Desfazer aceite')) return;
    desfazerAceiteRodada(r, op); await guardarRodada(r);
    avisar('Aceite desfeito.', 'ok'); desenharConferencia();
  };
}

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
