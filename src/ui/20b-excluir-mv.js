/* ============================================================
 * Item 13 da lista de 23/12/2026 (prévia aprovada: https://claude.ai/artifact/C2uBAC2VrZc7iwskbSdffU)
 * Aba «Excluir do MV» da Conferência cruzada e cadastro «Procedimentos que não são pagos» (Bases e regras › Tipo de item).
 * Regras em src/engine/63b-excluir-mv.js. Só tela: a classe e o valor das linhas não mudam aqui.
 * ============================================================ */
const fmtIsoBR = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—';
function cartaoExcluirMV(sx) {
  const sel = S.conf.selExc || (S.conf.selExc = new Set());
  const BADGE = { pedir: 'err', pedida: 'warn', confirmada: 'ok' };
  const linha = (it, j) => {
    const x = it.linha, rs = it.pedido?.resumo || {};
    const at = x ? x.r.atendimento : rs.atendimento, data = x ? fmtData(x.r.data) : fmtIsoBR(rs.data);
    const item = x ? `${x.r.codigo || ''} · ${x.r.procDesc || ''}` : `${rs.codigo || ''} · ${rs.desc || ''}`;
    const motivo = x?.b?.naoPago?.motivo || '';
    const pedido = it.pedido ? `<div class="small muted">pedida por ${esc(it.pedido.por || '—')} em ${new Date(it.pedido.em).toLocaleDateString('pt-BR')}</div>` : '';
    return `<tr class="ex-${it.situacao}"><td>${it.situacao === 'confirmada' ? '' : `<input type="checkbox" data-excsel="${j}"${sel.has(j) ? ' checked' : ''} aria-label="Selecionar">`}</td>
      <td><span class="badge ${BADGE[it.situacao]}">${SIT_EXCLUIR_MV[it.situacao]}</span>${it.continua ? '<div class="small" style="color:var(--err)">continua no PDF novo: peça de novo</div>' : ''}${pedido}</td>
      <td><span class="chip">${esc(it.tipo)}</span>${motivo ? `<div class="small muted">${esc(motivo)}</div>` : ''}</td>
      <td>${x ? copiavel(x.r.paciente) : '<span class="muted">—</span>'}</td><td>${copiavel(at)}</td><td>${esc(data)}</td><td>${esc(item)}</td>
      <td class="n">${fmtBR(x ? x.r.vlRepasse : rs.valor)}</td></tr>`;
  };
  const algumSel = sel.size > 0;
  return `<div class="card ex-card"><h2>Itens a excluir do MV</h2>
    <p class="lead">Não compõem o repasse deste prestador e já estão fora do fechamento. Peça a exclusão no MV, marque aqui e, depois de corrigir, <b>releia o PDF</b>: a reconferência confirma o que saiu.</p>
    <div class="ex-resumo"><div class="ex-kp err"><b>${sx.n.pedir}</b>a pedir</div><div class="ex-kp warn"><b>${sx.n.pedida}</b>pedidos, aguardando o PDF novo</div><div class="ex-kp ok"><b>${sx.n.confirmada}</b>confirmados (saíram do PDF)</div><div class="ex-kp"><b>R$ ${fmtBR(sx.valor)}</b>total ainda no relatório</div>
      <span class="sy-esp"></span><button class="sec" id="exReler">Reler o PDF e confirmar</button></div>
    <div class="tw"><table class="ex-tab"><thead><tr><th><input type="checkbox" id="exTodos" aria-label="Selecionar todos"${algumSel && sel.size === sx.itens.filter(i => i.situacao !== 'confirmada').length ? ' checked' : ''}></th><th>Situação</th><th>Tipo</th><th>Paciente</th><th>Atendimento</th><th>Data</th><th>Item no MV</th><th class="n">Vl Repasse</th></tr></thead>
      <tbody>${sx.itens.map(linha).join('')}</tbody></table></div>
    <div class="acoes ex-lote"><span class="small muted" id="exSelN">${algumSel ? `Com os ${sel.size} selecionado(s):` : 'Com os selecionados:'}</span>
      <button class="mini" id="exPedir"${algumSel ? '' : ' disabled'}>Marcar exclusão pedida</button>
      <button class="sec mini" id="exCopiar">Copiar lista para pedir no MV</button>
      <details class="cf-menu"><summary class="sec mini">Mais ações ▾</summary><div class="cf-menu-itens">
        <button class="sec" id="exVoltar"${algumSel ? '' : ' disabled'}>Voltar para «a pedir»</button>
        <button class="sec" id="exNaoPagar"${algumSel ? '' : ' disabled'}>Não pagar estes códigos (cadastrar)…</button>
        <button class="sec" id="exExcel">Exportar (.xlsx)</button></div></details></div></div>
    <details class="card"><summary><b>Como funciona</b></summary><ul class="small">
      <li>A aba só aparece quando a conferência encontra HM, taxa, material, medicamento ou código cadastrado como não pago; o número vermelho é o que <b>ainda falta pedir</b>.</li>
      <li><b>Marcar exclusão pedida</b> (um a um ou em lote) deixa o item amarelo até o PDF novo. Fica na competência e vai para a pasta com as conferências.</li>
      <li><b>Reler o PDF</b>: o que saiu do relatório vira verde «confirmado»; o que continua volta a vermelho, com o aviso.</li>
      <li><b>Copiar lista</b> copia paciente, atendimento, conta e item de cada linha, pronto para mandar ao faturamento (sem os confirmados).</li>
      <li>Os códigos de <b>Bases e regras › Tipo de item › Procedimentos que não são pagos</b> entram aqui como «${esc(ROTULO_NAO_PAGO)}», com o motivo. O cadastro vale nas conferências feitas depois dele; o que já foi aceito não muda.</li>
      <li>Nada daqui muda o valor: esses itens já estão na classe Excluído e não entram em «só o que falta decidir».</li></ul></details>`;
}
const linhasSelExc = () => [...(S.conf?.selExc || [])].map(j => S.conf.excluir?.itens[j]).filter(it => it && it.linha).map(it => it.linha);
document.addEventListener('change', e => {
  if (!e.target.closest('.ex-card')) return;
  const sx = S.conf?.excluir; if (!sx) return;
  const sel = S.conf.selExc || (S.conf.selExc = new Set());
  const cb = e.target.closest('[data-excsel]');
  if (cb) { cb.checked ? sel.add(+cb.dataset.excsel) : sel.delete(+cb.dataset.excsel); desenharConferencia(); return; }
  if (e.target.id === 'exTodos') { sel.clear(); if (e.target.checked) sx.itens.forEach((it, j) => { if (it.situacao !== 'confirmada') sel.add(j); }); desenharConferencia(); }
});
document.addEventListener('click', async e => {
  const card = e.target.closest('.ex-card'); if (!card || !S.conf) return;
  const cp = e.target.closest('[data-copiar]');
  if (cp) { e.stopPropagation(); try { await navigator.clipboard.writeText(cp.dataset.copiar); const k = cp.closest('.cpv') || cp; k.classList.add('ok'); setTimeout(() => k.classList.remove('ok'), 1200); } catch (_) { avisar('Não foi possível copiar: selecione o texto e use Ctrl+C.', 'warn'); } return; }
  const b = e.target.closest('button'); if (!b) return;
  if (b.closest('.cf-menu-itens')) b.closest('details').open = false;
  const { ctx } = S.conf, chave = ctx.chaveCompetencia || S.comp;
  if (b.id === 'exReler') { const r = $('cfReconferir'); if (r) r.click(); return; }
  if (b.id === 'exCopiar') {
    const txt = textoListaExcluirMV((S.conf.excluir?.itens || []).filter(it => it.situacao !== 'confirmada' && (!S.conf.selExc?.size || S.conf.selExc.has(S.conf.excluir.itens.indexOf(it)))));
    if (!txt) return avisar('Nada a copiar.', 'info');
    try { await navigator.clipboard.writeText(txt); b.textContent = 'Copiado ✓'; setTimeout(() => { b.textContent = 'Copiar lista para pedir no MV'; }, 1500); } catch (_) { avisar('Não foi possível copiar.', 'warn'); }
    return;
  }
  if (b.id === 'exExcel') return exportarExcluirMV();
  if (b.id === 'exPedir' || b.id === 'exVoltar') {
    const ls = linhasSelExc(); if (!ls.length) return;
    if (!exigirAberta(S.comp, 'marcar exclusões pedidas')) return;
    const op = await exigirOperador(); if (!op) return;
    const n = b.id === 'exPedir' ? marcarExclusaoPedida(S.compReg, chave, ctx, ls, op) : desfazerExclusaoPedida(S.compReg, chave, ctx, ls);
    salvarCompReg(); S.conf.selExc = new Set();
    avisar(b.id === 'exPedir' ? `${n} exclusão(ões) marcada(s) como pedida(s). Depois de corrigir no MV, releia o PDF.` : `${n} item(ns) voltaram para «a pedir».`, 'ok');
    desenharConferencia(); return;
  }
  if (b.id === 'exNaoPagar') { const ls = linhasSelExc(); if (ls.length) await cadastrarNaoPagos(ls); }
});
// «Não pagar este código» na linha aberta da Prévia.
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-naopagar]'); if (!b || !S.conf) return;
  e.stopPropagation();
  const x = S.conf.res.linhas[+b.dataset.naopagar]; if (x?.r) await cadastrarNaoPagos([x]);
});
async function cadastrarNaoPagos(linhas) {
  const cods = [...new Map(linhas.filter(x => x?.r?.codigo && !naoPagoDoCodigo(S.cfg, x.r.codigo)).map(x => [chaveCodNaoPago(x.r.codigo), x.r])).values()];
  if (!cods.length) return avisar('Esses códigos já estão na lista de procedimentos que não são pagos.', 'info');
  const op = await exigirOperador(); if (!op) return;
  const r = await dialogo('Não pagar este código', `<p class="small">${cods.map(c => `<b>${esc(c.codigo)}</b> · ${esc(c.procDesc || '')}`).join('<br>')}</p>
    <p class="small muted">O código entra em <b>Bases e regras › Tipo de item › Procedimentos que não são pagos</b>: em toda conferência feita depois daqui, a linha fica fora do valor (classe Excluído) e aparece na aba «Excluir do MV». Conferências já guardadas e aceites não mudam. Vai para a pasta com a configuração.</p>
    <label class="campo">Motivo (opcional)<input type="text" name="mot" placeholder="ex.: sedação é da anestesia"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Cadastrar como não pago']]);
  if (r.botao !== 'ok') return;
  try { for (const c of cods) adicionarNaoPago(S.cfg, { cod: c.codigo, desc: c.procDesc, motivo: r.campos.mot }, op); }
  catch (err) { return avisar(err.message, 'warn'); }
  salvarCfg(`Procedimento(s) que não são pagos: ${cods.map(c => c.codigo).join(', ')}`);
  avisar(`${cods.length} código(s) cadastrado(s) como não pago(s). Para valer neste relatório, use «Reler o PDF e conferir de novo».`, 'ok');
}
function exportarExcluirMV() {
  const sx = S.conf?.excluir, ctx = S.conf?.ctx; if (!sx?.itens.length) return;
  const linhas = [cabecalho(['Situação', 'Tipo', 'Paciente', 'Atendimento', 'Conta', 'Data', 'Código', 'Item no MV', 'Vl Repasse', 'Pedida por', 'Pedida em'])];
  for (const it of sx.itens) {
    const x = it.linha, rs = it.pedido?.resumo || {};
    linhas.push([SIT_EXCLUIR_MV[it.situacao] + (it.continua ? ' (continua no PDF novo)' : ''), it.tipo, x ? x.r.paciente : '', x ? x.r.atendimento : rs.atendimento || '', x ? x.r.conta : rs.conta || '',
      x ? fmtData(x.r.data) : fmtIsoBR(rs.data), x ? x.r.codigo : rs.codigo || '', x ? x.r.procDesc : rs.desc || '', { v: +(x ? x.r.vlRepasse : rs.valor) || 0, st: { fmt: 'money' } },
      it.pedido?.por || '', it.pedido ? new Date(it.pedido.em).toLocaleDateString('pt-BR') : '']);
  }
  baixarZip(criarXlsx([{ nome: 'Excluir do MV', linhas, larguras: [26, 22, 34, 14, 12, 12, 12, 44, 12, 14, 12], filtro: true, congelar: 1 }]),
    `Excluir_do_MV_${nomeSeguro(ctx.relatorio.cab.prestadorNome)}_${ctx.relatorio.cab.repasse || ''}.xlsx`);
}

/* ---------- Bases e regras › Tipo de item › Procedimentos que não são pagos ---------- */
function cardNaoPagos() {
  const lista = S.cfg.naoPagos || [];
  return `<div class="card" data-sub="itens" id="cardNaoPagos"><h2>Procedimentos que não são pagos <span class="muted small">${lista.length} código(s)</span></h2>
    <p class="lead">Códigos TUSS que nunca compõem o repasse. Quando aparecerem num relatório, a linha fica fora do valor (classe Excluído) e vai para a aba «Excluir do MV» da Conferência com o tipo «${esc(ROTULO_NAO_PAGO)}» e o motivo. Vale nas conferências feitas depois do cadastro.</p>
    <div class="acoes np-add"><input id="npCod" placeholder="Código TUSS" inputmode="numeric" style="max-width:160px" aria-label="Código TUSS"><input id="npDesc" placeholder="Descrição (opcional)" style="max-width:300px" aria-label="Descrição"><input id="npMot" placeholder="Motivo (opcional), ex.: sedação é da anestesia" style="max-width:340px" aria-label="Motivo"><button class="sec" id="npAdd">Adicionar</button></div>
    ${lista.length ? `<div class="np-lista">${lista.map(n => `<div class="np-item"><span class="cod">${esc(n.cod)}</span><span class="nm">${esc(n.desc || '(sem descrição)')}<small>${n.motivo ? esc(n.motivo) + ' · ' : ''}${esc(n.por || '—')}${n.em ? ` em ${new Date(n.em).toLocaleDateString('pt-BR')}` : ''}</small></span><button class="perigo mini" data-nprm="${esc(n.cod)}" title="Tirar da lista" aria-label="Tirar ${esc(n.cod)} da lista">✕</button></div>`).join('')}</div>` : '<p class="small muted">Nenhum código cadastrado.</p>'}
    <p class="small muted" style="margin-bottom:0">Atalho: na linha aberta da Conferência, «Não pagar este código…» cadastra direto daqui.</p></div>`;
}
function ligarNaoPagos() {
  const add = $('npAdd'); if (!add) return;
  add.onclick = async () => {
    const op = await exigirOperador(); if (!op) return;
    try { adicionarNaoPago(S.cfg, { cod: $('npCod').value, desc: $('npDesc').value, motivo: $('npMot').value }, op); }
    catch (err) { return avisar(err.message, 'warn'); }
    salvarCfg(`Procedimento que não é pago: ${$('npCod').value.trim()}`); avisar('Código cadastrado como não pago.', 'ok'); RENDER.bases();
  };
  document.querySelectorAll('[data-nprm]').forEach(b => b.onclick = async () => {
    if (!await confirmar('Tirar da lista?', `O código ${b.dataset.nprm} volta a seguir as regras de classificação nas próximas conferências.`, 'Tirar da lista')) return;
    removerNaoPago(S.cfg, b.dataset.nprm); salvarCfg(`Procedimento volta a ser pago: ${b.dataset.nprm}`); RENDER.bases();
  });
}
