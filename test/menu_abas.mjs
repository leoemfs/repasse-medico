// Teste do menu em áreas e das telas abertas em abas no topo, como no MV (v3.0.0-alpha.100, parte 1; prévia aprovada em
// 23/12/2026). A área abre e fecha os subitens (▸/▾); o subitem abre a tela numa aba no topo; × fecha; Início fica fixo;
// no máximo 8 abas; as abas ficam lembradas; trocar a subaba dentro da tela troca a aba atual; #rota/subaba abre direto.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname, out = raiz + 'test/saida/';
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const b = await chromium.launch(), erros = [];
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const p = await (await b.newContext({ viewport: { width: 1366, height: 820 } })).newPage();
p.on('pageerror', e => erros.push(e.message));
await p.goto(html + '#inicio'); await p.waitForFunction(() => window.__RM);
const abas = () => p.$$eval('#abasTopo .aba-topo', l => l.map(a => (a.classList.contains('on') ? '*' : '') + a.firstChild.textContent.trim()));
const subsVisiveis = area => p.$$eval(`.nav-subs[data-subs="${area}"] a`, l => l.filter(a => a.offsetParent).map(a => a.textContent.trim()));
const abrirSub = async (area, tela) => { if (!(await p.isVisible(`.nav a.nav-sub[data-tela="${tela}"]`))) await p.click(`.nav a[data-pag="${area}"]`); await p.click(`.nav a.nav-sub[data-tela="${tela}"]`); await p.waitForTimeout(300); };

ok((await abas()).join() === '*Início', 'começa só com a aba Início, sem ×: ' + (await abas()).join(' | '));
ok(!(await p.$('[data-fechar-aba="inicio"]')), 'Início não tem ×');
ok(await p.evaluate(() => document.querySelectorAll('.nav a[data-pag]').length) === 9, 'o menu continua com as mesmas 9 áreas e itens');
ok(!(await subsVisiveis('conferencia')).length, 'áreas começam fechadas (▸)');
await p.click('.nav a[data-pag="conferencia"]');
ok((await subsVisiveis('conferencia')).join() === 'Conferência cruzada,Correção de prestador,Prestadores por unidade,Histórico de rodadas,Produção por pessoa', 'clicar na área mostra as telas: ' + (await subsVisiveis('conferencia')).join(' | '));
ok(await p.textContent('#titulo') === 'Início' && await p.getAttribute('.nav a[data-pag="conferencia"]', 'aria-expanded') === 'true', 'a área só abre (▾), não troca de tela');
await p.click('.nav a[data-pag="conferencia"]');
ok(!(await subsVisiveis('conferencia')).length, 'clicar de novo fecha a área');

await abrirSub('conferencia', 'correcao');
ok(await p.evaluate(() => !document.getElementById('pag-correcao').hidden) && (await abas()).join() === 'Início,*Correção de prestador', 'subitem abre a tela numa aba nova: ' + (await abas()).join(' | '));
ok(await p.$eval('.nav a.nav-sub[data-tela="correcao"]', a => a.classList.contains('on')), 'subitem da tela aberta fica marcado');
await abrirSub('conferencia', 'conferencia/unidades');
ok(await p.textContent('#titulo') === 'Prestadores por unidade' && await p.evaluate(() => !!document.querySelector('#pag-conferencia [data-cuun]') || /Prestadores por unidade/.test(document.getElementById('pag-conferencia').textContent)), 'Prestadores por unidade abre a tela certa, com o título dela');
await abrirSub('fechamento', 'fechamento/img');
ok(await p.textContent('#titulo') === 'Repasse IMG' && /FECHAMENTO E ENVIO/.test(await p.textContent('.topo .eyebrow')), 'Repasse IMG abre com o título da tela e a área acima');
ok(await p.isHidden('#subnav'), 'sem a barra de subabas repetida (as telas estão no menu e nas abas)');
ok((await abas()).join() === 'Início,Correção de prestador,Prestadores por unidade,*Repasse IMG', 'cada tela numa aba: ' + (await abas()).join(' | '));
await p.click('[data-fsit]').catch(() => {}); await p.evaluate(() => window.__RM.irPara('fechamento/usg')); await p.waitForTimeout(300);
ok((await abas()).join() === 'Início,Correção de prestador,Prestadores por unidade,*Repasse USG', 'trocar de tela por dentro (mesma rota) troca a aba atual, sem abrir outra: ' + (await abas()).join(' | '));
await p.click('[data-aba-topo="correcao"]'); await p.waitForTimeout(300);
ok(await p.evaluate(() => !document.getElementById('pag-correcao').hidden) && (await abas())[1] === '*Correção de prestador', 'clicar na aba volta para a tela');
await p.click('[data-aba-topo="conferencia/unidades"]'); await p.waitForTimeout(300);
ok(await p.evaluate(() => !document.getElementById('pag-conferencia').hidden) && await p.textContent('#titulo') === 'Prestadores por unidade', 'a aba volta para a tela certa');
await p.screenshot({ path: out + 'menu_abas.png' });
await p.click('[data-fechar-aba="conferencia/unidades"]'); await p.waitForTimeout(300);
ok((await abas()).join() === 'Início,*Correção de prestador,Repasse USG', '× fecha a aba atual e vai para a vizinha: ' + (await abas()).join(' | ') + '');

