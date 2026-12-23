// Item 8 da lista de 23/12/2026 — NC ida e volta: de qual prestador é a NC (rodada ou relatório de origem), aviso de NC
// repetida, «Abrir na Conferência» no diálogo da NC, número de NCs no Fechamento e NCs filtradas por prestador. Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const b = await chromium.launch(), erros = [];
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } }), p = await ctx.newPage();
await p.clock.install({ time: new Date('2026-11-20T10:00:00') });
p.on('pageerror', e => erros.push(e.message));
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste NC')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => window.__RM);
const r = await p.evaluate(() => {
  const { S, t } = window.__RM, c = S.comp;
  S.rodadas = [{ id: 'rodX', tipo: 'conferencia', prestadorCod: '1234', unidadeCod: '4', chaveCompetencia: c, em: c + '-10T10:00:00' }];
  const nc = (id, nat, origem, cat = 'prestador') => ({ id, competencia: c, categoria: cat, natureza: nat, situacao: 'aberta', paciente: 'MARIA TESTE ' + id, unidade: 'U4', unidadeCod: '4', origem, historico: [], criadaEm: c + '-1' + id.slice(-1) + 'T10:00:00' });
  S.nc.itens.push(nc('nc1', 'prestador-incorreto', { tipo: 'conferencia', rodadaId: 'rodX' }), nc('nc2', 'prestador-incorreto', { tipo: 'conferencia', relatorio: '1234 - DR TESTE · REPASSE USG' }),
    nc('nc3', 'nao-lancado', { tipo: 'conferencia', rodadaId: 'rodX' }, 'convenio'), nc('nc4', 'nao-lancado', { tipo: 'manual' }, 'convenio'));
  const it = id => S.nc.itens.find(x => x.id === id);
  return { p1: t.prestadorDaNC(it('nc1'), S.rodadas), p2: t.prestadorDaNC(it('nc2'), S.rodadas), p4: t.prestadorDaNC(it('nc4'), S.rodadas),
    n: t.ncsDoPrestador(S.nc.itens, c, '1234', S.rodadas).map(x => x.id).join(), al: t.alertaNCRepetida(it('nc2'), t.prestadorDaNC(it('nc2'), S.rodadas)),
    al3: t.alertaNCRepetida(it('nc3'), t.prestadorDaNC(it('nc3'), S.rodadas)), fech: t.ncsFech({ cod: '1234' }), fechVazio: t.ncsFech({ cod: '9999' }) };
});
ok(r.p1?.cod === '1234' && r.p1.unidade === '4' && r.p2?.cod === '1234' && r.p4 === null, `prestador da NC pela rodada e pelo relatório; NC manual sem prestador (${JSON.stringify([r.p1, r.p2, r.p4])})`);
ok(r.n === 'nc1,nc2,nc3', `NCs do prestador na competência (${r.n})`);
ok(/2 NCs de prestador incorreto/.test(r.al) && r.al3 === '', 'aviso de NC repetida (mesma natureza, mesmo prestador) só a partir da 2ª');
ok(/3 NC\(s\) · 3 aberta\(s\)/.test(r.fech) && /data-ncs-prest="1234"/.test(r.fech) && r.fechVazio === '', `Fechamento: número de NCs do prestador com atalho (${r.fech.replace(/<[^>]+>/g, '')})`);
// Do Fechamento para as NCs do prestador: a tela de NCs abre filtrada, com a etiqueta para tirar o filtro.
await p.evaluate(() => window.__RM.t.abrirNCsDoPrestador('1234')); await p.waitForFunction(() => location.hash === '#nc'); await p.waitForTimeout(300);
const tela = await p.evaluate(() => ({ etq: document.getElementById('ncTirarPrest')?.textContent || '', linhas: document.querySelectorAll('#ncTab tbody tr[data-i]').length }));
ok(/Prestador 1234/.test(tela.etq) && tela.linhas === 3, `NCs filtradas pelo prestador (${JSON.stringify(tela)})`);
// Diálogo da NC: «Abrir na Conferência» leva à Conferência com o relatório do prestador escolhido.
await p.click('#ncTab tbody tr[data-i] td:nth-child(4)'); await p.waitForSelector('#dlg[open]');
const temBt = await p.$$eval('#dlgBotoes button', l => l.map(x => x.textContent.trim()));
ok(temBt.includes('Abrir na Conferência'), `diálogo da NC tem «Abrir na Conferência» (${temBt.join(' | ')})`);
await p.click('#dlgBotoes button:has-text("Abrir na Conferência")'); await p.waitForFunction(() => location.hash === '#conferencia'); await p.waitForTimeout(300);
const pend = await p.evaluate(() => window.__RM.S.confBuscaPendente);
ok(pend?.cod === '1234' && /MARIA TESTE/.test(pend.busca), `sem a conferência aberta, a busca pela paciente fica pronta para quando ela rodar (${JSON.stringify(pend)})`);
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
