# Anexo do relatório do Open Finance (Claudia, 22/12/2026)

Tudo com dados fictícios. Código conferido: `071a81e` (branch `open-finance`).

## 1. O que eu rodei (comando e saída)

| Comando | Saída |
|---|---|
| `npm test` | `# tests 222  # pass 221  # fail 0  # todo 1` (o pendente é a anomalia da fixa, D4) |
| `npm run build` | `✓ built in 927ms` (61 módulos) |
| `node scripts/medir-of.mjs` | `2027-01: recebidos 50, entraram sozinhos 31 (62%), fila 19 (38%), respostas 21` e `2027-02: recebidos 53, sozinhos 43 (81%), fila 10 (19%), respostas 10`; em reais, recebido = sozinho + fila nos dois meses |
| `node entregas/open-finance/qa/reproduzir.cjs 4997` | `reproduzir: 0 de 8 casos com defeito; código conferido: 071a81e`; sem erro de console. Gravado em `entregas/open-finance/qa/reproduzir-071a81e.txt` |
| `node scripts/conferir-of.cjs 4997` | `conferir-of: passou`, `código conferido: 071a81e`, 132 capturas. Gravado em `entregas/open-finance/frontend/conferir-of.txt` |
| `node scripts/troca-de-conta.cjs 4997`, 6 vezes | 6 saídas 0 |
| `git ls-files \| grep -i "\.env"` | só `web/.env`, que já existia em `inicio` e não mudou neste branch: 4 variáveis `VITE_` públicas, nenhuma da Pluggy |
| busca por `pluggy_sk_` seguido de valor e por token `eyJ...` nos arquivos versionados | nenhum resultado |
| `pgrep -af vite` no fim | só 794 (porta 4741) e 9209 (porta 4742), de outras frentes. Encerrei o meu (porta 4997) |

Não rodei: `conferir-tela.cjs`, `valor-pago-manga.cjs`, `sync-dois-aparelhos.cjs`, `abre-sem-rede.cjs`, `csp-hash`, `tres-apps.cjs`. Li o resultado gravado dos dois primeiros. Não refiz mutações nem as sondas do Léo.

Capturas: abri `contato-cel.jpg` e `contato-pc.jpg` (22 cenas x 2 temas cada), em miniatura. Não vi aviso por cima nem tela quebrada; nesse tamanho não dá para ler texto pequeno. Não abri `contato-tab.jpg` nem captura em tamanho cheio. **Por isso nenhuma captura vai ao dono por mim: ele vê a demonstração rodando.**

## 2. Decisões que os relatos pediram

| # | Quem pediu | Decisão | Exemplo refeito |
|---|---|---|---|
| 1 | Rafa, Duda, Bia (D4) | **Semana fechada não muda de valor sozinha.** Fixa paga acima do normal: a diferença cai só nas semanas ainda abertas do mês, e a tela diz "valor da semana: de X para Y". Se não houver semana aberta no mês, vai para a fila | Renda 3.000,00, fixa 1.200,00: livre do mês 1.800,00; semana = 1.800 x 7 / 31 = 406,45. Paga a 1.260,00 em 20/01/2027 (quarta). Hoje: 1.740 x 7 / 31 = 392,90 em todas, fechadas inclusive. Pela regra: as de 04/01 e 11/01 seguem 406,45; os 60,00 caem nos 14 dias de 18 a 31/01 (4,2857 por dia, 30,00 por semana): 376,45 em cada uma. Soma do mês: 17 dias x 58,0645 + 14 x 58,0645 − 60 = 1.740,00 |
| 2 | Kaká (R5-03b, rodada 5) | **Mesmo princípio: a semana que atravessa a virada do mês guarda o valor com que começou.** A diferença vai para as semanas seguintes do mês novo | A semana de 28/12 a 03/01 segue 675,45 até domingo (hoje vira 668,51 no dia 1); no outro caso segue 491,13 (hoje vira 512,90). Quanto cada semana seguinte recebe eu não calculei: a Bia refaz à mão antes de o Rafa construir |
| 3 | Theus, Rafa | **Em "só observar" a fila não desconta do Livre.** Confirmo | Valor da semana 759, gasto 294, reservado 385: Livre 80,43, com "R$ 8,90 do banco esperando você aprovar, fora da conta" (antes mostrava 71,53) |
| 4 | Bia, Rafa | **Em "só observar" nada entra antes de aprovar.** Confirmo. A resposta ensina e espera | "Anotado: Transporte. 4 esperam a sua aprovação; nada entrou ainda." |
| 5 | Bia (suspeita 3) | Descrições que só diferem por número seguem como uma pergunta só. Não mexo agora: a regra é a mesma do arquivo e a pergunta mostra quantos lançamentos leva. Revejo com os primeiros dados da conta real | sem conta |
| 6 | Duda | OF-09 dizia "sem modal"; ficou na folha do extrato. **Fica a folha**: botões sempre no mesmo lugar, aprovado pelo Theus | sem conta |
| 7 | Duda | Fechar a semana com item daquela semana na fila: **tem de avisar antes** ("há N para conferir desta semana, somando R$ X"). Não construído: vira ordem | Na demonstração, aprovar o lote faz a semana passada virar "passou R$ 160,48" sem aviso |
| 8 | Rafa, Duda, Bia | Linhas de atribuição no commit: vale a regra do roteiro do projeto, escrito pelo dono ("sem citar modelo de IA"). O commit `1f64ce8` da Bia foge dela; não reescrevo histórico, fica registrado. O autor configurado no git ("Claude") vem de antes e é decisão do dono | sem conta |
| 9 | Kaká (pergunta 1) | Cópia à espera de 253 para 511 caracteres: o Léo responde na revisão da R5-04 | sem conta |
| 10 | Kaká (pergunta 2) | Avisos de entrada com data no Manga e no Aranda e sem data no Real: ficam assim até o dono decidir o prazo de 30 dias | sem conta |

