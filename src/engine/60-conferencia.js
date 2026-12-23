/* ============================================================
 * Motor de conferência cruzada MV × Apolo
 * - Toda linha do MV aparece no resultado, na ordem original.
 * - Cada registro tem UMA categoria principal e vários marcadores (RN-178).
 * - Só é «Conferido» o par único com equivalência validada, nome seguro e mesma data.
 * - Pontuação não existe aqui: a decisão segue faixas explícitas e regras de bloqueio.
 * ============================================================ */
const STATUS_CONF = {
  conferido: { nome: 'Conferido', cor: 'C6EFCE', ordem: 1 },
  ressalva: { nome: 'Conferido com ressalva', cor: 'FFEB9C', ordem: 2 },
  pendente: { nome: 'Pendente / ambíguo', cor: 'FCE4D6', ordem: 3 },
  // 11/12/2026: paciente, data, procedimento e convênio batem com um laudo único, mas o laudo é de outro médico: não é
  // ambíguo, é NC de prestador incorreto (corrigir no MV). A NC só é registrada com a confirmação do usuário.
  'prestador-incorreto': { nome: 'NC: prestador incorreto', cor: 'FFC7CE', ordem: 3 },
  'so-faturamento': { nome: 'Só no faturamento', cor: 'FFC7CE', ordem: 4 },
  'so-laudo': { nome: 'Só no laudo', cor: 'F8CBAD', ordem: 5 },
  'hm-pendente': { nome: 'HM — regra pendente', cor: 'D9E1F2', ordem: 6 },
  'hm-sem-base': { nome: 'HM sem exame base', cor: 'FFEB9C', ordem: 6 },
  // 11/12/2026: lançamento manual do MV («REPASSE 25%»): entra no valor a pagar, sem laudo e sem NC.
  'repasse-manual': { nome: 'Manual: conferir coerência', cor: 'DDEBF7', ordem: 6 },
  // 21/12/2026: USG/Doppler lançado no repasse de IMG (sem a regra de % da USG): cancelar no MV, para voltar na próxima geração.
  'usg-cancelar': { nome: 'USG no IMG: cancelar no MV', cor: 'FFC7CE', ordem: 7 },
  'convenio-excluir': { nome: 'Convênio fora do repasse', cor: 'E4E4E4', ordem: 7 },
  'substituido-pacote': { nome: 'Substituído pelo pacote', cor: 'E4E4E4', ordem: 7 },
  'nao-procedimental': { nome: 'Item não procedimental', cor: 'E2EFDA', ordem: 7 },
  'classificacao-pendente': { nome: 'Classificação pendente', cor: 'D9D9D9', ordem: 8 }
};
const MARCADORES = {
  'data-divergente': 'Data divergente',
  'nome-semelhante': 'Nome apenas semelhante',
  'eq-pendente': 'Equivalência não validada',
  'eq-conflito': 'Equivalência em conflito',
  'eq-divergente': 'Procedimento diverge',
  'eq-sem-cadastro': 'Sem equivalência cadastrada',
  'ambiguo': 'Mais de um laudo plausível',
  'outro-medico': 'Laudo de outro médico',
  'convenio-divergente': 'Convênio divergente',
  'id-duplo': 'ID de paciente com dois cadastros',
  'linha-repetida': 'Linha repetida no MV',
  'mesmo-estudo': 'Laudo do mesmo estudo (regra composta)',
  'mesmo-estudo-possivel': 'Pode ser o mesmo estudo (regra composta)',
  'valor-simbolico': 'Valor simbólico',
  'possivel-bilateral': 'Laudo já usado por linha do mesmo código',
  'hm-excluir': 'HM a excluir do MV (fora da V3)',
  'modalidade-desconhecida': 'Modalidade do grupo não mapeada',
  'modalidade-divergente': 'Modalidade diferente',
  'laudo-sem-data': 'Laudo sem data válida',
  'composta': 'Regra composta',
  'composta-falta': 'Composição incompleta',
  'soma': 'Laudos que somam o código',
  'soma-falta': 'Soma de laudos incompleta',
  'escolhido-titulo': 'Laudo escolhido pelo título (vários exames no mesmo dia)',
  'hm-v3-devido': 'HM V3 devido',
  'hm-v3-excluir': 'HM V3 a excluir',
  'hm-v3-sem-base': 'HM V3 sem exame base',
  'pacote-v3': 'Pacote V3 considerado',
  'base-pacote-v3': 'Base substituída pelo pacote',
  'fora-escopo-v3': 'Modalidade que a V3 não faz',
  'conv-excluir-v3': 'Convênio que não compõe (excluir do MV)',
  'usg-cancelar': 'USG no repasse de IMG (cancelar no MV)'
};

/* Vários exames do mesmo paciente no mesmo dia (ex.: USG de abdome, transvaginal e tireoide no mesmo atendimento):
 * quando a equivalência não decide (sem cadastro, pendente), o título do laudo desempata pela descrição do MV.
 * O laudo escolhido precisa ter afinidade de pelo menos AF_MIN e ficar AF_MARGEM acima de cada alternativa;
 * senão a linha continua «Mais de um laudo plausível» para a pessoa decidir. */
const AF_MIN = 0.4, AF_MARGEM = 0.25, AF_CRUZ = 0.8;
// Título que nomeia uma modalidade que a linha do MV não tem (ex.: «TC JOELHO» × «RX JOELHO»): é outro exame (23/12/2026).
const outraModNoTitulo = (r, titulo) => {
  const mv = new Set(tokensEq(`${r.procDesc || ''} ${r.grupoNome || ''}`).filter(t => MODALIDADE_EQ.has(t)));
  return tokensEq(titulo).some(t => MODALIDADE_EQ.has(t) && !mv.has(t));
};
const pct = v => `${Math.round(v * 100)}%`;

/* Descrição do estudo do Apolo (STUDY_DESCRIPTION) como segunda evidência do código (v3.0.0-alpha.64, decisão de
 * 07/12/2026: só DESEMPATA). Vale apenas quando o título não decide sozinho: título validado para este código e também
 * para outro («um ou outro», conflito), equivalência pendente, ou título sem relação validada com nenhum código. Título validado só para outro código
 * continua «Procedimento diverge». Ex.: «Mamografia Digital» validada para 40808033 e 40808041; estudo «MAMOGRAFIA
 * CONVENCIONAL BILATERAL»; o MV cobrou 40808033 → confirmado pela descrição.
 * Evidência: (a) a descrição está validada na base para este código, e só para ele; ou (b), no conflito, a descrição é o
 * próprio nome do procedimento cobrado no MV (as mesmas palavras, nos dois sentidos). */
