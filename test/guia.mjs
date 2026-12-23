// Teste do Guia de uso (23/12/2026): a tela abre, a busca filtra, o botão leva à tela e o guia cobre o menu.
// Se este teste falhar porque uma aba ou subaba foi criada ou renomeada, atualize src/ui/90-guia-conteudo.js
// (comando /atualizar-guia).
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const b = await chromium.launch(), erros = [];
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const p = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
p.on('pageerror', e => erros.push(e.message));
await p.goto(html + '#guia'); await p.waitForFunction(() => window.__RM);
await p.waitForSelector('#guBusca');
ok(await p.textContent('#titulo') === 'Guia de uso', 'item do menu abre o Guia de uso');
ok(await p.isHidden('#compGlobal'), 'sem seletor de competência no guia');

// Cobertura: cada item do menu tem seção; cada subaba do código aparece na seção da tela.
const cob = await p.evaluate(() => {
  const { GUIA, SUBNAV, SUBS_BASES, ABAS_CONFIG, abasEq, norm } = window.__GUIA();
  const nomes = id => (GUIA.find(s => s.id === id)?.subabas || []).map(x => norm(x[0])).join(' | ');
  const falta = (id, lista) => lista.filter(t => !nomes(id).includes(norm(t)));
  return {
    menu: [...document.querySelectorAll('.nav a[data-pag]')].map(a => a.dataset.pag).filter(k => k !== 'guia' && !GUIA.some(s => s.pag === k && s.grupo !== 'comece')),
    conferencia: falta('conferencia', SUBNAV.conferencia.map(x => x[1])),
    bases: falta('bases', SUBS_BASES.map(x => x[1])),
    configuracoes: falta('configuracoes', ABAS_CONFIG.map(x => x[1])),
    equivalencias: falta('equivalencias', [...document.createRange().createContextualFragment(typeof abasEq === 'function' ? abasEq() : '').querySelectorAll('[data-esub]')].map(x => x.textContent.trim())),
    contratos: falta('contratos', ['Painel', 'Contratos', 'Aditivos', 'Encerramentos'])
  };
});
for (const [k, v] of Object.entries(cob)) ok(!v.length, `guia cobre ${k}${v.length ? ': falta ' + v.join(', ') : ''}`);
await p.goto(html + '#fechamento'); await p.waitForTimeout(400);
const subFech = await p.evaluate(() => [...document.querySelectorAll('#subnav a')].map(a => a.childNodes[0].textContent.trim()));
const faltaF = await p.evaluate(l => { const { GUIA, norm } = window.__GUIA(); const n = GUIA.find(s => s.id === 'fechamento').subabas.map(x => norm(x[0])).join(' | '); return l.filter(t => !n.includes(norm(t))); }, subFech);
ok(subFech.length >= 5 && !faltaF.length, `guia cobre as subabas do Fechamento${faltaF.length ? ': falta ' + faltaF.join(', ') : ''}`);

// Navegação no índice, busca e botão «Abrir».
await p.goto(html + '#guia'); await p.waitForSelector('#guBusca');
await p.click('[data-gusec="conferencia"]');
ok((await p.textContent('#guSecao h2')).trim() === 'Conferência', 'clicar no índice abre a seção');
ok(await p.locator('#guSecao .passos li').count() >= 4, 'seção tem passo a passo');
await p.fill('#guBusca', 'qualiex');
const achados = await p.locator('#guIndice [data-gusec]').count();
ok(achados >= 1 && (await p.textContent('#guIndice')).includes('Não conformidades'), `busca filtra o índice (${achados} seção(ões) para «qualiex»)`);
await p.fill('#guBusca', 'xyzxyz');
ok((await p.textContent('#guIndice')).includes('Nada encontrado'), 'busca sem resultado avisa');
await p.fill('#guBusca', '');
await p.click('[data-gusec="nc"]'); await p.click('[data-guabrir]');
await p.waitForFunction(() => document.getElementById('titulo').textContent === 'Não conformidades', null, { timeout: 3000 }).catch(() => {});
ok(await p.textContent('#titulo') === 'Não conformidades', 'botão «Abrir» leva à tela');
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.join(' | ') : ''));
await b.close();
