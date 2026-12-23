// Item 15 da lista de 23/12/2026 — Fechamento › Resumo do mês: valor de cada prestador × média dos 3 meses anteriores,
// com alerta acima do limite de variação do Fechamento. Dados fictícios.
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
const r = await p.evaluate(() => {
  const { t } = window.__RM, P = (tipo, cod, v) => ({ tipo, cod, nome: 'DR ' + cod, totalGeral: v });
  const atual = { prestadores: [P('usg', '1', 1080), P('usg', '2', 9310), P('img', '3', 2100), P('usg', '4', 500), P('usg', '5', 0)] };
  const ant = [{ prestadores: [P('usg', '1', 1000), P('usg', '2', 5000), P('img', '3', 7600)] }, { prestadores: [P('usg', '1', 1000), P('usg', '2', 4900)] },
    { prestadores: [P('usg', '1', 1000), P('usg', '2', 4950), P('usg', '3', 99999)] }, { prestadores: [P('usg', '1', 1)] }];
  return t.comparacaoMesesAnteriores(atual, ant, 40);
});
const by = c => r.find(x => x.cod === c);
ok(by('1').media === 1000 && by('1').meses === 3 && by('1').variacao === 8 && !by('1').alerta, `média dos 3 meses (o 4º não entra): +8% sem alerta (${JSON.stringify(by('1'))})`);
ok(by('2').alerta && by('2').variacao > 80, `+88% fica em alerta (${by('2').variacao}%)`);
ok(by('3').media === 7600 && by('3').meses === 1 && by('3').alerta, 'compara o mesmo tipo de repasse (IMG com IMG) e só os meses com valor');
ok(by('4').media === null && !by('4').alerta && !by('5'), 'sem meses anteriores: sem alerta; prestador sem valor no mês fica fora');
ok(r[0].alerta && r[1].alerta && !r.at(-1).alerta, 'alertas primeiro');
await p.evaluate(() => window.__RM.irPara('fechamento/indicadores')); await p.waitForTimeout(500);
ok(await p.evaluate(() => !!document.getElementById('fhCompMeses')), 'a seção aparece em Fechamento › Resumo do mês');
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
