/* ============================================================
 * Fechamento do repasse (SOL-F7)
 * - Valor de cada prestador × unidade = total do relatório do MV da ÚLTIMA rodada de
 *   conferência COM ACEITE na competência. Sem aceite: o valor aparece como prévia.
 * - A ferramenta soma e confere; não recalcula repasse. Percentual de USG e valor por laudo
 *   do IMG viram avisos quando não batem com as regras de Bases.
 * - Situação: Verificar (rodada sem aceite) · Sem valores (sem relatório) · Conferido (com
 *   aceite, a enviar) · E-mail enviado (relatório enviado no Fluxo) · Concluído (NF ao Financeiro).
 * ============================================================ */
const SITUACAO_FECH = {
  verificar: { nome: 'Verificar', cor: 'FF0000', fc: 'FFFFFF' },
  sem: { nome: 'Sem valores', cor: 'FFC000', fc: '000000' },
  conferido: { nome: 'Conferido · a enviar', cor: 'D9D9D9', fc: '000000' },
  enviado: { nome: 'E-mail enviado / aguardando nota', cor: '00B0F0', fc: '000000' },
  concluido: { nome: 'Concluído', cor: '00B050', fc: 'FFFFFF' }
};
/* SOL-F19 (v3.0.0-alpha.15) — Quadro por prestador. A coluna sai dos dados que já existem (rodada, aceite, controle
 * documental do Fluxo); «Aguardando terceiros» é a única marca à mão (com motivo e de quem), em fech.aguardando[tipo][cod]. */
const COLUNAS_QUADRO = [
  ['conferir', 'A conferir', 'sem rodada de conferência'], ['correcao', 'Em correção', 'rodada sem aceite em alguma unidade'],
  ['terceiros', 'Aguardando terceiros', 'marcado à mão, com motivo'], ['aceite', 'Com aceite', 'aceite em todas as unidades; e-mail não enviado'],
  ['enviado', 'Enviado', 'e-mail enviado (relatório e prévia)'], ['nf', 'NF recebida', 'NF recebida, ainda não encaminhada'], ['concluido', 'Concluído', 'NF encaminhada ao Financeiro']];
const QUEM_AGUARDA = [['medico', 'Médico'], ['unidade', 'Unidade'], ['faturamento', 'Faturamento'], ['outro', 'Outro']];
function colunaQuadro(x) {
  const d = x.doc || {};
  if (d.nfFinanceiro) return 'concluido';
  if (x.aguardando) return 'terceiros';
  if (!x.temValores) return 'conferir';
  if (x.semAceite.length) return 'correcao';
  return d.nfRecebida ? 'nf' : d.relatorio ? 'enviado' : 'aceite';
}
/* Arrastar no quadro (prévia aprovada em 25/11/2026: docs/prototipos/quadro-arrastar/): soltar numa coluna vira a ação que
 * leva o cartão até ela. A conferir e Em correção seguem a conferência (não aceitam). Aguardando terceiros pede o motivo.
 * Com aceite → Concluído exigem aceite em todas as unidades; pular etapas registra as do meio; voltar desfaz as da direita.
 * Devolve { ok, motivo, aguardando, tirarAguardando, marcar: [campos], desmarcar: [campos], confirmar: texto|'' }. */
const DOC_POR_COLUNA = { aceite: [], enviado: ['relatorio'], nf: ['relatorio', 'nfRecebida'], concluido: ['relatorio', 'nfRecebida', 'nfFinanceiro'] };
const NOME_DOC = { relatorio: 'e-mail enviado', nfRecebida: 'NF recebida', nfFinanceiro: 'NF encaminhada ao Financeiro' };
function movimentoQuadro(x, destino) {
  const nao = motivo => ({ ok: false, motivo });
  if (destino === x.coluna) return nao('já está aqui');
  if (destino === 'conferir' || destino === 'correcao') return nao('segue a conferência');
  if (destino === 'terceiros' && x.doc?.nfFinanceiro) return nao('já concluído: volte antes para NF recebida');
  if (destino === 'terceiros') return { ok: true, aguardando: true, marcar: [], desmarcar: [], confirmar: '' };
  const quer = DOC_POR_COLUNA[destino]; if (!quer) return nao('coluna desconhecida');
  if (!x.temValores) return nao('sem rodada de conferência');
  if (x.semAceite.length) return nao('precisa de aceite em todas as unidades');
  const d = x.doc || {}, campos = ['relatorio', 'nfRecebida', 'nfFinanceiro'];
  const marcar = campos.filter(c => quer.includes(c) && !d[c]), desmarcar = campos.filter(c => !quer.includes(c) && d[c]);
  const confirmar = desmarcar.length ? `Desfaz: ${desmarcar.map(c => NOME_DOC[c]).join(', ')}.` : marcar.length > 1 ? `Registra juntas, com a data de hoje: ${marcar.map(c => NOME_DOC[c]).join(', ')}.` : '';
  return { ok: true, tirarAguardando: !!x.aguardando, marcar, desmarcar, confirmar };
}
const fechamentoVazio = () => ({ ajustes: { usg: {}, img: {}, curitiba: {} }, nfs: [], blocos: { complementar: [], cetrus: [] }, valorPeriodoCetrus: 1000, obs: { usg: '', img: '', curitiba: '' }, manual: {} });

/* ---------- NF complementar (SOL-F28): lançamentos da competência em USG, IMG e Curitiba ----------
 * {id, tipo:'usg'|'img'|'curitiba', cod, nome, categoria, unidade (cód. da unidade do CNPJ de emissão),
 *  quantidade, valorUnitario, valor, obs, por, em}. A competência é sempre a do fechamento. */
// Lançamentos da competência; os blocos antigos (PET-CT/Pluvicto e Cetrus) viram lançamentos.
function nfsDoFechamento(fech) {
  if ((fech.nfs || []).length) return fech.nfs;
  const out = [], b = fech.blocos || {};
  for (const c of b.complementar || []) {
    if (+c.petct) out.push({ id: novoId('nf'), tipo: 'img', cod: String(c.cod || ''), nome: c.nome || '', categoria: 'Laudos PET-CT', unidade: '17', quantidade: 0, valorUnitario: 0, valor: +c.petct, obs: '', migrado: true });
    if (+c.pluvicto) out.push({ id: novoId('nf'), tipo: 'img', cod: String(c.cod || ''), nome: c.nome || '', categoria: 'Aplicação Pluvicto', unidade: '17', quantidade: 0, valorUnitario: 0, valor: +c.pluvicto, obs: '', migrado: true });
  }
  for (const c of b.cetrus || []) if (+c.periodos) out.push({ id: novoId('nf'), tipo: 'img', cod: String(c.cod || ''), nome: c.nome || '', categoria: 'Curso Cetrus', unidade: '17', quantidade: +c.periodos, valorUnitario: +fech.valorPeriodoCetrus || 1000, valor: r2(+c.periodos * (+fech.valorPeriodoCetrus || 1000)), obs: '', migrado: true });
  return out;
}
const valorNF = d => (+d.quantidade > 0 && +d.valorUnitario > 0) ? r2(+d.quantidade * +d.valorUnitario) : r2(+d.valor || 0);
function validarNF(d) {
  const e = [];
  if (!String(d.cod || '').trim() && !String(d.nome || '').trim()) e.push('informe o prestador');
  if (!String(d.categoria || '').trim()) e.push('informe do que se trata (categoria)');
  if (!String(d.unidade || '').trim()) e.push('escolha a unidade/CNPJ de emissão');
  if (!(valorNF(d) > 0)) e.push('informe o valor (ou quantidade × valor unitário)');
  return e;
}
// Categorias sugeridas para um fechamento: as cadastradas para o tipo (PET-CT, Pluvicto, Cetrus e Reajuste só no IMG).
const categoriasNF = (cfg, tipo) => (cfg.fechamento.categoriasNF || []).filter(c => (c.tipos || []).includes(tipo));
// Aprende o padrão (unidade e valor unitário) da categoria a cada lançamento.
function lembrarCategoriaNF(cfg, tipo, categoria, unidade, valorUnitario) {
  const l = cfg.fechamento.categoriasNF = cfg.fechamento.categoriasNF || [];
  let c = l.find(x => norm(x.nome) === norm(categoria));
  if (!c) { c = { nome: String(categoria).trim(), tipos: [], unidade: '', valorUnitario: 0 }; l.push(c); }
  if (!c.tipos.includes(tipo)) c.tipos.push(tipo);
  c.unidade = unidade || c.unidade; if (+valorUnitario > 0) c.valorUnitario = +valorUnitario;
}

