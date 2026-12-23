// Item 13 da lista de 23/12/2026 (prévia aprovada: https://claude.ai/artifact/C2uBAC2VrZc7iwskbSdffU) — aba «Excluir do MV»
// na Conferência cruzada e cadastro «Procedimentos que não são pagos» (Bases e regras › Tipo de item). Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
import { execFileSync } from 'child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname, out = raiz + 'test/saida/excluir_mv/';
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const py = (codigo, ...args) => JSON.parse(execFileSync('python3', ['-I', '-c', codigo, ...args], { encoding: 'utf8' }) || 'null');
const b = await chromium.launch(), erros = [];

py(`import openpyxl,datetime,json,sys
wb=openpyxl.Workbook(); ws=wb.active
ws.append(['ID','BRANCH_NAME','PATIENT_ID','PATIENT_NAME','TITLE','STUDY_DATETIME','PATIENT_INSURANCE','MODALITY','NAME_MEDICO'])
for i,(p,d) in enumerate(json.loads(sys.argv[2])): ws.append([800+i,'AlphaSonic Palhano',500+i,p,'USG TIREOIDE',datetime.datetime(2026,11,d,9,30),'UNIMED','US','DR X'])
wb.save(sys.argv[1]); print('null')`, out + 'apolo.xlsx', JSON.stringify([['ANA PAULA ROCHA', 3], ['BRUNA LIMA COSTA', 4]]));
const linhaMV = (n, pac, dia, vl, conv) => `${124800 + n} ${2569500 + n} ${2234100 + n} ${pac} N CLINICO ${conv} ${String(dia).padStart(2, '0')}/11/26 1 0 ${vl},00 50,00 ${vl * 2},00`;
async function pdfMV(arq, blocos) {
  const L = ['Grupo de Repasse: 15 - DR X', 'Prestador: 15 - DR X', 'Repasse: 4150 Dt. Repasse: 10/12/2026 Descrição: REPASSE USG 12/2026'];
  let geral = 0;
  for (const [grupo, ...procs] of blocos) {
    let tg = 0; L.push(`Grupo de Procedimento: ${grupo}`);
    for (const [proc, linhas] of procs) { const t = linhas.reduce((s, l) => s + l[3], 0); tg += t; L.push(`Procedimento: ${proc}`, ...linhas.map(l => linhaMV(...l)), `Total do Procedimento: ${t},00 ${t * 2},00`); }
    geral += tg; L.push(`Total do Grupo de Procedimento: ${tg},00 ${tg * 2},00`);
  }
  L.push(`Total Geral do Repasse: ${geral},00 ${geral * 2},00`);
  const pg = await b.newPage(); await pg.setContent(`<body style="font:11px Arial">${L.map(l => `<div style="white-space:pre">${l}</div>`).join('')}</body>`); await pg.pdf({ path: out + arq }); await pg.close();
}
const usg = ['40901173 - US TIREOIDE - OP', [[1, 'ANA PAULA ROCHA', 3, 10, 'UNIMED'], [2, 'BRUNA LIMA COSTA', 4, 10, 'UNIMED']]];
const acessorio = ['40909999 - US ACESSORIO TESTE', [[4, 'CARLA DIAS MOTA', 5, 9, 'UNIMED']]];
await pdfMV('mv_15_usg_unidade_17.pdf', [['30 - ULTRASSONOGRAFIA', usg, acessorio], ['78 - HONORARIOS MEDICOS PF', ['10101039 - HM ULTRASSONOGRAFIA TIREOIDE', [[3, 'ANA PAULA ROCHA', 3, 7, 'UNIMED']]]]]);
fs.mkdirSync(out + 'novo', { recursive: true });
await pdfMV('novo/mv_15_usg_unidade_17.pdf', [['30 - ULTRASSONOGRAFIA', usg, acessorio]]);   // PDF corrigido: o HM saiu, o acessório continua

