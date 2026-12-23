// Padrão de telas no Fechamento, Início e Unidades (v3.0.0-alpha.101, prévias de 23/12/2026):
// Fechamento com «Exportar ▾» único, data de pagamento e «Ajustes do mês» recolhido; Início com 4 linhas no Andamento e
// «Filtros ▾»; Unidades em lista com «Editar», janela com um «Salvar» só, erro embaixo do campo e «Excluir» com confirmação.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const b = await chromium.launch(), erros = [];
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const p = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
p.on('pageerror', e => erros.push(e.message));
await p.clock.install({ time: new Date('2026-12-23T10:00:00') });
await p.goto(html + '#inicio'); await p.waitForFunction(() => window.__RM);
await p.evaluate(() => { window.__RM.S.operador = 'Teste'; });

// Fechamento › Repasse USG
await p.evaluate(() => window.__RM.irPara('fechamento/usg')); await p.waitForSelector('#fhExp');
ok(!(await p.$('#pag-fechamento h2.fx-titulo')), 'Fechamento: sem o segundo título («Fechamento da competência…»)');
ok((await p.$$('#pag-fechamento > .aviso-fixo')).length <= 1, 'Fechamento: no máximo um aviso fixo');
ok(/Exportar/.test(await p.textContent('#fhExp')) && !(await p.isVisible('#fhInd').catch(() => false)), 'Fechamento: um botão «Exportar ▾» no topo');
await p.click('#fhExp'); await p.waitForSelector('#menuSit');
const menu = await p.textContent('#menuSit');
ok(/Completa da competência/.test(menu) && /Resumo do mês/.test(menu) && /Pasta da competência/.test(menu), '«Exportar ▾» junta planilha de controle, resumo do mês e pasta da competência');
await p.keyboard.press('Escape'); await p.mouse.click(5, 5);
const pag = await p.evaluate(() => document.querySelector('.fh-pagto')?.textContent || '');
ok(/^Pagamento \d{2}\/\d{2}\/\d{4}$/.test(pag), `data de pagamento ao lado da situação (${pag})`);
ok(await p.isVisible('.fh-topo .fh-quadro'), '«Ver como quadro» no topo do repasse');
const aj = await p.evaluate(() => { const d = document.querySelector('details[data-ajustes="usg"]'); return d ? [d.open, d.querySelector('summary').textContent] : null; });
ok(aj && aj[0] === false && /Ajustes do mês · \d+ descontos? · \d+ NFs? complementar(es)? · (com|sem) observações/.test(aj[1]), `«Ajustes do mês» recolhido (${aj && aj[1]})`);
await p.click('details[data-ajustes="usg"] > summary');
ok(await p.isVisible('#fhObsUSG') && await p.isVisible('[data-nf-nova="usg"]'), 'aberto: descontos, NFs complementares e observações');
await p.evaluate(() => window.__RM.irPara('fechamento/img')); await p.evaluate(() => window.__RM.irPara('fechamento/usg')); await p.waitForSelector('details[data-ajustes="usg"]');
ok(await p.evaluate(() => document.querySelector('details[data-ajustes="usg"]').open), 'fica aberto ao voltar para a tela');
ok(await p.isVisible('details.fh-como') && !(await p.isVisible('details.fh-como p')), 'explicação em «Como funciona», recolhido');

// Início
await p.evaluate(() => window.__RM.irPara('inicio')); await p.waitForSelector('.painel-comp');
const and = await p.evaluate(() => [...document.querySelectorAll('.painel-comp .card')].find(c => /Andamento/.test(c.querySelector('h3')?.textContent || '')));
const linhas = await p.evaluate(() => { const c = [...document.querySelectorAll('.painel-comp .card')].find(c => /Andamento/.test(c.querySelector('h3')?.textContent || '')); return [...c.querySelectorAll(':scope > .l')].map(l => l.firstElementChild.firstChild.textContent.trim()); });
ok(linhas.length <= 4 && !(await p.$('.hist-cob')), `Andamento com até 4 linhas, sem o histórico (${linhas.join(' · ')})`);

// Bases › Unidades
await p.evaluate(() => window.__RM.irPara('bases/unidades')); await p.waitForSelector('[data-un-ed="0"]');
ok(!(await p.$('#pag-bases .un-lista input')), 'Unidades: lista sem caixas de texto');
const n0 = await p.evaluate(() => window.__RM.S.cfg.unidades.length);
await p.click('#unAdd'); await p.waitForSelector('#dlg[open]');
ok((await p.$$('#dlgCorpo .obrig')).length === 2, 'janela: código e nome marcados com *');
await p.fill('#dlgCorpo [name="cod"]', '1'); await p.click('#dlgBotoes button[value=ok]'); await p.waitForSelector('#dlg[open] .campo-erro');
const errs = await p.$$eval('#dlgCorpo .campo-erro', l => l.map(x => x.textContent).join(' | '));
ok(/Já existe a unidade 1/.test(errs) && /Informe o nome/.test(errs), `erro embaixo do campo (${errs})`);
await p.fill('#dlgCorpo [name="cod"]', '99'); await p.fill('#dlgCorpo [name="nome"]', 'Unidade Teste'); await p.fill('#dlgCorpo [name="cnpj"]', '12345678000190'); await p.fill('#dlgCorpo [name="pctMed"]', '41');
await p.click('#dlgBotoes button[value=ok]'); await p.waitForFunction(() => !document.getElementById('dlg').open); await p.waitForTimeout(200);
const u = await p.evaluate(() => window.__RM.S.cfg.unidades.find(x => x.cod === '99'));
ok(u && u.cnpj === '12.345.678/0001-90' && u.pctUSG.medico === 0.41, `nova unidade salva com o CNPJ formatado e o % (${u && u.cnpj})`);
const i99 = await p.evaluate(() => window.__RM.S.cfg.unidades.findIndex(x => x.cod === '99'));
await p.click(`[data-un-ed="${i99}"]`); await p.waitForSelector('#dlg[open]');
await p.click('#dlgBotoes button[value=excluir]'); await p.waitForFunction(() => /Excluir a unidade 99/.test(document.getElementById('dlgTitulo').textContent));
await p.click('#dlgBotoes button[value=ok]'); await p.waitForTimeout(300);
ok(await p.evaluate(n => window.__RM.S.cfg.unidades.length === n && !window.__RM.S.cfg.unidades.some(x => x.cod === '99'), n0), '«Excluir unidade…» pede confirmação e exclui');

ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.slice(0, 5).join(' | ') : ''));
await b.close();
