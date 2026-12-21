// v3.0.0-alpha.91 — Caso real de 21/12/2026 (Gustavo, unidade 10): o MV cobrou «RX ESCANOMETRIA» (grupo de radiologia) e o laudo
// da mesma paciente, na mesma data e do mesmo médico («Radiografia panorâmica dos membros inferiores») estava no Apolo com a
// modalidade CT. O filtro de modalidade descartava o laudo e a linha ficava «Só no faturamento» sem mostrar laudo nenhum.
// Agora o laudo aparece como par (faixa 8, Pendente, «Modalidade do laudo diferente do grupo do MV»).
// Dados fictícios montados no próprio teste, direto no motor.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), p = await b.newPage(), erros = [];
p.on('pageerror', e => erros.push(e.message));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
const R = await p.evaluate(() => {
  const { S: E, t } = window.__RM;
  const eq = { ...E.eq, itens: [], compostas: [] };
  const dt = d => new Date(Date.UTC(2026, 10, d));
  const laudo = (i, pac, d, titulo, mod, med) => ({ i, paciente: pac, pn: pac, data: dt(d), dia: t.diaSerial(dt(d)), titulo, modalidade: mod, medico: med, mn: med.toUpperCase(), unidade: 'Ultramed Cambe', convenio: 'CISVIR' });
  const reg = (seq, pac, d) => ({ seq, chave: 'k' + seq, codigo: '40804119', procDesc: 'RX ESCANOMETRIA-OP', grupoNome: 'RADIOLOGIA', convenio: 'CISVIR - ALPHASONIC', paciente: pac, data: dt(d), vlTotal: 75, vlRepasse: 4.3, quant: 1, conta: String(seq), atendimento: String(seq) });
  const laudos = [
    laudo(0, 'HELENA DE OLIVEIRA TESTE', 16, 'RADIOGRAFIA PANORAMICA DOS MEMBROS INFERIORES', 'CT', 'Dr Gustavo'),
    laudo(1, 'JOANA OUTRA TESTE', 16, 'RADIOGRAFIA PANORAMICA DOS MEMBROS INFERIORES', 'CT', 'Dr Gustavo'),   // outra data na linha do MV
    laudo(2, 'PAULA TERCEIRA TESTE', 16, 'RADIOGRAFIA PANORAMICA DOS MEMBROS INFERIORES', 'CT', 'Dr Outro')    // outro médico
  ];
  const regs = [reg(1, 'HELENA DE OLIVEIRA TESTE', 16), reg(2, 'JOANA OUTRA TESTE', 18), reg(3, 'PAULA TERCEIRA TESTE', 16)];
  const res = t.conferirCruzado({ regs, cab: { prestadorCod: '5', prestadorNome: 'GUSTAVO', repasse: '1', descricao: 'IMG' } }, { laudos }, E.cfg, eq, { tol: 7, unidadeCod: '*', medicos: ['DR GUSTAVO'] });
  const linha = seq => { const x = res.linhas.find(y => y.r?.seq === seq); return { par: x.l?.paciente || null, st: x.status, marc: [...x.marcadores], diag: x.motivos.join(' | ') }; };
  return { a: linha(1), b: linha(2), c: linha(3) };
});
ok(R.a.par === 'HELENA DE OLIVEIRA TESTE', `mesma paciente, data e médico: o laudo aparece mesmo com modalidade diferente (${R.a.par})`);
ok(R.a.st === 'pendente' && R.a.marc.includes('modalidade-divergente'), `fica Pendente com «Modalidade do laudo diferente» (${R.a.st}: ${R.a.marc.join(', ')})`);
ok(/modalidade diferente/i.test(R.a.diag), `o motivo explica a modalidade (${R.a.diag})`);
ok(R.b.st === 'so-faturamento' && !R.b.par, `data diferente com modalidade diferente continua «Só no faturamento» (${R.b.st})`);
ok(R.c.st === 'so-faturamento' && !R.c.par, `laudo de outro médico com modalidade diferente não vira par (${R.c.st})`);
ok(!erros.length, 'sem erros' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
