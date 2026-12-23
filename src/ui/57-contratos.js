/* ============================================================
 * Contratos de prestadores (pedido de 16/12/2026; prévia aprovada: docs/prototipos/contratos/).
 * Item próprio do menu, por enquanto fora de Bases (no futuro vai para Prestadores: a tela é só desenharContratos(el)).
 * A base fica neste navegador e, com a pasta dos contratos escolhida, no arquivo «Controle de contratos.json» dessa pasta,
 * separada da pasta do repasse. Cada contrato tem uma subpasta («CT-024 Nome») para os arquivos.
 * Antes de cada alteração, a base é relida da pasta (se alguém gravou depois): a alteração entra sobre a versão mais nova.
 * ============================================================ */
const CT = { base: null, sub: 'painel', filtro: { busca: '', situacao: '', empresa: '', unidade: '' }, aberto: null, handle: null, status: 'off', erro: '', arquivos: {}, lidoEm: '' };
const ARQ_CONTRATOS = 'Controle de contratos.json', SCHEMA_CONTRATOS = 'repasse-medico/contratos';
const hojeCt = () => isoDia(paraData(new Date()));
const fmtD = iso => iso ? fmtData(paraData(iso)) : '—';

function dbPastaContratos(modo, valor) {
  return new Promise((ok, falha) => {
    const rq = indexedDB.open('repasse-medico-sync', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('k');
    rq.onerror = () => falha(rq.error);
    rq.onsuccess = () => {
      try {
        const tx = rq.result.transaction('k', modo === 'ler' ? 'readonly' : 'readwrite'), st = tx.objectStore('k');
        const op = modo === 'ler' ? st.get('pastaContratos') : modo === 'apagar' ? st.delete('pastaContratos') : st.put(valor, 'pastaContratos');
        op.onsuccess = () => ok(op.result); op.onerror = () => falha(op.error);
      } catch (e) { falha(e); }
    };
  });
}
function carregarContratosLocal() {
  if (CT.base) return;
  // 23/12/2026: sem o IndexedDB aberto, a leitura pode não achar a cópia de lá (o navegador às vezes perde o localStorage
  // ao recarregar) e a base vazia ficaria guardada na memória, pronta para ser gravada por cima da verdadeira.
  if (!KV.aberto) throw new Error('Contratos lidos antes de o armazenamento abrir.');
  const b = lerLocal(CHAVES.contratos);
  CT.base = b && !validarBaseContratos(b).length ? b : contratosVazio();
}
async function permissaoContratos(pedir = false) {
  const h = CT.handle; if (!h) return false;
  try {
    if (!h.queryPermission) return true;
    if (await h.queryPermission({ mode: 'readwrite' }) === 'granted') return true;
    return pedir && h.requestPermission ? await h.requestPermission({ mode: 'readwrite' }) === 'granted' : false;
  } catch (e) { CT.status = 'permissao'; return false; }   // ex.: o navegador recusa o pedido de acesso fora de um clique
}
// Lê o arquivo da pasta; fica com ele se for mais novo que o deste navegador.
async function recarregarContratosDaPasta(pedir = false) {
  if (!CT.handle) return false;
  if (!(await permissaoContratos(pedir))) { CT.status = 'permissao'; return false; }
  try {
    const f = await (await CT.handle.getFileHandle(ARQ_CONTRATOS)).getFile(), d = JSON.parse(await f.text());
    if (d.schema !== SCHEMA_CONTRATOS || validarBaseContratos(d.base).length) throw new Error(`${ARQ_CONTRATOS} não é uma base de contratos válida`);
    CT.status = 'ok'; CT.erro = ''; CT.lidoEm = d.atualizadoEm || '';
    if ((d.atualizadoEm || '') > (CT.base.atualizadoEm || '')) { CT.base = d.base; CT.base.atualizadoEm = d.atualizadoEm; gravarLocal(CHAVES.contratos, CT.base); return true; }
  } catch (e) {
    if (e.name === 'NotFoundError') { CT.status = 'ok'; return false; }
    CT.status = 'erro'; CT.erro = e.message || String(e);
  }
  return false;
}
async function gravarContratosNaPasta() {
  if (!CT.handle || !(await permissaoContratos(true))) return false;
  try {
    const fh = await CT.handle.getFileHandle(ARQ_CONTRATOS, { create: true }), w = await fh.createWritable();
    await w.write(JSON.stringify({ schema: SCHEMA_CONTRATOS, versao: CONTRATOS_VERSAO, motor: MOTOR_VERSAO, atualizadoEm: CT.base.atualizadoEm, atualizadoPor: S.operador || '', base: CT.base }, null, 1));
    await w.close(); CT.status = 'ok'; CT.erro = ''; CT.lidoEm = CT.base.atualizadoEm; return true;
  } catch (e) { CT.status = 'erro'; CT.erro = e.message || String(e); return false; }
}
// Toda alteração passa por aqui: relê a pasta, aplica, grava no navegador e na pasta, redesenha.
// 16/12/2026: o aviso do topo fica atrás da janela do contrato; o resultado também aparece no rodapé da janela (CT.msg).
const avisoCt = (texto, tipo) => { avisar(texto, tipo); CT.msg = CT.aberto ? { texto, tipo, em: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) } : null; };
async function alterarContratos(fn, msgOk) {
  try {
    const por = await exigirOperador(); if (!por) { avisoCt('Informe o nome do operador para salvar.', 'warn'); desenharContratos(); return null; }
    await recarregarContratosDaPasta(true);
    let r;
    try { r = await fn(CT.base, por); } catch (e) { avisoCt(e.message || String(e), 'err'); desenharContratos(); return null; }
    CT.base.atualizadoEm = agoraISO();
    if (!gravarLocal(CHAVES.contratos, CT.base)) avisoCt('Não foi possível gravar os contratos neste navegador.', 'err');
    const naPasta = await gravarContratosNaPasta();
    if (msgOk) avisoCt(msgOk + (CT.handle && !naPasta ? ' Ficou só neste navegador: libere o acesso à pasta dos contratos (botão no topo).' : ''), CT.handle && !naPasta ? 'warn' : 'ok');
    atualizarPillContratos(); desenharContratos();
    return r ?? true;
  } catch (e) { avisoCt(`Não foi possível salvar (${e.message || e}).`, 'err'); desenharContratos(); return null; }
}
async function escolherPastaContratos() {
  if (typeof window.showDirectoryPicker !== 'function') return avisar('Este navegador não grava em pastas. Use o Edge ou o Chrome no computador.', 'warn');
  try {
    const h = await window.showDirectoryPicker({ id: 'rm-contratos', mode: 'readwrite' });
    CT.handle = h; await dbPastaContratos('gravar', h).catch(() => { });
    const veio = await recarregarContratosDaPasta(true);
    if (!veio && CT.status === 'ok') await gravarContratosNaPasta();   // pasta nova (ou mais antiga): leva a base deste navegador
    avisar(`Pasta dos contratos «${h.name}» conectada${veio ? ': contratos lidos da pasta' : ''}.`, 'ok');
    await listarArquivosContratos(); desenharContratos(); atualizarPillContratos();
  } catch (e) { if (e.name !== 'AbortError') avisar(`Não foi possível usar a pasta (${e.message}).`, 'err'); }
}
// Arquivos de cada subpasta «CT-024 Nome» (para «Sem arquivo na pasta» e a lista do formulário).
async function listarArquivosContratos() {
  CT.arquivos = {};
  if (!CT.handle || !(await permissaoContratos(false))) return;
  try {
    for await (const [nome, h] of CT.handle.entries()) {
      const id = (nome.match(/^(CT-\d+)\b/) || [])[1]; if (!id || h.kind !== 'directory') continue;
      const l = []; for await (const [n, x] of h.entries()) if (x.kind === 'file') l.push(n);
      CT.arquivos[id] = { pasta: nome, arquivos: l.sort() };
    }
  } catch (e) { }
}
async function subpastaDoContrato(ct, criar) {
  const atual = CT.arquivos[ct.id]?.pasta || pastaDoContrato(CT.base, ct);
  return CT.handle.getDirectoryHandle(atual, { create: criar });
}
async function anexarArquivosContrato(id, files) {
  if (!CT.handle) return avisar('Escolha antes a pasta dos contratos (botão no topo).', 'warn');
  if (!(await permissaoContratos(true))) return avisar('Libere o acesso à pasta dos contratos.', 'warn');
  const ct = contratoPorId(CT.base, id); if (!ct) return;
  try {
    const dir = await subpastaDoContrato(ct, true);
    for (const f of files) { const w = await (await dir.getFileHandle(f.name, { create: true })).createWritable(); await w.write(await f.arrayBuffer()); await w.close(); }
    await listarArquivosContratos();
    await alterarContratos((b, por) => { const c = contratoPorId(b, id); c.arquivos = CT.arquivos[id]?.arquivos || []; c.historico.push({ em: agoraISO(), por, texto: `Arquivo(s) anexado(s): ${files.map(f => f.name).join(', ')}` }); }, `${files.length} arquivo(s) gravado(s) em «${CT.arquivos[id]?.pasta}».`);
  } catch (e) { avisar(`Não foi possível gravar o arquivo (${e.message}).`, 'err'); }
}

