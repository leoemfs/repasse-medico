/* ---------- Busca geral (Ctrl+K) — item 10 da lista de 23/12/2026; prévia aprovada (docs/prototipos/melhorias-23-12-v1.png) ----------
 * Janela por cima da tela (padrão de telas: janela). Procura em telas, prestadores, pacientes da conferência aberta,
 * NCs da competência e equivalências TUSS, e leva direto para o lugar certo. Só leitura: não muda nenhum dado.
 * ↑↓ escolhe · Enter abre · Esc fecha. Abre também pelo botão «Buscar» no topo. */
const BG = { aberta: false, sel: 0, itens: [] };
const MAX_BG = 6;   // resultados por grupo

function resultadosBuscaGeral(q0) {
  const q = norm(q0 || ''); if (q.length < 2) return [];
  const tem = (...t) => norm(t.filter(Boolean).join(' ')).includes(q), out = [];
  const add = (grupo, l) => l.slice(0, MAX_BG).forEach(x => out.push({ grupo, ...x }));
  // Telas do menu
  if (typeof TELAS !== 'undefined') add('Telas', Object.entries(TELAS).filter(([, t]) => tem(t)).map(([k, t]) => ({ titulo: t, sub: 'abrir a tela', ir: () => abrirTela(k) })));
  // Prestadores (cadastro de Bases) → Conferência com o relatório do prestador escolhido; NCs dele
  add('Prestadores', (S.cfg?.prestadores || []).filter(p => tem(p.cod, p.nomeMV, ...(p.aliases || []))).map(p => ({
    titulo: `${p.cod} - ${p.nomeMV || ''}`, sub: [p.regras?.v3 ? 'Curitiba (V3)' : p.regras?.faixaUSG ? 'USG' : '', p.regras?.participaIMG ? 'IMG' : ''].filter(Boolean).join(' · ') || 'prestador',
    ir: () => { CU.sub = 'conferir'; CU.abrir = { cod: String(p.cod), unidade: '' }; if (location.hash === '#conferencia') RENDER.conferencia(); else location.hash = 'conferencia'; } })));
  // Pacientes da conferência aberta → filtra a tabela
  if (S.conf?.res?.linhas) {
    const vistos = new Set(), l = [];
    for (const x of S.conf.res.linhas) {
      const pac = x.r?.paciente || x.l?.paciente || '', at = x.r?.atendimento || '';
      if (!pac || vistos.has(pac) || !tem(pac, at)) continue; vistos.add(pac);
      l.push({ titulo: pac, sub: `${at ? `atend. ${at} · ` : ''}${x.r?.procDesc || x.l?.titulo || ''} · conferência de ${S.conf.ctx?.relatorio?.cab?.prestadorNome || ''}`,
        ir: () => { Object.assign(S.conf, { busca: pac, aba: 'previa', soFalta: false }); CU.sub = 'conferir'; if (location.hash === '#conferencia') RENDER.conferencia(); else location.hash = 'conferencia'; } });
    }
    add('Pacientes da conferência aberta', l);
  }
  // NCs da competência → abre a NC
  add('Não conformidades', (S.nc?.itens || []).filter(x => x.competencia === S.comp && !x.anonimizada && tem(x.paciente, x.idAtendimento, x.titulo, x.tituloEstudo, x.medico))
    .map(x => ({ titulo: `${x.paciente || x.idAtendimento || x.titulo}`, sub: `${NATUREZA_NC[x.natureza]?.nome || ''} · ${SITUACAO_NC[x.situacao] || ''}${x.unidade ? ` · ${x.unidade}` : ''}`,
      ir: () => { if (location.hash !== '#nc') location.hash = 'nc'; setTimeout(() => editarNC(x), 50); } })));
  // Equivalências TUSS → Base de equivalências já filtrada
  add('Equivalências TUSS', (S.eq?.itens || []).filter(e => tem(e.codigo, e.descMV, e.titulo)).map(e => ({ titulo: `${e.codigo} · ${e.descMV || ''}`, sub: `${e.titulo || ''} · ${e.status}`,
    ir: () => { FE.busca = e.codigo; FE.status = '*'; abrirTela('equivalencias/base'); } })));
  return out;
}

function abrirBuscaGeral() {
  if (BG.aberta) return $('bgEntrada')?.focus();
  BG.aberta = true; BG.sel = 0; BG.itens = [];
  document.body.insertAdjacentHTML('beforeend', `<div class="bg-veu" id="bgVeu"><div class="bg-janela" role="dialog" aria-modal="true" aria-label="Busca geral">
    <input type="search" id="bgEntrada" autocomplete="off" spellcheck="false" placeholder="Buscar prestador, paciente, NC, código TUSS ou tela…" aria-label="Buscar">
    <div class="bg-lista" id="bgLista" role="listbox"></div>
    <div class="bg-pe small muted">Procura em telas, prestadores, pacientes da conferência aberta, NCs da competência e equivalências. ↑↓ escolhe · Enter abre · Esc fecha</div></div></div>`);
  const ent = $('bgEntrada');
  ent.oninput = () => { BG.sel = 0; desenharBuscaGeral(); };
  ent.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = BG.itens.length; if (n) { BG.sel = (BG.sel + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; desenharBuscaGeral(); } }
    else if (e.key === 'Enter') { e.preventDefault(); escolherBuscaGeral(BG.sel); }
    else if (e.key === 'Escape') { e.preventDefault(); fecharBuscaGeral(); }
  };
  $('bgVeu').onclick = e => { const it = e.target.closest('[data-bg]'); if (it) return escolherBuscaGeral(+it.dataset.bg); if (e.target.id === 'bgVeu') fecharBuscaGeral(); };
  desenharBuscaGeral(); ent.focus();
}
function desenharBuscaGeral() {
  const q = $('bgEntrada')?.value || '', l = BG.itens = resultadosBuscaGeral(q), el = $('bgLista'); if (!el) return;
  if (q.trim().length < 2) { el.innerHTML = '<p class="small muted bg-vazio">Digite pelo menos 2 letras.</p>'; return; }
  if (!l.length) { el.innerHTML = `<p class="small muted bg-vazio">Nada encontrado para «${esc(q)}».</p>`; return; }
  let g = '';
  el.innerHTML = l.map((x, i) => `${x.grupo !== g ? `<div class="bg-grupo">${esc(g = x.grupo)}</div>` : ''}<div class="bg-item${i === BG.sel ? ' on' : ''}" data-bg="${i}" role="option"${i === BG.sel ? ' aria-selected="true"' : ''}><b>${esc(x.titulo)}</b> <span class="small muted">${esc(x.sub || '')}</span></div>`).join('');
  el.querySelector('.bg-item.on')?.scrollIntoView({ block: 'nearest' });
}
function escolherBuscaGeral(i) { const x = BG.itens[i]; if (!x) return; fecharBuscaGeral(); x.ir(); }
function fecharBuscaGeral() { BG.aberta = false; $('bgVeu')?.remove(); }

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); abrirBuscaGeral(); }
});
document.addEventListener('click', e => { if (e.target.closest('#btnBuscaGeral')) abrirBuscaGeral(); });
