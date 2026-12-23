// v3.0.0-alpha.15 — SOL-F19: quadro por prestador no Fechamento. As colunas saem dos dados (rodada, aceite, e-mail e NF
// no controle documental do Fluxo); «Aguardando terceiros» é marca à mão com motivo; clicar no cartão abre o menu da
// situação e «Abrir conferência»; aba «Quadro» no Excel de indicadores. Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
import { execFileSync } from 'child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname, out = raiz + 'test/saida/';
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
fs.mkdirSync(out, { recursive: true });
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];
const p = await (await b.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true })).newPage();
p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
await p.clock.install({ time: new Date('2026-11-17T10:00:00') });
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste Quadro')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
const okDlg = async (botao = 'ok') => { await p.waitForSelector('#dlg[open]'); await p.click(`#dlgBotoes button[value="${botao}"]`); await p.waitForFunction(() => !document.getElementById('dlg').open); await p.waitForTimeout(200); };
// Prestador 15 (USG, unidade 17) com 2 linhas conferidas; o checklist da competência iniciado no Fluxo.
await p.goto(html + '#fluxo'); await p.waitForSelector('#fxCriar'); await p.click('#fxCriar'); await p.waitForSelector('.marco');
await p.evaluate(() => {
  const { S } = window.__RM, d = n => new Date(Date.UTC(2026, 9, n)), dia = n => Math.round(d(n) / 864e5);
  const L = (i, pac, n) => ({ i, linhaPlanilha: i + 2, idLaudo: String(300 + i), unidade: 'AlphaSonic Palhano', paciente: pac, pn: pac, idPac: String(i), titulo: 'USG TIREOIDE', tn: 'USG TIREOIDE', descricao: '', data: d(n), dia: dia(n), convenio: 'UNIMED', modalidade: 'US', medico: 'DR X', mn: 'DR X' });
  S.apolo = { nome: 'apolo.xlsx', hash: 'h', laudos: [L(0, 'ANA PAULA ROCHA', 3), L(1, 'BRUNA LIMA COSTA', 4)] };
  S.eq.itens.push({ id: 'eqQ', codigo: '40901173', titulo: 'USG TIREOIDE', status: 'validada', escopo: { unidade: '*', modalidade: '*' }, historico: [], responsavel: 'T' });
  const R = (seq, pac, n, vl) => ({ seq, pagina: 1, codigo: '40901173', procDesc: 'US TIREOIDE', grupoNome: 'ULTRASSONOGRAFIA', conta: String(9000 + seq), atendimento: String(7000 + seq), paciente: pac, convenio: 'UNIMED', data: d(n), vlRepasse: vl, vlTotal: vl * 2, pct: .5, quant: 1, prestadorCod: '15', prestadorNome: 'DR X', repasse: '25022' });
  S.relatorios = [{ id: 'rQ', nome: 'mv.pdf', tamanho: 1, hash: 'hQ', unidadePasta: '17', grupoPasta: 'usg', rel: { arquivo: 'mv.pdf', cab: { prestadorCod: '15', prestadorNome: 'DR X', repasse: '25022', descricao: 'REPASSE USG', competencia: '11/2026', repasses: [] }, regs: [R(1, 'ANA PAULA ROCHA', 3, 10), R(2, 'BRUNA LIMA COSTA', 4, 20)], avisos: [], conferencias: [], ok: true } }];
  // Prestador de USG cadastrado (com faixa) e ainda sem relatório: «A conferir».
  S.cfg.prestadores.push({ cod: '77', nomeMV: 'DRA SEM RELATORIO', aliases: [], naoRealizaRepasse: false, regras: { faixaUSG: S.cfg.faixasUSG[0]?.id || 'f1' } });
  window.__RM.irPara('conferencia');
});
await p.waitForSelector('#cfRodar'); await p.selectOption('#cfUn', '17').catch(() => {}); await p.click('#cfRodar'); await p.waitForSelector('#cfAbas', { timeout: 15000 }); await p.waitForTimeout(200);
const coluna = () => p.evaluate(() => { const f = window.__RM.t.fechamentoAtual(); for (const t of ['usg', 'img', 'curitiba']) { const x = (f[t] || []).find(y => y.cod === '15'); if (x) return `${t}:${x.coluna}`; } return '-'; });
// Desde 23/12/2026 o Quadro não é aba: abre pelo botão «Ver como quadro» e, aberto, continua aberto ao voltar.
const abrirQuadro = async () => { await p.evaluate(() => window.__RM.irPara('fechamento')); await p.waitForSelector('#fhCorpo'); await p.waitForTimeout(150); if (await p.$('.quadro')) return; await p.click('[data-fsub="quadro"]'); await p.waitForSelector('.quadro'); };
const menu = async ac => { await p.click('.qd-card[data-sit$="|15"]'); await p.waitForSelector('#menuSit'); await p.click(`#menuSit [data-ac="${ac}"]`); await p.waitForTimeout(300); };
const naColuna = k => p.evaluate(k => !!document.querySelector(`.qd-col[data-col="${k}"] .qd-card[data-sit$="|15"]`), k);
const c1 = await coluna(); const tipo = c1.split(':')[0];
ok(c1.endsWith(':correcao'), `rodada sem aceite → «Em correção» (${c1})`);
await abrirQuadro();
const cols = await p.$$eval('.qd-col h3', e => e.map(x => x.textContent.replace(/\s*\d+$/, '').trim()));
ok(cols.join('|') === 'A conferir|Em correção|Aguardando terceiros|Com aceite|Enviado|NF recebida|Concluído', `subaba «Quadro» com as 7 colunas (${cols.join(' · ')})`);
ok(await naColuna('correcao'), 'cartão do DR X na coluna «Em correção»');
ok(await p.evaluate(() => !!document.querySelector('.qd-col[data-col="conferir"] .qd-card[data-sit$="|77"]')), 'prestador cadastrado sem relatório (77) fica em «A conferir»');
// Aceite → «Com aceite».
await p.evaluate(() => window.__RM.irPara('conferencia')); await p.waitForSelector('#cfAbas'); await p.click('#cfAba-aceite'); await p.waitForTimeout(150);
await p.click('#cfAceitar'); await p.waitForTimeout(300); if (await p.isVisible('#dlg[open]')) await okDlg();
ok((await coluna()).endsWith(':aceite'), `aceite → «Com aceite» (${await coluna()})`);
// Aguardando terceiros (marca à mão, com motivo) e tirar.
await abrirQuadro(); await menu('aguardando'); await p.waitForSelector('#dlg[open]');
await p.selectOption('#dlgCorpo select[name=quem]', 'medico'); await p.fill('#dlgCorpo input[name=motivo]', 'médico vai conferir os valores'); await okDlg();
ok((await coluna()).endsWith(':terceiros') && await naColuna('terceiros') && /Médico: médico vai conferir os valores/.test(await p.textContent('.qd-col[data-col="terceiros"]')), '«Aguardando terceiros…» pede de quem e o motivo; o cartão mostra os dois');
await p.screenshot({ path: out + 'quadro_fechamento.png' });
await menu('tirarAguardando'); ok((await coluna()).endsWith(':aceite'), 'tirar a marca: volta para «Com aceite»');
// E-mail → NF → Financeiro, pelo menu do cartão (grava no Fluxo).
await menu('relatorio'); ok((await coluna()).endsWith(':enviado') && await naColuna('enviado'), 'menu do cartão «E-mail enviado» → coluna «Enviado» (gravado no Fluxo)');
await menu('nfRecebida'); ok((await coluna()).endsWith(':nf'), '«NF recebida» → coluna «NF recebida»');
await menu('nfFinanceiro'); ok((await coluna()).endsWith(':concluido') && await naColuna('concluido'), '«NF encaminhada ao Financeiro» → «Concluído»');
const doc = await p.evaluate(t => window.__RM.S.fluxo.competencias['2026-11'].grupos[t].documental['15'], tipo);
ok(doc?.relatorio && doc?.nfRecebida && doc?.nfFinanceiro, 'as marcas ficam no controle documental do Fluxo (dono do dado)');
// Arrastar e soltar (v3.0.0-alpha.48): voltar desfaz as marcas da direita; pular etapas registra as do meio; Desfazer.
// A coluna de destino fica inteira na tela antes de arrastar: no GitHub (outra fonte, cartões mais altos) o fim do quadro
// passava da tela, o Playwright rolava a página no meio do arraste e o arraste não começava.
const arrastar = async destino => { await p.locator(`.qd-col[data-col="${destino}"]`).scrollIntoViewIfNeeded(); await p.locator('.qd-card[data-sit$="|15"]').dragTo(p.locator(`.qd-col[data-col="${destino}"]`)); await p.waitForTimeout(300); };
const confirmaDlg = async () => { await p.waitForSelector('#dlg[open]'); await p.click('#dlgBotoes button[value="ok"]'); await p.waitForTimeout(300); };
await arrastar('aceite'); await confirmaDlg();
ok((await coluna()).endsWith(':aceite') && await naColuna('aceite'), 'arrastar de «Concluído» para «Com aceite» (confirmando) desfaz e-mail e NFs');
await arrastar('conferir'); ok((await coluna()).endsWith(':aceite'), '«A conferir» não aceita cartão arrastado (segue a conferência)');
await arrastar('nf'); await confirmaDlg();
const d2 = await p.evaluate(t => window.__RM.S.fluxo.competencias['2026-11'].grupos[t].documental['15'], tipo);
ok((await coluna()).endsWith(':nf') && d2.relatorio && d2.nfRecebida && !d2.nfFinanceiro, 'pular de «Com aceite» para «NF recebida» registra e-mail e NF juntos');
await p.click('#aviso button'); await p.waitForTimeout(300);
ok((await coluna()).endsWith(':aceite'), '«Desfazer» no aviso volta o cartão para «Com aceite»');
await arrastar('concluido'); await confirmaDlg(); ok((await coluna()).endsWith(':concluido'), 'arrastar até «Concluído» registra as três marcas');
// Excel de indicadores com a aba «Quadro».
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#fhExp').then(() => p.click('#fhInd'))]); await dl.saveAs(out + 'quadro_indicadores.xlsx');
const q = JSON.parse(execFileSync('python3', ['-I', '-c', `import openpyxl,json,sys
wb=openpyxl.load_workbook(sys.argv[1],read_only=True); ws=wb['Quadro']; rows=[list(r) for r in ws.iter_rows(values_only=True)]
print(json.dumps({'cab':rows[0],'x':[r for r in rows if str(r[1])=='15']},default=str))`, out + 'quadro_indicadores.xlsx'], { encoding: 'utf8' }));
ok(q.cab[3] === 'Coluna do quadro' && q.x[0]?.[3] === 'Concluído', `Excel de indicadores: aba «Quadro» com a coluna de cada prestador (${q.x[0]?.[2]}: ${q.x[0]?.[3]})`);
// Planilha de controle: completa, só USG ou só IMG (alpha.73).
const abasDe = async parte => { await p.click('#fhExp'); await p.waitForSelector('#menuSit [data-parte]'); const [d] = await Promise.all([p.waitForEvent('download'), p.click(`#menuSit [data-parte="${parte}"]`)]); const a = out + `quadro_controle_${parte || 'completa'}.xlsx`; await d.saveAs(a);
  return { nome: d.suggestedFilename(), abas: JSON.parse(execFileSync('python3', ['-I', '-c', 'import openpyxl,json,sys; print(json.dumps(openpyxl.load_workbook(sys.argv[1],read_only=True).sheetnames))', a], { encoding: 'utf8' })) }; };
