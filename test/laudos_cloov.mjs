// Laudos do Cloov (.csv) e troca da planilha do Apolo pela do Cloov sem perder decisões (21/12/2026). Dados fictícios, no formato real dos dois sistemas.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];

// Cabeçalho e linhas como o Cloov exporta: UTF-8 com BOM, «;», data dd/mm/aaaa, sem ID do laudo.
const CAB = 'Paciente;ID Paciente;Descrição;Título do Laudo;Modalidade;Convênio;Médico;Unidade;Data do Exame';
const cloov = [
  'ANA TESTE;1001;TC CRANIO;TOMOGRAFIA COMPUTADORIZADA DE CRÂNIO;CT;UNIMED;Medico Um;Ultramed Cambe;03/11/2026',
  'BIA TESTE;1002;MAMA PADRAO;MAMOGRAFIA;MG;PARTICULAR;Medico Dois;AlphaSonic Palhano;04/11/2026',
  'BIA TESTE;1002;MAMA PADRAO;MAMOGRAFIA;MG;PARTICULAR;Medico Dois;AlphaSonic Palhano;04/11/2026',
  '"CAIO; TESTE";1003;"USG ""ABDOME""";ULTRASSONOGRAFIA DE ABDOME TOTAL;US;;Medico Um;GrupoSRA HPA;05/11/2026',
  'DUDA TESTE;1004;RX TORAX;RADIOGRAFIA DE TÓRAX;CR;SUS;Medico Tres;GrupoSRA Jacarezinho;06/11/2026'
];
const csv = '\uFEFF' + [CAB, ...cloov].join('\r\n') + '\r\n';

const p = await (await b.newContext()).newPage();
p.on('pageerror', e => erros.push(e.message));
await p.goto('file://' + raiz + 'dist/harness.html');
await p.waitForFunction(() => window.PRONTO, null, { timeout: 30000 });
const r = await p.evaluate(async csv => {
  const H = window.H, enc = s => new TextEncoder().encode(s);
  const c = await H.lerApolo(enc(csv), 'relatorio-laudos.csv');
  // Apolo do mesmo mês (.xlsx, título com mojibake como vem do Apolo): ANA e uma das BIA repetem; EVA só no Apolo.
  const linhas = [['ID', 'BRANCH_NAME', 'PATIENT_NAME', 'PATIENT_ID', 'STUDY_DESCRIPTION', 'STUDY_DATETIME', 'TITLE', 'PATIENT_INSURANCE', 'MODALITY', 'NAME_MEDICO'],
    [1, 'Ultramed Cambe', 'ANA TESTE', 1001, 'TC CRANIO', '2026-11-03', 'TOMOGRAFIA COMPUTADORIZADA DE CRÃ‚NIO', 'UNIMED', 'CT', 'Medico Um'],
    [2, 'AlphaSonic Palhano', 'BIA TESTE', 1002, 'MAMA PADRAO', '2026-11-04', 'MAMOGRAFIA', 'PARTICULAR', 'MG', 'Medico Dois'],
    [3, 'AlphaSonic Palhano', 'EVA TESTE', 1005, 'USG MAMA', '2026-11-07', 'ULTRASSONOGRAFIA MAMÁRIA', 'UNIMED', 'US', 'Medico Dois']];
  const xlsx = await H.criarXlsx([{ nome: 'rel_laudo_SRA', linhas }]).generateAsync({ type: 'uint8array' });
  const a = await H.lerApolo(xlsx, 'apolo.xlsx');
  // Decisão «dispensar laudo» gravada com o Apolo (pela chave do ID) continua valendo com o laudo do Cloov.
  const reg = { itens: {} };
  const dAntiga = { chaves: [`L|${a.laudos[0].idLaudo}`] };   // como era gravada antes desta versão
  const ch = H.chavesDaLinha(null, a.laudos[1]);               // decisão nova com laudo do Apolo: as duas chaves
  const acrescentadas = H.completarChavesLaudo([dAntiga.chaves, ch, undefined], a.laudos);
  const idx = H.indiceDecisoes([], [{ id: 'd1', tipo: 'dispensado', chaves: dAntiga.chaves }, { id: 'd2', tipo: 'dispensado', chaves: ch }]);
  const achou = l => H.decisaoDaLinha(idx, null, l)?.id || '';
  const decis = { acrescentadas, novas: ch.length, ana: achou(c.laudos[0]), bia: achou(c.laudos[1]), caio: achou(c.laudos[3]) };
  // CSV salvo pelo Excel em Windows-1252, com vírgula.
  const latin = new Uint8Array([...'Paciente,ID Paciente,Título do Laudo,Médico,Data do Exame\nZÉ TESTE,9,RADIOGRAFIA DE TÓRAX,Medico Um,10/11/2026\n'].map(ch => ch.charCodeAt(0)));
  const w = await H.lerApolo(latin, 'excel.csv');
  let erroCab = ''; try { await H.lerApolo(enc('a;b;c\n1;2;3\n'), 'x.csv'); } catch (e) { erroCab = e.message; }
  const L = c.laudos;
  return {
    formatoC: c.formato, formatoA: a.formato, n: L.length, primeiro: { u: L[0].unidade, pac: L[0].paciente, id: L[0].idPac, t: L[0].titulo, m: L[0].medico, mod: L[0].modalidade, conv: L[0].convenio, data: L[0].data && L[0].data.toISOString().slice(0, 10), desc: L[0].descricao },
    aspas: { pac: L[3].paciente, desc: L[3].descricao, conv: L[3].convenio, linha: L[3].linhaPlanilha }, semConvenio: H.convenioApolo(L[3]),
    decis,
    w: w.laudos.length === 1 && w.laudos[0].paciente === 'ZÉ TESTE' && w.laudos[0].titulo === 'RADIOGRAFIA DE TÓRAX', erroCab
  };
}, csv);
ok(r.formatoC === 'cloov' && r.formatoA === 'apolo', `formato reconhecido pelo conteúdo: .csv = Cloov, .xlsx = Apolo (${r.formatoC}, ${r.formatoA})`);
const f = r.primeiro;
ok(r.n === 5 && f.u === 'Ultramed Cambe' && f.pac === 'ANA TESTE' && f.id === '1001' && f.t === 'TOMOGRAFIA COMPUTADORIZADA DE CRÂNIO' && f.m === 'Medico Um' && f.mod === 'CT' && f.conv === 'UNIMED' && f.data === '2026-11-03' && f.desc === 'TC CRANIO', 'Cloov: todas as colunas caem nos campos certos (acento, BOM e data dd/mm/aaaa)');
ok(r.aspas.pac === 'CAIO; TESTE' && r.aspas.desc === 'USG "ABDOME"' && r.aspas.conv === '' && r.aspas.linha === 5 && r.semConvenio === 'SEM CONVÊNIO', 'CSV com aspas, «;» dentro do campo e convênio vazio');
ok(r.decis.acrescentadas === 1 && r.decis.novas === 2, 'troca Apolo → Cloov: decisão antiga ganha a chave do conteúdo; decisão nova de laudo do Apolo já grava as duas');
ok(r.decis.ana === 'd1' && r.decis.bia === 'd2' && r.decis.caio === '', `decisões gravadas com o Apolo valem para o mesmo laudo no Cloov (ana ${r.decis.ana}, bia ${r.decis.bia}), e só para ele`);
ok(r.w, 'CSV salvo pelo Excel (Windows-1252, vírgula) também é lido');
ok(/Apolo ou Cloov/.test(r.erroCab), 'arquivo que não é de laudos: mensagem clara');

