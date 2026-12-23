/* ---------- Favoritos no menu lateral (v3.0.0-alpha.96; prévia aprovada em 23/12/2026: docs/prototipos/favoritos-menu/) ----------
 * Abaixo do menu, uma divisória e o grupo «Favoritos», que abre e fecha. O «+» mostra as abas e subabas para marcar;
 * cada atalho abre direto a tela. Só tela: não mexe no motor. Os favoritos são de cada pessoa e ficam neste navegador
 * (não entram na pasta compartilhada nem no backup). */
const CHAVE_FAV = 'rm2.favoritos', CHAVE_FAV_ABERTO = 'rm2.favoritosAberto';
const ICONE_FAV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>';

const textoLimpo = a => { const c = a.cloneNode(true); c.querySelectorAll('em,.pill,b,.curto,.dica,svg').forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
// Subabas de uma aba, lidas das mesmas listas que desenham as subabas na tela (assim seguem qualquer mudança nelas).
function subabasFav(pag) {
  if (typeof SUBNAV === 'undefined' || !SUBNAV[pag]) return [];
  if (pag === 'fechamento' && typeof itensSubnavFechamento === 'function') {
    try {
      const t = document.createElement('template'); t.innerHTML = itensSubnavFechamento('');
      const l = [...t.content.querySelectorAll('a[href]')].map(a => ({ h: a.getAttribute('href').slice(1), f: a.dataset.fsub || '', t: textoLimpo(a) }));
      if (l.length) return l;
    } catch (e) { }
  }
  return SUBNAV[pag].map(([k, t]) => ({ h: k, f: '', t }));
}
// Catálogo: cada aba do menu e, abaixo dela, suas subabas.
function catalogoFav() {
  const l = [];
  document.querySelectorAll('#navPrincipal a[data-pag]').forEach(a => {
    const pai = a.querySelector('.rot')?.textContent.trim() || textoLimpo(a), h = a.getAttribute('href').slice(1);
    l.push({ id: h, h, f: '', t: pai, pai: '' });
    for (const s of subabasFav(a.dataset.pag)) l.push({ id: s.h + (s.f ? '/' + s.f : ''), h: s.h, f: s.f, t: s.t, pai });
  });
  return l;
}
const lerFavoritos = () => { const v = lerLocal(CHAVE_FAV); return Array.isArray(v) ? v.filter(x => x && x.id && x.h) : []; };

function desenharFavoritos() {
  const el = $('favs'); if (!el) return;
  const favs = lerFavoritos(), aberto = lerLocal(CHAVE_FAV_ABERTO) !== false;
  el.classList.toggle('fechado', !aberto);
  el.innerHTML = `<div class="fav-cab"><button type="button" class="fav-tog" id="favTog" aria-expanded="${aberto}" title="${aberto ? 'Recolher' : 'Mostrar'} favoritos"><span class="fav-seta" aria-hidden="true">▾</span> Favoritos</button>
    <button type="button" class="fav-add" id="favAdd" aria-label="Escolher favoritos" title="Escolher favoritos">+</button></div>
    <div class="fav-lista">${favs.length ? favs.map((x, i) => {
      const nome = x.pai ? `${x.t} · ${x.pai}` : x.t;
      return `<a href="#${esc(x.h)}" class="fav-it" data-fav="${i}" aria-label="${esc(nome)}">${ICONE_FAV}<span class="rot"><b>${esc(x.t)}</b>${x.pai ? `<small>${esc(x.pai)}</small>` : ''}</span><span class="dica" aria-hidden="true">${esc(nome)}</span></a>`;
    }).join('') : '<p class="fav-vazio">Clique em <b>+</b> para escolher atalhos.</p>'}</div>`;
  $('favTog').onclick = () => { gravarLocal(CHAVE_FAV_ABERTO, !aberto); desenharFavoritos(); };
  $('favAdd').onclick = e => { e.stopPropagation(); abrirEscolhaFavoritos(); };
}

// Abre a tela do atalho; numa subaba do Fechamento, escolhe a subaba antes (como o clique na própria subaba).
document.addEventListener('click', e => {
  const a = e.target.closest('#favs [data-fav]'); if (!a) return;
  const x = lerFavoritos()[+a.dataset.fav]; if (!x) return;
  if (!x.f || typeof FH === 'undefined') return; // aba ou subaba comum: o próprio link (#...) leva à tela
  e.preventDefault(); FH.sub = x.f; FH.fSit = null;
  if (location.hash === '#' + x.h) { RENDER[x.h]?.(); desenharSubnav(x.h); } else location.hash = x.h;
});

function fecharEscolhaFavoritos() { $('favEscolha')?.remove(); document.removeEventListener('keydown', escFav, true); document.removeEventListener('click', foraFav, true); }
const escFav = e => { if (e.key === 'Escape') { e.stopPropagation(); fecharEscolhaFavoritos(); $('favAdd')?.focus(); } };
const foraFav = e => { if (!e.target.closest('#favEscolha,#favAdd')) fecharEscolhaFavoritos(); };
function abrirEscolhaFavoritos() {
  if ($('favEscolha')) { fecharEscolhaFavoritos(); return; }
  const cat = catalogoFav(), marcados = new Set(lerFavoritos().map(x => x.id));
  const pk = document.createElement('div');
  pk.id = 'favEscolha'; pk.className = 'fav-escolha'; pk.setAttribute('role', 'dialog'); pk.setAttribute('aria-label', 'Escolher favoritos');
  pk.innerHTML = `<div class="fav-esc-cab"><b>Escolher favoritos</b><small>Marque as abas e subabas que quer como atalho</small></div>
    <div class="fav-esc-lista">${cat.map((x, i) => `<label class="fav-esc-linha${x.pai ? ' sub' : ''}"><input type="checkbox" data-i="${i}"${marcados.has(x.id) ? ' checked' : ''}><span>${esc(x.t)}</span></label>`).join('')}</div>
    <div class="fav-esc-pe"><button type="button" class="sec" id="favCancelar">Cancelar</button><button type="button" id="favSalvar">Salvar</button></div>`;
  document.body.appendChild(pk);
  // Ao lado do «+», sem sair da janela.
  const r = $('favAdd').getBoundingClientRect(), alt = pk.offsetHeight;
  pk.style.left = Math.round(r.right + 12) + 'px';
  pk.style.top = Math.round(Math.max(8, Math.min(r.top - 20, innerHeight - alt - 8))) + 'px';
  $('favCancelar').onclick = fecharEscolhaFavoritos;
  $('favSalvar').onclick = () => {
    const l = [...pk.querySelectorAll('input:checked')].map(c => { const { id, h, f, t, pai } = cat[+c.dataset.i]; return { id, h, f, t, pai }; });
    gravarLocal(CHAVE_FAV, l); gravarLocal(CHAVE_FAV_ABERTO, true);
    fecharEscolhaFavoritos(); desenharFavoritos();
  };
  pk.querySelector('input')?.focus();
  document.addEventListener('keydown', escFav, true);
  setTimeout(() => document.addEventListener('click', foraFav, true));
}
