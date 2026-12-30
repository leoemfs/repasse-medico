# Repasse Médico dentro do Flow — documento para a TI

> Registrado em 30/12/2026, a pedido do Leonardo. **Plano futuro: nada disto foi construído.** O que está em «Como é hoje» foi conferido no código; o que está em «Proposta» depende da TI e do Flow, que não foi analisado aqui.

**Objetivo:** abrir a ferramenta por dentro do Flow, o sistema da empresa, com o login do Flow e os dados em um backend nos servidores da empresa, sem depender do GitHub para funcionar.

O mesmo plano vale para três ferramentas **independentes** (Central do Faturamento, Repasse Médico e Contas a Pagar). Cada uma tem o seu documento e pode entrar no Flow em momento diferente.

## Como é hoje
- Só front-end: um HTML único de cerca de 4 MB, montado por `node tools/build.mjs` a partir de `src/` e `lib/` (pdf.js 4 e JSZip 3.10.1 vão dentro). O site publicado é montado por `node tools/site-pages.mjs`, que acrescenta `manifest.webmanifest`, `icones/` e `versao.json`. O Node só é usado para montar.
- Entrada: relatórios do MV (PDF), laudos do Apolo e planilhas do Power BI. Saída: Excel, prévia de e-mail e backup em JSON.
- **Dois usuários** dividem dados por uma pasta da rede (File System Access API). O «operador» é um nome escolhido, sem login.

### Onde ficam os dados
| Onde | Conteúdo |
|---|---|
| `localStorage` com cópia no IndexedDB `repasse-medico-kv` (chaves `rm2.*`) | Configuração, equivalências, fluxo, não conformidades, competências e preferências |
| IndexedDB `repasse-medico-v2` | `rodadas` (conferências, sem nome de paciente) e `arquivos` (planilhas de laudos e do Power BI já lidas, por competência, sem CPF; as de laudos têm nome de paciente) |
| IndexedDB `repasse-medico-sync` | Autorização de acesso às pastas |
| Pasta da rede, `01 - Sistema` | `equivalencias.json`, `configuracao.json`, fluxo por competência e backups |
| Pasta da rede, outras bases | `nao_conformidades.json`, `conferencias_compartilhadas.json`, `uso_equivalencias.json` |
| Pasta própria de contratos | `Controle de contratos.json` (prestadores, contratos, aditivos e encerramentos) |

A estrutura das pastas está em `como-usar-pastas.md`.

### Onde trocar para o backend
- `src/engine/` são regras puras, sem tela e sem gravação: **não muda**.
- `src/ui/00-base.js` concentra a gravação local (`lerLocal`, `gravarLocal`, `apagarLocal` e as funções `db*` das rodadas).
- `src/ui/27s-sync-nucleo.js` é o núcleo das cinco bases compartilhadas: hoje lê e grava um arquivo na pasta, com mescla de três vias e escolha nos conflitos (regras em `padrao-sincronizacao.md`). Com backend, o arquivo vira uma chamada à API e a mescla continua valendo.
- Os contratos têm gravação própria, em `src/ui/57-contratos.js`.
- Na primeira etapa da fase 2, cada arquivo compartilhado pode virar **um documento com versão** no banco. É a troca menor; dividir em registros fica para depois.
- Os PDFs e Excel podem continuar na pasta da rede.
- Perfis a definir: quem confere, quem fecha a competência e quem vê contratos.

## Proposta: três fases
| Fase | O que muda | O que a TI faz | O que muda no app |
|---|---|---|---|
| **1. Hospedar** | O app abre em um endereço interno, por um item de menu do Flow. Os dados continuam onde estão hoje | Publica os arquivos estáticos com https e coloca o acesso atrás do login do Flow | Nada ou quase nada |
| **2. Backend** | Os dados saem do navegador e vão para o banco da empresa; todos veem o mesmo, na hora | API, banco, perfis, backup | Troca só a camada que grava e lê; telas e regras ficam |
| **3. Integração** | O app busca direto do MV o que hoje vem de arquivo | Consultas ou serviço de leitura do MV | Importação automática no lugar do arquivo |

Cada fase funciona sozinha. Recomendação: começar pela 1 e só passar à 2 com o login do Flow definido.

## Fase 1: requisitos do servidor
- Servidor de arquivos estáticos (IIS, Nginx, Apache ou o próprio Flow). Não precisa de Node, PHP ou banco.
- **https com certificado aceito pelos computadores da empresa.** Em http comum (fora de `localhost`) o navegador desliga recursos que o app usa ou vai usar: instalação como aplicativo, abertura sem internet e acesso a pastas.
- Tipos de arquivo: `.html` text/html, `.js` e `.mjs` text/javascript, `.webmanifest` application/manifest+json, todos em UTF-8. O IIS costuma não conhecer `.mjs` e `.webmanifest`: cadastrar.
- `index.html`, `sw.js` e `versao.json` (quando existirem) com `Cache-Control: no-cache`, para a versão nova chegar.
- Cada ferramenta em uma pasta própria (ex.: `/apps/repasse-medico/`). Os caminhos do app são relativos; não precisa de regra de reescrita.
- Navegador: Edge ou Chrome atualizado. O app não chama nenhum endereço externo; o servidor pode ficar sem saída para a internet.
- **Abrir em aba própria ou no mesmo endereço do Flow.** Dentro de um quadro (iframe) de outro endereço, o navegador bloqueia a escolha de pastas e separa os dados guardados.
- Se houver política de segurança (CSP): o código e o estilo estão dentro do HTML e o pdf.js roda a partir de `blob:`; a política precisa permitir `'unsafe-inline'` (ou hash) em script e estilo e `blob:` em `script-src` e `worker-src`. Não liberar endereços externos.
- **O endereço definitivo deve ser decidido antes.** O navegador guarda os dados por endereço: ao mudar, cada pessoa faz backup no antigo e restaura no novo.

