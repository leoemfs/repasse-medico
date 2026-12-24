/* ============================================================
 * Conferência cruzada MV × Apolo — linha aberta, comparação MV × laudo, histórico, Excel e «Conferir de novo»
 * Parte do código da Conferência, dividido em 24/12/2026 (começa em 20-conferencia.js).
 * ============================================================ */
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
