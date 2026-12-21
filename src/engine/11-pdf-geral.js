/* PDF geral da competência (pedido de 21/12/2026).
 * O relatório do MV pode vir com a competência inteira do prestador: USG (grupo 30, TUSS 4090…, com o Doppler),
 * demais modalidades e repasses manuais. Na conferência de IMG só entram as demais modalidades; na de USG, só a USG.
 * Os repasses manuais entram só quando a pessoa marca «considerar» (num PDF geral começam desmarcados; num PDF de um
 * grupo só, começam marcados, como antes). Linhas manuais valem pela escolha, antes da separação por modalidade. */
const ehLinhaUSG = r => String(r.grupoCod || '') === '30' || /^4090/.test(String(r.codigo || ''));

// Resumo do PDF: se mistura repasses de USG e de demais modalidades (fora os manuais) e quais repasses manuais traz.
// O PDF é geral quando um repasse é de USG (maioria das linhas no grupo 30 ou TUSS 4090…) e outro é das demais modalidades:
// taxas e HM dentro do repasse de USG não tornam o PDF geral.
function resumoPdfGeral(rel) {
  if (rel._pdfGeral) return rel._pdfGeral;
  const porRep = new Map();
  for (const r of rel.regs) { if (r.repasseManual) continue; const c = porRep.get(r.repasse) || [0, 0]; c[0]++; if (ehLinhaUSG(r)) c[1]++; porRep.set(r.repasse, c); }
  const repUSG = new Set([...porRep].filter(([, c]) => c[1] > c[0] / 2).map(([k]) => k));
  const manuais = (rel.cab.repasses || []).filter(x => x.manual).map(x => {
    const ls = rel.regs.filter(r => r.repasse === x.numero);
    return { numero: x.numero, descricao: x.descricao, data: x.data, linhas: ls.length, vlRepasse: r2(ls.reduce((s, r) => s + r.vlRepasse, 0)) };
  });
  const rs = { geral: repUSG.size > 0 && repUSG.size < porRep.size, repUSG, manuais };
  Object.defineProperty(rel, '_pdfGeral', { value: rs, enumerable: false, configurable: true });   // não vai para cópias nem para o JSON
  return rs;
}

// Grupo de um PDF geral: o da pasta, se houver; senão IMG (a USG é conferida antes, com o relatório próprio).
const grupoDoPdfGeral = x => x.grupoPasta === 'usg' ? 'usg' : 'img';
// Grupo (usg/img) de um relatório carregado, pelo conteúdo do PDF; o PDF geral segue a regra acima.
const tipoDoRelMV = x => resumoPdfGeral(x.rel).geral ? grupoDoPdfGeral(x) : tipoRepasseDaRodada({ descricao: x.rel.cab.descricao || '', repasse: x.rel.cab.repasse || '', linhas: x.rel.regs.map(r => ({ grupo: r.grupoNome })) });

/* Relatório só com o que entra na conferência do grupo. Devolve o próprio relatório quando não há o que separar.
 * Em Curitiba (V3) as modalidades não se separam; só vale a escolha dos manuais.
 * manuaisConsiderados: números dos repasses manuais marcados; sem escolha, vale o padrão (PDF geral: nenhum; senão: todos). */
function relatorioParaConferencia(rel, grupo, manuaisConsiderados) {
  const rs0 = resumoPdfGeral(rel), rs = { ...rs0, geral: rs0.geral && (grupo === 'usg' || grupo === 'img') };   // Curitiba (V3) confere tudo junto
  if (!rs.geral && !rs.manuais.length) return rel;
  const marcados = new Set((manuaisConsiderados ?? (rs0.geral ? [] : rs.manuais.map(m => m.numero))).map(String));
  if (!rs.geral && rs.manuais.every(m => marcados.has(String(m.numero)))) return rel;
  const ladoUSG = r => ehLinhaUSG(r) || rs.repUSG.has(r.repasse);   // linha de USG ou do repasse de USG (com as taxas dele)
  const fica = r => r.repasseManual ? marcados.has(String(r.repasse)) : !rs.geral || (grupo === 'usg') === ladoUSG(r);
  const regs = rel.regs.filter(fica), fora = rel.regs.filter(r => !fica(r));
  const soma = ls => r2(ls.reduce((s, r) => s + r.vlRepasse, 0)), somaT = ls => r2(ls.reduce((s, r) => s + r.vlTotal, 0));
  const repasses = (rel.cab.repasses || []).filter(x => regs.some(r => r.repasse === x.numero)), prim = repasses[0];
  const outroGrupo = fora.filter(r => !r.repasseManual), manuaisFora = fora.filter(r => r.repasseManual);
  const separacao = {
    geral: rs.geral, grupo, totalPdf: r2(rel.regs.reduce((s, r) => s + r.vlRepasse, 0)), linhasPdf: rel.regs.length, repassesPdf: (rel.cab.repasses || []).map(x => x.numero),
    outroGrupo: { linhas: outroGrupo.length, vlRepasse: soma(outroGrupo), repasses: [...new Set(outroGrupo.map(r => r.repasse))] },
    manuais: rs.manuais.map(m => ({ ...m, considerado: marcados.has(String(m.numero)) })), manuaisFora: soma(manuaisFora),
    conferido: { linhas: regs.length, vlRepasse: soma(regs), repasses: repasses.map(x => x.numero) }
  };
  const cab = { ...rel.cab, repasses, separacao };
  // O cabeçalho fica com o 1º repasse que entra (é ele que dá o grupo da rodada no Fechamento).
  if (prim && rs.geral) Object.assign(cab, { repasse: prim.numero, dataRepasse: prim.data, descricao: prim.descricao });
  if (rs.geral) cab.grupoPdfGeral = grupo;
  const notas = [...(rel.notas || []), rs.geral ? `PDF geral da competência: ${outroGrupo.length} linha(s) de ${grupo === 'usg' ? 'outras modalidades' : 'USG e Doppler (grupo 30 · TUSS 4090…)'} ficaram fora desta conferência (R$ ${fmtBR(separacao.outroGrupo.vlRepasse)}).` : '',
    manuaisFora.length ? `${new Set(manuaisFora.map(r => r.repasse)).size} repasse(s) manual(is) não considerado(s) (R$ ${fmtBR(separacao.manuaisFora)}).` : ''].filter(Boolean);
  return { ...rel, cab, regs, notas, totExtraido: [soma(regs), somaT(regs)] };
}
