// Ficha do prestador (v3.0.0-alpha.105, prévia de 23/12/2026): «Abrir ficha» em Bases › Prestadores e regras abre uma janela
// com as abas Identificação · Repasse · Contrato · Marcações e um «Salvar ficha» só; obrigatórios com *, erro embaixo do
// campo, máscaras de CPF/CNPJ/telefone e exceções do IMG em linhas. A identificação fica no cadastro dos Contratos.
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
await p.evaluate(() => { const { S } = window.__RM; S.operador = 'Teste'; S.cfg.prestadores.push({ cod: '915', nomeMV: 'ANA FICTICIA RIBEIRO', aliases: [], origem: 'manual' }); });
await p.evaluate(() => window.__RM.irPara('bases/prestadores'));
const i = await p.evaluate(() => window.__RM.S.cfg.prestadores.findIndex(x => x.cod === '915'));
await p.click(`[data-regras="${i}"]`); await p.waitForSelector('#dlg[open]');
ok(/Abrir ficha/.test(await p.textContent(`[data-regras="${i}"]`)), 'botão «Abrir ficha» na lista');
const abas = await p.$$eval('#dlgCorpo [data-ficha-aba]', l => l.map(x => x.textContent.trim()));
ok(abas.join('|').startsWith('Identificação|Repasse|Contrato|Marcações'), `quatro abas (${abas.join(' · ')})`);
ok(/Sem contrato/.test(await p.textContent('#dlgCorpo .ficha-topo')), 'selo «Sem contrato» no topo da ficha');
ok((await p.$$('#dlgCorpo [data-painel="ident"] .obrig')).length === 2, 'nome e código com *');
// Erros embaixo do campo.
await p.fill('#dlgCorpo [name="nomeMV"]', ''); await p.fill('#dlgCorpo [name="email"]', 'ana.ribeiro@clinica'); await p.fill('#dlgCorpo [name="cpf"]', '123');
await p.click('#dlgBotoes button[value=ok]'); await p.waitForSelector('#dlg[open] .campo-erro');
const e1 = await p.$$eval('#dlgCorpo .campo-erro', l => l.map(x => x.textContent).join(' | '));
ok(/Informe o nome/.test(e1) && /Falta o final do e-mail/.test(e1) && /11 números/.test(e1), `erros embaixo do campo (${e1})`);
// Correção, máscaras e exceção do IMG em linha.
await p.fill('#dlgCorpo [name="nomeMV"]', 'ANA FICTICIA RIBEIRO'); await p.fill('#dlgCorpo [name="email"]', 'ana@clinica.com.br');
await p.fill('#dlgCorpo [name="cpf"]', '12345678900'); await p.fill('#dlgCorpo [name="telefone"]', '43998765432'); await p.fill('#dlgCorpo [name="cnpj"]', '12345678000190'); await p.fill('#dlgCorpo [name="crm"]', 'PR 34.567');
await p.click('#dlgCorpo [data-ficha-aba="repasse"]'); await p.click('#fichaExcAdd');
await p.selectOption('#dlgCorpo [name^="exc_exame_"]', 'MAMO'); await p.fill('#dlgCorpo [name^="exc_valor_"]', '18');
await p.click('#dlgCorpo [data-ficha-aba="marcas"]'); await p.check('#dlgCorpo [name="participaIMG"]'); await p.check('#dlgCorpo [name="fora"]');
await p.click('#dlgBotoes button[value=ok]'); await p.waitForFunction(() => !document.getElementById('dlg').open); await p.waitForTimeout(400);
const r = await p.evaluate(() => { const { S } = window.__RM, x = S.cfg.prestadores.find(y => y.cod === '915'); return { exc: JSON.stringify(x.regras.excecoesIMG), img: x.regras.participaIMG, foraL: (S.cfg.parametros.prestadoresForaCorrecao || []).includes('915') }; });
ok(r.exc === '[{"exame":"MAMO","valor":18}]' && r.img === true, `regras gravadas: exceção MAMO R$ 18 e IMG (${r.exc})`);
ok(r.foraL, 'marcação «Fora da correção» grava na lista de Configurações');
const pc = await p.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /contrato/i.test(k))) || '{}').prestadores?.find(x => x.cod === '915') || null);
ok(pc && pc.cpf === '123.456.789-00' && pc.telefone === '(43) 99876-5432' && pc.cnpj === '12.345.678/0001-90' && pc.email === 'ana@clinica.com.br', `identificação no cadastro dos Contratos, com máscaras (${pc && [pc.cpf, pc.telefone, pc.cnpj].join(' · ')})`);
// Reabrir: dados voltam preenchidos.
await p.click(`[data-regras="${i}"]`); await p.waitForSelector('#dlg[open]');
ok(await p.inputValue('#dlgCorpo [name="crm"]') === 'PR 34.567' && (await p.$$('#dlgCorpo [data-exc]')).length === 1, 'ao reabrir, identificação e exceção voltam preenchidas');
await p.click('#dlgBotoes button[value=""]');
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.slice(0, 5).join(' | ') : ''));
await b.close();
