// Correção de 11/12/2026 — o relatório do MV da unidade 17 veio vazio (não entra na sessão) e o prestador tem o PDF da
// unidade 2 carregado: a ferramenta usava esse PDF na unidade 17 (165 linhas «Só no faturamento» de outra unidade).
// Agora: o motor nunca escolhe o PDF de outra unidade, «Abrir conferência» na unidade 17 vai para «Sem relatório no MV»
// e conferir à mão com o PDF de outra unidade pede confirmação. Dados fictícios.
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
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste Outra Unidade')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });

// Prestador 794 lauda nas unidades 2 e 17; só o PDF da unidade 2 está carregado (o da 17 veio vazio).
await p.evaluate(() => {
  const { S: E, t } = window.__RM, dt = d => new Date(Date.UTC(2026, 10, d));
  E.cfg.unidades = [...(E.cfg.unidades || []).filter(u => !['2', '17'].includes(String(u.cod))), { cod: '2', nome: 'UNIDADE DOIS FICT', apolo: ['CLINICA DOIS FICT'] }, { cod: '17', nome: 'UNIDADE DEZESSETE FICT', apolo: ['CLINICA DEZESSETE FICT'] }];
  E.cfg.prestadores = [...E.cfg.prestadores.filter(x => String(x.cod) !== '794'), { cod: '794', nomeMV: 'HELENA FICTICIA SOUZA', aliases: [], regras: {} }];
  const laudo = (i, pac, d, un) => ({ i, idLaudo: 'L' + i, paciente: pac, pn: pac, data: dt(d), dia: t.diaSerial(dt(d)), titulo: 'USG ABDOME TOTAL', modalidade: 'US', medico: 'HELENA FICTICIA SOUZA', mn: 'HELENA FICTICIA SOUZA', unidade: un, convenio: 'UNIMED' });
  E.apolo = { nome: 'laudos_ficticios.xlsx', hash: 'hApoloOU', laudos: [laudo(0, 'ANA PEREIRA', 3, 'CLINICA DOIS FICT'), laudo(1, 'BRUNA LIMA', 4, 'CLINICA DEZESSETE FICT'), laudo(2, 'CARLA ROCHA', 5, 'CLINICA DEZESSETE FICT')] };
  const R = { seq: 1, pagina: 1, codigo: '40901122', procDesc: 'USG ABDOME TOTAL', grupoNome: 'ULTRASSONOGRAFIA', conta: '1', atendimento: '1', paciente: 'ANA PEREIRA', convenio: 'CONVENIO FICT', data: dt(3), vlRepasse: 24.68, vlTotal: 48.4, pct: .51, quant: 1, prestadorCod: '794', prestadorNome: 'HELENA FICTICIA SOUZA', repasse: '1' };
  E.relatorios = [{ id: 'rUn2', nome: '794.pdf', tamanho: 1, hash: 'hUn2', unidadePasta: '2', grupoPasta: 'usg', caminhoPasta: '2026-12|05/USG/2/794.pdf', rel: { arquivo: '794.pdf', cab: { prestadorCod: '794', prestadorNome: 'HELENA FICTICIA SOUZA', repasse: '1', descricao: 'REPASSE USG', competencia: '12/2026', repasses: [] }, regs: [R], avisos: [], conferencias: [], ok: true } }];
});

// 1) Motor: com um só PDF do prestador, só serve para a unidade dele (ou se a unidade do PDF não for conhecida).
const M = await p.evaluate(() => {
  const { S: E, t } = window.__RM, un = x => x.unidadePasta || '', r = E.relatorios;
  return { u17: t.relatorioDaUnidade(r, { cod: '794', unidade: '17', grupo: 'usg' }, un), u17id: t.relatorioDaUnidade(r, { cod: '794', relId: 'rUn2', unidade: '17', grupo: 'usg' }, un),
    u2: t.relatorioDaUnidade(r, { cod: '794', unidade: '2', grupo: 'usg' }, un)?.rel?.id, semUn: t.relatorioDaUnidade(r, { cod: '794', unidade: '17' }, () => '')?.rel?.id };
});
ok(!M.u17.rel && M.u17.outras.join() === '2', `unidade 17: não usa o PDF da unidade 2 (outras: ${M.u17.outras})`);
ok(!M.u17id.rel, 'unidade 17: nem quando a rodada anterior aponta para o PDF da unidade 2');
ok(M.u2 === 'rUn2', 'unidade 2: usa o PDF dela');
ok(M.semUn === 'rUn2', 'PDF sem unidade conhecida (carregado à mão): continua servindo');

// 2) Conferir à mão o PDF da unidade 2 na unidade 17 pede confirmação; cancelar não registra rodada.
await p.evaluate(() => window.__RM.irPara('conferencia')); await p.waitForSelector('#cfRodar');
await p.selectOption('#cfRel', 'rUn2'); await p.waitForTimeout(150); await p.selectOption('#cfUn', '17'); await p.waitForTimeout(150);
await p.click('#cfRodar'); await p.waitForSelector('#dlg[open]');
const txt = await p.textContent('#dlgCorpo');
ok(/unidade 2/.test(txt) && /unidade 17/.test(txt) && /Sem relatório no MV/.test(txt), 'aviso: PDF da pasta da unidade 2 na unidade 17');
await p.click('#dlgBotoes button[value=""]').catch(async () => p.keyboard.press('Escape')); await p.waitForTimeout(300);
ok(await p.evaluate(() => !window.__RM.S.rodadas.some(r => String(r.unidadeCod) === '17')), 'cancelado: nenhuma rodada na unidade 17');

// 3) Recria o erro antigo (confirma) e depois «Abrir conferência» na unidade 17 vai para «Sem relatório no MV».
await p.click('#cfRodar'); await p.waitForSelector('#dlg[open]'); await p.click('#dlgBotoes button[value="ok"]');
await p.waitForFunction(() => window.__RM.S.rodadas.some(r => String(r.unidadeCod) === '17'), null, { timeout: 30000 }); await p.waitForTimeout(300);
await p.evaluate(() => window.__RM.irPara('conferencia/unidades')); await p.waitForSelector('[data-cuun="17"]'); await p.click('[data-cuun="17"]'); await p.waitForTimeout(200);
if (await p.$('[data-cugr="usg"]')) await p.click('[data-cugr="usg"]');
await p.waitForSelector('[data-cuabrir*="794"]'); await p.click('[data-cuabrir*="794"]'); await p.waitForSelector('#dlg[open]');
const corpo = await p.textContent('#dlgTitulo') + ' ' + await p.textContent('#dlgCorpo');
ok(/Sem relatório no MV/.test(corpo) && /2 laudo\(s\)/.test(corpo), 'unidade 17: abre «Sem relatório no MV» com os 2 laudos da unidade 17');
await p.click('#dlgBotoes button[value="abrir"]'); await p.waitForFunction(() => document.getElementById('cfRel')?.value?.startsWith('semrel|'), null, { timeout: 30000 });
const R = await p.evaluate(() => { const E = window.__RM.S; return { rel: document.getElementById('cfRel').value, mv: E.conf.res.linhas.filter(l => l.r).length, sl: E.conf.res.linhas.filter(l => l.status === 'so-laudo').length }; });
ok(R.mv === 0 && R.sl === 2, `conferência da unidade 17 sem linhas do MV da unidade 2 (MV ${R.mv}, só no laudo ${R.sl})`);
ok(!erros.length, 'sem erro de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
