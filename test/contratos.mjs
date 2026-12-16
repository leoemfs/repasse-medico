// Controle de contratos de prestadores, parte 1 (regras, pedido de 16/12/2026): vigência, situação exibida, revisão,
// checklist de 16 itens, aditivos, encerramento, prestadores da base sem contrato, filtros, painel e importação da planilha antiga.
// Dados fictícios; a planilha antiga é montada aqui no mesmo formato (abas PRESTADORES, CONTRATOS, CHECKLIST, ADITIVOS, ENCERRAMENTOS).
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), p = await b.newPage(), erros = [];
await p.clock.install({ time: new Date('2026-12-16T10:00:00') });
p.on('pageerror', e => erros.push(e.message));
await p.goto('file://' + raiz + 'dist/harness.html'); await p.waitForFunction(() => window.PRONTO, null, { timeout: 30000 });
const HOJE = '2026-12-16';

// 1) Vigência, situação exibida e revisão.
const V = await p.evaluate(hoje => {
  const H = window.H, base = H.contratosVazio();
  const mk = d => H.novoContrato(base, { prestador: { cod: d.cod, nome: d.nome }, ...d }, 'Teste', hoje);
  const a = mk({ cod: '901', nome: 'ANA FICTICIA', situacao: 'Vigente', inicio: '2025-01-10', prazoTipo: 'determinado', prazoMeses: 24 });   // fim 10/01/2027: 25 dias
  const b = mk({ cod: '902', nome: 'BRUNO FICTICIO', situacao: 'Vigente', fim: '2026-12-05' });                                         // vencido há 11 dias
  const c = mk({ cod: '903', nome: 'CARLA FICTICIA', situacao: 'Vigente', prazoTipo: 'indeterminado', revisao: '2027-02-01' });          // revisão em 47 dias
  const d = mk({ cod: '904', nome: 'DIEGO FICTICIO', situacao: 'Em elaboração', fim: '2026-01-01' });                                    // não vigente: não vence
  const e = mk({ cod: '905', nome: 'EVA FICTICIA', situacao: 'Vigente', inicio: '2025-08-31', prazoTipo: 'determinado', prazoMeses: 18 }); // 31/08 + 18 meses = 28/02/2027
  const f = mk({ cod: '906', nome: 'FABIO FICTICIO', situacao: 'Vigente', inicio: '2026-06-01', prazoTipo: 'determinado', prazoMeses: 12, revisao: '2026-12-01' });
  const s = x => H.situacaoVigencia(x, hoje);
  return { fimA: H.fimDaVigencia(a), sA: s(a), sB: s(b), exB: H.situacaoExibida(b, hoje), sC: s(c), revC: H.alertaRevisao(c, hoje), sD: s(d), fimE: H.fimDaVigencia(e), sE: s(e),
    revF: H.alertaRevisao(f, hoje), sF: s(f), ids: base.contratos.map(x => x.id).join(), hist: a.historico[0].texto };
}, HOJE);
ok(V.fimA === '2027-01-10' && V.sA.codigo === 'vence' && V.sA.dias === 25 && V.sA.aviso === 30, `24 meses a partir de 10/01/2025: fim 10/01/2027, «${V.sA.texto}» (25 dias)`);
ok(V.sB.codigo === 'vencido' && V.sB.dias === -11 && V.exB === 'Vencido', `fim 05/12/2026: «${V.sB.texto}» e a lista mostra «${V.exB}»`);
ok(V.sC.codigo === 'indeterminado' && V.revC.codigo === 'proxima' && V.revC.dias === 47, `prazo indeterminado não vence; revisão em 47 dias: «${V.revC.texto}»`);
ok(V.sD.codigo === 'nao-vigente', `contrato em elaboração não conta vencimento («${V.sD.texto}»)`);
ok(V.fimE === '2027-02-28' && V.sE.codigo === 'vence' && V.sE.aviso === 90, `31/08/2025 + 18 meses = 28/02/2027 (último dia do mês), «${V.sE.texto}»`);
ok(V.revF.codigo === 'atrasada' && V.sF.codigo === 'em-vigor', `revisão de 01/12/2026: «${V.revF.texto}»; fim em 2027-06: «${V.sF.texto}»`);
ok(V.ids === 'CT-001,CT-002,CT-003,CT-004,CT-005,CT-006' && /Incluído como Vigente/.test(V.hist), `IDs em sequência (${V.ids}) e histórico na criação`);

