// v3.0.0-alpha.108, parte 2 — Equivalências › Nomes de médicos: os aliases do Apolo com a mesma rotina das equivalências
// TUSS (pendente → validado com quem e quando; só o validado identifica o prestador; conflito não é aplicado). Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
await p.clock.install({ time: new Date('2026-12-23T10:00:00') });
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste Médico')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
const E = (f, ...a) => p.evaluate(f, ...a);

// 1) Motor: sugestão, «sem prestador», validar, «não é o mesmo», alias antigo continua valendo.
const r1 = await E(() => {
  const T = window.__RM.t;
  const cfg = { prestadores: [
    { cod: '1042', nomeMV: 'ANA RIBEIRO LIMA', aliases: [] },
    { cod: '2210', nomeMV: 'CARLOS M PEREIRA', aliases: [{ nome: 'CARLOS MOTTA PEREIRA', status: 'validado', responsavel: 'Leo', em: '2026-12-03T10:00:00.000Z' }] }] };
  const medicos = [['ANA RIBEIRO LIMA DE SOUZA', 210], ['CARLOS MOTTA PEREIRA', 388], ['MARINA COSTA ALVES', 42]];
  const linha = x => `${x.cod}>${x.nome}:${x.status}${x.sugestao ? '*' : ''}:${x.uso}`;
  const antes = T.listaEquivalenciasPrestador(cfg, medicos).map(linha).join(' | ');
  const idx0 = T.indicePrestadores(cfg), pend = T.prestadorDoMedico(idx0, 'ANA RIBEIRO LIMA DE SOUZA').estado, antigo = T.prestadorDoMedico(idx0, 'CARLOS MOTTA PEREIRA').prestador?.cod;
  const v = T.alterarAliasPrestador(cfg, '1042', 'ANA RIBEIRO LIMA DE SOUZA', 'validado', 'Ana', 'mesma médica');
  const a = cfg.prestadores[0].aliases[0], histV = a.historico.length, respV = a.responsavel, emV = !!a.em;
  const depois = T.prestadorDoMedico(T.indicePrestadores(cfg), 'ANA RIBEIRO LIMA DE SOUZA').prestador?.cod;
  T.alterarAliasPrestador(cfg, '1042', 'ANA RIBEIRO LIMA DE SOUZA', 'desativado', 'Ana', 'não é a mesma');
  const des = T.prestadorDoMedico(T.indicePrestadores(cfg), 'ANA RIBEIRO LIMA DE SOUZA').estado;
  const lista2 = T.listaEquivalenciasPrestador(cfg, medicos).map(linha).join(' | ');
  return { antes, pend, antigo, ok: v.ok, resp: respV, em: emV, hist: histV, depois, des, lista2 };
});
ok(r1.antes.includes('1042>ANA RIBEIRO LIMA DE SOUZA:pendente*:210') && r1.antes.includes('>MARINA COSTA ALVES:sem-prestador:42') && r1.antes.includes('2210>CARLOS MOTTA PEREIRA:validado:388'),
  `lista: sugestão pendente, médico sem prestador e alias antigo validado (${r1.antes})`);
ok(r1.pend === 'sem-cadastro' && r1.antigo === '2210', 'pendente não identifica; alias validado antigo continua identificando');
ok(r1.ok && r1.resp === 'Ana' && r1.em && r1.hist === 1 && r1.depois === '1042', 'validado: fica quem e quando, e passa a identificar o prestador');
ok(r1.des === 'sem-cadastro' && r1.lista2.includes('1042>ANA RIBEIRO LIMA DE SOUZA:desativado') && r1.lista2.includes('>ANA RIBEIRO LIMA DE SOUZA:sem-prestador'),
  `«Não é o mesmo»: desativado, não volta como sugestão e o médico fica «sem prestador» (${r1.lista2})`);

