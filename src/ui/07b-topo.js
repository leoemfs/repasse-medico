/* ---------- Topo padronizado (23/12/2026; prévia aprovada em docs/prototipos/topo-padronizado-v3.png) ----------
 * Título à esquerda · aviso de sincronização no meio · operador e competência à direita · telas abertas embaixo.
 * A barra de sincronização continua dentro da tela (os módulos de sincronização não mudam); o CSS a coloca no meio
 * da linha do título, usando as medidas calculadas aqui. Minimizada numa linha, com o botão principal sempre à vista;
 * ▾ (clique na barra) abre os detalhes por cima da tela. Sem espaço (janela estreita), a barra volta para baixo das abas. */
function medirTopo() {
  const main = document.querySelector('.main'), topo = main?.querySelector('.topo'); if (!topo) return;
  const tit = topo.firstElementChild, dir = topo.querySelector('.topo-dir'); if (!tit || !dir) return;
  const esq = tit.offsetLeft + tit.offsetWidth + 16, dirX = main.clientWidth - dir.offsetLeft + 16;
  const meio = main.clientWidth - esq - dirX, umaLinha = Math.abs(tit.offsetTop - dir.offsetTop) < 30;
  main.classList.toggle('topo-estreito', meio < 300 || !umaLinha);
  main.style.setProperty('--topo-esq', esq + 'px');
  main.style.setProperty('--topo-dir', dirX + 'px');
  main.style.setProperty('--topo-y', Math.round(topo.offsetTop + Math.max(0, (topo.offsetHeight - 38) / 2)) + 'px');
}
(() => {
  const iniciar = () => {
    const topo = document.querySelector('.main .topo'); if (!topo) return;
    if (window.ResizeObserver) { const ro = new ResizeObserver(medirTopo); ro.observe(topo); for (const f of topo.children) ro.observe(f); }
    window.addEventListener('resize', medirTopo); medirTopo();
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', iniciar) : iniciar();
  // Clique na barra (fora dos botões e links) abre ou fecha os detalhes; clique fora fecha.
  document.addEventListener('click', e => {
    const b = e.target.closest('.sy-barra');
    document.querySelectorAll('.sy-barra.aberta').forEach(x => { if (x !== b) x.classList.remove('aberta'); });
    if (!b || e.target.closest('button,a,input,select,label')) return;
    b.classList.toggle('aberta');
  });
})();