// 2) Checklist, alterações com histórico, aditivos e encerramento.
const C = await p.evaluate(hoje => {
  const H = window.H, base = H.contratosVazio(), r = {};
  const ct = H.novoContrato(base, { prestador: { cod: '910', nome: 'RICARDO FICTICIO', razao: 'RF LTDA', cnpj: '12.345.678/0001-90' }, situacao: 'Em elaboração', unidades: ['1', '4'], regra: 'A definir' }, 'Ana', hoje);
  r.ck0 = H.checklistDoContrato(base, ct);
  H.alterarContrato(base, ct.id, { regra: 'Tabela por classe (Anexo I)', empresa: 'STA – DIAGNÓSTICO POR IMAGEM LTDA. (CNPJ 09.346.898/0002-00)' }, 'Ana', hoje);
  ['endereco', 'representante', 'regime', 'banco', 'contratoSocial', 'cartaoCnpj', 'certidaoCrm', 'apoliceRc', 'testemunhas', 'assinadoArquivado'].forEach(k => H.marcarChecklist(base, ct.id, k, 'OK', 'Ana'));
  ['inscricao', 'comprovanteRqe', 'certificado'].forEach(k => H.marcarChecklist(base, ct.id, k, 'N/A', 'Ana'));
  r.ck1 = H.checklistDoContrato(base, ct);
  try { H.marcarChecklist(base, ct.id, 'empresa', 'OK', 'Ana'); } catch (e) { r.errAuto = e.message; }
  try { H.alterarContrato(base, ct.id, { situacao: 'Encerrado' }, 'Ana', hoje); } catch (e) { r.errEnc = e.message; }
  const mud = H.alterarContrato(base, ct.id, { situacao: 'Vigente', assinatura: '08/01/2025', inicio: '2025-01-10', prazoTipo: 'determinado', prazoMeses: 24, anexadoMV: 'Anexado' }, 'Bia', hoje);
  r.mud = mud.join(' | '); r.desde = ct.situacaoDesde;
  const a1 = H.registrarAditivo(base, { contrato: ct.id, tipo: 'Inclusão de unidade', descricao: 'inclusão de 7 - Ultramed Arapongas', situacao: 'Em análise jurídica' }, 'Bia');
  const a2 = H.registrarAditivo(base, { contrato: ct.id, tipo: 'Alteração de valor/percentual', situacao: 'Em elaboração' }, 'Bia');
  H.alterarAditivo(base, a1.id, { situacao: 'Assinado', assinatura: '2026-03-14' }, 'Bia');
  H.alterarAditivo(base, a2.id, { situacao: 'Cancelado' }, 'Bia');
  r.ad = H.aditivosDoContrato(base, ct.id); r.adIds = [a1.id, a1.numero, a2.id, a2.numero].join();
  H.registrarEncerramento(base, { contrato: ct.id, forma: 'Mútuo acordo', solicitadoPor: 'Ambas', efetiva: '2026-12-31' }, 'Bia', hoje);
  try { H.registrarEncerramento(base, { contrato: ct.id, forma: 'Mútuo acordo' }, 'Bia', hoje); } catch (e) { r.errDuplo = e.message; }
  r.sit = ct.situacao; r.hist = ct.historico.map(h => `${h.por}: ${h.texto}`);
  r.pasta = H.pastaDoContrato(base, ct);
  r.valida = H.validarBaseContratos(JSON.parse(JSON.stringify(base)));
  return r;
}, HOJE);
ok(C.ck0.pct === 6 && C.ck0.itens.length === 16 && C.ck0.pendentes.length === 15, `checklist de 16 itens; só «Razão social e CNPJ» sai OK no início (regra «A definir» e sem empresa: ${C.ck0.pct}%)`);
ok(C.ck1.pct === 100 && !C.ck1.pendentes.length, `com regra, empresa e os 13 itens marcados (OK ou N/A): ${C.ck1.pct}%`);
ok(/calculado/.test(C.errAuto || '') && /Registrar encerramento/.test(C.errEnc || ''), 'itens automáticos não se marcam; encerrar só pelo registro de encerramento');
ok(/Situação: Vigente/.test(C.mud) && /Assinatura: — → 08\/01\/2025/.test(C.mud) && /Anexado ao MV: — → Anexado/.test(C.mud) && C.desde === HOJE, `alteração vai para o histórico (${C.mud})`);
ok(C.adIds === 'AD-001,1,AD-002,2' && C.ad.total === 1 && C.ad.ultimoAssinado === '2026-03-14', `aditivos numerados por contrato; cancelado não conta (${C.ad.total}); último assinado 14/03/2026`);
ok(C.sit === 'Encerrado' && /já tem encerramento/.test(C.errDuplo || '') && C.hist.some(h => /Bia: Encerrado \(Mútuo acordo, efetivo em 31\/12\/2026\); antes: Vigente/.test(h)), 'encerramento muda o contrato para Encerrado, uma vez só, e fica no histórico');
ok(C.hist.some(h => /Aditivo 01: Assinado \(inclusão de 7/.test(h)), 'aditivo assinado aparece no histórico do contrato');
ok(C.pasta === 'CT-001 Ricardo Ficticio' && !C.valida.length, `subpasta «${C.pasta}»; base válida depois de gravada e lida`);

// 3) Prestadores da base sem contrato, incluir como pendentes, filtros e painel.
const P = await p.evaluate(hoje => {
  const H = window.H, base = H.contratosVazio(), cfg = H.configPadrao();
  cfg.prestadores.push(
    { cod: '920', nomeMV: 'ANA BEATRIZ FICTICIA', regras: { tipo: 'medico' } }, { cod: '921', nomeMV: 'BRUNO RESIDENTE FICTICIO', regras: { tipo: 'residente' } },
    { cod: '922', nomeMV: 'CARLA FICTICIA', regras: { tipo: 'medico' } }, { cod: '923', nomeMV: 'NAO REPASSA FICTICIO', naoRealizaRepasse: true, regras: {} },
    { cod: '2', nomeMV: 'GENERICO', regras: {} });
  H.novoContrato(base, { prestador: { cod: '922', nome: 'CARLA FICTICIA', razao: 'C LTDA', cnpj: '1' }, situacao: 'Vigente', tipo: 'USG – percentual', empresa: 'SRA – CLÍNICA DE DIAGNÓSTICO POR IMAGEM LTDA. (10.304.593/0007-29)',
    unidades: ['17'], regra: '42%', fim: '2027-01-10', anexadoMV: 'Não anexado' }, 'T', hoje);
  H.novoContrato(base, { prestador: { cod: '924', nome: 'DIEGO FICTICIO', crm: '40211' }, situacao: 'Vigente', fim: '2026-12-05', empresa: 'STA – DIAGNÓSTICO POR IMAGEM LTDA. (CNPJ 09.346.898/0002-00)', unidades: ['4'], anexadoMV: 'Anexado', revisao: '2027-02-01' }, 'T', hoje);
  H.novoContrato(base, { prestador: { cod: '925', nome: 'EVA FICTICIA' }, situacao: 'Aguardando assinatura', situacaoDesde: '2026-10-01', unidades: ['1'] }, 'T', hoje);
  const sem0 = H.prestadoresSemContrato(base, cfg).map(x => `${x.cod}:${x.categoria}`);
  const novos = H.incluirPrestadoresDaBase(base, cfg, ['920', '921', '999'], 'T', hoje, { 920: ['1', '17'] });
  const sem1 = H.prestadoresSemContrato(base, cfg).map(x => x.cod);
  const f = flt => H.filtrarContratos(base, flt, hoje).map(l => l.id).join();
  const pn = H.painelContratos(base, cfg, hoje, { 'CT-001': 2 });
  return { sem0, sem1, novos: novos.map(c => `${c.id}:${c.situacao}:${c.unidades.join('+')}`), hist: novos[0].historico[0].texto,
    fVenc: f({ situacao: 'Vencido' }), fSTA: f({ empresa: 'STA' }), fUn: f({ unidade: '17' }), fCrm: f({ busca: '40211' }), fNome: f({ busca: 'eva' }), fTodos: f({}), pn };
}, HOJE);
ok(P.sem0.join() === '920:Médico,921:Residente', `sem contrato: só quem tem código, não é genérico e realiza repasse (${P.sem0.join(' ')})`);
ok(P.novos.join() === 'CT-004:Pendente de solicitação:1+17,CT-005:Pendente de solicitação:' && /Incluído da base/.test(P.hist) && !P.sem1.length, `incluídos da base como «Pendente de solicitação» (${P.novos.join(' · ')})`);
ok(P.fVenc === 'CT-002' && P.fSTA === 'CT-002' && P.fUn === 'CT-004,CT-001' && P.fCrm === 'CT-002' && P.fNome === 'CT-003', 'filtros por situação (Vencido), empresa, unidade, CRM e nome');
ok(P.fTodos === 'CT-005,CT-004,CT-003,CT-002,CT-001', `lista do mais novo para o mais antigo (${P.fTodos})`);
const k = P.pn.kpis;
ok(k.pendentesSolicitacao === 2 && k.emAndamento === 1 && k.vigentes === 2 && k.vencem90 === 1 && k.vencidos === 1, `painel: 2 pendentes, 1 em andamento, 2 vigentes, 1 vence em 90 dias, 1 vencido (${JSON.stringify(k)})`);
ok(P.pn.porSituacao.map(x => `${x.nome}:${x.n}`).join() === 'Pendente de solicitação:2,Aguardando assinatura:1,Vigente:1,Vencido:1', `por situação: ${P.pn.porSituacao.map(x => `${x.nome} ${x.n}`).join(', ')}`);
ok(P.pn.proximos.map(x => `${x.contrato}:${x.oque}:${x.dias}`).join() === 'CT-002:Fim da vigência:-11,CT-001:Fim da vigência:25,CT-002:Revisão de valores:47', 'próximos vencimentos e revisões, do mais urgente');
ok(P.pn.atencao.naoAnexadosMV === 1 && P.pn.atencao.semArquivo === 1 && P.pn.atencao.parados === 1 && P.pn.atencao.paradosLista[0].contrato === 'CT-003' && P.pn.atencao.semContrato === 0,
  `atenção: 1 não anexado ao MV, 1 vigente sem arquivo, 1 parado há mais de 30 dias (${JSON.stringify(P.pn.atencao.paradosLista)})`);
ok(P.pn.documentosQueMaisFaltam[0].n === 5 && P.pn.porEmpresa.map(x => x.nome).includes('SRA'), 'documentos que mais faltam e contratos por empresa');

// 3b) «Não precisa de contrato» e excluir contrato criado por engano (16/12/2026).
const X = await p.evaluate(hoje => {
  const H = window.H, base = H.contratosVazio(), cfg = H.configPadrao();
  cfg.prestadores.push({ cod: '950', nomeMV: 'ANA FICTICIA', regras: {} }, { cod: '951', nomeMV: 'BIA FICTICIA', regras: {} });
  const sem = () => H.prestadoresSemContrato(base, cfg).map(x => x.cod).join();
  const r = { s0: sem(), feitos: H.dispensarPrestadoresDaBase(base, cfg, ['950'], 'T').join() };
  r.s1 = sem(); r.disp = H.prestadoresSemContrato(base, cfg, { dispensados: true }).map(x => x.cod).join(); r.semContrato = H.painelContratos(base, cfg, hoje).atencao.semContrato;
  r.volta = H.voltarPrestadoresDispensados(base, ['950']); r.s2 = sem();
  const [c1] = H.incluirPrestadoresDaBase(base, cfg, ['951'], 'T', hoje);
  const c2 = H.novoContrato(base, { prestadorId: c1.prestadorId, situacao: 'Em elaboração' }, 'T', hoje);
  H.registrarAditivo(base, { contrato: c2.id, tipo: 'Outros' }, 'T');
  try { H.excluirContrato(base, c2.id); } catch (e) { r.errAd = e.message; }
  H.excluirContrato(base, c1.id); r.depois1 = base.contratos.map(c => c.id).join() + '|' + base.prestadores.length;
  const c3 = H.novoContrato(base, { prestador: { nome: 'CAIO' }, situacao: 'Vigente' }, 'T', hoje); H.registrarEncerramento(base, { contrato: c3.id, forma: 'Mútuo acordo' }, 'T', hoje);
  try { H.excluirContrato(base, c3.id); } catch (e) { r.errEnc = e.message; }
  return r;
}, HOJE);
ok(X.s0 === '950,951' && X.feitos === '950' && X.s1 === '951' && X.disp === '950' && X.semContrato === 1, `«Não precisa de contrato» tira da lista e da contagem (${JSON.stringify(X)})`);
ok(X.volta === 1 && X.s2 === '950,951', 'dispensado pode voltar para a lista');
ok(/tem aditivo/.test(X.errAd || '') && /já foi encerrado/.test(X.errEnc || '') && X.depois1 === 'CT-002|1', 'excluir: só contrato sem aditivo e sem encerramento; o prestador fica se tiver outro contrato');

// 4) Importar a planilha antiga (formato real das abas, valores fictícios; fórmulas viram texto em cache).
const I = await p.evaluate(async hoje => {
  const H = window.H;
  const ser = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000) + 25569;
  const sheets = [
    { nome: 'LEIAME', linhas: [['Como usar']] },
    { nome: 'PRESTADORES', linhas: [['Código interno (MV)', 'Nome do prestador', 'Categoria', 'CRM nº', 'RQE nº', 'E-mail', 'Razão social (emissor NF)', 'CNPJ', 'Nº de contratos', 'Observações'],
      [930, 'ANA FICTICIA', 'Médico', 16865, null, 'ana@exemplo.com', 'ANA LTDA', '05.863.424/0001-01', 1, null],
      [931, 'BRUNO FICTICIO', 'Residente', 50124, null, null, null, null, 1, null]] },
    { nome: 'CONTRATOS', linhas: [['ID do contrato', 'Prestador', 'Tipo de contrato', 'Empresa contratante', 'Status do contrato', 'Anexado ao MV?', 'Data de assinatura', 'Início da vigência', 'Prazo', 'Fim da vigência', 'Próxima revisão de valores', 'Pagamento', 'Unidades', 'Regra de repasse', 'Local do arquivo (pasta/link)', 'Observações', 'Dias para vencer', 'Situação da vigência'],
      ['CT-001', 'ANA FICTICIA', 'USG – percentual', 'SRA – CLÍNICA DE DIAGNÓSTICO POR IMAGEM LTDA. (10.304.593/0007-29)', 'Vigente', 'Anexado', ser('2026-11-24'), ser('2026-11-24'), 'Indeterminado', null, null, 'Dia 15 ou próximo dia útil', '10 - Alphasonic Apucarana, 17 - Alphasonic Londrina', '55% do valor bruto do procedimento', null, 'Percentual individual', null, 'Indeterminado'],
      ['CT-002', 'BRUNO FICTICIO', 'Demais laudos – classe', null, 'A apurar', null, null, null, null, null, null, 'Último dia útil do mês', '1 - Ultramed Apucarana 44%, 4 - Ultramed Cambé 40% do valor bruto', 'Tabela por classe', null, null, null, 'Ainda não vigente'],
      ['CT-003', 'CARLOS SEM CADASTRO', 'Locação de equipamento USG', null, 'Em elaboração', null, null, null, null, null, null, null, '1 - Ultramed Jacarezinho', 'A definir', null, null],
      ['CT-004', 'ANA FICTICIA', 'PET-CT', null, 'Esperando', null, null, null, null, null, null, null, null, null, null, null],
      ['CT-004', 'ANA FICTICIA', 'PET-CT', null, 'Vigente', null, null, null, null, null, null, null, null, null, null, null]] },
    { nome: 'CHECKLIST', linhas: [['ID do contrato', 'Prestador', 'Tipo de contrato', 'Razão social', 'CNPJ', 'CRM', 'E-mail p/ notificações', 'Unidades e regra de repasse definidas', 'Empresa contratante definida', 'Endereço da sede e CEP', 'Representante legal e CPF', 'Regime tributário', 'Inscrição municipal', 'Dados bancários (conta PJ)', 'RQE', 'Contrato social', 'Cartão CNPJ', 'Certidão de regularidade CRM', 'Comprovante RQE', 'Apólice seguro RC', 'Certificado digital ICP-Brasil', 'Testemunhas (2)', 'Contrato assinado arquivado', 'Itens pendentes', '% concluído'],
      ['CT-001', 'ANA FICTICIA', 'USG – percentual', 'OK', 'OK', 'OK', 'OK', 'OK', 'OK', 'OK', 'OK', 'OK', 'N/A', 'OK', 'N/A', 'OK', 'OK', 'OK', 'N/A', 'OK', 'N/A', 'OK', 'OK', 0, 1],
      ['CT-002', 'BRUNO FICTICIO', 'Demais laudos – classe', 'Pendente', 'Pendente', 'OK', 'Pendente', 'OK', 'Pendente', 'N/A', 'OK', 'N/A', 'N/A', 'OK', 'N/A', 'N/A', 'N/A', 'OK', 'N/A', 'N/A', 'N/A', 'N/A', 'Pendente', 5, 0.75],
      ['CT-099', 'X', null]] },
    { nome: 'ADITIVOS', linhas: [['ID do aditivo', 'ID do contrato', 'Prestador', 'Nº do aditivo', 'Tipo de alteração', 'Descrição da alteração', 'Status do aditivo', 'Anexado ao MV?', 'Data de assinatura', 'Início dos efeitos', 'Local do arquivo (pasta/link)', 'Observações'],
      ['AD-001', 'CT-001', 'ANA FICTICIA', 1, 'Inclusão de unidade', 'inclui 17', 'Assinado', 'Anexado', ser('2026-12-01'), ser('2026-12-01'), null, null], [null, null, '']] },
    { nome: 'ENCERRAMENTOS', linhas: [['ID do contrato', 'Prestador', 'Forma de encerramento', 'Solicitado por', 'Data da comunicação', 'Data efetiva de encerramento', 'Acerto financeiro concluído?', 'Local do arquivo (pasta/link)', 'Observações'],
      ['CT-003', 'CARLOS SEM CADASTRO', 'Mútuo acordo', 'Ambas', ser('2026-11-01'), ser('2026-11-30'), 'Sim', null, null]] },
    { nome: 'LISTAS', linhas: [['Status do contrato'], ['A apurar']] }
  ];
  const bytes = await H.criarXlsx(sheets).generateAsync({ type: 'uint8array' });
  const { base, avisos, resumo } = await H.lerPlanilhaContratos(bytes, hoje);
  const c = id => base.contratos.find(x => x.id === id), pr = id => base.prestadores.find(x => x.id === c(id).prestadorId);
  // Importar de novo numa base que já tem o CT-001: não substitui.
  const atual = H.contratosVazio(); H.novoContrato(atual, { id: 'CT-001', prestador: { cod: '930', nome: 'ANA FICTICIA' }, situacao: 'Vigente' }, 'T', hoje);
  const m = H.mesclarImportacaoContratos(atual, base);
  return { resumo, avisos, c1: c('CT-001'), c2: c('CT-002'), c3: c('CT-003'), c4: c('CT-004'), p1: pr('CT-001'), p2: pr('CT-002'), p3: pr('CT-003'),
    ck1: H.checklistDoContrato(base, c('CT-001')).pct, ck2: H.checklistDoContrato(base, c('CT-002')), ad1: H.aditivosDoContrato(base, 'CT-001'), vig1: H.situacaoVigencia(c('CT-001'), hoje).codigo,
    m, atualN: atual.contratos.length, atualPrest: atual.prestadores.length, valida: H.validarBaseContratos(base) };
}, HOJE);
ok(I.resumo.contratos === 4 && I.resumo.prestadores === 3 && I.resumo.checklists === 2 && I.resumo.aditivos === 1 && I.resumo.encerramentos === 1, `importados: ${JSON.stringify(I.resumo)}`);
ok(I.c1.assinatura === '2026-11-24' && I.c1.inicio === '2026-11-24' && I.c1.prazoTipo === 'indeterminado' && I.vig1 === 'indeterminado' && I.c1.anexadoMV === 'Anexado' && I.c1.unidades.join() === '10,17',
  'CT-001: datas, prazo indeterminado, anexado ao MV e unidades 10 e 17');
