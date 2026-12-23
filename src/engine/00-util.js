/* ============================================================
 * Utilidades compartilhadas pelo motor (sem acesso à interface)
 * ============================================================ */
const MOTOR_VERSAO = '3.0.0-alpha.117';

const CP1252 = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F };

// Texto UTF-8 lido como Windows-1252 (ex.: «RESSONÃ‚NCIA»): desfaz até 2 camadas.
// Se a reinterpretação falhar, devolve o texto original sem alteração.
function fixMojibake(s) {
  s = String(s ?? '');
  for (let k = 0; k < 2 && /[ÃÂ]/.test(s); k++) {
    try {
      const b = [];
      for (const ch of s) {
        const c = ch.codePointAt(0);
        if (c < 256) b.push(c); else if (CP1252[c] !== undefined) b.push(CP1252[c]); else return s;
      }
      s = new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(b));
    } catch (e) { return s; }
  }
  return s;
}

// Forma de comparação: sem acento, maiúsculas, só letras/dígitos e espaços simples.
// v3.0.0-alpha.11 (P2): com cache — os mesmos nomes, títulos e convênios são normalizados milhares de vezes por conferência.
const _normBruto = s => fixMojibake(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
  .replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const _cacheNorm = new Map();
const norm = s => {
  if (typeof s !== 'string' || s.length > 300) return _normBruto(s);
  let v = _cacheNorm.get(s); if (v !== undefined) return v;
  if (_cacheNorm.size > 200000) _cacheNorm.clear();
  v = _normBruto(s); _cacheNorm.set(s, v); return v;
};

const PARTICULAS = new Set(['DE', 'DA', 'DO', 'DAS', 'DOS', 'E']);
// Tokens e semelhança entre tokens ficam em cache (os mesmos nomes e sobrenomes se repetem milhares de vezes
// numa conferência). Os arrays devolvidos são só para leitura.
const _cacheTokens = new Map(), _cacheSimToken = new Map();
const tokensNome = n => {
  let t = _cacheTokens.get(n); if (t) return t;
  if (_cacheTokens.size > 200000) _cacheTokens.clear();
  t = n.split(' ').filter(x => x && !PARTICULAS.has(x)); _cacheTokens.set(n, t); return t;
};

function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let p = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const c = [i];
    for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[n];
}
const simToken = (a, b) => {
  if (a === b) return 1;
  const k = a < b ? a + '|' + b : b + '|' + a; let v = _cacheSimToken.get(k); if (v !== undefined) return v;
  if (_cacheSimToken.size > 500000) _cacheSimToken.clear();
  v = 1 - lev(a, b) / Math.max(a.length, b.length);
  // 05/12/2026 (caso real «VINYCIUS» × «VINICYUS»): grafias que mudam o nome sem mudar a pessoa — Y = I, letra dobrada,
  // W = V, PH = F, TH = T — contam pela forma simplificada. Só aproxima nomes («apenas semelhante»); nunca confirma sozinha.
  if (v < 1) { const fa = grafiaSimples(a), fb = grafiaSimples(b); if (fa === fb) v = Math.max(v, 0.95); else v = Math.max(v, 1 - lev(fa, fb) / Math.max(fa.length, fb.length) - 0.05); }
  _cacheSimToken.set(k, v); return v;
};
const grafiaSimples = t => String(t).replace(/PH/g, 'F').replace(/TH/g, 'T').replace(/Y/g, 'I').replace(/W/g, 'V').replace(/(.)\1+/g, '$1');

// Semelhança aproximada (0..1). Serve só para mostrar evidência: nunca confirma sozinha.
function nomeSemelhanca(a, b) {
  const A = tokensNome(a), B = tokensNome(b);
  if (!A.length || !B.length) return 0;
  const [curto, longo] = A.length <= B.length ? [A, B] : [B, A];
  if (curto.length < 2 || simToken(A[0], B[0]) < 0.8) return 0;
  const usados = new Set(); let ok = 0;
  for (const t of curto) {
    let bi = -1, bs = 0;
    longo.forEach((u, i) => { if (usados.has(i)) return; const s = simToken(t, u); if (s > bs) { bs = s; bi = i; } });
    if (bs >= 0.8) { ok++; usados.add(bi); }
  }
  return ok / curto.length;
}

/* Nível de nome entre o MV (a, pode vir truncado) e o Apolo (b, também pode vir truncado):
 *  3 = idêntico · 2 = um é prefixo do outro (truncamento) · 1 = apenas semelhante · 0 = diferente.
 * Prefixo no meio de palavra só vale quando o nome mais curto tem pelo menos `minTrunc` caracteres,
 * que é o caso de truncamento por largura de coluna. */
