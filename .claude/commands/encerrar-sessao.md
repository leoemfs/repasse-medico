---
description: Confere se esta sessão já pode ser excluída (tudo enviado, PR mesclado, nada pendente)
---
Confira se **esta sessão já pode ser excluída** e responda em no máximo 6 linhas.

Verifique, sem rodar testes:
1. `git status`: nada sem commit (arquivos em `dados/` não contam: ficam fora do Git de propósito).
2. `git fetch origin` e o branch desta sessão está contido na `main` (`git merge-base --is-ancestor HEAD origin/main`) — ou seja, o PR foi mesclado.
3. Não há PR aberto deste branch (`gh api "repos/{owner}/{repo}/pulls?state=open&head={owner}:{branch}"`).
4. Publicação: se a mudança tinha versão nova, o workflow de publicação da `main` terminou com sucesso.
5. Nada combinado nesta conversa ficou sem registro: pendências e decisões em aberto estão em `docs/proximas-funcoes.md` (se não estiverem, registre num PR só de documentação e mescle antes de responder).

Responda:
- **«Excluir sessão atual «<nome da sessão>»: sem PR aberto, merges concluídos, nada pendente.»** + uma linha do que ficou entregue (versão e PR); ou
- **«Ainda não:»** + o que falta, e a ação para resolver (ex.: «mesclar o PR …», «enviar 1 commit»).
Lembre que os arquivos anexados (PDFs, planilhas) somem com a sessão: numa sessão nova, anexar de novo.
