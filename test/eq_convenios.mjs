// v3.0.0-alpha.108 — Equivalências › Nomes de convênios: a mesma rotina das equivalências TUSS (pendente → validada,
// com quem e quando; só a validada vale; o mesmo nome validado em dois convênios é conflito e não vale para nenhum).
// Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
await p.clock.install({ time: new Date('2026-12-23T10:00:00') });
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste Convênio')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
const E = (f, ...a) => p.evaluate(f, ...a);
// Funções do motor expostas em window.__RM.t.

// 1) Motor: cadastro anterior (só a lista de nomes) conta como validado; compatibilidade igual à de antes.
const r1 = await E(() => {
  const cfg = { convenios: [{ nome: 'CAIXA ASSIST FUNC', tipo: 'convenio', equivalentes: ['CASSI'] }, { nome: 'BRADESCO SAUDE', tipo: 'convenio' }, { nome: 'SUL AMERICA', tipo: 'convenio' }] };
  const reg = window.__RM.t.nomesEqConvenio(cfg.convenios[0]);
  return { reg: reg.map(r => `${r.nome}:${r.status}`).join(','), compat: window.__RM.t.convenioCompativel('CAIXA ASSIST FUNC', 'CASSI', cfg), semCad: window.__RM.t.convenioCompativel('BRADESCO SAUDE', 'BRADESCO S/A', cfg), prefixo: window.__RM.t.convenioCompativel('UNIMED CENTRAL', 'UNIMED', cfg) };
});
ok(r1.reg === 'CASSI:validada', `nome do cadastro anterior conta como validado (${r1.reg})`);
ok(r1.compat === true && r1.semCad === false && r1.prefixo === true, 'compatibilidade: nome validado vale; sem cadastro não vale; começo do nome continua valendo');

// 2) Sugestão pendente → validar (quem e quando) → vale; «Não é o mesmo» guarda e não volta como sugestão.
const r2 = await E(() => {
  const cfg = { convenios: [{ nome: 'BRADESCO SAUDE', tipo: 'convenio' }, { nome: 'SUL AMERICA', tipo: 'convenio' }] };
  const vistos = ['BRADESCO S/A', 'BRADESCO S/A', 'SUL AMERICA SEGUROS', 'SULAMERICA'];
  const antes = window.__RM.t.listaEquivalenciasConvenio(cfg, vistos).map(x => `${x.convenio}>${x.nome}:${x.status}${x.sugestao ? '*' : ''}:${x.uso}`).join(' | ');
  const pendenteNaoVale = window.__RM.t.convenioCompativel('BRADESCO SAUDE', 'BRADESCO S/A', cfg);
  const v = window.__RM.t.alterarNomeEqConvenio(cfg, 'BRADESCO SAUDE', 'BRADESCO S/A', 'validada', 'Ana');
  const c = cfg.convenios[0];
  window.__RM.t.alterarNomeEqConvenio(cfg, 'SUL AMERICA', 'SUL AMERICA SEGUROS', 'desativada', 'Ana', 'não é o mesmo convênio');
  const depois = window.__RM.t.listaEquivalenciasConvenio(cfg, vistos).map(x => `${x.convenio}>${x.nome}:${x.status}${x.sugestao ? '*' : ''}`).join(' | ');
  return { antes, pendenteNaoVale, ok: v.ok, equivalentes: c.equivalentes.join(','), resp: c.nomesEq[0].responsavel, data: !!c.nomesEq[0].validadoEm, hist: c.nomesEq[0].historico.length,
    vale: window.__RM.t.convenioCompativel('BRADESCO SAUDE', 'BRADESCO S/A', cfg), depois, sulVale: window.__RM.t.convenioCompativel('SUL AMERICA', 'SUL AMERICA SEGUROS', cfg) };
});
ok(r2.antes.includes('BRADESCO SAUDE>BRADESCO S/A:pendente*:2') && r2.antes.includes('SUL AMERICA>SUL AMERICA SEGUROS:pendente*:1'), `sugestões dos arquivos abertos entram como pendentes, com o uso (${r2.antes})`);
ok(r2.pendenteNaoVale === false, 'pendente não vale na conferência');
ok(r2.ok && r2.equivalentes === 'BRADESCO S/A' && r2.resp === 'Ana' && r2.data && r2.hist === 1 && r2.vale === true, 'validada: fica quem e quando, entra na lista lida pela conferência e passa a valer');
ok(r2.depois.includes('SUL AMERICA>SUL AMERICA SEGUROS:desativada') && !r2.depois.includes('SUL AMERICA SEGUROS:pendente*') && r2.sulVale === true,
  `«Não é o mesmo» fica desativada e não volta como sugestão (começo do nome continua valendo: ${r2.sulVale}) — ${r2.depois}`);

