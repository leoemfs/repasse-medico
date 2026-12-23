/* ---------- Equivalências › Nomes de convênios (v3.0.0-alpha.108, prévia aprovada em 23/12/2026) ----------
 * Prévia: docs/prototipos/equivalencias-convenios-prestadores.png. A mesma rotina das equivalências TUSS: a sugestão
 * (nome visto nos arquivos abertos que parece um convênio cadastrado) entra como pendente; alguém valida (fica o nome e a
 * data); só a validada vale na conferência. Nome validado em dois convênios é conflito e não vale para nenhum.
 * Regras do motor em src/engine/00-util.js (convenioCompativel, nomesEqConvenio, alterarNomeEqConvenio…). */
const FEC = { status: 'pendente', busca: '' };
// Nomes de convênio vistos nos arquivos abertos (convênio do laudo e do MV): sugestões e a coluna de uso.
const conveniosVistosArquivos = () => [...(S.apolo?.laudos || []).map(l => l.convenio), ...(S.relatorios || []).flatMap(x => x.rel.regs.map(r => r.convenio))];

function desenharEqConvenios() {
  const pg = $('pag-equivalencias'), vistos = conveniosVistosArquivos(), temArq = vistos.length > 0;
  const todas = listaEquivalenciasConvenio(S.cfg, vistos), conf = conflitosEqConvenio(S.cfg);
  const cont = k => k === 'conflito' ? todas.filter(x => x.conflito).length : todas.filter(x => x.status === k).length;
  const q = norm(FEC.busca);
  const linhas = todas.filter(x => (FEC.status === '*' || (FEC.status === 'conflito' ? x.conflito : x.status === FEC.status)) && (!q || norm(`${x.convenio} ${x.nome}`).includes(q)))
    .sort((a, b) => (b.conflito - a.conflito) || (b.uso - a.uso) || a.convenio.localeCompare(b.convenio) || String(a.nome).localeCompare(String(b.nome)));
  const kpi = (k, t) => `<button class="eq-kpi${FEC.status === k ? ' on' : ''}" data-ecst="${k}"><b>${k === '*' ? todas.length : cont(k)}</b> ${t}</button>`;
  const sit = x => x.conflito ? '<span class="badge err">em conflito</span>' : `<span class="badge ${x.status === 'validada' ? 'ok' : x.status === 'pendente' ? 'warn' : 'info'}">${esc(STATUS_NOME_EQ[x.status].toLowerCase())}</span>`;
  const quem = x => x.sugestao ? 'sugestão: nome visto nos arquivos abertos' : x.conflito ? `«${esc(x.nome)}» também está em ${esc(conf.find(c => c.nome === norm(x.nome))?.convenios.filter(n => n !== x.convenio).join(', ') || '')}`
    : x.status === 'validada' && x.responsavel ? `${esc(x.responsavel)} · ${new Date(x.validadoEm).toLocaleDateString('pt-BR')}` : esc(x.origem || '—');
  const attrs = x => `data-conv="${esc(x.convenio)}" data-nome="${esc(x.nome)}"`;
  const acoes = x => x.conflito ? `<button class="mini" data-ecres="${esc(norm(x.nome))}">Resolver…</button>`
    : x.status === 'pendente' ? `<button class="mini" data-ecac="validada" ${attrs(x)}>Validar</button> <button class="sec mini" data-ecac="desativada" ${attrs(x)}>Não é o mesmo</button>`
    : x.status === 'validada' ? `<button class="sec mini" data-ecac="desativada" ${attrs(x)}>Desativar…</button>`
    : `<button class="sec mini" data-ecac="validada" ${attrs(x)}>Reativar</button>`;
  const hist = x => x.historico?.length ? `<details class="small"><summary>Histórico (${x.historico.length})</summary><ul>${x.historico.map(h => `<li>${new Date(h.em).toLocaleString('pt-BR')} · ${esc(h.por || '—')}: ${esc(STATUS_NOME_EQ[h.de] || h.de)} → ${esc(STATUS_NOME_EQ[h.para] || h.para)}${h.motivo ? ` (${esc(h.motivo)})` : ''}</li>`).join('')}</ul></details>` : '';
  pg.innerHTML = `<div class="card" id="eqConv"><div class="eq-topo">
      <div class="eq-kpis">${kpi('pendente', 'pendentes')}${kpi('validada', 'validadas')}${kpi('desativada', 'desativadas')}${kpi('conflito', 'em conflito')}${kpi('*', 'todas')}</div>
      <div class="eq-acoes-topo"><input type="search" id="ecBusca" value="${esc(FEC.busca)}" placeholder="Buscar convênio ou nome" aria-label="Buscar"> <button id="ecNova">+ Nova equivalência</button></div></div>
    ${conf.length ? `<div class="eq-alerta err">⚠ <b>${conf.length} conflito(s):</b> ${conf.map(c => `«${esc(c.nome)}» está validado em ${c.convenios.map(esc).join(' e ')}`).join('; ')}. Enquanto não resolver, esse nome não confirma nenhum convênio. <button class="mini" data-ecst="conflito">Ver</button></div>` : ''}
    <div class="tw"><table id="ecTab"><thead><tr><th>Convênio no MV</th><th>Nome no laudo ou no MV</th><th>Situação</th><th>Quem / origem</th><th class="n">Linhas nos arquivos abertos</th><th></th></tr></thead><tbody>${linhas.length ? linhas.map(x => `<tr${x.conflito ? ' class="err"' : ''}>
      <td><b>${esc(x.convenio)}</b></td><td>${esc(x.nome)}${hist(x)}</td><td>${sit(x)}</td><td class="small muted">${quem(x)}</td><td class="n small">${temArq ? x.uso : '—'}</td><td style="white-space:nowrap">${acoes(x)}</td></tr>`).join('')
      : `<tr><td colspan="6" class="muted">${FEC.status === 'pendente' ? (temArq ? 'Nenhuma sugestão pendente: os nomes dos arquivos abertos já são de convênios cadastrados ou já foram decididos.' : 'Nenhuma pendente. As sugestões aparecem quando a planilha de laudos ou os relatórios do MV estão abertos.') : 'Nada neste filtro.'}</td></tr>`}</tbody></table></div></div>
    <details class="card fh-como"><summary>Como funciona</summary><p class="small muted">O laudo e o MV às vezes escrevem o mesmo convênio de jeitos diferentes (resumido na planilha de laudos, cortado no MV). Aqui fica a lista de nomes equivalentes de cada convênio, com a mesma rotina das equivalências TUSS: a sugestão vem dos arquivos abertos e entra como <b>pendente</b>; quem valida fica registrado com a data; só o nome <b>validado</b> vale na conferência. «Não é o mesmo» guarda a decisão e a sugestão não volta. O mesmo nome validado em dois convênios é <b>conflito</b> e não vale para nenhum até alguém escolher em qual ele fica. Nomes em que um é o começo do outro (UNIMED e UNIMED CENTRAL) já contam como o mesmo convênio, sem precisar de cadastro. O cadastro do convênio (nome e tipo) continua em Bases e regras › Convênios. Depois de validar, rode a conferência de novo para valer.</p></details>`;
  pg.querySelectorAll('[data-ecst]').forEach(b => b.onclick = () => { FEC.status = b.dataset.ecst; desenharEqConvenios(); });
  const bu = $('ecBusca'); bu.oninput = () => { FEC.busca = bu.value; const pos = bu.selectionStart; desenharEqConvenios(); const n = $('ecBusca'); n.focus(); n.setSelectionRange(pos, pos); };
  $('ecNova').onclick = () => novaEqConvenio();
  pg.querySelectorAll('[data-ecac]').forEach(b => b.onclick = () => decidirEqConvenio(b.dataset.conv, b.dataset.nome, b.dataset.ecac));
  pg.querySelectorAll('[data-ecres]').forEach(b => b.onclick = () => resolverConflitoConvenioTela(conf.find(c => c.nome === b.dataset.ecres)));
}

