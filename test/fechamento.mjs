// Teste da aba Fechamento: valores da última rodada com aceite, situação, ajustes do mês,
// avisos de regra (recolhíveis), «Copiar prévia», exportação em 4 abas (NF complementar por categoria) + indicadores e evidência no Fluxo.
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname, out = raiz + 'test/saida/', d = f => raiz + 'dados/' + f;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(), erros = [];
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
const p = await ctx.newPage();
await p.clock.install({ time: new Date('2026-10-30T10:00:00') });
p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste Fechamento')));
await p.goto(html + '#inicio');
await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
const S = expr => p.evaluate(expr);
const okDlg = async () => { await p.waitForSelector('#dlg[open]'); await p.click('#dlgBotoes button[value=ok]'); await p.waitForFunction(() => !document.getElementById('dlg').open); await p.waitForTimeout(200); };
const abrirFech = async (sub = 'usg') => { await p.goto(html + '#fechamento'); await p.waitForFunction(() => window.__RM); await p.evaluate(s => window.__RM.irPara('fechamento/' + s), sub); await p.waitForTimeout(250); };
const linhaPrest = cod => p.locator(`#fhCorpo tr:has(td:text-is("${cod}"))`).first();
// Linha do prestador + linha de detalhe dos avisos (recolhida por padrão).
const detPrest = cod => p.locator(`#fhCorpo tr.fh-det[data-det$="|${cod}"]`).first();
const comAvisos = async cod => (await linhaPrest(cod).textContent()) + ' ' + ((await detPrest(cod).count()) ? await detPrest(cod).textContent() : '');

// Regras do cadastro (planilha de controle) e fluxo da competência iniciado.
await p.goto(html + '#bases'); await p.waitForFunction(() => window.__RM); await p.evaluate(() => window.__RM.irPara('bases/prestadores'));
await p.setInputFiles('#prCtrlArq', d('repasse_10-2026_controle.xlsx')); await okDlg();
await p.goto(html + '#fluxo'); await p.waitForSelector('#fxCriar'); await p.click('#fxCriar'); await p.waitForSelector('.marco');

// 1) Sem rodada: todos «Sem valores», exportação como prévia.
await abrirFech();
const nSem = (await p.$$('#fhCorpo .fs-sem')).length;
ok(/PRÉVIA/.test(await p.textContent('#pag-fechamento .aviso-fixo')) && nSem === 33, `sem rodadas: ${nSem} prestadores de USG «Sem valores» e fechamento em prévia`);
const faixas = await p.$$eval('#fhCorpo tr.fh-faixa', trs => trs.map(tr => [...tr.cells].map(c => c.textContent.trim()).filter(Boolean).join('|')));
ok(faixas.some(f => f === 'Repasse médicos geral|44%|49%|40%|40%|44%|42%') && faixas.some(f => f === 'Repasse com acréscimo de 2%|46%|51%|42%|42%|46%|44%'), `percentuais da faixa embaixo de cada unidade (${faixas[0]})`);
// Ao rolar a tabela para baixo, o cabeçalho continua por cima dos nomes (SOL-F27).
await p.$eval('#fhCorpo .tw', el => { el.scrollTop = 400; }); await p.waitForTimeout(150);
const topo = await p.$eval('#fhCorpo th.fh-nome', th => { const r = th.getBoundingClientRect(); const e = document.elementFromPoint(r.left + 10, r.top + r.height / 2); return e === th || th.contains(e); });
ok(topo, 'ao rolar, o cabeçalho «Prestador» fica por cima das linhas');
await p.$eval('#fhCorpo .tw', el => { el.scrollTop = 0; });

