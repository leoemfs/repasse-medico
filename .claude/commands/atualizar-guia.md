---
description: Atualiza o Guia de uso (aba de ajuda do app) com o que mudou nas telas, configurações e funções
argument-hint: "[o que mudou, opcional]"
---
Atualize o **Guia de uso** do app com as mudanças: $ARGUMENTS
(se vier vazio, use o que mudou neste ramo: `git diff origin/main --stat -- src/` e as notas do PR).

O guia é só texto, num arquivo: `src/ui/90-guia-conteudo.js` (a tela, `src/ui/91-guia.js`, não precisa mudar).

1. Liste, em silêncio, o que mudou para o usuário: aba, subaba, botão, nome de tela, configuração, passo do mês, situação ou cor nova, e o que saiu. Mudança só no motor que não muda o que a pessoa vê ou faz não entra.
2. Ache a seção certa pelo `id` (uma por item do menu, mais «Comece aqui», «Glossário» e «Perguntas frequentes») e edite só os campos afetados: `passos`, `subabas`, `significados`, `cuidados`, `perguntas`. Aba nova no menu ganha seção nova no grupo certo.
3. Escreva como no resto do guia: português simples, frases curtas, o nome do botão entre «», o nome da tela em **negrito**. Nada de nome de função, arquivo ou variável.
4. Suba `GUIA_ATUALIZADO_EM` para a versão deste PR (`MOTOR_VERSAO`).
5. Rode `node tools/testes.mjs guia` (confere se toda aba e subaba do código está no guia).
6. Responda em uma linha o que foi atualizado no guia.
