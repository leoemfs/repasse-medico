// v3.0.0-alpha.95 — Padrão único de sincronização (docs/padrao-sincronizacao.md, ponto 10): o mesmo roteiro com duas
// pessoas (Ana e Leo) e a pasta simulada para as cinco bases do núcleo comum (Equivalências, Configuração, NCs, Fluxo e
// Conferências):
// mudança só de um, dos dois em itens diferentes, conflito no mesmo item, gravação simultânea, sem acesso à pasta e
// «sem mudança não regrava nada». Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname, out = raiz + 'test/saida/', pasta = out + 'sync_padrao/';
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
fs.rmSync(pasta, { recursive: true, force: true }); fs.mkdirSync(pasta, { recursive: true });
const b = await chromium.launch(), erros = [];
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
let relogio = Date.parse('2026-11-17T10:00:00');
const seguro = p => { const r = path.resolve(pasta, p); if (!r.startsWith(path.resolve(pasta))) throw new Error('fora da pasta'); return r; };
let interferir = null;   // «gravação simultânea»: quando a pessoa lê o arquivo, a outra grava no meio
const foraDaRede = new Set();   // «sem acesso à pasta»: a pasta da rede cai para esta pessoa
async function usuario(nome) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage();
  await p.clock.install({ time: new Date('2026-11-17T10:00:00') });
  p.on('pageerror', e => erros.push(`${nome}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error') erros.push(`${nome}: ${m.text()}`); });
  await p.exposeFunction('__fs', (op, rel, arg) => {
    if (foraDaRede.has(nome)) throw new Error('rede indisponível');
    const f = seguro(rel);
    if (op === 'lista') return fs.existsSync(f) ? fs.readdirSync(f, { withFileTypes: true }).map(d => ({ nome: d.name, dir: d.isDirectory() })) : null;
    if (op === 'existe') return fs.existsSync(f) ? (fs.statSync(f).isDirectory() ? 'dir' : 'arq') : '';
    if (op === 'mkdir') { fs.mkdirSync(f, { recursive: true }); return true; }
    if (op === 'ler') {
      if (!fs.existsSync(f)) return null;
      const r = { txt: fs.readFileSync(f, 'utf8'), lm: fs.statSync(f).mtimeMs, tam: fs.statSync(f).size };
      if (interferir && interferir.usuario === nome && f.endsWith(interferir.arquivo)) {   // a outra pessoa grava logo depois da leitura
        const d = JSON.parse(r.txt); interferir.alterar(d); d.atualizadoPor = 'Outra Pessoa'; interferir = null;
        fs.writeFileSync(f, JSON.stringify(d)); relogio += 1000; fs.utimesSync(f, relogio / 1000, relogio / 1000);
      }
      return r;
    }
    if (op === 'gravar') { fs.writeFileSync(f, arg.b64 ? Buffer.from(arg.b64, 'base64') : arg.txt); relogio += 1000; fs.utimesSync(f, relogio / 1000, relogio / 1000); return true; }
    if (op === 'apagar') { fs.rmSync(f, { force: true }); return true; }
  });
  await p.addInitScript(n => {
    localStorage.setItem('rm2.operador', JSON.stringify(n));
    // Contador de gravações de cada chave do navegador (para «sem mudança não regrava nada»).
    window.__grav = {}; const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { window.__grav[k] = (window.__grav[k] || 0) + 1; return o.call(this, k, v); };
    const arq = (rel, nome) => ({ kind: 'file', name: nome,
      getFile: async () => { const r = await window.__fs('ler', rel); if (!r) throw new DOMException('não existe', 'NotFoundError'); return { name: nome, lastModified: r.lm, size: r.tam, text: async () => r.txt, arrayBuffer: async () => new TextEncoder().encode(r.txt).buffer }; },
      createWritable: async () => { let partes = []; return { write: async d => { partes.push(d); }, close: async () => { const bl = new Blob(partes); const u8 = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (const x of u8) s += String.fromCharCode(x); await window.__fs('gravar', rel, { b64: btoa(s) }); } }; } });
    const dir = (rel, nome) => ({ kind: 'directory', name: nome, queryPermission: async () => 'granted', requestPermission: async () => 'granted',
      async *values() { for (const e of (await window.__fs('lista', rel)) || []) yield e.dir ? dir(`${rel}/${e.nome}`, e.nome) : arq(`${rel}/${e.nome}`, e.nome); },
      getDirectoryHandle: async (n, o = {}) => { const r = `${rel}/${n}`, t = await window.__fs('existe', r); if (t === 'dir') return dir(r, n); if (!o.create) throw new DOMException('não existe', 'NotFoundError'); await window.__fs('mkdir', r); return dir(r, n); },
      getFileHandle: async (n, o = {}) => { const r = `${rel}/${n}`, t = await window.__fs('existe', r); if (!t && !o.create) throw new DOMException('não existe', 'NotFoundError'); return arq(r, n); },
      removeEntry: async n => window.__fs('apagar', `${rel}/${n}`) });
    window.__pastaRaiz = () => dir('.', 'Repasse Medico');
  }, nome);
  await p.goto(html + '#inicio');
  await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
  return p;
}
// Espera as gravações da tela (agendadas para 0,8 s) e qualquer sincronização em andamento terminarem.
const quieto = async p => { await p.waitForTimeout(1200); await p.waitForFunction(() => Object.values(window.__RM.t.syncsOcupadas()).every(x => !x), null, { timeout: 20000 }); };

/* Cada base passa só o que é dela; o roteiro é o mesmo para as três (docs/padrao-sincronizacao.md, ponto 10). */
const BASES = [
  { id: 'eq', nome: 'Equivalências', arq: '01 - Sistema/Equivalências TUSS/equivalencias.json', chaveBase: 'rm2.eqSyncBase', tela: 'equivalencias', barra: 'eqSync',
    sync: o => window.__RM.t.sincronizarEq(o), estado: () => window.__RM.t.syncEqEstado().status,
    novo: cod => { const { S, t } = window.__RM; S.eq.itens.push(t.novaRelacao({ codigo: cod, titulo: 'TESTE ' + cod, descMV: 'TESTE ' + cod })); t.salvarEq(); },
    tem: cod => window.__RM.S.eq.itens.some(e => e.codigo === cod),
    mudar: ([cod, minha]) => { const { S, t } = window.__RM, e = S.eq.itens.find(x => x.codigo === cod); t.alterarStatusEq(S.eq, [e.id], minha ? 'validada' : 'desativada', S.operador, 'teste do roteiro', '2026-11'); t.salvarEq(); },
    valor: cod => window.__RM.S.eq.itens.find(x => x.codigo === cod).status,
    noArquivo: (d, cod) => d.eq.itens.some(e => e.codigo === cod),
    outraGrava: cod => d => { const e = d.eq.itens[0]; d.eq.itens.push({ ...e, id: 'outra-' + cod, codigo: cod, titulo: 'TESTE ' + cod, descMV: 'TESTE ' + cod }); } },
  { id: 'cfg', nome: 'Configuração', arq: '01 - Sistema/Configurações compartilhadas/configuracao.json', chaveBase: 'rm2.cfgSyncBase', tela: 'bases', barra: 'cfgSync',
    sync: o => window.__RM.t.sincronizarCfg(o), estado: () => window.__RM.t.syncCfgEstado().status,
    novo: cod => { const { S, t } = window.__RM; S.cfg.prestadores.push({ cod, nomeMV: 'MEDICO ' + cod, aliases: [], naoRealizaRepasse: false, origem: 'teste', em: new Date().toISOString(), regras: {} }); t.salvarCfg(); },
    tem: cod => window.__RM.S.cfg.prestadores.some(p => p.cod === cod),
    mudar: ([, minha]) => { const { S, t } = window.__RM; S.cfg.parametros.tolConferencia = minha ? 3 : 5; t.salvarCfg(); },
    valor: () => String(window.__RM.S.cfg.parametros.tolConferencia),
    noArquivo: (d, cod) => d.cfg.prestadores.some(p => p.cod === cod),
    outraGrava: cod => d => { d.cfg.prestadores.push({ cod, nomeMV: 'MEDICO ' + cod, aliases: [], naoRealizaRepasse: false, origem: 'teste', em: '2026-11-17T10:00:00.000Z', regras: {} }); } },
  { id: 'nc', nome: 'NCs', arq: '02 - Repasse 2026/2026-11 - Novembro/02 - Não conformidades/nao_conformidades.json', chaveBase: 'rm2.ncSyncBase', tela: 'nc', barra: 'ncSync',
    sync: o => window.__RM.t.sincronizarNC(o), estado: () => window.__RM.t.syncNCEstado().status,
    novo: pac => { const { S, t } = window.__RM; t.registrarNCs(S.nc, [{ categoria: 'convenio', natureza: 'nao-lancado', competencia: '2026-11', paciente: pac, data: '2026-10-05', titulo: 'USG TIREOIDE', unidade: 'AlphaSonic Palhano' }], S.operador); t.salvarNC(); },
    tem: pac => window.__RM.S.nc.itens.some(x => x.paciente === pac),
    mudar: ([pac, minha]) => { const { S, t } = window.__RM, x = S.nc.itens.find(y => y.paciente === pac); x.situacao = minha ? 'regularizada' : 'tratativa'; x.historico.push({ em: new Date().toISOString(), por: S.operador, acao: 'teste do roteiro' }); t.salvarNC(); },
    valor: pac => window.__RM.S.nc.itens.find(y => y.paciente === pac).situacao,
    noArquivo: (d, pac) => d.itens.some(x => x.paciente === pac),
    outraGrava: pac => d => { const x = d.itens[0]; d.itens.push({ ...x, id: 'outra-' + pac, paciente: pac, chave: 'outra-' + pac, historico: [] }); } },
  // Parte 2: Fluxo (divisão do trabalho por unidade × grupo) e Conferências (decisões; regra «a mais recente vale», só pelo botão).
  { id: 'fluxo', nome: 'Fluxo', arq: '01 - Sistema/Fluxo mensal/fluxo_comp_11-2026.json', chaveBase: 'rm2.fluxoSyncBase', tela: 'fluxo', barra: 'fxSync', botao: '[data-sy="agora"]',
    sync: o => window.__RM.t.sincronizarFluxo(o), estado: () => window.__RM.t.syncEstado().status,
    novo: un => { const { S, t } = window.__RM; t.marcarDivisao(S.fluxo.competencias['2026-11'], un, 'usg', 'assumida', S.operador); t.salvarFluxo(); },
    tem: un => !!window.__RM.S.fluxo.competencias['2026-11']?.divisao?.[un + ':usg'],
    mudar: ([un, minha]) => { const { S, t } = window.__RM; t.marcarDivisao(S.fluxo.competencias['2026-11'], un, 'usg', minha ? 'concluida' : 'livre', S.operador); t.salvarFluxo(); },
    valor: un => window.__RM.S.fluxo.competencias['2026-11'].divisao[un + ':usg'].status,
    noArquivo: (d, un) => !!d.comp.divisao?.[un + ':usg'],
    outraGrava: un => d => { d.comp.divisao[un + ':usg'] = { status: 'assumida', por: 'Outra Pessoa', em: '2026-11-17T10:00:00.000Z', historico: [] }; } },
  { id: 'conf', nome: 'Conferências', arq: '02 - Repasse 2026/2026-11 - Novembro/conferencias_compartilhadas.json', chaveBase: 'rm2.confSyncBase', tela: 'conferencia', barra: 'confSync', botao: '[data-syd="agora"]', recente: true,
    sync: o => window.__RM.t.sincronizarConf(o), estado: () => window.__RM.t.syncConfEstado().status,
    novo: n => { const { S, t } = window.__RM; t.registrarConsiderar(S.compReg, '2026-11', ['MV|roteiro|' + n], 'decisão ' + n, S.operador, {}); t.salvarCompReg(); },
    tem: n => (window.__RM.S.compReg.itens['2026-11']?.decisoes || []).some(d => d.justificativa === 'decisão ' + n),
    mudar: ([n, minha]) => { const { S, t } = window.__RM; t.registrarConsiderar(S.compReg, '2026-11', ['MV|roteiro|' + n], minha ? 'versão da Ana' : 'versão do Leo', S.operador, {}); t.salvarCompReg(); },
    valor: n => (window.__RM.S.compReg.itens['2026-11'].decisoes || []).filter(d => (d.chaves || [d.chave]).join().includes('MV|roteiro|' + n)).map(d => d.justificativa).sort().join(' + '),
    noArquivo: (d, n) => d.decisoes.some(x => x.justificativa === 'decisão ' + n),
    outraGrava: n => d => { d.decisoes.push({ ...d.decisoes[0], id: 'outra-' + n, justificativa: 'decisão ' + n, chaves: ['MV|roteiro|' + n], por: 'Outra Pessoa' }); } }
];

const ana = await usuario('Ana Teste'), leo = await usuario('Leo Teste');
for (const p of [ana, leo]) await p.evaluate(() => window.__RM.t.definirPastaSync(window.__pastaRaiz()));
await quieto(ana); await quieto(leo);
const lerArq = B => JSON.parse(fs.readFileSync(pasta + B.arq, 'utf8'));
const sync = async (p, B, o = {}) => { await p.evaluate(B.sync, o); await quieto(p); };
const ev = (p, fn, arg) => p.evaluate(fn, arg);

for (const B of BASES) {
  if (B.id === 'fluxo' && !(await ev(ana, () => !!window.__RM.S.fluxo.competencias['2026-11']))) {   // a Ana inicia o checklist do mês; o Leo recebe
    await ana.evaluate(() => { location.hash = '#fluxo'; }); await ana.waitForSelector('#fxCriar'); await ana.click('#fxCriar'); await quieto(ana);
    await sync(ana, B); await sync(leo, B);
  }
  const X = B.id.toUpperCase(), cod = n => B.id === 'nc' ? `PACIENTE ${X} ${n}` : B.id === 'fluxo' ? `9${n}` : B.id === 'conf' ? String(n) : `9${B.id === 'eq' ? '1' : '2'}00000${n}`;
  // 1) Mudança só de um: chega ao outro.
  await ev(ana, B.novo, cod(1)); await quieto(ana); await sync(ana, B);
  ok(fs.existsSync(pasta + B.arq) && B.noArquivo(lerArq(B), cod(1)) && lerArq(B).atualizadoPor === 'Ana Teste', `${B.nome}: a mudança da Ana vai para a pasta, com quem gravou`);
  await sync(leo, B);
  ok(await ev(leo, B.tem, cod(1)) && await ev(leo, B.estado) === 'ok', `${B.nome}: o Leo recebe a mudança da Ana e fica «ok»`);
  // 2) Os dois mudam itens diferentes: juntam sozinhos.
  await ev(ana, B.novo, cod(2)); await quieto(ana); await ev(leo, B.novo, cod(3)); await quieto(leo);
  await sync(ana, B); await sync(leo, B); await sync(ana, B);
  ok(await ev(ana, B.tem, cod(3)) && await ev(leo, B.tem, cod(2)), `${B.nome}: mudanças dos dois em itens diferentes juntam sem perguntar`);
  // 3) Conflito no mesmo item: fica «conflito» fora da tela; com o diálogo, a escolha vale e os dois ficam iguais.
  await ev(ana, B.mudar, [cod(1), true]); await quieto(ana); await sync(ana, B);
  await ev(leo, B.mudar, [cod(1), false]); await quieto(leo); await sync(leo, B);
  if (B.recente) {   // regra declarada «a mais recente vale»: sem diálogo, e os dois ficam iguais
    await sync(ana, B);
    ok(await ev(leo, B.estado) === 'ok' && await ev(ana, B.valor, cod(1)) === await ev(leo, B.valor, cod(1)), `${B.nome}: o mesmo item mudado pelos dois se resolve pela regra «a mais recente vale», sem diálogo (${await ev(ana, B.valor, cod(1))})`);
  } else {
  ok(await ev(leo, B.estado) === 'conflito', `${B.nome}: o mesmo item mudado pelos dois vira conflito, sem decidir sozinho`);
  const resolver = ev(leo, B.sync, { interativo: true }); await leo.waitForSelector('#dlg[open] .sy-conf');
  ok(/A minha/.test(await leo.textContent('#dlgCorpo')) && await leo.isVisible('#dlgBotoes button[value="ok"]'), `${B.nome}: o diálogo de conflito é o mesmo (as duas versões e «Aplicar escolhas»)`);
  await leo.check('#dlgCorpo input[name="c0"][value="remoto"]'); await leo.click('#dlgBotoes button[value="ok"]'); await resolver; await quieto(leo);
  await sync(ana, B);
  const va = await ev(ana, B.valor, cod(1)), vl = await ev(leo, B.valor, cod(1));
  ok(va === vl && await ev(leo, B.estado) === 'ok', `${B.nome}: o Leo escolhe a versão da Ana e os dois ficam iguais (${va} · ${vl})`);
  }
  // 4) Gravação simultânea: a outra pessoa grava entre a leitura e a gravação; nada se perde.
  // A mudança da Ana fica pendente (a gravação da tela agenda a sincronização) e a outra pessoa grava no meio dela.
  interferir = { usuario: 'Ana Teste', arquivo: B.arq, alterar: B.outraGrava(cod(5)) };
  await ev(ana, B.novo, cod(4)); await quieto(ana); await sync(ana, B);   // Conferências: só pelo botão
  ok(B.noArquivo(lerArq(B), cod(4)) && B.noArquivo(lerArq(B), cod(5)) && await ev(ana, B.tem, cod(5)) && interferir === null, `${B.nome}: gravação ao mesmo tempo mescla de novo; ficam as duas mudanças`);
  await sync(leo, B);
  // 5) Sem acesso à pasta: «erro», a mudança fica no navegador e vai na próxima.
  foraDaRede.add('Leo Teste');
  await ev(leo, B.novo, cod(6)); await quieto(leo); await sync(leo, B);
  ok(await ev(leo, B.estado) === 'erro' && await ev(leo, B.tem, cod(6)), `${B.nome}: sem acesso à pasta fica «erro» e a mudança continua no navegador`);
  foraDaRede.delete('Leo Teste'); await sync(leo, B);
  ok(await ev(leo, B.estado) === 'ok' && B.noArquivo(lerArq(B), cod(6)), `${B.nome}: com a pasta de volta, a mudança guardada vai para a pasta`);
  // 6) Sem mudança, não regrava nada (nem a pasta nem a base guardada no navegador), e conferir só olha a data.
  await sync(ana, B); await sync(leo, B);
  const mt = fs.statSync(pasta + B.arq).mtimeMs, g0 = await ev(leo, k => window.__grav[k] || 0, B.chaveBase);
  await sync(leo, B); await sync(leo, B);
  await ev(leo, t => { location.hash = '#inicio'; setTimeout(() => { location.hash = '#' + t; }, 50); }, B.tela); await quieto(leo);
  ok(fs.statSync(pasta + B.arq).mtimeMs === mt && await ev(leo, k => window.__grav[k] || 0, B.chaveBase) === g0, `${B.nome}: sem mudança, sincronizar e abrir a tela não regravam a pasta nem a base do navegador`);
  // A barra da tela é o mesmo componente, com os mesmos estados e o mesmo botão.
  await leo.waitForSelector('#' + B.barra);
  ok(await leo.isVisible(`#${B.barra} ${B.botao || `[data-sync-agora="${B.id}"]`}`) && /sincronizad/i.test(await leo.textContent('#' + B.barra)), `${B.nome}: barra comum na tela (${(await leo.textContent('#' + B.barra)).trim().slice(0, 40)})`);
}
// Ao abrir o app (alpha.118): Fluxo, Equivalências, Configuração e NCs sincronizam juntas, sem perder nada; com interação
// (pode abrir janela de conflito), uma de cada vez. A pasta simulada responde com atraso, como a rede.
const QUATRO = BASES.slice(0, 4), NOVO4 = { eq: '40909991', cfg: '99991', nc: 'PACIENTE JUNTAS', fluxo: '18' };
for (const B of QUATRO) await ev(ana, B.novo, NOVO4[B.id]);
await quieto(ana);
ok(QUATRO.every(B => B.noArquivo(lerArq(B), NOVO4[B.id])), 'juntas: as mudanças da Ana nas quatro bases estão na pasta');
for (const B of QUATRO) ok(!await ev(leo, B.tem, NOVO4[B.id]), `juntas: antes de sincronizar, o Leo ainda não tem a mudança (${B.nome})`);
await leo.evaluate(() => { const o = window.__fs; window.__fs = async (...a) => { await new Promise(r => setTimeout(r, 30)); return o(...a); }; });
const correr = interativo => leo.evaluate(async i => { let max = 0; const ocupadas = () => Object.values(window.__RM.t.syncsOcupadas()).filter(Boolean).length, tm = setInterval(() => { max = Math.max(max, ocupadas()); }, 5), t0 = performance.now();
  await window.__RM.t.sincronizarTudo(i ? { interativo: true } : {}); clearInterval(tm); return { max, ms: Math.round(performance.now() - t0) }; }, interativo);
const juntas = await correr(false); await quieto(leo);
for (const B of QUATRO) ok(await ev(leo, B.tem, NOVO4[B.id]) && await ev(leo, B.estado) === 'ok' && B.noArquivo(lerArq(B), NOVO4[B.id]), `juntas: ${B.nome} chega ao Leo e fica «sincronizado»`);
ok(juntas.max > 1, `ao abrir, as bases sincronizam ao mesmo tempo (${juntas.max} de uma vez)`);
const repetida = await correr(false), fila = await correr(true);
ok(fila.max === 1, `com interação, uma de cada vez (${fila.max})`);
console.log(`  tempo com a pasta lenta, sem mudanças: juntas ${repetida.ms} ms · uma de cada vez ${fila.ms} ms`);
// Painel único no Início (parte 3): as cinco bases numa tabela, com «Sincronizar tudo».
await leo.evaluate(() => { location.hash = '#inicio'; }); await leo.waitForSelector('#painelSync', { timeout: 10000 }).catch(() => {});
const linhas = await leo.$$eval('#painelSync tbody tr', trs => trs.map(t => t.textContent.replace(/\s+/g, ' ').trim()));
ok(linhas.length === 5 && /Fluxo mensal/.test(linhas[0]) && /Equivalências TUSS/.test(linhas[1]) && /Configuração/.test(linhas[2]) && /Não conformidades/.test(linhas[3]) && /Conferências.*só pelo botão/.test(linhas[4]) && linhas.every(l => /Leo Teste|Ana Teste|Outra Pessoa/.test(l)), `painel do Início com as cinco bases, estado e quem mudou (${linhas.map(l => l.slice(0, 28)).join(' | ')})`);
await ev(ana, BASES[4].novo, 'painel'); await sync(ana, BASES[4]);
await leo.click('#psTudo'); await quieto(leo); await leo.waitForFunction(() => !document.querySelector('#psTudo')?.disabled, null, { timeout: 20000 });
ok(await ev(leo, BASES[4].tem, 'painel') && /Sincronizar tudo/.test(await leo.textContent('#psTudo')), '«Sincronizar tudo» do painel traz também as Conferências (que fora dele só sincronizam pelo botão)');
await leo.locator('#painelSync').screenshot({ path: out + 'painel_sync.png' });
ok(!erros.length, 'sem erros no console' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await b.close();