function desempatePelaDescricao(idx, r, l, proc, unidadeCod) {
  const naoDecide = ['conflito', 'pendente', 'sem-cadastro'].includes(proc?.estado)
    || (proc?.estado === 'divergente' && !(proc.outrosCodigos || []).length); // título sem relação com nenhum código
  if (!proc || proc.composta || !naoDecide) return proc;
  const desc = String(l.descricao || '').trim();
  if (!desc || chaveTitulo(desc) === chaveTitulo(l.titulo)) return proc;
  const a = avaliarProcedimento(idx, r.codigo, desc, { unidade: unidadeCod, modalidade: l.modalidade, convenio: r.convenio });
  const pelaBase = a.estado === 'validada' && !a.composta;
  const cabeca = String(r.procDesc || '').split('(')[0];
  const peloNome = proc.estado === 'conflito' && !!cabeca.trim() && afinidadeTitulo(r.procDesc, desc) === 1 && afinidadeTitulo(desc, cabeca) === 1;
  if (!pelaBase && !peloNome) return proc;
  return { estado: 'validada', relacao: proc.relacao || a.relacao, viaDescricao: true, tituloDecidia: proc.estado,
    motivo: `Confirmado pela descrição do estudo «${desc}» (o título «${l.titulo}» sozinho não decide: ${proc.motivo.charAt(0).toLowerCase() + proc.motivo.slice(1)})` };
}

// Período de produção coberto pelo relatório: do 1º dia do mês da menor data ao último dia do mês da maior.
function periodoDoRelatorio(regs) {
  const dias = regs.map(r => r.data).filter(Boolean).map(d => d.getTime());
  if (!dias.length) return null;
  const a = new Date(Math.min(...dias)), b = new Date(Math.max(...dias));
  return [new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), 1)), new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + 1, 0))];
}

function laudosDaUnidade(apolo, cfg, unidadeCod) {
  if (!unidadeCod || unidadeCod === '*') return apolo.laudos;
  const nomes = nomesApoloDaUnidade(cfg, unidadeCod), L = apolo.laudos.filter(l => nomes.has(norm(l.unidade)));
  if (!ehUnidadeV3(cfg, unidadeCod)) return L;
  // V3 (Curitiba): a modalidade vem do TITLE do laudo; a MODALITY do Apolo fica guardada em modalidadeApolo.
  return L.map(l => { const m = modalidadeDoTituloV3(l.titulo); return m && m !== l.modalidade ? { ...l, modalidade: m, modalidadeApolo: l.modalidade } : l; });
}

