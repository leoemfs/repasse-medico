// Pedido de 11/12/2026 — «ATO DE COLETA» (ex.: 40601099 ATO DE COLETA DE PAAF DE ÓRGÃOS OU ESTRUTURAS SUPERFICIAIS) não é
// pago: fica fora do valor (Excluído) e é notificado para exclusão do MV, aparecendo na releitura final como «Exclusão».
// Dados fictícios.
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
  const T = window.__RM.t, cfg = T.configPadrao();
  const reg = { grupoNome: 'ULTRASSONOGRAFIA - OUTROS', procDesc: 'ATO DE COLETA DE PAAF DE ÓRGÃOS OU ESTRUTURAS SUPERFICIAIS C', codigo: '40601099' };
  const usg = { grupoNome: 'ULTRASSONOGRAFIA - OUTROS', procDesc: 'PUNÇÃO BIÓPSIA/ASPIRATIVA DE ÓRGÃO OU ESTRUTURA ORIENTADA PO', codigo: '40809161' };
  const tipo = T.classificarItem(reg, cfg.classificacao).tipo, tipoUsg = T.classificarItem(usg, cfg.classificacao).tipo;
  const classe = T.classeDaLinha(tipo, 'nao-procedimental', '');
  // Configuração antiga, sem a regra: a migração inclui no começo.
  const antiga = T.configPadrao(); antiga.classificacao = antiga.classificacao.filter(x => x.id !== 'ato-coleta');
  const mudou = T.migrarConfig(antiga), primeira = antiga.classificacao[0].id, deNovo = T.migrarConfig(antiga) && antiga.classificacao.filter(x => x.id === 'ato-coleta').length > 1;
  // Correções no MV e releitura.
  const r1 = { conta: '2575441', atendimento: '2236681', codigo: '40601099', procDesc: reg.procDesc, paciente: 'GERSON', data: new Date(Date.UTC(2026, 10, 18)), vlRepasse: 70.56 };
  const res = { linhas: [{ r: r1, tipo: 'excluir', status: 'nao-procedimental' }] };
  const ctx = { relatorio: { cab: { prestadorCod: '14' } }, unidadeCod: '17', chaveCompetencia: '2026-12', arquivos: [{ papel: 'MV', hash: 'h1' }], rodadaId: 'r1' };
  const corr = T.situacaoCorrecoesMV(res, ctx, [], [], []);
  const rl = T.releituraFinal(corr), ret = T.retroativosDaConferencia({ linhas: [{ r: { ...r1, data: new Date(Date.UTC(2026, 9, 18)) }, tipo: 'excluir' }] }, '2026-12', []);
  return { tipo, tipoUsg, classe, mudou, primeira, deNovo, nExc: corr.excluir.length, itens: rl.itens.map(i => `${i.tipo}:${i.situacao}`).join(','), html: T.blocoReleitura(rl), retro: ret.semNC.length };
});
ok(r.tipo === 'excluir' && r.tipoUsg === 'procedimento', `ato de coleta classificado para excluir; a punção segue procedimento (${r.tipo}, ${r.tipoUsg})`);
ok(r.classe === 'excluido', `fica fora do valor do fechamento (${r.classe})`);
ok(r.mudou && r.primeira === 'ato-coleta' && !r.deNovo, `configuração antiga ganha a regra no começo, uma vez (${r.primeira})`);
ok(r.nExc === 1, 'aparece em «Procedimentos a excluir do MV»');
ok(r.itens === 'exclusao:aguardando' && /Exclusão/.test(r.html), `releitura final lista como «Exclusão» (${r.itens})`);
ok(r.retro === 0, 'não entra no alerta de procedimentos do mês anterior');
ok(!erros.length, `sem erro de script (${erros.join(' | ')})`);
await b.close();