ok(I.p1.cod === '930' && I.p1.crm === '16865' && I.p1.email === 'ana@exemplo.com' && I.p1.cnpj === '05.863.424/0001-01' && I.p2.categoria === 'Residente', 'prestador com código MV, CRM, e-mail, CNPJ e categoria');
ok(I.c2.situacao === 'A apurar' && I.c2.unidades.join() === '1,4' && I.c2.pagamento === 'Último dia útil do mês', `CT-002: «A apurar», unidades com % no texto (${I.c2.unidades})`);
ok(I.ck1 === 100 && I.ck2.pendentes.map(x => x.id).join() === 'razaoCnpj,empresa,assinadoArquivado', `checklist importado: CT-001 100%; CT-002 falta ${I.ck2.pendentes.map(x => x.rotulo).join(', ')}`);
ok(I.ad1.total === 1 && I.ad1.ultimoAssinado === '2026-12-01' && I.c3.situacao === 'Encerrado', 'aditivo assinado e encerramento (CT-003 Encerrado) importados');
ok(I.c4.situacao === 'Pendente de solicitação' && !I.p3.cod, 'situação desconhecida vira «Pendente de solicitação»; prestador fora da aba PRESTADORES entra só com o nome');
const av = I.avisos.join(' | ');
ok(/CT-003: «1 - Ultramed Jacarezinho» — o código 1 não é Ultramed Jacarezinho; ficou 2 - Ultramed Jacarezinho/.test(av) && I.c3.unidades.join() === '2' && /CARLOS SEM CADASTRO não está na aba PRESTADORES/.test(av) && /CT-004: situação «Esperando»/.test(av)
  && /CT-004: ID repetido/.test(av) && /Checklist de CT-099/.test(av), `avisos para conferir (${I.avisos.length}): ${av}`);
ok(I.m.novos.join() === 'CT-002,CT-003,CT-004' && I.m.existentes.join() === 'CT-001' && I.m.aditivos === 0 && I.m.encerramentos === 1 && I.atualN === 4 && I.atualPrest === 3,
  `importar numa base com dados não substitui o CT-001 (${JSON.stringify(I.m)})`);
ok(!I.valida.length, 'base importada válida');

ok(!erros.length, `sem erros de script (${erros.join(' | ') || 'nenhum'})`);
await b.close();
