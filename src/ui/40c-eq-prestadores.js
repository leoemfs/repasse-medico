/* ---------- Equivalências › Nomes de médicos (v3.0.0-alpha.108, parte 2; prévia aprovada em 23/12/2026) ----------
 * Prévia: docs/prototipos/equivalencias-convenios-prestadores.png. Os aliases do Apolo com a mesma rotina das
 * equivalências TUSS: sugestão pendente → Validar (quem e quando) ou «Não é o mesmo»; só o alias validado identifica o
 * prestador (RN-208); o mesmo nome em dois prestadores é conflito e não é aplicado. O cadastro do prestador (código,
 * regras, unidades) continua em Bases e regras › Prestadores e regras. Regras do motor em src/engine/40-config.js. */
const FEP = { status: 'pendente', busca: '' };
const medicosDoApoloAberto = () => S.apolo ? [...contar(S.apolo.laudos.filter(l => l.medico), l => l.medico)] : [];

function desenharEqPrestadores() {
  const pg = $('pag-equivalencias'), medicos = medicosDoApoloAberto(), temArq = medicos.length > 0;
  const todas = listaEquivalenciasPrestador(S.cfg, medicos), conf = conflitosAliasPrestador(S.cfg);
  const cont = k => k === 'conflito' ? todas.filter(x => x.conflito).length : todas.filter(x => x.status === k).length;
  const q = norm(FEP.busca);
  const linhas = todas.filter(x => (FEP.status === '*' || (FEP.status === 'conflito' ? x.conflito : FEP.status === 'pendente' ? ['pendente', 'sem-prestador'].includes(x.status) : x.status === FEP.status))
    && (!q || norm(`${x.cod} ${x.nomeMV} ${x.nome}`).includes(q)))
    .sort((a, b) => (b.conflito - a.conflito) || (b.uso - a.uso) || String(a.nome).localeCompare(String(b.nome)) || a.cod.localeCompare(b.cod));
  const kpi = (k, n, t) => `<button class="eq-kpi${FEP.status === k ? ' on' : ''}" data-epst="${k}"><b>${n}</b> ${t}</button>`;
  const sit = x => x.conflito ? '<span class="badge err">em conflito</span>' : x.status === 'sem-prestador' ? '<span class="badge err">sem prestador</span>'
    : `<span class="badge ${x.status === 'validado' ? 'ok' : x.status === 'pendente' ? 'warn' : 'info'}">${esc(STATUS_ALIAS[x.status].toLowerCase())}</span>`;
  const outros = x => conf.find(c => c.nome === norm(x.nome))?.prestadores.filter(p => String(p.cod) !== x.cod).map(p => `${p.cod} - ${p.nomeMV}`).join(', ') || '';
  const quem = x => x.conflito ? `«${esc(x.nome)}» também identifica ${esc(outros(x))}` : x.status === 'validado' && x.responsavel ? `${esc(x.responsavel)}${x.em ? ` · ${new Date(x.em).toLocaleDateString('pt-BR')}` : ''}` : esc(x.origem || '—');
  const attrs = x => `data-cod="${esc(x.cod)}" data-nome="${esc(x.nome)}"`;
  const acoes = x => x.conflito ? `<button class="mini" data-epres="${esc(norm(x.nome))}">Resolver…</button>`
    : x.status === 'sem-prestador' ? `<button class="mini" data-eplig="${esc(x.nome)}" data-n="${x.uso}">Ligar a um prestador…</button>`
    : x.status === 'pendente' ? `<button class="mini" data-epac="validado" ${attrs(x)}>Validar</button> <button class="sec mini" data-epac="desativado" ${attrs(x)}>Não é o mesmo</button>`
    : x.status === 'validado' ? `<button class="sec mini" data-epac="desativado" ${attrs(x)}>Desativar…</button>`
    : `<button class="sec mini" data-epac="validado" ${attrs(x)}>Reativar</button>`;
  const hist = x => x.historico?.length ? `<details class="small"><summary>Histórico (${x.historico.length})</summary><ul>${x.historico.map(h => `<li>${new Date(h.em).toLocaleString('pt-BR')} · ${esc(h.por || '—')}: ${esc(STATUS_ALIAS[h.de] || h.de || '—')} → ${esc(STATUS_ALIAS[h.para] || h.para)}${h.motivo ? ` (${esc(h.motivo)})` : ''}</li>`).join('')}</ul></details>` : '';
  const nPend = cont('pendente') + cont('sem-prestador');
  pg.innerHTML = `<div class="card" id="eqPrest"><div class="eq-topo">
      <div class="eq-kpis">${kpi('pendente', nPend, 'pendentes')}${kpi('validado', cont('validado'), 'validados')}${kpi('desativado', cont('desativado'), 'desativados')}${kpi('conflito', cont('conflito'), 'em conflito')}${kpi('*', todas.length, 'todos')}</div>
      <div class="eq-acoes-topo"><input type="search" id="epBusca" value="${esc(FEP.busca)}" placeholder="Buscar código ou nome" aria-label="Buscar"> <button id="epNova">+ Nova equivalência</button></div></div>
    ${conf.length ? `<div class="eq-alerta err">⚠ <b>${conf.length} conflito(s):</b> ${conf.map(c => `«${esc(c.nome)}» identifica ${c.prestadores.map(p => esc(`${p.cod} - ${p.nomeMV}`)).join(' e ')}`).join('; ')}. Enquanto não resolver, esse médico não é ligado a nenhum prestador. <button class="mini" data-epst="conflito">Ver</button></div>` : ''}
    <div class="tw"><table id="epTab"><thead><tr><th>Prestador no MV (código · nome)</th><th>Médico no laudo (Apolo)</th><th>Situação</th><th>Quem / origem</th><th class="n">Laudos no Apolo aberto</th><th></th></tr></thead><tbody>${linhas.length ? linhas.map(x => `<tr>
      <td><b>${x.cod ? `${esc(x.cod)} · ${esc(x.nomeMV)}` : '— sem cadastro —'}</b></td><td>${esc(x.nome)}${hist(x)}</td><td>${sit(x)}</td><td class="small muted">${quem(x)}</td><td class="n small">${temArq ? x.uso : '—'}</td><td style="white-space:nowrap">${acoes(x)}</td></tr>`).join('')
      : `<tr><td colspan="6" class="muted">${FEP.status === 'pendente' ? (temArq ? 'Nenhum pendente: todos os médicos da planilha de laudos aberta já estão ligados a um prestador.' : 'Nenhum pendente. As sugestões aparecem quando a planilha de laudos está aberta.') : 'Nada neste filtro.'}</td></tr>`}</tbody></table></div></div>
    <details class="card fh-como"><summary>Como funciona</summary><p class="small muted">O médico do laudo (Apolo) só é ligado ao prestador do MV pelo nome igual ao do cabeçalho do relatório ou por um nome equivalente <b>validado</b>. A ferramenta nunca liga sozinha: médico sem vínculo com nome parecido no cadastro aparece como <b>pendente</b>, para «Validar» ou «Não é o mesmo» (a sugestão não volta). Sem nome parecido, aparece como <b>sem prestador</b>: «Ligar a um prestador…» cadastra o código do MV ou liga a um prestador já cadastrado. O mesmo nome ligado a dois prestadores é <b>conflito</b> e não é aplicado até alguém escolher. O cadastro do prestador (código, regras, unidades) continua em Bases e regras › Prestadores e regras. Depois de validar, rode a conferência de novo para valer.</p></details>`;
  pg.querySelectorAll('[data-epst]').forEach(b => b.onclick = () => { FEP.status = b.dataset.epst; desenharEqPrestadores(); });
  const bu = $('epBusca'); bu.oninput = () => { FEP.busca = bu.value; const pos = bu.selectionStart; desenharEqPrestadores(); const n = $('epBusca'); n.focus(); n.setSelectionRange(pos, pos); };
  $('epNova').onclick = () => novaEqPrestador();
  pg.querySelectorAll('[data-epac]').forEach(b => b.onclick = () => decidirEqPrestador(b.dataset.cod, b.dataset.nome, b.dataset.epac));
  pg.querySelectorAll('[data-eplig]').forEach(b => b.onclick = async () => { await cadastrarMedicoApolo(b.dataset.eplig, +b.dataset.n || 0); desenharEqPrestadores(); });
  pg.querySelectorAll('[data-epres]').forEach(b => b.onclick = () => resolverConflitoAliasTela(conf.find(c => c.nome === b.dataset.epres)));
}