// 2) Conferência do relatório de USG do prestador 15 na unidade 1 (sem aceite → Verificar).
await p.goto(html + '#inicio');
await p.setInputFiles('#inMV', [d('mv_usg_medico15_unidade1.pdf')]); await p.waitForFunction(() => window.__RM.S.relatorios.length === 1, null, { timeout: 60000 });
await p.setInputFiles('#inApolo', d('apolo_09-2026.xlsx')); await p.waitForFunction(() => !!window.__RM.S.apolo, null, { timeout: 60000 });
await p.goto(html + '#conferencia'); await p.waitForSelector('#cfRodar'); await p.selectOption('#cfUn', '1'); await p.click('#cfRodar'); await p.waitForSelector('#cfTab table');
await abrirFech();
const l15 = await comAvisos('15');
ok(/Verificar/.test(l15) && /4\.926,59/.test(l15) && /sem aceite na\(s\) unidade\(s\) 1/.test(l15), 'rodada sem aceite: valor 4.926,59 (igual ao PDF) como prévia e situação «Verificar»');

// Avisos recolhidos: botão com a contagem; clicar abre o detalhe e clicar de novo fecha.
const btAv = linhaPrest('15').locator('[data-avisos]');
ok(/⚠ \d+ avisos?/.test(await btAv.textContent()) && await detPrest('15').isHidden(), `avisos recolhidos por padrão (${(await btAv.textContent()).trim()})`);
await btAv.click(); await p.waitForTimeout(150);
ok(await detPrest('15').isVisible() && /sem aceite na\(s\) unidade\(s\) 1/.test(await detPrest('15').textContent()), 'clicar abre a lista de avisos embaixo da linha');
await p.screenshot({ path: out + 'fechamento_avisos.png' });
await btAv.click(); await p.waitForTimeout(150);
ok(await detPrest('15').isHidden(), 'clicar de novo recolhe');
await linhaPrest('15').locator('td.fh-nome').click(); await p.waitForTimeout(150);
ok(await detPrest('15').isVisible(), 'clicar na linha também abre'); await linhaPrest('15').locator('td.fh-nome').click();

// 3) Aceite → «Conferido · a enviar»; exportação final.
// Aceite pela aba «Aceite do relatório» (desde 23/12/2026 é o único lugar; Rodadas leva para lá).
await p.goto(html + '#conferencia'); await p.waitForSelector('#cfRodar');
if (!(await p.$('[data-cfaba="aceite"]'))) { await p.selectOption('#cfUn', '1'); await p.click('#cfRodar'); await p.waitForSelector('#cfTab table'); }
await p.click('[data-cfaba="aceite"]'); await p.waitForSelector('#cfAceiteObs');
if (await p.$('#cfReli')) await p.check('#cfReli');
await p.fill('#cfAceiteObs', 'pendências por equivalência ainda não validada'); await p.click('#cfAceitar'); await p.waitForSelector('.aceite-box.feito');
await abrirFech();
ok(/Conferido/.test(await linhaPrest('15').textContent()) && await p.isVisible('text=versão final'), 'com aceite: «Conferido · a enviar» e exportação final');
ok(!/linha\(s\) de USG/.test(await comAvisos('15')), 'percentual de USG do relatório bate com a faixa geral (44% na unidade 1)');

// 4) Ajustes do mês: plantão e desconto com observação.
await linhaPrest('15').locator('[data-aj$="|plantao"]').fill('725'); await linhaPrest('15').locator('[data-aj$="|plantao"]').dispatchEvent('change'); await p.waitForTimeout(250);
await linhaPrest('15').locator('[data-aj$="|descontos"]').fill('100'); await linhaPrest('15').locator('[data-aj$="|descontos"]').dispatchEvent('change'); await p.waitForTimeout(250);
await linhaPrest('15').locator('[data-aj$="|obs"]').fill('adiantamento parcela 1/3'); await linhaPrest('15').locator('[data-aj$="|obs"]').dispatchEvent('change'); await p.waitForTimeout(250);
const t15 = await linhaPrest('15').textContent();
ok(/5\.651,59/.test(t15) && /5\.551,59/.test(t15), 'total = 4.926,59 + plantão 725 = 5.651,59; total geral − 100 = 5.551,59');
ok(/R\$ 2\.000,00|2\.000,00/.test(await linhaPrest('5').textContent()) && /Sem valores/.test(await linhaPrest('5').textContent()), 'BOARD do cadastro aparece mesmo sem relatório (Gustavo: 2.000,00)');

