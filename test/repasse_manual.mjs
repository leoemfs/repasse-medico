// 11/12/2026 — Repasse manual do MV (ex.: Dra. Mariana, «REPASSE 25%»): o lançamento vem num repasse próprio, no relatório
// de produção, e entra no valor a pagar sem precisar de laudo e sem virar NC. Reconhecido pelo «%» na descrição do repasse.
// Linhas fictícias no formato do relatório do MV.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), p = await b.newPage(), erros = [];
p.on('pageerror', e => erros.push(e.message));
await p.goto('file://' + raiz + 'dist/harness.html'); await p.waitForFunction(() => window.PRONTO, null, { timeout: 30000 });
const cab = (n, desc) => ['Grupo de Repasse: 20001 - MARIANA FICTICIA', 'Prestador: 20001 - MARIANA FICTICIA', `Repasse: ${n} Dt. Repasse: 15/12/2026 Descrição: ${desc}`, 'Competência: 12/2026'];
const sec = (n, desc, linha, v) => [...cab(n, desc), 'Grupo de Procedimento: 30 - ULTRASSONOGRAFIA - OUTROS', 'Procedimento: 40901122 - US ABDOME TOTAL', linha,
  `Total do Procedimento: ${v}`, `Total do Grupo de Procedimento: ${v}`, `Total Geral do Repasse: ${v}`];
const R = await p.evaluate(textos => {
  const H = window.H, rel = H.interpretarMV(textos.map(texto => ({ pagina: 1, texto })), '20001.pdf');
  const cfg = H.cfgPadrao(), eq = H.eqVazia();
  const res = H.conferirCruzado(rel, { laudos: [] }, cfg, eq, { tol: 7, unidadeCod: '1', medicos: null });
  const mv = res.linhas.filter(x => x.r);
  return { ok: rel.ok, avisos: rel.avisos, repasses: rel.cab.repasses.map(x => `${x.numero}:${!!x.manual}`), manual: rel.regs.map(r => !!r.repasseManual),
    st: mv.map(x => x.status), motivo: mv[1]?.motivos.join(' '), classes: mv.map(x => H.classeDaLinha ? H.classeDaLinha(x.tipo, x.status, '') : '?'), classeAceita: H.classeDaLinha('procedimento', 'repasse-manual', 'considerar'),
    classeNC: H.classeDaLinha ? H.classeDaLinha('procedimento', 'repasse-manual', 'nc') : '?' };
}, [...sec('25202', 'REPASSE USG 15/12/2026', '123500 2551000 2215000 PACIENTE UM N CLINICO UNIMED 03/11/26 1 0 120,00 50,00 240,00', '120,00 240,00'),
  ...sec('25205', 'REPASSE 25%', '123500 2551000 2215000 PACIENTE UM N CLINICO UNIMED 03/11/26 1 0 55,09 25,00 220,36', '55,09 220,36')]);
ok(R.ok && !R.avisos.length, `PDF lido sem aviso, totais conferem (${R.avisos.join(' | ') || 'ok'})`);
ok(R.repasses.join() === '25202:false,25205:true' && R.manual.join() === 'false,true', `só o repasse com «%» na descrição é manual (${R.repasses})`);
ok(R.st[0] === 'so-faturamento' && R.st[1] === 'repasse-manual', `a linha manual fica «Repasse manual», sem procurar laudo (${R.st})`);
ok(/REPASSE 25%/.test(R.motivo) && /25205/.test(R.motivo), `o motivo cita o repasse e a descrição (${R.motivo})`);
ok(R.classes[1] === 'pend' && R.classeAceita === 'aceito' && R.classeNC === 'nc', `fica Pendente para a conferência de coerência; entra como Aceito depois do aceite; NC tira (${R.classes} / ${R.classeAceita} / ${R.classeNC})`);
ok(!erros.length, 'sem erros' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
