// Item 6 da lista de melhorias (23/12/2026): Contratos × Bases com um cadastro só de prestadores.
// Código e nome vêm de Bases; o % do contrato de USG é conferido com o % que Bases usa na unidade. Dados fictícios.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), p = await b.newPage(), erros = [];
await p.clock.install({ time: new Date('2026-12-23T10:00:00') });
p.on('pageerror', e => erros.push(e.message));
await p.goto('file://' + raiz + 'dist/harness.html'); await p.waitForFunction(() => window.PRONTO, null, { timeout: 30000 });

const R = await p.evaluate(() => {
  const H = window.H, base = H.contratosVazio(), cfg = H.configPadrao(), hoje = '2026-12-23';
  cfg.prestadores.push(
    { cod: '930', nomeMV: 'ANA FICTICIA SOUZA', regras: { tipo: 'medico', faixaUSG: 'geral' } },
    { cod: '931', nomeMV: 'BRUNO FICTICIO', regras: { tipo: 'medico', faixaUSG: 'p50' } },
    { cod: '932', nomeMV: 'CARLA FICTICIA', naoRealizaRepasse: true, regras: {} },
    { cod: '933', nomeMV: 'DIEGO FICTICIO', regras: { tipo: 'medico', faixaUSG: 'geral' } },
    { cod: '934', nomeMV: 'EVA FICTICIA', regras: { tipo: 'medico', faixaUSG: 'p70' } });
  const mk = d => H.novoContrato(base, { situacao: 'Vigente', ...d }, 'T', hoje);
  mk({ prestador: { cod: '930', nome: 'ANA FICTICIA' }, tipo: 'USG – percentual', regra: '44%', unidades: ['1'] });         // nome diferente; 44% bate com a unidade 1
  mk({ prestador: { cod: '931', nome: 'BRUNO FICTICIO' }, tipo: 'USG – percentual', regra: 'Repasse de 49%', unidades: ['1'] }); // Bases: 50% fixo
  mk({ prestador: { cod: '932', nome: 'CARLA FICTICIA' }, tipo: 'Demais laudos – classe', regra: 'Tabela' });              // não realiza repasse
  mk({ prestador: { nome: 'diego ficticio' }, tipo: 'USG – percentual', regra: '44%', unidades: ['1'] });                      // sem código, nome bate
  mk({ prestador: { cod: '999', nome: 'FORA DA BASE' } });                                                                     // código fora de Bases
  mk({ prestador: { cod: '934', nome: 'EVA FICTICIA' }, tipo: 'USG – percentual', regra: '70%', unidades: ['1', '4'] });     // tudo certo
  mk({ prestador: { cod: '931', nome: 'BRUNO FICTICIO' }, situacao: 'Encerrado', tipo: 'USG – percentual', regra: '10%', unidades: ['1'] }); // encerrado: fora
  const d0 = H.divergenciasCadastroContratos(base, cfg);
  const por = n => d0.find(x => x.nome === n)?.itens.map(i => i.codigo).join() || '';
  const pctBruno = d0.find(x => x.nome === 'BRUNO FICTICIO')?.itens.filter(i => i.codigo === 'pct');
  const feitos = H.alinharCadastroComBases(base, cfg);
  const d1 = H.divergenciasCadastroContratos(base, cfg);
  return { nomes: d0.map(x => x.nome), ana: por('ANA FICTICIA'), bruno: por('BRUNO FICTICIO'), pctBruno, carla: por('CARLA FICTICIA'), diego: d0.find(x => x.nome === 'diego ficticio'),
    fora: por('FORA DA BASE'), eva: por('EVA FICTICIA'), pctRegra: [H.pctDaRegraContrato('44,5 %'), H.pctDaRegraContrato('Tabela')],
    feitos, d1: d1.map(x => `${x.nome}:${x.itens.map(i => i.codigo)}`), diegoDepois: base.prestadores.find(x => x.cod === '933'),
    ctsDiego: base.contratos.filter(c => c.prestadorId === '933').length };
});
ok(R.ana === 'nome', `nome diferente de Bases vira aviso; 44% na unidade 1 bate (${R.ana})`);
ok(R.bruno === 'pct' && R.pctBruno.length === 1 && /49%.*50%/.test(R.pctBruno[0].texto), `contrato de USG com 49% e Bases 50%: «${R.pctBruno?.[0]?.texto}»; o contrato encerrado com 10% fica fora`);
ok(R.carla === 'repasse', `Bases «não realiza repasse» com contrato vigente: aviso (${R.carla})`);
ok(R.diego && R.diego.itens[0].codigo === 'codigo' && R.diego.itens[0].sugestao === '933', `sem código, mas o nome bate com Bases: sugere o código 933`);
ok(R.fora === 'codigo', `código que não está em Bases: aviso (${R.fora})`);
ok(R.eva === '' && !R.nomes.includes('EVA FICTICIA'), 'contrato com 70% e Bases 70% nas duas unidades: sem aviso');
ok(Math.abs(R.pctRegra[0] - 0.445) < 1e-9 && R.pctRegra[1] === null, `lê o % da regra («44,5 %» = ${R.pctRegra[0]}; «Tabela» = nada)`);
ok(R.feitos.length === 2 && R.diegoDepois && R.ctsDiego === 1, `«Usar o cadastro de Bases» põe código e nome: ${R.feitos.join(' | ')}`);
ok(R.d1.join(' ; ') === 'BRUNO FICTICIO:pct ; CARLA FICTICIA:repasse ; FORA DA BASE:codigo', `depois de alinhar, ficam só o que pede decisão: ${R.d1.join(' ; ')}`);

