// 21/12/2026 — PDF geral da competência: no repasse de IMG a ferramenta tira as linhas de USG e Doppler (grupo 30 ou
// TUSS 4090…) e os repasses manuais só entram se a pessoa marcar «considerar». Linhas fictícias no formato do MV.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];
// PDF geral: repasse de USG (com Doppler), repasse de IMG (RX e RM) e um repasse manual «REPASSE 25%».
const cab = ['Grupo de Repasse: 20002 - PEDRO FICTICIO', 'Prestador: 20002 - PEDRO FICTICIO', 'Competência: 12/2026'];
const L = (pac, v, t) => `123500 2551000 2215000 ${pac} N CLINICO UNIMED 03/11/26 1 0 ${v} ${t}`;
const TEXTOS = [...cab,
  'Repasse: 25275 Dt. Repasse: 09/12/2026 Descrição: REPASSE USG 15/12/2026',
  'Grupo de Procedimento: 30 - ULTRASSONOGRAFIA - OUTROS', 'Procedimento: 40901122 - USG ABDOME TOTAL - OP', L('PACIENTE UM', '100,00', '200,00'), 'Total do Procedimento: 100,00 200,00',
  'Procedimento: 40901386 - DOPPLER COLORIDO DE ORGAO - OP', L('PACIENTE DOIS', '50,00', '100,00'), 'Total do Procedimento: 50,00 100,00',
  'Total do Grupo de Procedimento: 150,00 300,00', 'Total do Repasse: 150,00 300,00',
  'Repasse: 25392 Dt. Repasse: 16/12/2026 Descrição: REPASSE 30/12/2026',
  'Grupo de Procedimento: 32 - RADIOLOGIA DIAGNOSTICA', 'Procedimento: 40804054 - RX JOELHO - OP', L('PACIENTE TRES', '5,50', '50,00'), 'Total do Procedimento: 5,50 50,00',
  'Total do Grupo de Procedimento: 5,50 50,00',
  'Grupo de Procedimento: 49 - RESSONANCIA MAGNETICA DIAGNOSTICA', 'Procedimento: 41101014 - RM CRANIO - OP', L('PACIENTE QUATRO', '44,88', '440,00'), 'Total do Procedimento: 44,88 440,00',
  'Total do Grupo de Procedimento: 44,88 440,00', 'Total do Repasse: 50,38 490,00',
  'Repasse: 25410 Dt. Repasse: 18/12/2026 Descrição: REPASSE 25%',
  'Grupo de Procedimento: 30 - ULTRASSONOGRAFIA - OUTROS', 'Procedimento: 40901122 - USG ABDOME TOTAL - OP', L('PACIENTE CINCO', '30,00', '120,00'), 'Total do Procedimento: 30,00 120,00',
  'Total do Grupo de Procedimento: 30,00 120,00', 'Total do Repasse: 30,00 120,00',
  'Total Geral do Repasse: 230,38 910,00'];