const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })).newPage();
p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
await p.clock.install({ time: new Date('2026-12-23T10:00:00') });
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });

// ---------- Motor: cadastro, classificação, configuração ----------
const m = await p.evaluate(() => {
  const { t } = window.__RM, cfg = t.configPadrao(), r = {};
  r.vazio = Array.isArray(cfg.naoPagos) && !cfg.naoPagos.length;
  r.antes = t.classificarItemCfg({ codigo: '40909999', grupoNome: '30 - ULTRASSONOGRAFIA', procDesc: 'US ACESSORIO' }, cfg).tipo;
  t.adicionarNaoPago(cfg, { cod: '00010014', desc: 'HM TOMOGRAFIA', motivo: 'teste' }, 'Leo');
  try { t.adicionarNaoPago(cfg, { cod: '10014' }, 'Leo'); r.dup = false; } catch (e) { r.dup = /já está/.test(e.message); }
  try { t.adicionarNaoPago(cfg, { cod: 'abc' }, 'Leo'); r.inv = false; } catch (e) { r.inv = true; }
  const c = t.classificarItemCfg({ codigo: '10014', grupoNome: 'X', procDesc: 'Y' }, cfg);
  r.depois = `${c.tipo}/${c.regra}/${c.naoPago?.motivo}`;
  r.valida = !t.validarConfig(cfg).length;
  const antiga = t.configPadrao(); delete antiga.naoPagos; r.migra = t.migrarConfig(antiga) && Array.isArray(antiga.naoPagos);
  // Configuração compartilhada: o código cadastrado por um entra para os dois.
  const outro = t.configPadrao(); const mesc = t.mesclarCfg(outro, cfg, t.configPadrao());
  r.mescla = (mesc.cfg || mesc.dados || mesc).naoPagos?.map(n => n.cod).join(',');
  r.remove = t.removerNaoPago(cfg, '010014') && !cfg.naoPagos.length;
  return r;
});
ok(m.vazio && (m.antes === 'desconhecido' || m.antes === 'procedimento'), `instalação nova sem códigos; antes do cadastro o código segue as regras (${m.antes})`);
ok(m.depois === 'excluir/nao-pago/teste', `código cadastrado vira «excluir» antes das regras, também sem os zeros à esquerda (${m.depois})`);
ok(m.dup && m.inv, 'não cadastra o mesmo código duas vezes nem código sem números');
ok(m.valida && m.migra, 'configuração com a lista é válida; configuração antiga ganha a lista vazia');
ok(m.mescla === '00010014', `lista vai para a pasta com a configuração (mescla: ${m.mescla})`);
ok(m.remove, '«Tirar da lista» remove o código');

// ---------- Tela: conferência com HM ----------
await p.setInputFiles('#inMV', out + 'mv_15_usg_unidade_17.pdf'); await p.waitForFunction(() => window.__RM.S.relatorios.length === 1, null, { timeout: 30000 });
await p.setInputFiles('#inApolo', out + 'apolo.xlsx'); await p.waitForFunction(() => !!window.__RM.S.apolo, null, { timeout: 30000 });
await p.evaluate(() => { const { S, t } = window.__RM; S.eq.itens.push({ id: 'eqT', codigo: '40901173', titulo: 'USG TIREOIDE', status: 'validada', escopo: { unidade: '*', modalidade: '*' }, historico: [], responsavel: 'Teste' }); t.salvarEq('Equivalência validada.'); });
const rodar = async () => {
  await p.goto(html + '#inicio'); await p.evaluate(() => { const { S } = window.__RM; S.cfProximo = { relId: S.relatorios[0].id, unidadeCod: '17' }; });
  await p.goto(html + '#conferencia'); await p.waitForSelector('#cfRodar');
  if ((await p.inputValue('#cfUn')) !== '17') await p.selectOption('#cfUn', '17');
  await p.click('#cfRodar'); await p.waitForSelector('#cfAbas', { timeout: 15000 }); await p.waitForTimeout(200);
};
const estado = () => p.evaluate(() => { const { S, t } = window.__RM, T = t.totaisPorClasse(S.conf.res.linhas, t.classeDaLinhaConf), sx = S.conf.excluir;
  return { pagar: T.pagar, pend: T.pend.valor, exc: T.excluido.valor, n: sx.n, itens: sx.itens.map(i => `${i.tipo}:${i.situacao}${i.continua ? '!' : ''}`).sort().join(','),
    aba: !!document.getElementById('cfAba-excluir'), badge: document.querySelector('#cfAba-excluir .n')?.textContent || '' }; });