## Fase 2: backend (ponto de partida para a TI)
Pode ser feito na tecnologia que o Flow já usa. O app precisa de poucas operações, em JSON:

| Operação | Para quê |
|---|---|
| `GET /api/repasse-medico/eu` | Usuário do Flow, perfil e unidades permitidas |
| `GET /api/repasse-medico/{base}?desde=N` | Ler uma base inteira ou só o que mudou depois da versão N |
| `POST /api/repasse-medico/lote` | Gravar ou excluir vários registros de uma vez, **em uma transação** (tudo ou nada) |
| `GET /api/repasse-medico/{base}/{chave}/historico` | Quem mudou, quando, antes e depois |

Regras que o app espera:
- **Controle de versão por registro.** Cada gravação informa a versão que leu; se outra pessoa mudou no meio, a API responde 409 com a versão atual e o app deixa escolher. Nunca sobrescrever em silêncio.
- **O usuário vem do login do Flow**, nunca de um nome digitado. Permissão conferida no servidor, em toda chamada.
- Exclusão lógica (marcar como excluído) e histórico que não pode ser editado.
- Datas em `AAAA-MM-DD`, competência em `AAAA-MM`, valores decimais (nunca texto).

Banco, para começar simples e sem prender o app a um banco específico:
```
registro  (app, base, chave, conteudo_json, versao, excluido, atualizado_por, atualizado_em)   chave única: app + base + chave
historico (id, app, base, chave, acao, antes_json, depois_json, usuario, data_hora)
acesso    (usuario_flow, app, perfil, unidade)
```
Bases que precisarem de relatório ou consulta pesada podem virar tabelas próprias depois.

## Segurança e LGPD
- **Tem dado sensível:** as não conformidades guardam nome e identificação de atendimento do paciente (apagados depois do prazo de retenção, padrão de 60 dias), as planilhas de laudos guardadas por competência no navegador também têm nome de paciente, e os contratos guardam dados de prestadores (CRM, CNPJ, e-mail). O backend precisa manter a retenção automática, também no histórico e nos backups, restringir por perfil e ter aval do responsável por LGPD. O CPF de paciente nunca é lido, e deve continuar assim.
- Só rede interna ou VPN, https, backup diário com teste de restauração e registro de acesso.
- Separar homologação e produção. Testar com dados fictícios.
- Os repositórios no GitHub são **públicos**: têm só código e documentação. Endereços internos, senhas, chaves e dados reais ficam com a TI, fora deles. Com a hospedagem na empresa, avaliar deixar os repositórios privados ou levar o código para o servidor de código da empresa.

## Migração
1. Cada pessoa exporta o backup no endereço antigo.
2. No backup, marcar também as não conformidades e as rodadas, que são opcionais. Na fase 1, restaurar o backup em Configurações e indicar a pasta raiz de novo. Na fase 2, a TI importa os `.json` da pasta da rede, que são a versão em comum, e as `rodadas` do backup. O controle de contratos é um arquivo à parte e não vai no backup: importar também.
3. Conferir as quantidades e totais dos dois lados antes de liberar.
4. Deixar o endereço antigo só com um aviso do endereço novo.

## Atualização de versão
Hoje a versão nova sai por `publicacao/versoes.json` e o app avisa pelo `versao.json`; manter esse arquivo no servidor interno. Sugestão: publicar primeiro em homologação, o Leonardo confere, a TI copia para produção e guarda a versão anterior para poder voltar.

## O que a TI precisa responder
- O Flow é feito em quê, e como ele abre outro sistema: item de menu, aba nova ou quadro (iframe)?
- Como o app recebe o usuário logado (sessão, token, AD/SSO)? O Flow já tem perfis e unidades por usuário?
- Qual servidor, banco e endereço interno? Já existe certificado?
- Quem publica versões novas, e como: cópia de pasta ou processo automático?
- O acesso é só na rede interna ou também por VPN?
- Qual a política de backup, retenção e registro de acesso?
- Na fase 3: dá para ler o MV por consulta ou serviço, e quem autoriza?

## Regra para o que for construído daqui em diante
- Não escrever o endereço do site fixo no código.
- Manter gravação e leitura em um lugar só do código, para trocar pelo backend sem mexer nas telas.
- Todo registro novo com chave estável, quem mudou e quando.
