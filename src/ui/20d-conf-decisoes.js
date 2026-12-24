/* ============================================================
 * Conferência cruzada MV × Apolo — Curitiba (V3), NCs e correções no MV, decisões da linha e aceite
 * Parte do código da Conferência, dividido em 24/12/2026 (começa em 20-conferencia.js).
 * ============================================================ */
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