// 1) Motor (harness)
const h = await b.newPage(); h.on('pageerror', e => erros.push(e.message));
await h.goto('file://' + raiz + 'dist/harness.html'); await h.waitForFunction(() => window.PRONTO, null, { timeout: 30000 });
const M = await h.evaluate(textos => {
  const H = window.H, rel = H.interpretarMV(textos.map(texto => ({ pagina: 1, texto })), 'geral.pdf');
  const img = H.relatorioParaConferencia(rel, 'img'), imgM = H.relatorioParaConferencia(rel, 'img', ['25410']), usg = H.relatorioParaConferencia(rel, 'usg'), cur = H.relatorioParaConferencia(rel, 'curitiba');
  const res = H.conferirCruzado(img, { laudos: [] }, H.cfgPadrao(), H.eqVazia(), { tol: 7, unidadeCod: '1', medicos: null });
  const rod = H.registroRodada(res, { relatorio: img, unidadeCod: '1', arquivos: [], parametros: {} });
  // PDF de um grupo só (sem mistura): o manual continua entrando, como antes.
  const so = H.interpretarMV(textos.filter((t, i) => i < 11 || textos.indexOf('Repasse: 25410 Dt. Repasse: 18/12/2026 Descrição: REPASSE 25%') <= i).map(t => t.startsWith('Total Geral') ? 'Total Geral do Repasse: 180,00 420,00' : t).map(texto => ({ pagina: 1, texto })), 'manual.pdf');
  return { ok: rel.ok, geral: H.resumoPdfGeral(rel).geral, tipo: H.tipoDoRelMV({ rel }), tipoUsgPasta: H.tipoDoRelMV({ rel, grupoPasta: 'usg' }),
    img: [img.regs.map(r => r.codigo).join(), img.totExtraido[0], img.cab.repasse, img.cab.separacao.outroGrupo.vlRepasse, img.cab.separacao.manuais.map(m => `${m.numero}:${m.considerado}`).join()],
    imgM: [imgM.regs.length, imgM.totExtraido[0]], usg: [usg.regs.map(r => r.codigo).join(), usg.totExtraido[0]], cur: cur.regs.length,
    rodTipo: H.tipoRepasseDaRodada(rod), rodGrupo: rod.grupoPdfGeral, nMV: res.nMV,
    so: [H.resumoPdfGeral(so).geral, H.relatorioParaConferencia(so, 'usg') === so, H.relatorioParaConferencia(so, 'usg', []).regs.length, so.regs.length] };
}, TEXTOS);
ok(M.ok && M.geral, `PDF geral lido, totais conferem e reconhecido como geral (${M.ok}/${M.geral})`);
ok(M.tipo === 'img' && M.tipoUsgPasta === 'usg', `PDF geral vai para IMG; na pasta de USG, fica USG (${M.tipo}/${M.tipoUsgPasta})`);
ok(M.img[0] === '40804054,41101014' && M.img[1] === 50.38 && M.img[2] === '25392' && M.img[3] === 150, `IMG: tira USG e Doppler (grupo 30 · 4090…) e o manual; conferido R$ 50,38 do repasse 25392 (${M.img})`);
ok(M.img[4] === '25410:false', `num PDF geral o repasse manual começa desmarcado (${M.img[4]})`);
ok(M.imgM[0] === 3 && M.imgM[1] === 80.38, `marcando «considerar», o manual entra no IMG (${M.imgM})`);
ok(M.usg[0] === '40901122,40901386' && M.usg[1] === 150, `na conferência de USG ficam só USG e Doppler (${M.usg})`);
ok(M.cur === 4, `em Curitiba (V3) as modalidades não se separam; só o manual fica fora (${M.cur} linhas)`);
ok(M.rodTipo === 'img' && M.rodGrupo === 'img' && M.nMV === 2, `a rodada fica como IMG no Fechamento, com 2 linhas do MV (${M.rodTipo}/${M.nMV})`);
ok(M.so[0] === false && M.so[1] === true && M.so[2] === 2 && M.so[3] === 3, `PDF de um grupo só: o manual entra como antes e pode ser tirado (${M.so})`);

// 1b) USG/Doppler lançado no repasse de IMG (sem %: 100% do valor) → «cancelar no MV»; memória: já conferido na fase de USG?
const C = await h.evaluate(textos => {
  const H = window.H, i = textos.indexOf('Total do Grupo de Procedimento: 44,88 440,00');
  const t2 = [...textos.slice(0, i + 1), 'Grupo de Procedimento: 30 - ULTRASSONOGRAFIA - OUTROS', 'Procedimento: 40901122 - USG ABDOME TOTAL - OP',
    '123500 2551000 2215000 PACIENTE UM N CLINICO UNIMED 03/11/26 1 0 200,00 200,00', 'Total do Procedimento: 200,00 200,00', 'Total do Grupo de Procedimento: 200,00 200,00',
    'Total do Repasse: 250,38 690,00', ...textos.slice(i + 2)].map(t => t.startsWith('Total Geral') ? 'Total Geral do Repasse: 430,38 1.110,00' : t);
  const rel = H.interpretarMV(t2.map(texto => ({ pagina: 1, texto })), 'geral.pdf');
  // rodada de USG anterior, aceita, com o mesmo atendimento (PACIENTE UM, 40901122)
  const usg = H.relatorioParaConferencia(rel, 'usg'), resU = H.conferirCruzado(usg, { laudos: [] }, H.cfgPadrao(), H.eqVazia(), { tol: 7, unidadeCod: '1', medicos: null });
  const rodU = H.registroRodada(resU, { relatorio: usg, unidadeCod: '1', arquivos: [], parametros: {} }); rodU.aceite = { por: 'T', em: rodU.em };
  const semMem = H.relatorioParaConferencia(rel, 'img'), comMem = H.relatorioParaConferencia(rel, 'img', undefined, [rodU]);
  const res = H.conferirCruzado(comMem, { laudos: [] }, H.cfgPadrao(), H.eqVazia(), { tol: 7, unidadeCod: '1', medicos: null });
  const lc = res.linhas.find(x => x.r?.usgNoImg), cur = H.relatorioParaConferencia(rel, 'curitiba');
  return { ok: rel.ok, n: semMem.regs.length, flag: semMem.regs.filter(r => r.usgNoImg).length, jaSem: semMem.regs.find(r => r.usgNoImg)?.usgNoImg.jaUSG, st: lc?.status,
    classe: H.classeDaLinha(lc?.tipo, lc?.status, ''), motivo: lc?.motivos.join(' '), canc: comMem.cab.separacao.cancelar, rl: H.releituraFinal ? H.releituraFinal({}, res).itens.map(x => x.tipo).join() : '?', curFlag: cur.regs.filter(r => r.usgNoImg).length };
}, TEXTOS);
ok(C.ok && C.n === 3 && C.flag === 1 && C.st === 'usg-cancelar' && C.classe === 'excluido', `USG no repasse de IMG fica na conferência, marcado para cancelar no MV e fora do pagamento (${C.n}/${C.flag}/${C.st}/${C.classe})`);
ok(C.jaSem === null && /já conferido na fase de USG/i.test(C.motivo) && /com aceite/.test(C.motivo) && /cancelar no MV \(não excluir\)/.test(C.motivo), `pela memória, diz se já foi conferido na fase de USG (${C.motivo})`);
ok(C.canc.linhas === 1 && C.canc.vlRepasse === 200 && C.rl === 'cancelamento' && C.curFlag === 0, `quadro e releitura do aceite trazem o cancelamento; em Curitiba não se aplica (${JSON.stringify(C.canc)} / ${C.rl} / ${C.curFlag})`);