// 2) Conflito: o mesmo nome em dois prestadores não é aplicado; resolver deixa só no escolhido.
const r2 = await E(() => {
  const T = window.__RM.t;
  const cfg = { prestadores: [{ cod: '1', nomeMV: 'JOAO P SOUZA', aliases: [{ nome: 'JOAO SOUZA', status: 'validado' }] }, { cod: '2', nomeMV: 'JOAO SOUZA FILHO', aliases: [{ nome: 'JOAO SOUZA', status: 'validado' }] }] };
  const conf = T.conflitosAliasPrestador(cfg).map(c => `${c.nome}:${c.prestadores.map(p => p.cod).join('+')}`).join();
  const antes = T.prestadorDoMedico(T.indicePrestadores(cfg), 'JOAO SOUZA').estado;
  const marcadas = T.listaEquivalenciasPrestador(cfg, []).filter(x => x.conflito).length;
  const n = T.resolverConflitoAlias(cfg, 'JOAO SOUZA', '2', 'Ana', 'teste');
  return { conf, antes, marcadas, n, depois: T.prestadorDoMedico(T.indicePrestadores(cfg), 'JOAO SOUZA').prestador?.cod, st: cfg.prestadores[0].aliases[0].status };
});
ok(r2.conf === 'JOAO SOUZA:1+2' && r2.antes === 'conflito' && r2.marcadas === 2, `conflito listado e não aplicado (${r2.conf})`);
ok(r2.n === 1 && r2.depois === '2' && r2.st === 'desativado', 'resolvido: fica só no escolhido; no outro, desativado');

// 3) Tela: Equivalências › Nomes de médicos.
await E(() => { window.__RM.S.cfg.prestadores.push({ cod: '9901', nomeMV: 'TESTE FICTICIO ALFA', aliases: [{ nome: 'DR ALFA TESTE', status: 'validado', responsavel: 'Leo', em: '2026-12-01T10:00:00.000Z' }] }); });
await E(() => window.__RM.irPara('equivalencias/prestadores')); await p.waitForSelector('#eqPrest');
ok((await p.textContent('#titulo')).trim() === 'Nomes de médicos', 'tela «Nomes de médicos» abre com o título do menu');
ok(await p.locator('#eqSync').count() === 0, 'sem a barra da base TUSS nesta tela');
await p.click('[data-epst="validado"]');
ok(/DR ALFA TESTE/.test(await p.textContent('#epTab')), 'alias validado aparece na lista');
await p.click('[data-epac="desativado"][data-nome="DR ALFA TESTE"]'); await p.waitForSelector('#dlg[open]');
await p.click('#dlgBotoes button[value=ok]'); await p.waitForFunction(() => !document.getElementById('dlg').open); await p.waitForTimeout(200);
const al = await E(() => window.__RM.S.cfg.prestadores.find(x => x.cod === '9901').aliases[0]);
ok(al.status === 'desativado' && al.historico?.[0]?.por === 'Teste Médico', 'desativar pela tela grava o operador no histórico');
await p.click('[data-epst="desativado"]'); await p.click('[data-epac="validado"][data-nome="DR ALFA TESTE"]'); await p.waitForTimeout(300);
ok(await E(() => window.__RM.S.cfg.prestadores.find(x => x.cod === '9901').aliases[0].status) === 'validado', '«Reativar» volta a validado');

// 4) Bases › Prestadores e regras: só os validados, sem remover na linha, com link para a tela nova.
await E(() => window.__RM.irPara('bases/prestadores')); await p.waitForSelector('#prTab');
ok(await p.locator('#prTab [data-arm]').count() === 0, 'Bases não tem mais o ✕ de remover alias em cada linha');
await p.click('[data-tela-eqprest]'); await p.waitForSelector('#eqPrest');
ok(true, 'link de Bases abre Equivalências › Nomes de médicos');

ok(!erros.length, `sem erros no console (${erros.join(' | ')})`);
await b.close();