function conferirCruzado(relatorio, apolo, cfg, eqBase, opc) {
  const tol = +opc.tol, minTrunc = +cfg.parametros.minTruncamento, simb = +cfg.parametros.valorSimbolico;
  const idx = indiceEquivalencias(eqBase), unidadeV3 = !!opc.unidadeCod && opc.unidadeCod !== '*' && ehUnidadeV3(cfg, opc.unidadeCod);
  const medicos = opc.medicos && opc.medicos.length ? new Set(opc.medicos) : null;   // null = todos os médicos
  const Lun = laudosDaUnidade(apolo, cfg, opc.unidadeCod);
  const ixNome = indiceNomes(Lun, l => l.dia, l => l.pn);
  // Ponte pelo atendimento (25/11/2026): com o Power BI carregado, o nome completo do atendimento da linha do MV também
  // serve para achar o laudo (nome cortado no MV × abreviado no Apolo). Só no mesmo dia: o atendimento é único por data.
  const ixAt = opc.pbi ? indicePBIAtendimentos(opc.pbi) : null;
  const ponteCache = new Map();   // laudo.i → ponteDoLaudo (só para laudos de outros médicos)
  marcarOrdemDecisao(relatorio.regs);   // chave de decisão com a ordem da linha repetida (v3.0.0-alpha.9)
  aplicarRegrasConfig(cfg);   // modalidade por grupo e HM da V3 configuráveis (P3)

  const B = relatorio.regs.map(r => {
    const cls = classificarItemCfg(r, cfg);   // item 13 (23/12/2026): código cadastrado como não pago vem antes das regras
    // V3: pacote lançado dentro do grupo do exame (descrição «PACOTE …») também é pacote.
    if (unidadeV3 && cls.tipo === 'procedimento' && /\bPACOTE\b/.test(norm(r.procDesc || ''))) return { r, tipo: 'pacote', regraTipo: 'pacote-v3', pn: norm(r.paciente), dia: diaSerial(r.data), mods: modalidadesDoGrupo(r.grupoNome) };
    return { r, tipo: cls.tipo, regraTipo: cls.regra, ...(cls.naoPago ? { naoPago: cls.naoPago } : {}), pn: norm(r.paciente), dia: diaSerial(r.data), mods: modalidadesDoGrupo(r.grupoNome) };
  });
  // V3: linha de convênio que não compõe o repasse (CURSO CETRUS) não disputa laudo (24/11/2026).
  const foraV3 = b => unidadeV3 && convenioForaV3(b.r.convenio);
  // USG no repasse de IMG (r.usgNoImg) vai para cancelamento: não disputa laudo nem traz a USG para as modalidades do relatório.
  const procs = B.filter(b => b.tipo === 'procedimento' && !foraV3(b) && !b.r.repasseManual && !b.r.usgNoImg);
  const modsRelatorio = new Set(procs.flatMap(b => b.mods || []));
  const modsDesconhecidas = procs.some(b => !b.mods);
  const periodo = periodoDoRelatorio(procs.map(b => b.r));

  // 0) Exame (v3.0.0-alpha.4): laudos do mesmo paciente, dia, modalidade e médico. Quando um deles fecha uma regra composta
  // validada, os outros que são parte do mesmo exame (ex.: 2ª página só do Doppler) não disputam as linhas com ele: o exame
  // cumpre a regra, e eles só pegam linha que sobrar (2ª fase do pareamento). Sem disputa, não há «ambíguo» nem
  // «composição incompleta» falsa quando o Doppler vem numa página separada.
  const unEq = opc.unidadeCod === '*' ? '' : opc.unidadeCod, secundarioDe = new Map(), exames = new Map(), grupoExame = new Map();
  for (const l of Lun) if (l.dia !== null && l.pn) { const k = `${l.pn}|${l.dia}|${l.modalidade}|${l.mn}`; (exames.get(k) || exames.set(k, []).get(k)).push(l); grupoExame.set(l.i, k); }
  for (const g of exames.values()) {
    if (g.length < 2) continue;
    const comRegra = g.map(l => ({ l, c: compostaDoTitulo(idx, l.titulo, unEq, l.modalidade) })).filter(x => x.c);
    if (!comRegra.length) continue;
    for (const l of g) { if (comRegra.some(x => x.l === l)) continue; const p = comRegra.find(x => parteDoExame(idx, x.c, l, unEq)); if (p) secundarioDe.set(l.i, p.l.i); }
  }
  // 1) Candidatos: mesmo paciente (nível ≥ 1), data dentro da tolerância, modalidade compatível.
  for (const b of procs) {
    b.cands = [];
    if (!b.pn || b.dia === null) continue;
    const at = ixAt ? ixAt.get(String(b.r.atendimento || '').trim()) : null;
    if (at && at.pn) b.ponte = at;
    const viaNome = ixNome.candidatos(b.pn, b.dia, tol), vistos = new Set(viaNome.map(l => l.i));
    const viaAt = at && at.pn && at.dia === b.dia ? ixNome.candidatos(at.pn, b.dia, 0).filter(l => !vistos.has(l.i)) : [];
    for (const l of [...viaNome, ...viaAt]) {
      // 23/12/2026 (caso real: MV «RX ESCANOMETRIA-OP» × laudo «ESCANOMETRIA» gravado no Apolo com outra modalidade): laudo de
      // modalidade fora do grupo da linha também pode ser o par, mas só com evidência forte — mesma paciente (nome igual ou
      // truncado), mesma data, médico do relatório, sem atravessar USG × IMG, e título com equivalência validada ou quase todo
      // contido na descrição do MV. Ele só disputa a linha depois de todos os laudos da modalidade certa, e o par sai com ressalva.
      let cruz = false;
      if (b.mods && !b.mods.includes(l.modalidade)) {
        if (!(l.dia === b.dia && l.modalidade !== 'US' && b.mods.some(m => m !== 'US') && (!medicos || medicos.has(l.mn)))) continue;
        cruz = true;
      }
      // Laudo de outro médico ligado com segurança (Power BI) a OUTRO atendimento: é de outra visita do paciente (pode haver
      // mais de um atendimento no mesmo dia), não desta linha.
      if (ixAt && medicos && !medicos.has(l.mn) && b.r.atendimento) {
        let pl = ponteCache.get(l.i); if (pl === undefined) { pl = ponteDoLaudo(opc.pbi, l, { cfg, idxEq: idx, unidadeCod: opc.unidadeCod }); ponteCache.set(l.i, pl); }
        if (pl?.nivel === 'firme' && pl.melhor.at.atendimento !== String(b.r.atendimento).trim()) continue;
      }
      let nm = nivelNome(b.pn, l.pn, minTrunc), ponte = false;
      if (at && at.pn && at.dia === b.dia && l.dia === b.dia) { const np = nivelNomePonte(at.pn, l.pn, minTrunc); if (np > nm) { nm = np; ponte = true; } }
      if (!nm) continue;
      const proc = desempatePelaDescricao(idx, b.r, l, avaliarProcedimento(idx, b.r.codigo, l.titulo, { unidade: opc.unidadeCod, modalidade: l.modalidade, convenio: b.r.convenio }), opc.unidadeCod);
      const dd = Math.abs(b.dia - l.dia);
      // Título validado para OUTRO código é evidência contra o par: fica atrás dos pares sem cadastro na mesma faixa.
      const contra = proc.estado === 'divergente' && !proc.composta && (proc.outrosCodigos || []).length > 0;
      const tier = (proc.estado === 'validada' && nm >= 2 && dd === 0) ? 1 : (proc.estado === 'validada' && nm >= 2) ? 2
        : ((proc.estado === 'pendente' || proc.estado === 'conflito') && nm >= 2 && dd === 0) ? 3
          : ((proc.estado === 'pendente' || proc.estado === 'conflito') && nm >= 2) ? 4
            // v3.0.0-alpha.46 (caso real de 25/11/2026): a MESMA paciente, na mesma data, vem antes de um nome apenas semelhante,
            // mesmo quando o título dela está validado para outro código (ex.: «Mamografia Digital» validada para a digital e o MV
            // cobrou a convencional). Antes o nome semelhante de outra paciente ganhava e o laudo certo sobrava «Só no laudo».
            : ((proc.estado === 'divergente' || proc.estado === 'sem-cadastro') && nm >= 2 && dd === 0) ? 5
              : (nm === 1 && ['validada', 'pendente', 'conflito'].includes(proc.estado)) ? 6
                // Nome só semelhante, mesma data, convênio compatível e procedimento sem equivalência: par PENDENTE (decisão humana),
                // em vez de duas linhas soltas («Só no faturamento» + «Só no laudo»).
                : ((proc.estado === 'divergente' || proc.estado === 'sem-cadastro') && nm === 1 && dd === 0 && convenioCompativel(b.r.convenio, l.convenio, cfg) !== false) ? 7 : 0;
      if (!tier) continue;
      // A afinidade só desempata onde a equivalência não decide (faixas 3, 4, 5 e 7). Com equivalência validada, quem
      // decide é a base; e o título de uma regra composta descreve vários procedimentos, não dá para comparar com um só.
      const af = afinidadeTitulo(b.r.procDesc, l.titulo), afd = tier >= 3 && tier !== 6 && !proc.composta ? af : 0;
      // Título quase todo contido na descrição do MV (≥ 80%) e sem nomear outra modalidade («TC JOELHO» × «RX JOELHO» não pareia).
      if (cruz && !(nm >= 2 && (proc.estado === 'validada' || (af >= AF_CRUZ && !outraModNoTitulo(b.r, l.titulo))))) continue;
      // Laudo de OUTRO médico só vira par se o exame for compatível (26/11/2026): equivalência validada, pendente ou em
      // conflito, ou, sem cadastro, título parecido com a descrição do MV. Exame de outra região (ex.: crânio × abdome
      // superior) ou título validado para outro código não pareia: a linha fica «Só no faturamento» — pode ser NC ou laudo
      // lançado no mês seguinte, e quem avalia é a pessoa.
      if (medicos && !medicos.has(l.mn) && !(['validada', 'pendente', 'conflito'].includes(proc.estado) || (proc.estado === 'sem-cadastro' && af >= AF_MIN))) continue;
      b.cands.push({ l, nm, dd, proc, tier, contra, af, afd, mesmoMedico: medicos ? medicos.has(l.mn) : null, conv: convenioCompativel(b.r.convenio, l.convenio, cfg), ponte, cruz });
    }
    const ordem = (x, y) => x.tier - y.tier || (y.mesmoMedico === true) - (x.mesmoMedico === true) || x.contra - y.contra || y.nm - x.nm || x.dd - y.dd || y.afd - x.afd || (y.conv === true) - (x.conv === true) || x.l.i - y.l.i;
    b.cands.sort(ordem);
  }

  // 2) Pareamento um-para-um por faixa: a faixa mais segura escolhe primeiro.
  const usado = new Map();   // laudo.i → b (primeira linha)
  // Regra composta (SOL-F5): o mesmo laudo sustenta uma linha por código esperado da composição.
  // Cada procedimento da regra aceita tantas linhas quanto a sua quantidade (ex.: Doppler ×2).
  const compostoUsos = new Map();   // laudo.i → { id, esperados, usos:[n por procedimento], bs:[] }
  const cabeNoComposto = (b, c) => { const u = compostoUsos.get(c.l.i), k = c.proc.itemIdx; return !!(c.proc.composta && u && u.id === c.proc.composta.id && k !== undefined && (u.usos[k] || 0) < (u.esperados[k]?.qtd || 0)); };
  // 25/11/2026: primeiro os laudos do médico do relatório (todas as faixas); só a linha que ficar sem par procura nos
  // laudos de outros médicos (e, se achar, vira «laudo de outro médico»). Sem médico escolhido, mesmoMedico é null e tudo
  // entra na primeira rodada, como antes.
  // Laudos que somam um código (25/11/2026): antes das faixas, a linha cujo código tem regra validada fica com TODOS os
  // laudos da regra (mesmo paciente, mesmo dia da linha, mesmo médico — o do relatório primeiro). Faltando algum, a
  // linha segue o pareamento normal e ganha o aviso «Soma incompleta».
  for (const b of procs) {
    if (b.par) continue;
    const regras = somasDoCodigo(eqBase, b.r.codigo, opc.unidadeCod, b.r.convenio); if (!regras.length) continue;
    const r = somaDaLinha(regras, b.cands, l => !usado.has(l.i) && l.dia === b.dia, c => c.mesmoMedico === false ? 0 : 1);
    if (!r) continue;
    if (r.falta) { b.somaFalta = r; continue; }
    const c0 = b.cands.find(c => c.l === r.laudos[0]);
    b.par = { ...c0, tier: 1, dd: 0, contra: false, proc: { estado: 'validada', motivo: `Laudos que somam o código: «${nomeSoma(r.soma)}» (${r.soma.responsavel || 'sem responsável'})` }, soma: { regra: r.soma, laudos: r.laudos } };
    for (const l of r.laudos) usado.set(l.i, b);
  }
  for (const deOutro of [false, true]) for (const cruz of [false, true]) for (const fase2 of [false, true]) for (let t = 1; t <= 7; t++) {
    const fila = [];
    for (const b of procs) if (!b.par) for (const c of b.cands) if ((c.mesmoMedico === false) === deOutro && !!c.cruz === cruz && c.tier === t && secundarioDe.has(c.l.i) === fase2 && (!usado.has(c.l.i) || cabeNoComposto(b, c))) fila.push({ b, c });
    // Dentro da faixa, a maior afinidade título × descrição escolhe primeiro: com vários exames do paciente no mesmo dia,
    // cada linha fica com o laudo do seu exame (e não com o primeiro da planilha).
    fila.sort((x, y) => (y.c.mesmoMedico === true) - (x.c.mesmoMedico === true) || x.c.contra - y.c.contra || y.c.nm - x.c.nm || x.c.dd - y.c.dd || y.c.afd - x.c.afd || (y.c.conv === true) - (x.c.conv === true) || x.b.r.seq - y.b.r.seq || x.c.l.i - y.c.l.i);
    for (const { b, c } of fila) {
      if (b.par) continue;
      if (usado.has(c.l.i)) { if (!cabeNoComposto(b, c)) continue; const u = compostoUsos.get(c.l.i); b.par = c; u.usos[c.proc.itemIdx] = (u.usos[c.proc.itemIdx] || 0) + 1; u.bs.push(b); continue; }
      b.par = c; usado.set(c.l.i, b);
      if (c.proc.composta) { const usos = []; usos[c.proc.itemIdx] = 1; compostoUsos.set(c.l.i, { id: c.proc.composta.id, esperados: c.proc.esperados, usos, bs: [b] }); }
    }
  }

  // V3 (Curitiba), regras de 23/11/2026:
  // - exame base do HM: linha de USG/Doppler do mesmo atendimento, ou do mesmo paciente e dia, no relatório;
  // - pacote de ressonância/mamografia substitui o exame base do mesmo paciente e dia, do convênio Bradesco, lançado a 100%.
  const baseDoHM = new Map(), substituidoPor = new Map();
  if (unidadeV3) {
    const usgs = procs.filter(b => ehUSGouDoppler(b.r.grupoNome, b.r.procDesc));
    for (const b of B) if (b.tipo === 'hm') {
      const x = usgs.find(u => (b.r.atendimento && u.r.atendimento === b.r.atendimento && (!b.pn || u.pn === b.pn)) || (b.pn && u.pn === b.pn && u.dia === b.dia));
      if (x) baseDoHM.set(b, x);
    }
    for (const b of B) {
      if (b.tipo !== 'pacote' || !ehPacoteV3({ tipo: 'pacote', grupoNome: b.r.grupoNome, procDesc: b.r.procDesc })) continue;
      const mp = modalidadeDoTituloV3(`${b.r.grupoNome || ''} ${b.r.procDesc || ''}`);
      for (const u of procs) {
        if (substituidoPor.has(u) || !b.pn || u.pn !== b.pn || u.dia !== b.dia || !convenioPacoteV3(u.r.convenio)) continue;
        if (!(+u.r.vlTotal > 0) || Math.abs((+u.r.vlRepasse || 0) - (+u.r.vlTotal || 0)) > 0.01) continue;
        if (mp && !(u.mods || []).includes(mp)) continue;
        substituidoPor.set(u, b);
      }
    }
  }

  // 3) Categoria principal + marcadores de cada linha do MV.
  const linhas = [];
  const chaveExame = l => `${chaveTitulo(l.titulo)}|${l.mn}|${l.dia}`;
  for (const b of B) {
    const r = b.r, marc = new Set(), motivos = [];
    if (r.repeticao) marc.add('linha-repetida');
    if (r.vlTotal <= simb) marc.add('valor-simbolico');
    const out = { origem: 'MV', b, r, l: null, tipo: b.tipo, regraTipo: b.regraTipo, marcadores: marc, motivos, cands: (b.cands || []).slice(0, 5) };
    // Atendimento no Power BI (só na memória: não vai para a rodada gravada nem para o Excel).
    if (b.ponte) Object.defineProperty(out, 'ponte', { value: b.ponte, enumerable: false });
    // V3 (Curitiba): HM de USG/Doppler Unimed é devido sem laudo próprio, desde que o exame base esteja no relatório.
    // HM de raio-X e mamografia (e qualquer outro que não seja USG Unimed) não é pago a ninguém: «HM a excluir do MV» (SOL-F30, regras de 23/11/2026).
    if (r.repasseManual) {
      const m = r.repasseManual; out.status = 'repasse-manual';
      motivos.push(`Lançamento manual do MV (repasse ${m.numero}${m.data ? ` de ${m.data}` : ''} «${m.descricao}»${r.semLinhaNoPDF ? ', só com o total no PDF' : ''}). Sem equivalência possível: confira a coerência à mão e aceite para entrar no valor a pagar (não vira NC sozinho).`);
      linhas.push(out); continue;
    }
    if (r.usgNoImg) {
      const j = r.usgNoImg.jaUSG; marc.add('usg-cancelar'); out.status = 'usg-cancelar';
      motivos.push(`USG/Doppler no repasse de IMG (repasse ${r.repasse}${r.pctCalculado ? ', sem % de USG: 100% do valor' : ''}): cancelar no MV (não excluir), para o procedimento voltar na próxima geração de repasse. ${j ? `Já conferido na fase de USG (rodada de ${fmtData(new Date(j.em))}${j.aceite ? ', com aceite' : ''}): o lançamento aqui está em dobro.` : 'Ainda não aparece em nenhuma conferência de USG: depois do cancelamento, ele deve vir no repasse de USG.'}`);
      linhas.push(out); continue;
    }
    if (foraV3(b)) {
      marc.add('conv-excluir-v3'); out.status = 'convenio-excluir';
      motivos.push(`Convênio «${r.convenio}» não compõe o repasse da V3: excluir do MV (fora da contagem de exames e do cálculo).`);
      linhas.push(out); continue;
    }
    if (b.tipo === 'hm' && unidadeV3) {
      const sit = hmV3Situacao(r.grupoNome, r.procDesc, r.convenio);
      if (sit.devido) {
        const base = baseDoHM.get(b);
        if (base) {
          marc.add('hm-v3-devido'); out.status = 'conferido'; out.baseHM = base.r.seq; out.baseConvenio = base.r.convenio || '';
          motivos.push(`HM V3 devido: HM de USG/Doppler Unimed entra no repasse da V3 sem precisar de laudo; exame base no relatório: ${base.r.codigo} - ${base.r.procDesc} (${fmtData(base.r.data)}).`);
        } else {
          marc.add('hm-v3-sem-base'); out.status = 'hm-sem-base';
          motivos.push('HM V3 sem exame base: HM de USG/Doppler Unimed só é pago com o exame de USG do mesmo atendimento (ou do mesmo paciente e dia) no relatório. Verificar no MV ou aceitar com justificativa.');
        }
      } else {
        marc.add('hm-v3-excluir'); out.status = 'hm-pendente'; out.motivoHMV3 = sit.motivo; out.hmV3SeriaDevido = !!sit.seriaDevido;
        if (sit.seriaDevido) motivos.push('Atenção: é HM de USG/Doppler do convênio Unimed, mas está num grupo que nunca é pago. Confira se o grupo do MV está certo.');
        motivos.push(`HM V3 a excluir (${MOTIVO_HM_V3[sit.motivo]}): na V3 só se paga HM de USG/Doppler do convênio Unimed (este é «${r.procDesc || r.grupoNome}», grupo «${r.grupoNome || '—'}», convênio «${r.convenio || '—'}»). Excluir do MV; não é NC por si só.`);
      }
      linhas.push(out); continue;
    }
    // V3: pacote de ressonância/mamografia é considerado pelo valor do MV e notificado.
    if (b.tipo === 'pacote' && unidadeV3 && ehPacoteV3({ tipo: 'pacote', grupoNome: r.grupoNome, procDesc: r.procDesc })) {
      const subs = [...substituidoPor].filter(([, pk]) => pk === b).map(([u]) => u);
      marc.add('pacote-v3'); out.status = 'conferido';
      motivos.push(`Pacote V3 considerado pelo valor do MV (R$ ${fmtBR(r.vlRepasse)})${subs.length ? `: substitui ${subs.map(u => `${u.r.codigo} - ${u.r.procDesc} (${u.r.convenio}, lançado a 100%)`).join('; ')}` : '; nenhum exame base Bradesco a 100% do mesmo paciente e dia no relatório: conferir'}.`);
      linhas.push(out); continue;
    }
    if (b.tipo !== 'procedimento') {
      out.status = b.tipo === 'hm' ? 'hm-pendente' : b.tipo === 'desconhecido' ? 'classificacao-pendente' : 'nao-procedimental';
      // SOL-F48 (23/11/2026): fora da V3 nenhum HM é pago, de nenhum grupo (raio-X, mamografia, ressonância, PF, USG…).
      // Não compõe o repasse (classe Excluído) e é notificado para exclusão do MV; não é NC por si só.
      if (b.tipo === 'hm') marc.add('hm-excluir');
      if (b.tipo === 'excluir') marc.add('item-excluir');
      motivos.push(b.naoPago ? motivoNaoPago(b.naoPago) : b.tipo === 'excluir' ? `Não compõe o repasse: excluir do MV («${r.procDesc || r.codigo}» não é pago).` : b.tipo === 'hm' ? `HM a excluir do MV: fora da V3 nenhum HM é pago (grupo «${r.grupoNome || '—'}», convênio «${r.convenio || '—'}»). Não compõe o repasse; não é NC por si só.`
        : b.tipo === 'desconhecido' ? 'Tipo de item não reconhecido pelas regras de classificação: revisar e cadastrar regra.'
          : `${TIPOS_ITEM[b.tipo]}: sem correspondência esperada na planilha de laudos (RN-202).`);
      linhas.push(out); continue;
    }
    if (!b.mods) marc.add('modalidade-desconhecida');
    if (unidadeV3 && b.mods && !b.mods.some(m => MODALIDADES_V3.has(m))) { marc.add('fora-escopo-v3'); motivos.push(`A V3 não faz ${b.mods.map(m => NOME_MODALIDADE[m] || m).join('/').toLowerCase()} hoje: verificar o lançamento (e cadastrar a regra do médico se passar a fazer).`); }
    const p = b.par;
    if (p) {
      out.l = p.l; out.par = p;
      if (p.dd) { marc.add('data-divergente'); motivos.push(`Data: MV ${fmtData(r.data)} × laudo ${fmtData(p.l.data)}`); }
      if (p.soma) { marc.add('soma'); motivos.push(`${p.soma.laudos.length} laudos fecham o código pela regra «${nomeSoma(p.soma.regra)}»: ${p.soma.laudos.map(l => `«${l.titulo}»`).join(' + ')} (${p.l.medico || 'sem médico'}).`); }
      if (b.somaFalta && !p.soma) { marc.add('soma-falta'); motivos.push(`Soma incompleta pela regra «${nomeSoma(b.somaFalta.soma)}»: falta ${b.somaFalta.falta.join(', ')} no mesmo dia.`); }
      if (p.nm === 1) { marc.add('nome-semelhante'); motivos.push(`Nome apenas semelhante: MV «${r.paciente}» × laudo «${p.l.paciente}»`); }
      if (p.proc.viaDescricao) motivos.push(p.proc.motivo);
      if (p.proc.estado === 'pendente') { marc.add('eq-pendente'); motivos.push(`${p.proc.motivo}: ${r.codigo} × «${p.l.titulo}»`); }
      if (p.proc.estado === 'conflito') { marc.add('eq-conflito'); motivos.push(p.proc.motivo); }
      if (p.proc.estado === 'divergente') { marc.add('eq-divergente'); motivos.push(`Procedimento diverge: MV «${r.codigo} - ${r.procDesc}» × laudo «${p.l.titulo}». ${p.proc.motivo}`); }
      if (p.proc.estado === 'sem-cadastro') { marc.add('eq-sem-cadastro'); motivos.push(`Sem equivalência para ${r.codigo} × «${p.l.titulo}»`); }
      if (p.mesmoMedico === false) { marc.add('outro-medico'); motivos.push(`Laudo assinado por outro médico: ${p.l.medico || '(sem médico)'}`); }
      if (p.conv === false) { marc.add('convenio-divergente'); motivos.push(`Convênio: MV «${r.convenio}» × laudo «${p.l.convenio}»`); }
      if (p.l.idDuplo) marc.add('id-duplo');
      if (p.cruz) { marc.add('modalidade-divergente'); motivos.push(`Modalidade diferente: o grupo do MV é de ${(b.mods || []).map(m => (NOME_MODALIDADE[m] || m).toLowerCase()).join('/')} e o laudo está no Apolo como ${(NOME_MODALIDADE[p.l.modalidade] || p.l.modalidade || 'modalidade não informada').toLowerCase()}; par pela mesma paciente, data e título.`); }
      // Ambiguidade: outro laudo da mesma faixa, materialmente diferente, que não está com uma linha do mesmo código.
      // Página secundária de um exame do mesmo grupo (ex.: 2 Dopplers de tireoide no dia, cada um com a sua página de USG)
      // não é outro laudo plausível para a linha: ela pertence ao exame, qualquer que seja o laudo principal dele.
      const mesmoGrupo = c => grupoExame.has(c.l.i) && grupoExame.get(c.l.i) === grupoExame.get(p.l.i);
      const mesmoExame = c => secundarioDe.get(c.l.i) === p.l.i || secundarioDe.get(p.l.i) === c.l.i || (mesmoGrupo(c) && (secundarioDe.has(c.l.i) || secundarioDe.has(p.l.i)));
      const alt0 = b.cands.filter(c => c.tier === p.tier && c.l !== p.l && (!c.cruz || p.cruz) && chaveExame(c.l) !== chaveExame(p.l) && !mesmoExame(c)
        && !(usado.has(c.l.i) && usado.get(c.l.i).r.codigo === r.codigo && usado.get(c.l.i) !== b));
      // Alternativa claramente de outro exame pelo título (afinidade bem menor) não deixa a linha ambígua.
      const peloTitulo = c => p.afd >= AF_MIN && p.afd - c.afd >= AF_MARGEM;
      const alt = alt0.filter(c => !peloTitulo(c)), descartadas = alt0.filter(peloTitulo);
      if (alt.length) { marc.add('ambiguo'); motivos.push(`${alt.length + 1} laudos plausíveis na mesma faixa: ${[p, ...alt].map(c => `«${c.l.titulo}» (${c.l.medico || 'sem médico'}, título ${pct(c.af)})`).join('; ')}`); }
      else if (descartadas.length) { marc.add('escolhido-titulo'); out.peloTitulo = true; motivos.push(`Laudo escolhido pelo título entre ${descartadas.length + 1} exames do paciente no mesmo período: «${p.l.titulo}» corresponde a ${pct(p.af)} da descrição do MV «${r.procDesc || r.codigo}»; ${descartadas.map(c => `«${c.l.titulo}» ${pct(c.af)}`).join('; ')}.`); }
      if (p.proc.composta) {
        marc.add('composta');
        const u = compostoUsos.get(p.l.i), falta = u ? u.esperados.filter(e => e.qtd > (u.usos[e.i] || 0)) : [];
        out.composta = p.proc.composta.id;
        // Para a tela (25/11/2026): esperado × lançado da regra, e se o código da linha está fora dela.
        out.compostaDet = { nome: nomeComposta(p.proc.composta), titulo: p.l.titulo, fora: p.proc.estado === 'divergente',
          itens: u ? u.esperados.filter(e => e.qtd > 0).map(e => ({ rotulo: e.rotulo, esperado: e.qtd, lancado: u.usos[e.i] || 0 })) : (p.proc.esperados || []).filter(e => e.qtd > 0).map(e => ({ rotulo: e.rotulo, esperado: e.qtd, lancado: null })) };
        motivos.push(`${p.proc.motivo}.${falta.length ? '' : ' Composição completa no MV.'}`);
        if (falta.length) { marc.add('composta-falta'); out.compostaFalta = true; motivos.push(`Composição incompleta: o laudo «${p.l.titulo}» espera ${textoEsperados(u.esperados)}; falta ${falta.map(e => `${e.rotulo} (esperado ×${e.qtd}, lançado ×${u.usos[e.i] || 0})`).join(', ')} no MV.`); }
      }
      const bloqueio = p.tier >= 3 || marc.has('ambiguo');
      const comRessalva = p.tier === 2 || marc.has('convenio-divergente') || marc.has('id-duplo') || marc.has('composta-falta') || marc.has('modalidade-divergente');
      // Laudo de outro médico: só a diferença de médico (par que seria «Conferido») → NC de prestador incorreto;
      // com qualquer outra diferença, continua Pendente para a pessoa avaliar.
      out.status = bloqueio ? 'pendente' : marc.has('outro-medico') ? (comRessalva ? 'pendente' : 'prestador-incorreto') : comRessalva ? 'ressalva' : 'conferido';
      if (out.status === 'conferido') motivos.unshift(`Par único: ${p.nm === 3 ? 'nome idêntico' : 'nome truncado compatível'}, mesma data, ${p.proc.motivo.toLowerCase()}`);
    } else {
      out.status = 'so-faturamento';
      // Regra composta: código que não faz parte da composição para o convênio (ex.: articular na UNIMED).
      const sobra = (b.cands || []).find(c => c.proc.sobra);
      if (sobra) { marc.add('eq-divergente'); out.compostaSobra = sobra.proc.composta.id; motivos.push(`${sobra.proc.motivo}: cobrança sem sustentação no laudo «${sobra.l.titulo}».`); }
      const irmao = (b.cands || []).find(c => usado.has(c.l.i) && usado.get(c.l.i).r.codigo === r.codigo && c.tier <= 4);
      if (irmao) { marc.add('possivel-bilateral'); motivos.push(`Há laudo compatível («${irmao.l.titulo}») já associado a outra linha do mesmo código: verificar cobrança por lado ou duplicidade.`); }
      else if (b.cands && b.cands.length) motivos.push(`Laudos do paciente existem, mas já estão associados a outras linhas (${b.cands.length} candidato(s)).`);
      else motivos.push(b.pn ? `Nenhum laudo do paciente na unidade em ±${tol} dia(s) com modalidade compatível.` : 'Linha do MV sem nome de paciente.');
    }
    const pk = substituidoPor.get(b);
    if (pk) {
      out.statusAntesPacote = out.status; out.status = 'substituido-pacote'; marc.add('base-pacote-v3');
      motivos.unshift(`Substituído pelo pacote: exame base do convênio ${r.convenio} lançado a 100% (erro do MV); vale o pacote «${pk.r.procDesc}» (R$ ${fmtBR(pk.r.vlRepasse)}) do mesmo paciente e dia. Não compõe repasse.`);
    }
    linhas.push(out);
  }

  // 4) Laudos do escopo sem lançamento no MV.
  // Relatório vazio («Sem relatório no MV», 11/12/2026): só os laudos do grupo da linha de «Prestadores por unidade».
  const doGrupo = opc.filtroLaudo || (() => true);
  // 21/12/2026 («nenhum laudo deve ser dispensado»; caso real: «Radiografia panorâmica dos membros inferiores» gravada no
  // Apolo como CT, e o MV cobrou RX escanometria): laudo do médico com modalidade fora do relatório também entra quando a
  // paciente tem linha de procedimento neste relatório (nome igual ou truncado, data na tolerância). Ele NÃO pareia com a
  // linha do MV (os critérios do motor continuam os mesmos): aparece como «Só no laudo», e a busca pelo nome mostra os dois.
  const ixMV = indiceNomes(procs, b => b.dia, b => b.pn);
  const pacienteNoRelatorio = l => l.dia !== null && !!l.pn && ixMV.candidatos(l.pn, l.dia, tol).some(b => nivelNome(b.pn, l.pn, minTrunc) >= 2);
  const modForaDoRelatorio = l => !(modsDesconhecidas || !modsRelatorio.size || modsRelatorio.has(l.modalidade));
  // Correção de 21/12/2026 (alpha.93): essa exceção não atravessa USG × IMG. A USG é conferida no relatório próprio: laudo de
  // USG não entra no relatório só das demais modalidades (nem o contrário), mesmo com a paciente nos dois. Na V3 vale tudo junto.
  const temUS = modsRelatorio.has('US'), temOutras = [...modsRelatorio].some(m => m !== 'US');
  const mesmoLadoUSG = l => unidadeV3 || modsDesconhecidas || (l.modalidade === 'US' ? temUS : temOutras);
  const escopo = Lun.filter(l => (!medicos || medicos.has(l.mn)) && doGrupo(l)
    && (!modForaDoRelatorio(l) || (pacienteNoRelatorio(l) && mesmoLadoUSG(l)))
    && (!periodo || (l.data && l.data >= periodo[0] && l.data <= periodo[1])));
  const escopoSemData = periodo ? Lun.filter(l => l.dia === null && (!medicos || medicos.has(l.mn)) && doGrupo(l)
    && (modsDesconhecidas || !modsRelatorio.size || modsRelatorio.has(l.modalidade))) : [];
  // Laudo do mesmo estudo de uma regra composta (ex.: «USG transvaginal com Doppler» fechou transvaginal + Doppler, e o
  // mesmo exame tem um 2º laudo «Doppler de transvaginal»): mesmo paciente e dia, e o título aponta para um código já
  // lançado pela composição — por equivalência validada ou por estar na lista «mesmo estudo» da regra.
  const mesmoEstudo = l => {
    if (l.dia === null) return null;
    // Vários exames compostos no mesmo dia (ex.: punção e Doppler de tireoide): vale o que reconhece o laudo; sem nenhum,
    // o primeiro fica como «pode ser o mesmo estudo».
    let possivel = null;
    for (const [li, u] of compostoUsos) {
      const L = usado.get(li)?.par?.l; if (!L || L === l || L.pn !== l.pn || L.dia !== l.dia) continue;
      const regra = (idx.compostas || []).find(c => c.id === u.id), cods = [...new Set(u.bs.map(b => b.r.codigo))];
      const naRegra = (regra?.titulosMesmoEstudo || []).some(t => chaveTitulo(t) === chaveTitulo(l.titulo));
      const viaEq = !naRegra && cods.some(cd => { const a = avaliarProcedimento(idx, cd, l.titulo, { unidade: opc.unidadeCod === '*' ? '' : opc.unidadeCod, modalidade: l.modalidade }); return a.estado === 'validada' && !a.composta; });
      // Laudo de outro médico no mesmo dia: pode ser parte do exame, mas quem recebe muda — fica para a pessoa decidir.
      const r = { L, regra, cods, via: L.mn !== l.mn ? null : naRegra ? 'regra' : viaEq ? 'eq' : null };
      if (r.via) return r;
      possivel = possivel || r;
    }
    return possivel;
  };
  for (const l of [...escopo, ...escopoSemData]) {
    if (usado.has(l.i)) continue;
    const marc = new Set(); if (l.dia === null) marc.add('laudo-sem-data'); if (l.idDuplo) marc.add('id-duplo');
    if (l.dia !== null && modForaDoRelatorio(l)) { marc.add('modalidade-divergente'); linhas.push({ origem: 'Apolo', status: 'so-laudo', b: null, r: null, l, tipo: 'procedimento', marcadores: marc, motivos: ['Sem lançamento correspondente neste relatório do MV.', `Laudo de ${(NOME_MODALIDADE[l.modalidade] || l.modalidade || 'modalidade não informada').toLowerCase()}, fora das modalidades deste relatório, mas a paciente tem lançamento aqui: confira pelo nome se é o mesmo atendimento.`], cands: [] }); continue; }
    const me = mesmoEstudo(l), nome = me?.regra ? nomeComposta(me.regra) : 'regra composta';
    if (me?.via) { marc.add('mesmo-estudo'); linhas.push({ origem: 'Apolo', status: 'conferido', b: null, r: null, l, tipo: 'procedimento', marcadores: marc, motivos: [`Mesmo estudo do laudo «${me.L.titulo}» (mesmo paciente e dia), já lançado pela regra composta «${nome}»: ${me.cods.join(' + ')}${me.via === 'regra' ? ' — título incluído na regra como do mesmo estudo' : ' — equivalência validada do título'}.`], cands: [], mesmoEstudo: me.regra?.id || '' }); continue; }
    if (me) { marc.add('mesmo-estudo-possivel'); linhas.push({ origem: 'Apolo', status: 'so-laudo', b: null, r: null, l, tipo: 'procedimento', marcadores: marc, motivos: ['Sem lançamento correspondente neste relatório do MV.', `Pode ser o mesmo estudo do laudo «${me.L.titulo}» (mesmo paciente e dia), já lançado pela regra composta «${nome}»: ${me.cods.join(' + ')}.`], cands: [], mesmoEstudoPossivel: { regraId: me.regra?.id || '', nome, laudo: me.L.titulo, cods: me.cods } }); continue; }
    linhas.push({ origem: 'Apolo', status: 'so-laudo', b: null, r: null, l, tipo: 'procedimento', marcadores: marc, motivos: ['Sem lançamento correspondente neste relatório do MV.'], cands: [] });
  }

  // 5) Indicadores: registros únicos × ocorrências de marcadores (RN-178, RN-187).
  const porStatus = {}; for (const k of Object.keys(STATUS_CONF)) porStatus[k] = { n: 0, vlRepasse: 0, vlTotal: 0 };
  const porMarcador = {}; for (const k of Object.keys(MARCADORES)) porMarcador[k] = 0;
  for (const x of linhas) {
    const s = porStatus[x.status]; s.n++; if (x.r) { s.vlRepasse += x.r.vlRepasse; s.vlTotal += x.r.vlTotal; }
    for (const m of x.marcadores) porMarcador[m]++;
  }
  for (const s of Object.values(porStatus)) { s.vlRepasse = r2(s.vlRepasse); s.vlTotal = r2(s.vlTotal); }
  const porTipo = Object.fromEntries([...contar(B, b => b.tipo)]);
  // Quantidade por procedimento: linhas do MV × laudos do escopo cujo título é validado para o código.
  const porCodigo = new Map();
  for (const b of procs) { const e = porCodigo.get(b.r.codigo) || { codigo: b.r.codigo, desc: b.r.procDesc, mv: 0, conferido: 0, ressalva: 0, laudosValidados: 0 }; e.mv++; porCodigo.set(b.r.codigo, e); }
  for (const x of linhas) if (x.r && porCodigo.has(x.r.codigo) && (x.status === 'conferido' || x.status === 'ressalva')) porCodigo.get(x.r.codigo)[x.status]++;
  for (const l of escopo) for (const e of (idx.porTitulo.get(chaveTitulo(l.titulo)) || [])) if (e.status === 'validada' && porCodigo.has(e.codigo)) porCodigo.get(e.codigo).laudosValidados++;
  const titulosSemValidacao = [...contar(escopo.filter(l => !(idx.porTitulo.get(chaveTitulo(l.titulo)) || []).some(e => e.status === 'validada')), l => l.titulo)].sort((a, b) => b[1] - a[1]);
  return {
    tipo: 'conferencia', linhas, porStatus, porMarcador, porTipo, porCodigo: [...porCodigo.values()], titulosSemValidacao,
    nMV: B.length, nProcedimentos: procs.length, nLaudosUnidade: Lun.length, nLaudosEscopo: escopo.length, nPares: usado.size,
    periodo, modalidades: [...modsRelatorio], modsDesconhecidas, eqRevisao: eqBase.revisao,
    eqValidadas: eqBase.itens.filter(e => e.status === 'validada').length
  };
}