// 1c) Correção alpha.93: no relatório de IMG não aparece laudo de USG, nem da paciente que tem RX no relatório (caso real:
// 15 laudos de USG na conferência de IMG do prestador 5); laudo de outra modalidade de IMG da mesma paciente continua.
const D = await h.evaluate(textos => {
  const H = window.H, rel = H.interpretarMV(textos.map(texto => ({ pagina: 1, texto })), 'geral.pdf'), img = H.relatorioParaConferencia(rel, 'img');
  const L = (i, titulo, mod) => ({ i, linhaPlanilha: i + 2, idLaudo: String(900 + i), unidade: 'X', paciente: 'PACIENTE TRES', pn: 'PACIENTE TRES', idPac: '3', titulo, tn: titulo, descricao: '', data: new Date(Date.UTC(2026, 10, 3)), dia: Math.round(Date.UTC(2026, 10, 3) / 864e5), convenio: 'UNIMED', modalidade: mod, medico: 'DR P', mn: 'DR P' });
  const res = H.conferirCruzado(img, { laudos: [L(0, 'USG ABDOME TOTAL', 'US'), L(1, 'TC JOELHO', 'CT')] }, H.cfgPadrao(), H.eqVazia(), { tol: 7, unidadeCod: '*', medicos: null });
  return res.linhas.filter(x => x.status === 'so-laudo').map(x => x.l.modalidade).join();
}, TEXTOS);
ok(D === 'CT', `IMG: laudo de USG da paciente não aparece; o de tomografia (outra modalidade de IMG) aparece como «Só no laudo» (${D})`);

// 2) Tela da Conferência: quadro «O que entra neste repasse» e a caixa «considerar» do manual
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
await p.clock.install({ time: new Date('2026-12-21T10:00:00') });
await p.addInitScript(() => localStorage.setItem('rm2.operador', JSON.stringify('Teste PDF geral')));
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
await p.evaluate(textos => {
  const { S, t } = window.__RM, rel = t.interpretarMV(textos.map(texto => ({ pagina: 1, texto })), 'geral.pdf');
  S.apolo = { nome: 'apolo.xlsx', hash: 'h', laudos: [] };
  S.relatorios = [{ id: 'rG', nome: 'geral.pdf', tamanho: 1, hash: 'hG', unidadePasta: '17', rel }];
  window.__RM.irPara('conferencia');
}, TEXTOS);
await p.waitForSelector('#cfRodar'); await p.selectOption('#cfRel', 'rG'); await p.waitForTimeout(150); await p.selectOption('#cfUn', '17').catch(() => {});
await p.click('#cfRodar'); await p.waitForSelector('#cfSeparacao', { timeout: 15000 });
const q1 = await p.$eval('#cfSeparacao', e => e.innerText), n1 = await p.evaluate(() => window.__RM.S.conf.res.nMV);
ok(/IMG/.test(q1) && /PDF com USG e IMG/.test(q1) && /7?150,00/.test(q1) && /50,38/.test(q1) && n1 === 2, `quadro mostra a conta do PDF geral e o conferido no IMG (${n1} linhas do MV)`);
await p.check('[data-manual="25410"]'); await p.waitForFunction(() => window.__RM.S.conf.res.nMV === 3, null, { timeout: 15000 });
const q2 = await p.$eval('#cfSeparacao', e => e.innerText), man = await p.evaluate(() => window.__RM.S.conf.rodada.parametros.manuais);
ok(/80,38/.test(q2) && man?.join() === '25410', `marcar o manual refaz a conferência com ele e guarda a escolha na rodada (${man})`);
ok(!erros.length, 'sem erros' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await b.close();