// Tela: carregar o .csv no Início; carregar de novo substitui a planilha inteira (laudos novos, alterados e excluídos).
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(x => x.startsWith('Repasse_Medico_v'));
const t = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
await t.clock.install({ time: new Date('2026-12-05T10:00:00') });
t.on('pageerror', e => erros.push(e.message));
await t.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste Cloov')));
await t.goto(html + '#inicio');
await t.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
ok(await t.getAttribute('#inApolo', 'accept') === '.csv,.xlsx', 'Início aceita .csv e .xlsx na planilha de laudos');
await t.setInputFiles('#inApolo', { name: 'relatorio-laudos.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
await t.waitForFunction(() => window.__RM.S.apolo?.laudos?.length === 5, null, { timeout: 30000 });
ok(/5 laudos/.test(await t.textContent('#stApolo')), 'Início mostra os 5 laudos do Cloov');
const csv2 = '\uFEFF' + [CAB, cloov[0], cloov[4], 'FABI TESTE;1006;USG;ULTRASSONOGRAFIA DE TIREOIDE;US;UNIMED;Medico Um;Ultramed Cambe;20/11/2026'].join('\r\n');
await t.setInputFiles('#inApolo', { name: 'relatorio-laudos (2).csv', mimeType: 'text/csv', buffer: Buffer.from(csv2, 'utf8') });
await t.waitForFunction(() => window.__RM.S.apolo?.nome?.includes('(2)'), null, { timeout: 30000 });
ok(await t.evaluate(() => window.__RM.S.apolo.laudos.map(l => l.paciente).join()) === 'ANA TESTE,DUDA TESTE,FABI TESTE', 'planilha tirada de novo no mês substitui a anterior: entra o laudo novo, saem os excluídos');

ok(!erros.length, `sem erro de script${erros.length ? ': ' + erros.join(' | ') : ''}`);
await b.close();