/* P1 (auditoria 16/11/2026) — «Exportar só o filtrado»: o mesmo resultado só com as linhas pedidas. Indicadores refeitos
 * a partir delas (situação, marcadores, decisões e tipo de item); nada do resultado original muda. */
function resultadoFiltrado(res, linhas) {
  const porStatus = {}; for (const k of Object.keys(STATUS_CONF)) porStatus[k] = { n: 0, vlRepasse: 0, vlTotal: 0 };
  const porMarcador = {}; for (const k of Object.keys(MARCADORES)) porMarcador[k] = 0;
  const porDecisao = { nc: 0, considerar: 0, dispensado: 0, resolvido: 0 }, porTipo = {};
  for (const x of linhas) {
    const s = porStatus[x.status]; s.n++; if (x.r) { s.vlRepasse += x.r.vlRepasse; s.vlTotal += x.r.vlTotal; porTipo[x.tipo] = (porTipo[x.tipo] || 0) + 1; }
    for (const m of x.marcadores) porMarcador[m]++;
    if (x.decisao) porDecisao[x.decisao.tipo] = (porDecisao[x.decisao.tipo] || 0) + 1;
  }
  for (const s of Object.values(porStatus)) { s.vlRepasse = r2(s.vlRepasse); s.vlTotal = r2(s.vlTotal); }
  return { ...res, linhas, porStatus, porMarcador, porDecisao, porTipo, filtrado: true };
}