const pc = await abasDe(''), pu = await abasDe('usg'), pi = await abasDe('img'), pp = await abasDe('producao');
ok(pc.abas.length === 4 && /^REPASSE_TODOS_\d\d-\d{4}\.xlsx$/.test(pc.nome), `planilha completa: 4 abas (${pc.abas.join(', ')} · ${pc.nome})`);
ok(pu.abas.length === 1 && /^REPASSE USG/.test(pu.abas[0]) && /^REPASSE_USG_\d\d-\d{4}\.xlsx$/.test(pu.nome), `só USG: só a aba de USG (${pu.abas.join(', ')} · ${pu.nome})`);
ok(pi.abas.length === 2 && /^REPASSE IMG/.test(pi.abas[0]) && /^PRODUÇÃO USG CLASSE/.test(pi.abas[1]) && /^REPASSE_IMG_\d\d-\d{4}\.xlsx$/.test(pi.nome), `só IMG: IMG e produção (${pi.abas.join(', ')} · ${pi.nome})`);
ok(pp.abas.length === 1 && /^PRODUÇÃO USG CLASSE/.test(pp.abas[0]) && /^PRODUCAO_USG_CLASSIFICACAO_\d\d-\d{4}\.xlsx$/.test(pp.nome), `só produção USG e classe: só a aba de produção (${pp.abas.join(', ')} · ${pp.nome})`);
// Quadro sem aba própria; «Ver como lista» volta para a tabela (23/12/2026).
await abrirQuadro();
ok(!(await p.$('#subnav [data-fsub="quadro"]')), 'o Quadro não aparece como aba na barra do Fechamento');
await p.click('#qdLista'); await p.waitForTimeout(200);
ok(!(await p.$('.quadro')) && /^Repasse /.test(await p.textContent('#titulo')), '«Ver como lista» volta para a tabela do repasse');
await abrirQuadro();
// Abrir conferência a partir do cartão.
await menu('abrir'); await p.waitForFunction(() => location.hash === '#conferencia', null, { timeout: 5000 }).catch(() => {});
ok(await p.evaluate(() => location.hash) === '#conferencia', '«Abrir conferência» leva à Conferência do prestador');
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await b.close();