// 5) Copiar prévia.
await linhaPrest('15').locator('[data-copiar]').click(); await p.waitForTimeout(300);
const clip = await p.evaluate(() => navigator.clipboard.readText());
ok(/Prestador: 15 - /.test(clip) && /1- ULTRAMED APUCARANA \(HPA\) \(CNPJ 10\.304\.593\/0001-33\): R\$ 4\.926,59/.test(clip) && /PLANTÃO \(CNPJ 10\.304\.593\/0001-33\): R\$ 725,00/.test(clip) && /Total geral bruto: R\$ 5\.551,59/.test(clip) && /Pagamento previsto: 15\/10\/2026/.test(clip), 'prévia do e-mail com CNPJ por unidade, plantão, desconto e data de pagamento');
await p.screenshot({ path: out + 'fechamento_usg.png' });

// 6) IMG: classe fixa e blocos manuais.
// «Ajustes do mês» (descontos, NFs e observações) é seção recolhida desde 23/12/2026.
const abrirAjustes = t => p.evaluate(t => { const d = document.querySelector(`details[data-ajustes="${t}"]`); if (d) d.open = true; }, t);
await abrirFech('img');
ok(/Marcelo Miyazaki Yoshida/.test(await p.textContent('#fhCorpo')) && /fixa/.test(await linhaPrest('15').textContent()), 'IMG lista os prestadores do cadastro com classe fixa');
ok(/pela produção: [ABCD]/.test(await linhaPrest('15').textContent()), 'classe fixa mostra também a classe calculada pela produção, para análise');
ok(!/Gilson/i.test(await p.textContent('#fhCorpo')), 'médicos V3 saíram do IMG');
// NF complementar (F28): Curso Cetrus com prestador do cadastro; a categoria traz a unidade 17 e R$ 1.000 por período.
await abrirAjustes('img'); await p.click('[data-nf-nova="img"]'); await p.waitForSelector('#dlg[open]');
await p.fill('#dlgCorpo [name="prestador"]', 'henrique pini'); await p.waitForSelector('#dlgCorpo .busca-lista:not([hidden])'); await p.press('#dlgCorpo [name="prestador"]', 'Enter');
await p.fill('#dlgCorpo [name="categoria"]', 'Curso Cetrus'); await p.dispatchEvent('#dlgCorpo [name="categoria"]', 'change');
await p.fill('#dlgCorpo [name="quantidade"]', '4');
const nfForm = await S(() => [document.querySelector('#dlgCorpo [name="cod"]').value, document.querySelector('#dlgCorpo [name="unidade"]').value, document.querySelector('#dlgCorpo [name="valorUnitario"]').value]);
ok(nfForm.join() === '10175,17,1000', `formulário: código do cadastro, unidade 17 e R$ 1.000 da categoria (${nfForm})`);
await p.click('#dlgBotoes button[value=ok]'); await p.waitForTimeout(300);
const nf = await S(() => window.__RM.S.compReg.itens['2026-10'].fechamento.nfs[0]);
ok(nf && nf.valor === 4000 && nf.tipo === 'img' && nf.unidade === '17' && /Henrique/i.test(nf.nome), 'NF complementar gravada: 4 × R$ 1.000 = R$ 4.000, unidade 17');
ok(/Curso Cetrus/.test(await p.textContent('.nf-cartao')) && /4\.000,00/.test(await p.textContent('.nf-cartao')), 'cartão mostra a NF com uma coluna por categoria');
// Sem unidade/CNPJ não grava.
await abrirAjustes('img'); await p.click('[data-nf-nova="img"]'); await p.waitForSelector('#dlg[open]');
await p.fill('#dlgCorpo [name="cod"]', '5'); await p.fill('#dlgCorpo [name="categoria"]', 'Reajuste nova'); await p.fill('#dlgCorpo [name="valor"]', '300');
await p.click('#dlgBotoes button[value=ok]'); await p.waitForTimeout(300);
ok(/unidade\/CNPJ/.test(await p.textContent('#aviso')) && await S(() => window.__RM.S.compReg.itens['2026-10'].fechamento.nfs.length) === 1, 'CNPJ de emissão obrigatório');
// Segunda categoria (Laudos PET-CT) para conferir a exportação por categoria.
await p.click('#dlgBotoes button[value=""]').catch(() => {}); await p.waitForTimeout(150);
await abrirAjustes('img'); await p.click('[data-nf-nova="img"]'); await p.waitForSelector('#dlg[open]');
await p.fill('#dlgCorpo [name="cod"]', '5'); await p.fill('#dlgCorpo [name="prestador"]', 'GUSTAVO ANDRADE DE MARGALHO'); await p.fill('#dlgCorpo [name="categoria"]', 'Laudos PET-CT');
await p.selectOption('#dlgCorpo [name="unidade"]', '17'); await p.fill('#dlgCorpo [name="valor"]', '1500');
await p.click('#dlgBotoes button[value=ok]'); await p.waitForTimeout(300);
ok(await S(() => window.__RM.S.compReg.itens['2026-10'].fechamento.nfs.length) === 2, 'NF de Laudos PET-CT incluída');
// Curitiba (V3): sub-aba própria com os médicos V3 e NF complementar.
await abrirFech('curitiba');
ok(/Gilson/i.test(await p.textContent('#fhCorpo')) && !!(await p.$('[data-nf-nova="curitiba"]')), 'sub-aba Curitiba (V3) com os médicos V3 e NF complementar');
await abrirFech('img');
await p.screenshot({ path: out + 'fechamento_img.png' });