await rodar();
let E = await estado();
ok(E.pagar === 20 && E.pend === 9 && E.exc === 7, `antes do cadastro: para pagamento R$ ${E.pagar}, pendente R$ ${E.pend} (acessório), excluído R$ ${E.exc} (HM)`);
ok(E.aba && E.badge === '1' && E.itens === 'HM:pedir', `aba «Excluir do MV» aparece com o número vermelho ${E.badge} (${E.itens})`);
await p.click('#cfAba-nc'); await p.waitForTimeout(100);
ok(!/HM a excluir do MV<\/h3>/.test(await p.innerHTML('#pag-conferencia')), 'a lista de HM saiu de «NCs e correções no MV»');

// Atalho «Não pagar este código» na linha aberta da Prévia (acessório pendente).
await p.click('#cfAba-previa'); await p.waitForTimeout(100);
await p.fill('#cfBusca', 'CARLA');
await p.waitForFunction(() => { const tr = [...document.querySelectorAll('#cfTab tbody tr.clicavel')]; return tr.length === 1 && /CARLA/.test(tr[0].textContent); }, null, { timeout: 15000 });
// A linha pode abrir sozinha (próxima que falta decidir): clica até o botão aparecer, sem fechar a linha aberta.
for (let k = 0; k < 5; k++) {
  if (await p.waitForSelector('#cfTab [data-naopagar]', { timeout: k ? 4000 : 1000 }).then(() => true, () => false)) break;
  await p.locator('#cfTab tbody tr.clicavel', { hasText: 'CARLA' }).locator('td').nth(1).click({ position: { x: 4, y: 4 } });   // longe dos botões de copiar (o clique num botão não abre a linha)
}
if (!(await p.isVisible('#cfTab [data-naopagar]'))) console.log('diagnóstico:', (await p.innerHTML('#cfTab')).replace(/\s+/g, ' ').slice(0, 3000));
await p.waitForSelector('#cfTab [data-naopagar]', { timeout: 15000 });
await p.click('#cfTab [data-naopagar]'); await p.waitForSelector('#dlg[open]');
await p.fill('#dlg input[name="mot"]', 'acessório não é pago'); await p.click('#dlgBotoes button[value="ok"]'); await p.waitForTimeout(200);
ok(await p.evaluate(() => window.__RM.S.cfg.naoPagos.map(n => `${n.cod}|${n.motivo}|${n.por}`).join()) === '40909999|acessório não é pago|Teste', 'atalho cadastra o código com o motivo e quem cadastrou');
await p.goto(html + '#bases'); await p.waitForSelector('#cardNaoPagos', { state: 'attached' });
ok(/40909999/.test(await p.textContent('#cardNaoPagos')), 'Bases e regras › Tipo de item mostra «Procedimentos que não são pagos» com o código');

// Conferir de novo: o código cadastrado vira Excluído e vai para a aba.
await rodar(); E = await estado();
ok(E.pagar === 20 && E.pend === 0 && E.exc === 16, `depois do cadastro: para pagamento R$ ${E.pagar} (não mudou), pendente R$ ${E.pend}, excluído R$ ${E.exc}`);
ok(E.badge === '2' && E.itens === 'Cadastrado como não pago:pedir,HM:pedir', `aba com 2 a pedir (${E.itens})`);
const mot = await p.evaluate(() => window.__RM.S.conf.res.linhas.find(x => x.r?.codigo === '40909999')?.motivos?.[0] || '');
ok(/Cadastrado como não pago.*acessório não é pago/.test(mot), `motivo da linha: «${mot}»`);

