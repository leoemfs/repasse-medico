// Pedido de 30/12/2026 — cadastro de situações e naturezas de NC. Dados fictícios.
// - Situação cadastrada «funciona como» uma do app; «Ressalva» (padrão) paga na próxima competência.
// - Observação padrão entra sozinha ao escolher a situação, sem apagar o texto anterior.
// - «Enviada ao Qualiex» virou «Encaminhada para tratativa»; o nome antigo continua lido.
// - «Não procede» não sai nas abas da planilha; natureza cadastrada aparece e pode ser desativada.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];
const p = await (await b.newContext()).newPage();
p.on('pageerror', e => erros.push(e.message));
await p.clock.install({ time: new Date('2026-12-30T10:00:00') });
await p.goto(html + '#inicio'); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
const r = await p.evaluate(() => {
  const T = window.__RM.t, S = window.__RM.S;
  const out = {};
  out.ressalvaPadrao = (S.cfg.situacoesNC || []).some(s => s.id === 'sit-ressalva-proxima');
  out.nomeEnviada = T.nomeSitNC('enviada');
  S.cfg.situacoesNC.push({ id: 'sit-x', nome: 'Aguardando unidade', base: 'tratativa', obs: 'Aguardando retorno da unidade.', ativo: true });
  S.cfg.naturezasNC = [{ id: 'nat-aut', nome: 'Autorização vencida', impacta: true, ativo: true }, { id: 'nat-old', nome: 'Antiga', impacta: false, ativo: false }];
  T.aplicarCadastroNC(S.cfg);
  out.baseX = T.sitBaseNC('sit-x'); out.proxRes = T.sitProximaNC('sit-ressalva-proxima'); out.proxX = T.sitProximaNC('sit-x');
  const base = { competencia: '2026-12', categoria: 'convenio', natureza: 'nat-aut', paciente: 'Fulana Teste', data: '2026-11-20', titulo: 'RX' };
  const a = T.novaNC({ ...base, obs: 'Conta 123.' }, 'Teste');
  out.impacta = a.impactaPagamento;
  T.mudarSituacaoNC(a, 'nao-procede', 'Teste'); out.obsNP = a.obs;
  T.mudarSituacaoNC(a, 'nao-procede', 'Teste');
  const b2 = T.novaNC({ ...base, situacao: 'sit-x' }, 'Teste'); out.obsX = b2.obs;
  const c = T.novaNC({ ...base, situacao: 'sit-ressalva-proxima', paciente: 'Beltrana' }, 'Teste'); out.obsRes = c.obs;
  // Decisões: «Não procede» cadastrada (base) não vira decisão; ressalva-próxima é NC.
  S.cfg.situacoesNC.push({ id: 'sit-np2', nome: 'Descartada', base: 'nao-procede', obs: '', ativo: true }); T.aplicarCadastroNC(S.cfg);
  const d = T.novaNC({ ...base, situacao: 'sit-np2', paciente: 'Ciclana', origem: { tipo: 'conferencia', chavesLinha: ['M|1|2|3|2026-11-20'] } }, 'Teste');
  const e = T.novaNC({ ...base, situacao: 'sit-ressalva-proxima', paciente: 'Outra', origem: { tipo: 'conferencia', chavesLinha: ['M|9|9|9|2026-11-20'] } }, 'Teste');
  const idx = T.indiceDecisoes([d, e], []);
  out.decNP = idx.has('M|1|2|3|2026-11-20'); out.decRes = idx.get('M|9|9|9|2026-11-20')?.tipo;
  const ind = T.indicadoresNC([a, b2, c, d, e]);
  out.porBase = ind.porBase; out.resolvidas = ind.resolvidas;
  return out;
});
ok(r.ressalvaPadrao, 'configuração nova já vem com a situação «Ressalva»');
ok(r.nomeEnviada === 'Encaminhada para tratativa', `«Enviada ao Qualiex» agora é «${r.nomeEnviada}»`);
ok(r.baseX === 'tratativa' && r.proxRes && !r.proxX, 'situação cadastrada funciona como a base; Ressalva paga na próxima competência');
ok(r.impacta === true, 'natureza cadastrada traz o «Impacta pagamento» inicial');
ok(r.obsNP.startsWith('Conta 123. NC excluída durante o repasse pois não procede'), `observação padrão acrescentada sem apagar a anterior (${r.obsNP})`);
ok(r.obsX === 'Aguardando retorno da unidade.' && r.obsRes === 'Pagamento para a próxima competência.', 'observação padrão na NC nova');
ok(!r.decNP && r.decRes === 'nc', 'situação que funciona como «Não procede» não trava a linha; a Ressalva trava');
ok(r.porBase['nao-procede'] === 2 && r.porBase.aberta === 2 && r.porBase.tratativa === 1 && r.resolvidas === 2, `indicadores contam pela base (${JSON.stringify(r.porBase)})`);
// Planilha: «Não procede» fora das abas; nome antigo do Qualiex é lido.
const pl = await p.evaluate(async () => {
  const T = window.__RM.t;
  const base = { competencia: '2026-12', categoria: 'convenio', natureza: 'nao-lancado', data: '2026-11-20', titulo: 'RX' };
  const a = T.novaNC({ ...base, paciente: 'Aaa Fic' }, 'T'), b = T.novaNC({ ...base, paciente: 'Bbb Fic', situacao: 'nao-procede' }, 'T');
  const zip = T.xlsxNC([a, b], '2026-12', {}); const txt = (await Promise.all(Object.keys(zip.files).filter(f => /sharedStrings|sheet\d/.test(f)).map(f => zip.file(f).async('string')))).join(' ');
  return { temA: txt.includes('Aaa Fic'), temB: txt.includes('Bbb Fic'), cab: txt.includes('ENCAMINHADA EM') };
});
ok(pl.temA && !pl.temB && pl.cab, 'NC «Não procede» não sai nas abas da planilha; coluna «ENCAMINHADA EM»');
// Tela: subaba em Bases e regras.
await p.evaluate(() => window.__RM.irPara('bases/ncs'));
await p.waitForSelector('#cardSitNC'); await p.waitForTimeout(200);
const tela = await p.evaluate(() => ({ sit: document.querySelector('#cardSitNC')?.hidden === false, linhas: document.querySelectorAll('#cardSitNC tbody tr').length, nat: [...document.querySelectorAll('#cardNatNC tbody tr')].map(t => t.textContent).join('|') }));
ok(tela.sit && tela.linhas >= 7 && /Autorização vencida/.test(tela.nat) && /Antiga.*desativada/.test(tela.nat), `subaba «Situações e naturezas de NC» com as listas (${tela.linhas} situações)`);
// Cadastrar uma situação pela janela.
await p.click('#sitNCAdd'); await p.waitForSelector('#dlg[open]');
await p.fill('#dlg input[name="nome"]', 'Com a unidade'); await p.selectOption('#dlg select[name="base"]', 'tratativa'); await p.fill('#dlg textarea[name="obs"]', 'Enviada à unidade.');
await p.click('#dlgBotoes button:last-child'); await p.waitForTimeout(300);
const nova = await p.evaluate(() => window.__RM.S.cfg.situacoesNC.find(s => s.nome === 'Com a unidade'));
ok(nova && nova.base === 'tratativa' && /^sit-/.test(nova.id) && nova.obs === 'Enviada à unidade.', 'janela «+ Situação» grava nome, base e observação');
// Na NC: escolher a situação preenche a observação; trocar de novo tira o texto automático.
await p.evaluate(() => { window.__RM.S.operador = 'Teste'; window.__RM.irPara('nc'); }); await p.waitForSelector('#ncNova');
await p.click('#ncNova'); await p.waitForSelector('#dlg[open]');
await p.fill('#dlg textarea[name="obs"]', 'Texto meu.');
await p.selectOption('#dlg select[name="situacao"]', 'nao-procede');
const o1 = await p.inputValue('#dlg textarea[name="obs"]');
await p.selectOption('#dlg select[name="situacao"]', nova.id);
const o2 = await p.inputValue('#dlg textarea[name="obs"]');
ok(/^Texto meu\. NC excluída/.test(o1) && o2 === 'Texto meu. Enviada à unidade.', `observação automática na janela da NC («${o1}» → «${o2}»)`);
await p.click('#dlgBotoes button:first-child');
ok(!erros.length, `sem erro de script (${erros.join(' / ')})`);
await b.close();
