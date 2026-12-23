/* ---------- Ficha do prestador (v3.0.0-alpha.105; item 25 da padronização e 9 da lista de melhorias) ----------
 * Prévia aprovada em 23/12/2026: docs/prototipos/padronizacao/3-ficha-prestador.png. Padrão de telas: janela com abas
 * (Identificação · Repasse · Contrato · Marcações), um «Salvar ficha» só, obrigatórios com *, erro embaixo do campo,
 * máscara de CPF, CNPJ e telefone, e as exceções do IMG em linhas (antes: texto «MAMO=18»).
 * Só tela: os dados continuam onde já estavam. Regras de repasse e marcações em S.cfg (prestador e parâmetros);
 * identificação (CPF, CRM, e-mail, razão social…) no cadastro de prestadores dos Contratos, pelas funções do motor. */
const ABAS_FICHA = [['ident', 'Identificação'], ['repasse', 'Repasse'], ['contrato', 'Contrato'], ['marcas', 'Marcações']];
const CAMPOS_IDENT = ['categoria', 'cpf', 'crm', 'rqe', 'telefone', 'email', 'razao', 'cnpj'];
const soDig = v => String(v || '').replace(/\D/g, '');
const mascaraCPF = v => { const d = soDig(v); return d.length === 11 ? d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : String(v || '').trim(); };
const mascaraCNPJ = v => { const d = soDig(v); return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : String(v || '').trim(); };
const mascaraFone = v => { const d = soDig(v); return d.length === 11 ? d.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3') : d.length === 10 ? d.replace(/^(\d{2})(\d{4})(\d{4})$/, '($1) $2-$3') : String(v || '').trim(); };
// Máscara enquanto digita (só formata quando o número está completo, para não atrapalhar a edição).
const MASCARAS_FICHA = { cpf: mascaraCPF, cnpj: mascaraCNPJ, telefone: mascaraFone };

// Prestador do cadastro dos Contratos com o mesmo código (é lá que ficam CPF, CRM, e-mail, razão social e CNPJ).
function prestadorCtDoCodigo(cod) {
  if (typeof carregarContratosLocal === 'function') carregarContratosLocal();
  return (CT.base?.prestadores || []).find(x => String(x.cod) === String(cod)) || null;
}
const contratosDoCodigo = cod => { const pc = prestadorCtDoCodigo(cod); return pc ? (CT.base.contratos || []).filter(c => c.prestadorId === pc.id) : []; };
/* Item 7 da lista de 23/12/2026 — situação do contrato do prestador para avisar na Conferência e no Fechamento:
 * sem contrato, vencido, vencendo, não anexado ao MV, ou vigente. Usa o contrato que vale agora (mesma ordem do selo
 * da ficha). Sem a base dos contratos aberta, devolve null (não avisa nada). */
function avisoContratoPrestador(cod) {
  let cts; try { cts = contratosDoCodigo(cod); } catch (e) { return null; }
  if (!CT.base || !(CT.base.contratos || []).length) return null;   // nenhum contrato cadastrado ainda: não avisa
  if (!cts.length) return { codigo: 'sem', cls: 'err', texto: 'Sem contrato' };
  const hoje = typeof hojeCt === 'function' ? hojeCt() : new Date();
  const ord = ['em-vigor', 'indeterminado', 'vence', 'sem-fim', 'sem-prazo', 'vencido', 'nao-vigente', 'suspenso', 'encerrado'];
  const { c, v } = cts.map(c => ({ c, v: situacaoVigencia(c, hoje) })).sort((a, b) => ord.indexOf(a.v.codigo) - ord.indexOf(b.v.codigo))[0];
  const base = { id: c.id, fim: v.fim || '' };
  if (v.codigo === 'vencido') return { ...base, codigo: 'vencido', cls: 'err', texto: v.texto };
  if (['encerrado', 'suspenso', 'nao-vigente'].includes(v.codigo)) return { ...base, codigo: v.codigo, cls: 'err', texto: `Contrato ${v.texto.toLowerCase()}` };
  if (v.codigo === 'vence') return { ...base, codigo: 'vence', cls: 'warn', texto: `Vence em ${v.dias} dia(s)` };
  if (c.anexadoMV !== 'Anexado') return { ...base, codigo: 'mv', cls: 'warn', texto: 'Não anexado ao MV' };
  return { ...base, codigo: 'ok', cls: 'ok', texto: 'Vigente' };
}
// Selo do topo da ficha: o contrato que vale agora (vigente primeiro).
function seloContratoFicha(cts) {
  if (!cts.length) return '<span class="badge warn">Sem contrato</span>';
  const hoje = typeof hojeCt === 'function' ? hojeCt() : new Date();
  const l = cts.map(c => ({ c, v: situacaoVigencia(c, hoje) })), ord = ['em-vigor', 'indeterminado', 'vence', 'sem-fim', 'sem-prazo', 'vencido', 'nao-vigente', 'suspenso', 'encerrado'];
  l.sort((a, b) => ord.indexOf(a.v.codigo) - ord.indexOf(b.v.codigo));
  const { c, v } = l[0], cls = { 'em-vigor': 'ok', indeterminado: 'ok', vence: 'warn', vencido: 'err' }[v.codigo] || 'info';
  return `<span class="badge ${cls}">${esc(c.id)} · ${esc(v.codigo === 'em-vigor' && v.fim ? `vigente até ${fmtData(paraData(v.fim))}` : v.texto)}</span>`;
}

async function abrirFichaPrestador(p) {
  const op = await exigirOperador(); if (!op) return;
  const r0 = { ...regrasPrestadorVazias(), ...(p.regras || {}) }, pc0 = prestadorCtDoCodigo(p.cod) || {};
  const unUSG = S.cfg.unidades.filter(u => u.pctUSG), cts = contratosDoCodigo(p.cod);
  const gen0 = prestadoresGenericos(S.cfg).includes(String(p.cod)), fora0 = listaForaCorrecao(S.cfg).includes(String(p.cod));
  let d = {
    _aba: 'ident', nomeMV: p.nomeMV || '', obs: r0.obs || '',
    ...Object.fromEntries(CAMPOS_IDENT.map(k => [k, pc0[k] || ''])),
    tipo: r0.tipo, faixaUSG: r0.faixaUSG || '', board: r0.board || '', classeFixa: r0.classeFixa || '', tabelaIMG: r0.tabelaIMG || 'padrao',
    ...Object.fromEntries(unUSG.map(u => [`pct_${u.cod}`, r0.pctUSGUnidade?.[u.cod] !== undefined && r0.pctUSGUnidade[u.cod] !== '' ? String(r2(r0.pctUSGUnidade[u.cod] * 100)) : ''])),
    exc: (r0.excecoesIMG || []).map(e => ({ exame: e.exame, valor: String(e.valor) })),
    participaIMG: !!r0.participaIMG, v3: !!r0.v3, nr: !!p.naoRealizaRepasse, gen: gen0, fora: fora0
  }, erros = {};
  const campo = (nome, rot, html, obrig) => `<label class="campo"><span>${rot}${obrig ? ' <span class="obrig" title="obrigatório">*</span>' : ''}</span>${html}${erros[nome] ? `<small class="campo-erro">${esc(erros[nome])}</small>` : ''}</label>`;
  const txt = (nome, extra = '') => `<input type="text" name="${nome}" value="${esc(d[nome])}"${erros[nome] ? ' aria-invalid="true"' : ''} ${extra}>`;
  const chk = (nome, rot, dica) => `<label><input type="checkbox" name="${nome}"${d[nome] ? ' checked' : ''}><span><b>${rot}</b><small>${dica}</small></span></label>`;
  const linhaExc = (e, i) => `<div class="ficha-exc" data-exc="${i}"><label class="campo">Exame<select name="exc_exame_${i}">${opcoes(Object.entries(EXAMES_IMG), e.exame)}</select></label>
    <label class="campo">Valor por laudo (R$)<input type="number" step="0.01" min="0" name="exc_valor_${i}" value="${esc(e.valor)}"${erros['exc_' + i] ? ' aria-invalid="true"' : ''}>${erros['exc_' + i] ? `<small class="campo-erro">${esc(erros['exc_' + i])}</small>` : ''}</label>
    <button type="button" class="perigo mini" data-exc-rm="${i}" title="Tirar esta exceção" aria-label="Tirar esta exceção">✕</button></div>`;
  const temErro = aba => ({ ident: ['nomeMV', ...CAMPOS_IDENT], repasse: ['board', ...unUSG.map(u => 'pct_' + u.cod), ...d.exc.map((_, i) => 'exc_' + i)], contrato: [], marcas: [] }[aba] || []).some(k => erros[k]);
  for (;;) {
    const html = `<span class="dlg-largo" hidden></span><input type="hidden" name="_aba" value="${esc(d._aba)}">
      <div class="fx-topo ficha-topo"><b>${esc(p.cod)} - ${esc(p.nomeMV || '')}</b>${seloContratoFicha(cts)}</div>
      <div class="cf-abas ficha-abas" role="tablist">${ABAS_FICHA.map(([k, t]) => `<button type="button" role="tab" data-ficha-aba="${k}" class="${d._aba === k ? 'on' : ''}" aria-selected="${d._aba === k}">${t}${k === 'contrato' && cts.length ? ` <small class="muted">${esc(cts[0].id)}</small>` : ''}${temErro(k) ? ' <span class="pill">!</span>' : ''}</button>`).join('')}</div>
      <div class="ficha-painel" data-painel="ident"${d._aba === 'ident' ? '' : ' hidden'}><div class="grid3">
        ${campo('nomeMV', 'Nome como no MV', txt('nomeMV'), true)}${campo('cod', 'Código do prestador no MV', `<input type="text" value="${esc(p.cod)}" disabled title="O código vem do MV e não muda aqui">`, true)}
        ${campo('categoria', 'Categoria', txt('categoria', 'list="fichaCategorias"'))}
        ${campo('cpf', 'CPF', txt('cpf', 'inputmode="numeric" placeholder="000.000.000-00" data-mascara="cpf"'))}${campo('crm', 'CRM', txt('crm'))}${campo('rqe', 'RQE', txt('rqe'))}
        ${campo('telefone', 'Telefone / WhatsApp', txt('telefone', 'inputmode="tel" placeholder="(00) 00000-0000" data-mascara="telefone"'))}${campo('email', 'E-mail para notificações', txt('email', 'inputmode="email" placeholder="nome@dominio.com.br"'))}
        ${campo('razao', 'Razão social (emissor da NF)', txt('razao'))}${campo('cnpj', 'CNPJ', txt('cnpj', 'inputmode="numeric" placeholder="00.000.000/0000-00" data-mascara="cnpj"'))}</div>
        <datalist id="fichaCategorias">${['Médico', 'Residente', 'Pessoa jurídica'].map(c => `<option value="${c}">`).join('')}</datalist>
        <p class="small muted">CPF, CRM, e-mail, razão social e CNPJ são os mesmos do cadastro de Contratos: mudar aqui muda lá.</p></div>
      <div class="ficha-painel" data-painel="repasse"${d._aba === 'repasse' ? '' : ' hidden'}><div class="grid4">
        ${campo('tipo', 'Tipo', `<select name="tipo">${opcoes([['medico', 'Médico'], ['residente', 'Residente']], d.tipo)}</select>`)}
        ${campo('faixaUSG', 'Faixa de repasse de USG', `<select name="faixaUSG"><option value="">— não faz USG —</option>${opcoes(S.cfg.faixasUSG.map(f => [f.id, f.nome]), d.faixaUSG)}</select>`)}
        ${campo('board', 'BOARD fixo mensal (R$)', `<input type="number" step="0.01" min="0" name="board" value="${esc(d.board)}"${erros.board ? ' aria-invalid="true"' : ''}>`)}
        ${campo('classeFixa', 'Classe do IMG', `<select name="classeFixa">${opcoes([['', 'Calculada pela produção'], ['A', 'Fixa A'], ['B', 'Fixa B'], ['C', 'Fixa C'], ['D', 'Fixa D']], d.classeFixa)}</select>`)}
        ${campo('tabelaIMG', 'Tabela de valores do IMG', `<select name="tabelaIMG">${opcoes([['padrao', 'Padrão (pela classe)'], ['residente', 'Residente']], d.tabelaIMG)}</select>`)}</div>
        <h4 class="ficha-sub">% de USG diferente por unidade <span class="muted small">(vazio = regra da faixa)</span></h4>
        <div class="grid4">${unUSG.map(u => campo('pct_' + u.cod, `${esc(u.cod)} - ${esc(u.nome)}`, `<input type="number" step="0.01" min="0" max="100" name="pct_${esc(u.cod)}" value="${esc(d['pct_' + u.cod])}" placeholder="regra da faixa${(() => { const v = pctUSGEsperado(S.cfg, { regras: { ...r0, faixaUSG: d.faixaUSG, pctUSGUnidade: {} } }, u.cod); return v === null ? '' : ` (${r2(v * 100)}%)`; })()}"${erros['pct_' + u.cod] ? ' aria-invalid="true"' : ''}>`)).join('')}</div>
        <h4 class="ficha-sub">Exceções de valor no IMG</h4>
        <div id="fichaExc">${d.exc.map(linhaExc).join('') || '<p class="small muted" id="fichaExcVazio">Nenhuma exceção: vale a tabela da classe.</p>'}</div>
        <button type="button" class="sec mini" id="fichaExcAdd" style="margin-bottom:12px">+ Exceção</button>
        ${campo('obs', 'Observação', txt('obs'))}</div>
      <div class="ficha-painel" data-painel="contrato"${d._aba === 'contrato' ? '' : ' hidden'}>
        ${cts.length ? `<div class="tw"><table><thead><tr><th>Contrato</th><th>Situação</th><th>Vigência</th><th>Empresa</th><th>Unidades</th></tr></thead><tbody>${cts.map(c => { const v = situacaoVigencia(c, typeof hojeCt === 'function' ? hojeCt() : new Date()); return `<tr><td><b>${esc(c.id)}</b></td><td>${esc(c.situacao || '')}</td><td>${esc(v.texto)}${v.fim ? ` <small class="muted">até ${fmtData(paraData(v.fim))}</small>` : ''}</td><td>${esc(c.empresa || '—')}</td><td>${esc((c.unidades || []).join(', ') || '—')}</td></tr>`; }).join('')}</tbody></table></div>`
          : '<p class="muted">Nenhum contrato cadastrado para este código.</p>'}
        <p class="small muted">Os contratos são editados na tela Contratos.</p><button type="button" class="sec mini" id="fichaIrContratos">Abrir em Contratos</button></div>
      <div class="ficha-painel" data-painel="marcas"${d._aba === 'marcas' ? '' : ' hidden'}><div class="opcoes-check" role="group" aria-label="Marcações do prestador">
        ${chk('participaIMG', 'Recebe repasse de IMG', 'Laudos de imagem pagos pela classe A/B/C/D, no último dia útil.')}
        ${chk('v3', 'Médico V3 (Curitiba)', 'Entra no Repasse Curitiba, com a regra própria em «Médicos V3».')}
        ${chk('gen', 'Prestador genérico', 'Lançado antes de se saber quem lauda: o relatório vai para a Correção de prestador.')}
        ${chk('fora', 'Fora da correção', 'Destaque vermelho na Correção de prestador.')}
        ${chk('nr', 'Não realiza repasse', 'Não entra no fechamento.')}</div></div>`;
    const pr = dialogo(`Ficha do prestador`, html, [['', 'Cancelar', 'sec'], ['ok', 'Salvar ficha']]);
    ligarFicha(linhaExc);
    const res = await pr;
    if (res.botao !== 'ok') return;
    const c = res.campos;
    // Exceções: as linhas que ficaram na janela (os nomes têm o número da linha).
    const idx = [...new Set(Object.keys(c).filter(k => k.startsWith('exc_exame_')).map(k => +k.slice(10)))].sort((a, b) => a - b);
    d = { ...d, ...c, exc: idx.map(i => ({ exame: c['exc_exame_' + i], valor: c['exc_valor_' + i] })), participaIMG: !!c.participaIMG, v3: !!c.v3, gen: !!c.gen, fora: !!c.fora, nr: !!c.nr };
    erros = validarFicha(d, unUSG);
    if (Object.keys(erros).length) {
      const primeira = ABAS_FICHA.map(([k]) => k).find(k => temErro(k)); if (primeira && !temErro(d._aba)) d._aba = primeira;
      continue;
    }
    await gravarFicha(p, d, r0, pc0, unUSG, op);
    return;
  }
}
function validarFicha(d, unUSG) {
  const e = {};
  if (!String(d.nomeMV).trim()) e.nomeMV = 'Informe o nome como está no MV.';
  if (d.cpf && soDig(d.cpf).length !== 11) e.cpf = 'O CPF tem 11 números.';
  if (d.cnpj && soDig(d.cnpj).length !== 14) e.cnpj = 'O CNPJ tem 14 números.';
  if (d.telefone && ![10, 11].includes(soDig(d.telefone).length)) e.telefone = 'Use DDD + número, ex.: (43) 99876-5432.';
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.email).trim())) e.email = /@[^\s@.]+$/.test(String(d.email).trim()) ? 'Falta o final do e-mail (ex.: .com.br).' : 'E-mail incompleto (ex.: nome@dominio.com.br).';
  if (d.board !== '' && !(+d.board >= 0)) e.board = 'Use um valor de 0 para cima.';
  for (const u of unUSG) { const v = d['pct_' + u.cod]; if (v !== '' && v !== undefined && !(+v >= 0 && +v <= 100)) e['pct_' + u.cod] = 'Use um número de 0 a 100.'; }
  d.exc.forEach((x, i) => { if (x.valor === '' || !(+x.valor >= 0)) e['exc_' + i] = 'Informe o valor por laudo.'; else if (d.exc.findIndex(y => y.exame === x.exame) !== i) e['exc_' + i] = `${EXAMES_IMG[x.exame] || x.exame} já tem exceção.`; });
  return e;
}
// Abas, linhas de exceção e máscaras dentro da janela (ligados logo depois de montada).
function ligarFicha(linhaExc) {
  const corpo = $('dlgCorpo'), aba = corpo.querySelector('[name="_aba"]');
  corpo.querySelectorAll('[data-ficha-aba]').forEach(b => b.onclick = () => {
    aba.value = b.dataset.fichaAba;
    corpo.querySelectorAll('[data-ficha-aba]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
    corpo.querySelectorAll('[data-painel]').forEach(pn => { pn.hidden = pn.dataset.painel !== aba.value; });
  });
  const lista = $('fichaExc');
  const ligarRm = () => lista.querySelectorAll('[data-exc-rm]').forEach(b => b.onclick = () => { b.closest('[data-exc]').remove(); });
  $('fichaExcAdd').onclick = () => {
    $('fichaExcVazio')?.remove();
    const i = Math.max(-1, ...[...lista.querySelectorAll('[data-exc]')].map(x => +x.dataset.exc)) + 1;
    lista.insertAdjacentHTML('beforeend', linhaExc({ exame: Object.keys(EXAMES_IMG).find(k => ![...lista.querySelectorAll('select')].some(s => s.value === k)) || 'MAMO', valor: '' }, i));
    ligarRm(); lista.querySelector(`[name="exc_valor_${i}"]`)?.focus();
  };
  ligarRm();
  corpo.querySelectorAll('[data-mascara]').forEach(inp => inp.addEventListener('blur', () => { inp.value = MASCARAS_FICHA[inp.dataset.mascara](inp.value); }));
  const ir = $('fichaIrContratos'); if (ir) ir.onclick = () => { $('dlg').close(''); location.hash = 'contratos'; };
}
async function gravarFicha(p, d, r0, pc0, unUSG, op) {
  const pct = {}; for (const u of unUSG) { const v = d['pct_' + u.cod]; if (v !== '' && v !== undefined) pct[u.cod] = +v / 100; }
  p.nomeMV = String(d.nomeMV).trim();
  p.naoRealizaRepasse = d.nr;
  p.regras = { ...r0, tipo: d.tipo, faixaUSG: d.faixaUSG, board: +d.board || 0, classeFixa: d.classeFixa, tabelaIMG: d.tabelaIMG, participaIMG: d.participaIMG, v3: d.v3, pctUSGUnidade: pct,
    excecoesIMG: d.exc.map(x => ({ exame: x.exame, valor: +x.valor })), obs: String(d.obs || '').trim(), alteradoPor: op, alteradoEm: agoraISO() };
  // Marcações que ficam nas listas de Configurações (genéricos e fora da correção).
  const cod = String(p.cod), pm = S.cfg.parametros;
  const gen = prestadoresGenericos(S.cfg), fora = listaForaCorrecao(S.cfg);
  if (d.gen !== gen.includes(cod)) { pm.prestadoresGenericos = d.gen ? [...gen, cod] : gen.filter(x => x !== cod); pm.prestadorGenerico = pm.prestadoresGenericos[0] || ''; }
  if (d.fora !== fora.includes(cod)) pm.prestadoresForaCorrecao = d.fora ? [...fora, cod] : fora.filter(x => x !== cod);
  salvarCfg(`Ficha de ${p.cod} - ${p.nomeMV} atualizada.`, 'prestadores');
  // Identificação: no cadastro dos Contratos (cria o prestador lá só se algum dado foi preenchido).
  const ident = { nome: p.nomeMV, categoria: String(d.categoria || '').trim(), cpf: mascaraCPF(d.cpf), crm: String(d.crm || '').trim(), rqe: String(d.rqe || '').trim(),
    telefone: mascaraFone(d.telefone), email: String(d.email || '').trim(), razao: String(d.razao || '').trim(), cnpj: mascaraCNPJ(d.cnpj) };
  const mudouIdent = CAMPOS_IDENT.some(k => String(ident[k] || '') !== String(pc0[k] || ''));
  if (mudouIdent && typeof alterarContratos === 'function') {
    await alterarContratos(b => {
      const pc = b.prestadores.find(x => String(x.cod) === cod) || garantirPrestadorContrato(b, { cod, nome: p.nomeMV });
      const { nome, ...resto } = ident; alterarPrestadorContrato(b, pc.id, pc.nome ? resto : ident);
    }, `Dados de ${p.cod} - ${p.nomeMV} atualizados.`);
  }
  RENDER.bases();
}