// 7) Produção e indicadores.
await abrirFech('producao');
const prod = await linhaPrest('15').textContent();
ok(/A/.test(prod) && /fixo classe A · pela produção: [ABCD]/.test(prod), 'produção e classe: Marcelo com classe fixa A e a calculada ao lado');
await abrirFech('indicadores');
ok(/total USG/.test(await p.textContent('#fhCorpo')) && /5\.551,59/.test(await p.textContent('#fhCorpo')), 'indicadores: total de USG');

// 8) Exportação: três abas no layout da planilha de controle + indicadores à parte.
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#fhExp').then(() => p.click('#menuSit [data-parte=""]'))]);
const arq = out + 'fechamento.xlsx'; await dl.saveAs(arq);
const x = JSON.parse(execFileSync('python3', ['-I', '-c', `import openpyxl,json,sys
wb=openpyxl.load_workbook(sys.argv[1]); u=wb.worksheets[0]
linha=[r for r in u.iter_rows(values_only=True) if r[0]==15][0]
form=[c.value for c in u[[c.row for c in u['A'] if c.value==15][0]] if isinstance(c.value,str) and c.value.startswith('=')]
print(json.dumps({'abas':wb.sheetnames,'linha':[v for v in linha if v is not None],'form':form,'leg':any(r[1]=='Concluído' for r in u.iter_rows(values_only=True)),'mesc':[str(m) for m in u.merged_cells.ranges],'fmt':u.cell(row=[c.row for c in u['A'] if c.value==15][0],column=3).number_format,'zoom':u.sheet_view.zoomScale,'est':{'fonte':u['A3'].font.name,'cab':u['C3'].fill.fgColor.rgb,'desc':u[[c for c in u[3] if c.value=='DESCONTOS'][0].coordinate].fill.fgColor.rgb,'geral':u[[c for c in u[3] if c.value=='TOTAL GERAL BRUTO'][0].coordinate].fill.fgColor.rgb,'cnpj':u['C4'].fill.fgColor.rgb,'nome':u.cell(row=[c.row for c in u['A'] if c.value==15][0],column=2).fill.fgColor.rgb,'valor':[c for c in u[[c.row for c in u['A'] if c.value==15][0]][2:] if isinstance(c.value,(int,float)) and c.value][0].fill.fgColor.rgb,'vazio':[c for c in u[[c.row for c in u['A'] if c.value==15][0]][2:] if c.value is None][0].fill.fgColor.rgb,'titulo':u['A2'].font.b and u['A2'].font.i}}))`, arq]).toString());
x.nome = dl.suggestedFilename();
ok(JSON.stringify(x.abas) === JSON.stringify(['REPASSE USG 15-10-2026', 'REPASSE IMG 30-10-2026', 'REPASSE CURITIBA 30-10-2026', 'PRODUÇÃO USG CLASSE 10-2026']), `abas: ${x.abas.join(', ')}`);
// Planilha de controle só USG ou só IMG (IMG leva a aba de produção/classe).
const abasDe = async parte => { await p.click('#fhExp'); const [d] = await Promise.all([p.waitForEvent('download'), p.click(`#menuSit [data-parte="${parte}"]`)]); const a = out + `fechamento_${parte}.xlsx`; await d.saveAs(a);
  return { nome: d.suggestedFilename(), abas: JSON.parse(execFileSync('python3', ['-I', '-c', 'import openpyxl,json,sys; print(json.dumps(openpyxl.load_workbook(sys.argv[1]).sheetnames))', a]).toString()) }; };
