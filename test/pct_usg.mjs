// Validação do % de repasse de USG (pedido de 10/12/2026): 100%, acima de 75%, abaixo de 35%, sem percentual no cadastro
// e diferente do contrato. Só USG, só nas unidades 1, 2, 4, 7, 10 e 17, e nunca para os médicos da V3. Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];
const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
p.on('pageerror', e => erros.push(e.message));
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste % USG')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });

const r = await p.evaluate(() => {
  const { S } = window.__RM, cfg = S.cfg;
  const regras = x => ({ tipo: 'medico', faixaUSG: '', pctUSGUnidade: {}, board: 0, participaIMG: false, v3: false, v3regra: null, classeFixa: '', tabelaIMG: 'padrao', excecoesIMG: [], obs: '', ...x });
  const geral = { cod: '9001', regras: regras({ faixaUSG: 'geral' }) };            // 44% na unidade 1, 49% na 2
  const p50 = { cod: '9002', regras: regras({ faixaUSG: 'p50' }) };
  const dif = { cod: '9003', regras: regras({ faixaUSG: 'geral', pctUSGUnidade: { 2: 0.55 } }) };
  const sem = { cod: '9004', regras: regras() };
  const v3 = { cod: '9005', regras: regras({ faixaUSG: 'geral', v3: true }) };
  const L = pcs => pcs.map(pc => ({ vlTotal: 100, vlRepasse: pc, tipoItem: 'procedimento' }));
  const v = (pr, un, pcs, tol) => window.__RM.t.validarPctUSG(cfg, pr, un, L(pcs), tol);
  const ok44 = v(geral, '1', [44, 44.3]);
  const mix = v(geral, '1', [100, 80, 30, 48, 44]);
  const div2 = v(geral, '2', [44]);
  const fixo = v(p50, '4', [50, 40]);
  const dif2 = v(dif, '2', [55, 49]);
  const semCad = v(sem, '7', [44, 100]);
  const v3r = v(v3, '1', [100]);
  const un5 = v(geral, '5', [100]);
  const hm = window.__RM.t.validarPctUSG(cfg, geral, '1', [{ vlTotal: 100, vlRepasse: 100, tipoItem: 'hm' }, { vlTotal: 0, vlRepasse: 0, tipoItem: 'procedimento' }]);
  const ks = x => x.grupos.map(g => `${g.k}:${g.n}`).join(',');
  return { ok44: ks(ok44), mix: ks(mix), mixAv: mix.avisos, div2: ks(div2), fixo: ks(fixo), dif2: ks(dif2), semCad: { ks: ks(semCad), sem: semCad.semCadastro, av: semCad.avisos },
    v3: v3r.aplica, un5: un5.aplica, un17: v(geral, '17', [42]).aplica && ks(v(geral, '17', [42])) === '', hm: ks(hm) };
});
ok(r.ok44 === '', `44% e 44,3% na unidade 1 batem com a faixa geral (tolerância 0,5 p.p.) (${r.ok44 || 'nada'})`);
ok(r.mix === 'pct-100:1,pct-acima:1,pct-abaixo:1,pct-divergente:1', `100%, 80%, 30% e 48% caem cada um numa situação; 44% não avisa (${r.mix})`);
ok(r.mixAv.some(a => /100% de repasse/.test(a) && /contrato: 44%/.test(a)), `aviso de 100% traz o contrato (${r.mixAv[0]})`);
ok(r.div2 === 'pct-divergente:1', `unidade 2 espera 49%: 44% é divergente (${r.div2})`);
ok(r.fixo === 'pct-divergente:1', `faixa fixa de 50%: 40% diverge, 50% não (${r.fixo})`);
ok(r.dif2 === 'pct-divergente:1', `% diferenciado de 55% na unidade 2 vale por cima da faixa: 49% diverge (${r.dif2})`);
ok(r.semCad.sem && r.semCad.ks === 'pct-100:1' && r.semCad.av.some(a => /sem percentual de USG no cadastro/.test(a)), `sem cadastro: avisa a falta do percentual e ainda pega o 100% (${r.semCad.av.join(' | ')})`);
ok(r.v3 === false, 'médico da V3 (Curitiba) fica fora da validação');
ok(r.un5 === false && r.un17 === true, 'unidade 5 fora; unidade 17 dentro (42% bate)');
ok(r.hm === '', 'HM e linha sem valor faturado não entram');
// Coluna «% USG · Vl Total» da Conferência (11/12/2026): % só em USG/Doppler; situação só onde a validação vale.
const col = await p.evaluate(() => {
  const { S, t } = window.__RM, cfg = S.cfg;
  const regras = x => ({ tipo: 'medico', faixaUSG: 'geral', pctUSGUnidade: {}, board: 0, participaIMG: false, v3: false, v3regra: null, classeFixa: '', tabelaIMG: 'padrao', excecoesIMG: [], obs: '', ...x });
  const pr = { cod: '9201', regras: regras() }, v3 = { cod: '9202', regras: regras({ v3: true }) };
  const r = (rep, desc, grupo = 'ULTRASSONOGRAFIA') => ({ vlRepasse: rep, vlTotal: 100, procDesc: desc, grupoNome: grupo });
  const f = (p0, un, l, tipo = 'procedimento') => { const u = t.pctUSGDaLinha(cfg, p0, un, l, tipo, 0.5); return u ? `${Math.round(u.pct * 100)}|${u.situacao}` : null; };
  return { ok: f(pr, '1', r(44, 'USG ABDOME')), dop: f(pr, '1', r(30, 'DOPPLER COLORIDO', 'DOPPLER')), tc: f(pr, '1', r(15, 'TC CRANIO', 'TOMOGRAFIA')),
    hm: f(pr, '1', r(44, 'USG ABDOME'), 'hm'), un5: f(pr, '5', r(30, 'USG ABDOME')), v3: f(v3, '1', r(100, 'USG ABDOME')), semTot: t.pctUSGDaLinha(cfg, pr, '1', { vlRepasse: 0, vlTotal: 0, procDesc: 'USG' }, 'procedimento') };
});
ok(col.ok === '44|' && col.dop === '30|pct-abaixo', `coluna: USG a 44% sem aviso; Doppler a 30% fica marcado (${col.ok} · ${col.dop})`);
ok(col.tc === null && col.hm === null && col.semTot === null, 'coluna: tomografia, HM e linha sem Vl Total não mostram %');
ok(col.un5 === '30|' && col.v3 === '100|', `coluna: unidade 5 e V3 mostram o %, sem marcar (${col.un5} · ${col.v3})`);
// Item 14 (23/12/2026): o mesmo aviso num cartão no topo da Conferência, com «Ver as linhas» (filtra a Prévia).
const card = await p.evaluate(() => {
  const { S } = window.__RM;
  const regras = { tipo: 'medico', faixaUSG: 'geral', pctUSGUnidade: {}, board: 0, participaIMG: false, v3: false, v3regra: null, classeFixa: '', tabelaIMG: 'padrao', excecoesIMG: [], obs: '' };
  S.cfg.prestadores.push({ cod: '9301', nomeMV: 'MEDICO CARTAO', aliases: [], regras });
  const lin = (rep, desc = 'USG ABDOME', grupo = 'ULTRASSONOGRAFIA') => ({ r: { vlRepasse: rep, vlTotal: 100, procDesc: desc, grupoNome: grupo }, tipo: 'procedimento', marcadores: new Set() });
  const ctx = { relatorio: { cab: { prestadorCod: '9301' } }, unidadeCod: '1' };
  const { t } = window.__RM, com = t.cartaoPctUSGConf(ctx, { linhas: [lin(100), lin(44), lin(15, 'TC CRANIO', 'TOMOGRAFIA')] }), sem = t.cartaoPctUSGConf(ctx, { linhas: [lin(44)] });
  return { com, sem };
});
ok(/% de USG fora do esperado<\/b> em 1 linha/.test(card.com) && /100%/.test(card.com) && /data-m-v3="pct-usg-fora"/.test(card.com), 'Conferência: cartão avisa a linha de USG a 100% e tem «Ver as linhas»');
ok(card.sem === '', 'Conferência: sem linha fora do esperado, nenhum cartão');
// No Fechamento: rodada fictícia de USG na unidade 1 com uma linha a 100% e outra a 44%.
const fe = await p.evaluate(() => {
  const { S, t } = window.__RM;
  S.cfg.prestadores = S.cfg.prestadores.filter(x => !['9101', '9102'].includes(String(x.cod)));
  const regras = x => ({ tipo: 'medico', faixaUSG: 'geral', pctUSGUnidade: {}, board: 0, participaIMG: false, v3: false, v3regra: null, classeFixa: '', tabelaIMG: 'padrao', excecoesIMG: [], obs: '', ...x });
  S.cfg.prestadores.push({ cod: '9101', nomeMV: 'MEDICO TESTE USG', aliases: [], regras: regras() }, { cod: '9102', nomeMV: 'MEDICO TESTE V3', aliases: [], regras: regras({ v3: true }) });
  const lin = (pc, i) => ({ chave: 'k' + i, estado: 'conferido', codigo: '40901', vlRepasse: pc, vlTotal: 100, quant: 1, grupo: 'ULTRASSONOGRAFIA', desc: 'USG ABDOME', convenio: 'SUS', tipoItem: 'procedimento' });
  const rod = cod => ({ id: 'rodT' + cod, tipo: 'conferencia', em: S.comp + '-05T10:00:00Z', chaveCompetencia: S.comp, unidadeCod: '1', prestadorCod: cod, prestadorNome: 'X', repasse: 'REPASSE USG', descricao: 'USG', regraValor: 'f43', linhas: [lin(100, 1), lin(44, 2)], aceite: null });
  const antes = S.rodadas; S.rodadas = [...antes, rod('9101'), rod('9102')];
  const f = t.fechamentoAtual(); S.rodadas = antes;
  const x = f.prestadores.find(y => y.cod === '9101' && y.tipo === 'usg'), y = f.prestadores.find(z => z.cod === '9102');
  return { av: x?.avisos || [], tipoV3: y?.tipo, avV3: y?.avisos || [] };
});
ok(fe.av.some(a => /unidade 1: 1 linha\(s\) de USG com 100% de repasse/.test(a)) && !fe.av.some(a => /divergente|diferente do contrato/.test(a)), `Fechamento avisa a linha a 100% na unidade 1 (${fe.av.filter(a => /USG/.test(a)).join(' | ')})`);
ok(fe.tipoV3 === 'curitiba' && !fe.avV3.some(a => /linha\(s\) de USG/.test(a)), 'médico da V3 no Fechamento: sem aviso de % de USG');
// Quadro de USG (correção de 10/12/2026): ao rolar para o lado, a coluna fixa do nome cobre a mesma coluna em todas as
// linhas (cabeçalho, CNPJ, faixa, prestadores e total). Antes, CNPJ e faixa não tinham a célula fixa e pareciam desalinhados.
await p.goto(html + '#fechamento'); await p.waitForFunction(() => window.__RM); await p.evaluate(() => window.__RM.irPara('fechamento/usg')); await p.waitForTimeout(300);
const fixa = await p.evaluate(() => [...document.querySelectorAll('#fhCorpo .fh-tab table')[0].rows].filter(tr => !tr.classList.contains('fh-det')).map(tr => {
  let col = 0; for (const c of tr.cells) { if (c.classList.contains('fh-nome')) return col; col += c.colSpan; } return -1; }));
ok(fixa.length > 2 && fixa.every(c => c === 1), `todas as linhas do quadro de USG têm a coluna fixa do nome na 2ª coluna (${[...new Set(fixa)].join(',')})`);
ok(!erros.length, `sem erro de script${erros.length ? ': ' + erros.join(' | ') : ''}`);
await b.close();
