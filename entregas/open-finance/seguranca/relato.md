# OF-R1: revisão de segurança das correções do Open Finance e das ordens R5-04 e R5-07 (Léo, 22/12/2026)

**Veredito: nenhuma correção reprovada, nenhum bloqueio novo para avaliar a demonstração. Antes de ligar o banco de verdade, três ordens novas (OF-S01 a OF-S03); a OF-S03 mexe em dado pessoal de terceiros.** R5-04a, R5-04b e R5-07d: aprovadas, os dois itens que seguravam o bloqueio por falta da minha revisão caem (itens 1 e 2 do quadro). O item 3 (duas abas no Manga e no Aranda) continua aberto.

**Dado pessoal, com número:** um CPF de terceiro escrito com um caractere invisível fora da lista de 22 da OF-C15 sai da função SEM máscara. São 4.184 caracteres em 21 faixas (medido), mais dígitos de largura inteira e o hífen U+2011. Precisa que o texto do banco traga o caractere; não vi isso em banco de verdade.

Antes de escrever: rodei `npm test` (234 testes, 232 passam, 0 falham, 2 pendentes) e os roteiros `abas-saida.cjs` e `troca-de-conta.cjs` sobre uma cópia limpa do commit `f1b7c80`. Não li resultado gravado: rodei.

Código conferido: Real `f1b7c80` (o branch andou de `864c4e3` para `f1b7c80` enquanto eu revisava; `supabase/` não mudou nesse intervalo). Manga `d39f9a1`. Tudo com dados fictícios, Pluggy e Supabase de mentira.

## 1. Veredito por id

| Id | Veredito | Prova | Observação |
|---|---|---|---|
| OF-C05 | aprovada com ressalva | leitura de `web/src/app.js:1269-1271` | A tela diz "não guarda número de conta ou de agência". Vale para os campos próprios; se o banco escrever agência e conta no texto, fica (OF-S02) |
| OF-C05b | aprovada | `troca-de-conta.cjs` saída 0 (confere `real:of-visto` nas três saídas) | |
| OF-C06 | aprovada | os três testes OF-C06 passam no `npm test` | Não medi o tempo de novo; li `backend/correcoes/desempenho.txt` |
| OF-C07 | aprovada | testes OF-C07; leitura de `nucleo.js` | Resposta traz só nomes de segredo. O prefixo do segredo escrito em pedaços dribla a busca por segredo: a busca deve procurar prefixo seguido de valor (a minha procura; zero resultado) |
| OF-C08, C09, C12, C14 | nada a opor | leitura | Sem superfície de segurança; são da Bia e do Theus |
| OF-C10 | aprovada | teste "conexão vencida não é lida" | Vencido nunca vira "não houve gasto" |
| OF-C11 | aprovada com ressalva | leitura de `of.js` (`apagadoPeloDono`) | Do lançamento que o dono apagou ficam id, data, valor e a descrição mascarada (até 80) por 400 dias: OF-S06 |
| OF-C13 | aprovada | teste "recusado é dito com data e valor, nunca com a descrição" | |
| OF-C15 | aprovada com ressalva | `sonda-invisiveis.mjs`, saída 1 | Os 22 caracteres da lista saem. A família é maior: OF-S03 |
| OF-C16 | aprovada com ressalva | `sonda-porta.mjs` P1 a P7 | A segunda chave não abre nada (P2, P7). Efeito lateral: OF-S01. O formato da recusa do Supabase continua hipótese |
| OF-C17 | aprovada | teste OF-C17; P11 | |
| OF-C18 (tabela do Rafa) | validada com correção | `casos-leo.json` | A matriz de 10 pedidos e os 5 vazamentos estão certos. Faltavam 3 famílias: P1, C1 a C4, I1 e I2 |
| R5-04a | aprovada | `abas-saida.cjs` 8 de 8; `R5-04a-sonda-leo.cjs` saída 0 | O caso que eu tinha reprovado (aba que não responde em 0,4 s) agora avisa (S2) e a aba fechada não perde (S10). Limite medido: OF-S04 |
| R5-04b | aprovada | S7 ("Há 500 alterações"); leitura de `pendingElsewhere` | |
| R5-07d (Manga) | aprovada | casos 1 a 4, quatro saídas 0 | Os casos 3 e 4 rodaram pela primeira vez |

Resposta à pergunta 1 do Kaká (cópia à espera de 253 para 511 caracteres): sim, é a pendência guardada duas vezes. Depois da saída por fora ficam `real:v1` enxuta (307 caracteres no meu caso) e `real:pend:<aba>` (298), as duas com o mesmo lançamento. Não é dado novo, as duas têm dono e prazo de 30 dias, e o botão Sair apaga as duas (S9). Não pede correção.

## 2. Achados