async function decidirEqConvenio(convenio, nome, status) {
  const op = await exigirOperador(); if (!op) return;
  let motivo = '';
  if (status === 'desativada') {
    const ja = nomesEqConvenio(S.cfg.convenios.find(c => c.nome === convenio) || {}).find(r => norm(r.nome) === norm(nome));
    if (ja?.status === 'validada') {
      const r = await dialogo(`Desativar «${nome}»?`, `<p>«${esc(nome)}» deixa de contar como o convênio «${esc(convenio)}» na conferência.</p><label class="campo">Motivo<input type="text" name="motivo"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Desativar']]);
      if (r.botao !== 'ok') return; motivo = r.campos.motivo.trim();
    } else motivo = 'não é o mesmo convênio';
  }
  const r = alterarNomeEqConvenio(S.cfg, convenio, nome, status, op, motivo, 'sugestão dos arquivos abertos');
  if (r.erro) return avisar(r.erro, 'warn');
  salvarCfg(status === 'validada' ? `«${nome}» passa a contar como o convênio «${convenio}». Rode a conferência de novo para valer.` : `«${nome}» não conta como o convênio «${convenio}».`, 'regras');
  desenharEqConvenios();
}

async function novaEqConvenio() {
  const op = await exigirOperador(); if (!op) return;
  if (!S.cfg.convenios.length) return avisar('Cadastre o convênio antes, em Bases e regras › Convênios.', 'warn');
  const d = await dialogo('Nova equivalência de convênio', `<p class="small muted">O nome fica validado por ${esc(op)} e passa a contar como o convênio escolhido na conferência.</p>
    <label class="campo">Convênio no MV *<select name="conv">${opcoes(S.cfg.convenios.map(c => [c.nome, c.nome]).sort((a, b) => a[0].localeCompare(b[0])), '')}</select></label>
    <label class="campo">Outro nome do mesmo convênio *<input type="text" name="nome" placeholder="como aparece no laudo ou no MV"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Validar']]);
  if (d.botao !== 'ok') return;
  const nome = d.campos.nome.trim(); if (!nome) return avisar('Escreva o outro nome do convênio.', 'warn');
  const r = alterarNomeEqConvenio(S.cfg, d.campos.conv, nome, 'validada', op, 'cadastro manual', `cadastro manual (${op})`);
  if (r.erro) return avisar(r.erro, 'warn');
  salvarCfg(`«${nome.toUpperCase()}» passa a contar como o convênio «${d.campos.conv}». Rode a conferência de novo para valer.`, 'regras');
  FEC.status = 'validada'; desenharEqConvenios();
}

async function resolverConflitoConvenioTela(c) {
  if (!c) return;
  const op = await exigirOperador(); if (!op) return;
  const d = await dialogo(`Resolver conflito de «${c.nome}»`, `<p>Em qual convênio o nome «${esc(c.nome)}» fica? Nos outros ele é desativado (fica no histórico).</p>
    <label class="campo">Fica em<select name="manter">${opcoes(c.convenios.map(n => [n, n]), c.convenios[0])}</select></label><label class="campo">Justificativa<input type="text" name="motivo"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Resolver']]);
  if (d.botao !== 'ok') return;
  const n = resolverConflitoNomeConvenio(S.cfg, c.nome, d.campos.manter, op, d.campos.motivo.trim());
  salvarCfg(`«${c.nome}» fica só em «${d.campos.manter}» (${n} desativado(s)). Rode a conferência de novo para valer.`, 'regras');
  desenharEqConvenios();
}
