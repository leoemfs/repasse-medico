// Pedido de 11/12/2026 — «Sem relatório no MV…»: a prestadora laudou, mas todas as contas estão abertas e o MV não gera
// relatório. Em «Prestadores por unidade», a linha «Gerar no MV» confere os laudos contra um relatório vazio: cada laudo do
// grupo (USG ou IMG) vira «Só no laudo», candidato a NC; a linha passa a «Conferindo». Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
p.on('pageerror', e => erros.push(e.message));
await p.clock.install({ time: new Date('2026-12-11T10:00:00') });
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste Sem MV')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });

// Unidade 17 fictícia, prestadora 794 e quatro laudos: dois USG e um RX dela, um USG de outro médico.
await p.evaluate(() => {
  const { S: E, t } = window.__RM, dt = d => new Date(Date.UTC(2026, 11, d));
  E.cfg.unidades = [...(E.cfg.unidades || []).filter(u => String(u.cod) !== '17'), { cod: '17', nome: 'UNIDADE FICTICIA', apolo: ['CLINICA FICTICIA PALHANO'] }];
  E.cfg.prestadores = [...E.cfg.prestadores.filter(x => !['794', '2'].includes(String(x.cod))), { cod: '794', nomeMV: 'CAROLINE FICTICIA GODOY', aliases: [], regras: {} }, { cod: '2', nomeMV: 'GILBERTO FICTICIO OTTA', aliases: [], regras: {} }];
  const laudo = (i, pac, d, titulo, mod, med) => ({ i, idLaudo: 'L' + i, paciente: pac, pn: pac, data: dt(d), dia: t.diaSerial(dt(d)), titulo, modalidade: mod, medico: med, mn: med, unidade: 'CLINICA FICTICIA PALHANO', convenio: 'UNIMED' });
  E.apolo = { nome: 'laudos_ficticios.xlsx', hash: 'hApoloFict', laudos: [laudo(0, 'ANA SILVA PEREIRA', 3, 'USG ABDOME TOTAL', 'US', 'CAROLINE FICTICIA GODOY'), laudo(1, 'MARIA LIMA ROCHA', 5, 'USG TRANSVAGINAL COM DOPPLER', 'US', 'CAROLINE FICTICIA GODOY'),
    laudo(2, 'JOAO COSTA FARIA', 9, 'RX TORAX PA', 'CR', 'CAROLINE FICTICIA GODOY'), laudo(3, 'PEDRO ALVES', 9, 'USG TIREOIDE', 'US', 'OUTRO MEDICO FICTICIO'), laudo(4, 'LUCIA MOURA', 10, 'USG MAMAS', 'US', 'GILBERTO FICTICIO OTTA')] };
});

// 1) Motor: o relatório vazio só traz os laudos dela no grupo da linha.
const M = await p.evaluate(() => {
  const { S: E, t } = window.__RM, conta = grupo => { const x = t.relatorioSemMV({ prestadorCod: '794', prestadorNome: 'CAROLINE FICTICIA GODOY', unidadeCod: '17', grupo, chave: '2026-12' });
    const res = t.conferirCruzado(x.rel, E.apolo, E.cfg, E.eq, { tol: 3, unidadeCod: '17', medicos: ['CAROLINE FICTICIA GODOY'], filtroLaudo: t.filtroLaudosDoGrupo(E.cfg, '17', grupo, null) });
    return { id: x.id, sl: res.linhas.filter(l => l.status === 'so-laudo').map(l => l.l.titulo), mv: res.linhas.filter(l => l.r).length }; };
  return { usg: conta('usg'), img: conta('img') };
});
ok(M.usg.sl.length === 2 && M.usg.mv === 0 && M.usg.sl.every(s => /^USG/.test(s)), `USG: os 2 laudos de USG dela viram «Só no laudo» (${M.usg.sl.join(', ')})`);
ok(M.img.sl.length === 1 && M.img.sl[0] === 'RX TORAX PA', `IMG: só o laudo de raio-X (${M.img.sl.join(', ')})`);
ok(M.usg.id.startsWith('semrel|2026-12|17|usg|794'), `relatório vazio identificado como «sem relatório» (${M.usg.id})`);

