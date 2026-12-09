// Pedido de 09/12/2026 — NC «Prestador incorreto» x correção de prestador. A linha foi transferida no MV para o médico certo:
// conta + atendimento + código + data são os mesmos, então a chave da NC chega junto ao relatório do prestador correto.
// Se a conferência valida a linha («Conferido»), a NC vira só anotação, a linha entra no fechamento (Devido) e a NC passa a
// «Regularizada» (continua registrada). Linha ainda pendente segue como NC. Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];
const p = await (await b.newContext()).newPage();
p.on('pageerror', e => erros.push(e.message));
await p.clock.install({ time: new Date('2026-12-09T10:00:00') });
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
const r = await p.evaluate(() => {
  const T = window.__RM.t, d = new Date(Date.UTC(2026, 10, 23));
  const mv = (conta, vl) => ({ conta, atendimento: 'A' + conta, codigo: '40901483', data: d, vlRepasse: vl });
  const r1 = mv('1', 85.75), r2 = mv('2', 129.85), r3 = mv('3', 10);
  const nc = (id, r, natureza = 'prestador-incorreto') => ({ id, situacao: 'aberta', natureza, historico: [], origem: { chavesLinha: [T.chaveMVDecisao(r)] } });
  const ncs = [nc('n1', r1), nc('n2', r2), nc('n3', r3, 'nao-lancado')];
  const res = { linhas: [{ r: r1, tipo: 'procedimento', status: 'conferido' }, { r: r2, tipo: 'procedimento', status: 'pendente' }, { r: r3, tipo: 'procedimento', status: 'conferido' }] };
  T.aplicarDecisoes(res, T.indiceDecisoes(ncs, []));
  const tipos = res.linhas.map(x => x.decisao?.tipo).join(','), classes = res.linhas.map(x => T.classeDaLinhaConf(x)).join(',');
  const pagar = T.totaisPorClasse(res.linhas, T.classeDaLinhaConf).pagar;
  // Rodada guardada (fechamento): mesma leitura.
  const rod = [{ kd: T.chaveMVDecisao(r1), estado: 'conferido', tipoItem: 'procedimento' }, { kd: T.chaveMVDecisao(r2), estado: 'pendente', tipoItem: 'procedimento' }];
  const clRod = rod.map(l => T.classeDaLinhaRodada(l, T.indiceDecisoes(ncs, []))).join(',');
  const feitas = T.regularizarNCsPrestadorCorrigido(res, { ncs: [] }, ncs, 'Teste').map(x => x.id).join(',');
  const deNovo = T.regularizarNCsPrestadorCorrigido(res, { ncs: [] }, ncs, 'Teste').length;
  // Depois de regularizada, a NC continua no índice (histórico) e a linha continua Devido.
  T.aplicarDecisoes(res, T.indiceDecisoes(ncs, []));
  // NC de laudo «Só no laudo» cujo laudo agora tem par conferido aqui, ou foi lançado em outro prestador.
  const n4 = { id: 'n4', situacao: 'enviada', natureza: 'prestador-incorreto', historico: [] }, n5 = { id: 'n5', situacao: 'aberta', natureza: 'prestador-incorreto', historico: [] }, n6 = { id: 'n6', situacao: 'aberta', natureza: 'prestador-incorreto', historico: [] };
  const corr = { ncs: [{ nc: n4, situacao: 'lancada', linha: { status: 'conferido' } }, { nc: n5, situacao: 'lancada-outro', linha: null }, { nc: n6, situacao: 'lancada', linha: { status: 'ressalva' } }] };
  const viaCorr = T.regularizarNCsPrestadorCorrigido({ linhas: [] }, corr, [], 'Teste').map(x => x.id).join(',');
  return { tipos, classes, pagar, clRod, feitas, deNovo, sit: ncs.map(x => x.situacao).join(','), hist: ncs[0].historico.map(h => h.acao).join(' / '), depois: T.classeDaLinhaConf(res.linhas[0]) + ':' + res.linhas[0].decisao.situacao, viaCorr };
});
ok(r.tipos === 'ncreg,nc,nc', `linha conferida com NC de prestador vira «NC regularizada»; pendente e outra natureza seguem NC (${r.tipos})`);
ok(r.classes === 'devido,nc,nc', `classes: Devido, NC, NC (${r.classes})`);
ok(r.pagar === 85.75, `para pagamento soma a linha corrigida (${r.pagar})`);
ok(r.clRod === 'devido,nc', `fechamento (rodada guardada) lê igual (${r.clRod})`);
ok(r.feitas === 'n1' && r.deNovo === 0, `só a NC validada é regularizada, uma vez (${r.feitas}; de novo ${r.deNovo})`);
ok(r.sit === 'regularizada,aberta,aberta', `situações (${r.sit})`);
ok(/Regularizada/.test(r.hist) && /prestador corrigido no MV/.test(r.hist), `histórico registra o motivo (${r.hist})`);
ok(r.depois === 'devido:regularizada', `NC regularizada fica como anotação e a linha segue Devido (${r.depois})`);
ok(r.viaCorr === 'n4,n5', `«Só no laudo» com par conferido aqui ou lançado em outro prestador também regulariza (${r.viaCorr})`);
ok(!erros.length, `sem erro de script (${erros.join(' | ')})`);
await b.close();