// USG ou IMG: pela descrição do repasse; sem descrição, pelos grupos das linhas.
function tipoRepasseDaRodada(r) {
  if (r.grupoPdfGeral) return r.grupoPdfGeral;   // PDF geral da competência (21/12/2026): o grupo escolhido na conferência
  const t = norm(`${r.descricao || ''} ${r.repasse || ''}`);
  if (/USG|ULTRASS/.test(t)) return 'usg';
  if (/\bIMG\b|IMAGEM|RAIO|TOMO|RESSON|MAMO|DENSIT/.test(t)) return 'img';
  const us = r.linhas.filter(l => /ULTRASS|DOPPLER/.test(norm(l.grupo || ''))).length;   // Doppler é sempre do grupo de USG
  return us > r.linhas.length / 2 ? 'usg' : 'img';
}

// Última rodada de conferência por prestador × unidade × tipo, e a última com aceite.
function rodadasDoFechamento(rodadas, chave) {
  const m = new Map();
  for (const r of rodadas) {
    if (r.tipo !== 'conferencia' || competenciaDaRodada(r) !== chave || !r.unidadeCod || r.unidadeCod === '*') continue;
    const tipo = tipoRepasseDaRodada(r), k = `${tipo}|${r.prestadorCod}|${r.unidadeCod}`;
    const e = m.get(k) || { tipo, prestadorCod: String(r.prestadorCod), prestadorNome: r.prestadorNome, unidadeCod: String(r.unidadeCod), ultima: null, aceita: null };
    if (!e.ultima || r.em > e.ultima.em) e.ultima = r;
    if (r.aceite && (!e.aceita || r.em > e.aceita.em)) e.aceita = r;
    m.set(k, e);
  }
  return [...m.values()];
}
const somaLinhas = (r, campo) => r2(r.linhas.reduce((s, l) => s + (+l[campo] || 0), 0));

/* Monta o fechamento da competência.
 * ctx: { rodadas, cfg, chave, decisoes (índice), fluxoComp, fech (ajustes/blocos), anterior (fechamento da competência anterior, opcional) } */