// P2: resultado em cache por par (com homônimos, o mesmo par de nomes se repete centenas de vezes).
const _cacheNivel = new Map(); let _nCacheNivel = 0;
function nivelNome(a, b, minTrunc = 20) {
  if (!a || !b) return 0;
  if (a === b) return 3;
  const ka = minTrunc === 20 ? a : `${minTrunc}\u0001${a}`;
  let m = _cacheNivel.get(ka); if (!m) { if (_nCacheNivel > 300000) { _cacheNivel.clear(); _nCacheNivel = 0; } _cacheNivel.set(ka, m = new Map()); }
  let v = m.get(b); if (v === undefined) { v = _nivelNome(a, b, minTrunc); m.set(b, v); _nCacheNivel++; }
  return v;
}
function _nivelNome(a, b, minTrunc) {
  const [c, l] = a.length <= b.length ? [a, b] : [b, a];
  if (l.startsWith(c) && (l[c.length] === ' ' || c.length >= minTrunc) && tokensNome(c).length >= 2) return 2;
  // Mesmo nome sem as partículas (ex.: MV «DAMARIS VIEIRA DE MATTOS» × Apolo «DAMARIS VIEIRA MATTOS»): mesma pessoa,
  // trata como truncamento compatível. Também quando o mais curto, sem partículas, é prefixo do outro.
  const tc = tokensNome(c).join(' '), tl = tokensNome(l).join(' ');
  if (tokensNome(c).length >= 2 && (tc === tl || tl.startsWith(tc + ' '))) return 2;
  return nomeSemelhanca(a, b) >= 0.66 ? 1 : 0;
}

/* Índice de nomes por dia (v3.0): nivelNome(a, b) > 0 exige que o primeiro token significativo dos dois nomes
 * tenha semelhança ≥ 0,8 (idêntico e truncado começam pelo mesmo token; «apenas semelhante» exige isso em
 * nomeSemelhanca). Então basta visitar, em cada dia, os grupos de primeiro nome compatível, em vez de todos os
 * registros de ±tol dias. O resultado é idêntico ao da varredura completa, na mesma ordem (dia, posição na lista).
 * Medido com 27 mil laudos e relatório de 2.000 linhas: de ~9 s para menos de 1 s (test/bench_motor.mjs). */
const primeiroTokenNome = n => { for (const t of String(n || '').split(' ')) if (t && !PARTICULAS.has(t)) return t; return ''; };
function indiceNomes(itens, diaDe, pnDe) {
  const porDia = new Map(), toks = new Set(), compat = new Map(), ord = new Map();
  let n = 0;
  for (const x of itens) {
    const d = diaDe(x); if (d === null || d === undefined) continue;
    const t = primeiroTokenNome(pnDe(x)); if (!t) continue;   // sem nome: nivelNome daria 0
    toks.add(t); ord.set(x, n++);
    let m = porDia.get(d); if (!m) porDia.set(d, m = new Map());
    let a = m.get(t); if (!a) m.set(t, a = []); a.push(x);
  }
  const compativeis = a => {
    let c = compat.get(a); if (c) return c; c = [];
    // Descarte rápido por tamanho (sem chance de 0,8), olhando também a grafia simplificada (ANA × ANNA, 05/12/2026).
    const longe = (x, y) => Math.abs(x.length - y.length) * 5 > Math.max(x.length, y.length), ga = grafiaSimples(a);
    for (const b of toks) { if (longe(a, b) && longe(ga, grafiaSimples(b))) continue; if (simToken(a, b) >= 0.8) c.push(b); }
    compat.set(a, c); return c;
  };
  // Registros de [dia − tol, dia + tol] que podem ter nivelNome > 0 com pn, na ordem da varredura completa.
  function candidatos(pn, dia, tol = 0) {
    const t = primeiroTokenNome(pn), out = []; if (!t || dia === null || dia === undefined) return out;
    const cs = compativeis(t);
    for (let d = dia - tol; d <= dia + tol; d++) {
      const m = porDia.get(d); if (!m) continue;
      const k = out.length; for (const b of cs) { const a = m.get(b); if (a) for (const x of a) out.push(x); }
      if (cs.length > 1 && out.length - k > 1) { const parte = out.splice(k).sort((x, y) => ord.get(x) - ord.get(y)); for (const x of parte) out.push(x); }
    }
    return out;
  }
  return { candidatos, tamanho: n };
}

