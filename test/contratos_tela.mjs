// Contratos de prestadores, parte 2 (tela, 16/12/2026): item «Contratos» no menu, pasta própria, importar a planilha antiga,
// formulário (salvar, aditivo, arquivo, encerrar), incluir prestadores da base, painel e exportação. Dados fictícios.
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname, out = raiz + 'test/saida/';
const html = 'file://' + raiz + 'dist/' + fs.readdirSync(raiz + 'dist').find(f => f.startsWith('Repasse_Medico_v'));
fs.mkdirSync(out, { recursive: true });
const ok = (cond, msg) => { console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) process.exitCode = 1; };
const b = await chromium.launch(), erros = [];
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage();
await p.clock.install({ time: new Date('2026-12-16T10:00:00') });
p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
// Pasta em memória com a interface do Edge (File System Access).
await p.addInitScript(() => {
  localStorage.setItem('rm2.operador', JSON.stringify('Teste Contratos'));
  const NF = () => new DOMException('não existe', 'NotFoundError');
  const arq = (pai, name) => ({ kind: 'file', name, getFile: async () => { if (!pai.f.has(name)) throw NF(); return new File([pai.f.get(name)], name); },
    createWritable: async () => { const partes = []; return { write: async x => partes.push(x), close: async () => pai.f.set(name, new Blob(partes)) }; } });
  const dir = name => { const d = { kind: 'directory', name, f: new Map(), d: new Map(),
    getDirectoryHandle: async (n, o = {}) => { if (!d.d.has(n)) { if (!o.create) throw NF(); d.d.set(n, dir(n)); } return d.d.get(n); },
    getFileHandle: async (n, o = {}) => { if (!d.f.has(n) && !o.create) throw NF(); return arq(d, n); },
    entries: async function* () { for (const [n, x] of d.d) yield [n, x]; for (const n of d.f.keys()) yield [n, arq(d, n)]; } }; return d; };
  window.__pastaCt = dir('Contratos Prestadores');
  window.showDirectoryPicker = async () => window.__pastaCt;
});
await p.goto(html + '#contratos');
await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
const okDlg = async (v = 'ok') => { await p.waitForSelector('#dlg[open]'); await p.click(`#dlgBotoes button[value="${v}"]`); await p.waitForFunction(() => !document.getElementById('dlg').open); await p.waitForTimeout(300); };
const S = (fn, a) => p.evaluate(fn, a);

// 1) Menu e tela vazia.
const menu = await S(() => ({ link: !!document.querySelector('.nav a[data-pag="contratos"]'), ativo: document.querySelector('.nav a[data-pag="contratos"]').classList.contains('ativo'), titulo: document.getElementById('titulo').textContent,
  comp: document.getElementById('compGlobal').hidden }));
ok(menu.link && menu.ativo && menu.titulo === 'Contratos' && menu.comp, `item «Contratos» no menu abre a tela, sem o seletor de competência (${JSON.stringify(menu)})`);
ok(/Nenhum contrato ainda/.test(await p.textContent('#pag-contratos')), 'tela vazia orienta a importar a planilha antiga');

// 2) Pasta própria dos contratos.
await p.click('#ctPasta'); await p.waitForTimeout(300);
ok(/Pasta dos contratos: Contratos Prestadores/.test(await p.textContent('.ct-pasta')), 'pasta dos contratos conectada, separada da pasta do repasse');

