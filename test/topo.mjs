// Topo padronizado (23/12/2026; prévia docs/prototipos/topo-padronizado-v3.png): título à esquerda, aviso de sincronização
// no meio da linha do título (uma linha, botão principal à vista, abre ao clicar), operador e competência à direita,
// busca e estado «Pronto» na barra lateral (sem rolagem horizontal), Etapas do mês com abas. Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const b = await chromium.launch(), erros = [];
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
await p.clock.install({ time: new Date('2026-12-20T10:00:00') });
p.on('pageerror', e => erros.push(e.message));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
ok(await p.evaluate(() => !!document.querySelector('.sidebar #btnBuscaGeral') && !document.querySelector('.topo #btnBuscaGeral')), 'a busca fica no alto da barra lateral, não no topo da tela');
ok(await p.evaluate(() => !!document.querySelector('.side-note #stInit') && !document.querySelector('.topo #stInit')), 'o estado «Pronto» fica no pé da barra lateral');
ok(await p.evaluate(() => { const d = document.querySelector('.topo-dir'); return d.firstElementChild.id === 'operadorTopo' && d.lastElementChild.id === 'compGlobal'; }), 'operador antes da competência, competência no canto direito');
for (const h of ['#conferencia', '#fluxo', '#equivalencias']) {
  await p.goto(html + h); await p.waitForSelector('.pag:not([hidden]) .sy-barra'); await p.waitForTimeout(200);
  const r = await p.evaluate(() => { const bar = document.querySelector('.pag:not([hidden]) .sy-barra').getBoundingClientRect(), tit = document.querySelector('.topo').firstElementChild.getBoundingClientRect(), dir = document.querySelector('.topo-dir').getBoundingClientRect(), abas = document.getElementById('abasTopo').getBoundingClientRect();
    return { meio: bar.left >= tit.right && bar.right <= dir.left, linha: bar.bottom <= abas.top + 1, alt: bar.height }; });
  ok(r.meio && r.linha && r.alt <= 40, `${h}: aviso no meio da linha do título, acima das abas, numa linha (${JSON.stringify(r)})`);
}
await p.goto(html + '#fluxo'); await p.waitForSelector('.fx-abas');
ok(await p.evaluate(() => [...document.querySelectorAll('.fx-abas [role=tab]')].map(x => x.textContent).join('|')) === 'Acompanhamento|Quem faz o quê|Retrospectiva|Modelo e prazos', 'Etapas do mês tem as 4 abas (sem a linha «Também:»)');
await p.click('.fx-abas [data-sub="retro"]'); ok(await p.waitForSelector('.fx-abas .on[data-sub="retro"]', { timeout: 5000 }).then(() => true, () => false), 'clicar numa aba troca o conteúdo e marca a aba');
await p.click('.fx-abas [data-sub="acomp"]'); await p.waitForSelector('#fxSync');
const alt0 = await p.evaluate(() => document.getElementById('fxSync').getBoundingClientRect().height);
await p.click('#fxSync b'); const alt1 = await p.evaluate(() => document.getElementById('fxSync').getBoundingClientRect().height);
ok(alt1 > alt0 && await p.evaluate(() => document.getElementById('fxSync').classList.contains('aberta')), `clicar no aviso abre os detalhes por cima (${alt0} → ${alt1} px)`);
await p.mouse.click(900, 600); ok(await p.evaluate(() => !document.querySelector('.sy-barra.aberta')), 'clicar fora fecha os detalhes');
ok(await p.evaluate(() => { const s = document.querySelector('.sidebar'); return s.scrollWidth <= s.clientWidth; }), 'barra lateral sem rolagem horizontal');
await p.setViewportSize({ width: 900, height: 900 }); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.querySelector('.main').classList.contains('topo-estreito') && getComputedStyle(document.getElementById('fxSync')).position === 'static'), 'em janela estreita, o aviso volta para baixo das abas');
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await b.close();
