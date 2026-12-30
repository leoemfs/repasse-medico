// Indicadores de NC mais completos e rastreáveis (pedido de 30/12/2026; prévia aprovada: docs/prototipos/indicadores-nc-v1.png).
// Números do mês, tempos em dias úteis, comparação com o mês anterior, por unidade/prestador/origem e clique na barra filtrando a tabela. Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
await p.clock.install({ time: new Date('2026-11-27T10:00:00') });
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste NC')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
const r = await p.evaluate(() => { const { S, t } = window.__RM;
  const nc = (paciente, natureza, extra = {}) => ({ categoria: 'convenio', natureza, competencia: '2026-11', paciente, idAtendimento: '9' + paciente.length, data: '2026-10-09', titulo: 'USG TIREOIDE', unidade: 'Unidade Alfa', responsavel: 'Faturista A', ...extra });
  t.registrarNCs(S.nc, [nc('ANTIGO UM', 'nao-lancado', { competencia: '2026-10' }), nc('ANTIGO DOIS', 'conta-aberta', { competencia: '2026-10' })], 'Teste NC');
  t.registrarNCs(S.nc, [nc('CARLOS DIAS', 'nao-lancado'), nc('ANA ROCHA', 'nao-lancado', { unidade: 'Unidade Beta' }), nc('BRUNA LIMA', 'conta-aberta', { origem: { tipo: 'importada' } }),
    nc('DIEGO REIS', 'nao-lancado', { origem: { tipo: 'conferencia', relatorio: '2210 - DR FICTICIO · USG' } })], 'Teste NC');
  const it = S.nc.itens.filter(x => x.competencia === '2026-11'), por = n => it.find(x => x.paciente === n);
  for (const x of it) x.criadaEm = '2026-11-02T12:00:00.000Z';   // segunda-feira
  por('CARLOS DIAS').criadaEm = '2026-11-03T12:00:00.000Z';
  t.mudarSituacaoNC(por('ANA ROCHA'), 'enviada', 'Teste NC', '2026-11-04');      // 2 dias úteis
  t.mudarSituacaoNC(por('BRUNA LIMA'), 'enviada', 'Teste NC', '2026-11-06');     // 4 dias úteis
  t.mudarSituacaoNC(por('BRUNA LIMA'), 'regularizada', 'Teste NC', '2026-11-09'); // 5 dias úteis
  const ind = t.indicadoresNC(it, { anteriores: S.nc.itens.filter(x => x.competencia === '2026-10'), hoje: new Date('2026-11-27T10:00:00') });
  window.__RM.irPara('nc');
  return { nc: ind.nc, pct: ind.pctResolvidas, envio: ind.diasEnvio, regul: ind.diasRegularizar, antigas: ind.abertasAntigas, totAnt: ind.totalAnterior,
    nat: ind.porNatureza.map(x => `${x[2]}:${x[1]}:${x[3]}`).join(' '), origem: ind.porOrigem.map(x => `${x[2]}:${x[1]}`).join(' '), prest: ind.porPrestador.map(x => `${x[0]}:${x[1]}`).join(' ') };
});
ok(r.nc === 4 && r.totAnt === 2, `NCs do mês e do mês anterior (${r.nc} / ${r.totAnt})`);
ok(r.pct === 25, `resolvidas: 1 de 4 = 25% (${r.pct})`);
ok(r.envio === 3 && r.regul === 5, `tempos médios em dias úteis: envio 3, regularizar 5 (${r.envio} / ${r.regul})`);
ok(r.antigas === 2, `abertas há mais de 10 dias úteis: 2 (${r.antigas})`);
ok(r.nat === 'nao-lancado:3:2 conta-aberta:1:0', `natureza com a diferença para o mês anterior (${r.nat})`);
ok(r.origem.includes('importada:1') && r.origem.includes('conferencia:1') && r.origem.includes('manual:2'), `de onde veio (${r.origem})`);
ok(r.prest === '2210 - DR FICTICIO:1', `prestador pelo relatório de origem (${r.prest})`);
await p.waitForSelector('.nc-esteira'); await p.click('#ncIndicadores summary'); await p.waitForTimeout(150);
const kpis = await p.$$eval('.nc-ind-kpis > div', ds => ds.map(d => d.textContent.replace(/\s+/g, ' ').trim()));
ok(kpis.length === 5 && /NCs no mês\s*4\s*▲ 2/.test(kpis[0]) && /Resolvidas\s*25%/.test(kpis[2]), `5 números do mês na tela (${kpis.join(' | ')})`);
ok(await p.locator('#ncTab tbody tr[data-i]').count() === 4, 'tabela com as 4 NCs');
await p.click('[data-ind-f="unidade"][data-ind-v="Unidade Beta"]'); await p.waitForTimeout(200);
ok(await p.locator('#ncTab tbody tr[data-i]').count() === 1 && await p.locator('.nc-ind-filtro').count() === 1, 'clicar na barra «Unidade Beta» mostra só a NC dela');
ok(await p.locator('#ncIndicadores[open]').count() === 1, 'os indicadores continuam abertos depois do clique');
await p.click('[data-ind-f="origem"][data-ind-v="importada"]'); await p.waitForTimeout(200);
ok(await p.locator('#ncTab tbody tr[data-i]').count() === 1 && await p.$eval('#ncTab tbody tr[data-i]', tr => tr.textContent.includes('BRUNA')), 'trocar para «Planilha importada» troca o filtro (não soma)');
await p.click('#ncIndLimpar'); await p.waitForTimeout(200);
ok(await p.locator('#ncTab tbody tr[data-i]').count() === 4 && await p.locator('.nc-ind-filtro').count() === 0, '«Limpar filtro» volta às 4 NCs');
await p.click('[data-ind-f="prest"][data-ind-v="2210"]'); await p.waitForTimeout(200);
ok(await p.locator('#ncTab tbody tr[data-i]').count() === 1 && await p.locator('#ncTirarPrest').count() === 1, 'barra do prestador filtra pelo prestador');
ok(!erros.length, `sem erros no console (${erros.join(' | ')})`);
await b.close();
