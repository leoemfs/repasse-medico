// Pedido de 09/12/2026 — NC «Prestador incorreto» de um laudo «Só no laudo»: o MV corrigiu passando a linha para OUTRO
// prestador. O laudo continua sem par neste relatório, mas tem par na conferência do outro relatório: a NC deve aparecer
// corrigida («lançada no MV em outro prestador»), e não «Aguardando correção no MV». Dados fictícios.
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
  const T = window.__RM.t, KL = 'L|555', ncA = { id: 'n1', situacao: 'aberta', natureza: 'prestador-incorreto', paciente: 'ANA', criadaEm: '2026-12-09', origem: { rodadaId: 'rA1', chavesLinha: [KL] } };
  const l = { idLaudo: '555' }, res = { linhas: [{ l, status: 'so-laudo' }] };
  const ctx = { relatorio: { cab: { prestadorCod: '15' } }, unidadeCod: '17', chaveCompetencia: '2026-11', arquivos: [{ papel: 'MV', hash: 'hA2' }], rodadaId: 'rA2' };
  const rodA = (id, em) => ({ id, tipo: 'conferencia', em, prestadorCod: '15', unidadeCod: '17', chaveCompetencia: '2026-11', arquivos: [{ papel: 'MV', hash: 'hA' }], linhas: [] });
  const rodB = (em, comPar) => ({ id: 'rB' + em, tipo: 'conferencia', em, prestadorCod: '9', prestadorNome: 'DR Y', unidadeCod: '17', chaveCompetencia: '2026-11', arquivos: [], linhas: [{ kd: 'M|x', kl: comPar ? KL : '' }] });
  const sit = rods => T.situacaoCorrecoesMV(res, ctx, [ncA], [], rods).ncs.map(x => `${x.situacao}${x.outro ? '@' + x.outro.prestadorCod : ''}`).join(',');
  return {
    sem: sit([rodA('rA1', '1'), rodB('2', false)]),
    com: sit([rodA('rA1', '1'), rodB('2', false), rodB('3', true)]),
    velha: sit([rodA('rA1', '1'), rodB('2', true), rodB('3', false)]),
    outraComp: sit([rodA('rA1', '1'), { ...rodB('3', true), chaveCompetencia: '2026-10' }]),
  };
});
ok(r.sem === 'aguardando', `sem par em outro relatório: continua aguardando (${r.sem})`);
ok(r.com === 'lancada-outro@9', `laudo com par na conferência do prestador 9: corrigida em outro prestador (${r.com})`);
ok(r.velha === 'aguardando', `só a conferência mais recente do outro relatório vale (${r.velha})`);
ok(r.outraComp === 'aguardando', `conferência de outra competência não conta (${r.outraComp})`);
ok(!erros.length, `sem erro de script (${erros.join(' | ')})`);
await b.close();
