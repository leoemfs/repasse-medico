// 11/12/2026 — Conferência: filtro «Convênio ou particular» e coluna «Convênio» ocultável em «Colunas ▾».
// Dados fictícios: 3 linhas de convênio (UNIMED) e 2 particulares (PARTICULAR) numa rodada de tomografia.
import { createRequire } from 'module';
import fs from 'fs';
import { execFileSync } from 'child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname, out = raiz + 'test/saida/conf_convenio/';
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const py = (codigo, ...args) => JSON.parse(execFileSync('python3', ['-I', '-c', codigo, ...args], { encoding: 'utf8' }) || 'null');
const b = await chromium.launch(), erros = [];
const dados = [[1, 'ZACARIAS LIMA', 8, 20, 'UNIMED'], [2, 'ANA BEATRIZ COSTA', 3, 20, 'PARTICULAR'], [3, 'MARCOS VIEIRA', 5, 30, 'UNIMED'], [4, 'BRUNO ALVES', 6, 30, 'PARTICULAR'], [5, 'CELIA MOTA', 7, 30, 'UNIMED']];
py(`import openpyxl,datetime,json,sys
wb=openpyxl.Workbook(); ws=wb.active
ws.append(['ID','BRANCH_NAME','PATIENT_ID','PATIENT_NAME','TITLE','STUDY_DATETIME','PATIENT_INSURANCE','MODALITY','NAME_MEDICO'])
for i,(n,p,d,v,c) in enumerate(json.loads(sys.argv[2])): ws.append([900+i,'Ultramed Cambe',600+i,p,'TOMOGRAFIA DE CRÂNIO',datetime.datetime(2026,10,d,9,30),c,'CT','DR T'])
wb.save(sys.argv[1]); print('null')`, out + 'apolo.xlsx', JSON.stringify(dados));
const linhaMV = (n, pac, dia, vl, conv) => `${125800 + n} ${2579500 + n} ${2244100 + n} ${pac} N CLINICO ${conv} ${String(dia).padStart(2, '0')}/10/26 1 0 ${vl},00 50,00 ${vl * 2},00`;
const tg = dados.reduce((s, l) => s + l[3], 0);
const L = ['Grupo de Repasse: 70 - DR T', 'Prestador: 70 - DR T', 'Repasse: 4700 Dt. Repasse: 10/11/2026 Descrição: REPASSE IMG 11/2026', 'Grupo de Procedimento: 34 - TOMOGRAFIA COMPUT. DIAGNOSTICA',
  'Procedimento: 41001010 - TC CRANIO-OP', ...dados.map(l => linhaMV(...l)), `Total do Procedimento: ${tg},00 ${tg * 2},00`, `Total do Grupo de Procedimento: ${tg},00 ${tg * 2},00`, `Total Geral do Repasse: ${tg},00 ${tg * 2},00`];
{ const pg = await b.newPage(); await pg.setContent(`<body style="font:11px Arial">${L.map(l => `<div style="white-space:pre">${l}</div>`).join('')}</body>`); await pg.pdf({ path: out + 'mv_70_img_unidade_4.pdf' }); await pg.close(); }

const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
await p.clock.install({ time: new Date('2026-11-24T10:00:00') });
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste Convênio')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
await p.setInputFiles('#inMV', [out + 'mv_70_img_unidade_4.pdf']); await p.waitForFunction(() => window.__RM.S.relatorios.length === 1, null, { timeout: 30000 });
await p.setInputFiles('#inApolo', out + 'apolo.xlsx'); await p.waitForFunction(() => !!window.__RM.S.apolo, null, { timeout: 30000 });
await p.goto(html + '#conferencia'); await p.waitForSelector('#cfRodar');
if ((await p.inputValue('#cfUn')) !== '4') await p.selectOption('#cfUn', '4');
await p.click('#cfRodar'); await p.waitForSelector('#cfOrdem', { timeout: 15000 }); await p.waitForTimeout(200);
await p.uncheck('#cfSoFalta'); await p.waitForTimeout(200);
const linhas = () => p.$$eval('#cfTab tbody tr:not(.detalhe) td:nth-child(3) .pac', ts => ts.map(t => t.textContent.trim()).sort().join(','));
ok(await linhas() === 'ANA BEATRIZ COSTA,BRUNO ALVES,CELIA MOTA,MARCOS VIEIRA,ZACARIAS LIMA', `as 5 linhas sem filtro (${await linhas()})`);
ok(await p.locator('#cfTab thead th', { hasText: /^Convênio$/ }).count() === 1, 'coluna «Convênio» aparece por padrão');
ok(await p.locator('#cfTab tbody .badge', { hasText: 'Particular' }).count() === 2, 'as 2 linhas particulares têm a etiqueta «Particular»');
await p.click('#cfFiltrosBt');
const opc = await p.$$eval('#cfFTipoConv option', os => os.map(o => o.textContent.trim()));
ok(opc.includes('Particular (2)') && opc.includes('Convênio (3)'), `filtro com as contagens (${opc.join(' | ')})`);
await p.selectOption('#cfFTipoConv', 'particular'); await p.waitForTimeout(300);
ok(await linhas() === 'ANA BEATRIZ COSTA,BRUNO ALVES', `filtro Particular (${await linhas()})`);
ok(await p.locator('.cf-etq', { hasText: 'Convênio ou particular: Particular' }).count() === 1, 'etiqueta do filtro ativo');
await p.selectOption('#cfFTipoConv', 'convenio'); await p.waitForTimeout(300);
ok(await linhas() === 'CELIA MOTA,MARCOS VIEIRA,ZACARIAS LIMA', `filtro Convênio (${await linhas()})`);
await p.click('#cfLimpar'); await p.waitForTimeout(300);
await p.uncheck('#cfSoFalta'); await p.waitForTimeout(200);
ok((await linhas()).split(',').length === 5, '«Limpar filtros» tira o filtro');
await p.click('.cf-cols summary'); await p.uncheck('#cfColConv'); await p.waitForTimeout(300);
ok(await p.locator('#cfTab thead th', { hasText: /^Convênio$/ }).count() === 0, 'desmarcar em «Colunas ▾» esconde a coluna');
ok(await p.evaluate(() => localStorage.getItem('rm2.conf.colConv')) === '0', 'a escolha fica lembrada no navegador');
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await b.close();
