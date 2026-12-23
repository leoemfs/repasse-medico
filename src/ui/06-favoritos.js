/* ---------- Favoritos no menu lateral (v3.0.0-alpha.96; prévia aprovada em 23/12/2026: docs/prototipos/favoritos-menu/) ----------
 * Abaixo do menu, uma divisória e o grupo «Favoritos», que abre e fecha. O «+» mostra as telas do menu para marcar;
 * cada atalho abre direto a tela. Só tela: não mexe no motor. Os favoritos são de cada pessoa e ficam neste navegador
 * (não entram na pasta compartilhada nem no backup). */
const CHAVE_FAV = 'rm2.favoritos', CHAVE_FAV_ABERTO = 'rm2.favoritosAberto';
const ICONE_FAV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>';

// Catálogo (v3.0.0-alpha.100, menu como no MV): as telas do menu. Área com várias telas vira um rótulo (não marcável);
// área de uma tela só (Início, NCs, Configurações, Guia) é marcável direto.
function catalogoFav() {
  const l = [];
  document.querySelectorAll('#navPrincipal a[data-pag]').forEach(a => {
    const area = a.dataset.pag, nome = a.querySelector('.rot')?.textContent.trim() || area;
    const telas = typeof AREAS_MENU !== 'undefined' ? AREAS_MENU[area] : null;
    if (!telas) { l.push({ id: area, t: TELAS?.[area] || nome, pai: '' }); return; }
    l.push({ id: '', t: nome, pai: '', rotulo: true });
    for (const k of telas) l.push({ id: k, t: TELAS[k], pai: nome });
  });
  return l;
}
// Favoritos salvos antes da alpha.100 guardavam a rota (e a subaba do Fechamento): viram a tela equivalente, sem perder nenhum.
function migrarFavorito(x) {
  if (!x || !x.id) return null;
  let id = String(x.id);
  if (typeof TELAS === 'undefined') return x;
  if (!TELAS[id]) id = (typeof AREAS_MENU !== 'undefined' && AREAS_MENU[id]?.[0]) || (x.h && x.f ? `${x.h}/${x.f}` : x.h) || id;
  if (!TELAS[id]) return null;
  const area = areaDaTela(id), rot = AREAS_MENU[area] ? document.querySelector(`#navPrincipal a[data-pag="${area}"] .rot`)?.textContent.trim() || '' : '';
  return { id, t: TELAS[id], pai: rot };
}
function lerFavoritos() {
  const v = lerLocal(CHAVE_FAV); if (!Array.isArray(v)) return [];
  const l = [], vistos = new Set();
  for (const x of v) { const m = migrarFavorito(x); if (m && !vistos.has(m.id)) { vistos.add(m.id); l.push(m); } }
  if (JSON.stringify(l) !== JSON.stringify(v)) gravarLocal(CHAVE_FAV, l);   // grava já no formato novo
  return l;
}

function desenharFavoritos() {
  const el = $('favs'); if (!el) return;
  const favs = lerFavoritos(), aberto = lerLocal(CHAVE_FAV_ABERTO) !== false;
  el.classList.toggle('fechado', !aberto);
  el.innerHTML = `<div class="fav-cab"><button type="button" class="fav-tog" id="favTog" aria-expanded="${aberto}" title="${aberto ? 'Recolher' : 'Mostrar'} favoritos"><span class="fav-seta" aria-hidden="true">▾</span> Favoritos</button>
    <button type="button" class="fav-add" id="favAdd" aria-label="Escolher favoritos" title="Escolher favoritos">+</button></div>
    <div class="fav-lista">${favs.length ? favs.map((x, i) => {
      const nome = x.pai ? `${x.t} · ${x.pai}` : x.t;
      return `<a href="#${esc(rotaDaTela(x.id))}" class="fav-it" data-fav="${i}" aria-label="${esc(nome)}">${ICONE_FAV}<span class="rot"><b>${esc(x.t)}</b>${x.pai ? `<small>${esc(x.pai)}</small>` : ''}</span><span class="dica" aria-hidden="true">${esc(nome)}</span></a>`;
    }).join('') : '<p class="fav-vazio">Clique em <b>+</b> para escolher atalhos.</p>'}</div>`;
  $('favTog').onclick = () => { gravarLocal(CHAVE_FAV_ABERTO, !aberto); desenharFavoritos(); };
  $('favAdd').onclick = e => { e.stopPropagation(); abrirEscolhaFavoritos(); };
}

// Abre a tela do atalho numa aba do topo (escolhe a subaba antes, como o subitem do menu).
document.addEventListener('click', e => {
  const a = e.target.closest('#favs [data-fav]'); if (!a) return;
  const x = lerFavoritos()[+a.dataset.fav]; if (!x) return;
  e.preventDefault(); abrirTela(x.id);
});

function fecharEscolhaFavoritos() { $('favEscolha')?.remove(); document.removeEventListener('keydown', escFav, true); document.removeEventListener('click', foraFav, true); }
const escFav = e => { if (e.key === 'Escape') { e.stopPropagation(); fecharEscolhaFavoritos(); $('favAdd')?.focus(); } };
const foraFav = e => { if (!e.target.closest('#favEscolha,#favAdd')) fecharEscolhaFavoritos(); };
function abrirEscolhaFavoritos() {
  if ($('favEscolha')) { fecharEscolhaFavoritos(); return; }
  const cat = catalogoFav(), marcados = new Set(lerFavoritos().map(x => x.id));
  const pk = document.createElement('div');
  pk.id = 'favEscolha'; pk.className = 'fav-escolha'; pk.setAttribute('role', 'dialog'); pk.setAttribute('aria-label', 'Escolher favoritos');
  pk.innerHTML = `<div class="fav-esc-cab"><b>Escolher favoritos</b><small>Marque as telas que quer como atalho</small></div>
    <div class="fav-esc-lista">${cat.map((x, i) => x.rotulo ? `<div class="fav-esc-linha fav-esc-area">${esc(x.t)}</div>` : `<label class="fav-esc-linha${x.pai ? ' sub' : ''}"><input type="checkbox" data-i="${i}"${marcados.has(x.id) ? ' checked' : ''}><span>${esc(x.t)}</span></label>`).join('')}</div>
    <div class="fav-esc-pe"><button type="button" class="sec" id="favCancelar">Cancelar</button><button type="button" id="favSalvar">Salvar</button></div>`;
  document.body.appendChild(pk);
  // Ao lado do «+», sem sair da janela.
  const r = $('favAdd').getBoundingClientRect(), alt = pk.offsetHeight;
  pk.style.left = Math.round(r.right + 12) + 'px';
  pk.style.top = Math.round(Math.max(8, Math.min(r.top - 20, innerHeight - alt - 8))) + 'px';
  $('favCancelar').onclick = fecharEscolhaFavoritos;
  $('favSalvar').onclick = () => {
    const l = [...pk.querySelectorAll('input:checked')].map(c => { const { id, t, pai } = cat[+c.dataset.i]; return { id, t, pai }; });
    gravarLocal(CHAVE_FAV, l); gravarLocal(CHAVE_FAV_ABERTO, true);
    fecharEscolhaFavoritos(); desenharFavoritos();
  };
  pk.querySelector('input')?.focus();
  document.addEventListener('keydown', escFav, true);
  setTimeout(() => document.addEventListener('click', foraFav, true));
}
