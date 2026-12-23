/* ============================================================
 * Guia de uso: TELA (pedido de 23/12/2026; prévia aprovada: docs/prototipos/guia-de-uso-v1.png).
 * Índice com busca à esquerda e a seção escolhida à direita. O texto vem de GUIA (90-guia-conteudo.js).
 * ============================================================ */
const GU = { sec: 'mes-6-passos', busca: '' };
const guiaTxt = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const guiaTextoSecao = s => norm([s.titulo, s.resumo, ...(s.passos || []).flat(), ...(s.subabas || []).flat(), ...(s.significados || []).map(x => x[0] + ' ' + x[2]), ...(s.cuidados || []), ...(s.perguntas || []).flat()].join(' '));
function guiaSecoesFiltradas() {
  const q = norm(GU.busca.trim()); if (!q) return GUIA;
  const termos = q.split(/\s+/);
  return GUIA.filter(s => { const t = guiaTextoSecao(s); return termos.every(x => t.includes(x)); });
}
function guiaIndice(lista) {
  const ids = new Set(lista.map(s => s.id));
  return GUIA_GRUPOS.map(([g, nome]) => {
    const itens = GUIA.filter(s => s.grupo === g && ids.has(s.id)); if (!itens.length) return '';
    return `<h3 class="gu-grupo">${esc(nome)}</h3><div class="gu-lista">${itens.map((s, i) => `<button type="button" class="gu-item${s.id === GU.sec ? ' on' : ''}" data-gusec="${s.id}"${s.id === GU.sec ? ' aria-current="true"' : ''}>${g === 'comece' ? `${GUIA.filter(x => x.grupo === 'comece').indexOf(s) + 1}. ` : ''}${esc(s.titulo)}</button>`).join('')}</div>`;
  }).join('') || '<p class="small muted">Nada encontrado. Tente outra palavra.</p>';
}
function guiaSecao(s) {
  const grupo = (GUIA_GRUPOS.find(g => g[0] === s.grupo) || [])[1] || '';
  const cab = `<div class="card gu-cab"><span class="eyebrow">${esc(grupo.toUpperCase())}</span><h2>${esc(s.titulo)}</h2><p class="gu-resumo">${guiaTxt(s.resumo)}</p>
    <div class="gu-acoes">${s.pag ? `<button type="button" data-guabrir="${s.pag}">Abrir ${esc(PAGINAS[s.pag] || s.titulo)} →</button>` : ''}${s.tempo ? `<span class="chip">${esc(s.tempo)}</span>` : ''}<span class="chip">Atualizado na v${esc(GUIA_ATUALIZADO_EM)}</span></div></div>`;
  const passos = s.passos?.length ? `<div class="card"><h2>Passo a passo</h2><ol class="passos">${s.passos.map(([t, d]) => `<li><div><b>${guiaTxt(t)}</b><br><span class="muted">${guiaTxt(d)}</span></div></li>`).join('')}</ol></div>` : '';
  const sub = s.subabas?.length ? `<div class="card"><h2>${s.id === 'glossario' ? 'Termos' : 'Subabas'}</h2>${s.subabas.map(([t, d]) => `<p class="gu-def"><b>${guiaTxt(t)}</b>: ${guiaTxt(d)}</p>`).join('')}</div>` : '';
  const sig = s.significados?.length ? `<div class="card"><h2>O que significa</h2>${s.significados.map(([t, cor, d]) => `<p class="gu-def"><span class="badge" style="background:var(${cor});color:var(--s-t)">${esc(t)}</span> ${guiaTxt(d)}</p>`).join('')}</div>` : '';
  const duas = sub && sig ? `<div class="gu-duas">${sub}${sig}</div>` : sub + sig;
  const faq = s.perguntas?.length ? `<div class="card"><h2>Perguntas</h2>${s.perguntas.map(([p, r]) => `<details class="gu-faq"><summary>${guiaTxt(p)}</summary><p>${guiaTxt(r)}</p></details>`).join('')}</div>` : '';
  const cui = s.cuidados?.length ? `<div class="card gu-cuidados"><h2>⚠ Cuidados</h2>${s.cuidados.map(c => `<p>${guiaTxt(c)}</p>`).join('')}</div>` : '';
  return cab + passos + duas + faq + cui;
}
RENDER.guia = () => {
  const pg = $('pag-guia');
  const lista = guiaSecoesFiltradas();
  if (!GUIA.some(s => s.id === GU.sec)) GU.sec = GUIA[0].id;
  if (lista.length && !lista.some(s => s.id === GU.sec)) GU.sec = lista[0].id;
  const atual = GUIA.find(s => s.id === GU.sec);
  pg.innerHTML = `<div class="gu-grade"><nav class="card gu-indice" aria-label="Índice do guia">
      <input type="search" id="guBusca" placeholder="Buscar no guia (ex.: aceite, TUSS, NF)" aria-label="Buscar no guia" value="${esc(GU.busca)}">
      <div id="guIndice">${guiaIndice(lista)}</div></nav>
    <div id="guSecao">${lista.length ? guiaSecao(atual) : ''}</div></div>`;
  const ligar = () => {
    pg.querySelectorAll('[data-gusec]').forEach(b => b.onclick = () => { GU.sec = b.dataset.gusec; $('guIndice').innerHTML = guiaIndice(guiaSecoesFiltradas()); $('guSecao').innerHTML = guiaSecao(GUIA.find(s => s.id === GU.sec)); ligar(); window.scrollTo(0, 0); });
    pg.querySelectorAll('[data-guabrir]').forEach(b => b.onclick = () => { location.hash = b.dataset.guabrir; });
  };
  $('guBusca').oninput = e => {
    GU.busca = e.target.value; const l = guiaSecoesFiltradas();
    if (l.length && !l.some(s => s.id === GU.sec)) GU.sec = l[0].id;
    $('guIndice').innerHTML = guiaIndice(l); $('guSecao').innerHTML = l.length ? guiaSecao(GUIA.find(s => s.id === GU.sec)) : ''; ligar();
  };
  ligar();
};
// Para test/guia.mjs: o que o teste confere contra o menu e as subabas do código.
window.__GUIA = () => ({ GUIA, SUBNAV, SUBS_BASES, ABAS_CONFIG, abasEq, norm });
