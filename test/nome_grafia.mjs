// 05/12/2026 — Caso real: MV «VINYCIUS BEZERRA FERREIRA» × Apolo «VINICYUS BEZERRA FERREIRA CAVALCANTI MATTOSO» (RX de tórax, mesma
// data) ficavam em duas linhas soltas («Só no faturamento» + «Só no laudo»): Y/I trocados no primeiro nome. Agora grafias que não
// mudam a pessoa (Y = I, letra dobrada, W = V, PH = F, TH = T) aproximam os nomes: o par se forma como «Nome apenas semelhante»,
// pendente para decisão. Nomes diferentes (José × João) continuam diferentes. Dados fictícios, direto no motor.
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
  const { S: E, t } = window.__RM, dt = new Date(Date.UTC(2026, 9, 6));
  const laudo = (i, pac) => ({ i, paciente: pac, pn: pac, data: dt, dia: t.diaSerial(dt), titulo: 'RADIOGRAFIA DE TÓRAX (2 INCIDÊNCIAS)', modalidade: 'CR', medico: 'DR R', mn: 'DR R', unidade: 'Ultramed Cambe', convenio: 'UNIMED' });
  const reg = (seq, pac) => ({ seq, chave: 'k' + seq, codigo: '40805026', procDesc: 'RX TORAX - 2 INCIDENCIAS-OP', grupoNome: 'RADIOLOGIA', convenio: 'UNIMED', paciente: pac, data: dt, vlTotal: 20, vlRepasse: 5.5, quant: 1, conta: String(seq), atendimento: String(seq) });
  const rodar = (mv, ap) => { const res = t.conferirCruzado({ regs: [reg(1, mv)], cab: { prestadorCod: '9', prestadorNome: 'DR R', repasse: '1', descricao: 'IMG' } }, { laudos: [laudo(0, ap)] }, E.cfg, { ...E.eq, itens: [], compostas: [] }, { tol: 7, unidadeCod: '*', medicos: null });
    const x = res.linhas.find(y => y.r); return { st: x.status, par: x.l?.paciente || '', marc: [...x.marcadores], soLaudo: res.linhas.filter(y => !y.r).length }; };
  return { vin: rodar('VINYCIUS BEZERRA FERREIRA', 'VINICYUS BEZERRA FERREIRA CAVALCANTI MATTOSO'), dif: rodar('JOSE CARLOS SOUZA', 'JOAO CARLOS SOUZA'), dobra: rodar('ANA PAULA MATOS', 'ANNA PAULA MATTOS') };
});
ok(R.vin.par === 'VINICYUS BEZERRA FERREIRA CAVALCANTI MATTOSO' && R.vin.st === 'pendente' && R.vin.marc.includes('nome-semelhante') && R.vin.soLaudo === 0, `VINYCIUS × VINICYUS: par pendente com «Nome apenas semelhante», sem linhas soltas (${R.vin.st}; ${R.vin.marc.join(', ')})`);
ok(R.dobra.par === 'ANNA PAULA MATTOS' && R.dobra.marc.includes('nome-semelhante'), `ANA PAULA MATOS × ANNA PAULA MATTOS: par com «Nome apenas semelhante» (${R.dobra.st})`);
ok(!R.dif.par && R.dif.st === 'so-faturamento' && R.dif.soLaudo === 1, `JOSE × JOAO continuam pessoas diferentes (${R.dif.st})`);
ok(!erros.length, 'sem erros' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