As outras decisões da rodada 5 que a Kaká listou (toque duplo 500 ou 350 ms; meta nova com valor guardado; CPF de 10 dígitos; guardar além do alvo; Manga abrindo vazio) **não decidi aqui**: não li os relatos que as sustentam. Continuam no quadro, no meu nome.

## 3. Rodada 5: por que o bloqueio fica

Concordo com a auditoria da Kaká. O roteiro dos três passa (8 de 8, build dela), mas:

1. R5-04a e R5-04b mudaram o armazenamento no aparelho sem revisão do Léo.
2. R5-07d (Manga, conta lenta) sem revisão do Léo; os casos 3 e 4 dele nunca rodaram.
3. Duas abas no Manga e no Aranda: mesma causa, não corrigida.
4. A semana da virada do mês muda sozinha (decisão 2 acima, ainda sem construir).

O Real corrigido não está aprovado para publicar. O branch `open-finance` já contém a rodada 5 (merge de `inicio` em `a63f407`), então herda as quatro pendências.

## 4. O que falta para ligar o banco de verdade (ordens propostas)

Ainda não despachadas: passam pelo Kaká antes. Repositório `/home/user/real-of`, branch `open-finance`, sem push.

| Id | Dono | Pedido do dono que atende | Pronto quando | Comando que prova | Referência | Vale para os outros apps? |
|---|---|---|---|---|---|---|
| OF-R1 | Léo | "A função de servidor só atende usuário autenticado... Nada de endpoint aberto" | Veredito por id sobre OF-C05 a OF-C18; a tabela de casos validada ou corrigida por ele | `npm test` e as sondas dele gravadas em `entregas/open-finance/seguranca/` | `supabase/functions/pluggy/pluggy.test.js`, `web/src/of-casos.test.js` | Não |
| OF-R2 | Bia | "Na dúvida, fila"; número de dinheiro certo | Veredito por id sobre OF-C01 a OF-C13; tabela da seção 6 refeita à mão ("refiz N de N") | `node entregas/open-finance/qa/reproduzir.cjs <porta>` | `OPEN-FINANCE.md` seção 6 | Não |
| OF-R3 | Theus | Mudança visual em 390, 820 e 1280, claro e escuro | Veredito sobre OF-C02, C05, C13, C14; `DESIGN.md` seção 8 com as peças novas | `node scripts/conferir-of.cjs <porta>` | `entregas/open-finance/frontend/contato-*.jpg` | Não |
| OF-R4 | Rafa (revisa: Bia) | "Marca a fixa como paga" sem mexer no que já fechou | O teste pendente de `web/src/of-fixa.test.js` passa com a decisão 1: 406,45 nas fechadas, 376,45 nas abertas; a tela diz de quanto para quanto | `npm test` | `web/src/logic.js` (`monthPlan`), `OPEN-FINANCE.md` linha 397 | Não |
| OF-R5 | Rafa | "Diga, sem enfeite, o que foi verificado" | `OPEN-FINANCE.md` sem as duas frases velhas (linha 301, "o app ainda não lê nem grava o documento of"; linha 307, "No aparelho: nada da Pluggy"); `troca-de-conta.cjs` 20 de 20, ou a causa da falha escrita | `grep -n "ainda não lê\|Nada da Pluggy" OPEN-FINANCE.md` vazio; 20 saídas coladas | `scripts/troca-de-conta.cjs` | Suposição, confirme antes de começar: que a falha não vem da rodada 5 |
| OF-R6 | Duda (revisa: Theus e Bia) | "Nunca entra em silêncio" | Fechar a semana com item dela na fila mostra o aviso da decisão 7, nos 3 tamanhos e 2 temas. **Só provável na demonstração** | `node scripts/conferir-of.cjs <porta>` com a cena nova | `web/src/app.js` (fechamento da semana) | Não |

Dono do conjunto dos apps nesta rodada: Rafa. A etapa não muda o contrato com Aranda e Manga.

## 5. O que saiu diferente do plano

- OF-01 (ameaças e casos do Léo **antes** da construção) não aconteceu: a construção saiu primeiro e os casos foram escritos depois, pelo Rafa.
- OF-02: a tabela de casos nunca foi assinada pela Bia e pelo Léo.
- OF-08 a OF-11 saíram num commit só (`f54851d`).
- Os conjuntos fictícios e a regra foram escritos pela mesma pessoa: a medição pode ser otimista.
- Não construído: criar compra parcelada pela fila; apelido de conta; estados `atrasado`, `sumiu`, `revogado`, `semdado` e nove motivos de fila sem cena na demonstração.
- No meu plano eu não tinha lido `README.md` nem `DESIGN.md`. Agora li o `CLAUDE.md`, o `PENDENCIAS.md` e as seções 4, 6 (parte), 9, 10 e 11 do `OPEN-FINANCE.md`. O `README.md` e o `DESIGN.md` continuam sem leitura minha.

## 6. Além do pedido

Uma regra só para os dois defeitos de dinheiro abertos (fixa paga acima e virada do mês): **valor de semana que já começou não muda sozinho**. Resolve o item 4 do quadro da rodada 5 junto com a D4, com um princípio que o dono consegue conferir na tela.
