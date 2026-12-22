# Rafa, rodada 5: R5-04 e R5-05 (anexo do relato)

## R5-04 (`2382e06`)

**Causa.** `logout` (web/src/app.js) só olhava a fila da própria aba (`dirty`). Aba sem pendência chamava `signOut()` direto; a outra aba recebia a saída marcada como "veio do botão" (canal `real:saida`, rodada 4) e apagava a cópia sem guardar a pendência dela. Resultado: lançamento sumia sem aviso.

**Correção.** Antes de sair, a aba do botão (1) lê `pend` de `real:v1` antes de regravar e (2) pergunta às outras abas pelo canal `real:saida` (`pergunta` / `resposta`, espera de 400 ms). A decisão é a função pura `pendingElsewhere` (web/src/logic.js). Havendo pendência fora, aparece "Sair sem enviar?" com o texto "Há uma alteração em outra aba do Real que ainda não foi para a conta. Sair apaga a cópia deste aparelho: o que não foi enviado se perde." e a linha "Sair aqui também sai da outra aba."

**Prova.** `entregas/rodada-5/backend/R5-04-troca-de-conta.txt`: com o app.js do commit pai o roteiro novo falha no caso 18b (o aviso não aparece); com a correção, `ok: troca de conta`. Captura: `r5-04-sair-com-pendencia-em-outra-aba-pc.png` (abri 1 de 1; só PC, tema claro). Tabela de casos: `R5-04-casos.md`.

**Mesma causa em outros lugares (Real).** Procurei por tudo que apaga `real:v1` ou a fila sem perguntar: `logoutgo` (depois do aviso), `waitdrop` (pede confirmação), `loadLocal` (cópia de outra conta ou vencida: regra da rodada 4), `leave(byButton)` (só depois do aviso). Só o `logout` tinha o defeito.

**Vizinhos.**

| App | Situação | arquivo:linha | Correção de uma linha |
| --- | --- | --- | --- |
| Aranda | mesma causa, **não corrigida**; lido, não executado com duas abas | `treinos/web/src/App.jsx:165-170`; `treinos/web/src/data/local-db.js:179` | `logout` conta só `outbox.length` desta aba e chama `wipeLocal()`; antes de apagar, perguntar às outras abas (BroadcastChannel) ou reler a fila gravada no aparelho |
| Manga | não se aplica como perda: a outra aba recebe a saída "por fora" e guarda a pendência à espera da conta (`leave(false)`); não há aviso na hora. Lido, não executado | `manga/web/src/app.js:437-440` e `:530` | se quiser o aviso também lá: mesma pergunta entre abas antes do `signOut()` |

## R5-05 (`cea93ed`)

**O que mudou.** `maskDocs` (web/src/extrato.js) passou a esconder: CPF com espaço ou barra; CNPJ numérico com espaço; CNPJ com letras (com barra ou tudo junto); e-mail em qualquer linha; telefone com DDD depois de PIX. `personTransfer` trata como pessoa a linha com e-mail ou com CPF nos formatos novos (não ensina grupo nem fixa).

**Campos e o que cada um recusa (entrada hostil).** A única entrada é a descrição da linha do extrato. Tipo errado vira texto; HTML passa intacto (quem escapa é a tela) com o documento dentro dele mascarado; texto de 200 mil caracteres em sete formas ruins roda em menos de 5 s (teste).

**Lista de casos.** `web/src/extrato-mascara.test.js`: 30 que mascaram, 24 que não podem ser mascarados (valor, data, pedido), 8 limites declarados, 4 que mascara a mais. README, seção "Anotação do extrato".

**Diferente da ordem.** E-mail é mascarado em qualquer linha, não só depois de PIX (não colide com valor, data nem pedido). Telefone só depois de PIX, como pedido.

## Não verifiquei

- R5-04 no celular e no tablet, no tema escuro, e em Safari e Firefox (o roteiro roda Chromium, 1280 px).
- R5-04 com aba congelada de verdade pelo navegador (simulei com atraso de 1,5 s no canal).
- R5-04 nos vizinhos em execução.
- R5-05 com extrato real de banco: todos os exemplos são inventados por mim; não sei como cada banco escreve telefone e e-mail na linha do PIX.
- `conferir-tela.cjs` e `tres-apps.cjs` não foram rodados de novo sobre estes commits.
