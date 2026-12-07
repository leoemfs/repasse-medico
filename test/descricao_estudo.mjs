// v3.0.0-alpha.64 — Descrição do estudo (STUDY_DESCRIPTION) como segunda evidência do código, só para DESEMPATAR (decisão de
// 07/12/2026). Caso real (Melanie, 10264, unidade 4, 11/2026): título «Mamografia Digital» (nome do modelo de laudo) com estudo
// «MAMOGRAFIA CONVENCIONAL BILATERAL»; o MV cobrou a convencional (40808033). Dados fictícios, direto no motor.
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
  const base = pares => ({ ...E.eq, itens: pares.map(([codigo, titulo], i) => ({ id: 'e' + i, codigo, titulo, status: 'validada', escopo: { unidade: '*', modalidade: '*' }, historico: [], responsavel: 'Teste' })), compostas: [] });
  const dt = d => new Date(Date.UTC(2026, 10, d));
  const laudo = (i, pac, d, titulo, descricao) => ({ i, paciente: pac, pn: pac, data: dt(d), dia: t.diaSerial(dt(d)), titulo, descricao, modalidade: 'MG', medico: 'Dra Melanie', mn: 'DRA MELANIE', unidade: 'Ultramed Cambe', convenio: 'BRADESCO' });
  const linha = (seq, pac, d, codigo, procDesc) => ({ seq, chave: 'k' + seq, codigo, procDesc, grupoNome: 'MAMOGRAFIA DIAGNOSTICA', convenio: 'BRADESCO', paciente: pac, data: dt(d), vlTotal: 60, vlRepasse: 18, quant: 1, conta: String(seq), atendimento: String(seq) });
  const conf = (eq, regs, laudos) => t.conferirCruzado({ regs, cab: { prestadorCod: '10264', prestadorNome: 'MELANIE', repasse: '1', descricao: 'IMG' } }, { laudos }, E.cfg, eq, { tol: 7, unidadeCod: '*', medicos: ['DRA MELANIE'] })
    .linhas.filter(x => x.r).map(x => ({ pac: x.r.paciente, st: x.status, marc: [...x.marcadores], mot: x.motivos.join(' | ') }));
  const CONV = 'MAMOGRAFIA CONVENCIONAL BILATERAL', DIG = 'MAMOGRAFIA DIGITAL BILATERAL';
  const laudos = [laudo(0, 'MARTA APARECIDA DA ENCARNACAO', 19, 'Mamografia Digital', CONV), laudo(1, 'CAMILA SOUZA PRADO', 21, 'Mamografia Digital', CONV)];
  const regs = [linha(1, 'MARTA APARECIDA DA ENCARNACAO', 19, '40808033', CONV + ' - OP'), linha(2, 'CAMILA SOUZA PRADO', 21, '40808033', CONV + ' - OP')];
  return {
    // 1) «um ou outro»: título validado para as duas; a descrição desempata.
    umOuOutro: conf(base([['40808033', 'MAMOGRAFIA DIGITAL'], ['40808041', 'MAMOGRAFIA DIGITAL']]), regs, laudos),
    // 2) título validado SÓ para a digital: continua «Procedimento diverge» (a descrição não confirma sozinha).
    soDigital: conf(base([['40808041', 'MAMOGRAFIA DIGITAL']]), regs, laudos),
    // 3) «um ou outro», mas o MV cobrou a digital e o estudo diz convencional: não confirma.
    cobrouDigital: conf(base([['40808033', 'MAMOGRAFIA DIGITAL'], ['40808041', 'MAMOGRAFIA DIGITAL']]), [linha(1, 'MARTA APARECIDA DA ENCARNACAO', 19, '40808041', DIG)], [laudos[0]]),
    // 4) título sem cadastro e a descrição validada na base para o código cobrado: confirma.
    semCadastroBase: conf(base([['40808033', CONV]]), regs, laudos),
    // 5) estudo genérico «MAMOGRAFIA BILATERAL» com «um ou outro»: não desempata.
    generico: conf(base([['40808033', 'MAMOGRAFIA DIGITAL'], ['40808041', 'MAMOGRAFIA DIGITAL']]), [regs[0]], [{ ...laudos[0], descricao: 'MAMOGRAFIA BILATERAL' }])
  };
});
ok(R.umOuOutro.every(x => x.st === 'conferido' && /descrição do estudo/.test(x.mot)), `«um ou outro»: Marta e Camila conferidas pela descrição (${R.umOuOutro.map(x => x.st).join(', ')})`);
ok(R.soDigital.every(x => x.st === 'pendente' && x.marc.includes('eq-divergente')), `título validado só para a digital: continua «Procedimento diverge» (${R.soDigital.map(x => x.st).join(', ')})`);
ok(R.cobrouDigital.every(x => x.st !== 'conferido' && x.marc.includes('eq-conflito')), `MV cobrou a digital e o estudo é convencional: não confirma (${R.cobrouDigital.map(x => x.st + ' ' + x.marc.join('/')).join(', ')})`);
ok(R.semCadastroBase.every(x => x.st === 'conferido'), `título sem cadastro e descrição validada na base: confirma (${R.semCadastroBase.map(x => x.st).join(', ')})`);
ok(R.generico.every(x => x.st !== 'conferido'), `estudo genérico «MAMOGRAFIA BILATERAL» não desempata (${R.generico.map(x => x.st).join(', ')})`);
ok(!erros.length, 'sem erros' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
