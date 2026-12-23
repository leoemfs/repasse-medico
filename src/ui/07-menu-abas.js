/* ---------- Menu em áreas e telas abertas em abas no topo, como no MV (v3.0.0-alpha.100, parte 1) ----------
 * Prévia aprovada em 23/12/2026: https://claude.ai/artifact/AJsbFuRVX1fp3ugHnk7sBP (docs/prototipos/menu-mv/).
 * Regras em docs/padrao-de-telas.md: a área (item do menu com ▸/▾) só agrupa telas; a tela (subitem) abre como aba no
 * topo, como num navegador (× fecha; Início fica fixo; no máximo 8; a mais antiga fecha sozinha).
 * Só tela: usa as rotas (#conferencia, #fechamento…) e as subabas que já existem; não mexe no motor.
 * Parte 2 (mesma versão): as subabas viraram telas próprias (Regras compostas, Faixas de USG, Aditivos…); as barras de
 * subabas repetidas saíram das telas, e o título mostra o nome da tela. */
const CHAVE_ABAS_TOPO = 'rm2.abasTopo', CHAVE_MENU_AREAS = 'rm2.menuAreas', MAX_ABAS_TOPO = 8;

// Subaba de cada rota: como escolher (aplicar) e como saber qual está aberta (ler). A tela é «rota» ou «rota/subaba».
const SUB_ROTA = {
  conferencia: { ler: () => ['unidades', 'pessoas'].includes(CU.sub) ? CU.sub : '', aplicar: s => { CU.sub = ['unidades', 'pessoas'].includes(s) ? s : 'conferir'; } },
  // Regras compostas é tela própria (parte 2): por dentro, é a Base de equivalências na vista das regras.
  equivalencias: { ler: () => (FE.sub || 'base') === 'base' ? (FE.vb === 'reg' ? 'compostas' : 'base') : FE.sub,
    aplicar: s => { if (s === 'compostas') { FE.sub = 'base'; FE.vb = 'reg'; } else { FE.sub = s || 'base'; if (FE.sub === 'base') FE.vb = 'rel'; } FE.sel?.clear?.(); } },
  fechamento: { ler: () => FH.sub || 'usg', aplicar: s => { FH.sub = s || 'usg'; FH.fSit = null; } },
  contratos: { ler: () => ['aditivos', 'encerramentos'].includes(CT.sub) ? CT.sub : '', aplicar: s => { if (s) CT.sub = s; else if (!['painel', 'contratos'].includes(CT.sub)) CT.sub = 'painel'; } },
  bases: { ler: () => BS.sub || 'unidades', aplicar: s => { BS.sub = s || 'unidades'; } }
};
// Nome de cada tela (o mesmo do menu e da aba no topo).
const TELAS = {
  inicio: 'Início',
  conferencia: 'Conferência cruzada', correcao: 'Correção de prestador', 'conferencia/unidades': 'Prestadores por unidade', rodadas: 'Histórico de rodadas', 'conferencia/pessoas': 'Produção por pessoa',
  'equivalencias/titulos': 'Títulos do Apolo', 'equivalencias/base': 'Base de equivalências', 'equivalencias/compostas': 'Regras compostas', 'equivalencias/destrava': 'O que mais destrava', 'equivalencias/uso': 'Uso nas conferências', 'equivalencias/convenios': 'Nomes de convênios', 'equivalencias/prestadores': 'Nomes de médicos',
  nc: 'Não conformidades',
  fluxo: 'Etapas do mês', 'fechamento/usg': 'Repasse USG', 'fechamento/img': 'Repasse IMG', 'fechamento/curitiba': 'Repasse Curitiba (V3)', 'fechamento/producao': 'Produção USG e classe', 'fechamento/indicadores': 'Resumo do mês', 'fechamento/quadro': 'Quadro do fechamento',
  contratos: 'Contratos', 'contratos/aditivos': 'Aditivos', 'contratos/encerramentos': 'Encerramentos',
  'bases/prestadores': 'Prestadores e regras', 'bases/unidades': 'Unidades', 'bases/faixas': 'Faixas de USG', 'bases/convenios': 'Convênios', 'bases/faturistas': 'Faturistas',
  'bases/classes': 'Classes e valores IMG', 'bases/itens': 'Tipo de item', 'bases/modalidades': 'Modalidades e HM V3', 'bases/pbi': 'Power BI',
  configuracoes: 'Configurações', guia: 'Guia de uso'
};
// Telas de cada área, na ordem do menu. Área com uma tela só (Início, NCs, Configurações, Guia) abre a tela direto.
const AREAS_MENU = {
  conferencia: ['conferencia', 'correcao', 'conferencia/unidades', 'rodadas', 'conferencia/pessoas'],
  equivalencias: ['equivalencias/titulos', 'equivalencias/base', 'equivalencias/compostas', 'equivalencias/destrava', 'equivalencias/uso', 'equivalencias/convenios', 'equivalencias/prestadores'],
  fechamento: ['fluxo', 'fechamento/usg', 'fechamento/img', 'fechamento/curitiba', 'fechamento/producao', 'fechamento/indicadores'],
  contratos: ['contratos', 'contratos/aditivos', 'contratos/encerramentos'],
  bases: ['bases/prestadores', 'bases/unidades', 'bases/faixas', 'bases/convenios', 'bases/faturistas', 'bases/classes', 'bases/itens', 'bases/modalidades', 'bases/pbi']
};
// Telas de uso raro: no menu, abaixo de um rótulo «Avançado».
const TELAS_AVANCADAS = new Set(['bases/classes', 'bases/itens', 'bases/modalidades', 'bases/pbi']);
const rotaDaTela = k => String(k || '').split('/')[0];
const areaDaTela = k => { const r = rotaDaTela(k); return (typeof PAI_PAGINA !== 'undefined' && PAI_PAGINA[r]) || r; };
// Tela aberta agora, lida da rota e da subaba escolhida.
function telaAtual() {
  const r = paginaAtual || 'inicio', sub = SUB_ROTA[r]?.ler() || '', k = sub ? `${r}/${sub}` : r;
  return TELAS[k] ? k : r;
}
const AT = { abertas: ['inicio'], ultima: '', abrindo: false };
function lerAbasTopo() {
  const v = lerLocal(CHAVE_ABAS_TOPO), l = Array.isArray(v?.abertas) ? v.abertas.filter(k => TELAS[k]) : [];
  AT.abertas = ['inicio', ...new Set(l.filter(k => k !== 'inicio'))].slice(0, MAX_ABAS_TOPO);
}
const gravarAbasTopo = () => gravarLocal(CHAVE_ABAS_TOPO, { abertas: AT.abertas });
// A próxima mudança de tela veio do menu, de um favorito ou de uma aba do topo: abre ao lado, sem trocar a aba atual.
const marcarAberturaTela = () => { AT.abrindo = true; };

