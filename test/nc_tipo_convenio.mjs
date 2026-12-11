// 11/12/2026 — Filtro «Convênio e particular» nas NCs e coluna «Conv.»: vale em todas as abas (inclusive na
// correção de prestadores) e usa o tipo cadastrado em Bases → Convênios. Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
await p.clock.install({ time: new Date('2026-11-17T10:00:00') });
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste NC')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
await p.evaluate(() => { const { S, t } = window.__RM;
  S.cfg.convenios = [...(S.cfg.convenios || []), { nome: 'UNIMED LONDRINA', tipo: 'CONVENIO' }, { nome: 'PART CARTAO', tipo: 'PARTICULAR' }, { nome: 'SUS MUNICIPAL', tipo: 'SUS' }];
  const nc = (paciente, convenio, categoria) => ({ categoria, natureza: categoria === 'prestador' ? 'prestador-incorreto' : 'nao-lancado', competencia: '2026-11', paciente, idAtendimento: '9' + paciente.length + paciente.charCodeAt(0), data: '2026-11-05', titulo: 'USG ABDOME', unidade: 'AlphaSonic Palhano', convenio, medico: 'DR TESTE' });
  t.registrarNCs(S.nc, [nc('ANA', 'UNIMED LONDRINA', 'convenio'), nc('BETO', 'PART CARTAO', 'convenio'), nc('CAIO', 'PARTICULAR', 'prestador'),
    nc('DORA', 'SUS MUNICIPAL', 'prestador'), nc('EVA', '', 'prestador'), nc('FABIO', 'AMIL', 'prestador')], 'Teste NC');
  window.__RM.irPara('nc'); });
await p.waitForSelector('#ncFiltros [data-f="tipoConv"]');
const linhas = () => p.$$eval('#ncTab tbody tr[data-i] td:nth-child(5)', tds => tds.map(t => t.textContent.trim()).sort().join(','));
const filtrar = async v => { await p.selectOption('#ncFiltros [data-f="tipoConv"]', v); await p.waitForTimeout(150); };
ok(await linhas() === 'ANA,BETO,CAIO,DORA,EVA,FABIO', 'sem filtro, todas as 6 NCs');
await filtrar('particular');
ok(await linhas() === 'BETO,CAIO', `Particular: tipo cadastrado (PART CARTAO) e nome com «PARTICULAR», inclusive na correção de prestadores (${await linhas()})`);
await filtrar('convenio');
ok(await linhas() === 'ANA,FABIO', `Convênio: cadastrado e sem tipo (AMIL) (${await linhas()})`);
await filtrar('sus'); ok(await linhas() === 'DORA', 'SUS pelo cadastro');
await filtrar('sem'); ok(await linhas() === 'EVA', 'sem convênio informado');
await filtrar('particular'); await p.click('[data-aba="prestador"]'); await p.waitForTimeout(200);
ok(await linhas() === 'CAIO', 'o filtro continua valendo na aba «Correção de prestadores»');
ok(await p.locator('#ncTab tbody tr[data-i] .badge', { hasText: 'Particular' }).count() === 1, 'coluna «Conv.» marca a NC particular');
ok(await p.locator('#ncTab thead th', { hasText: 'Conv.' }).count() === 1, 'coluna «Conv.» na tabela');
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await b.close();
