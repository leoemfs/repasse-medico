// Item 16 da lista de 23/12/2026 — Conferência › Produção por pessoa: aceites (última rodada de cada relatório),
// decisões por tipo, observações, rodadas e NCs por pessoa, e a tela no menu. Dados fictícios.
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
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Leo')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => window.__RM);
const r = await p.evaluate(() => {
  const { t } = window.__RM, R = (id, op, pr, em, aceite) => ({ id, tipo: 'conferencia', prestadorCod: pr, unidadeCod: '1', chaveCompetencia: '2026-11', em, operador: op, ...(aceite ? { aceite: { por: aceite } } : {}) });
  const partes = { decisoes: [{ por: 'Leo', tipo: 'considerar' }, { por: 'Leo', tipo: 'considerar' }, { por: 'Ana', tipo: 'resolvido' }], observacoes: [{ por: 'Ana' }],
    rodadas: [R('a', 'Leo', '1', '2026-11-10T10:00', 'Leo'), R('b', 'Ana', '1', '2026-11-11T10:00'), R('c', 'Ana', '2', '2026-11-11T10:00', 'Ana'), R('d', 'Leo', '3', '2026-11-12T10:00', 'Leo')] };
  return t.producaoPorPessoa(partes, [{ criadaPor: 'Ana' }, { criadaPor: 'Leo' }, { criadaPor: 'Ana' }]);
});
const leo = r.pessoas.find(x => x.quem === 'Leo'), ana = r.pessoas.find(x => x.quem === 'Ana');
ok(leo.aceites === 1 && ana.aceites === 1, `aceite conta só a última rodada de cada relatório (Leo ${leo.aceites}, Ana ${ana.aceites})`);
ok(leo.decisoes === 2 && leo.porTipo.considerar === 2 && ana.decisoes === 1 && ana.observacoes === 1, 'decisões por tipo e observações por pessoa');
ok(leo.rodadas === 2 && ana.rodadas === 2 && ana.ncs === 2 && leo.ncs === 1 && leo.parteAceites === 50, 'rodadas, NCs e a parte de cada um nos aceites');
await p.click('.nav a[data-pag="conferencia"]').catch(() => {});
const temMenu = await p.evaluate(() => !!document.querySelector('#navPrincipal a.nav-sub[data-tela="conferencia/pessoas"]'));
ok(temMenu, 'a tela «Produção por pessoa» está no menu da Conferência');
await p.evaluate(async () => { const { S, t } = window.__RM, r = { id: 'x', tipo: 'conferencia', prestadorCod: '1', unidadeCod: '1', chaveCompetencia: S.comp, em: '2026-11-10T10:00', operador: 'Leo', aceite: { por: 'Leo' } }; S.rodadas = [r]; await t.dbGravar(r); });
await p.click('#navPrincipal a.nav-sub[data-tela="conferencia/pessoas"]'); await p.waitForTimeout(500);
const tela = await p.evaluate(() => ({ t: document.getElementById('titulo').textContent, c: document.querySelector('#pag-conferencia .grid2 .card h3')?.textContent || '' }));
ok(tela.t === 'Produção por pessoa' && /Leo/.test(tela.c), `a tela abre com o cartão de cada pessoa (${JSON.stringify(tela)})`);
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