// Rota antiga e #rota/subaba continuam abrindo.
await p.evaluate(() => { location.hash = 'nc'; }); await p.waitForTimeout(300);
ok((await abas()).at(-1) === '*Não conformidades', 'link antigo (#nc) abre a tela numa aba');
await p.evaluate(() => { location.hash = 'fechamento/curitiba'; }); await p.waitForTimeout(300);
ok(await p.textContent('#titulo') === 'Repasse Curitiba (V3)' && (await abas()).at(-1) === '*Repasse Curitiba (V3)', '#fechamento/curitiba abre direto o Repasse Curitiba');

// No máximo 8: a mais antiga (fora o Início) fecha sozinha.
for (const t of ['equivalencias/titulos', 'equivalencias/base', 'equivalencias/uso', 'bases/convenios', 'bases/faturistas', 'contratos/aditivos']) await abrirSub(t.startsWith('eq') ? 'equivalencias' : t.startsWith('bases') ? 'bases' : 'contratos', t);
const l8 = await abas();
ok(l8.length === 8 && l8[0] === 'Início' && !l8.some(x => x.includes('Correção de prestador')) && l8.at(-1) === '*Aditivos', 'no máximo 8 abas; a mais antiga fecha sozinha: ' + l8.join(' | '));

// Lembradas após recarregar, com as áreas abertas.
await p.reload(); await p.waitForFunction(() => window.__RM, null, { polling: 200, timeout: 30000 }); await p.waitForTimeout(400);
const l8b = await abas();
ok(l8b.length === 8 && l8b.includes('Aditivos') && l8b.includes('Faturistas'), 'abas lembradas após recarregar: ' + l8b.join(' | '));
ok((await subsVisiveis('bases')).length === 9, 'área aberta lembrada após recarregar');

// Parte 2: telas novas (Regras compostas, Faixas de USG, Aditivos) e sem barras de subabas repetidas dentro das telas.
await abrirSub('equivalencias', 'equivalencias/compostas');
ok(await p.textContent('#titulo') === 'Regras compostas' && !!(await p.$('#cardCompostas')) && !(await p.$('#pag-equivalencias [data-esub], #pag-equivalencias [data-eqvb]')), 'Regras compostas é tela própria, sem subabas repetidas');
await abrirSub('equivalencias', 'equivalencias/base');
ok(!!(await p.$('#eqBusca')) && !(await p.$('#cardCompostas')), 'Base de equivalências mostra só as relações');
await abrirSub('bases', 'bases/faixas');
ok(await p.textContent('#titulo') === 'Faixas de USG' && /Faixas de repasse de USG/.test(await p.textContent('#pag-bases')) && !(await p.$('#pag-bases [data-bsub]')), 'Faixas de USG é tela própria, sem as subabas de Bases');
await abrirSub('contratos', 'contratos/aditivos');
ok(await p.textContent('#titulo') === 'Aditivos' && !(await p.$('#pag-contratos [data-ctsub]')), 'Aditivos é tela própria, sem as abas de Contratos');
await abrirSub('contratos', 'contratos');
ok((await p.$$eval('#pag-contratos [data-ctsub]', l => l.map(b => b.firstChild.textContent.trim()))).join() === 'Painel,Lista', 'Contratos tem só as abas dela: Painel e Lista');

// Menu recolhido: o ícone da área leva à primeira tela dela.
await p.click('#btnMenu');
await p.click('.nav a[data-pag="conferencia"]'); await p.waitForTimeout(300);
ok(await p.evaluate(() => !document.getElementById('pag-conferencia').hidden) && (await abas()).at(-1) === '*Conferência cruzada', 'menu recolhido: o ícone da área abre a primeira tela');
await p.click('#btnMenu');
// Item 11 (23/12/2026): número de relatórios sem aceite na área Conferência do menu (por relatório, só a última rodada vale).
const pillConf = async rods => { await p.evaluate(r => { const { S } = window.__RM; S.rodadas = r.map(x => ({ ...x, chaveCompetencia: S.comp })); document.body.click(); }, rods); await p.waitForTimeout(100);
  return p.evaluate(() => { const e = document.querySelector('#navPrincipal a[data-pag="conferencia"] .pill-conf'); return e ? [e.textContent, e.title] : null; }); };
const r1 = await pillConf([{ id: 'a1', tipo: 'conferencia', prestadorCod: '1', unidadeCod: '4', em: '2026-11-10T10:00:00' }, { id: 'a2', tipo: 'conferencia', prestadorCod: '1', unidadeCod: '4', em: '2026-11-11T10:00:00', aceite: { por: 'Leo' } },
  { id: 'b1', tipo: 'conferencia', prestadorCod: '2', unidadeCod: '4', em: '2026-11-10T10:00:00' }, { id: 'c1', tipo: 'conferencia', prestadorCod: '3', unidadeCod: '1', em: '2026-11-12T10:00:00' }]);
ok(r1 && r1[0] === '2' && /2 relatório\(s\) sem aceite/.test(r1[1]), `Conferência no menu mostra 2 relatórios sem aceite (${JSON.stringify(r1)})`);
const r0 = await pillConf([{ id: 'a2', tipo: 'conferencia', prestadorCod: '1', unidadeCod: '4', em: '2026-11-11T10:00:00', aceite: { por: 'Leo' } }]);
ok(r0 === null, 'com tudo aceito, o número some');
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
