// Pedido de 11/12/2026 — NC de procedimento não lançado ou lançado incorretamente vai para faturamento retroativo
// (próxima competência): não espera reimportação do PDF. Releitura final antes do aceite (transferências e exclusões).
// Na competência seguinte, procedimentos com data do mês anterior à produção são comparados com as NCs da competência
// passada. Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];
const p = await (await b.newContext()).newPage();
p.on('pageerror', e => erros.push(e.message));
await p.clock.install({ time: new Date('2026-12-11T10:00:00') });
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
const r = await p.evaluate(() => {
  const T = window.__RM.t, d = new Date(Date.UTC(2026, 10, 3));
  const mv = (conta, extra = {}) => ({ conta, atendimento: 'A' + conta, codigo: '40901114', procDesc: 'USG ABDOME TOTAL', paciente: 'PACIENTE ' + conta, data: d, vlRepasse: 100, ...extra });
  const rs = ['1', '2', '3', '4', '5'].map(c => mv(c));
  const nc = (id, r, natureza) => ({ id, situacao: 'aberta', natureza, historico: [], criadaEm: '2026-12-10', origem: { rodadaId: 'r1', chavesLinha: [T.chaveMVDecisao(r)] } });
  const ncs = [nc('n1', rs[0], 'nao-lancado'), nc('n2', rs[1], 'lancado-incorreto'), nc('n3', rs[2], 'conta-aberta'), nc('n4', rs[3], 'prestador-incorreto'), nc('n5', rs[4], 'duplicidade')];
  const res = { linhas: rs.map(r => ({ r, tipo: 'procedimento', status: 'pendente' })) };
  const ctx = { relatorio: { cab: { prestadorCod: '15' } }, unidadeCod: '17', chaveCompetencia: '2026-12', arquivos: [{ papel: 'MV', hash: 'h2' }], rodadaId: 'r2' };
  const rods = [{ id: 'r1', tipo: 'conferencia', prestadorCod: '15', unidadeCod: '17', chaveCompetencia: '2026-12', arquivos: [{ papel: 'MV', hash: 'h1' }], linhas: [] }];
  const corr = T.situacaoCorrecoesMV(res, ctx, ncs, [], rods);
  const sit = corr.ncs.map(x => `${x.nc.id}:${x.situacao}`).join(',');
  T.aplicarDecisoes(res, T.indiceDecisoes(ncs, []));
  const classes = res.linhas.map(x => T.classeDaLinhaConf(x)).join(',');
  const rl = T.releituraFinal(corr);
  const html = T.blocoReleitura(rl);
  // Competência seguinte (2026-12 → produção 11/2026): linhas de outubro × NCs da competência 2026-11.
  const out = new Date(Date.UTC(2026, 9, 12)), nov = new Date(Date.UTC(2026, 10, 5)), set = new Date(Date.UTC(2026, 8, 20));
  const ncsAnt = [
    { id: 'a1', competencia: '2026-11', situacao: 'aberta', natureza: 'nao-lancado', paciente: 'Teresinha Bento', data: '2026-10-12', historico: [] },
    { id: 'a2', competencia: '2026-11', situacao: 'aberta', natureza: 'lancado-incorreto', paciente: '', idAtendimento: '777', anonimizada: true, data: '2026-10-15', historico: [] },
    { id: 'a3', competencia: '2026-10', situacao: 'aberta', natureza: 'nao-lancado', paciente: 'JOSE VELHO', data: '2026-09-20', historico: [] }
  ];
  const resN = { linhas: [
    { r: mv('10', { paciente: 'TERESINHA BENTO', data: out }), tipo: 'procedimento', status: 'so-faturamento' },
    { r: mv('11', { paciente: 'EDSON B', atendimento: '777', data: new Date(Date.UTC(2026, 9, 15)) }), tipo: 'procedimento', status: 'conferido' },
    { r: mv('12', { paciente: 'JOSE L', data: new Date(Date.UTC(2026, 9, 20)) }), tipo: 'procedimento', status: 'so-faturamento' },
    { r: mv('13', { paciente: 'NOVEMBRO', data: nov }), tipo: 'procedimento', status: 'conferido' },
    { r: mv('14', { paciente: 'JOSE VELHO', data: set }), tipo: 'procedimento', status: 'so-faturamento' },
    { r: mv('15', { paciente: 'TAXA', data: out }), tipo: 'taxa', status: 'so-faturamento' },
    { r: mv('16', { paciente: 'LUCIRENE', data: new Date(Date.UTC(2026, 9, 7)) }), tipo: 'procedimento', status: 'conferido', decisao: { tipo: 'considerar', justificativa: 'Retroativo atrasado de 10/2026, pago na competência 12/2026', por: 'Teste' } }
  ] };
  const ret = T.retroativosDaConferencia(resN, '2026-12', ncsAnt);
  const feitas = T.regularizarNCsRetroativas(ret, 'Teste').map(n => n.id).join(','), deNovo = T.regularizarNCsRetroativas(ret, 'Teste').length;
  return { sit, classes, itens: rl.itens.map(i => `${i.tipo}:${i.situacao}`).join(','), retro: rl.retro.map(x => x.nc.id).join(','), fat: rl.faturamento.map(x => x.nc.id).join(','), continua: rl.continua, valor: rl.valorContinua, html,
    mes: ret.mes, com: ret.comNC.map(y => `${y.x.r.conta}:${y.nc.id}`).join(','), sem: ret.semNC.map(y => y.x.r.conta).join(','), aceitos: ret.aceitos.map(y => `${y.x.r.conta}:${y.d.por}`).join(','), feitas, deNovo, sitAnt: ncsAnt.map(n => n.situacao).join(','), hist: ncsAnt[0].historico.map(h => h.acao).join(' / ') };
});
ok(r.sit === 'n1:proxima,n2:proxima,n3:continua,n4:continua,n5:continua', `não lançado e exame incorreto vão para a próxima competência; conta aberta e prestador esperam o MV (${r.sit})`);
ok(r.classes === 'nc,nc,nc,nc,nc', `as linhas com NC seguem fora do valor (${r.classes})`);
ok(r.itens === 'transferencia:continua,exclusao:continua', `releitura lista transferência e exclusão (duplicidade); conta aberta não é exclusão (${r.itens})`);
ok(r.retro === 'n1,n2', `retroativas à parte, sem pedir releitura (${r.retro})`);
ok(r.fat === 'n3', `conta aberta fica com o faturamento, sem exclusão nem trava (${r.fat})`);
ok(r.continua === 2 && r.valor === 200, `alerta: 2 itens continuam no MV, R$ 200 (${r.continua}, ${r.valor})`);
ok(/Releitura final/.test(r.html) && /Próxima competência/.test(r.html) && /continuam no relatório do MV/.test(r.html) && /NCs com o faturamento/.test(r.html), 'bloco do aceite mostra alerta, releitura e retroativas');
ok(r.mes === '10/2026', `mês anterior à produção de novembro = outubro (${r.mes})`);
ok(r.com === '10:a1,11:a2', `linha de outubro bate com NC pela paciente e data, ou pelo ID quando o nome foi apagado (${r.com})`);
ok(r.sem === '12', `linha de outubro sem NC gera alerta; novembro, setembro e taxa ficam fora (${r.sem})`);
ok(r.aceitos === '16:Teste', `retroativo atrasado sem NC aceito para pagamento sai do alerta e aparece como aceito (${r.aceitos})`);
ok(r.feitas === 'a1,a2' && r.deNovo === 0, `confirmar regulariza as NCs, uma vez (${r.feitas}; de novo ${r.deNovo})`);
ok(r.sitAnt === 'regularizada,regularizada,aberta' && /faturamento retroativo/.test(r.hist), `situações e histórico (${r.sitAnt} · ${r.hist})`);
ok(!erros.length, `sem erro de script (${erros.join(' | ')})`);
await b.close();