// Abre uma tela: escolhe a subaba e vai para a rota (ou redesenha, se já estiver nela).
function abrirTela(k) {
  if (!TELAS[k]) return;
  const r = rotaDaTela(k), sub = k.includes('/') ? k.split('/')[1] : '';
  SUB_ROTA[r]?.aplicar(sub);
  marcarAberturaTela();
  if (location.hash.slice(1) === r) irPara(r); else location.hash = r;
}
function fecharAbaTopo(k) {
  const i = AT.abertas.indexOf(k); if (i < 1) return;
  AT.abertas.splice(i, 1); gravarAbasTopo();
  if (k === AT.ultima) abrirTela(AT.abertas[Math.max(0, i - 1)]); else desenharAbasTopo();
}

// Depois de cada troca de tela (pelo menu, por link ou por uma subaba): a aba do topo acompanha.
// Troca de subaba dentro da mesma rota substitui a aba atual; ir para outra tela abre uma aba nova (ou ativa a que já está aberta).
function sincronizarAbasTopo() {
  try { atualizarPillConferencia(); } catch (e) { }   // aceite registrado ou desfeito: o número do menu acompanha
  if (!$('abasTopo')) return;
  const k = telaAtual(), antes = AT.ultima, abrindo = AT.abrindo;
  AT.abrindo = false;
  mostrarTituloTela(k);
  if (k === antes) return;
  if (!AT.abertas.includes(k)) {
    const iAntes = AT.abertas.indexOf(antes);
    if (!abrindo && iAntes > 0 && rotaDaTela(antes) === rotaDaTela(k)) AT.abertas[iAntes] = k;
    else {
      AT.abertas.push(k);
      while (AT.abertas.length > MAX_ABAS_TOPO) AT.abertas.splice(AT.abertas.findIndex(x => x !== 'inicio' && x !== k), 1);
    }
    gravarAbasTopo();
  }
  AT.ultima = k;
  const area = areaDaTela(k);
  if (AREAS_MENU[area] && !areasAbertas().has(area)) { const s = areasAbertas(); s.add(area); gravarLocal(CHAVE_MENU_AREAS, [...s]); }
  desenharAbasTopo(); marcarMenuAreas();
}
// Título = nome da tela; acima dele, o nome da área (parte 2, como na prévia).
function mostrarTituloTela(k) {
  const t = $('titulo'); if (t && t.textContent !== TELAS[k]) t.textContent = TELAS[k];
  const area = areaDaTela(k), a = AREAS_MENU[area] && document.querySelector(`#navPrincipal a[data-pag="${area}"] .rot`);
  const eb = document.querySelector('.topo .eyebrow'); if (eb) eb.textContent = a ? a.textContent.trim().toUpperCase() : 'CONTROLE OPERACIONAL';
}
function desenharAbasTopo() {
  const el = $('abasTopo'); if (!el) return;
  el.innerHTML = AT.abertas.map(k => {
    const on = k === AT.ultima;
    return `<span class="aba-topo${on ? ' on' : ''}" data-aba-topo="${esc(k)}" role="link" tabindex="0"${on ? ' aria-current="page"' : ''} title="${esc(TELAS[k])}">${esc(TELAS[k])}${k === 'inicio' ? '' : `<button type="button" class="aba-fechar" data-fechar-aba="${esc(k)}" aria-label="Fechar ${esc(TELAS[k])}" title="Fechar">×</button>`}</span>`;
  }).join('');
}

