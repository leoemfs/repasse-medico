// Item 10 da lista de 23/12/2026 — Busca geral (Ctrl+K): janela por cima da tela, resultados por grupo (telas, prestadores,
// NCs, equivalências), ↑↓ e Enter para abrir, Esc fecha, botão no topo. Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const b = await chromium.launch(), erros = [];
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const p = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
await p.clock.install({ time: new Date('2026-11-20T10:00:00') });
p.on('pageerror', e => erros.push(e.message));
await p.goto(html + '#inicio'); await p.waitForFunction(() => window.__RM);
await p.evaluate(() => { const { S, t } = window.__RM;
  S.cfg.prestadores.push({ cod: '7771', nomeMV: 'CARLOS SILVEIRA TESTE', aliases: [], regras: { faixaUSG: 'geral', participaIMG: false, v3: false } });
  S.nc.itens.push({ id: 'ncB', competencia: S.comp, categoria: 'convenio', natureza: 'nao-lancado', situacao: 'aberta', paciente: 'MARIA SILVEIRA', unidade: 'U1', origem: { tipo: 'manual' }, historico: [] });
  S.eq.itens.push(t.novaRelacao({ codigo: '40901999', titulo: 'USG SILVEIRA TESTE', descMV: 'US TESTE' })); });
const grupos = await p.evaluate(() => [...new Set(window.__RM.t.resultadosBuscaGeral('silveira').map(x => x.grupo))].join());
ok(/Prestadores/.test(grupos) && /Não conformidades/.test(grupos) && /Equivalências TUSS/.test(grupos), `acha prestador, NC e equivalência pelo mesmo texto (${grupos})`);
ok(await p.evaluate(() => window.__RM.t.resultadosBuscaGeral('s').length === 0), 'com menos de 2 letras, não procura');
await p.keyboard.press('Control+k'); await p.waitForSelector('#bgEntrada');
ok(await p.evaluate(() => document.activeElement?.id === 'bgEntrada'), 'Ctrl+K abre a janela com o cursor na busca');
await p.keyboard.press('Escape'); ok(!(await p.$('#bgVeu')), 'Esc fecha');
await p.click('#btnBuscaGeral'); await p.waitForSelector('#bgEntrada');   // botão no alto da barra lateral (topo padronizado, 23/12/2026)
await p.fill('#bgEntrada', 'base de equiv'); await p.waitForTimeout(100);
ok(await p.textContent('#bgLista .bg-item.on') === 'Base de equivalências abrir a tela', 'botão do topo abre; acha a tela pelo nome');
await p.keyboard.press('Enter'); await p.waitForFunction(() => location.hash === '#equivalencias', null, { timeout: 5000 }).catch(() => {});
ok(await p.evaluate(() => location.hash === '#equivalencias' && !document.getElementById('bgVeu')), 'Enter abre a tela e fecha a janela');
await p.keyboard.press('Control+k'); await p.fill('#bgEntrada', 'maria silveira'); await p.waitForTimeout(100);
await p.keyboard.press('Enter'); await p.waitForSelector('#dlg[open]', { timeout: 5000 }).catch(() => {});
ok(await p.evaluate(() => location.hash === '#nc' && document.getElementById('dlg').open), 'escolher uma NC abre a tela de NCs com a NC aberta');
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