// Convênio: o MV costuma truncar; compatível se um for prefixo do outro.
function convenioCompativel(a, b, cfg = null) {
  const x = norm(a), y = norm(b);   // norm já tira o espaço do fim
  if (!x || !y) return null;
  if (x === y || y.startsWith(x) || x.startsWith(y)) return true;
  // Nomes equivalentes do cadastro de convênios (25/11/2026): resumido no Apolo, cortado no MV, escrito de outro jeito.
  // Só valem os validados (lista «equivalentes»). Nome validado em dois convênios é conflito e não vale para nenhum (alpha.108).
  const conf = conflitosNomesConvenio(cfg);
  const nomesDe = c => [c.nome, ...(c.equivalentes || [])].map(n => norm(n)).filter(n => n && !conf.has(n));
  const casa = (n, z) => n === z || n.startsWith(z) || z.startsWith(n);
  return (cfg?.convenios || []).some(c => { const ns = nomesDe(c); return ns.some(n => casa(n, x)) && ns.some(n => casa(n, y)); });
}

/* ---------- Equivalências de nomes de convênio (v3.0.0-alpha.108, prévia aprovada em 23/12/2026) ----------
 * A mesma rotina das equivalências TUSS: sugestão entra como pendente → alguém valida (fica o nome e a data) → só a
 * validada vale na conferência. Mesmo nome validado em dois convênios = conflito, não vale para nenhum até resolver.
 * Dados: cada convênio guarda «equivalentes» (só os nomes validados, lidos pela conferência e por versões antigas) e
 * «nomesEq» (o registro de cada nome: situação, quem, quando, histórico). Nome que está em «equivalentes» e não tem
 * registro conta como validado (veio do cadastro anterior); registro validado que saiu de «equivalentes» (tirado numa
 * versão antiga) conta como desativado. */
const STATUS_NOME_EQ = { pendente: 'Pendente', validada: 'Validada', desativada: 'Desativada' };
// Nomes (normalizados) validados em mais de um convênio, contando o próprio nome do convênio.
function conflitosNomesConvenio(cfg) {
  const vistos = new Map(), conf = new Set();
  for (const c of cfg?.convenios || []) for (const n of new Set([c.nome, ...(c.equivalentes || [])].map(v => norm(v)).filter(Boolean))) {
    if (vistos.has(n)) conf.add(n); else vistos.set(n, c);
  }
  return conf;
}
// Registro de cada nome do convênio, juntando «equivalentes» e «nomesEq» (não altera o convênio).
function nomesEqConvenio(c) {
  const val = new Set((c.equivalentes || []).map(v => norm(v)).filter(Boolean)), out = [], tem = new Set();
  for (const r of c.nomesEq || []) {
    const k = norm(r.nome); if (!k || tem.has(k)) continue; tem.add(k);
    const status = val.has(k) ? 'validada' : r.status === 'validada' ? 'desativada' : (STATUS_NOME_EQ[r.status] ? r.status : 'pendente');
    out.push({ ...r, historico: r.historico || [], status, ...(status !== r.status ? { foraDeOrdem: true } : {}) });
  }
  for (const v of c.equivalentes || []) { const k = norm(v); if (k && !tem.has(k)) { tem.add(k); out.push({ nome: v, status: 'validada', origem: 'cadastro anterior (Bases)', responsavel: '', validadoEm: '', historico: [] }); } }
  return out;
}
// Muda a situação de um nome do convênio (cria o registro se não existir). Devolve o texto do resultado ou o erro.
function alterarNomeEqConvenio(cfg, convenio, nome, novoStatus, responsavel = '', motivo = '', origem = '') {
  const c = (cfg.convenios || []).find(x => norm(x.nome) === norm(convenio)), v = String(nome || '').trim().toUpperCase();
  if (!c) return { erro: `Convênio «${convenio}» não está cadastrado.` };
  if (!v) return { erro: 'Nome vazio.' };
  if (norm(v) === norm(c.nome)) return { erro: `«${v}» já é o nome do próprio convênio.` };
  if (!STATUS_NOME_EQ[novoStatus]) return { erro: `Situação inválida «${novoStatus}».` };
  const lista = nomesEqConvenio(c).map(({ foraDeOrdem, ...r }) => r);
  let r = lista.find(x => norm(x.nome) === norm(v));
  if (!r) { r = { nome: v, status: 'pendente', origem: origem || 'cadastro manual', responsavel: '', validadoEm: '', historico: [] }; lista.push(r); }
  const de = r.status, em = agoraISO();
  r.historico = [...(r.historico || []), { em, por: responsavel || '', de, para: novoStatus, motivo }];
  r.status = novoStatus;
  if (novoStatus === 'validada') { r.responsavel = responsavel || ''; r.validadoEm = em; }
  c.nomesEq = lista;
  c.equivalentes = lista.filter(x => x.status === 'validada').map(x => x.nome);
  return { ok: true, convenio: c, registro: r };
}
// Todas as equivalências de nome (registradas e sugeridas pelos arquivos abertos), uma por linha, para a tela.
function listaEquivalenciasConvenio(cfg, vistos = []) {
  const conf = conflitosNomesConvenio(cfg), uso = new Map();
  for (const n of vistos || []) { const k = norm(n); if (k) uso.set(k, (uso.get(k) || 0) + 1); }
  const sug = sugestoesNomesConvenio(cfg, vistos), linhas = [];
  for (const c of cfg.convenios || []) {
    for (const r of nomesEqConvenio(c)) linhas.push({ convenio: c.nome, ...r, conflito: r.status === 'validada' && conf.has(norm(r.nome)), uso: uso.get(norm(r.nome)) || 0 });
    for (const n of sug.get(c.nome) || []) linhas.push({ convenio: c.nome, nome: n, status: 'pendente', origem: 'sugestão dos arquivos abertos', sugestao: true, responsavel: '', validadoEm: '', historico: [], conflito: false, uso: uso.get(norm(n)) || 0 });
  }
  return linhas;
}
// Conflitos para a tela: cada nome em conflito com os convênios que o têm validado.
function conflitosEqConvenio(cfg) {
  const conf = conflitosNomesConvenio(cfg);
  return [...conf].map(n => ({ nome: n, convenios: (cfg.convenios || []).filter(c => [c.nome, ...(c.equivalentes || [])].some(v => norm(v) === n)).map(c => c.nome) }));
}
// Resolve um conflito: o nome fica só no convênio escolhido; nos outros, desativado (o próprio nome de um convênio não muda).
function resolverConflitoNomeConvenio(cfg, nome, manter, responsavel = '', motivo = '') {
  const k = norm(nome); let n = 0;
  for (const c of cfg.convenios || []) {
    if (norm(c.nome) === norm(manter) || norm(c.nome) === k) continue;
    const r = nomesEqConvenio(c).find(x => norm(x.nome) === k && x.status === 'validada');
    if (r && alterarNomeEqConvenio(cfg, c.nome, r.nome, 'desativada', responsavel, motivo || `conflito: o nome fica em «${manter}»`).ok) n++;
  }
  return n;
}

