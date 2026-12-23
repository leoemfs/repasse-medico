/* ---------- Topo padronizado (23/12/2026; prévia aprovada em docs/prototipos/topo-padronizado-v3.png) ----------
 * Título à esquerda · aviso de sincronização no meio · operador e competência à direita · telas abertas embaixo.
 * A barra de sincronização continua dentro da tela (os módulos de sincronização não mudam); o CSS a coloca no meio
 * da linha do título, usando as medidas calculadas aqui. Minimizada numa linha, com o botão principal sempre à vista;
 * ▾ (clique na barra) abre os detalhes por cima da tela. Sem espaço (janela estreita), a barra volta para baixo das abas. */
function medirTopo() {
  const main = document.querySelector('.main'), topo = main?.querySelector('.topo'); if (!topo) return;
  const tit = topo.firstElementChild, dir = topo.querySelector('.topo-dir'); if (!tit || !dir) return;
  const mR = main.getBoundingClientRect(), tR = tit.getBoundingClientRect(), dR = dir.getBoundingClientRect(), oR = topo.getBoundingClientRect();
  const esq = tR.right - mR.left + 16, dirX = mR.right - dR.left + 16;
  const meio = mR.width - esq - dirX, umaLinha = Math.abs(tR.top - dR.top) < 30;
  main.classList.toggle('topo-estreito', meio < 300 || !umaLinha);
  const cs = getComputedStyle(main); main.style.setProperty('--main-pe', cs.paddingLeft); main.style.setProperty('--main-pd', cs.paddingRight);
  // «Mais botões»: o topo inteiro fica preso no alto, e o aviso (que mora dentro da tela) acompanha em posição fixa,
  // com as medidas na janela; «Mais tela»: medidas dentro da área principal, como antes.
  const fixo = document.documentElement.dataset.topo === 'botoes', y = oR.top + Math.max(0, (oR.height - 38) / 2);
  main.style.setProperty('--topo-esq', Math.round(fixo ? mR.left + esq : esq) + 'px');
  main.style.setProperty('--topo-dir', Math.round(fixo ? document.documentElement.clientWidth - mR.right + dirX : dirX) + 'px');
  main.style.setProperty('--topo-y', Math.round(fixo ? y : y - mR.top) + 'px');
  marcarTopoFixo();
}
/* Topo ao rolar a tela (Configurações › Geral › Aparência): «tela» = só as guias ficam presas; «botoes» = o topo inteiro.
 * --topo-fixo-h diz quanto do alto está ocupado, para as faixas presas de cada tela (ex.: abas da Conferência) ficarem logo abaixo. */
const TOPO_ROLAR = { tela: 'Mais tela', botoes: 'Mais botões' };
function aplicarTopoRolar() {
  const v = lerLocal(CHAVES.topoRolar); document.documentElement.dataset.topo = TOPO_ROLAR[v] ? v : 'tela';
  medirTopo();
}
function marcarTopoFixo() {
  const el = document.documentElement, fixo = el.dataset.topo === 'botoes' ? document.getElementById('topoFixo') : document.getElementById('abasTopo');
  if (!fixo) return;
  el.style.setProperty('--topo-fixo-h', (fixo.offsetHeight || 0) + 'px');
  document.querySelectorAll('.topo-colado').forEach(x => { if (x !== fixo) x.classList.remove('topo-colado'); });
  fixo.classList.toggle('topo-colado', window.scrollY > 0 && fixo.getBoundingClientRect().top <= 0.5);
}
(() => {
  const iniciar = () => {
    const topo = document.querySelector('.main .topo'); if (!topo) return;
    if (window.ResizeObserver) { const ro = new ResizeObserver(medirTopo); ro.observe(topo); for (const f of topo.children) ro.observe(f); const ab = document.getElementById('abasTopo'); if (ab) ro.observe(ab); }
    window.addEventListener('resize', medirTopo); medirTopo();
    let pedido = 0;
    window.addEventListener('scroll', () => { if (pedido) return; pedido = requestAnimationFrame(() => { pedido = 0; document.documentElement.dataset.topo === 'botoes' ? medirTopo() : marcarTopoFixo(); }); }, { passive: true });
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