async function decidirEqPrestador(cod, nome, status) {
  const op = await exigirOperador(); if (!op) return;
  let motivo = '';
  if (status === 'desativado') {
    const p = S.cfg.prestadores.find(x => String(x.cod) === String(cod)), a = (p?.aliases || []).find(x => norm(x.nome) === norm(nome));
    if (a?.status === 'validado') {
      const r = await dialogo(`Desativar «${nome}»?`, `<p>«${esc(nome)}» deixa de identificar o prestador ${esc(cod)} - ${esc(p.nomeMV)} na conferência.</p><label class="campo">Motivo<input type="text" name="motivo"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Desativar']]);
      if (r.botao !== 'ok') return; motivo = r.campos.motivo.trim();
    } else motivo = 'não é o mesmo médico';
  } else if (S.cfg.prestadores.some(x => String(x.cod) !== String(cod) && (norm(x.nomeMV) === norm(nome) || (x.aliases || []).some(a => a.status === 'validado' && norm(a.nome) === norm(nome))))
    && !await confirmar('Nome já ligado a outro prestador', `«${esc(nome)}» já identifica outro prestador. Com dois vínculos, fica em conflito e não é aplicado até resolver.`, 'Validar mesmo assim')) return;
  const r = alterarAliasPrestador(S.cfg, cod, nome, status, op, motivo, 'sugestão: nome parecido no cadastro', S.comp);
  if (r.erro) return avisar(r.erro, 'warn');
  salvarCfg(status === 'validado' ? `Alias «${nome}» validado para o prestador ${cod}. Rode a conferência de novo para valer.` : `«${nome}» não identifica o prestador ${cod}.`, 'aliases');
  desenharEqPrestadores();
}

async function novaEqPrestador() {
  const op = await exigirOperador(); if (!op) return;
  if (!S.cfg.prestadores.length) return avisar('Cadastre o prestador antes, em Bases e regras › Prestadores e regras.', 'warn');
  const med = medicosDoApoloAberto().sort((a, b) => a[0].localeCompare(b[0]));
  const d = await dialogo('Nova equivalência de médico', `<p class="small muted">O nome fica validado por ${esc(op)} e passa a identificar o prestador escolhido na conferência.</p>
    ${campoBusca({ nome: 'prestador', rotulo: 'Prestador do cadastro', fonte: 'prestador', preencheCod: 'codP', obrigatorio: true })}<input type="hidden" name="codP" value="">
    <label class="campo">Médico no laudo (Apolo) *${med.length ? `<select name="nome"><option value="">— escolher —</option>${opcoes(med.map(([m, n]) => [m, `${m} (${n} laudos)`]))}</select>` : '<input type="text" name="nome" placeholder="como aparece em NAME_MEDICO">'}</label>
    <label class="campo">Justificativa<input type="text" name="motivo"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Validar']]);
  if (d.botao !== 'ok') return;
  const c = d.campos, cod = String(c.codP || c.prestadorCod || '').trim(), nome = String(c.nome || '').trim();
  if (!S.cfg.prestadores.some(p => String(p.cod) === cod)) return avisar('Escolha o prestador do cadastro na lista.', 'warn');
  if (!nome) return avisar('Escolha ou escreva o nome do médico no laudo.', 'warn');
  const r = alterarAliasPrestador(S.cfg, cod, nome, 'validado', op, c.motivo.trim(), 'cadastro manual', S.comp);
  if (r.erro) return avisar(r.erro, 'warn');
  salvarCfg(`Alias «${nome}» validado para o prestador ${cod}. Rode a conferência de novo para valer.`, 'aliases');
  FEP.status = 'validado'; desenharEqPrestadores();
}

async function resolverConflitoAliasTela(c) {
  if (!c) return;
  const op = await exigirOperador(); if (!op) return;
  const d = await dialogo(`Resolver conflito de «${c.nome}»`, `<p>Qual prestador o nome «${esc(c.nome)}» identifica? Nos outros, o nome equivalente é desativado (fica no histórico). O nome do prestador no MV não muda.</p>
    <label class="campo">Fica em<select name="manter">${opcoes(c.prestadores.map(p => [String(p.cod), `${p.cod} - ${p.nomeMV}`]), String(c.prestadores[0].cod))}</select></label><label class="campo">Justificativa<input type="text" name="motivo"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Resolver']]);
  if (d.botao !== 'ok') return;
  const n = resolverConflitoAlias(S.cfg, c.nome, d.campos.manter, op, d.campos.motivo.trim());
  if (!n) avisar('Os dois prestadores têm esse nome no MV: o conflito só sai corrigindo o cadastro em Bases e regras.', 'warn');
  else salvarCfg(`«${c.nome}» fica só no prestador ${d.campos.manter} (${n} desativado(s)). Rode a conferência de novo para valer.`, 'aliases');
  desenharEqPrestadores();
}