// 2) Tela: botão na linha «Gerar no MV», janela com os laudos, «Abrir na conferência» registra a rodada.
await p.goto(html + '#conferencia'); await p.waitForFunction(() => window.__RM); await p.evaluate(() => window.__RM.irPara('conferencia/unidades'));
await p.waitForSelector('[data-cuun="17"]'); await p.click('[data-cuun="17"]'); await p.waitForTimeout(200);
if (await p.$('[data-cugr="usg"]')) await p.click('[data-cugr="usg"]');
await p.waitForSelector('[data-cusemmv*="794"]');
ok(await p.locator('[data-cusemmv]').count() === 2, 'botão «Sem relatório no MV…» aparece nas linhas «Gerar no MV»');
await p.click('[data-cusemmv*="794"]'); await p.waitForSelector('#dlg[open]');
const corpo = await p.textContent('#dlgCorpo');
ok(/2 laudo\(s\)/.test(corpo) && /USG ABDOME TOTAL/.test(corpo) && !/RX TORAX/.test(corpo) && !/PEDRO/.test(corpo) && /A\. S\. P\./.test(corpo), 'janela lista os 2 laudos de USG, só com as iniciais do paciente');
ok(await p.isVisible('#dlgBotoes button[value="nc"]') && /Registrar 2 NC/.test(await p.textContent('#dlgBotoes')), 'janela oferece «Registrar 2 NC(s)…»');
await p.click('#dlgBotoes button[value="abrir"]'); await p.waitForFunction(() => window.__RM.S.rodadas.length > 0, null, { timeout: 30000 });
await p.waitForTimeout(300);
const R = await p.evaluate(() => { const { S: E, t } = window.__RM, r = E.rodadas.at(-1);
  const c = t.controlePrestadoresUnidade({ laudos: E.apolo.laudos, cfg: E.cfg, rodadas: E.rodadas, chave: E.comp, sessao: [], marcas: {} });
  const it = c.unidades.find(u => u.cod === '17').grupos.find(G => G.grupo === 'usg').itens.find(x => x.cod === '794');
  return { hash: r.arquivos.find(a => a.papel === 'MV').hash, sl: r.contagens['so-laudo'], sit: it.situacao, linhas: it.linhasMV, cands: (E.nc.candidatos || []).filter(c => /^conf\|semrel/.test(c.fonte || c.chave || '')).length, conf: !!E.conf && E.conf.res.linhas.length };
});
ok(R.hash.startsWith('semrel|') && R.sl === 2, `rodada registrada contra o relatório vazio, com 2 «Só no laudo» (${R.hash})`);
ok(R.sit === 'conferido' && R.linhas === 0, `a linha passa de «Gerar no MV» a «Conferindo», com 0 linhas no MV (${R.sit})`);
ok(R.conf === 2, 'a conferência abre com os 2 laudos para decidir');

// 3) Depois de recarregar a página, «Abrir conferência» recria o relatório vazio.
await p.evaluate(() => { const E = window.__RM.S; E.relatorios = []; E.conf = null; });
await p.evaluate(() => window.__RM.irPara('conferencia/unidades')); await p.waitForSelector('[data-cuun="17"]'); await p.click('[data-cuun="17"]'); await p.waitForTimeout(200);
if (await p.$('[data-cugr="usg"]')) await p.click('[data-cugr="usg"]');
await p.click('[data-cuabrir*="794"]'); await p.waitForTimeout(500);
const sel = await p.evaluate(() => ({ n: window.__RM.S.relatorios.filter(x => x.id.startsWith('semrel|')).length, v: document.getElementById('cfRel')?.value || '' }));
ok(sel.n === 1 && sel.v.startsWith('semrel|'), `«Abrir conferência» recria e seleciona o relatório vazio (${sel.v})`);

// 4) «Registrar NC(s)…»: roda a conferência e abre o registro de NC, que pede confirmação.
await p.evaluate(() => window.__RM.irPara('conferencia/unidades')); await p.waitForSelector('[data-cuun="17"]'); await p.click('[data-cuun="17"]'); await p.waitForTimeout(200);
if (await p.$('[data-cugr="usg"]')) await p.click('[data-cugr="usg"]');
const nNC0 = await p.evaluate(() => window.__RM.S.nc.itens.length);
await p.click('[data-cusemmv*="|2"]'); await p.waitForSelector('#dlg[open]'); await p.click('#dlgBotoes button[value="nc"]');
await p.waitForFunction(() => document.getElementById('dlg').open && /Registrar 1 NC/.test(document.getElementById('dlgTitulo').textContent), null, { timeout: 30000 });
ok(await p.evaluate(n => window.__RM.S.nc.itens.length === n, nNC0), 'nenhuma NC registrada antes da confirmação');
await p.click('#dlgBotoes button[value="ok"]'); await p.waitForTimeout(500);
const nc = await p.evaluate(n => window.__RM.S.nc.itens.slice(n).map(x => `${x.paciente}|${x.natureza}`), nNC0);
ok(nc.length === 1 && /LUCIA MOURA/.test(nc[0]), `confirmada, a NC do laudo sem relatório fica registrada (${nc.join(', ')})`);
ok(!erros.length, 'sem erro de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
