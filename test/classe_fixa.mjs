// Classe fixa com cálculo para análise (pedido de 14/12/2026): Marini, Miyazaki e Thales ficam sempre na classe A
// (cadastro «Classe do IMG: Fixa A»), mas a classe pela produção de USG continua calculada e aparece ao lado.
import fs from 'fs';
import vm from 'vm';
const raiz = new URL('..', import.meta.url).pathname;
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(raiz + 'src/engine/45-regras.js', 'utf8') + ';this.classeDoPrestador = classeDoPrestador; this.classesPadrao = classesPadrao;', ctx);
const cl = ctx.classesPadrao();
const fixa = ctx.classeDoPrestador(cl, { regras: { classeFixa: 'A' } }, 12950.74);
ok(fixa.classe === 'A' && fixa.fixa, 'classe fixa A vale para o repasse, com produção de classe C');
ok(fixa.calculada === 'C', 'a classe pela produção continua calculada (C), para análise');
const normal = ctx.classeDoPrestador(cl, { regras: {} }, 25369.10);
ok(normal.classe === 'B' && !normal.fixa && normal.calculada === 'B', 'sem classe fixa: aplica a calculada pela produção');
const semProd = ctx.classeDoPrestador(cl, { regras: { classeFixa: 'A' } }, 0);
ok(semProd.classe === 'A' && semProd.calculada === 'D', 'classe fixa sem produção: paga A, calculada D');
