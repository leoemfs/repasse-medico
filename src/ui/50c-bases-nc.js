/* ============================================================
 * Bases e regras → Situações e naturezas de NC (pedido de 30/12/2026; prévia aprovada: docs/prototipos/situacoes-naturezas-nc-v1.png)
 * Situação cadastrada «funciona como» uma das do app (é isso que decide se trava, se sai nas planilhas e se conta nos
 * indicadores) e pode ter uma observação padrão, que entra sozinha quando a situação é escolhida na NC.
 * Natureza cadastrada tem o valor inicial de «Impacta pagamento». Cadastradas não se apagam: desativadas, saem da escolha.
 * ============================================================ */
const EFEITO_SIT_NC = {
  ressalva: 'Fora do pagamento até você confirmar (só duplicidade)',
  aberta: 'Trava a linha (fora do pagamento); sai na planilha',
  enviada: 'Trava a linha; sai na planilha',
  tratativa: 'Trava a linha; sai na planilha',
  regularizada: 'Libera a linha; sai na planilha',
  'nao-procede': 'Não sai nas planilhas, não trava e não retira valor'
};
const efeitoSitNC = id => sitProximaNC(id) ? 'Sai do mês e vai para a competência seguinte; sai na planilha' : EFEITO_SIT_NC[sitBaseNC(id)] || '';
const listaSitCfgNC = () => (S.cfg.situacoesNC = Array.isArray(S.cfg.situacoesNC) ? S.cfg.situacoesNC : []);
const listaNatCfgNC = () => (S.cfg.naturezasNC = Array.isArray(S.cfg.naturezasNC) ? S.cfg.naturezasNC : []);
function cardCadastroNC() {
  const sits = listaSitCfgNC(), cad = id => sits.find(s => s.id === id), usoSit = S.nc ? contar(S.nc.itens, x => x.situacao) : new Map(), usoNat = S.nc ? contar(S.nc.itens, x => x.natureza) : new Map();
  const linhaSit = ([id, nome]) => { const c = cad(id), propria = ehSitCadastradaNC(id), inativa = propria && c?.ativo === false;
    return `<tr${inativa ? ' class="muted"' : ''}><td><b>${esc(nome)}</b>${id === 'ressalva' ? ' <span class="badge info">fixa</span>' : propria ? ' <span class="badge ok">cadastrada</span>' : ''}${inativa ? ' <span class="badge">desativada</span>' : ''}</td>
      <td>${propria ? esc(SITUACOES_NC_PADRAO[sitBaseNC(id)]) + (sitProximaNC(id) ? ' + paga na próxima competência' : '') : 'própria do app'}</td><td class="small">${esc(efeitoSitNC(id))}</td>
      <td class="small">${esc(obsPadraoSitNC(id)) || '<span class="muted">—</span>'}</td><td class="n">${usoSit.get(id) || ''}</td>
      <td style="white-space:nowrap">${id === 'ressalva' ? '' : `<button class="sec mini" data-sitnc-ed="${esc(id)}">Editar</button>`}${propria ? ` <button class="sec mini" data-sitnc-at="${esc(id)}">${inativa ? 'Reativar' : 'Desativar'}</button>` : ''}</td></tr>`; };
  const linhaNat = n => { const inativa = n.cadastrada && listaNatCfgNC().find(x => x.id === n.id)?.ativo === false;
    return `<tr${inativa ? ' class="muted"' : ''}><td><b>${esc(n.nome)}</b>${inativa ? ' <span class="badge">desativada</span>' : ''}</td><td>${n.impacta ? 'Sim' : 'Não'}</td><td class="small muted">${n.cadastrada ? 'cadastrada' : 'padrão'}</td><td class="n">${usoNat.get(n.id) || ''}</td>
      <td style="white-space:nowrap"><button class="sec mini" data-natnc-ed="${esc(n.id)}">Editar</button>${n.cadastrada ? ` <button class="sec mini" data-natnc-at="${esc(n.id)}">${inativa ? 'Reativar' : 'Desativar'}</button>` : ''}</td></tr>`; };
  return `<div class="card" data-sub="ncs" id="cardSitNC"><div class="fx-topo"><h2 style="margin:0">Situações das NCs</h2><button id="sitNCAdd">+ Situação</button></div>
    <p class="lead">Cada situação «funciona como» uma das situações do app: é isso que decide se a linha trava, se sai nas planilhas e se conta nos indicadores. A observação padrão entra sozinha quando você escolhe a situação na NC, e pode ser editada.</p>
    <div class="tw"><table><thead><tr><th>Situação</th><th>Funciona como</th><th>Efeito no repasse</th><th>Observação padrão</th><th class="n">NCs</th><th></th></tr></thead><tbody>${Object.entries(SITUACAO_NC).map(linhaSit).join('')}</tbody></table></div></div>
  <div class="card" data-sub="ncs" id="cardNatNC"><div class="fx-topo"><h2 style="margin:0">Naturezas das NCs</h2><button id="natNCAdd">+ Natureza</button></div>
    <p class="lead">As naturezas padrão não podem ser apagadas. As cadastradas podem ser desativadas: somem da lista de escolha, mas as NCs antigas e os indicadores continuam com elas.</p>
    <div class="tw"><table><thead><tr><th>Natureza</th><th>Impacta pagamento (valor inicial)</th><th>Origem</th><th class="n">NCs</th><th></th></tr></thead><tbody>${NATUREZAS_NC.map(linhaNat).join('')}</tbody></table></div></div>`;
}
async function editarSituacaoNC(id) {
  const nova = !id, propria = nova || ehSitCadastradaNC(id), c = listaSitCfgNC().find(s => s.id === id) || {};
  const r = await dialogo(nova ? 'Nova situação de NC' : `Editar «${nomeSitNC(id)}»`, `
    <label class="campo">Nome<input type="text" name="nome" value="${esc(nova ? '' : nomeSitNC(id))}" placeholder="ex.: Ressalva"></label>
    ${propria ? `<label class="campo">Funciona como<select name="base">${opcoes(BASES_SIT_NC.map(b => [b, `${SITUACOES_NC_PADRAO[b]} — ${EFEITO_SIT_NC[b]}`]), nova ? 'aberta' : sitBaseNC(id))}</select></label>
    <label class="small"><input type="checkbox" name="proxima"${c.proxima ? ' checked' : ''}> Paga na próxima competência (só para Aberta, Encaminhada ou Em tratativa)</label>` : `<p class="small muted">Situação do app: o efeito no repasse não muda.</p>`}
    <label class="campo">Observação padrão<textarea name="obs" rows="2" placeholder="Deixe vazio para não preencher nada">${esc(nova ? '' : obsPadraoSitNC(id))}</textarea></label>`, [['', 'Cancelar', 'sec'], ['ok', nova ? 'Cadastrar' : 'Salvar']]);
  if (r.botao !== 'ok') return;
  const nome = r.campos.nome.trim(); if (!nome) return avisar('Informe o nome da situação.', 'warn');
  if (Object.entries(SITUACAO_NC).some(([k, v]) => k !== id && norm(v) === norm(nome))) return avisar(`Já existe a situação «${nome}».`, 'warn');
  const lista = listaSitCfgNC(), alvo = lista.find(s => s.id === id) || (lista.push({ id: id || `sit-${novoId()}`, ativo: true }), lista.at(-1));
  alvo.nome = nome; alvo.obs = r.campos.obs.trim();
  if (propria) { alvo.base = r.campos.base; alvo.proxima = r.campos.proxima === true; }
  salvarCfg(`Situação de NC «${nome}» ${nova ? 'cadastrada' : 'alterada'}.`, 'situacoesNC'); RENDER.bases();
}
async function editarNaturezaNC(id) {
  const nova = !id, n = NATUREZA_NC[id] || { nome: '', impacta: true };
  const r = await dialogo(nova ? 'Nova natureza de NC' : `Editar «${n.nome}»`, `
    <label class="campo">Nome<input type="text" name="nome" value="${esc(n.nome)}" placeholder="ex.: Autorização vencida"></label>
    <label class="campo">Impacta o pagamento (valor inicial; dá para mudar em cada NC)<select name="impacta">${opcoes([['sim', 'Sim'], ['nao', 'Não']], n.impacta ? 'sim' : 'nao')}</select></label>`, [['', 'Cancelar', 'sec'], ['ok', nova ? 'Cadastrar' : 'Salvar']]);
  if (r.botao !== 'ok') return;
  const nome = r.campos.nome.trim(); if (!nome) return avisar('Informe o nome da natureza.', 'warn');
  if (NATUREZAS_NC.some(x => x.id !== id && norm(x.nome) === norm(nome))) return avisar(`Já existe a natureza «${nome}».`, 'warn');
  const lista = listaNatCfgNC(), alvo = lista.find(x => x.id === id) || (lista.push({ id: id || `nat-${novoId()}`, ativo: true }), lista.at(-1));
  alvo.nome = nome; alvo.impacta = r.campos.impacta === 'sim';
  salvarCfg(`Natureza de NC «${nome}» ${nova ? 'cadastrada' : 'alterada'}.`, 'naturezasNC'); RENDER.bases();
}
function alternarAtivoNC(lista, id, rotulo, tipo) {
  const x = lista.find(y => y.id === id); if (!x) return;
  x.ativo = x.ativo === false; salvarCfg(`${rotulo} «${x.nome}» ${x.ativo ? 'reativada' : 'desativada'}.`, tipo); RENDER.bases();
}
function ligarCadastroNC(pg) {
  if ($('sitNCAdd')) $('sitNCAdd').onclick = () => editarSituacaoNC('');
  if ($('natNCAdd')) $('natNCAdd').onclick = () => editarNaturezaNC('');
  pg.querySelectorAll('[data-sitnc-ed]').forEach(b => b.onclick = () => editarSituacaoNC(b.dataset.sitncEd));
  pg.querySelectorAll('[data-natnc-ed]').forEach(b => b.onclick = () => editarNaturezaNC(b.dataset.natncEd));
  pg.querySelectorAll('[data-sitnc-at]').forEach(b => b.onclick = () => alternarAtivoNC(listaSitCfgNC(), b.dataset.sitncAt, 'Situação de NC', 'situacoesNC'));
  pg.querySelectorAll('[data-natnc-at]').forEach(b => b.onclick = () => alternarAtivoNC(listaNatCfgNC(), b.dataset.natncAt, 'Natureza de NC', 'naturezasNC'));
}