// Tela: cartão no Painel, selo na Lista e «Abrir contrato».
import fs from 'fs';
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const q = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
await q.clock.install({ time: new Date('2026-12-23T10:00:00') });
q.on('pageerror', e => erros.push(e.message));
await q.goto(html + '#contratos'); await q.waitForFunction(() => window.__RM);
await q.waitForFunction(() => { try { return !!window.__RM.t.ctEstado().base; } catch (e) { return false; } }, null, { timeout: 10000 }).catch(() => {});
const T = await q.evaluate(() => {
  const { t, S } = window.__RM, CT = t.ctEstado(); CT.base = t.contratosVazio();
  S.cfg.prestadores.push({ cod: '940', nomeMV: 'GABI FICTICIA SILVA', regras: { tipo: 'medico', faixaUSG: 'p50' } }, { cod: '941', nomeMV: 'HUGO FICTICIO', regras: { tipo: 'medico', faixaUSG: 'p70' } });
  t.novoContrato(CT.base, { prestador: { cod: '940', nome: 'GABI FICTICIA' }, situacao: 'Vigente', tipo: 'USG – percentual', regra: '49%', unidades: ['1'] }, 'T', new Date('2026-12-23T10:00:00'));
  t.novoContrato(CT.base, { prestador: { cod: '941', nome: 'HUGO FICTICIO' }, situacao: 'Vigente', tipo: 'USG – percentual', regra: '70%', unidades: ['1'] }, 'T', new Date('2026-12-23T10:00:00'));
  CT.sub = 'painel'; t.desenharContratos();
  const card = document.getElementById('ctCadBases');
  const r = { card: !!card, linhas: card ? card.querySelectorAll('tbody tr').length : 0, txt: card?.textContent || '', bt: document.getElementById('ctAlinharBases')?.textContent || '' };
  card?.querySelector('[data-ctabrir-bt]')?.click();
  r.aberto = CT.aberto; r.sub = CT.sub;
  r.selos = [...document.querySelectorAll('#ctLista .ct-selo-bases')].length;
  return r;
});
ok(T.card && T.linhas === 1 && /GABI FICTICIA/.test(T.txt) && /49%.*50%/.test(T.txt) && !/HUGO/.test(T.txt), `Painel: cartão «Cadastro dos prestadores × Bases» só com quem difere (${T.linhas} linha)`);
ok(/Usar código e nome de Bases \(1\)/.test(T.bt), `botão «${T.bt}»`);
ok(T.aberto === 'CT-001' && T.sub === 'contratos' && T.selos === 1, `«Abrir contrato» abre o CT-001 na Lista, com o selo «≠ Bases» (${T.selos})`);
ok(!erros.length, 'sem erros de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