/* ---------- Desenho ---------- */
const CLASSE_SIT = { 'Pendente de solicitação': 's-pend', 'A apurar': 's-elab', 'Em elaboração': 's-elab', 'Em análise jurídica': 's-jur', 'Ajustes solicitados': 's-jur', 'Aguardando assinatura': 's-ass', Vigente: 's-vig', Vencido: 's-venc', Suspenso: 's-enc', Encerrado: 's-enc', Assinado: 's-vig', Cancelado: 's-enc' };
const stCt = s => `<span class="st ${CLASSE_SIT[s] || 's-elab'}">${esc(s || '—')}</span>`;
const opcoesCt = (lista, sel, vazio) => (vazio !== undefined ? `<option value="">${esc(vazio)}</option>` : '') + lista.map(x => `<option${x === sel ? ' selected' : ''}>${esc(x)}</option>`).join('') + (sel && !lista.includes(sel) ? `<option selected>${esc(sel)}</option>` : '');
const barrasCt = (l, cor) => { const max = Math.max(1, ...l.map(x => x.n)); return `<div class="barras">${l.map(x => `<div class="l"><span title="${esc(x.nome || x.rotulo)}">${esc(x.nome || x.rotulo)}</span><i style="width:${Math.max(2, Math.round(x.n / max * 100))}%${cor ? `;background:${cor}` : ''}"></i><b>${x.n}</b></div>`).join('') || '<p class="muted">Nada ainda.</p>'}</div>`; };