| Id | Gravidade | Onde | Cenário (testado) | Correção sugerida | Dono |
|---|---|---|---|---|---|
| OF-S03 | média | `mascara.js:80` (as duas cópias), `of.js:38`, `extrato.js:88` e `116` | `PIX ENVIADO 123.456<U+034F>.789-00 FULANO` sai com o CPF fictício à vista, e o validador do app aceita. 21 faixas, 4.184 caracteres; também dígitos de largura inteira e U+2011 | NFKC e tirar a família inteira antes da máscara; validador recusa a mesma família | Rafa |
| OF-S02 | baixa | `nucleo.js:106` | Sem `description`, a função manda `descriptionRaw` (fora do contrato): "TED 0001 98765-4 BELTRANO DE TAL" chega inteiro. `description` que não é texto vira "[object Object]" | Só `description`, só texto; ou pôr o texto bruto no contrato e na frase da tela | Rafa; Theus na frase |
| OF-S01 | baixa | `nucleo.js`, conferência da sessão | Sessão inválida + `apikey` inventada recebe 503 "configuração do servidor" em vez de 401. Não abre nada; manda o dono procurar defeito onde não há e deixa quem não tem sessão provocar duas conferências por pedido | Refazer só quando a primeira recusa fala da chave | Rafa |
| OF-S04 | baixa | `app.js`, `tabCache` | Aparelho sem espaço para `real:pend:<aba>`: a aba lança sem rede e é fechada; o lançamento de 97 some sem aviso (L3). É o defeito antigo, que sobra quando a chave nova não grava | Avisar "sem espaço neste aparelho: não feche antes de enviar", ou registrar o limite no README | Rafa; Claudia decide |
| OF-S05 | baixa | `OPEN-FINANCE.md`, "No aparelho: nada da Pluggy" | A frase é falsa: o documento `of` (fila com descrição e valor) fica em `real:v1` com sessão, e na cópia à espera por até 30 dias se estava por enviar | A OF-R5 já tira a frase; o texto novo precisa dizer isso | Rafa |
| OF-S06 | baixa (guardar menos) | `of.js`, `apagadoPeloDono` | Por leitura, sem teste: o dono apaga um lançamento do banco e a descrição dele (com nome de quem recebeu o Pix, se houver) continua guardada na conta por 400 dias, sem aparecer. Para o banco não trazer de volta basta o id | Guardar só id, data e valor no tipo `ap`, se nenhuma tela usar o texto (suposição, confirme antes) | Rafa; Claudia decide |

Varredura (um achado, uma busca): `semInvisivel|INVISIVEL` no Real, 6 ocorrências, todas na tabela acima; no Aranda e no Manga, zero (não mascaram texto de banco). `descriptionRaw`: só `nucleo.js:106` e dois testes.

Busca de segredo nos arquivos versionados (`pluggy_sk_` + valor, token `eyJ…`, `sb_secret_`, `service_role`): zero. No histórico, um valor de teste que se declara fictício.

## 3. O que não verifiquei

- Pluggy e Supabase de verdade; `index.ts` nunca rodou; o formato da recusa de chave do Supabase (OF-C16) é suposição.
- A tela contra texto hostil: só por leitura (`esc` em todo texto do banco que achei); não abri as folhas de contato.
- Aranda nesta rodada; R5-02a, R5-02b, R5-05a, R5-05b e R5-07e (item 7 do quadro) não estavam na ordem.
- Aba congelada em navegador de verdade (só simulação).
- No caso 4 do Manga, o envio chega perto de 4 s depois de a rede voltar; o roteiro espera a fila esvaziar (até 15 s). Não medi por quê.

## 4. Roteiro de 5 minutos para o dono (depois de publicar a função; sem colar valor nenhum em conversa)

1. No app, com a sua conta: abrir "Do banco". Esperado: a situação da conexão, sem erro.
2. Sair e entrar com uma segunda conta de teste: abrir "Do banco". Esperado: "Esta conta não tem banco ligado."
3. No painel do Supabase, em Edge Functions, pluggy, Logs: cada linha tem só rota, código e contagens. Se aparecer descrição, valor, token ou chave, parar e avisar a Claudia.
4. No navegador sem sessão, abrir o endereço da função. Esperado: "Só aceito POST."
5. Escolher um Pix da semana no app do banco e comparar com o Real: o CPF aparece como asteriscos e o nome fica.

Sobre o nome de terceiros guardado e a Pluggy guardando os dados do lado dela: é assunto de LGPD, a decisão passa pelo encarregado de privacidade. Eu não dou parecer jurídico.

## 5. Além do pedido

Os casos 3 e 4 do Manga viraram roteiro versionado (`R5-07d-casos-3-e-4.cjs`), e a família de invisíveis virou uma sonda que lista as faixas sozinha: quem corrigir a OF-S03 tem o critério de pronto num comando.

## 6. Arquivos (todos nesta pasta)

`sonda-porta.mjs`, `sonda-invisiveis.mjs`, `R5-04a-sonda-leo.cjs`, `R5-07d-casos-3-e-4.cjs`, `casos-leo.json`, e as saídas `sonda-porta-f1b7c80.txt`, `sonda-invisiveis-f1b7c80.txt`, `R5-04a-saida-f1b7c80.txt`, `R5-07d-saida-manga-d39f9a1.txt`.

Processos: abri três servidores locais (Real nas portas 4873 e 4875, Manga na 4874) e encerrei os três.