/* Diagnóstico em uma frase da linha aberta (pedido de 25/11/2026): título curto + explicação, a partir do que a
 * conferência já calculou (status, marcadores, regra composta). nivel: ok | warn | err. Sem dado novo: só organiza. */
function diagnosticoLinha(x) {
  const r = x.r, l = x.l, m = x.marcadores || new Set(), c = x.compostaDet, mot = (x.motivos || [])[0] || '';
  const mv = r ? `${r.codigo} ${r.procDesc || ''}`.trim() : '';
  const esperaTxt = c ? c.itens.map(i => `${i.esperado > 1 ? `${i.esperado}× ` : ''}${i.rotulo}`).join(' + ') : '';
  if (m.has('soma') && x.par?.soma) return { nivel: 'ok', titulo: `Os ${x.par.soma.laudos.length} laudos do paciente fecham o código da conta`, texto: `Regra «${nomeSoma(x.par.soma.regra)}»: ${x.par.soma.laudos.map(l => `«${l.titulo}»`).join(' + ')}, ${l?.medico || 'sem médico'}.` };
  if (m.has('soma-falta')) return { nivel: 'warn', titulo: 'Soma de laudos incompleta', texto: (x.motivos || []).find(t => t.startsWith('Soma incompleta')) || mot };
  if (c && c.fora && r) return { nivel: 'err', titulo: 'O MV lançou um código que não faz parte do exame laudado', texto: `O laudo «${c.titulo}», pela regra composta «${c.nome}», espera ${esaperaOu(esperaTxt)}. O MV lançou ${mv}, que não é parte dessa regra.` };
  if (c && c.itens.some(i => i.lancado !== null && i.lancado < i.esperado)) {
    const falta = c.itens.filter(i => i.lancado !== null && i.lancado < i.esperado).map(i => i.rotulo).join(', ');
    return { nivel: 'warn', titulo: 'Composição incompleta no MV', texto: `O laudo «${c.titulo}» espera ${esaperaOu(esperaTxt)}; falta no MV: ${falta}.` };
  }
  if (x.status === 'so-laudo' && x.ponteLaudo?.nivel === 'duvida') return { nivel: 'warn', titulo: 'Dois ou mais atendimentos possíveis no Power BI', texto: 'Ressalva para análise: o mais provável aparece primeiro, com os critérios que bateram.' };
  if (x.status === 'so-laudo' && x.pbi?.situacao === 'outro-prestador') return { nivel: 'err', titulo: `Atendimento ${x.pbi.atendimento || ''} faturado, mas fora do repasse deste prestador`.replace('  ', ' '), texto: `No Power BI está faturado para o prestador ${x.pbi.prestador || '—'}. Provável lançamento para outro prestador; confira a conta ${x.pbi.conta || '—'} no MV.` };
  if (x.status === 'so-laudo') return { nivel: 'err', titulo: 'Laudo sem lançamento neste relatório do MV', texto: 'Em geral o exame está lançado para outro prestador. Também pode ser conta aberta, fora de remessa ou código TUSS errado na conta.' };
  if (x.status === 'so-faturamento') return { nivel: 'err', titulo: 'Lançado no MV sem laudo correspondente', texto: mot };
  if (m.has('outro-medico')) return { nivel: 'err', titulo: 'Laudo assinado por outro médico', texto: `O laudo é de ${l?.medico || '(sem médico)'}, não do prestador deste relatório.${x.status === 'prestador-incorreto' ? ' Corrigir o prestador no MV.' : ''}` };
  if (m.has('ambiguo')) return { nivel: 'warn', titulo: 'Mais de um laudo plausível', texto: 'Escolha o laudo certo entre os candidatos.' };
  if (m.has('eq-divergente')) return { nivel: 'err', titulo: 'Procedimento do MV diferente do laudo', texto: `O MV lançou ${mv}; o laudo é «${l?.titulo || ''}».` };
  if (m.has('eq-pendente') || m.has('eq-sem-cadastro') || m.has('eq-conflito')) return { nivel: 'warn', titulo: 'Equivalência código × título ainda não decidida', texto: mot };
  if (m.has('convenio-divergente')) return { nivel: 'warn', titulo: 'Convênio diferente entre MV e laudo', texto: mot };
  if (m.has('nome-semelhante')) return { nivel: 'warn', titulo: 'Nome do paciente apenas semelhante', texto: mot };
  if (x.status === 'conferido') return { nivel: 'ok', titulo: 'Par conferido', texto: mot };
  if (x.status === 'ressalva') return { nivel: 'warn', titulo: 'Conferido com ressalva', texto: mot };
  return { nivel: 'warn', titulo: STATUS_CONF[x.status]?.nome || 'Linha para analisar', texto: mot };
}
const esaperaOu = t => t || 'os itens da regra';
