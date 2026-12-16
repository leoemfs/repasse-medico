# Repasse Médico v3 (alpha)

Aplicação para navegador de computador (Edge), em um único HTML, instalável como aplicativo (PWA), para conferir o repasse médico: relatório do MV (PDF) × laudos do Apolo (xlsx), com base de equivalências TUSS validada e identificação de prestador. Especificação: documentação v1.6 (RN-178 a RN-215). Auditoria e prioridades da 3.0: [`docs/v3.0-auditoria.md`](docs/v3.0-auditoria.md).

Os dois usuários dividem a mesma **pasta raiz na rede** (Fluxo mensal, equivalências TUSS e configuração compartilhada, com mescla e escolha nos conflitos; backups automáticos). Preferências individuais ficam no navegador de cada um.

## Estrutura

| Pasta | Conteúdo |
| --- | --- |
| `src/engine/` | Motor sem interface: leitura do MV, xlsx, Apolo/Power BI, configuração (e mescla da configuração compartilhada), equivalências e títulos do Apolo, conferência, correção de prestador, rodadas, relatórios, modelos de exportação e backup |
| `src/ui/` | Telas (menu com 7 itens desde a alpha.20, ver `docs/como-usar-navegacao.md`): início (painel do dia), conferência (com correção de prestador e histórico de rodadas), equivalências (títulos do Apolo, base, o que mais destrava), não conformidades, fechamento e envio (com as etapas do mês), bases e regras, configurações em categorias, sincronização pela pasta e aviso de versão |
| `src/index.html`, `src/styles.css` | Modelo da página |
| `lib/` | pdf.js 4 (legacy) e JSZip 3.10.1, embutidos em base64 no build |
| `tools/build.mjs` | Gera `dist/Repasse_Medico_v<versão>.html` |
| `publicacao/` | Versões lançadas (`versoes.json`) e ícones do PWA |
| `test/` | `motor.mjs` (motor no Chromium), `e2e.mjs` (ponta a ponta, por file://) `menu.mjs` (navegação), `fluxo.mjs` (fluxo mensal), `nc.mjs` (não conformidades), `competencia.mjs` (competência no topo) e `calendario.mjs` (dias úteis) |
| `docs/` | Especificações, requisitos em levantamento e guias de uso (estrutura das pastas na rede: `como-usar-pastas.md`) |
| `dados/` | Arquivos reais para teste. **Fora do Git** (dados de pacientes) |

## Comandos

```bash
node tools/build.mjs            # gera o HTML final em dist/
node tools/build.mjs --harness  # gera dist/harness.html para test/motor.mjs
node tools/testes.mjs           # monta e roda todos os testes que não precisam de dados/ (o mesmo do GitHub a cada envio)
node test/motor.mjs             # motor com os arquivos de dados/
node test/e2e.mjs               # interface completa com os arquivos de dados/
node test/menu.mjs              # menu recolhível, Ctrl+B e janela estreita (sem modo celular)
node test/fluxo.mjs             # fluxo mensal (com data fixa em 29/10/2026)
node test/nc.mjs                # não conformidades com os arquivos de dados/ (data fixa em 30/10/2026)
node test/competencia.mjs       # competência no topo, encapsulamento, fechar/reabrir (data fixa em 30/10/2026)
node test/decisoes.mjs          # desfazer conflito e memória das decisões por linha
node test/regras.mjs            # regras de repasse em Bases e importação da planilha de controle
node test/fechamento.mjs        # aba Fechamento: valores com aceite, situação, prévia do e-mail e exportação
node test/arquivos.mjs          # arquivos da sessão: genérico na correção, limpar, outra produção
node test/correcao_excel.mjs    # Excel da correção de prestador (aba «Corrigir no MV»)
node test/busca.mjs             # campo de busca no cadastro (NCs)
node test/v3.mjs                # regras da V3 (Curitiba): cálculo, e-mail, fechamento, exportação e HM na conferência
node test/descontos.mjs         # descontos parcelados: parcela automática, alertas, adiar e exportação
node test/aceite_cobertura.mjs  # aceite na Conferência (F11) e cobertura/validação em lote (F15)
node test/fluxo_dados.mjs       # candidatos a NC guardados (F17) e Fluxo ligado aos dados (F14, F13, F16)
node test/compostas.mjs         # regras compostas e por convênio (F5 v2: títulos, palavras, quantidade, exceção por convênio, fusão por %)
node test/prestadores_unidade.mjs # prestadores por unidade (SOL-F35) com a competência 10/2026 real
node test/conferencia_causas.mjs # conferência por causa: o que falta decidir, validar e conferir de novo, Excel (comp. 10/2026 real)
node test/conferencia_lote.mjs  # vários PDFs do mesmo prestador: filtro por unidade e grupo e conferência em lote (comp. 10/2026 real)
node test/pasta_raiz.mjs        # pasta raiz na rede: criar pastas, ler PDFs e planilhas, sincronizar equivalências (SOL-F37/F38)
node test/fluxo_sync.mjs        # Fluxo sincronizado pela pasta da rede com dois usuários e divisão das unidades (SOL-F36), com blocos USG/IMG/Curitiba e fichas de filtro por usuário
# (inclui a divisão em blocos USG, IMG e Curitiba e as fichas de filtro por usuário)
node test/compostas_comp10.mjs  # regras compostas na competência 10/2026 real: simulação × efetividade e cobertura
node test/conciliacao.mjs       # conciliação com o Power BI (F9)
node test/planilhas_guardadas.mjs # planilhas de laudos e do Power BI guardadas por competência
node test/competencia10.mjs     # competência 10/2026 inteira com os arquivos reais (dados/comp_10-2026)
node test/calendario.mjs        # dias úteis, feriados nacionais e marcos (Node puro)
node test/bench_motor.mjs       # desempenho do motor com 27 mil laudos fictícios e assinatura do resultado (precisa do --harness)
node test/consolidacao_v3.mjs   # v3.0: armazenamento, configuração entre dois usuários, backup, títulos do Apolo, exportação
node test/pwa.mjs               # v3.0: site com manifest instalável e aviso de versão nova
node test/excel_conferencia.mjs  # v3.0: Excel da conferência sempre baixa (com ou sem pasta) e nome sem partícula forma par
node test/exames.mjs             # v3.0: exame (USG com Doppler em uma ou duas páginas) e «Dispensar laudo»
node test/mv_varios_repasses.mjs # v3.0: PDF do MV com mais de um repasse (complementar e manual)
node test/contratos.mjs         # contratos de prestadores: vigência, checklist, aditivos, encerramento, painel e importação da planilha antiga
node test/contratos_tela.mjs    # contratos: menu, pasta própria, importar, formulário, incluir da base, painel e exportação
node test/conferencia_oficial.mjs # v3.0: classes do fechamento, abas, filtros, lote, observação, resolvido no MV, reconferência e fechamento
node test/curitiba_real_11-2026.mjs # v3.0: regras de Curitiba com os relatórios reais de 11/2026 (dados/comp_11-2026_curitiba)
node test/v3_curitiba.mjs        # v3.0: regras de Curitiba (HM que nunca é pago, HM Unimed com exame base, TITLE, pacote, médicos por produção)
node test/pdf_ignorado.mjs     # v3.0: PDF de outra produção na pasta: mostra onde está e «Ignorar este arquivo» é lembrado
node test/p0_decisoes.mjs      # v3.0: NC do «Só no laudo» não passa para o lançamento posterior; NC na linha repetida tira só a duplicata
node test/nc_sync.mjs           # v3.0: SOL-F18 — NCs compartilhadas pela pasta da rede (duas pessoas, conflito, exclusão, registro em dobro)
node test/quadro_fechamento.mjs # v3.0: SOL-F19 — quadro por prestador no Fechamento (colunas pelos dados, «Aguardando terceiros», aba no Excel de indicadores)
node test/estrutura_pastas.mjs  # v3.0: estrutura padronizada (01 - Sistema, um ano por pasta, 12 competências), leitura da nova e da antiga, nada sobrescrito
node test/planilha_unidade.mjs   # v3.0: Excel único da unidade × grupo (IMG/USG/Curitiba), gravado em «09 - Planilhas de repasse conferidos»
node test/hm_fora_v3.mjs         # v3.0: HM fora da V3 nunca compõe o repasse e é notificado para exclusão (todos os grupos de HM)
node test/eq_uso.mjs             # v3.0: SOL-F50 — uso das equivalências nas conferências (resumos pela pasta, retenção, impacto, Excel)
node test/ordem_conferencia.mjs   # v3.0: ordem da tabela da Conferência (paciente A→Z, títulos clicáveis, Excel na mesma ordem)
node test/mesma_paciente.mjs      # v3.0: pareamento — a mesma paciente na mesma data vem antes de um nome apenas semelhante (caso real 25/11)
node test/nome_grafia.mjs         # v3.0: nomes com grafia diferente (Y/I, letra dobrada) formam par «nome apenas semelhante»
node test/f41_conferencia.mjs   # v3.0: SOL-F41 — filtros por título, médico, intervalo de datas e observação; lote de dispensa e observação; observação no Excel, aceite, NC e retenção
node test/p3_regras_config.mjs # v3.0: modalidade por grupo e HM da V3 configuráveis em Bases e regras; texto de privacidade
node test/p1_otimizacoes.mjs   # v3.0: reconferir em um clique, Excel só do filtrado, candidatos a NC no escopo e retenção/leitura das rodadas por competência
node test/ponta_a_ponta_ficticio.mjs # v3.0: Início → conferência → decisões → NCs → aceite → correção → fechamento → Excel, com arquivos fictícios
node test/pasta_por_aba.mjs    # v3.0: «Sincronizar pasta» por aba, Correção de prestador sem subpastas (unidade pelo nome) e avisos do Fechamento recolhíveis
node test/retrospectiva.mjs    # v3.0: SOL-F20 — Retrospectiva (PDCA) no Fluxo mensal: lead time, rodadas até o aceite, terceiros, NCs com reincidência, antecedência, comparação entre meses, melhorias e backlog
node test/roteiro.mjs          # v3.0: SOL-F51 — roteiro da conferência por relatório (passo lido de PDF, rodadas, decisões, aceite e e-mail; Node puro)
node test/bench_pior_caso.mjs  # desempenho: 3.000 linhas × 30 mil laudos com homônimos; resultado idêntico (assinatura) e limite de tempo (precisa do --harness)
node test/usg_mesmo_dia.mjs      # v3.0: vários USG do mesmo paciente no mesmo dia — o título do laudo desempata (dados fictícios)
node test/exames_repetidos.mjs   # v3.0: dois exames compostos iguais no dia e regra composta certa para o «mesmo estudo»
node test/eq_tela.mjs            # v3.0: Equivalências simplificadas — contadores, «Arquivos ▾», Relações | Regras, edição na linha e lote
node test/cadastro_usg.mjs       # v3.0: cadastro de USG pela planilha de controle — faixa 42%, migração das faixas, residente que muda de faixa e % por unidade
node test/descontos_variaveis.mjs # v3.0: SOL-F49 — descontos que mudam todo mês (a conferir, lançar, sem desconto, corrigir) e lembrete do reajuste anual
```

## Publicação (GitHub Pages)

A ferramenta fica em **https://leoemfs.github.io/repasse-medico/**, sempre na última versão lançada. Ela roda inteira no navegador: o site só entrega a página, e os arquivos de pacientes nunca saem do computador.

- **Lançar uma versão:** subir `MOTOR_VERSAO`, gerar o `dist/`, commitar e acrescentar a versão no topo de `publicacao/versoes.json` (versão, commit e data). Enviar isso à `main` dispara `.github/workflows/pages.yml`, que monta o site com `tools/site-pages.mjs`.
- Commits que não mexem em `publicacao/versoes.json` não mudam o site, e versões em teste não aparecem nele.
- **Versões anteriores:** https://leoemfs.github.io/repasse-medico/versoes/ lista as da linha 2.1.0-alpha e 3.x, para baixar e abrir do computador.
- **Instalar (PWA):** no Edge, «…» → Aplicativos → «Instalar este site como aplicativo». O site publica `manifest.webmanifest`, os ícones e `versao.json`; a ferramenta avisa quando há versão nova («Atualizar agora»). Não há service worker: nenhuma versão antiga fica presa em cache.
- **Dados:** o navegador guarda os dados separados por endereço (localStorage com espelho no IndexedDB). Para passar do arquivo local para o site, use Configurações → Backup e dados → «Baixar backup» no arquivo e «Restaurar de um arquivo…» no site.

## Regras de desenvolvimento

1. Regra de negócio só em `src/engine/`; as telas apenas chamam o motor.
2. Toda mudança começa como solicitação com critério de aceite; o teste entra junto.
3. Uma versão por vez; `MOTOR_VERSAO` em `src/engine/00-util.js` sobe a cada entrega.
4. Antes de entregar: `node tools/testes.mjs` sem falhas (o GitHub roda o mesmo a cada envio, em «Testes»), `motor.mjs` e `e2e.mjs` sem erros com os arquivos de `dados/`, Excels reabertos e totais reconciliados.
5. Uma tela chama os complementos dela explicitamente (ex.: `RENDER.inicio` chama `complementoInicioPastaRaiz`). Nenhum arquivo redefine função de outro. A sincronização com a pasta (Fluxo, Equivalências e Configuração) é orquestrada em `src/ui/29c-sincronizacao.js`: toda gravação (`salvarCfg`, `salvarEq`, `salvarFluxo`) chama `agendarSincronizacao`.