// Menu lateral: cada área ganha a setinha ▸/▾ e, aberta, os subitens com as telas.
const areasAbertas = () => { const v = lerLocal(CHAVE_MENU_AREAS); return new Set(Array.isArray(v) ? v : []); };
function montarMenuAreas() {
  document.querySelectorAll('#navPrincipal a[data-pag]').forEach(a => {
    const area = a.dataset.pag, telas = AREAS_MENU[area]; if (!telas || a.dataset.area) return;
    a.dataset.area = area; a.classList.add('nav-area');
    a.insertAdjacentHTML('beforeend', '<span class="nav-seta" aria-hidden="true">▸</span>');
    a.insertAdjacentHTML('afterend', `<div class="nav-subs" data-subs="${area}" role="group" aria-label="${esc(a.querySelector('.rot')?.textContent || area)}">${telas.map(k => `${k === 'bases/classes' ? '<span class="nav-sub-grupo">Avançado</span>' : ''}<a href="#${esc(rotaDaTela(k))}" class="nav-sub" data-tela="${esc(k)}"><span class="rot">${esc(TELAS[k])}</span></a>`).join('')}</div>`);
  });
  marcarMenuAreas();
}
function marcarMenuAreas() {
  const abertas = areasAbertas(), atual = AT.ultima || telaAtual();
  document.querySelectorAll('#navPrincipal a.nav-area').forEach(a => {
    const area = a.dataset.area, aberta = abertas.has(area);
    a.classList.toggle('aberta', aberta); a.setAttribute('aria-expanded', String(aberta));
    a.querySelector('.nav-seta').textContent = aberta ? '▾' : '▸';
    const subs = document.querySelector(`.nav-subs[data-subs="${area}"]`); if (subs) subs.hidden = !aberta;
  });
  document.querySelectorAll('#navPrincipal a.nav-sub').forEach(a => {
    const on = a.dataset.tela === atual; a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}
function alternarArea(area) {
  const s = areasAbertas(); s.has(area) ? s.delete(area) : s.add(area);
  gravarLocal(CHAVE_MENU_AREAS, [...s]); marcarMenuAreas();
}
const menuRecolhido = () => document.querySelector('.shell')?.classList.contains('recolhido');

function iniciarMenuAreas() {
  lerAbasTopo(); montarMenuAreas(); desenharAbasTopo();
  document.addEventListener('click', e => {
    const f = e.target.closest('[data-fechar-aba]');
    if (f) { e.preventDefault(); e.stopPropagation(); fecharAbaTopo(f.dataset.fecharAba); return; }
    const ab = e.target.closest('[data-aba-topo]');
    if (ab) { e.preventDefault(); abrirTela(ab.dataset.abaTopo); return; }
    const sub = e.target.closest('#navPrincipal a.nav-sub');
    if (sub) { e.preventDefault(); abrirTela(sub.dataset.tela); return; }
    const area = e.target.closest('#navPrincipal a.nav-area');
    // Menu aberto: a área só abre e fecha os subitens. Recolhido (só ícones): o ícone leva à primeira tela da área.
    if (area) { e.preventDefault(); if (menuRecolhido()) abrirTela(AREAS_MENU[area.dataset.area][0]); else alternarArea(area.dataset.area); return; }
    if (e.target.closest('#navPrincipal a[data-pag], #favs [data-fav]')) marcarAberturaTela();
  });
  document.addEventListener('keydown', e => {
    const ab = e.target.closest?.('[data-aba-topo]'); if (!ab || e.target.closest('[data-fechar-aba]')) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirTela(ab.dataset.abaTopo); }
  });
  // Subabas e botões dentro das telas trocam a tela sem passar pelo menu: depois de cada clique, a aba do topo confere.
  document.addEventListener('click', () => setTimeout(sincronizarAbasTopo));
}