function montarFechamento({ rodadas, cfg, chave, decisoes, fluxoComp, fech, anterior, fechada = false }) {
  fech = fech || fechamentoVazio();
  aplicarRegrasConfig(cfg);   // HM da V3 configurável (P3)
  const tol = cfg.fechamento || FECHAMENTO_PADRAO, prestPorCod = new Map(cfg.prestadores.map(p => [String(p.cod), p]));
  const grupos = rodadasDoFechamento(rodadas, chave), linhasPrest = new Map();
  // Médicos da V3 (Curitiba) têm fechamento próprio: tudo deles vai para «curitiba» (SOL-F30).
  const ehV3 = cod => !!prestPorCod.get(String(cod))?.regras?.v3;
  const pegar = (tipo, cod, nome) => {
    if (ehV3(cod)) tipo = 'curitiba';
    const k = `${tipo}|${cod}`;
    if (!linhasPrest.has(k)) { const p = prestPorCod.get(String(cod)); linhasPrest.set(k, { tipo, cod: String(cod), nome: p?.nomeMV || nome || '', p, unidades: {}, producao: {}, avisos: [], semAceite: [], decisoes: 0, pendencias: 0 }); }
    return linhasPrest.get(k);
  };
  // Valores por unidade a partir das rodadas.
  for (const g of grupos) {
    const x = pegar(g.tipo, g.prestadorCod, g.prestadorNome), r = g.aceita || g.ultima;
    // SOL-F43: rodada feita a partir da v3.0.0-alpha.6 → só Devido + Aceito (o que a conferência autorizou a pagar).
    // Rodada anterior (competência já fechada, por exemplo) → total do MV, como era; na competência aberta, avisa.
    const f43 = usaRegraF43(r), base = f43 ? { linhas: linhasParaPagamento(r, decisoes) } : r;
    if (f43) {
      const t = totaisPorClasse(r.linhas, l => classeDaLinhaRodada(l, decisoes));
      x.classes = x.classes || Object.fromEntries([...ORDEM_CLASSES, 'total'].map(k => [k, 0]));
      for (const k of ORDEM_CLASSES) x.classes[k] = r2(x.classes[k] + t[k].valor); x.classes.total = r2(x.classes.total + t.total);
      if (t.pend.n) x.avisos.push(`${t.pend.n} linha(s) pendente(s) na unidade ${g.unidadeCod} (R$ ${fmtBR(t.pend.valor)}) fora do valor até decidir`);
      // SOL-F48: HM que não compõe o repasse — avisa para pedir a exclusão no MV. Fora da V3, todo HM; na unidade V3, o que não
      // é de USG Unimed. Vale também para o médico V3: o cálculo da V3 só vê o que entra no pagamento (o HM excluído não aparece lá).
      {
        const hm = r.linhas.filter(l => l.tipoItem === 'hm' && classeDaLinhaRodada(l, decisoes) === 'excluido'), vl = r2(hm.reduce((s2, l) => s2 + (+l.vlRepasse || 0), 0));
        if (hm.length) { x.hmExcluir = { qtd: (x.hmExcluir?.qtd || 0) + hm.length, valor: r2((x.hmExcluir?.valor || 0) + vl) }; x.avisos.push(`unidade ${g.unidadeCod}: ${hm.length} HM a excluir do MV (R$ ${fmtBR(vl)}), fora do valor: ${ehUnidadeV3(cfg, g.unidadeCod) ? 'na V3 só o HM de USG Unimed é pago' : 'fora da V3 nenhum HM é pago'}`); }
      }
      // 11/12/2026: repasse manual do MV («REPASSE 25%») entra no valor; o aviso mostra quanto dele veio.
      {
        const rm = base.linhas.filter(l => l.estado === 'repasse-manual'), vl = r2(rm.reduce((s2, l) => s2 + (+l.vlRepasse || 0), 0));
        if (rm.length) { x.repasseManual = { qtd: (x.repasseManual?.qtd || 0) + rm.length, valor: r2((x.repasseManual?.valor || 0) + vl) }; x.avisos.push(`inclui repasse manual R$ ${fmtBR(vl)} (unidade ${g.unidadeCod}, ${rm.length} lançamento(s))`); }
      }
    } else x.regraAntiga = true;
    // Na V3 o relatório de USG e o de IMG da mesma unidade somam.
    x.unidades[g.unidadeCod] = r2((x.tipo === 'curitiba' ? (x.unidades[g.unidadeCod] || 0) : 0) + somaLinhas(base, 'vlRepasse'));
    if (g.tipo === 'usg' && x.tipo !== 'curitiba') x.producao[g.unidadeCod] = somaLinhas(base, 'vlTotal');
    if ((!g.aceita || g.ultima.em > g.aceita.em) && !x.semAceite.includes(g.unidadeCod)) x.semAceite.push(g.unidadeCod);
    x.decisoes += r.linhas.filter(l => l.decisao).length;
    if (decisoes) x.pendencias += pendenciasDaRodada(r, decisoes).length;
    x._rodadas = [...(x._rodadas || []), { r, unidade: g.unidadeCod, linhas: base.linhas }];
  }
  // Roster: quem tem regra cadastrada aparece mesmo sem relatório (situação «Sem valores»).
  for (const p of cfg.prestadores) {
    if (p.regras?.faixaUSG) pegar('usg', p.cod, p.nomeMV);
    if (p.regras?.participaIMG || p.regras?.v3) pegar('img', p.cod, p.nomeMV);
  }
  const todos = [...linhasPrest.values()];
  // Produção de USG e classe (todas as unidades).
  const producaoUSG = new Map(todos.filter(x => x.tipo === 'usg').map(x => [x.cod, r2(Object.values(x.producao).reduce((s, v) => s + v, 0))]));
  const doc = (grupo, cod) => fluxoComp?.grupos?.[grupo]?.documental?.[cod] || null;
  // Descontos parcelados (SOL-F31): a parcela do mês vai para a linha do prestador.
  for (const x of todos) x.temValores = Object.keys(x.unidades).length > 0;
  const alertasDescontos = aplicarDescontosParcelados(todos, cfg.descontos, chave);
  for (const x of todos) {
    // V3: a unidade de Curitiba é calculada pela regra do médico; as outras unidades seguem o MV.
    if (x.tipo === 'curitiba') {
      const regra = x.p?.regras?.v3regra, unV3 = Object.keys(x.unidades).filter(u => ehUnidadeV3(cfg, u));
      if (regra && unV3.length) {
        const linhas = (x._rodadas || []).filter(y => ehUnidadeV3(cfg, y.unidade)).flatMap(y => y.linhas || y.r.linhas);
        x.v3 = calcularV3(regra, linhas);
        unV3.forEach((u, i) => { x.unidades[u] = i ? 0 : x.v3.total; });
        x.avisos.push(...avisosV3(x.v3));
      } else if (!regra) x.avisos.push(unV3.length ? 'sem regra da V3 cadastrada: valor do relatório do MV' : 'sem regra da V3 cadastrada (Bases → Prestadores → Médicos V3)');
    }
    // Legado: até a SOL-F30 os ajustes e marcas dos médicos V3 ficavam em «img».
    const legado = (o, k) => o?.[k]?.[x.cod] || (x.tipo === 'curitiba' ? o?.img?.[x.cod] : null);
    const aj = x.tipo === 'curitiba' ? { ...(fech.ajustes.img?.[x.cod] || {}), ...(fech.ajustes.curitiba?.[x.cod] || {}) } : (fech.ajustes[x.tipo]?.[x.cod] || {});
    x.board = x.tipo === 'usg' ? (+x.p?.regras?.board || 0) : 0;
    x.plantao = +aj.plantao || 0;
    // Desconto: as parcelas do mês entram sozinhas; o valor digitado no mês vale por cima (manual).
    const parc = x.temValores ? (x.parcelas || []) : [];
    x.descontosAuto = r2(parc.reduce((s, p) => s + p.valor, 0));
    const manualDesc = aj.descontos !== undefined && aj.descontos !== '';
    x.descontos = manualDesc ? (+aj.descontos || 0) : x.descontosAuto;
    x.descontosManual = manualDesc && parc.length > 0 && x.descontos !== x.descontosAuto;
    x.obs = aj.obs || parc.map(p => p.obs).join('; ');
    x.total = r2(Object.values(x.unidades).reduce((s, v) => s + v, 0) + x.board + x.plantao);
    x.totalGeral = r2(x.total - x.descontos);
    if (parc.length) x.avisos.push(`desconto parcelado: ${parc.map(p => p.obs).join('; ')}${x.descontosManual ? ` (valor alterado à mão: R$ ${fmtBR(x.descontos)} no lugar de R$ ${fmtBR(x.descontosAuto)})` : ''}`);
    if (x.temValores && x.totalGeral < 0) { x.avisos.push(`desconto (R$ ${fmtBR(x.descontos)}) maior que o repasse do mês (R$ ${fmtBR(x.total)})`); alertasDescontos.push({ k: 'maior', cod: x.cod, tipo: x.tipo, texto: `${x.nome}: desconto (R$ ${fmtBR(x.descontos)}) maior que o repasse do mês (R$ ${fmtBR(x.total)}).` }); }
    if (x.regraAntiga && !fechada) x.avisos.push('valor pela regra antiga (total do MV): confira de novo o relatório para valer só o Devido + Aceito');
    // Situação
    const d = [doc(x.tipo, x.cod)].filter(Boolean);
    x.doc = d[0] || {};
    x.situacao = !x.temValores ? 'sem' : x.semAceite.length ? 'verificar' : d.some(y => y.nfFinanceiro) ? 'concluido' : d.some(y => y.relatorio) ? 'enviado' : 'conferido';
    // SOL-F49: desconto que muda todo mês sem valor lançado deixa o prestador em «Verificar» até alguém conferir no portal.
    if (x.temValores && (x.descontoAConferir || []).length) {
      x.avisos.push(`desconto a conferir: ${x.descontoAConferir.join(', ')}`);
      if (x.situacao === 'conferido') x.situacao = 'verificar';
    }
    // Marca manual «Verificar» (SOL-F32) fica por cima do cálculo até ser retirada.
    const manual = legado(fech.manual, x.tipo);
    if (manual) { x.situacaoCalculada = x.situacao; x.situacao = 'verificar'; x.manual = manual; x.avisos.push(`marcado para verificar: ${manual.motivo}`); }
    // SOL-F19: «Aguardando terceiros» (marca à mão) e a coluna do quadro.
    const ag = legado(fech.aguardando, x.tipo);
    if (ag) { x.aguardando = ag; x.avisos.push(`aguardando ${(QUEM_AGUARDA.find(q => q[0] === ag.quem)?.[1] || 'terceiros').toLowerCase()}: ${ag.motivo}`); }
    x.coluna = colunaQuadro(x);
    if (x.semAceite.length) x.avisos.push(`sem aceite na(s) unidade(s) ${x.semAceite.join(', ')}`);
    if (x.pendencias) x.avisos.push(`${x.pendencias} pendência(s) na conferência`);
    // Classe (IMG) e produção
    x.producaoUSG = producaoUSG.get(x.cod) || 0;
    // Classe A/B/C/D não se aplica aos médicos da V3.
    if (x.tipo === 'curitiba') { x.classe = ''; x.classeFixa = false; x.classeCalculada = ''; }
    else { const cl = classeDoPrestador(cfg.classes, x.p, x.producaoUSG); x.classe = cl.classe; x.classeFixa = cl.fixa; x.classeCalculada = cl.calculada; }
    // Conferências de regra
    for (const { r, unidade } of x.tipo === 'curitiba' ? [] : x._rodadas || []) {
      if (x.tipo === 'usg') {
        // Validação do % de USG (10/12/2026): só nas unidades 1, 2, 4, 7, 10 e 17; a V3 já ficou fora («curitiba»).
        const v = validarPctUSG(cfg, x.p, unidade, r.linhas, tol.toleranciaPct);
        if (!v.aplica) continue;
        // Sem faixa nenhuma: um aviso só para o prestador (não um por unidade); 100%, >75% e <35% avisam do mesmo jeito.
        const semFaixa = v.semCadastro && !x.p?.regras?.faixaUSG;
        if (semFaixa && !x.avisos.some(a => a.startsWith('sem faixa'))) x.avisos.push('sem faixa de USG no cadastro');
        x.avisos.push(...(semFaixa ? v.avisos.filter(a => !/sem percentual de USG/.test(a)) : v.avisos));
        if (v.grupos.length) x.pctUSG = [...(x.pctUSG || []), { unidade, esperado: v.esperado, grupos: v.grupos }];
      } else {
        let div = 0, semRegra = new Map();
        for (const l of r.linhas) {
          if (l.tipoItem && l.tipoItem !== 'procedimento') continue;
          const v = valorEsperadoIMG(cfg, x.p, x.classe, l, unidade);
          if (v.motivo) semRegra.set(v.motivo, (semRegra.get(v.motivo) || 0) + 1);
          else if (Math.abs(v.esperado - l.vlRepasse) > tol.toleranciaValor) div++;
        }
        if (div) x.avisos.push(`unidade ${unidade}: ${div} laudo(s) com valor diferente da classe ${x.classe}`);
        for (const [m, n] of semRegra) x.avisos.push(`unidade ${unidade}: ${n} laudo(s) — ${m}`);
      }
    }
    delete x._rodadas;
    // Variação contra a competência anterior
    const ant = anterior?.prestadores.find(y => y.tipo === x.tipo && y.cod === x.cod);
    if (ant && ant.totalGeral > 0 && x.temValores) {
      x.variacao = r2((x.totalGeral - ant.totalGeral) / ant.totalGeral * 100);
      if (Math.abs(x.variacao) > (+tol.variacaoAlerta || 0)) x.avisos.push(`variação de ${x.variacao > 0 ? '+' : ''}${fmtBR(x.variacao)}% × competência anterior`);
    }
  }
  const usg = todos.filter(x => x.tipo === 'usg'), img = todos.filter(x => x.tipo === 'img'), curitiba = todos.filter(x => x.tipo === 'curitiba').sort((a, b) => a.nome.localeCompare(b.nome));
  const faixaDe = x => x.p?.regras?.faixaUSG || '';
  const ordemFaixa = id => { const i = (cfg.faixasUSG || []).findIndex(f => f.id === id); return i < 0 ? 99 : i; };
  usg.sort((a, b) => ordemFaixa(faixaDe(a)) - ordemFaixa(faixaDe(b)) || a.nome.localeCompare(b.nome));
  img.sort((a, b) => a.nome.localeCompare(b.nome));
  const semAceite = todos.filter(x => x.situacao === 'verificar').length;
  return { chave, prestadores: todos, usg, img, curitiba, semAceite, alertasDescontos, previa: semAceite > 0 || !todos.some(x => x.temValores), fech, nfs: nfsDoFechamento(fech) };
}

