// v3.0.0-alpha.91 — Caso real de 21/12/2026 (Gustavo, unidade 10): o MV cobrou «RX ESCANOMETRIA» (grupo de radiologia) e o laudo
// da mesma paciente, na mesma data e do mesmo médico («Radiografia panorâmica dos membros inferiores») estava no Apolo com a
// modalidade CT. O laudo sumia da conferência (nem «Só no laudo»). Regra (Leonardo, 21/12/2026): nenhum laudo do prestador é
// dispensado, e o motor não força par com dado só semelhante. O laudo aparece como «Só no laudo»; a linha do MV continua
// «Só no faturamento», e a busca pelo nome mostra os dois.
// 23/12/2026 (Leonardo): laudo de outra modalidade com título parecido com a descrição do MV (ex.: «ESCANOMETRIA»), mesma
// paciente, data e médico, passa a ser o par da linha, com o aviso «Modalidade diferente».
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
    laudo(2, 'PAULA TERCEIRA TESTE', 16, 'RADIOGRAFIA PANORAMICA DOS MEMBROS INFERIORES', 'CT', 'Dr Outro'),   // outro médico
    laudo(3, 'MARIA QUARTA TESTE', 16, 'RX ESCANOMETRIA', 'CR', 'Dr Gustavo'),                                 // par normal
    laudo(4, 'MARIA QUARTA TESTE', 16, 'TOMOGRAFIA DE CRANIO', 'CT', 'Dr Gustavo'),                            // sobra da paciente
    laudo(5, 'JOSE SEM LANCAMENTO TESTE', 16, 'TOMOGRAFIA DE CRANIO', 'CT', 'Dr Gustavo'),                    // paciente fora do relatório
    laudo(6, 'AMANDA ESCANO TESTE', 24, 'ESCANOMETRIA', 'CT', 'Dr Gustavo'),                                   // 23/12: título parecido, outra modalidade
    laudo(7, 'BRUNA DATA TESTE', 23, 'ESCANOMETRIA', 'CT', 'Dr Gustavo'),                                      // 23/12: outra data → não pareia
    laudo(8, 'CARLA JOELHO TESTE', 24, 'TC ESCANOMETRIA', 'CT', 'Dr Gustavo')                         // 23/12: título nomeia outra modalidade → não pareia
  ];
  const regs = [reg(1, 'HELENA DE OLIVEIRA TESTE', 16), reg(2, 'JOANA OUTRA TESTE', 18), reg(3, 'PAULA TERCEIRA TESTE', 16), reg(4, 'MARIA QUARTA TESTE', 16), reg(5, 'AMANDA ESCANO TESTE', 24), reg(6, 'BRUNA DATA TESTE', 24), reg(7, 'CARLA JOELHO TESTE', 24)];
  const res = t.conferirCruzado({ regs, cab: { prestadorCod: '5', prestadorNome: 'GUSTAVO', repasse: '1', descricao: 'IMG' } }, { laudos }, E.cfg, eq, { tol: 7, unidadeCod: '*', medicos: ['DR GUSTAVO'] });
  const linha = seq => { const x = res.linhas.find(y => y.r?.seq === seq); return { par: x.l?.paciente || null, st: x.status, marc: [...x.marcadores], diag: x.motivos.join(' | ') }; };
  const sl = res.linhas.filter(x => !x.r && x.status === 'so-laudo').map(x => ({ pac: x.l.paciente, tit: x.l.titulo, marc: [...x.marcadores] }));
  const cz = t.causasDaConferencia(res).grupos.find(g => g.tipo === 'sl-modalidade');
  return { a: linha(1), b: linha(2), c: linha(3), d: linha(4), e: linha(5), f: linha(6), g: linha(7), sl, cz: cz ? { n: cz.linhas.length, rot: cz.rotulo } : null };
});
const laudoDe = pac => R.sl.find(x => x.pac === pac);
ok(R.a.st === 'so-faturamento' && !R.a.par, `a linha do MV não é pareada à força com o laudo de outra modalidade (${R.a.st})`);
ok(laudoDe('HELENA DE OLIVEIRA TESTE')?.marc.includes('modalidade-divergente'), `o laudo da mesma paciente aparece como «Só no laudo», com o aviso de modalidade (${JSON.stringify(laudoDe('HELENA DE OLIVEIRA TESTE'))})`);
ok(laudoDe('JOANA OUTRA TESTE'), 'com data diferente (na tolerância) o laudo também aparece');
ok(!laudoDe('PAULA TERCEIRA TESTE'), 'laudo de outro médico não entra (só os do prestador em conferência)');
ok(R.d.par === 'MARIA QUARTA TESTE', `o par normal da modalidade certa continua (${R.d.st})`);
ok(laudoDe('MARIA QUARTA TESTE')?.tit === 'TOMOGRAFIA DE CRANIO', 'o outro laudo da paciente, de outra modalidade, também aparece');
ok(!laudoDe('JOSE SEM LANCAMENTO TESTE'), 'laudo de outra modalidade de paciente sem lançamento neste relatório fica de fora (é de outro relatório)');
ok(R.e.par === 'AMANDA ESCANO TESTE' && R.e.marc.includes('modalidade-divergente') && R.e.st !== 'conferido', `23/12: «RX ESCANOMETRIA-OP» × laudo «ESCANOMETRIA» de outra modalidade, mesma paciente e data, vira par com aviso (${R.e.st}: ${R.e.diag})`);
ok(!laudoDe('AMANDA ESCANO TESTE'), 'e o laudo deixa de aparecer solto como «Só no laudo»');
ok(R.f.st === 'so-faturamento' && laudoDe('BRUNA DATA TESTE'), 'com outra data, o laudo de outra modalidade continua separado');
ok(R.g.st === 'so-faturamento' && laudoDe('CARLA JOELHO TESTE'), 'título de outra modalidade que nomeia outra modalidade (ex.: «TC ESCANOMETRIA») continua separado');
ok(R.cz && R.cz.n === 5 && /^Modalidade diferente/.test(R.cz.rot), `grupo próprio nas Decisões: «${R.cz?.rot}» com ${R.cz?.n} laudo(s)`);
ok(!erros.length, 'sem erros' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