const sU = await abasDe('usg'), sI = await abasDe('img');
ok(JSON.stringify(sU.abas) === '["REPASSE USG 15-10-2026"]' && sU.nome === 'REPASSE_USG_10-2026.xlsx', `só USG: uma aba (${sU.abas.join(', ')} · ${sU.nome})`);
ok(JSON.stringify(sI.abas) === '["REPASSE IMG 30-10-2026","PRODUÇÃO USG CLASSE 10-2026"]' && sI.nome === 'REPASSE_IMG_10-2026.xlsx', `só IMG: IMG e produção (${sI.abas.join(', ')} · ${sI.nome})`);
ok(x.mesc.includes('A2:M2') && x.mesc.includes('A3:B3') && x.mesc.includes('K3:K5') && x.mesc.includes('I4:I5') && x.fmt.includes('R$') && !x.zoom, `layout do modelo de 11/12/2026: mesclagens, formato contábil R$ e zoom 100% (${x.mesc.slice(0, 6).join(' ')})`);
ok(x.est.fonte === 'Aptos Display' && x.est.cab === 'FFB2ECB5' && x.est.desc === 'FFF16579' && x.est.geral === 'FFFFFF99' && x.est.cnpj === 'FFBEE8C9' && x.est.nome === 'FFFFFF99' && x.est.valor === 'FFD9F2D0' && x.est.vazio === '00000000' && x.est.titulo, `cores e fonte do modelo (${JSON.stringify(x.est)})`);
ok(x.nome === 'REPASSE_TODOS_10-2026.xlsx', `nome padrão da planilha completa (${x.nome})`);
ok(x.linha.includes(4926.59) && x.linha.includes(725) && x.form.length === 2 && x.leg, `linha do prestador 15 com valor, plantão e fórmulas de total (${JSON.stringify(x.linha.slice(0, 6))})`);
const nfx = JSON.parse(execFileSync('python3', ['-I', '-c', `import openpyxl,json,sys
wb=openpyxl.load_workbook(sys.argv[1]); w=wb.worksheets[1]
rows=[[c.value for c in r] for r in w.iter_rows()]
tit=[v for r in rows for v in r if isinstance(v,str) and v.startswith('NF COMPLEMENTAR')]
hen=[[v for v in r if v not in (None,'')] for r in rows if 10175 in r]
print(json.dumps({'tit':tit,'hen':hen}))`, arq]).toString());
ok(nfx.tit.length === 2 && nfx.tit.some(t => /^NF COMPLEMENTAR — CURSO CETRUS — 17- /.test(t)) && nfx.tit.some(t => /^NF COMPLEMENTAR — LAUDOS PET-CT — 17- /.test(t)), `NF complementar exportada em um bloco por categoria (${nfx.tit.join(' | ')})`);
ok(nfx.hen.at(-1)?.[0] === 10175 && nfx.hen.at(-1)?.[2] === 4 && nfx.hen.at(-1)?.[3] === 1000 && /^=E\d+\*F\d+$/.test(nfx.hen.at(-1)?.[4]), `Curso Cetrus: quantidade 4 × R$ 1.000 com fórmula (${JSON.stringify(nfx.hen.at(-1))})`);
const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('#fhExp').then(() => p.click('#fhInd'))]);
ok(/^Indicadores_fechamento_10-2026/.test(dl2.suggestedFilename()), 'indicadores exportados à parte');
// Evidência no Fluxo (não conclui a etapa).
const ev = await S(() => { const t = window.__RM.S.fluxo.competencias['2026-10'].grupos.usg.tarefas.envio; return [t.evidencias?.length, t.status].join(); });
ok(ev === '1,ni', `evidência registrada na etapa de envio de USG sem concluí-la (${ev})`);