// 3) Importar a planilha antiga (formato real das abas).
const b64 = await S(async () => {
  const { criarXlsx } = window.__RM.t, ser = iso => Math.round(Date.parse(iso + 'T00:00:00Z') / 86400000) + 25569;
  const zip = criarXlsx([
    { nome: 'PRESTADORES', linhas: [['Código interno (MV)', 'Nome do prestador', 'Categoria', 'CRM nº', 'RQE nº', 'E-mail', 'Razão social (emissor NF)', 'CNPJ'], [930, 'ANA FICTICIA', 'Médico', 111, null, 'a@x.com', 'ANA LTDA', '1'], [931, 'BRUNO FICTICIO', 'Residente', 222]] },
    { nome: 'CONTRATOS', linhas: [['ID do contrato', 'Prestador', 'Tipo de contrato', 'Empresa contratante', 'Status do contrato', 'Anexado ao MV?', 'Data de assinatura', 'Início da vigência', 'Prazo', 'Fim da vigência', 'Próxima revisão de valores', 'Pagamento', 'Unidades', 'Regra de repasse'],
      ['CT-001', 'ANA FICTICIA', 'USG – percentual', 'SRA – CLÍNICA DE DIAGNÓSTICO POR IMAGEM LTDA. (10.304.593/0007-29)', 'Vigente', 'Anexado', ser('2025-01-10'), ser('2025-01-10'), 'Determinado', ser('2027-01-10'), null, 'Dia 15 ou próximo dia útil', '1 - Ultramed Apucarana', '44%'],
      ['CT-002', 'BRUNO FICTICIO', 'Demais laudos – classe', null, 'Em elaboração', null, null, null, null, null, null, 'Último dia útil do mês', '4 - Ultramed Cambé', 'Tabela por classe'],
      ['CT-003', 'ANA FICTICIA', 'PET-CT', null, 'Aguardando assinatura', null, null, null, null, null, null, null, '1 - Ultramed Jacarezinho', 'A definir']] },
    { nome: 'CHECKLIST', linhas: [['ID do contrato', 'Contrato social', 'Cartão CNPJ'], ['CT-001', 'OK', 'OK']] }]);
  const u = await zip.generateAsync({ type: 'uint8array' }); let s = ''; u.forEach(x => s += String.fromCharCode(x)); return btoa(s);
});
await p.setInputFiles('#ctImpArq', { name: 'CONTROLE DE CONTRATOS DE PRESTADORES.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(b64, 'base64') });
await p.waitForSelector('#dlg[open]');
const dlgImp = await p.textContent('#dlgCorpo');
ok(/3 contrato\(s\), 2 prestador\(es\)/.test(dlgImp) && /CT-003: «1 - Ultramed Jacarezinho»/.test(dlgImp), 'janela de importação: resumo e o que conferir');
await okDlg();
const imp = await S(async () => { const f = await (await window.__pastaCt.getFileHandle('Controle de contratos.json')).getFile(), d = JSON.parse(await f.text());
  return { n: d.base.contratos.length, local: JSON.parse(localStorage.getItem('rm2.contratos') || 'null')?.contratos?.length, linhas: document.querySelectorAll('#ctLista tbody tr[data-ctabrir]').length, un3: d.base.contratos[2].unidades.join() }; });
ok(imp.n === 3 && imp.local === 3 && imp.linhas === 3 && imp.un3 === '2', `3 contratos gravados na pasta («Controle de contratos.json») e no navegador; lista com 3 linhas; CT-003 na unidade 2 (${JSON.stringify(imp)})`);
ok(await p.$eval('[data-ctsit="CT-001"]', x => x.value) === 'Vigente' && /10\/01\/2027 · 25 dias/.test(await p.textContent('#ctLista tr[data-ctabrir="CT-001"]')), 'CT-001: Vigente, fim 10/01/2027 · 25 dias');

// 4) Formulário: salvar com histórico, aditivo, arquivo e encerramento.
await p.click('#ctLista tr[data-ctabrir="CT-002"] td'); await p.waitForSelector('#ctForm');
await p.selectOption('#ctForm [name="situacao"]', 'Vigente'); await p.selectOption('#ctForm [name="anexadoMV"]', 'Não anexado');
await p.selectOption('#ctForm [name="empresa"]', { index: 2 }); await p.fill('#ctForm [name="inicio"]', '2026-02-01');
await p.selectOption('#ctForm [name="prazoTipo"]', 'determinado'); await p.fill('#ctForm [name="prazoMeses"]', '12');
await p.fill('#ctForm [name="p_cnpj"]', '99.999.999/0001-99'); await p.fill('#ctForm [name="p_cpf"]', '123.456.789-00'); await p.fill('#ctForm [name="p_cpfSocio"]', '987.654.321-00'); await p.fill('#ctForm [name="p_telefone"]', '(43) 99999-0000'); await p.fill('#ctForm [name="p_razao"]', 'BRUNO LTDA'); await p.selectOption('#ctForm [name="ck_banco"]', 'OK');
await p.click('#ctSalvar'); await p.waitForTimeout(400);
ok(/CT-002 salvo/.test(await p.textContent('#ctDlg .ct-msg') || ''), 'depois de salvar, a confirmação aparece no rodapé da janela (o aviso do topo fica atrás dela)');
// Acesso à pasta recusado pelo navegador: salva no navegador e avisa na janela, em vez de não fazer nada.
await S(() => { const h = window.__pastaCt; h.queryPermission = async () => 'prompt'; h.requestPermission = async () => { throw new DOMException('sem gesto', 'SecurityError'); }; });
await p.fill('#ctForm [name="regra"]', 'Tabela por classe (Anexo I)'); await p.click('#ctSalvar'); await p.waitForTimeout(400);
ok(/Ficou só neste navegador/.test(await p.textContent('#ctDlg .ct-msg') || '') && await S(() => JSON.parse(localStorage.getItem('rm2.contratos')).contratos.find(c => c.id === 'CT-002').regra) === 'Tabela por classe (Anexo I)', 'sem acesso à pasta: salva neste navegador e avisa na janela');
await S(() => { const h = window.__pastaCt; delete h.queryPermission; delete h.requestPermission; });
const f1 = await S(() => { const b = JSON.parse(localStorage.getItem('rm2.contratos')), c = b.contratos.find(x => x.id === 'CT-002'), pr = b.prestadores.find(x => x.id === c.prestadorId);
  return { sit: c.situacao, mv: c.anexadoMV, emp: c.empresa, prazo: c.prazoTipo + c.prazoMeses, cnpj: pr.cnpj, cpf: `${pr.cpf}|${pr.cpfSocio}|${pr.telefone}`, banco: c.checklist.banco, hist: c.historico.map(h => h.texto).join(' | '), form: document.getElementById('ctForm').textContent }; });
ok(f1.sit === 'Vigente' && f1.mv === 'Não anexado' && /^STA/.test(f1.emp) && f1.prazo === 'determinado12' && f1.cnpj === '99.999.999/0001-99' && f1.cpf === '123.456.789-00|987.654.321-00|(43) 99999-0000' && f1.banco === 'OK', 'salvar grava situação, MV, empresa, prazo, dados do prestador (com CPF, CPF do sócio e Telefone/WhatsApp) e checklist');
ok(/Situação: Vigente/.test(f1.hist) && /Checklist: Dados bancários \(conta PJ\) → OK/.test(f1.hist) && /01\/02\/2027 \(calculado\)/.test(await p.inputValue('#ctForm input.ct-ro[readonly]:not([value*="BRUNO"]):not([value="931"])').catch(() => '')), `histórico registra as mudanças e o fim é calculado (${f1.hist.slice(0, 160)}…)`);
await p.click('#ctAditivo'); await p.waitForSelector('#dlg[open]');
await p.selectOption('#dlgCorpo [name="tipo"]', 'Inclusão de unidade'); await p.fill('#dlgCorpo [name="descricao"]', 'inclui 17'); await p.selectOption('#dlgCorpo [name="situacao"]', 'Assinado'); await p.fill('#dlgCorpo [name="assinatura"]', '2026-12-10');
await okDlg();
await p.setInputFiles('#ctAnexarArq', { name: 'Contrato assinado – CT-002.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 ficticio') }); await p.waitForTimeout(500);
const arq = await S(async () => { const d = await window.__pastaCt.getDirectoryHandle('CT-002 Bruno Ficticio'); const l = []; for await (const [n] of d.entries()) l.push(n); return { l, form: document.getElementById('ctForm')?.textContent || '' }; });
ok(arq.l.join() === 'Contrato assinado – CT-002.pdf' && /Contrato assinado – CT-002\.pdf/.test(arq.form), `arquivo gravado na subpasta «CT-002 Bruno Ficticio» e listado no formulário`);
ok(/Aditivo 01 registrado/.test(arq.form) && /1 aditivo\(s\), último assinado em 10\/12\/2026/.test(arq.form), 'aditivo registrado aparece no histórico e no resumo do contrato');
ok(await S(() => document.getElementById('ctDlg')?.open) === true, 'o contrato abre numa janela sobre a lista');
await p.click('#ctX'); await p.waitForFunction(() => !document.getElementById('ctDlg'));
await p.click('#ctLista tr[data-ctabrir="CT-003"] td'); await p.waitForSelector('#ctEncerrar');
await p.click('#ctEncerrar'); await p.waitForSelector('#dlg[open]'); await p.selectOption('#dlgCorpo [name="forma"]', 'Mútuo acordo'); await p.fill('#dlgCorpo [name="efetiva"]', '2026-12-15'); await okDlg();
ok(!(await p.$('[data-ctsit="CT-003"]')) && /Encerrado/.test(await p.textContent('#ctLista tr[data-ctabrir="CT-003"]')) && !(await p.$('#ctEncerrar')), 'encerramento muda a situação para Encerrado');
await p.click('#ctX'); await p.evaluate(() => window.__RM.irPara('contratos/encerramentos')); ok(/CT-003 · ANA FICTICIA.*Mútuo acordo/.test(await p.textContent('#ctCorpo')), 'aba Encerramentos lista o encerramento');
await p.evaluate(() => window.__RM.irPara('contratos/aditivos')); ok(/AD-001.*CT-002 · BRUNO FICTICIO.*Inclusão de unidade.*Assinado/.test(await p.textContent('#ctCorpo')), 'aba Aditivos lista o aditivo');

// 5) Incluir prestadores da base e novo contrato.
await S(() => { const c = window.__RM.S.cfg; c.prestadores.push({ cod: '940', nomeMV: 'CARLA DA BASE', aliases: [], regras: { tipo: 'medico' } }, { cod: '941', nomeMV: 'DIEGO DA BASE', aliases: [], regras: { tipo: 'residente' } }); });
await p.evaluate(() => window.__RM.irPara('contratos/contratos')); await p.click('#ctIncluir'); await p.waitForSelector('#dlg[open]');
await p.check('#dlgCorpo [name="i_940"]'); await okDlg();
ok(/CARLA DA BASE/.test(await p.textContent('#ctLista tr[data-ctabrir="CT-004"]')) && await p.$eval('[data-ctsit="CT-004"]', x => x.value) === 'Pendente de solicitação', 'prestador da base incluído como «Pendente de solicitação»');
await p.click('#ctIncluir'); await p.waitForSelector('#dlg[open]'); await p.check('#dlgCorpo [name="i_941"]'); await okDlg('dispensar');
ok(await S(() => JSON.parse(localStorage.getItem('rm2.contratos')).dispensados.map(d => d.cod).join()) === '941', '«Não precisa de contrato» guarda o prestador como dispensado');
await p.click('#ctIncluir'); await p.waitForSelector('#dlg[open]');
ok(!(await p.$('#dlgCorpo [name="i_941"]')) && !!(await p.$('#dlgCorpo [name="d_941"]')), 'dispensado sai da lista e aparece em «Não precisam de contrato»');
await p.click('#dlgCorpo summary'); await p.check('#dlgCorpo [name="d_941"]'); await okDlg('voltar');
ok(await S(() => JSON.parse(localStorage.getItem('rm2.contratos')).dispensados.length) === 0, '«Voltar para a lista» desfaz a dispensa');
await p.click('#ctLista tr[data-ctabrir="CT-004"] td'); await p.waitForSelector('#ctExcluir'); await p.click('#ctExcluir'); await okDlg();
ok(!(await p.$('#ctLista tr[data-ctabrir="CT-004"]')) && !(await p.$('#ctForm')), 'contrato sem aditivo excluído com confirmação');
ok(!(await S(() => { const t = [...document.querySelectorAll('#ctLista tr[data-ctabrir]')].map(x => x.dataset.ctabrir); return t.includes('CT-004'); })), 'CT-004 não está mais na lista');
await p.click('#ctIncluir'); await p.waitForSelector('#dlg[open]'); await p.check('#dlgCorpo [name="i_940"]'); await okDlg();
await p.click('#ctNovo'); await p.waitForSelector('#dlg[open]'); await p.fill('#dlgCorpo [name="nome"]', 'Eva Nova'); await p.selectOption('#dlgCorpo [name="tipo"]', 'Sedação'); await okDlg();
ok(/CT-005 · EVA NOVA/.test(await p.textContent('#ctForm h2')), 'novo contrato com prestador novo abre o formulário (CT-005)');
await p.click('#ctX'); await p.waitForFunction(() => !document.getElementById('ctDlg'));
await p.fill('[data-ctf="prestador"]', 'carla'); await p.waitForTimeout(500);
ok(await p.$$eval('#ctLista tbody tr[data-ctabrir]', t => t.length) === 1, 'busca por nome filtra a lista');
await p.fill('[data-ctf="prestador"]', ''); await p.waitForTimeout(400); await p.selectOption('[data-ctf="situacao"]', 'Encerrado');
ok(await p.$$eval('#ctLista tbody tr[data-ctabrir]', t => t.map(x => x.dataset.ctabrir).join()) === 'CT-003', 'filtro por situação');
await p.selectOption('[data-ctf="situacao"]', ''); await p.selectOption('[data-ctf="fim"]', 'vence');
ok(await p.$$eval('#ctLista tbody tr[data-ctabrir]', t => t.map(x => x.dataset.ctabrir).join()) === 'CT-002,CT-001', 'filtro do cabeçalho «Fim da vigência: vencem em até 90 dias»');
await p.click('#ctLimpar');
// Situação e «Anexado ao MV» direto na lista, sem abrir o contrato.
await p.selectOption('[data-ctsit="CT-005"]', 'Em análise jurídica'); await p.waitForTimeout(400);
await p.click('[data-ctmv="CT-005"]'); await p.waitForTimeout(400);
const ln = await S(() => { const c = JSON.parse(localStorage.getItem('rm2.contratos')).contratos.find(x => x.id === 'CT-005'); return { sit: c.situacao, mv: c.anexadoMV, dlg: !!document.getElementById('ctDlg'), h: c.historico.map(h => h.texto).join(' | ') }; });
ok(ln.sit === 'Em análise jurídica' && ln.mv === 'Anexado' && !ln.dlg && /Situação: Em análise jurídica/.test(ln.h), `situação e MV mudados na própria lista, com histórico e sem abrir o formulário (${JSON.stringify(ln)})`);
await p.click('[data-ctmv="CT-005"]'); await p.waitForTimeout(300);
ok(await p.textContent('[data-ctmv="CT-005"]') === 'Não anexado', 'MV alterna para «Não anexado» no segundo clique');

// 6) Painel.
await p.click('[data-ctsub="painel"]'); await p.waitForTimeout(200);
const pn = await p.$$eval('.ct-kpis .nc-kpi b', l => l.map(x => x.textContent).join());
ok(pn === '1,1,2,2,0,' + pn.split(',')[5] && /Próximos vencimentos/.test(await p.textContent('#ctCorpo')) && /DIEGO|Prestadores da base sem contrato/.test(await p.textContent('#ctCorpo')), `painel: pendentes 1, andamento 1 (CT-005 mudado na lista), vigentes 2, vencem em 90 dias 2 (CT-001 em 25 dias, CT-002 em 47), vencidos 0 (${pn})`);
const pill = await p.textContent('#navContratos');
ok(pill === '2', `selo do menu com os vencimentos próximos (${pill})`);
await p.screenshot({ path: out + 'contratos_painel.png' });

// 7) Exportar na pasta dos contratos.
await p.click('#ctExportar'); await p.waitForSelector('#dlg[open]'); await okDlg(); await p.waitForTimeout(500);
const ex = await S(async () => { const f = await (await window.__pastaCt.getFileHandle('Controle de contratos – 16-12-2026.xlsx')).getFile(); const z = await JSZip.loadAsync(await f.arrayBuffer());
  const wb = await z.file('xl/workbook.xml').async('string'); const s2 = await z.file('xl/worksheets/sheet2.xml').async('string');
  return [...wb.matchAll(/<sheet\b[^>]*name="([^"]+)"/g)].map(m => m[1]).join() + (/CPF do sócio/.test(s2) && /Telefone \/ WhatsApp/.test(s2) && /987\.654\.321-00/.test(s2) ? '+cpf' : ''); });
ok(ex === 'Resumo,Contratos,Aditivos,Pendências,Encerramentos+cpf', `planilha de controle gravada na pasta dos contratos, com as colunas CPF, CPF do sócio e Telefone / WhatsApp (${ex})`);
await p.click('#ctExportar'); await p.waitForSelector('#dlg[open]'); await p.uncheck('#dlgCorpo [name="resumo"]'); await okDlg(); await p.waitForTimeout(500);
ok(await S(async () => !!(await window.__pastaCt.getFileHandle('Controle de contratos – 16-12-2026 (2).xlsx'))), 'segunda exportação no mesmo dia não substitui: « (2)»');

// 8) Recarregar: os dados continuam (navegador).
await p.reload(); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
await p.click('[data-ctsub="contratos"]');
await p.waitForSelector('#ctLista tbody tr[data-ctabrir]', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300);
const nRec = await p.$$eval('#ctLista tbody tr[data-ctabrir]', t => t.length); ok(nRec === 5, `depois de recarregar, os 5 contratos continuam (${nRec}; filtros: ${JSON.stringify(await S(() => document.querySelector('[data-ctf="fim"]')?.value))})`);
// 9) 23/12/2026: o navegador às vezes perde o localStorage ao recarregar (máquina sobrecarregada) e a cópia do
// IndexedDB tem de valer. Antes, o selo do menu lia os contratos antes de o IndexedDB abrir e a tela ficava vazia.
await S(() => localStorage.removeItem('rm2.contratos'));
await p.reload(); await p.waitForFunction(() => document.getElementById('stInit').textContent.includes('Pronto'), null, { timeout: 30000 });
await p.click('[data-ctsub="contratos"]');
await p.waitForSelector('#ctLista tbody tr[data-ctabrir]', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300);
const nKV = await p.$$eval('#ctLista tbody tr[data-ctabrir]', t => t.length); ok(nKV === 5, `sem o localStorage, os 5 contratos voltam da cópia do IndexedDB (${nKV})`);
ok(!erros.length, `sem erros de script (${erros.join(' | ') || 'nenhum'})`);
await b.close();