// 3) Conflito: o mesmo nome validado em dois convênios não vale para nenhum até resolver.
const r3 = await E(() => {
  const cfg = { convenios: [{ nome: 'CAIXA ASSIST FUNC', equivalentes: ['CX'] }, { nome: 'CAIXA SEGURADORA', equivalentes: ['CX'] }] };
  const conf = window.__RM.t.conflitosEqConvenio(cfg), antes = [window.__RM.t.convenioCompativel('CAIXA ASSIST FUNC', 'CX', cfg), window.__RM.t.convenioCompativel('CAIXA SEGURADORA', 'CX', cfg)];
  const lin = window.__RM.t.listaEquivalenciasConvenio(cfg, []).filter(x => x.conflito).length;
  const n = window.__RM.t.resolverConflitoNomeConvenio(cfg, 'CX', 'CAIXA SEGURADORA', 'Ana', 'teste');
  return { conf: conf.map(c => `${c.nome}:${c.convenios.join('+')}`).join(), antes: antes.join(), lin, n, depois: [window.__RM.t.convenioCompativel('CAIXA ASSIST FUNC', 'CX', cfg), window.__RM.t.convenioCompativel('CAIXA SEGURADORA', 'CX', cfg)].join(),
    st: window.__RM.t.nomesEqConvenio(cfg.convenios[0]).map(r => r.status).join() };
});
ok(r3.conf === 'CX:CAIXA ASSIST FUNC+CAIXA SEGURADORA' && r3.lin === 2, `conflito listado (${r3.conf})`);
ok(r3.antes === 'false,false', 'nome em conflito não confirma nenhum dos dois convênios');
ok(r3.n === 1 && r3.depois === 'false,true' && r3.st === 'desativada', `resolvido: fica só no escolhido; no outro, desativado (${r3.depois})`);

// 4) Versão antiga tirou o nome da lista: o registro validado passa a desativado.
const r4 = await E(() => window.__RM.t.nomesEqConvenio({ nome: 'X', equivalentes: [], nomesEq: [{ nome: 'XX', status: 'validada', historico: [] }] }).map(r => r.status).join());
ok(r4 === 'desativada', 'registro validado fora da lista conta como desativado');

// 5) Tela: Equivalências › Nomes de convênios, no menu e com a mesma rotina.
await E(() => { const S = window.__RM.S; S.cfg.convenios = [{ nome: 'CAIXA ASSIST FUNC', tipo: 'convenio', equivalentes: ['CASSI'] }, { nome: 'BRADESCO SAUDE', tipo: 'convenio' }]; });
await E(() => window.__RM.irPara('equivalencias/convenios')); await p.waitForSelector('#eqConv');
ok((await p.textContent('#titulo')).trim() === 'Nomes de convênios', 'tela «Nomes de convênios» abre com o título do menu');
ok(await p.locator('#navPrincipal a[data-pag="equivalencias"] .rot').textContent() === 'Equivalências', 'área do menu chama «Equivalências»');
ok(await p.locator('#eqSync').count() === 0, 'sem a barra da base TUSS nesta tela');
await p.click('[data-ecst="validada"]');
ok(/CASSI/.test(await p.textContent('#ecTab')) && /cadastro anterior/.test(await p.textContent('#ecTab')), 'validada do cadastro anterior aparece na lista');
await p.click('#ecNova'); await p.waitForSelector('#dlg[open]');
await p.selectOption('#dlg select[name=conv]', 'BRADESCO SAUDE'); await p.fill('#dlg input[name=nome]', 'bradesco s/a');
await p.click('#dlgBotoes button[value=ok]'); await p.waitForFunction(() => !document.getElementById('dlg').open); await p.waitForTimeout(200);
const bra = await E(() => window.__RM.S.cfg.convenios.find(c => c.nome === 'BRADESCO SAUDE'));
ok(bra.equivalentes?.join() === 'BRADESCO S/A' && bra.nomesEq?.[0]?.responsavel === 'Teste Convênio', 'nova equivalência fica validada pelo operador');
ok(/BRADESCO S\/A/.test(await p.textContent('#ecTab')), 'nova equivalência aparece na lista');
await p.click('[data-ecac="desativada"][data-nome="BRADESCO S/A"]'); await p.waitForSelector('#dlg[open]');
await p.click('#dlgBotoes button[value=ok]'); await p.waitForFunction(() => !document.getElementById('dlg').open); await p.waitForTimeout(200);
ok(await E(() => window.__RM.S.cfg.convenios.find(c => c.nome === 'BRADESCO SAUDE').equivalentes.length) === 0, 'desativar tira o nome da lista que vale na conferência');

// 6) Bases › Convênios: só mostra os validados e leva para a tela nova.
await E(() => window.__RM.irPara('bases/convenios')); await p.waitForSelector('#cvTab');
ok(await p.locator('#cvTab [data-cveqadd]').count() === 0 && /CASSI/.test(await p.textContent('#cvTab')), 'Bases › Convênios mostra os nomes validados, sem edição repetida');
await p.click('[data-tela-eqconv]'); await p.waitForSelector('#eqConv');
ok(true, 'link de Bases abre Equivalências › Nomes de convênios');

ok(!erros.length, `sem erros no console (${erros.join(' | ')})`);
await b.close();