function indicadoresFechamento(f, cfg, ncs = []) {
  const somaPor = (lista, chaveFn) => { const m = new Map(); for (const x of lista) for (const [k, v] of chaveFn(x)) m.set(k, r2((m.get(k) || 0) + v)); return [...m]; };
  const porUnidade = t => somaPor(f[t], x => Object.entries(x.unidades)).sort((a, b) => +a[0] - +b[0]).map(([u, v]) => [`${u} - ${unidadePorCod(cfg, u)?.nome || ''}`, v]);
  return {
    totais: { usg: r2(f.usg.reduce((s, x) => s + x.totalGeral, 0)), img: r2(f.img.reduce((s, x) => s + x.totalGeral, 0)), curitiba: r2((f.curitiba || []).reduce((s, x) => s + x.totalGeral, 0)) },
    usgPorUnidade: porUnidade('usg'), imgPorUnidade: porUnidade('img'),
    usgPorFaixa: somaPor(f.usg, x => [[(cfg.faixasUSG.find(y => y.id === x.p?.regras?.faixaUSG)?.nome) || 'Sem faixa', x.totalGeral]]),
    imgPorClasse: somaPor(f.img, x => [[`Classe ${x.classe}${x.classeFixa ? ' (fixa)' : ''}`, x.totalGeral]]).sort(),
    porSituacao: Object.keys(SITUACAO_FECH).map(k => [SITUACAO_FECH[k].nome, f.prestadores.filter(x => x.situacao === k).length]),
    variacoes: f.prestadores.filter(x => x.variacao !== undefined && Math.abs(x.variacao) > (+cfg.fechamento.variacaoAlerta || 0)).map(x => [`${x.tipo.toUpperCase()} · ${x.cod} - ${x.nome}`, x.variacao]),
    ncs: { total: ncs.length, impactam: ncs.filter(n => n.impactaPagamento).length, valor: r2(ncs.filter(n => n.impactaPagamento).reduce((s, n) => s + (+n.valor || 0), 0)) },
    decisoes: f.prestadores.reduce((s, x) => s + x.decisoes, 0),
    nfComplementar: ['usg', 'img', 'curitiba'].map(t => [{ usg: 'USG', img: 'IMG', curitiba: 'Curitiba (V3)' }[t], r2((f.nfs || []).filter(n => n.tipo === t).reduce((s, n) => s + valorNF(n), 0))]).filter(([, v]) => v)
  };
}

// Texto da prévia de um prestador, para colar no e-mail (uma NF por CNPJ).
function textoPreviaPrestador(x, cfg, chave, dataPagamento, nfs = []) {
  const un = u => unidadePorCod(cfg, u), L = [];
  // V3: o e-mail de hoje (memória de cálculo) e, se houver, as outras unidades e ajustes.
  if (x.tipo === 'curitiba' && x.v3) {
    L.push(textoEmailV3(x.v3));
    const outras = Object.entries(x.unidades).filter(([u]) => !ehUnidadeV3(cfg, u));
    if (outras.length || x.plantao || x.descontos) {
      L.push('', 'Outros valores do mês:');
      for (const [u, v] of outras) L.push(`${u}- ${un(u)?.nome || ''}${un(u)?.cnpj ? ` (CNPJ ${un(u).cnpj})` : ''}: R$ ${fmtBR(v)}`);
      if (x.plantao) L.push(`PLANTÃO (CNPJ ${cfg.fechamento.cnpjPlantao}): R$ ${fmtBR(x.plantao)}`);
      if (x.descontos) L.push(`Descontos: − R$ ${fmtBR(x.descontos)}${x.obs ? ` (${x.obs})` : ''}`);
      L.push(`Total geral bruto: R$ ${fmtBR(x.totalGeral)}`);
    }
    const minhas = nfs.filter(n => String(n.cod) === String(x.cod));
    if (minhas.length) { L.push('', 'NF complementar:'); for (const n of minhas) L.push(`${n.categoria}: R$ ${fmtBR(valorNF(n))}`); }
    return L.join('\n');
  }
  L.push(`Prévia do repasse de ${x.tipo === 'usg' ? 'USG' : x.tipo === 'curitiba' ? 'Curitiba (V3)' : 'IMG'} — competência ${rotuloCompetencia(chave)} (produção ${rotuloMes(producaoEsperada(chave))})`);
  L.push(`Prestador: ${x.cod} - ${x.nome}${x.tipo === 'img' && x.classe ? ` · classe ${x.classe}${x.classeFixa ? ' (fixa)' : ''}` : ''}`, '');
  for (const [u, v] of Object.entries(x.unidades).sort((a, b) => +a[0] - +b[0])) L.push(`${u}- ${un(u)?.nome || ''}${un(u)?.cnpj ? ` (CNPJ ${un(u).cnpj})` : ''}: R$ ${fmtBR(v)}`);
  if (x.board) L.push(`BOARD (CNPJ ${cfg.fechamento.cnpjBoard}): R$ ${fmtBR(x.board)}`);
  if (x.plantao) L.push(`PLANTÃO (CNPJ ${cfg.fechamento.cnpjPlantao}): R$ ${fmtBR(x.plantao)}`);
  if (x.descontos) L.push(`Descontos: − R$ ${fmtBR(x.descontos)}${x.obs ? ` (${x.obs})` : ''}`);
  L.push(`Total geral bruto: R$ ${fmtBR(x.totalGeral)}`);
  const minhas = nfs.filter(n => String(n.cod) === String(x.cod));
  if (minhas.length) {
    L.push('', 'NF complementar:');
    for (const n of minhas) { const u = un(n.unidade); L.push(`${n.categoria}${+n.quantidade > 0 ? ` (${n.quantidade} × R$ ${fmtBR(n.valorUnitario)})` : ''} — ${u ? `${u.cod}- ${u.nome}${u.cnpj ? ` (CNPJ ${u.cnpj})` : ''}` : ''}: R$ ${fmtBR(valorNF(n))}`); }
  }
  L.push('', `Emitir uma NF por CNPJ.${dataPagamento ? ` Pagamento previsto: ${fmtData(dataPagamento)}.` : ''}`);
  return L.join('\n');
}

