# R5-04a: fila por aba no aparelho. Ameaças e tabela de casos

Tabela e ameaças escritas pelo Rafa antes de programar. **Não validadas pelo Léo antes** (a correção veio prescrita
no achado dele; a revisão dele é depois, sobre o commit).

## O que passa a ficar no aparelho

| Chave | Conteúdo | Dado novo em repouso? | Prazo |
|---|---|---|---|
| `real:pend:<aba>` | `uid`, `at`, `pend`, documentos de `pend` | não: é um subconjunto do que `real:v1` já guarda com sessão | some ao enviar; botão Sair apaga; por fora, 30 dias |
| `real:saiu` | `uid`, `t` | sim, pequeno: o id da conta e a hora da última saída pelo botão, sem dado financeiro | até a próxima saída pelo botão |

## Ameaças olhadas

| Ameaça | Resposta |
|---|---|
| Fila de uma conta ser enviada para outra | `tabCopies` descarta `uid` diferente antes de ler o conteúdo; teste "de outra conta" |
| Conteúdo forjado na chave (HTML, `__proto__`, tipo errado) | só id de documento do Real; corpo passa pelo mesmo conferente da conta (`vet` → `conferirDoc`); teste de entrada hostil, 18 formas |
| Dado que sobra depois do botão Sair | `wipeLocal` apaga `real:v1` e todas as `real:pend:*`; aba que acorda depois lê `real:saiu` e apaga (S9) |
| Prazo de 30 dias renovado por adoção | a fila adotada herda a data mais antiga (`PEND_AT`) |
| Relógio do aparelho atrasado | data no futuro vale "agora": a espera recomeça (mesma regra de `waitingCopy`; ver achado do relógio) |
| Adotar a fila de uma aba que ainda está aberta | sem perda: as duas enviam a mesma mescla por item (`mergeDoc`); teste de invariante |
| Apagar a fila da outra aba antes de gravar a própria | `adoptTabs` grava a própria chave primeiro e só apaga a outra se a gravação deu certo |
| Resposta forjada no canal entre abas | só um número, com teto (R5-04b); não esconde fila gravada no aparelho |
| `real:saiu` forjada por código no mesmo endereço | pior efeito: a aba apaga a cópia local numa saída por fora (perde o não enviado); quem roda código no endereço já lê e apaga tudo |

## Casos (roteiro `scripts/abas-saida.cjs`, abas de verdade)

| Caso | Situação | Esperado |
|---|---|---|
| S2 | B surda com o 97; A volta ao foco; Sair em A | aviso aparece; "Ficar" e rede de volta: 97 na conta |
| S2b | igual, B fechada depois de A adotar | A envia o 97 |
| S7 | resposta forjada n = 1e308 (R5-04b) | "Há 500 alterações", nunca Infinity |
| S8 | aviso aberto em A (96); B lança o 97; "Sair mesmo assim" | aviso refeito; segundo toque sai; nada no aparelho |
| S9 | B surda; "Sair mesmo assim" em A; B acorda 17 s depois | nenhuma cópia nem fila; só a marca (conta e hora) |
| S10 | B lança o 97 e é fechada; A volta ao foco; rede volta | 97 na conta |
| S10b | as duas fecham; aba nova abre | 97 na conta |
| S11 | saída por fora com o 97 por enviar | entrada avisa; mesma conta volta: 97 na conta |

Não verificado: aba congelada de verdade (celular, segundo plano); navegador sem BroadcastChannel; aparelho sem espaço.