// Sugestões de nomes equivalentes: nomes vistos (planilha de laudos, relatórios do MV) que não são nome nem equivalente
// de nenhum convênio cadastrado e parecem um deles (um é começo do outro, ou a mesma primeira palavra). Até 3 por convênio.
// Nome já registrado num convênio (pendente ou «não é o mesmo») não volta como sugestão para ele (alpha.108).
function sugestoesNomesConvenio(cfg, vistos) {
  const conhecidos = new Set((cfg.convenios || []).flatMap(c => [c.nome, ...(c.equivalentes || [])]).map(n => norm(n)));
  const soltos = [...new Map((vistos || []).filter(Boolean).map(n => [norm(n), n])).entries()].filter(([k]) => k && !conhecidos.has(k));
  const out = new Map();
  for (const c of cfg.convenios || []) {
    const k = norm(c.nome), w = k.split(' ')[0], jaReg = new Set((c.nomesEq || []).map(r => norm(r.nome)));
    const sug = soltos.filter(([z]) => !jaReg.has(z) && (z.startsWith(k) || k.startsWith(z) || (w.length >= 3 && z.split(' ')[0] === w))).map(([, n]) => n).slice(0, 3);
    if (sug.length) out.set(c.nome, sug);
  }
  return out;
}

/* ---------- Datas (sempre UTC, dia inteiro) ---------- */
function dataBR(s) {
  const m = String(s).match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (!m) return null;
  const ano = +m[3] < 100 ? 2000 + +m[3] : +m[3];
  return new Date(Date.UTC(ano, +m[2] - 1, +m[1]));
}
function paraData(v) {
  if (v instanceof Date) return isNaN(v) ? null : new Date(Date.UTC(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate()));
  if (typeof v === 'number' && isFinite(v)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000);
  if (typeof v === 'string') {
    const br = dataBR(v.trim()); if (br) return br;
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  }
  return null;
}
const diaSerial = d => d ? Math.round(d.getTime() / 86400000) : null;
const isoDia = d => d ? d.toISOString().slice(0, 10) : '';
const fmtData = d => d ? isoDia(d).split('-').reverse().join('/') : '';
const fmtPct = n => (Math.round((+n || 0) * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const fmtBR = n => (+n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numBR = s => parseFloat(String(s).replace(/\./g, '').replace(',', '.'));
const r2 = x => Math.round(x * 100) / 100;
const agoraISO = () => new Date().toISOString();

// Impressão digital simples (FNV-1a 32 bits) para identificar arquivos e conteúdos nas rodadas.
function hashTexto(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
function hashBytes(u8) {
  let h = 0x811c9dc5;
  for (let i = 0; i < u8.length; i++) { h ^= u8[i]; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
const novoId = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o));
const contar = (lista, f) => { const m = new Map(); for (const x of lista) { const k = f(x); m.set(k, (m.get(k) || 0) + 1); } return m; };