// 9) Variação × competência anterior: rodada de 09/2026 com metade do valor.
await S(() => { const r = window.__RM.S.rodadas.at(-1), c = JSON.parse(JSON.stringify(r)); c.id = 'rodant'; c.chaveCompetencia = '2026-09'; c.em = '2026-09-20T10:00:00Z'; c.linhas.forEach(l => { l.vlRepasse = l.vlRepasse / 2; }); window.__RM.S.rodadas.push(c); return window.__RM.t.dbGravar(c); });
await abrirFech();
ok(/variação de \+/.test(await comAvisos('15')), 'aviso de variação acima de 30% contra a competência anterior');
// 10) Situação com ação manual (F32).
const menu = async () => { await linhaPrest('15').locator('[data-sit]').click(); await p.waitForSelector('#menuSit'); };
await menu();
await p.screenshot({ path: out + 'fechamento_menu_situacao.png' });
ok(/Marcar para verificar/.test(await p.textContent('#menuSit')) && /Situação calculada: Conferido/.test(await p.textContent('#menuSit')), 'menu da situação abre no selo');
await p.click('#menuSit [data-ac="relatorio"]'); await p.waitForTimeout(400);
ok(/E-mail enviado/.test(await linhaPrest('15').textContent()) && await S(() => window.__RM.S.fluxo.competencias['2026-10'].grupos.usg.documental['15'].relatorio) === '2026-10-30', '«E-mail enviado» grava a data no controle documental do Fluxo');
await menu(); await p.click('#menuSit [data-ac="verificar"]'); await p.waitForSelector('#dlg[open]');
await p.fill('#dlgCorpo [name="motivo"]', 'conferir plantão com a escala'); await p.click('#dlgBotoes button[value=ok]'); await p.waitForTimeout(400);
const l15b = await linhaPrest('15').textContent();
ok(/Verificar ✎/.test(l15b) && /conferir plantão com a escala/.test(l15b), 'marca manual «Verificar» com motivo por cima do calculado');
await menu(); ok(/Situação calculada: E-mail enviado/.test(await p.textContent('#menuSit')), 'menu mostra a situação calculada por baixo da marca');
await p.click('#menuSit [data-ac="tirar"]'); await p.waitForTimeout(400);
ok(/E-mail enviado/.test(await linhaPrest('15').textContent()) && !/✎/.test(await linhaPrest('15').textContent()), 'tirar a marca volta ao calculado');
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
