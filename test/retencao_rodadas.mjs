// Pedido de 11/12/2026: por relatório ficam só a última rodada, as com aceite e a última do PDF anterior.
// As outras são apagadas; a citada por NC/fluxo (ou com aceite desfeito) fica resumida. Node puro.
import fs from 'fs'; import vm from 'vm';
const raiz = new URL('..', import.meta.url).pathname;
const ctx = vm.createContext({ TextDecoder, console });
for (const f of ['00-util.js', '82-competencia.js', '80-rodadas.js']) vm.runInContext(fs.readFileSync(raiz + 'src/engine/' + f, 'utf8'), ctx);
const F = n => vm.runInContext(n, ctx);
let falhas = 0;
const ok = (desc, obtido, esperado) => { const b = JSON.stringify(obtido) === JSON.stringify(esperado); if (!b) falhas++; console.log(`${b ? '✔' : '✘'} ${desc}: ${JSON.stringify(obtido)}${b ? '' : ` (esperado ${JSON.stringify(esperado)})`}`); };
const rod = (id, h, min, extra = {}) => ({ id, tipo: 'conferencia', em: `2026-12-10T10:${String(min).padStart(2, '0')}:00Z`, chaveCompetencia: '2026-12', prestadorCod: '3', unidadeCod: '10',
  arquivos: [{ papel: 'MV', hash: h }], linhas: [{ chave: 'a' }], aceite: null, ...extra });
const lista = [rod('a1', 'A', 1), rod('a2', 'A', 2, { aceite: { por: 'Leo', em: 'x' } }), rod('a3', 'A', 3), rod('b1', 'B', 4), rod('b2', 'B', 5), rod('b3', 'B', 6),
  rod('outro', 'A', 1, { prestadorCod: '9' })];
const r = F('rodadasParaRetencao')(lista, null, new Set(['b1']));
ok('apaga as repetidas sem citação', r.apagar.map(x => x.id).sort(), ['a1', 'b2']);
ok('resume a citada por NC', r.resumir.map(x => x.id), ['b1']);
const sync = F('reterListaRodadas')(lista, new Set(['b1']));
ok('na pasta: ficam a última, a aceita, a do PDF anterior, a citada e o outro relatório', sync.lista.map(x => `${x.id}${x.resumida ? '(resumida)' : ''}`),
  ['a2', 'a3', 'b1(resumida)', 'b3', 'outro']);
ok('a lista original não é alterada', lista.find(x => x.id === 'b1').linhas.length, 1);
ok('aceite desfeito também fica resumida', F('rodadasParaRetencao')([rod('c1', 'A', 1, { aceitesDesfeitos: [{}] }), rod('c2', 'A', 2), rod('c3', 'A', 3)]).resumir.map(x => x.id), ['c1']);
ok('ids citados por NC e fluxo', [...F('idsRodadasCitadas')({ itens: [{ origem: { rodadaId: 'n1' } }, {}] }, { competencias: { '2026-12': { grupos: { g: { tarefas: { t: { rodada: 'f1' } } } } } } })], ['n1', 'f1']);
const g = F('gruposDeRodadas')(lista);
ok('tela: uma linha por relatório, com as anteriores', g.map(x => [x.ultima.id, x.anteriores.length]), [['b3', 5], ['outro', 0]]);
if (falhas) process.exit(1);
