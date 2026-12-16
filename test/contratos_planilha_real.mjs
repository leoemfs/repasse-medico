// Importação da planilha antiga real (dados/CONTROLE DE CONTRATOS DE PRESTADORES.xlsx, fora do Git), posição de 16/12/2026:
// 59 contratos, 41 prestadores, 59 checklists, abas de aditivos e encerramentos vazias.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname, arq = raiz + 'dados/CONTROLE DE CONTRATOS DE PRESTADORES.xlsx';
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), p = await b.newPage(), erros = [];
await p.clock.install({ time: new Date('2026-12-16T10:00:00') });
p.on('pageerror', e => erros.push(e.message));
await p.goto('file://' + raiz + 'dist/harness.html'); await p.waitForFunction(() => window.PRONTO, null, { timeout: 30000 });
const R = await p.evaluate(async b64 => {
  const H = window.H, bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const { base, avisos, resumo } = await H.lerPlanilhaContratos(bytes, '2026-12-16');
  const pn = H.painelContratos(base, H.configPadrao(), '2026-12-16');
  const ct4 = base.contratos.find(c => c.id === 'CT-004');
  const ct55 = base.contratos.find(c => c.id === 'CT-055');
  return { ct55: ct55.unidades.join(), resumo, avisos, kpis: pn.kpis, falta: pn.documentosQueMaisFaltam.slice(0, 3), ct4, semUn: base.contratos.filter(c => !c.unidades.length).map(c => c.id), valida: H.validarBaseContratos(base),
    semCod: base.prestadores.filter(x => !x.cod).map(x => x.nome) };
}, fs.readFileSync(arq).toString('base64'));
console.log(JSON.stringify(R.resumo)); console.log(R.avisos.join('\n')); console.log(JSON.stringify(R.kpis), JSON.stringify(R.falta), R.semUn.join(), R.semCod.join());
ok(R.resumo.contratos === 59 && R.resumo.prestadores === 41 && R.resumo.checklists === 59 && R.resumo.aditivos === 0, `59 contratos, 41 prestadores e 59 checklists importados (${JSON.stringify(R.resumo)})`);
ok(R.resumo.porSituacao['Em elaboração'] === 31 && R.resumo.porSituacao['Vigente'] === 3 && R.resumo.porSituacao['A apurar'] === 12, 'situações iguais às da planilha');
ok(R.ct4.situacao === 'Vigente' && R.ct4.assinatura === '2026-11-24' && R.ct4.prazoTipo === 'indeterminado' && R.ct4.unidades.join() === '10,17', 'CT-004 (vigente, assinado em 24/11/2026, indeterminado, unidades 10 e 17)');
ok(R.ct55.split(',').includes('2') && !R.ct55.split(',').includes('1'), `CT-055 «1 - Ultramed Jacarezinho» ficou na unidade 2, não na 1 (${R.ct55})`);
ok(!R.valida.length && !erros.length, `base válida e sem erros de script (${[...R.valida, ...erros].join(' | ') || 'ok'})`);
await b.close();
