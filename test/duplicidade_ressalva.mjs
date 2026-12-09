// Pedido de 09/12/2026 — Duplicidade passa por «Em ressalva» antes de virar NC. Dados fictícios.
// - NC de duplicidade nasce «Em ressalva»; as «Aberta» antigas migram uma vez (a confirmada não volta).
// - Em ressalva: linha Pendente no fechamento, fora dos indicadores; confirmada → NC; «Não procede» → volta ao cálculo.
// - Linha repetida com o próprio laudo conferido não é sugerida como duplicidade.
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
  const T = window.__RM.t, d = new Date(Date.UTC(2026, 10, 25));
  const rl = { conta: '1', atendimento: '2240648', codigo: '40901475', data: d, vlRepasse: 129.85 };
  const base = { competencia: '2026-12', categoria: 'convenio', natureza: 'duplicidade', origem: { tipo: 'conferencia', chavesLinha: [T.chaveMVDecisao(rl)] } };
  const nova = T.novaNC(base, 'Teste'), enviada = T.novaNC({ ...base, situacao: 'enviada' }, 'Teste'), outra = T.novaNC({ ...base, natureza: 'nao-lancado' }, 'Teste');
  const linha = [{ r: rl, tipo: 'procedimento', status: 'conferido' }];
  const cl = ncs => { const res = { linhas: linha.map(x => ({ ...x })) }; T.aplicarDecisoes(res, T.indiceDecisoes(ncs, [])); return `${res.linhas[0].decisao?.tipo || '-'}:${T.classeDaLinhaConf(res.linhas[0])}`; };
  const emRessalva = cl([nova]);
  const ind = T.indicadoresNC([nova, outra]);
  // Migração das abertas antigas: uma vez só.
  const antiga = { ...T.novaNC({ ...base, natureza: 'nao-lancado' }, 'X'), natureza: 'duplicidade' }, b = { itens: [antiga] };
  const m1 = T.migrarDuplicidadesParaRessalva(b, 'Teste'), sitMig = antiga.situacao;
  T.mudarSituacaoNC(antiga, 'aberta', 'Leo'); const m2 = T.migrarDuplicidadesParaRessalva(b, 'Teste');
  const confirmada = cl([antiga]);
  T.mudarSituacaoNC(antiga, 'nao-procede', 'Leo'); const naoProcede = cl([antiga]);
  // Sugestão do motor.
  const rep = { i: 2, n: 2 }, sug = st => T.tipoCandidatoConferencia({ r: { repeticao: rep }, status: st, marcadores: new Set() }) || '-';
  return { sit: [nova.situacao, enviada.situacao, outra.situacao].join(','), emRessalva, indTot: ind.porNatureza.map(x => x[2]).join(','), indRes: ind.porSituacao.ressalva,
    m1, sitMig, m2, sitFinal: antiga.situacao, confirmada, naoProcede, sugConf: sug('conferido'), sugPend: sug('pendente') };
});
ok(r.sit === 'ressalva,enviada,aberta', `duplicidade nasce «Em ressalva»; situação dada e outras naturezas não mudam (${r.sit})`);
ok(r.emRessalva === 'ressalva:pend', `linha com duplicidade em ressalva fica Pendente, não NC nem Devido (${r.emRessalva})`);
ok(r.indTot === 'nao-lancado' && r.indRes === 1, `em ressalva fica fora dos indicadores, mas conta na faixa de situações (${r.indTot}; ${r.indRes})`);
ok(r.m1 === 1 && r.sitMig === 'ressalva', `duplicidade aberta antiga migra para ressalva (${r.m1}, ${r.sitMig})`);
ok(r.m2 === 0, `confirmada pelo usuário não volta para ressalva (${r.m2})`);
ok(r.confirmada === 'nc:nc', `confirmada vira NC (${r.confirmada})`);
ok(r.naoProcede === '-:devido', `«Não procede» devolve a linha ao cálculo (${r.naoProcede})`);
ok(r.sugConf === '-' && r.sugPend === 'duplicidade', `repetida com laudo conferido não é sugerida; sem laudo continua (${r.sugConf}/${r.sugPend})`);
// Tela: faixa de situações e botão «Confirmar como NC».
await p.evaluate(() => { location.hash = '#nc'; });
await p.waitForSelector('.nc-esteira .e-ressalva', { timeout: 10000 });
await p.click('.nc-esteira .e-ressalva');
ok(await p.locator('[data-lote="confirmar"]').count() === 1, 'filtro «Em ressalva» mostra o botão «Confirmar como NC»');
ok(!erros.length, `sem erro de script (${erros.join(' | ')})`);
await b.close();