// Marcar exclusão pedida em lote.
await p.click('#cfAba-excluir'); await p.waitForTimeout(100);
ok(await p.isVisible('.ex-card') && /Itens a excluir do MV/.test(await p.textContent('.ex-card')), 'aba abre «Itens a excluir do MV»');
await p.check('#exTodos'); await p.waitForTimeout(100);
await p.click('#exPedir'); await p.waitForTimeout(200);
E = await estado();
ok(E.n.pedida === 2 && E.badge === '' && E.aba, `marcadas como pedidas: ${E.n.pedida}, sem número vermelho (${E.itens})`);
const reg = await p.evaluate(() => { const { S } = window.__RM; return (S.compReg.itens['2026-12']?.exclusoesMV || []).map(e => `${e.por}|${e.relatorio}|${JSON.stringify(e).includes('CARLA')}`); });
ok(reg.length === 2 && reg.every(x => x.startsWith('Teste|15|17|false')), `pedido fica na competência com quem pediu e sem nome de paciente (${reg.join(' · ')})`);
const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => { document.querySelector('.ex-card details').open = true; document.getElementById('exExcel').click(); })]);
await dl.saveAs(out + 'excluir.xlsx');
const X = py(`import openpyxl,json,sys
wb=openpyxl.load_workbook(sys.argv[1],read_only=True); print(json.dumps([[c for c in r] for r in wb['Excluir do MV'].iter_rows(values_only=True)],default=str))`, out + 'excluir.xlsx');
ok(X.length === 3 && X.slice(1).every(r => /Pedida/.test(r[0])), `Exportar (.xlsx): ${X.length - 1} linha(s) com a situação`);

// PDF novo: o HM saiu (confirmada); o acessório continua (volta para «a pedir» com o aviso).
await p.setInputFiles('#cfReArq', out + 'novo/mv_15_usg_unidade_17.pdf');
await p.waitForFunction(() => window.__RM.S.conf?.excluir?.n.confirmada === 1, null, { timeout: 20000 }); await p.waitForTimeout(200);
E = await estado();
ok(E.itens === 'Cadastrado como não pago:pedir!,HM:confirmada' && E.badge === '1', `depois do PDF novo: ${E.itens} · número vermelho ${E.badge}`);
ok(E.pagar === 20, 'o valor para pagamento não muda');
await p.click('#cfAba-excluir'); await p.waitForTimeout(100);
const txt = await p.textContent('.ex-card');
ok(/Confirmada \(saiu do PDF\)/.test(txt) && /continua no PDF novo/.test(txt), 'tela mostra o confirmado em verde e o que continua com o aviso');

// Conferências compartilhadas: o pedido vai para a pasta e chega para a outra pessoa.
const sync = await p.evaluate(() => { const { t } = window.__RM;
  const loc = { decisoes: [], observacoes: [], exclusoesMV: [], rodadas: [] }, rem = { decisoes: [], observacoes: [], exclusoesMV: [{ id: 'exc1', chaves: ['M|1|2|3|2026-11-03'], relatorio: '15|17', em: '2026-12-23T10:00:00Z' }], rodadas: [] };
  const r = t.mesclarConf(loc, rem, null), r2 = t.mesclarConf({ ...rem, exclusoesMV: [] }, rem, rem);
  return { chegou: r.partes.exclusoesMV.length, removido: r2.partes.exclusoesMV.length };
});
ok(sync.chegou === 1 && sync.removido === 0, 'pedido de exclusão chega pela pasta e «voltar para a pedir» vale para os dois');
ok(!erros.length, `sem erros na tela${erros.length ? ': ' + erros.join(' | ') : ''}`);
await b.close();
