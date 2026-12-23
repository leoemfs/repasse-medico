// Item 7 da lista de 23/12/2026 — avisos do contrato na Conferência e no Fechamento: sem contrato, vencido, vencendo,
// não anexado ao MV e vigente. Dados fictícios, data fixa (o «vence em» depende de hoje).
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const b = await chromium.launch(), erros = [];
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const p = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
await p.clock.install({ time: new Date('2026-12-23T10:00:00') });
p.on('pageerror', e => erros.push(e.message));
await p.goto(html + '#inicio'); await p.waitForFunction(() => window.__RM);
await p.waitForFunction(() => { try { window.__RM.t.avisoContratoPrestador('0'); return !!window.__RM.t.ctEstado().base; } catch (e) { return false; } }, null, { timeout: 10000 }).catch(() => {});
const r = await p.evaluate(() => {
  const { t } = window.__RM, CT = t.ctEstado(); CT.base = t.contratosVazio();
  const n = (cod, x) => t.novoContrato(CT.base, { prestador: { cod, nome: 'DR ' + cod }, situacao: 'Vigente', ...x }, 'Teste', new Date('2026-12-23T10:00:00'));
  n('1', { prazoTipo: 'indeterminado', anexadoMV: 'Anexado' });
  n('2', { fim: '2026-12-01', anexadoMV: 'Anexado' });
  n('3', { fim: '2027-01-16', anexadoMV: 'Anexado' });
  n('4', { prazoTipo: 'indeterminado', anexadoMV: 'Não anexado' });
  const a = c => t.avisoContratoPrestador(c);
  return { ok: a('1'), venc: a('2'), vence: a('3'), mv: a('4'), sem: a('9'), fech: t.contratoFech({ cod: '3' }), conf: t.avisoContratoConf({ relatorio: { cab: { prestadorCod: '2' } } }), confOk: t.avisoContratoConf({ relatorio: { cab: { prestadorCod: '1' } } }) };
});
ok(r.ok?.codigo === 'ok' && r.ok.texto === 'Vigente', 'contrato vigente e anexado: «Vigente»');
ok(r.venc?.codigo === 'vencido' && r.venc.cls === 'err', `contrato com fim já passado: vencido (${r.venc?.texto})`);
ok(r.vence?.codigo === 'vence' && /24 dia/.test(r.vence.texto), `contrato que vence em 24 dias (${r.vence?.texto})`);
ok(r.mv?.codigo === 'mv' && r.sem?.codigo === 'sem', 'não anexado ao MV; sem contrato');
ok(/Vence em 24 dia/.test(r.fech) && /data-ct-fech="3"/.test(r.fech), 'Fechamento: selo do contrato na linha do prestador');
ok(/Contrato: Vencido/.test(r.conf) && r.confOk === '', 'Conferência: aviso só quando há o que avisar');
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
