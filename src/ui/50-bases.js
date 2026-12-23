/* ============================================================
 * Bases: unidades, prestadores (código MV ↔ médico do Apolo), regras de tipo de item e Power BI
 * ============================================================ */
const BS = { sub: 'unidades', soSemTipo: false };
/* v3.0.0-alpha.20 (simplificação): as 8 subabas em dois grupos — «Usados no mês» à mão e «Avançado» (quase nunca muda). */
const SUBS_BASES = [['prestadores', 'Prestadores e regras'], ['unidades', 'Unidades'], ['faixas', 'Faixas de USG'], ['convenios', 'Convênios'], ['faturistas', 'Faturistas'], ['classes', 'Classes e valores IMG'], ['itens', 'Tipo de item'], ['modalidades', 'Modalidades e HM V3'], ['pbi', 'Power BI']];
const SUBS_BASES_AVANCADO = new Set(['classes', 'itens', 'modalidades', 'pbi']);
// Bases e regras: barra da configuração compartilhada no topo (P2). Desde a alpha.20 é só um item do menu (saiu das abas de Configurações).
RENDER.bases = () => {
  const r = desenharBases(), pg = $('pag-bases');
  if (pg && !$('cfgSync')) { pg.insertAdjacentHTML('afterbegin', barraCfg()); ligarBarraCfg(); }
  return r;
};
function desenharBases() {
  const medApolo = S.apolo ? [...contar(S.apolo.laudos.filter(l => l.medico), l => l.medico)].sort((a, b) => a[0].localeCompare(b[0])) : [];
  const idxP = indicePrestadores(S.cfg);
  const semVinculo = medApolo.filter(([m]) => !idxP.has(norm(m)));
  const branches = S.apolo ? [...contar(S.apolo.laudos, l => l.unidade)] : [];
  const branchSemUn = branches.filter(([b]) => !S.cfg.unidades.some(u => (u.apolo || []).map(norm).includes(norm(b))));
  const pctTxt = v => v === null || v === undefined || v === '' ? '' : String(r2(v * 10000) / 100);
  $('pag-bases').innerHTML = `<p class="small muted nota-global">As bases valem para todas as competências. Cada alteração fica registrada na competência em uso (${rotuloCompetencia(S.comp)}) e aparece no painel do Início.</p>
  <div class="card" data-sub="unidades"><div class="fx-topo"><h2 style="margin:0">Unidades</h2><button id="unAdd">+ Unidade</button></div>
    <p class="lead">A unidade escolhida na sessão filtra os laudos do Apolo pelos nomes cadastrados aqui (BRANCH_NAME).</p>
    ${branchSemUn.length ? `<p class="badge warn">Unidades do Apolo sem cadastro: ${branchSemUn.map(([b, n]) => `${esc(b)} (${n})`).join(', ')}</p>` : ''}
    <div class="tw"><table class="un-lista"><thead><tr><th>Cód.</th><th>Nome</th><th>Nome(s) no Apolo</th><th>Nome no Power BI</th><th>Empresa</th><th>CNPJ para a NF</th><th class="n">% USG médicos</th><th class="n">% USG residentes</th><th></th></tr></thead><tbody>${S.cfg.unidades.map((u, i) => `<tr>
      <td>${esc(u.cod)}</td><td><b>${esc(u.nome)}</b></td><td>${(u.apolo || []).map(esc).join('<br>') || '<span class="muted">—</span>'}</td><td>${esc(u.pbi || '') || '<span class="muted">—</span>'}</td>
      <td>${esc(u.empresa || '') || '<span class="muted">—</span>'}</td><td style="white-space:nowrap">${esc(u.cnpj || '') || '<span class="muted">—</span>'}</td>
      <td class="n">${pctTxt(u.pctUSG?.medico) ? pctTxt(u.pctUSG.medico) + '%' : '<span class="muted">—</span>'}</td><td class="n">${pctTxt(u.pctUSG?.residente) ? pctTxt(u.pctUSG.residente) + '%' : '<span class="muted">—</span>'}</td>
      <td><button class="sec mini" data-un-ed="${i}">Editar</button></td></tr>`).join('')}</tbody></table></div>
    <details class="lm-mais" style="margin-top:12px"><summary>Mais ações ▾</summary><div class="acoes" style="margin-top:8px"><button id="unPad" class="sec">Restaurar unidades padrão…</button></div></details></div>
  ${cardFaixasUSG()}${cardParametrosFechamento()}

  <div class="card" data-sub="prestadores"><h2>Prestadores</h2><p class="lead">O par código ↔ nome vem do cabeçalho de cada relatório do MV carregado. O médico do Apolo só é ligado a um código por nome idêntico (após normalizar caixa e acentos) ou por <strong>alias validado</strong> com responsável (RN-208).</p>
    <div class="acoes"><input type="search" id="prBusca" aria-label="Buscar prestador" placeholder="Buscar por código, nome ou alias…" value="${esc(BS.prBusca || '')}" style="min-width:320px"><span id="prBuscaInfo" class="small muted"></span></div>
    <div class="tw"><table id="prTab"><thead><tr><th>Código</th><th>Nome no MV</th><th>Aliases do Apolo</th><th>Regras de repasse</th><th>Não realiza repasse</th><th>Origem</th><th></th></tr></thead><tbody>${S.cfg.prestadores.length ? S.cfg.prestadores.map((p, i) => [p, i]).filter(([p]) => !soV3(p)).map(([p, i]) => `<tr data-busca="${esc(norm([p.cod, p.nomeMV, ...(p.aliases || []).map(a => a.nome)].join(' ')))}">
      <td>${esc(p.cod)}</td><td>${esc(p.nomeMV)}</td><td>${(p.aliases || []).map((a, j) => `<span class="badge ${a.status === 'validado' ? 'ok' : 'warn'}" title="${esc(a.responsavel || '')}">${esc(a.nome)} <a href="#" data-arm="${i}:${j}" title="remover">✕</a></span>`).join(' ') || '<span class="muted small">—</span>'}</td>
      <td class="small">${resumoRegras(p)}</td><td><input type="checkbox" data-nr="${i}"${p.naoRealizaRepasse ? ' checked' : ''}></td><td class="small muted">${esc(p.origem || '')}</td><td style="white-space:nowrap"><button class="sec mini" data-regras="${i}">Abrir ficha</button> <button class="sec mini" data-alias="${i}">+ Alias</button></td></tr>`).join('') : '<tr><td colspan="7" class="muted">Carregue um relatório do MV para registrar o prestador do cabeçalho, ou adicione manualmente.</td></tr>'}</tbody></table></div>
    ${S.cfg.prestadores.some(soV3) ? `<p class="small muted">${S.cfg.prestadores.filter(soV3).length} médico(s) só da V3 ficam em «Médicos V3 (Curitiba)», mais abaixo. Quem atua também nas outras unidades continua nesta lista.</p>` : ''}
    <div class="acoes"><button id="prAdd" class="sec">+ Prestador manual</button><button id="prCtrl" class="sec">Importar regras da planilha de controle (.xlsx)</button><input type="file" id="prCtrlArq" accept=".xlsx" hidden></div>
    <p class="small muted">A planilha de controle do repasse (abas «REPASSE USG …» e «REPASSE IMG …») preenche faixa de USG, BOARD, participação no IMG, classe fixa e V3 de cada prestador. Exceções (ex.: mamografia fixa) ficam na ficha do prestador (Abrir ficha › Repasse).</p>
    ${S.apolo ? `<details id="semVinc" style="margin-top:12px"${BS.semVincAberto ? ' open' : ''}><summary>Médicos do Apolo sem vínculo com código de prestador (${semVinculo.length} de ${medApolo.length})</summary><p class="small muted">Nenhum vínculo é criado automaticamente. Use «+ Cadastrar» para incluir o médico ou residente com o código do MV, ou para ligar o nome a um prestador já cadastrado.</p>
      <ul class="small lista-semvinc">${semVinculo.map(([m, n]) => { const par = parecidosNoCadastro(m); return `<li><span>${esc(m)} — ${n} laudos${par.length ? ` <span class="muted">· parecido no cadastro: ${par.map(x => `${esc(x.cod)} - ${esc(x.nomeMV)}`).join(', ')}</span>` : ''}</span> <button class="sec mini" data-cadapolo="${esc(m)}" data-n="${n}">+ Cadastrar</button></li>`; }).join('')}</ul></details>` : ''}</div>

  ${cardMedicosV3()}${cardDescontos()}${cardClasses()}${cardConvenios()}
  <div class="card" id="cardFat" data-sub="faturistas"><h2>Faturistas — responsáveis pelo fechamento da conta</h2><p class="lead">Lista usada nas não conformidades e nos indicadores por responsável. Cadastre à mão, importe de uma planilha (escolhendo a coluna) ou do Power BI, quando a exportação trouxer a coluna de quem fechou a conta. Os genéricos («FATURISTA DA UNIDADE», «PARTICULAR - EQUIPE UNIDADE») valem para qualquer unidade.</p>
    ${(() => { const nNC = S.nc ? contar(S.nc.itens, x => norm(x.responsavel)) : new Map(); return `<div class="tw"><table><thead><tr><th>Nome</th><th>Unidade(s)</th><th>Genérico</th><th>Ativo</th><th class="n">NCs</th><th>Origem</th><th></th></tr></thead><tbody>${S.cfg.faturistas.map((f, i) => `<tr>
      <td><input type="text" data-fat="${i}" data-c="nome" value="${esc(f.nome)}"></td><td><input type="text" data-fat="${i}" data-c="unidades" value="${esc(f.unidades || '')}" placeholder="ex.: 17, 5"></td>
      <td><input type="checkbox" data-fat="${i}" data-c="generico"${f.generico ? ' checked' : ''} aria-label="Genérico"></td><td><input type="checkbox" data-fat="${i}" data-c="ativo"${f.ativo !== false ? ' checked' : ''} aria-label="Ativo"></td>
      <td class="n">${nNC.get(norm(f.nome)) || ''}</td><td class="small muted">${esc(f.origem || '')}</td><td><button class="perigo" data-fatrm="${i}" aria-label="Remover">✕</button></td></tr>`).join('')}</tbody></table></div>`; })()}
    <div class="acoes"><button id="fatAdd" class="sec">+ Faturista</button><button id="fatImp" class="sec">Importar de planilha (escolher coluna)</button><input type="file" id="fatArq" accept=".xlsx" hidden>
      ${S.pbi?.temFaturista ? `<button id="fatPbi" class="sec">Importar do Power BI (${S.pbi.faturistas.length})</button>` : ''}</div></div>

  <div class="card" data-sub="itens"><h2>Classificação do tipo de item</h2><p class="lead">Aplicada antes de qualquer equivalência (RN-199). A primeira regra ativa que casar define o tipo; sem regra, o item fica «Desconhecido — pendente». Padrões são expressões regulares sobre o texto normalizado (maiúsculas, sem acento).</p>
    <div class="tw"><table><thead><tr><th>Ativa</th><th>Campo</th><th>Padrão</th><th>Tipo</th><th>Nota</th><th></th></tr></thead><tbody>${S.cfg.classificacao.map((r, i) => `<tr>
      <td><input type="checkbox" data-cl="${i}" data-c="ativa"${r.ativa ? ' checked' : ''}></td><td><select data-cl="${i}" data-c="campo">${opcoes([['grupo', 'Grupo de procedimento'], ['descricao', 'Descrição do procedimento'], ['codigo', 'Código']], r.campo)}</select></td>
      <td><input type="text" data-cl="${i}" data-c="padrao" value="${esc(r.padrao)}"></td><td><select data-cl="${i}" data-c="tipo">${opcoes(Object.entries(TIPOS_ITEM), r.tipo)}</select></td>
      <td><input type="text" data-cl="${i}" data-c="nota" value="${esc(r.nota || '')}"></td><td><button class="perigo" data-clrm="${i}">✕</button></td></tr>`).join('')}</tbody></table></div>
    <div class="acoes"><button id="clSalvar">Salvar regras</button><button id="clAdd" class="sec">+ Regra</button><button id="clPad" class="sec">Restaurar padrão</button></div></div>

${cardModalidadesHM()}
  <div class="card" data-sub="pbi"><h2>Power BI (consulta)</h2><p class="lead">Base auxiliar: cataloga o que existe no faturamento. Não participa da conferência nem da identificação de prestador.</p>
    ${S.pbi ? `<dl class="kv"><dt>Arquivo</dt><dd>${esc(S.pbi.nome)}</dd><dt>Período</dt><dd>${S.pbi.periodo ? `${fmtData(S.pbi.periodo[0])} a ${fmtData(S.pbi.periodo[1])}` : '—'}</dd><dt>Linhas</dt><dd>${S.pbi.linhas.length.toLocaleString('pt-BR')}</dd></dl>
      <div class="grid3" style="margin-top:10px"><div><h3>Unidades</h3><ul class="small">${S.pbi.unidades.map(([u, n]) => `<li>${esc(u)} — ${n}</li>`).join('')}</ul></div>
      <div><h3>Grupos de procedimento</h3><ul class="small">${S.pbi.grupos.map(([g, n]) => `<li>${esc(g)} — ${n}</li>`).join('')}</ul></div>
      <div><h3>Códigos de prestador (CD_PRESTADOR)</h3><p class="small muted">${S.pbi.prestadores.length} códigos distintos. O Power BI não traz o nome do médico.</p>
        <h3>Faturista</h3><p class="small muted">${S.pbi.temFaturista ? `${S.pbi.faturistas.length} nomes na coluna de quem fechou a conta: usados para sugerir o responsável das NCs pelo atendimento.` : 'Coluna de quem fechou a conta não encontrada (opcional; nomes aceitos: «Nome do Usuario que Fechou a Conta», Faturista, Usuario Fechamento…).'}</p></div></div>
      <details style="margin-top:8px"><summary>Procedimentos faturados (${S.pbi.procedimentos.length})</summary><div id="pbiProc"></div></details>` : '<p class="muted">Carregue a planilha do Power BI no Início para consultar.</p>'}</div>`;

  const pg = $('pag-bases');
  pg.querySelectorAll('[data-sub]').forEach(c => { c.hidden = c.dataset.sub !== BS.sub; });
  pg.querySelectorAll('[data-bsub]').forEach(b => b.onclick = () => { BS.sub = b.dataset.bsub; RENDER.bases(); });
  ligarRegras(pg); ligarMedicosV3(pg); ligarDescontos(pg, () => RENDER.bases());
  pg.querySelectorAll('[data-un-ed]').forEach(b => b.onclick = () => editarUnidade(+b.dataset.unEd));
  $('unAdd').onclick = () => editarUnidade(-1);
  $('unPad').onclick = async () => { if (await confirmar('Restaurar unidades padrão?', 'A tabela de unidades volta ao padrão.')) { S.cfg.unidades = configPadrao().unidades; salvarCfg('Unidades restauradas.'); RENDER.bases(); } };
  pg.querySelectorAll('[data-nr]').forEach(ch => ch.onchange = () => { S.cfg.prestadores[+ch.dataset.nr].naoRealizaRepasse = ch.checked; salvarCfg('Prestador atualizado.'); });
  pg.querySelectorAll('[data-arm]').forEach(a => a.onclick = async ev => { ev.preventDefault(); const [i, j] = a.dataset.arm.split(':').map(Number); const p = S.cfg.prestadores[i];
    if (await confirmar('Remover alias?', `«${esc(p.aliases[j].nome)}» deixará de identificar o prestador ${esc(p.cod)}.`, 'Remover')) { p.aliases.splice(j, 1); salvarCfg('Alias removido.'); RENDER.bases(); } });
  pg.querySelectorAll('[data-alias]').forEach(b => b.onclick = () => adicionarAlias(+b.dataset.alias, medApolo));
  // Busca de prestador por código, nome ou alias (pedido de 08/12/2026): só esconde linhas, sem redesenhar.
  const filtrarPrest = () => { const q = norm(BS.prBusca || '').trim(), ls = [...pg.querySelectorAll('#prTab tbody tr[data-busca]')];
    let n = 0; ls.forEach(tr => { const v = !q || tr.dataset.busca.includes(q); tr.hidden = !v; if (v) n++; });
    $('prBuscaInfo').textContent = q ? `${n} de ${ls.length} prestador(es)` : ''; };
  if ($('prBusca')) { $('prBusca').oninput = e => { BS.prBusca = e.target.value; filtrarPrest(); }; filtrarPrest(); }
  if ($('semVinc')) $('semVinc').ontoggle = e => { BS.semVincAberto = e.target.open; };
  pg.querySelectorAll('[data-cadapolo]').forEach(b => b.onclick = () => cadastrarMedicoApolo(b.dataset.cadapolo, +b.dataset.n));
  $('prAdd').onclick = async () => {
    const op = await exigirOperador(); if (!op) return;
    const r = await dialogo('Prestador manual', `${campoBusca({ nome: 'nome', rotulo: 'Nome como no MV', fonte: 'prestador', preencheCod: 'cod', dica: 'A lista mostra também os médicos do Apolo sem código e os códigos do Power BI ainda sem nome.' })}<label class="campo">Código do prestador no MV<input type="text" name="cod"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Adicionar']]);
    if (r.botao !== 'ok' || !r.campos.cod.trim() || !r.campos.nome.trim()) return;
    if (S.cfg.prestadores.some(p => String(p.cod) === r.campos.cod.trim())) return avisar('Já existe prestador com esse código.', 'warn');
    S.cfg.prestadores.push({ cod: r.campos.cod.trim(), nomeMV: r.campos.nome.trim(), aliases: [], naoRealizaRepasse: false, origem: `cadastro manual (${op})`, em: agoraISO() });
    salvarCfg('Prestador adicionado.'); RENDER.bases();
  };
  pg.querySelectorAll('[data-fat]').forEach(inp => inp.onchange = () => {
    const f = S.cfg.faturistas[+inp.dataset.fat], c = inp.dataset.c;
    f[c] = inp.type === 'checkbox' ? inp.checked : inp.value.trim();
    if (c === 'nome' && !f.nome) return avisar('O nome não pode ficar vazio.', 'warn');
    salvarCfg('Faturista atualizado.');
  });
  pg.querySelectorAll('[data-fatrm]').forEach(b => b.onclick = async () => { const f = S.cfg.faturistas[+b.dataset.fatrm];
    if (await confirmar('Remover faturista?', `«${esc(f.nome)}» sai da lista. As NCs já registradas mantêm o nome.`, 'Remover')) { S.cfg.faturistas.splice(+b.dataset.fatrm, 1); salvarCfg('Faturista removido.'); RENDER.bases(); } });
  $('fatAdd').onclick = async () => {
    const r = await dialogo('Novo faturista', `${campoBusca({ nome: 'nome', rotulo: 'Nome (como aparece no MV / na planilha)', fonte: 'faturista', dica: 'A lista mostra também quem fechou contas no Power BI e ainda não está cadastrado.' })}<label class="campo">Unidade(s)<input type="text" name="un" placeholder="opcional, ex.: 17"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Adicionar']]);
    if (r.botao !== 'ok' || !r.campos.nome.trim()) return;
    if (!registrarFaturistas(S.cfg, [r.campos.nome], `cadastro manual (${S.operador || '—'})`)) return avisar('Esse nome já está na lista.', 'warn');
    S.cfg.faturistas[S.cfg.faturistas.length - 1].unidades = r.campos.un.trim(); salvarCfg(`Faturista «${r.campos.nome.trim()}» adicionado.`, 'faturistas'); RENDER.bases();
  };
  $('fatImp').onclick = () => $('fatArq').click();
  $('fatArq').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let rows; try { rows = await lerXlsx(await lerArquivo(f)); } catch (err) { return avisar(`Planilha não lida: ${err.message}`, 'err'); }
    const cab = (rows[0] || []).map(h => String(h ?? '').trim());
    if (!cab.some(Boolean)) return avisar('A primeira linha da planilha precisa ter os nomes das colunas.', 'warn');
    const sugerida = cab.findIndex(h => /FATURISTA|RESPONSAVEL|USUARIO/.test(norm(h)));
    const r = await dialogo('Importar faturistas', `<p class="small muted">${esc(f.name)} · ${rows.length - 1} linhas (só a primeira aba)</p><label class="campo">Coluna com o nome do faturista<select name="col">${opcoes(cab.map((h, i) => [i, h || `(coluna ${i + 1} sem nome)`]), sugerida >= 0 ? sugerida : 0)}</select></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Importar']]);
    if (r.botao !== 'ok') return;
    const k = +r.campos.col, nomes = [...new Set(rows.slice(1).map(x => String(fixMojibake(x[k] ?? '')).trim()).filter(Boolean))];
    if (nomes.length > 300 && !await confirmar('Muitos nomes', `A coluna tem ${nomes.length} nomes distintos. Tem certeza de que é a coluna de faturistas?`, 'Importar mesmo assim')) return;
    const n = registrarFaturistas(S.cfg, nomes, `planilha ${f.name}`); salvarCfg(`${n} faturista(s) novo(s) de ${nomes.length} nome(s) na coluna.`); RENDER.bases();
  };
  if ($('fatPbi')) $('fatPbi').onclick = () => {
    const n = registrarFaturistas(S.cfg, S.pbi.faturistas.map(([x]) => x), `Power BI ${S.pbi.nome}`);
    // Unidade(s) vazias recebem as unidades em que a pessoa fechou contas, da que mais fechou para a que menos fechou.
    let u = 0;
    for (const f of S.cfg.faturistas) { const m = S.pbi.unidadesDoFaturista[f.nome]; if (m && !f.unidades && !f.generico) { f.unidades = Object.entries(m).sort((a, b) => b[1] - a[1]).map(([c]) => c).join(', '); u++; } }
    salvarCfg(`${n} faturista(s) novo(s) do Power BI${u ? ` · unidades preenchidas em ${u}` : ''}.`); RENDER.bases();
  };
  pg.querySelectorAll('[data-cl]').forEach(inp => inp.onchange = () => { const r = S.cfg.classificacao[+inp.dataset.cl]; r[inp.dataset.c] = inp.type === 'checkbox' ? inp.checked : inp.value; });
  pg.querySelectorAll('[data-clrm]').forEach(b => b.onclick = () => { S.cfg.classificacao.splice(+b.dataset.clrm, 1); RENDER.bases(); });
  $('clAdd').onclick = () => { S.cfg.classificacao.push({ id: novoId('r'), campo: 'descricao', padrao: '', tipo: 'outro', nota: '', ativa: true }); RENDER.bases(); };
  $('clPad').onclick = async () => { if (await confirmar('Restaurar regras padrão?', 'As regras de classificação voltam ao padrão adotado.')) { S.cfg.classificacao = clone(CLASSIFICACAO_PADRAO); salvarCfg('Regras restauradas.'); RENDER.bases(); } };
  $('clSalvar').onclick = () => { const e = validarConfig(S.cfg); if (e.length) return avisar('Não salvo: ' + e.join('; '), 'err'); salvarCfg('Regras salvas. Reprocesse as análises para aplicar.'); };
  if (S.pbi && $('pbiProc')) tabela($('pbiProc'), { porPagina: 100, linhas: S.pbi.procedimentos, colunas: [{ t: 'Código', v: p => p.codigo }, { t: 'Descrição', v: p => p.desc }, { t: 'Grupo', v: p => p.grupo }, { t: 'Lançamentos', n: true, v: p => p.n }] });
};

const fmtCNPJ = v => { const d = String(v || '').replace(/\D/g, '').slice(0, 14); return d.length < 14 ? String(v || '').trim() : d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5'); };
async function editarUnidade(i) {
  const nova = i < 0, u0 = nova ? { cod: '', nome: '', apolo: [], pbi: '', empresa: '', cnpj: '' } : S.cfg.unidades[i];
  const pct = v => v === null || v === undefined || v === '' ? '' : String(r2(v * 10000) / 100);
  let d = { cod: u0.cod || '', nome: u0.nome || '', apolo: (u0.apolo || []).join('\n'), pbi: u0.pbi || '', empresa: u0.empresa || '', cnpj: u0.cnpj || '', pctMed: pct(u0.pctUSG?.medico), pctRes: pct(u0.pctUSG?.residente) }, erros = {};
  const campo = (nome, rot, html, obrig) => `<label class="campo"><span>${rot}${obrig ? ' <span class="obrig" title="obrigatório">*</span>' : ''}</span>${html}${erros[nome] ? `<small class="campo-erro">${esc(erros[nome])}</small>` : ''}</label>`;
  const inp = (nome, extra = '') => `<input type="text" name="${nome}" value="${esc(d[nome])}"${erros[nome] ? ' aria-invalid="true"' : ''} ${extra}>`;
  for (;;) {
    const r = await dialogo(nova ? 'Nova unidade' : `Editar unidade ${u0.cod}`, `<div class="grid2">
      ${campo('cod', 'Código', inp('cod', 'inputmode="numeric"'), true)}${campo('nome', 'Nome', inp('nome'), true)}</div>
      ${campo('apolo', 'Nome(s) no Apolo <small class="muted">um por linha</small>', `<textarea name="apolo" rows="3">${esc(d.apolo)}</textarea>`)}
      <div class="grid2">${campo('pbi', 'Nome no Power BI', inp('pbi'))}${campo('empresa', 'Empresa', inp('empresa'))}</div>
      ${campo('cnpj', 'CNPJ para a NF', inp('cnpj', 'placeholder="00.000.000/0000-00" inputmode="numeric"'))}
      <div class="grid2">${campo('pctMed', '% USG médicos', `<input type="number" step="0.01" min="0" max="100" name="pctMed" value="${esc(d.pctMed)}">`)}${campo('pctRes', '% USG residentes', `<input type="number" step="0.01" min="0" max="100" name="pctRes" value="${esc(d.pctRes)}">`)}</div>`,
      [['', 'Cancelar', 'sec'], ...(nova ? [] : [['excluir', 'Excluir unidade…', 'perigo']]), ['ok', 'Salvar']]);
    if (r.botao === 'excluir') {
      if (!await confirmar(`Excluir a unidade ${u0.cod}?`, `«${esc(u0.nome)}» sai da tabela de unidades. As rodadas já gravadas não mudam.`, 'Excluir')) return;
      S.cfg.unidades.splice(i, 1); salvarCfg(`Unidade ${u0.cod} excluída.`); RENDER.bases(); return;
    }
    if (r.botao !== 'ok') return;
    d = { ...d, ...r.campos }; erros = {};
    const cod = String(d.cod).trim(), cnpj = fmtCNPJ(d.cnpj), dig = cnpj.replace(/\D/g, '');
    if (!cod) erros.cod = 'Informe o código.';
    else if (S.cfg.unidades.some((u, k) => k !== i && String(u.cod) === cod)) erros.cod = `Já existe a unidade ${cod}.`;
    if (!String(d.nome).trim()) erros.nome = 'Informe o nome.';
    if (dig && dig.length !== 14) erros.cnpj = 'O CNPJ tem 14 números.';
    for (const k of ['pctMed', 'pctRes']) if (d[k] !== '' && !(+d[k] >= 0 && +d[k] <= 100)) erros[k] = 'Use um número de 0 a 100.';
    if (Object.keys(erros).length) continue;
    const u = { ...u0, cod, nome: String(d.nome).trim(), apolo: String(d.apolo).split(/[\n|]/).map(x => x.trim()).filter(Boolean), pbi: String(d.pbi).trim(), empresa: String(d.empresa).trim(), cnpj };
    const pm = d.pctMed === '' ? null : +d.pctMed / 100, pr = d.pctRes === '' ? null : +d.pctRes / 100;
    if (pm !== null || pr !== null || u0.pctUSG) u.pctUSG = { ...(u0.pctUSG || {}), medico: pm, residente: pr };
    if (nova) S.cfg.unidades.push(u); else S.cfg.unidades[i] = u;
    salvarCfg(nova ? `Unidade ${cod} incluída.` : `Unidade ${cod} salva.`); RENDER.bases(); return;
  }
}
async function adicionarAlias(i, medApolo) {
  const op = await exigirOperador(); if (!op) return;
  const p = S.cfg.prestadores[i];
  const r = await dialogo(`Alias do Apolo para ${p.cod} - ${p.nomeMV}`, `<p class="small muted">Escolha o nome exatamente como aparece em NAME_MEDICO. O alias fica validado por ${esc(op)} e passa a identificar este código.</p>
    <label class="campo">Médico no Apolo${medApolo.length ? `<select name="nome"><option value="">— escolher —</option>${opcoes(medApolo.map(([m, n]) => [m, `${m} (${n} laudos)`]))}</select>` : '<input type="text" name="nome">'}</label>
    <label class="campo">Justificativa<input type="text" name="motivo"></label>`, [['', 'Cancelar', 'sec'], ['ok', 'Validar alias']]);
  const nome = (r.campos.nome || '').trim();
  if (r.botao !== 'ok' || !nome) return;
  const outro = S.cfg.prestadores.find(x => x !== p && (norm(x.nomeMV) === norm(nome) || (x.aliases || []).some(a => norm(a.nome) === norm(nome))));
  if (outro && !await confirmar('Nome já ligado a outro prestador', `«${esc(nome)}» já identifica o prestador ${esc(outro.cod)}. Com dois vínculos, a identificação fica em conflito e não é aplicada.`, 'Adicionar mesmo assim')) return;
  p.aliases = p.aliases || [];
  p.aliases.push({ nome, status: 'validado', responsavel: op, em: agoraISO(), motivo: r.campos.motivo || '', origem: 'cadastro manual', competencia: S.comp });
  salvarCfg(`Alias «${nome}» validado para o prestador ${p.cod}.`, 'aliases'); RENDER.bases();
}

/* ---------- Atalho: cadastrar médico ou residente do Apolo sem vínculo ----------
 * Novo prestador (código do MV) ou alias validado para um prestador já cadastrado (RN-208: o vínculo
 * só existe com responsável). Nomes parecidos no cadastro aparecem só como dica; nada é ligado sozinho. */
function parecidosNoCadastro(nome) {
  const t = tokensNome(norm(nome));
  return S.cfg.prestadores.filter(p => {
    const q = tokensNome(norm(p.nomeMV)); if (!q.length) return false;
    const [menor, maior] = q.length <= t.length ? [q, t] : [t, q];
    return menor.length >= 2 && menor.every(x => maior.includes(x));
  }).slice(0, 3);
}
async function cadastrarMedicoApolo(nome, laudos) {
  const op = await exigirOperador(); if (!op) return;
  const par = parecidosNoCadastro(nome);
  const pr = dialogo(`Cadastrar «${nome}» (${laudos} laudos no Apolo)`, `
    <div class="campo"><label class="small"><input type="radio" name="modo" value="novo"${par.length ? '' : ' checked'}> Novo prestador (código do MV)</label>
      <label class="small"><input type="radio" name="modo" value="alias"${par.length ? ' checked' : ''}> Ligar a um prestador já cadastrado (mesmo médico, nome diferente no MV)</label></div>
    <div data-modo="novo"${par.length ? ' hidden' : ''}><div class="grid2">
      <label class="campo">Código do prestador no MV *<input type="text" name="cod" inputmode="numeric"></label>
      <label class="campo">Tipo<select name="tipo">${opcoes([['medico', 'Médico'], ['residente', 'Residente'], ['v3', 'Médico V3 (Curitiba)']], 'medico')}</select></label></div>
      <label class="campo">Nome como no MV<input type="text" name="nomeMV" value="${esc(nome.toUpperCase())}"><span class="small muted">Se for diferente do Apolo, o nome do Apolo fica como alias validado.</span></label></div>
    <div data-modo="alias"${par.length ? '' : ' hidden'}>
      ${campoBusca({ nome: 'prestador', rotulo: 'Prestador do cadastro', fonte: 'prestador', valor: par[0]?.nomeMV || '', cod: par[0]?.cod || '', preencheCod: 'codAlias' })}<input type="hidden" name="codAlias" value="${esc(par[0]?.cod || '')}">
      ${par.length ? `<p class="small muted">Parecido no cadastro: ${par.map(x => `${esc(x.cod)} - ${esc(x.nomeMV)}`).join(', ')}. Confira antes de ligar.</p>` : ''}
      <label class="campo">Justificativa<input type="text" name="motivo" placeholder="ex.: mesmo médico, nome abreviado no MV"></label></div>
    <p class="small muted">O cadastro e o vínculo ficam registrados com o seu nome (${esc(op)}).</p>`, [['', 'Cancelar', 'sec'], ['ok', 'Cadastrar']]);
  $('dlgCorpo').querySelectorAll('[name="modo"]').forEach(r => r.onchange = () => $('dlgCorpo').querySelectorAll('[data-modo]').forEach(d => { d.hidden = d.dataset.modo !== r.value; }));
  const r = await pr;
  if (r.botao !== 'ok') return;
  const c = r.campos;
  if (c.modo === 'novo') {
    const cod = c.cod.trim(), nomeMV = (c.nomeMV || nome).trim();
    if (!cod) return avisar('Informe o código do prestador no MV.', 'warn');
    if (S.cfg.prestadores.some(p => String(p.cod) === cod)) return avisar(`Já existe prestador com o código ${cod}. Use «Ligar a um prestador já cadastrado».`, 'warn');
    const v3 = c.tipo === 'v3';
    const p = { cod, nomeMV, aliases: [], naoRealizaRepasse: false, origem: `médico do Apolo (${op})`, em: agoraISO(), regras: { ...regrasPrestadorVazias(), tipo: v3 ? 'medico' : c.tipo, v3 } };
    if (norm(nomeMV) !== norm(nome)) p.aliases.push({ nome, status: 'validado', responsavel: op, em: agoraISO(), motivo: 'nome do Apolo no cadastro do prestador', origem: 'cadastro pelo Apolo', competencia: S.comp });
    S.cfg.prestadores.push(p);
    salvarCfg(`${c.tipo === 'residente' ? 'Residente' : v3 ? 'Médico V3' : 'Médico'} ${cod} - ${nomeMV} cadastrado a partir do Apolo.`, 'prestadores');
    avisar(`${cod} - ${nomeMV} cadastrado${v3 ? ' na V3. Cadastre agora a regra dele' : '. As regras de repasse ficam em «Abrir ficha»'}.`, 'ok');
    if (v3) { BS.semVincAberto = true; await editarRegraV3(p); }
  } else {
    const p = S.cfg.prestadores.find(x => String(x.cod) === String(c.codAlias || c.prestadorCod || '').trim());
    if (!p) return avisar('Escolha o prestador do cadastro na lista.', 'warn');
    p.aliases = p.aliases || [];
    p.aliases.push({ nome, status: 'validado', responsavel: op, em: agoraISO(), motivo: c.motivo || '', origem: 'cadastro pelo Apolo', competencia: S.comp });
    salvarCfg(`Alias «${nome}» validado para o prestador ${p.cod}.`, 'aliases');
    avisar(`«${nome}» ligado a ${p.cod} - ${p.nomeMV}.`, 'ok');
  }
  BS.semVincAberto = true; RENDER.bases();
}

/* P3 (v3.0.0-alpha.12) — Regras que antes só mudavam com nova versão: modalidade do Apolo por grupo do MV e HM da V3. */
function cardModalidadesHM() {
  const mod = S.cfg.modalidadesGrupo?.length ? S.cfg.modalidadesGrupo : MODALIDADES_GRUPO_PADRAO, hm = { ...HM_V3_PADRAO, ...(S.cfg.hmV3 || {}) };
  const grupos = [...new Set((S.relatorios || []).flatMap(x => x.rel.regs.map(r => r.grupoNome)).filter(Boolean))].sort();
  return `<div class="card" data-sub="modalidades" id="cardModHM"><h2>Modalidade do Apolo por grupo do MV</h2>
    <p class="small muted">Na unidade de Curitiba (V3), a modalidade do laudo vem da coluna TITLE do Apolo (ex.: «ULTRASSONOGRAFIA…» → US, «MAMOGRAFIA…» → MG), na conferência, na correção de prestador e em Prestadores por unidade.</p>
    <p class="lead">A conferência só procura laudos da modalidade do grupo de procedimento (ex.: ULTRASSONOGRAFIA → US). Em cada linha, os trechos do nome do grupo separados por «|» e as modalidades do Apolo separadas por vírgula. A primeira linha que casar vale; grupo sem linha não restringe a modalidade.</p>
    <div class="tw"><table><thead><tr><th>Trechos do grupo do MV</th><th>Modalidades do Apolo</th><th></th></tr></thead><tbody>${mod.map((x, i) => `<tr>
      <td><input type="text" data-mg="${i}" data-c="padrao" value="${esc(x.padrao)}" style="width:100%"></td><td><input type="text" data-mg="${i}" data-c="modalidades" value="${esc(x.modalidades)}" style="width:110px"></td>
      <td><button class="perigo mini" data-mgrm="${i}" aria-label="Remover">✕</button></td></tr>`).join('')}</tbody></table></div>
    ${grupos.length ? `<p class="small muted">Grupos dos PDFs carregados: ${grupos.map(g => `${esc(g)} → <b>${esc((modalidadesDoGrupo(g) || ['sem restrição']).join(', '))}</b>`).join(' · ')}</p>` : ''}
    <h2 style="margin-top:18px">HM na V3 (Curitiba)</h2>
    <p class="lead">Os grupos de HM que nunca são pagos valem antes de tudo. Fora deles, o HM é devido quando o grupo ou a descrição tem um dos trechos de procedimento <b>e</b> o convênio tem um dos trechos de convênio, e o exame base está no relatório (não precisa de laudo). O valor é o mesmo da USG do médico. Os demais HM não compõem o repasse e aparecem em «HM a excluir do MV».</p>
    <label class="campo">Grupos de HM que nunca são pagos (a ninguém), separados por «|»<input type="text" id="hmExc" value="${esc(hm.gruposExcluir)}"><span class="small muted">Cada palavra precisa começar uma palavra do grupo do MV: «HONORARIO MEDICO MAMOGRAFIA» casa «81 - HONORARIOS MEDICOS MAMOGRAFIA». Não inclua o «78 - HONORARIOS MEDICOS PF»: é nele que o MV lança o HM de USG Unimed.</span></label>
    <div class="grid2"><label class="campo">Trechos do procedimento (grupo ou descrição)<input type="text" id="hmProc" value="${esc(hm.procedimentos)}"></label>
      <label class="campo">Trechos do convênio<input type="text" id="hmConv" value="${esc(hm.convenios)}"></label></div>
    <h2 style="margin-top:18px">Pacotes na V3</h2>
    <p class="lead">Pacote da V3 com um destes trechos é considerado pelo valor de repasse do MV e notificado. O exame base do mesmo paciente e dia, do convênio indicado e lançado a 100% (erro do MV), sai do fechamento, substituído pelo pacote.</p>
    <div class="grid2"><label class="campo">Trechos do pacote (grupo ou descrição)<input type="text" id="hmPac" value="${esc(hm.pacotes)}"></label>
      <label class="campo">Convênio do exame base substituído<input type="text" id="hmPacConv" value="${esc(hm.pacoteConvenios)}"></label></div>
    <div class="acoes"><button id="mhSalvar">Salvar</button><button id="mgAdd" class="sec">+ Grupo</button><button id="mhPad" class="sec">Restaurar padrão</button></div>
    <p class="small muted">Valem a partir da próxima conferência. Rodadas já feitas não mudam: execute a conferência de novo.</p></div>`;
}
function lerModalidadesHM() {
  const linhas = [], pg = $('cardModHM');
  pg.querySelectorAll('[data-mg][data-c="padrao"]').forEach(inp => { const i = inp.dataset.mg, m = pg.querySelector(`[data-mg="${i}"][data-c="modalidades"]`).value.trim(); if (inp.value.trim() || m) linhas.push({ padrao: inp.value.trim(), modalidades: m.toUpperCase() }); });
  return { linhas, hm: { procedimentos: $('hmProc').value.trim(), convenios: $('hmConv').value.trim(), gruposExcluir: $('hmExc').value.trim(), pacotes: $('hmPac').value.trim(), pacoteConvenios: $('hmPacConv').value.trim() } };
}
document.addEventListener('click', async e => {
  const c = $('cardModHM'); if (!c || !c.contains(e.target)) return;
  const b = e.target.closest('#mhSalvar,#mgAdd,#mhPad,[data-mgrm]'); if (!b) return;
  const { linhas, hm } = lerModalidadesHM();
  if (b.id === 'mgAdd') { S.cfg.modalidadesGrupo = [...linhas, { padrao: '', modalidades: '' }]; S.cfg.hmV3 = hm; return RENDER.bases(); }
  if (b.dataset.mgrm !== undefined) { S.cfg.modalidadesGrupo = linhas.filter((_, i) => i !== +b.dataset.mgrm); S.cfg.hmV3 = hm; return RENDER.bases(); }
  if (b.id === 'mhPad') { if (!await confirmar('Restaurar o padrão?', 'Modalidades por grupo e HM da V3 voltam ao padrão da ferramenta.', 'Restaurar')) return; delete S.cfg.modalidadesGrupo; delete S.cfg.hmV3; salvarCfg('Modalidades por grupo e HM da V3 restaurados ao padrão.', 'regras'); return RENDER.bases(); }
  const ruim = linhas.filter(x => !x.padrao.trim() || !x.modalidades.trim());
  if (ruim.length) return avisar('Cada linha precisa dos trechos do grupo e das modalidades (ou remova a linha).', 'warn');
  if (!hm.procedimentos || !hm.convenios) return avisar('Informe os trechos de procedimento e de convênio do HM da V3.', 'warn');
  S.cfg.modalidadesGrupo = linhas; S.cfg.hmV3 = hm;
  salvarCfg('Modalidades por grupo e HM da V3 salvos. Valem a partir da próxima conferência.', 'regras'); RENDER.bases();
});