/* ---------- Exportação no layout da planilha de controle (modelo enviado em 03/11/2026; cores e fonte do modelo de 11/12/2026) ----------
 * Abas: REPASSE USG (blocos por faixa) · REPASSE IMG · REPASSE CURITIBA · PRODUÇÃO USG CLASSE.
 * Aptos Display 10, bordas finas, cabeçalho verde B2ECB5 (DESCONTOS em rosa F16579, TOTAL GERAL BRUTO em amarelo FFFF99),
 * CNPJ em verde-claro BEE8C9, percentuais em B2ECB5, médico em amarelo (ou na cor da situação), valores lançados em
 * verde D9F2D0, títulos dos blocos em negrito itálico, valores em formato contábil R$, totais com fórmula. */
const COR_FECH = { cab: 'B2ECB5', cnpj: 'BEE8C9', desc: 'F16579', geral: 'FFFF99', nome: 'FFFF99', valor: 'D9F2D0' };
const FONTE_FECH = 'Aptos Display';
const EST_FECH = {
  cab: { b: true, fc: '000000', fill: COR_FECH.cab, al: 'center', va: 'center', wrap: true, bd: 'tudo' },
  cabDesc: { b: true, fc: '000000', fill: COR_FECH.desc, al: 'center', va: 'center', wrap: true, bd: 'tudo' },
  cabGeral: { b: true, fc: '000000', fill: COR_FECH.geral, al: 'center', va: 'center', wrap: true, bd: 'tudo' },
  titulo: { b: true, i: true, al: 'center', va: 'center', wrap: true, bd: 'tudo' },
  cnpjRot: { b: true, fill: COR_FECH.cnpj, al: 'center', va: 'center', wrap: true, bd: 'tudo' },
  cnpj: { fill: COR_FECH.cnpj, al: 'center', va: 'center', wrap: true, bd: 'tudo' },
  pctRot: { b: true, fill: COR_FECH.cab, al: 'center', va: 'center', wrap: true, bd: 'tudo' },
  pct: { fill: COR_FECH.cab, al: 'center', va: 'center', fmt: 'pct2', bd: 'tudo' },
  centro: { al: 'center', va: 'center', bd: 'tudo' },
  centroB: { b: true, al: 'center', va: 'center', bd: 'tudo' },
  texto: { al: 'left', va: 'center', bd: 'tudo' },
  valor: { fmt: 'acct', va: 'center', bd: 'tudo' },
  valorB: { b: true, fmt: 'acct', al: 'center', va: 'center', bd: 'tudo' },
  total: { fmt: 'acct', va: 'center', bd: 'tudo', fill: COR_FECH.cab },
  desc: { fmt: 'acct', va: 'center', bd: 'tudo', fill: COR_FECH.desc },
  geral: { b: true, fmt: 'acct', va: 'center', bd: 'tudo', fill: COR_FECH.geral },
  num: { fmt: 'num2', al: 'center', va: 'center', bd: 'tudo' },
  numB: { b: true, fmt: 'num2', al: 'center', va: 'center', bd: 'tudo' },
  aviso: { b: true, fc: 'C00000', al: 'left', va: 'center', wrap: true },
  rotulo: { b: true, al: 'center', va: 'center', wrap: true, bd: 'tudo' }
};
// Valor lançado (diferente de zero) fica em verde; célula vazia fica sem cor.
const valorFech = (v, st = EST_FECH.valor) => ({ v, st: v !== '' && v !== null && v !== undefined && +v !== 0 && !st.fill ? { ...st, fill: COR_FECH.valor } : st });
function xlsxFechamento(f, cfg, meta = {}) {
  const E = EST_FECH, col = colLetra, dt = d => d ? fmtData(d).replace(/\//g, '-') : '';
  const sit = (x, base) => { const s = SITUACAO_FECH[x.situacao]; return !s || (x.situacao === 'sem' && !meta.corSemValores) ? { ...base, b: true, fill: COR_FECH.nome, fc: '000000' } : { ...base, b: true, fill: s.cor, fc: s.fc }; };
  const unNome = u => `${u.cod}- ${u.nome}`;
  // Linha 1: vazia, como no modelo de 11/12/2026; na prévia, o aviso de valores sujeitos a alteração.
  const topo = (titulo, ultima, M) => { if (!f.previa) return [[]]; M.push(`A1:${col(ultima)}1`); return [[{ v: `PRÉVIA — ${f.semAceite} prestador(es) sem aceite. Valores sujeitos a alteração.`, st: E.aviso }]]; };
  // NF complementar: um bloco por categoria (e por unidade/CNPJ de emissão). Com quantidade, mostra
  // QUANTIDADE × VALOR UNITÁRIO; o total de cada médico é o valor da NF daquela categoria.
  const blocosNF = (L, M, A, lista, c0) => {
    const grupos = new Map();
    for (const n of lista) { const k = `${norm(n.categoria)}|${n.unidade}`; (grupos.get(k) || grupos.set(k, []).get(k)).push(n); }
    for (const nfs of grupos.values()) {
      const u = unidadePorCod(cfg, nfs[0].unidade), cat = nfs[0].categoria, comQtd = nfs.some(n => +n.quantidade > 0 && +n.valorUnitario > 0);
      const pad = Array(c0).fill(''), ult = c0 + 2 + (comQtd ? 2 : 0);
      L.push([]); let r = L.length + 1;
      L.push([...pad, { v: `NF COMPLEMENTAR — ${String(cat).toUpperCase()} — ${u ? `${u.cod}- ${u.nome} ${u.cnpj || ''}` : ''}`.trim(), st: E.titulo }, ...Array(ult - c0).fill({ v: '', st: E.titulo })]); M.push(`${col(c0)}${r}:${col(ult)}${r}`);
      r = L.length + 1;
      L.push([...pad, { v: 'MÉDICOS', st: E.cab }, { v: '', st: E.cab }, ...(comQtd ? [{ v: 'QUANTIDADE', st: E.cab }, { v: 'VALOR UNITÁRIO', st: E.cab }] : []), { v: `TOTAL PARA EMISSÃO DE NF — ${String(cat).toUpperCase()}`, st: E.cabGeral }]);
      M.push(`${col(c0)}${r}:${col(c0 + 1)}${r}`); A[r] = 30;
      // Um médico por linha (lançamentos do mesmo médico na mesma categoria somam).
      const porPrest = new Map();
      for (const n of nfs) { const k = n.cod || norm(n.nome), e = porPrest.get(k) || { cod: n.cod, nome: n.nome, qtd: 0, vu: +n.valorUnitario || 0, v: 0, misto: false }; e.qtd += +n.quantidade || 0; if ((+n.valorUnitario || 0) !== e.vu) e.misto = true; e.v = r2(e.v + valorNF(n)); porPrest.set(k, e); }
      const ini = L.length + 1;
      for (const e of porPrest.values()) {
        const n = L.length + 1, formula = comQtd && e.qtd > 0 && !e.misto;
        L.push([...pad, { v: +e.cod || e.cod, st: E.centro }, { v: e.nome, st: E.texto },
          ...(comQtd ? [{ v: e.qtd || '', st: E.centro }, valorFech(e.qtd && !e.misto ? e.vu : '')] : []),
          { v: e.v, ...(formula ? { f: `${col(c0 + 2)}${n}*${col(c0 + 3)}${n}` } : {}), st: E.geral }]);
      }
      if (porPrest.size > 1) { const n = L.length + 1; L.push([...pad, { v: '', st: E.centroB }, { v: 'TOTAL', st: { ...E.texto, b: true } }, ...(comQtd ? [{ v: '', st: E.centro }, { v: '', st: E.centro }] : []), { v: r2(nfs.reduce((s2, x) => s2 + valorNF(x), 0)), f: `SUM(${col(ult)}${ini}:${col(ult)}${n - 1})`, st: E.geral }]); }
    }
  };
  const legenda = (L, c) => { L.push([], []); const pad = Array(c).fill(''); L.push([...pad, { v: 'LEGENDA', st: E.rotulo }]); for (const s of Object.values(SITUACAO_FECH)) L.push([...pad, { v: s.nome, st: { ...E.rotulo, fill: s.cor, fc: s.fc } }]); };
  const observacoes = (L, c, linhas) => { if (!linhas.length) return; const pad = Array(c).fill(''); L.push([], [...pad, { v: 'OBSERVAÇÕES:', st: { b: true, i: true } }], ...linhas.map(t => [...pad, t])); };

  /* ---- REPASSE USG: um bloco por faixa ---- */
  const unUSG = cfg.unidades.filter(u => u.pctUSG && (u.cnpj || f.usg.some(x => x.unidades[u.cod] !== undefined)));
  const nU = unUSG.length, cB = 2 + nU, cP = cB + 1, cT = cB + 2, cD = cB + 3, cG = cB + 4;
  const MU = [], AU = {}, U = topo(`REPASSE USG — COMPETÊNCIA ${rotuloCompetencia(f.chave)} · PAGAMENTO ${meta.pagUSG ? fmtData(meta.pagUSG) : ''}`, cG, MU);
  const faixas = [...new Set(f.usg.map(x => x.p?.regras?.faixaUSG || ''))].sort((a, b) => cfg.faixasUSG.findIndex(y => y.id === a) - cfg.faixasUSG.findIndex(y => y.id === b));
  for (const fx of faixas) {
    const faixa = cfg.faixasUSG.find(y => y.id === fx), lista = f.usg.filter(x => (x.p?.regras?.faixaUSG || '') === fx);
    const r = U.length + 1;
    U.push([{ v: (faixa?.nome || 'Sem faixa cadastrada').toUpperCase(), st: E.titulo }, ...Array(cG).fill({ v: '', st: E.titulo })]); MU.push(`A${r}:${col(cG)}${r}`);
    U.push([{ v: 'EMPRESAS', st: E.cab }, { v: '', st: E.cab }, ...unUSG.map(u => ({ v: unNome(u), st: E.cab })), ...['BOARD', 'PLANTÃO', 'TOTAL'].map(v => ({ v, st: E.cab })), { v: 'DESCONTOS', st: E.cabDesc }, { v: 'TOTAL GERAL BRUTO', st: E.cabGeral }]);
    AU[r + 1] = 38.25;
    MU.push(`A${r + 1}:B${r + 1}`, ...[cT, cD, cG].map(c => `${col(c)}${r + 1}:${col(c)}${r + 3}`));
    U.push([{ v: 'CNPJ PARA EMISSÃO DA NOTA FISCAL', st: E.cnpjRot }, { v: '', st: E.cnpjRot }, ...unUSG.map(u => ({ v: u.cnpj || '', st: E.cnpj })), { v: cfg.fechamento.cnpjBoard, st: E.cnpj }, { v: cfg.fechamento.cnpjPlantao, st: E.cnpj }, { v: '', st: E.cab }, { v: '', st: E.cabDesc }, { v: '', st: E.cabGeral }]);
    MU.push(`A${r + 2}:B${r + 2}`, `${col(cB)}${r + 2}:${col(cB)}${r + 3}`, `${col(cP)}${r + 2}:${col(cP)}${r + 3}`);
    const pctDe = u => pctUSGEsperado(cfg, { regras: { faixaUSG: fx, pctUSGUnidade: {} } }, u.cod);
    U.push([{ v: 'PORCENTAGEM', st: E.pctRot }, { v: '', st: E.pctRot }, ...unUSG.map(u => { const p = faixa ? pctDe(u) : null; return { v: p === null ? '' : p, st: E.pct }; }), { v: '', st: E.cnpj }, { v: '', st: E.cnpj }, { v: '', st: E.cab }, { v: '', st: E.cabDesc }, { v: '', st: E.cabGeral }]);
    MU.push(`A${r + 3}:B${r + 3}`);
    for (const x of lista) {
      const n = U.length + 1;
      U.push([{ v: +x.cod || x.cod, st: sit(x, E.centro) }, { v: x.nome, st: sit(x, E.texto) }, ...unUSG.map(u => valorFech(x.unidades[u.cod] ?? '')),
        valorFech(x.board || ''), valorFech(x.plantao || ''), { v: x.total, f: `SUM(${col(2)}${n}:${col(cP)}${n})`, st: E.total },
        { v: x.descontos, st: E.desc }, { v: x.totalGeral, f: `${col(cT)}${n}-${col(cD)}${n}`, st: E.geral }]);
    }
    U.push([]);
  }
  blocosNF(U, MU, AU, f.nfs.filter(n => n.tipo === 'usg'), 0);
  observacoes(U, 1, [...f.usg.filter(x => x.descontos && x.obs).map(x => `DESCONTO ${x.nome.toUpperCase()} R$ ${fmtBR(x.descontos)} ${x.obs.toUpperCase()}`), ...(f.fech.obs.usg ? [f.fech.obs.usg] : [])]);
  legenda(U, 1);

  /* ---- REPASSE IMG (sem os médicos da V3, que vão para a aba de Curitiba) ---- */
  const tabelaIMG = (lista, unidades, MI, AI, r0) => {
    const nI = unidades.length, cPl = 4 + nI, cTo = cPl + 1, cDe = cPl + 2, cGe = cPl + 3, L = [];
    const r = r0;
    L.push([{ v: 'VALOR PRODUÇÃO DE USG', st: E.cab }, { v: 'CLASSE', st: E.cab }, { v: 'EMPRESAS', st: E.cab }, { v: '', st: E.cab }, ...unidades.map(u => ({ v: unNome(u), st: E.cab })), ...['PLANTÃO', 'TOTAL PRODUZIDO'].map(v => ({ v, st: E.cab })), { v: 'DESCONTOS', st: E.cabDesc }, { v: 'TOTAL GERAL BRUTO', st: E.cabGeral }]);
    AI[r] = 38.25;
    MI.push(`A${r}:A${r + 2}`, `B${r}:B${r + 2}`, `C${r}:D${r}`, ...[cTo, cDe, cGe].map(c => `${col(c)}${r}:${col(c)}${r + 2}`));
    L.push([{ v: '', st: E.cab }, { v: '', st: E.cab }, { v: 'CNPJ PARA EMISSÃO DA NOTA FISCAL', st: E.cnpjRot }, { v: '', st: E.cnpjRot }, ...unidades.map(u => ({ v: u.cnpj || '', st: E.cnpj })), { v: cfg.fechamento.cnpjPlantao, st: E.cnpj }, { v: '', st: E.cab }, { v: '', st: E.cabDesc }, { v: '', st: E.cabGeral }]);
    MI.push(`C${r + 1}:D${r + 1}`, ...[...unidades.map((u, k) => 4 + k), cPl].map(c => `${col(c)}${r + 1}:${col(c)}${r + 2}`));
    L.push([{ v: '', st: E.cab }, { v: '', st: E.cab }, { v: 'MÉDICOS', st: E.cab }, { v: '', st: E.cab }, ...unidades.map(() => ({ v: '', st: E.cnpj })), { v: '', st: E.cnpj }, { v: '', st: E.cab }, { v: '', st: E.cabDesc }, { v: '', st: E.cabGeral }]);
    MI.push(`C${r + 2}:D${r + 2}`);
    for (const x of lista) {
      const n = r + L.length;
      const a = x.classeFixa ? { v: 'FIXO CLASSE', st: E.centroB } : x.producaoUSG ? { v: x.producaoUSG, st: E.valorB } : { v: 'SEM PROD. USG', st: E.centroB };
      L.push([a, { v: x.classe, st: E.centroB }, { v: +x.cod || x.cod, st: sit(x, E.centro) }, { v: x.nome, st: sit(x, E.texto) }, ...unidades.map(u => valorFech(x.unidades[u.cod] ?? '')),
        valorFech(x.plantao || ''), { v: x.total, f: `SUM(${col(4)}${n}:${col(cPl)}${n})`, st: E.total }, { v: x.descontos, st: E.desc }, { v: x.totalGeral, f: `${col(cTo)}${n}-${col(cDe)}${n}`, st: E.geral }]);
    }
    return { L, ultima: cGe };
  };
  const imgPrincipal = f.img.filter(x => !x.p?.regras?.v3);
  const unIMG = cfg.unidades.filter(u => u.cnpj && (u.pctUSG || u.cod === '5' || imgPrincipal.some(x => x.unidades[u.cod] !== undefined))).sort((a, b) => +a.cod - +b.cod);
  const MI = [], AI = {}, topoI = topo('', 4 + unIMG.length + 3, MI), tI = tabelaIMG(imgPrincipal, unIMG, MI, AI, topoI.length + 1);
  const I = [...topoI, ...tI.L];
  blocosNF(I, MI, AI, f.nfs.filter(n => n.tipo === 'img'), 2);
  observacoes(I, 3, [...imgPrincipal.filter(x => x.descontos && x.obs).map(x => `DESCONTO ${x.nome.toUpperCase()} R$ ${fmtBR(x.descontos)} ${x.obs.toUpperCase()}`), ...(f.fech.obs.img ? [f.fech.obs.img] : [])]);
  legenda(I, 3);

  /* ---- REPASSE CURITIBA (V3): só os médicos da V3, com o cálculo da regra de cada um (SOL-F30) ---- */
  const v3 = f.curitiba || [];
  const unV3 = cfg.unidades.filter(u => u.cnpj && (ehUnidadeV3(cfg, u.cod) || v3.some(x => x.unidades[u.cod] !== undefined))).sort((a, b) => (ehUnidadeV3(cfg, b.cod) - ehUnidadeV3(cfg, a.cod)) || +a.cod - +b.cod);
  const c0 = 8, cPlC = c0 + unV3.length, cToC = cPlC + 1, cDeC = cPlC + 2, cGeC = cPlC + 3, MC = [], AC = {};
  const C = [...topo('', cGeC, MC)], rC = C.length + 1;
  C.push([...['CÓD.', 'MÉDICO V3', 'EXAMES USG (COM DOPPLER)', 'USG BRUTO', 'HM USG UNIMED', 'OUTROS EXAMES (V3)', 'LÍQUIDO (− IMPOSTOS)', '% REPASSE'].map(v => ({ v, st: E.cab })), ...unV3.map(u => ({ v: unNome(u), st: E.cab })), ...['PLANTÃO', 'TOTAL'].map(v => ({ v, st: E.cab })), { v: 'DESCONTOS', st: E.cabDesc }, { v: 'TOTAL GERAL BRUTO', st: E.cabGeral }]);
  AC[rC] = 38.25; MC.push(...[0, 1, 2, 3, 4, 5, 6, 7, cToC, cDeC, cGeC].map(c => `${col(c)}${rC}:${col(c)}${rC + 1}`));
  C.push([...Array(c0).fill({ v: '', st: E.cab }), ...unV3.map(u => ({ v: u.cnpj || '', st: E.cnpj })), { v: cfg.fechamento.cnpjPlantao, st: E.cnpj }, { v: '', st: E.cab }, { v: '', st: E.cabDesc }, { v: '', st: E.cabGeral }]);
  for (const x of v3) {
    const n = C.length + 1, c = x.v3;
    C.push([{ v: +x.cod || x.cod, st: sit(x, E.centro) }, { v: x.nome, st: sit(x, E.texto) },
      { v: c ? c.exames : '', st: E.centro }, valorFech(c ? c.brutoUSG : ''), valorFech(c ? c.hm.valor : ''), valorFech(c ? outrosV3(c).valor : ''),
      valorFech(c && c.modo !== 'fixo' && c.forma !== 'por-laudo' ? c.liquido : ''), { v: c && c.pct ? c.pct / 100 : '', st: c && c.pct ? E.pct : { ...E.pct, fill: undefined } },
      ...unV3.map(u => valorFech(x.unidades[u.cod] ?? '')), valorFech(x.plantao || ''),
      { v: x.total, f: `SUM(${col(c0)}${n}:${col(cPlC)}${n})`, st: E.total }, { v: x.descontos, st: E.desc }, { v: x.totalGeral, f: `${col(cToC)}${n}-${col(cDeC)}${n}`, st: E.geral }]);
  }
  if (!v3.length) C.push([], [{ v: 'Nenhum médico da V3 cadastrado (Bases → Prestadores → Médicos V3).', st: { va: 'center' } }]);
  blocosNF(C, MC, AC, f.nfs.filter(n => n.tipo === 'curitiba'), 0);
  observacoes(C, 1, [...v3.filter(x => x.descontos && x.obs).map(x => `DESCONTO ${x.nome.toUpperCase()} R$ ${fmtBR(x.descontos)} ${x.obs.toUpperCase()}`), ...(f.fech.obs.curitiba ? [f.fech.obs.curitiba] : []),
    ...v3.filter(x => !x.v3).map(x => `${x.nome.toUpperCase()}: SEM REGRA DA V3 CADASTRADA — VALORES DO RELATÓRIO DO MV`)]);
  // Memória de cálculo de cada médico: o mesmo texto do e-mail.
  for (const x of v3.filter(y => y.v3)) {
    C.push([], [{ v: '' }, { v: `MEMÓRIA DE CÁLCULO — ${x.cod} - ${x.nome}`.toUpperCase(), st: { b: true, i: true } }]);
    for (const t of textoEmailV3(x.v3).split('\n')) C.push([{ v: '' }, t]);
    for (const a of avisosV3(x.v3)) C.push([{ v: '' }, { v: `Aviso: ${a}`, st: { fc: 'C00000' } }]);
  }
  legenda(C, 1);

  /* ---- PRODUÇÃO USG CLASSE ---- */
  const unProd = cfg.unidades.filter(u => u.pctUSG);
  const cTot = 3 + unProd.length, cObs = cTot + 1, MP = [], AP = {};
  const P = [...topo('', cObs, MP)], rP = P.length + 1;
  P.push([{ v: `PRODUÇÃO USG CLASSE — COMPETÊNCIA ${rotuloCompetencia(f.chave)} · PRODUÇÃO ${rotuloMes(producaoEsperada(f.chave))}`.toUpperCase(), st: E.titulo }, ...Array(cObs).fill({ v: '', st: E.titulo })]); MP.push(`A${rP}:${col(cObs)}${rP}`);
  P.push([{ v: 'CLASSE', st: E.cab }, { v: 'MÉDICOS', st: E.cab }, { v: '', st: E.cab }, ...unProd.map(u => ({ v: `UNIDADE ${u.cod}`, st: E.cab })), { v: 'TOTAL', st: E.cabGeral }, { v: 'Observação', st: E.cab }]);
  P.push([{ v: '', st: E.cab }, { v: '', st: E.cab }, { v: '', st: E.cab }, ...unProd.map(u => ({ v: u.pctUSG.medico, st: E.pct })), { v: '', st: E.cabGeral }, { v: '', st: E.cab }]);
  MP.push(`A${rP + 1}:A${rP + 2}`, `B${rP + 1}:C${rP + 2}`, `${col(cTot)}${rP + 1}:${col(cTot)}${rP + 2}`, `${col(cObs)}${rP + 1}:${col(cObs)}${rP + 2}`);
  for (const x of imgPrincipal) {
    const n = P.length + 1, prod = f.usg.find(y => y.cod === x.cod)?.producao || {};
    P.push([{ v: x.classe, st: E.centroB }, { v: +x.cod || x.cod, st: sit(x, E.centro) }, { v: x.nome, st: sit(x, E.texto) }, ...unProd.map(u => valorFech(prod[u.cod] ?? '', E.num)),
      { v: x.producaoUSG, f: `SUM(D${n}:${col(cTot - 1)}${n})`, st: { ...E.numB, fill: COR_FECH.geral } }, { v: x.classeFixa ? `FIXO CLASSE ${x.classe}` : !x.producaoUSG ? 'SEM PROD. USG/CLASSE D' : '', st: E.centroB }]);
  }
  // meta.parte: 'usg' só a aba de USG; 'img' a de IMG e a de produção/classe; 'producao' só a de produção/classe (15/12/2026); sem parte, a planilha completa (SOL desta versão).
  const abas = [
    { nome: `REPASSE USG ${dt(meta.pagUSG)}`.trim(), larguras: [6, 49.57, ...unUSG.map(() => 17.57), 18.57, 18.14, 16.43, 16.43, 18.14], linhas: U, mesclar: MU, alturas: AU, filtro: false, congelar: false, alturaPadrao: 13.5 },
    { nome: `REPASSE IMG ${dt(meta.pagIMG)}`.trim(), larguras: [18, 8.4, 10, 48.3, ...Array(tI.ultima - 6).fill(21.3), 15, 12, 16], linhas: I, mesclar: MI, alturas: AI, filtro: false, congelar: false },
    { nome: `REPASSE CURITIBA ${dt(meta.pagCuritiba)}`.trim(), larguras: [8, 42, 13, 16, 16, 16, 18, 11, ...unV3.map(() => 21.3), 15, 16, 14, 18], linhas: C, mesclar: MC, alturas: AC, filtro: false, congelar: false },
    { nome: `PRODUÇÃO USG CLASSE ${f.chave.slice(5)}-${f.chave.slice(0, 4)}`, larguras: [8.4, 10, 49.6, ...unProd.map(() => 14), 15, 26], linhas: P, mesclar: MP, alturas: AP, filtro: false, congelar: false }
  ].map(a => ({ alturaPadrao: 13.5, ...a }));
  return criarXlsx(meta.parte === 'usg' ? [abas[0]] : meta.parte === 'img' ? [abas[1], abas[3]] : meta.parte === 'producao' ? [abas[3]] : abas, { fonte: FONTE_FECH });
}
function xlsxIndicadoresFechamento(f, ind, meta = {}) {
  const bloco = (titulo, pares, fmt = 'money') => [[{ v: titulo, st: { b: true, fill: 'D9E1F2' } }, { v: '', st: { fill: 'D9E1F2' } }], ...pares.map(([k, v]) => [k, { v, st: { fmt } }]), []];
  const linhas = [[{ v: `Indicadores do fechamento — competência ${rotuloCompetencia(f.chave)}${f.previa ? ' (PRÉVIA)' : ''}`, st: { b: true } }], [],
    ...linhasMeta([['Gerado em', new Date().toLocaleString('pt-BR')], ['Operador', meta.operador || ''], ['Total USG', `R$ ${fmtBR(ind.totais.usg)}`], ['Total IMG', `R$ ${fmtBR(ind.totais.img)}`], ['Total Curitiba (V3)', `R$ ${fmtBR(ind.totais.curitiba)}`],
      ['NCs da competência', `${ind.ncs.total} · ${ind.ncs.impactam} impactam o pagamento (R$ ${fmtBR(ind.ncs.valor)} nas vindas do MV)`], ['Linhas com decisão (NC ou considerada)', ind.decisoes]]), [],
    ...bloco('USG por unidade', ind.usgPorUnidade), ...bloco('USG por faixa', ind.usgPorFaixa), ...bloco('IMG por unidade', ind.imgPorUnidade), ...bloco('IMG por classe', ind.imgPorClasse),
    ...(ind.cobertura ? bloco(`Cobertura automática por prestador (%) — competência ${fmtBR(ind.cobertura.pct)}%`, ind.cobertura.porPrestador.map(e => [`${e.cod} - ${e.nome} (${e.conferidas} de ${e.total})${e.maiorBloqueio ? ` · maior bloqueio: ${e.maiorBloqueio[0]}` : ''}`, e.pct]), '') : []),
    ...bloco('Prestadores por situação', ind.porSituacao, 'int'), ...bloco('NF complementar por fechamento', ind.nfComplementar), ...bloco('Variação acima do limite (%)', ind.variacoes, ''),
    ...(ind.controleUnidade?.length ? bloco('Prestadores por unidade (laudos × repasse) — avisos', ind.controleUnidade.map(a => [a.texto, '']), '') : [])];
  // SOL-F19: o quadro por prestador também vai para o Excel de indicadores.
  const nomeCol = Object.fromEntries(COLUNAS_QUADRO.map(([k, n]) => [k, n])), tipoNome = { usg: 'USG', img: 'IMG', curitiba: 'Curitiba' };
  const Q = [cabecalho(['Repasse', 'Cód.', 'Prestador', 'Coluna do quadro', 'Valor', 'Aguardando (de quem: motivo)', 'Marcado por', 'Em'])];
  for (const t of ['usg', 'img', 'curitiba']) for (const x of f[t] || []) Q.push([tipoNome[t], x.cod, x.nome, nomeCol[x.coluna] || '', { v: x.totalGeral || 0, st: { fmt: 'money' } },
    x.aguardando ? `${QUEM_AGUARDA.find(q => q[0] === x.aguardando.quem)?.[1] || 'Outro'}: ${x.aguardando.motivo}` : '', x.aguardando?.por || '', x.aguardando?.em ? new Date(x.aguardando.em) : '']);
  return criarXlsx([{ nome: 'Indicadores', larguras: [56, 20], linhas, filtro: false, congelar: false }, { nome: 'Quadro', larguras: [10, 8, 36, 22, 14, 50, 16, 18], linhas: Q }]);
}

/* Item 15 da lista de 23/12/2026 — valor de cada prestador × média dos meses anteriores (até 3), para conferir antes de
 * enviar. anteriores: fechamentos já montados das competências anteriores (mais recente primeiro). Só entra na média o
 * mês em que o prestador teve valor. limitePct: o mesmo «variação para alerta» do Fechamento. Não muda nenhum valor. */
function comparacaoMesesAnteriores(atual, anteriores = [], limitePct = 30) {
  const meses = anteriores.slice(0, 3);
  return (atual?.prestadores || []).filter(x => +x.totalGeral > 0).map(x => {
    const vals = meses.map(f => f?.prestadores?.find(y => y.tipo === x.tipo && y.cod === x.cod)?.totalGeral).filter(v => +v > 0);
    const media = vals.length ? r2(vals.reduce((a, v) => a + +v, 0) / vals.length) : null;
    const variacao = media ? r2((x.totalGeral - media) / media * 100) : null;
    return { tipo: x.tipo, cod: x.cod, nome: x.nome, atual: r2(+x.totalGeral), media, meses: vals.length, variacao, alerta: variacao !== null && Math.abs(variacao) > (+limitePct || 0) };
  }).sort((a, b) => (b.alerta - a.alerta) || Math.abs(b.variacao ?? 0) - Math.abs(a.variacao ?? 0) || a.nome.localeCompare(b.nome));
}