RENDER.contratos = async () => {
  carregarContratosLocal(); desenharContratos();
  if (!CT.handle) { try { CT.handle = await dbPastaContratos('ler') || null; } catch (e) { } }
  if (CT.handle) { const veio = await recarregarContratosDaPasta(false); await listarArquivosContratos(); if (paginaAtual === 'contratos') desenharContratos(); if (veio) atualizarPillContratos(); }
};
function atualizarPillContratos() {
  const b = $('navContratos'); if (!b) return;
  carregarContratosLocal();
  const k = painelContratos(CT.base, S.cfg, hojeCt()).kpis, n = k.vencidos + k.vencem90;
  b.hidden = !n; b.textContent = n; b.title = `${k.vencidos} vencido(s), ${k.vencem90} vencem em até 90 dias`;
}
function desenharContratos() {
  const el = $('pag-contratos'); if (!el || !CT.base) return;
  const b = CT.base, n = s => s === 'contratos' ? b.contratos.length : s === 'aditivos' ? b.aditivos.length : s === 'encerramentos' ? b.encerramentos.length : '';
  const pasta = CT.handle ? `Pasta dos contratos: <code>${esc(CT.handle.name)}</code>${CT.status === 'permissao' ? ' <b class="ct-atencao">acesso precisa ser liberado</b>' : CT.status === 'erro' ? ` <b class="ct-alerta">${esc(CT.erro)}</b>` : ''}` : 'Sem pasta dos contratos: os dados ficam só neste navegador.';
  el.innerHTML = `<div class="acoes" style="justify-content:space-between;margin-bottom:10px">
      <span class="ct-pasta">${pasta} <button class="sec mini" id="ctPasta">${CT.handle ? (CT.status === 'permissao' ? 'Liberar acesso' : 'Trocar pasta') : 'Escolher pasta'}</button></span>
      <span class="acoes" style="margin:0"><button class="sec" id="ctImportar">Importar planilha antiga</button><input type="file" id="ctImpArq" accept=".xlsx" hidden>
      <button class="sec" id="ctExportar">Exportar planilha de controle</button><button id="ctNovo">+ Novo contrato</button></span></div>
    ${['painel', 'contratos'].includes(CT.sub) ? `<nav class="subabas" role="tablist">${[['painel', 'Painel'], ['contratos', 'Lista']].map(([k, t]) => `<button role="tab" data-ctsub="${k}" class="${CT.sub === k ? 'on' : ''}" aria-selected="${CT.sub === k}">${t}${n(k) !== '' ? ` <em>${n(k)}</em>` : ''}</button>`).join('')}</nav>` : ''}
    <div id="ctCorpo"></div>`;
  $('ctCorpo').innerHTML = CT.sub === 'painel' ? htmlPainelCt() : CT.sub === 'contratos' ? htmlListaCt() + (CT.aberto && contratoPorId(b, CT.aberto) ? htmlFormCt(contratoPorId(b, CT.aberto)) : '')
    : CT.sub === 'aditivos' ? htmlAditivosCt() : htmlEncerramentosCt();
  ligarContratos(el);
}
// Item 6 (23/12/2026): o cadastro de Bases manda no código e no nome; o % de USG do contrato é conferido com Bases.
function contratosComDiferencaBases() {
  const ids = new Set(divergenciasCadastroContratos(CT.base, S.cfg).map(d => d.prestadorId));
  return new Set(CT.base.contratos.filter(c => ids.has(c.prestadorId) && grupoSituacao(c.situacao) !== 'encerrado').map(c => c.id));
}
function htmlCadastroBasesCt() {
  const dv = divergenciasCadastroContratos(CT.base, S.cfg); if (!dv.length) return '';
  const corrigiveis = dv.filter(d => d.itens.some(i => (i.codigo === 'codigo' && i.sugestao) || i.codigo === 'nome')).length;
  const linhas = dv.map(d => `<tr><td>${esc(d.nome)}</td><td>${d.itens.map(i => i.codigo === 'pct' ? `<b class="ct-dif-pct">${esc(i.texto)}</b>` : esc(i.texto)).join('<br>')}</td>
    <td><button class="sec" data-ctabrir-bt="${esc(d.contrato)}">Abrir contrato</button></td></tr>`).join('');
  return `<section class="card" id="ctCadBases" style="margin-bottom:14px"><h2>Cadastro dos prestadores × Bases <span class="pill ct-pill-h">${dv.length}</span></h2>
    <p class="ct-nota">Código e nome vêm de Bases → Prestadores. O % dos contratos de USG é conferido com o % que Bases usa na unidade.</p>
    <table><thead><tr><th>Prestador</th><th>O que difere</th><th></th></tr></thead><tbody>${linhas}</tbody></table>
    ${corrigiveis ? `<div class="acoes"><button id="ctAlinharBases">Usar código e nome de Bases (${corrigiveis})</button><span class="ct-nota">Corrige só código e nome. O % e a situação ficam para você decidir no contrato ou em Bases.</span></div>` : ''}</section>`;
}
function htmlPainelCt() {
  const pn = painelContratos(CT.base, S.cfg, hojeCt(), CT.handle ? Object.fromEntries(Object.entries(CT.arquivos).map(([k, v]) => [k, v.arquivos.length])) : null), k = pn.kpis, a = pn.atencao;
  if (!pn.total) return `<section class="card"><h2>Nenhum contrato ainda</h2><p>Comece por <b>Importar planilha antiga</b> (a «CONTROLE DE CONTRATOS DE PRESTADORES.xlsx»), por <b>+ Novo contrato</b> ou por <b>Incluir prestadores da base</b> na aba Contratos.</p><p class="ct-nota">${a.semContrato} prestador(es) da base da ferramenta sem contrato.</p></section>`;
  return `<div class="ct-kpis">
    <div class="nc-kpi warn"><b>${k.pendentesSolicitacao}</b><small>Pendentes de solicitação</small></div>
    <div class="nc-kpi"><b>${k.emAndamento}</b><small>Em andamento (elaboração, jurídico, assinatura)</small></div>
    <div class="nc-kpi ok"><b>${k.vigentes}</b><small>Vigentes</small></div>
    <div class="nc-kpi warn"><b>${k.vencem90}</b><small>Vencem em até 90 dias</small></div>
    <div class="nc-kpi err"><b>${k.vencidos}</b><small>Vencidos sem renovação</small></div>
    <div class="nc-kpi"><b>${k.checklistPct}%</b><small>Checklist de documentos (média)</small></div></div>
  ${htmlCadastroBasesCt()}
  <div class="ct-2"><section class="card"><h2>Contratos por situação</h2>${barrasCt(pn.porSituacao)}<h3 style="margin-top:16px">Por empresa contratante</h3>${barrasCt(pn.porEmpresa)}</section>
    <section class="card"><h2>Próximos vencimentos e revisões</h2>${pn.proximos.length ? `<table><thead><tr><th>Prestador</th><th>O quê</th><th>Data</th><th class="n">Faltam</th></tr></thead><tbody>${pn.proximos.slice(0, 10).map(x => `<tr data-ctabrir="${x.contrato}" style="cursor:pointer"><td>${esc(x.prestador)}</td><td>${esc(x.oque)}</td><td>${fmtD(x.data)}</td><td class="n ${x.dias <= 30 ? 'ct-alerta' : 'ct-atencao'}">${x.dias < 0 ? `vencido há ${-x.dias} dias` : `${x.dias} dias`}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Nada nos próximos 90 dias.</p>'}</section></div>
  <div class="ct-3" style="margin-top:14px"><section class="card"><h3>Documentos que mais faltam</h3>${barrasCt(pn.documentosQueMaisFaltam.slice(0, 6), '#d97b29')}</section>
    <section class="card"><h3>Aditivos em andamento</h3><div class="kpi"><dl><div><dt>Em elaboração</dt><dd>${pn.aditivos.emElaboracao}</dd></div><div><dt>Em análise jurídica</dt><dd>${pn.aditivos.emAnaliseJuridica}</dd></div><div><dt>Ajustes solicitados</dt><dd>${pn.aditivos.ajustes}</dd></div><div><dt>Aguardando assinatura</dt><dd>${pn.aditivos.aguardandoAssinatura}</dd></div><div><dt>Assinados no ano</dt><dd>${pn.aditivos.assinadosNoAno}</dd></div></dl></div></section>
    <section class="card"><h3>Atenção</h3><div class="kpi"><dl><div><dt>Assinados e não anexados ao MV</dt><dd class="${a.naoAnexadosMV ? 'ct-atencao' : ''}">${a.naoAnexadosMV}</dd></div><div><dt>Vigentes sem arquivo na pasta</dt><dd class="${a.semArquivo ? 'ct-atencao' : ''}">${CT.handle ? a.semArquivo : '—'}</dd></div><div><dt title="${esc(a.paradosLista.map(x => `${x.contrato} ${x.prestador}`).join('\n'))}">Parados há mais de 30 dias</dt><dd class="${a.parados ? 'ct-alerta' : ''}">${a.parados}</dd></div><div><dt>Prestadores da base sem contrato</dt><dd>${a.semContrato}</dd></div></dl></div></section></div>`;
}
function htmlListaCt() {
  const f = CT.filtro, l = filtrarContratos(CT.base, f, hojeCt());
  const difBases = contratosComDiferencaBases();
  const todas = CT.base.contratos.map(c => linhaContrato(CT.base, c, hojeCt()));
  const empresas = [...new Set(todas.map(x => x.empresa).filter(Boolean))].sort(), tipos = [...new Set(todas.map(x => x.tipo).filter(Boolean))].sort();
  const sel = (k, lista, extra = []) => `<select data-ctf="${k}" class="ct-fcab"><option value="">Todos</option>${extra.map(([v, t]) => `<option value="${esc(v)}"${f[k] === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}${lista.map(x => `<option${f[k] === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
  const txt = (k, ph) => `<input type="search" data-ctf="${k}" class="ct-fcab" value="${esc(f[k] || '')}" placeholder="${ph}">`;
  const ativos = ['id', 'prestador', 'tipo', 'empresa', 'situacao', 'fim', 'checklist', 'aditivos', 'mv', 'busca', 'unidade'].filter(k => f[k]).length;
  const situacoes = SITUACOES_CONTRATO.map(s => s.nome).filter(s => s !== 'Encerrado');
  return `<section class="card"><div class="ct-filtros">
    <label class="campo">Buscar em tudo<input type="search" data-ctf="busca" value="${esc(f.busca)}" placeholder="Nome, razão social, CRM, CNPJ, código ou ID"></label>
    <label class="campo">Unidade<select data-ctf="unidade"><option value="">Todas</option>${UNIDADES_CONTRATO.map(u => `<option value="${u.cod}"${f.unidade === u.cod ? ' selected' : ''}>${esc(nomeUnidadeContrato(u.cod))}</option>`).join('')}</select></label>
    <span class="acoes" style="margin:0;align-self:end">${ativos ? '<button class="sec" id="ctLimpar">Limpar filtros</button>' : ''}<button class="sec" id="ctIncluir">Incluir prestadores da base</button></span></div>
    <table id="ctLista"><thead><tr><th>ID</th><th>Prestador</th><th>Tipo</th><th>Empresa</th><th>Situação</th><th>Fim da vigência</th><th class="n">Checklist</th><th class="n">Aditivos</th><th>Anexado ao MV</th></tr>
    <tr class="ct-filtro-cab"><th>${txt('id', 'CT-…')}</th><th>${txt('prestador', 'Filtrar nome')}</th><th>${sel('tipo', tipos, [['—', 'Sem tipo']])}</th><th>${sel('empresa', empresas)}</th>
      <th>${sel('situacao', [...SITUACOES_CONTRATO.map(s => s.nome), 'Vencido'])}</th><th>${sel('fim', [], Object.entries(FILTROS_FIM_CONTRATO).map(([k, v]) => [k, v.rotulo]))}</th>
      <th>${sel('checklist', [], [['incompleto', 'Incompleto'], ['completo', '100%']])}</th><th>${sel('aditivos', [], [['com', 'Com'], ['sem', 'Sem']])}</th><th>${sel('mv', ANEXADO_MV, [['—', 'Não informado']])}</th></tr></thead><tbody>
    ${l.map(x => `<tr data-ctabrir="${x.id}" class="${CT.aberto === x.id ? 'sel' : ''}"><td>${x.id}</td><td>${esc(x.prestador)}${difBases.has(x.id) ? ' <span class="ct-selo-bases" title="O cadastro deste prestador difere de Bases → Prestadores (veja o Painel)">≠ Bases</span>' : ''}</td><td>${esc(x.tipo || '—')}</td><td>${esc(x.empresa || '—')}</td>
      <td>${x.grupo === 'encerrado' ? stCt(x.situacao) : `<select class="ct-sit ${CLASSE_SIT[x.ct.situacao] || 's-elab'}" data-ctsit="${x.id}" title="Mudar a situação">${situacoes.map(sn => `<option${sn === x.ct.situacao ? ' selected' : ''}>${esc(sn)}</option>`).join('')}</select>${x.situacao === 'Vencido' ? ' <b class="ct-alerta">vencido</b>' : ''}`}</td>
      <td class="${x.vigencia.codigo === 'vencido' || (x.vigencia.codigo === 'vence' && x.vigencia.dias <= 30) ? 'ct-alerta' : x.vigencia.codigo === 'vence' ? 'ct-atencao' : ''}">${x.fim === 'Indeterminado' ? 'Indeterminado' : x.fim ? fmtD(x.fim) + (x.vigencia.dias !== null && x.vigencia.dias >= 0 && x.vigencia.codigo === 'vence' ? ` · ${x.vigencia.dias} dias` : '') : '—'}</td>
      <td class="n">${x.checklistPct}%</td><td class="n">${x.aditivos}</td>
      <td><button type="button" class="ct-mv ${x.anexadoMV === 'Anexado' ? 'sim' : x.anexadoMV ? 'nao' : ''}" data-ctmv="${x.id}" title="Clique para alternar: Anexado / Não anexado / —">${esc(x.anexadoMV || '—')}</button></td></tr>`).join('') || '<tr><td colspan="9" class="muted">Nenhum contrato com esses filtros.</td></tr>'}
    </tbody></table><p class="ct-nota">${l.length} de ${CT.base.contratos.length} contrato(s). A situação muda direto na lista; «Anexado ao MV» alterna com um clique. Clique no resto da linha para abrir o contrato.</p></section>`;
}
function htmlFormCt(ct) {
  const p = prestadorDoContrato(CT.base, ct) || {}, ck = checklistDoContrato(CT.base, ct), sit = situacaoExibida(ct, hojeCt()), ad = aditivosDoContrato(CT.base, ct.id), enc = encerramentoDoContrato(CT.base, ct.id);
  const arq = CT.arquivos[ct.id], d = (n, r) => `<label class="campo">${r}<input type="date" name="${n}" value="${esc(ct[n] || '')}"></label>`;
  const fim = fimDaVigencia(ct), calc = ct.prazoTipo === 'determinado' && ct.inicio && ct.prazoMeses;
  return `<dialog id="ctDlg" class="ct-janela"><form method="dialog" id="ctForm" onsubmit="return false"><h2 style="display:flex;justify-content:space-between;align-items:center;gap:10px">${ct.id} · ${esc(p.nome || '')} <span>${stCt(sit)} <button type="button" class="sec ic" id="ctX" aria-label="Fechar" title="Fechar (Esc)">✕</button></span></h2>
  <div class="ct-bloco" style="border:0;margin-top:0;padding-top:0"><h3>Prestador <small class="ct-nota">vale para todos os contratos dele</small></h3><div class="ct-form">
    <label class="campo w2">Nome<input type="text" class="ct-ro" value="${esc(p.nome || '')}" readonly></label>
    <label class="campo">Código MV<input type="text" class="ct-ro" value="${esc(p.cod || '—')}" readonly></label>
    <label class="campo">Categoria<select name="p_categoria">${opcoesCt(CATEGORIAS_PRESTADOR, p.categoria, '—')}</select></label>
    <label class="campo">CRM<input type="text" name="p_crm" value="${esc(p.crm || '')}"></label><label class="campo">RQE<input type="text" name="p_rqe" value="${esc(p.rqe || '')}"></label>
    <label class="campo w2">E-mail para notificações<input type="email" name="p_email" value="${esc(p.email || '')}"></label>
    <label class="campo">CPF<input type="text" name="p_cpf" value="${esc(p.cpf || '')}" placeholder="000.000.000-00"></label><label class="campo">CPF do sócio <small>(se tiver)</small><input type="text" name="p_cpfSocio" value="${esc(p.cpfSocio || '')}" placeholder="000.000.000-00"></label>
    <label class="campo w2">Telefone / WhatsApp<input type="tel" name="p_telefone" value="${esc(p.telefone || '')}" placeholder="(43) 99999-9999"></label>
    <label class="campo w2">Razão social (emissor NF)<input type="text" name="p_razao" value="${esc(p.razao || '')}"></label><label class="campo w2">CNPJ<input type="text" name="p_cnpj" value="${esc(p.cnpj || '')}"></label></div></div>
  <div class="ct-bloco"><h3>Contrato</h3><div class="ct-form">
    <label class="campo">Tipo de contrato<select name="tipo">${opcoesCt(TIPOS_CONTRATO, ct.tipo, '—')}</select></label>
    <label class="campo w2">Empresa contratante<select name="empresa">${opcoesCt(EMPRESAS_CONTRATANTES, ct.empresa, '—')}</select></label>
    <label class="campo">Situação<select name="situacao"${enc ? ' disabled' : ''}>${opcoesCt(SITUACOES_CONTRATO.map(s => s.nome).filter(s => s !== 'Encerrado' || ct.situacao === 'Encerrado'), ct.situacao)}</select></label>
    <label class="campo">Pagamento<select name="pagamento">${opcoesCt(PAGAMENTOS_CONTRATO, ct.pagamento, '—')}</select></label>
    <label class="campo w2">Regra de repasse<input type="text" name="regra" value="${esc(ct.regra)}"></label>
    <label class="campo">Anexado ao MV?<select name="anexadoMV">${opcoesCt(ANEXADO_MV, ct.anexadoMV, '—')}</select></label>
    <div class="campo w4">Unidades<div class="ct-un">${UNIDADES_CONTRATO.map(u => `<label><input type="checkbox" name="un_${u.cod}"${ct.unidades.includes(u.cod) ? ' checked' : ''}>${esc(nomeUnidadeContrato(u.cod))}</label>`).join('')}</div></div></div></div>
  <div class="ct-bloco"><h3>Datas</h3><div class="ct-form">
    ${d('solicitacao', 'Solicitação')}${d('assinatura', 'Assinatura')}${d('inicio', 'Início da vigência')}
    <label class="campo">Prazo<span style="display:flex;gap:6px"><select name="prazoTipo">${[['', '—'], ['indeterminado', 'Indeterminado'], ['determinado', 'Determinado']].map(([v, t]) => `<option value="${v}"${ct.prazoTipo === v ? ' selected' : ''}>${t}</option>`).join('')}</select><input type="number" min="0" name="prazoMeses" value="${ct.prazoMeses || ''}" placeholder="meses" style="width:80px"></span></label>
    ${calc ? `<label class="campo">Fim da vigência<input type="text" class="ct-ro" value="${fmtD(fim)} (calculado)" readonly></label>` : d('fim', 'Fim da vigência')}
    ${d('revisao', 'Próxima revisão de valores')}
    <label class="campo">Avisar antes de vencer<select name="avisos">${[['90,60,30', '90, 60 e 30 dias'], ['60,30', '60 e 30 dias'], ['30', '30 dias']].map(([v, t]) => `<option value="${v}"${(ct.avisos || AVISOS_VENCIMENTO_PADRAO).join() === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="campo">Renovação<select name="renovacao">${RENOVACOES_CONTRATO.map(x => `<option value="${esc(x)}"${ct.renovacao === x ? ' selected' : ''}>${esc(x || '—')}</option>`).join('')}</select></label></div>
    <p class="ct-nota">${esc(situacaoVigencia(ct, hojeCt()).texto)}${alertaRevisao(ct, hojeCt()) ? ` · ${esc(alertaRevisao(ct, hojeCt()).texto)}` : ''}${ad.total ? ` · ${ad.total} aditivo(s)${ad.ultimoAssinado ? `, último assinado em ${fmtD(ad.ultimoAssinado)}` : ''}` : ''}</p></div>
  <div class="ct-bloco"><h3>Checklist de documentos <span style="font-size:12px">${ck.pct}% <span class="barra" style="display:inline-block;width:120px;vertical-align:middle;margin:0 0 0 6px"><i style="width:${ck.pct}%;background:${ck.pct === 100 ? 'var(--ok)' : 'var(--warn)'}"></i></span></span></h3>
    <div class="ct-chk">${ck.itens.map(i => `<div>${esc(i.rotulo)}${i.auto ? `<span class="${i.valor === 'OK' ? 'ok-t' : 'pen-t'}" title="Calculado pelos dados do contrato">${i.valor}</span>` : `<select name="ck_${i.id}">${['Pendente', 'OK', 'N/A'].map(v => `<option${i.valor === v ? ' selected' : ''}>${v}</option>`).join('')}</select>`}</div>`).join('')}</div></div>
  <div class="ct-lado"><div class="ct-bloco"><h3>Arquivos na pasta</h3>
      <p class="ct-nota" style="margin:0 0 6px">${CT.handle ? `${esc(CT.handle.name)}\\${esc(arq?.pasta || pastaDoContrato(CT.base, ct))}\\` : 'Escolha a pasta dos contratos para guardar os arquivos.'}</p>
      <ul class="ct-hist">${(arq?.arquivos || []).map(n => `<li>${esc(n)}</li>`).join('') || '<li class="muted">Nenhum arquivo.</li>'}</ul>
      <div class="acoes"><button type="button" class="sec mini" id="ctAnexar"${CT.handle ? '' : ' disabled'}>Anexar arquivo</button><input type="file" id="ctAnexarArq" multiple hidden></div></div>
    <div class="ct-bloco"><h3>Histórico</h3><ul class="ct-hist">${[...ct.historico].reverse().map(h => `<li><b>${new Date(h.em).toLocaleDateString('pt-BR')}</b>${h.por ? ` · ${esc(h.por)}` : ''} · ${esc(h.texto)}</li>`).join('')}</ul></div></div>
  <label class="campo" style="margin-top:12px">Observações<textarea name="obs" rows="2" class="ct-obs">${esc(ct.obs)}</textarea></label>
  ${enc ? `<p class="ct-nota">Encerrado: ${esc(enc.forma)}${enc.efetiva ? `, efetivo em ${fmtD(enc.efetiva)}` : ''}.</p>` : ''}
  <div class="acoes" style="justify-content:flex-end">${CT.msg ? `<span class="ct-msg ${CT.msg.tipo}" role="status">${CT.msg.tipo === 'ok' ? '✓ ' : ''}${esc(CT.msg.texto)} <small>${CT.msg.em}</small></span>` : ''}<button type="button" class="sec" id="ctFechar">Fechar</button>${podeExcluirContrato(CT.base, ct.id) ? '<button type="button" class="sec" id="ctExcluir">Excluir contrato</button>' : ''}${enc ? '' : '<button type="button" class="perigo" id="ctEncerrar">Registrar encerramento</button>'}<button type="button" class="sec" id="ctAditivo">+ Aditivo</button><button type="button" id="ctSalvar">Salvar</button></div></form></dialog>`;
}
function htmlAditivosCt() {
  const l = [...CT.base.aditivos].sort((a, b) => _numId(b.id) - _numId(a.id)), quem = id => (prestadorDoContrato(CT.base, contratoPorId(CT.base, id)) || {}).nome || '';
  return `<section class="card"><h2>Aditivos</h2><table><thead><tr><th>ID</th><th>Contrato</th><th>Nº</th><th>Alteração</th><th>Descrição</th><th>Situação</th><th>Assinatura</th><th>Efeitos</th></tr></thead><tbody>
  ${l.map(a => `<tr data-ctad="${a.id}" style="cursor:pointer"><td>${a.id}</td><td>${a.contrato} · ${esc(quem(a.contrato))}</td><td>${String(a.numero).padStart(2, '0')}</td><td>${esc(a.tipo || '—')}</td><td>${esc(a.descricao)}</td><td>${stCt(a.situacao)}</td><td>${fmtD(a.assinatura)}</td><td>${fmtD(a.efeitos)}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">Nenhum aditivo. Registre pelo formulário do contrato («+ Aditivo»).</td></tr>'}
  </tbody></table><p class="ct-nota">Clique num aditivo para mudar a situação ou as datas.</p></section>`;
}
function htmlEncerramentosCt() {
  const quem = id => (prestadorDoContrato(CT.base, contratoPorId(CT.base, id)) || {}).nome || '';
  return `<section class="card"><h2>Encerramentos</h2><table><thead><tr><th>Contrato</th><th>Forma</th><th>Pedido por</th><th>Comunicação</th><th>Efetivo</th><th>Acerto</th><th>Observações</th></tr></thead><tbody>
  ${CT.base.encerramentos.map(e => `<tr><td>${e.contrato} · ${esc(quem(e.contrato))}</td><td>${esc(e.forma)}</td><td>${esc(e.solicitadoPor || '—')}</td><td>${fmtD(e.comunicacao)}</td><td>${fmtD(e.efetiva)}</td><td class="${e.acerto === 'Sim' ? 'ok-t' : 'pen-t'}">${e.acerto === 'Sim' ? 'Concluído' : 'Pendente'}</td><td>${esc(e.obs)}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">Nenhum encerramento. Registre pelo formulário do contrato.</td></tr>'}
  </tbody></table></section>`;
}

/* ---------- Ações ---------- */
function ligarContratos(el) {
  el.querySelectorAll('[data-ctabrir-bt]').forEach(b => b.onclick = () => { CT.sub = 'contratos'; CT.aberto = b.dataset.ctabrirBt; CT.msg = null; desenharContratos(); });
  if ($('ctAlinharBases')) $('ctAlinharBases').onclick = async () => {
    if (!await confirmar('Usar o cadastro de Bases', 'Os contratos passam a usar o código e o nome de Bases → Prestadores. O % e a situação não mudam.', 'Usar o cadastro de Bases')) return;
    const feitos = await alterarContratos(b => alinharCadastroComBases(b, S.cfg), 'Código e nome alinhados com Bases.');
    if (Array.isArray(feitos) && !feitos.length) avisoCt('Nada a alinhar.', 'ok');
  };
  el.querySelectorAll('[data-ctsub]').forEach(b => b.onclick = () => { CT.sub = b.dataset.ctsub; desenharContratos(); });
  el.querySelectorAll('[data-ctabrir]').forEach(tr => tr.onclick = () => { CT.sub = 'contratos'; CT.aberto = tr.dataset.ctabrir; CT.msg = null; desenharContratos(); });
  el.querySelectorAll('[data-ctad]').forEach(tr => tr.onclick = () => dialogoAditivo(tr.dataset.ctad));
  $('ctPasta').onclick = () => CT.handle && CT.status === 'permissao' ? recarregarContratosDaPasta(true).then(listarArquivosContratos).then(desenharContratos) : escolherPastaContratos();
  $('ctImportar').onclick = () => $('ctImpArq').click();
  $('ctImpArq').onchange = () => { const f = $('ctImpArq').files[0]; $('ctImpArq').value = ''; if (f) importarPlanilhaAntigaContratos(f); };
  $('ctExportar').onclick = exportarControleContratos;
  $('ctNovo').onclick = novoContratoDialogo;
  if ($('ctLista')) {
    el.querySelectorAll('[data-ctf]').forEach(inp => {
      const k = inp.dataset.ctf, aplicar = () => { CT.filtro[k] = inp.value; desenharContratos(); const n = $('pag-contratos').querySelector(`[data-ctf="${k}"]`); if (n && inp.tagName === 'INPUT') { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
      if (inp.tagName === 'SELECT') inp.onchange = aplicar; else { let t = null; inp.oninput = () => { clearTimeout(t); t = setTimeout(aplicar, 250); }; }
      inp.onclick = e => e.stopPropagation();
    });
    if ($('ctLimpar')) $('ctLimpar').onclick = () => { CT.filtro = { busca: '', situacao: '', empresa: '', unidade: '' }; desenharContratos(); };
    $('ctIncluir').onclick = incluirDaBaseDialogo;
    el.querySelectorAll('[data-ctsit]').forEach(s => { s.onclick = e => e.stopPropagation(); s.onchange = () => { const id = s.dataset.ctsit, v = s.value; alterarContratos((b, por) => alterarContrato(b, id, { situacao: v }, por, hojeCt()), `${id}: ${v}.`); }; });
    el.querySelectorAll('[data-ctmv]').forEach(bt => bt.onclick = e => { e.stopPropagation(); const id = bt.dataset.ctmv, at = contratoPorId(CT.base, id)?.anexadoMV || '', v = at === 'Anexado' ? 'Não anexado' : at === 'Não anexado' ? '' : 'Anexado';
      alterarContratos((b, por) => alterarContrato(b, id, { anexadoMV: v }, por, hojeCt()), `${id}: ${v || 'anexado ao MV não informado'}.`); });
  }
  if ($('ctForm')) {
    const id = CT.aberto;
    const fechar = () => { CT.aberto = null; CT.msg = null; desenharContratos(); };
    $('ctFechar').onclick = fechar; $('ctX').onclick = fechar; $('ctDlg').oncancel = e => { e.preventDefault(); fechar(); };
    if (!$('ctDlg').open) $('ctDlg').showModal();
    $('ctSalvar').onclick = () => salvarFormContrato(id);
    $('ctAditivo').onclick = () => dialogoAditivo(null, id);
    if ($('ctEncerrar')) $('ctEncerrar').onclick = () => dialogoEncerramento(id);
    if ($('ctExcluir')) $('ctExcluir').onclick = async () => {
      if (!(await confirmar(`Excluir ${id}?`, `O contrato ${esc(id)} sai da lista e do histórico, sem volta. Use só para contrato criado por engano; para contrato que existiu, use «Registrar encerramento». Os arquivos da subpasta não são apagados.`, 'Excluir'))) return;
      const r = await alterarContratos(b => excluirContrato(b, id), `${id} excluído.`); if (r) { CT.aberto = null; desenharContratos(); }
    };
    $('ctAnexar').onclick = () => $('ctAnexarArq').click();
    $('ctAnexarArq').onchange = () => { const fs = [...$('ctAnexarArq').files]; $('ctAnexarArq').value = ''; if (fs.length) anexarArquivosContrato(id, fs); };
  }
}
function salvarFormContrato(id) {
  const f = $('ctForm'), v = n => f.querySelector(`[name="${n}"]`)?.value ?? '';
  const campos = { tipo: v('tipo'), empresa: v('empresa'), pagamento: v('pagamento'), regra: v('regra').trim(), anexadoMV: v('anexadoMV'),
    unidades: UNIDADES_CONTRATO.filter(u => f.querySelector(`[name="un_${u.cod}"]`)?.checked).map(u => u.cod),
    solicitacao: v('solicitacao'), assinatura: v('assinatura'), inicio: v('inicio'), prazoTipo: v('prazoTipo'), prazoMeses: v('prazoMeses'), revisao: v('revisao'),
    avisos: v('avisos').split(',').map(Number), renovacao: v('renovacao'), obs: v('obs').trim() };
  if (f.querySelector('[name="fim"]')) campos.fim = v('fim');
  if (!f.querySelector('[name="situacao"]').disabled) campos.situacao = v('situacao');
  const pc = Object.fromEntries(['categoria', 'crm', 'rqe', 'cpf', 'cpfSocio', 'telefone', 'email', 'razao', 'cnpj'].map(k => [k, v('p_' + k)]));
  const ck = Object.fromEntries(CHECKLIST_CONTRATO.filter(i => !i.auto).map(i => [i.id, v('ck_' + i.id)]));
  return alterarContratos((b, por) => {
    const ct = contratoPorId(b, id); if (!ct) throw new Error(`Contrato ${id} não encontrado.`);
    alterarPrestadorContrato(b, ct.prestadorId, pc);
    for (const [k, x] of Object.entries(ck)) if (x && (ct.checklist[k] || 'Pendente') !== x) marcarChecklist(b, id, k, x, por);
    alterarContrato(b, id, campos, por, hojeCt());
  }, `${id} salvo.`);
}
async function novoContratoDialogo() {
  carregarContratosLocal();
  const conhecidos = new Map();
  for (const p of CT.base.prestadores) conhecidos.set(p.id, p.nome + (p.cod ? ` (${p.cod})` : ''));
  for (const p of S.cfg.prestadores || []) if (p.cod && p.nomeMV && !conhecidos.has(String(p.cod))) conhecidos.set(String(p.cod), `${p.nomeMV} (${p.cod}) · da base`);
  const lista = [...conhecidos].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  const r = await dialogo('Novo contrato', `<label class="campo">Prestador<select name="prest"><option value="">— escolher —</option>${lista.map(([k, t]) => `<option value="${esc(k)}">${esc(t)}</option>`).join('')}</select></label>
    <p class="ct-nota">Ou, se ainda não está em lugar nenhum:</p><label class="campo">Nome do prestador novo<input type="text" name="nome"></label><label class="campo">Código MV (se tiver)<input type="text" name="cod"></label>
    <label class="campo">Tipo de contrato<select name="tipo">${opcoesCt(TIPOS_CONTRATO, '', '—')}</select></label>
    <label class="campo">Situação<select name="situacao">${opcoesCt(SITUACOES_CONTRATO.map(s => s.nome).filter(s => s !== 'Encerrado'), 'Pendente de solicitação')}</select></label>
    <p class="ct-nota">ID: ${proximoIdContrato(CT.base)}</p>`, [['', 'Cancelar', 'sec'], ['ok', 'Criar']]);
  if (r.botao !== 'ok') return;
  const c = r.campos; let prest;
  if (c.prest) { const p = CT.base.prestadores.find(x => x.id === c.prest); const q = (S.cfg.prestadores || []).find(x => String(x.cod) === c.prest);
    prest = p ? { prestadorId: p.id } : { prestador: { cod: q.cod, nome: q.nomeMV, categoria: q.regras?.tipo === 'residente' ? 'Residente' : 'Médico' } }; }
  else if (c.nome.trim()) prest = { prestador: { cod: c.cod.trim(), nome: c.nome.trim().toUpperCase() } };
  else return avisar('Escolha o prestador ou digite o nome.', 'warn');
  const ct = await alterarContratos((b, por) => novoContrato(b, { ...prest, tipo: c.tipo, situacao: c.situacao }, por, hojeCt()), 'Contrato criado.');
  if (ct && ct.id) { CT.sub = 'contratos'; CT.aberto = ct.id; desenharContratos(); }
}
async function incluirDaBaseDialogo() {
  const sem = prestadoresSemContrato(CT.base, S.cfg), disp = prestadoresSemContrato(CT.base, S.cfg, { dispensados: true });
  if (!sem.length && !disp.length) return avisar('Todos os prestadores da base já têm contrato.', 'ok');
  const linha = (p, pref) => `<tr><td><input type="checkbox" name="${pref}${esc(p.cod)}"></td><td>${esc(p.nome)}</td><td>${esc(p.cod)}</td><td>${esc(p.categoria)}</td></tr>`;
  const r = await dialogo('Incluir prestadores da base', `<p class="ct-nota" style="margin-bottom:10px">Prestadores que a ferramenta já conhece e que ainda não têm contrato. Marque e escolha: <b>incluir como pendentes</b> ou <b>não precisa de contrato</b> (sai desta lista e da contagem do Painel).</p>
    ${sem.length ? `<label style="display:flex;gap:6px;font-size:12.5px;margin-bottom:6px"><input type="checkbox" id="ctTodos"> Marcar todos</label>
    <div style="max-height:320px;overflow:auto"><table><thead><tr><th></th><th>Prestador</th><th>Código MV</th><th>Categoria</th></tr></thead><tbody>${sem.map(p => linha(p, 'i_')).join('')}</tbody></table></div>` : '<p class="muted">Nenhum prestador da base sem contrato.</p>'}
    ${disp.length ? `<details style="margin-top:10px"><summary>Não precisam de contrato (${disp.length}): marque para voltar à lista</summary><table><tbody>${disp.map(p => linha(p, 'd_')).join('')}</tbody></table></details>` : ''}`,
    [['', 'Cancelar', 'sec'], ...(disp.length ? [['voltar', 'Voltar para a lista', 'sec']] : []), ...(sem.length ? [['dispensar', 'Não precisa de contrato', 'sec'], ['ok', 'Incluir como pendentes']] : [])]);
  const marcados = pref => Object.entries(r.campos).filter(([k, v]) => k.startsWith(pref) && v).map(([k]) => k.slice(2));
  if (r.botao === 'voltar') {
    const cods = marcados('d_'); if (!cods.length) return avisar('Marque, em «Não precisam de contrato», quem deve voltar.', 'warn');
    return alterarContratos(b => voltarPrestadoresDispensados(b, cods), `${cods.length} prestador(es) de volta à lista.`);
  }
  if (r.botao !== 'ok' && r.botao !== 'dispensar') return;
  const cods = marcados('i_');
  if (!cods.length) return avisar('Nenhum prestador marcado.', 'warn');
  if (r.botao === 'dispensar') return alterarContratos((b, por) => dispensarPrestadoresDaBase(b, S.cfg, cods, por), `${cods.length} prestador(es) marcado(s) como «não precisa de contrato».`);
  await alterarContratos((b, por) => incluirPrestadoresDaBase(b, S.cfg, cods, por, hojeCt()), `${cods.length} prestador(es) incluído(s) como Pendente de solicitação.`);
}
document.addEventListener('change', e => { if (e.target?.id === 'ctTodos') $('dlgCorpo').querySelectorAll('input[name^="i_"]').forEach(x => x.checked = e.target.checked); });
async function dialogoAditivo(adId, contratoId) {
  const ad = adId ? CT.base.aditivos.find(a => a.id === adId) : null, cid = ad ? ad.contrato : contratoId;
  const ct = contratoPorId(CT.base, cid), p = prestadorDoContrato(CT.base, ct) || {};
  const r = await dialogo(ad ? `Aditivo ${ad.id} · ${cid}` : `Novo aditivo · ${cid} ${p.nome || ''}`, `
    <label class="campo">Tipo de alteração<select name="tipo">${opcoesCt(TIPOS_ADITIVO, ad?.tipo || '', '—')}</select></label>
    <label class="campo">Descrição<input type="text" name="descricao" value="${esc(ad?.descricao || '')}"></label>
    <label class="campo">Situação<select name="situacao">${opcoesCt(SITUACOES_ADITIVO, ad?.situacao || 'Em elaboração')}</select></label>
    <label class="campo">Anexado ao MV?<select name="anexadoMV">${opcoesCt(ANEXADO_MV, ad?.anexadoMV || '', '—')}</select></label>
    <label class="campo">Data de assinatura<input type="date" name="assinatura" value="${esc(ad?.assinatura || '')}"></label>
    <label class="campo">Início dos efeitos<input type="date" name="efeitos" value="${esc(ad?.efeitos || '')}"></label>
    <label class="campo">Observações<input type="text" name="obs" value="${esc(ad?.obs || '')}"></label>`, [['', 'Cancelar', 'sec'], ['ok', ad ? 'Salvar' : 'Registrar']]);
  if (r.botao !== 'ok') return;
  await alterarContratos((b, por) => ad ? alterarAditivo(b, ad.id, r.campos, por) : registrarAditivo(b, { ...r.campos, contrato: cid }, por), ad ? `Aditivo ${ad.id} salvo.` : 'Aditivo registrado.');
}
async function dialogoEncerramento(id) {
  const r = await dialogo(`Registrar encerramento · ${id}`, `<p class="ct-nota">O contrato passa para <b>Encerrado</b>. Isso fica no histórico.</p>
    <label class="campo">Forma de encerramento<select name="forma">${opcoesCt(FORMAS_ENCERRAMENTO, '', '— escolher —')}</select></label>
    <label class="campo">Solicitado por<select name="solicitadoPor">${opcoesCt(SOLICITADO_POR, '', '—')}</select></label>
    <label class="campo">Data da comunicação<input type="date" name="comunicacao"></label><label class="campo">Data efetiva<input type="date" name="efetiva"></label>
    <label class="campo">Acerto financeiro concluído?<select name="acerto"><option value="">—</option><option>Sim</option><option>Não</option></select></label>
    <label class="campo">Observações<input type="text" name="obs"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Encerrar contrato', 'perigo']]);
  if (r.botao !== 'ok') return;
  await alterarContratos((b, por) => registrarEncerramento(b, { ...r.campos, contrato: id }, por, hojeCt()), `${id} encerrado.`);
}
async function importarPlanilhaAntigaContratos(f) {
  let imp;
  try { imp = await lerPlanilhaContratos(await lerArquivo(f), hojeCt()); } catch (e) { return avisar(`Não foi possível ler a planilha (${e.message}).`, 'err'); }
  const vazia = !CT.base.contratos.length, rs = imp.resumo;
  const r = await dialogo('Importar planilha antiga', `<p><b>${rs.contratos}</b> contrato(s), <b>${rs.prestadores}</b> prestador(es), ${rs.checklists} checklist(s), ${rs.aditivos} aditivo(s) e ${rs.encerramentos} encerramento(s).</p>
    <p class="ct-nota">${Object.entries(rs.porSituacao).map(([k, n]) => `${esc(k)}: ${n}`).join(' · ')}</p>
    ${vazia ? '' : '<p class="ct-nota">Já há contratos aqui: os IDs que já existem <b>não</b> são substituídos.</p>'}
    ${imp.avisos.length ? `<p><b>Para conferir (${imp.avisos.length}):</b></p><ul class="ct-avisos">${imp.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}`, [['', 'Cancelar', 'sec'], ['ok', 'Importar']]);
  if (r.botao !== 'ok') return;
  await alterarContratos((b, por) => {
    const m = mesclarImportacaoContratos(b, imp.base);
    for (const id of m.novos) { const c = contratoPorId(b, id); if (c.historico[0]) c.historico[0].por = por; }
    if (m.existentes.length) setTimeout(() => avisar(`${m.novos.length} importado(s); ${m.existentes.length} já existia(m) e ficou(aram) como estava(m): ${m.existentes.join(', ')}.`, 'warn'), 50);
    return m;
  }, `${rs.contratos} contrato(s) lidos da planilha antiga.`);
  CT.sub = 'contratos'; desenharContratos();
}
async function exportarControleContratos() {
  const r = await dialogo('Exportar planilha de controle', `<div class="ct-x">${ABAS_EXPORTACAO_CONTRATOS.map(([k, t]) => `<label><input type="checkbox" name="${k}" checked>${t}</label>`).join('')}</div>
    <p class="ct-nota">Gera <b>${esc(nomeExportacaoContratos(hojeCt()))}</b> ${CT.handle ? 'na pasta dos contratos' : '(baixa no computador; escolha a pasta dos contratos para gravar lá)'}.</p>`, [['', 'Cancelar', 'sec'], ['ok', 'Exportar']]);
  if (r.botao !== 'ok') return;
  const abas = ABAS_EXPORTACAO_CONTRATOS.map(a => a[0]).filter(k => r.campos[k]);
  if (!abas.length) return avisar('Marque ao menos uma aba.', 'warn');
  const okPasta = CT.handle && await permissaoContratos(true);   // pede o acesso no clique, antes de gerar
  const zip = criarXlsx(xlsxControleContratos(CT.base, S.cfg, hojeCt(), abas), { fonte: 'Aptos Display' });
  let nome = nomeExportacaoContratos(hojeCt());
  if (!okPasta) { await baixarZip(zip, nome); return avisar(`${nome} baixado.`, 'ok'); }
  try {
    const existe = async n => { try { await CT.handle.getFileHandle(n); return true; } catch (e) { return false; } };
    for (let i = 2; await existe(nome); i++) nome = nomeExportacaoContratos(hojeCt()).replace(/\.xlsx$/, ` (${i}).xlsx`);
    const w = await (await CT.handle.getFileHandle(nome, { create: true })).createWritable();
    await w.write(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })); await w.close();
    avisar(`«${nome}» gravada na pasta dos contratos.`, 'ok');
  } catch (e) { await baixarZip(zip, nome); avisar(`Não deu para gravar na pasta (${e.message}); o arquivo foi baixado.`, 'warn'); }
}
// O selo do menu é atualizado pela inicialização (99-inicializacao.js), depois de o IndexedDB abrir (23/12/2026).
