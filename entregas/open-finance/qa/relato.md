# Bia (QA): o fluxo de bancos na demonstração, commit `55633cc`

**Não aprovado.** Três números de dinheiro saem errados na tela, e os três se reproduzem só com toques, sem montar nada:
o Livre da semana mostra **− R$ 330,18** quando a conta certa não passa de − R$ 90,18 (B1); o arquivo do banco, usado
com o banco ligado, lança **R$ 2.950,55** de gasto que não existe (B2); e um item da fila entra duas vezes,
**R$ 320,00** a mais (B3).

- **Decisão que preciso:** nenhuma para B1 a B3 (são correção). B4 e B5 pedem regra da Claudia: o que "só observando" deixa entrar, e o que o Desfazer devolve numa fixa que já estava paga. Recomendo: nada entra antes de aprovar; desfazer devolve ao que era.
- **Saiu diferente do pedido:** "500 lançamentos" e "descrição enorme" não cabem no `?demo` como ele é (o banco de exemplo tem 38). Testei com o servidor de desenvolvimento, trocando o banco de exemplo em trânsito, sem tocar em arquivo do repositório.
- **Não verifiquei:** Pluggy, Supabase e sessão de verdade; a busca "ao voltar para a tela" (na demonstração ela não roda, ver abaixo); duas abas e sessão encerrada por fora (a demonstração não guarda nada); celular de verdade; leitor de tela; a função de servidor (é do Léo, não combinei com ele: não tive como).
- **Além do pedido:** `entregas/open-finance/qa/reproduzir.cjs`, um roteiro com os 8 defeitos, que sai com 0 quando todos estiverem corrigidos. Hoje: 8 de 8 falham.

Reproduzir tudo: `npm run build && npx vite preview web --port 4980 &` e `node entregas/open-finance/qa/reproduzir.cjs 4980`.
Saída gravada: `entregas/open-finance/qa/reproduzir-55633cc.txt`. Relógio fixo em 22/12/2026 10:00.

## Os cinco que mudam a decisão

| # | Gravidade | Passos | A tela mostra | Deveria | Pronto quando | Onde mais |
|---|---|---|---|---|---|---|
| B1 | bloqueia | `?demo&banco=ligado`, Mês, "Buscar agora", voltar à Semana | Livre **− R$ 330,18**, "A conferir R$ 386,30". Respondendo "É, só neste mês" vira − R$ 46,52 | A conta "Luz e internet" de R$ 296,40 é a fixa de R$ 240,00, que já saiu do mês em Fixas. Na fila só a diferença de R$ 56,40 pode pesar (como já é com o planejado): − R$ 90,18 | caso B1 do roteiro passa | `fixa_qual` usa o mesmo peso em `filaNaSemana` (`web/src/of.js`, linha 587); não reproduzi esse |
| B2 | bloqueia | `?demo&banco=ligado`, Mês, "Escolher arquivo" com 5 linhas do mesmo período (estão no roteiro), "Lançar" | "Lançar 4 itens · R$ 2.962,55". Gasto do mês de R$ 1.608,35 para **R$ 4.570,90** | Só o café de R$ 12,00 marcado. A transferência entre contas (R$ 800,00) e a fatura (R$ 1.830,55) o banco já anotou como não gasto; o de R$ 320,00 está na fila | caso B2 passa | a parte da transferência e da fatura já era assim no arquivo sem banco; o novo é o Real já saber e não usar |
| B3 | bloqueia | `?demo&banco=ligado`; lançar por arquivo (ou à mão) "SHOW DE BOLA PNEUS", R$ 320,00, 08/12; abrir "Conferir" e tocar em Lazer | A pergunta segue "Em que grupo entra?". Gasto do mês de R$ 1.928,35 para **R$ 2.248,35** | "É o mesmo que você lançou em 8 dez?", como acontece quando o lançamento à mão vem antes do banco | caso B3 passa | todo item que fica na fila enquanto o dono lança à mão |
| B4 | atrapalha | `?demo&banco`, "Ensinar o Real", confirmar as datas, responder Transporte na primeira pergunta, fechar | Aviso "4 lançados em Transporte." e cartão "nenhum entrou". De verdade entrou 1 dos 4 (R$ 18,90, semana de 23 a 29 nov) | Uma regra só: ou nada entra antes de aprovar, ou os 4 entram e o cartão conta | caso B4 passa | as outras perguntas em grupo: em três respostas entraram 3 lançamentos (R$ 72,00 em dezembro) com o cartão dizendo "nenhum" |
| B5 | atrapalha | `?demo&banco=ligado`, abrir "Do banco", Desfazer em ALUGUEL e em MUSICA, ir a Fixas | "Pago R$ 434,90, falta R$ 1.962,00"; Aluguel e Música sem a marca | Os dois já estavam pagos à mão antes do banco (sem banco: "Pago R$ 1.722,00"). Desfazer devolve ao que era | caso B5 passa | "Ainda vai cair neste mês" sobe junto (R$ 775,00 para R$ 2.927,00 desfazendo tudo) |

## Os outros, reproduzidos

| # | Gravidade | O que acontece | Passos |
|---|---|---|---|
| A1 | atrapalha | Autorização vencida e "Buscar agora": aviso "Nada novo no banco.", sem o banco ter sido lido | `?demo&banco=vencido`, Mês, "Buscar agora" |
| A2 | atrapalha | Editar um lançamento do banco (só o grupo) apaga a ligação: somem "do banco", "pendente" e o Desfazer, e o cartão cai de 29 para 28. A edição a um toque é promessa da etapa | `?demo&banco=ligado`, tocar em PADARIA EXEMPLO, trocar o grupo, Salvar. Causa: `commitEntry`, `web/src/app.js` linha 742, monta a linha sem os campos `of` |
| A3 | atrapalha | Toque duplo em "É Mercado" responde também a pergunta seguinte ("É Comer fora"), sem ela aparecer. Vale quando o botão cai no mesmo lugar; com "Deixar para depois" pula duas | caso A3. É a mesma guarda de toque duplo que já espera decisão no quadro |

Cosméticos, por causa:

| Causa | Onde |
|---|---|
| Contador da fila recomeça | Depois de "Deixar para depois", "Pergunta 1 de 7" vira "Pergunta 1 de 6" (deveria ser 2 de 7) |
| Duas contagens do mesmo fato | Cartão "29 entraram sozinhos" e Bancos "lançou 30 sozinho" (o estorno e a compra contam 1 num, 2 no outro) |
| Texto que não vale para o caso | Só observando: "A conferir R$ 8,90: veio do banco e espera o grupo", mas o grupo é conhecido; espera a aprovação |
| Aviso sem o quê | Lançamento recusado pelo validador (descrição de 201 letras, valor com 3 casas): "2 registros estavam fora do formato e foram ignorados", sem dizer valor nem data. É gasto que nunca entra |

## Suspeitas (não reproduzidas na demonstração como ela é)

- **Apagar à mão um lançamento do banco e ele voltar.** Com o banco de exemplo trocado em trânsito para reenviar o mesmo id, a padaria de R$ 8,90 apagada voltou (o Desfazer, ao contrário, nunca deixa voltar). Se o servidor de verdade reenvia um id já entregue, só uma conta de verdade diz. Pergunta para o Rafa.
- **Para o Léo:** descrição com o caractere U+202E passa pelo validador e inverte o texto na tela ("odatrevni" aparece "invertido"). Fica dentro da própria linha.
- **Descrições que só diferem por número** viram uma pergunta só ("LOJA DISTINTA 29" respondeu por 100 lançamentos de nomes diferentes). É a regra de lembrar grupos que já existia no arquivo; com o banco, uma resposta lança muitos de uma vez.

## O que testei e passou

Contas refeitas à mão, todas iguais à tela:

- **Semana sem banco:** livre do mês 3.008,00 × 7/31 = 679,23; + 80,00 de reembolso; − 293,80; − 385,00 = **R$ 80,43**.
- **Semana com banco ligado:** fixas 2.396,90 (academia paga a 124,90); 3.003,10 × 7/31 = 678,12; + 80,00; − 302,70; − 385,00 = **R$ 70,42**; por dia 11,74.
- **Semana passada:** 678,12 − 838,60 = **− R$ 160,48** (591,30 à mão mais 247,30 do banco; a farmácia de 89,50 casou, não duplicou).
- **Mês:** gasto 805,10 + 803,25 do banco em dezembro = **R$ 1.608,35**; restam 1.394,75; 522,88 abaixo do previsto.
- **Depois de "Buscar agora":** gasto 317,00; a conferir 89,90 + 296,40 = 386,30 (é o B1).
- **500 lançamentos:** gasto da semana 420,20 e a conferir 10.000.630,81, iguais à soma feita por fora.
- **Fechar a semana e responder depois:** 597,64 − 130,00 = 467,64. **Viradas** (31/12 23:30, 02/01, 01/03 00:10): os totais batem.

| Ataque | Resultado |
|---|---|
| Buscar duas e três vezes, toque duplo em "Buscar agora", busca lenta trocando de tela | nada duplica; segunda busca "Nada novo no banco." |
| Arquivo primeiro, banco depois | 5 reconhecidos "sem duplicar"; gasto do mês R$ 2.072,35, igual à conta à mão |
| Cancelar: Esc nas datas, no meio das perguntas, "Continuar só observando", toque duplo em Aprovar e Desfazer do aviso | volta ao estado de antes (805,10; 71,53), fora o B4 |
| Desfazer os 29, um a um | gasto volta a 805,10 e fixas a 2.392,00, fora o B5 |
| Função fora do ar, servidor sem configurar | Livre não muda; "sem buscar" com a frase certa; sem cara de erro no "falta configurar" |
| Autorização vencida | faixa na Semana e em Bancos com a data, fora o A1 |
| Apagar o que veio do banco e começar de novo | gasto volta a 805,10; depois de aprovar, 1.608,35 e 70,42 de novo (o salário volta a ser perguntado) |
| 500 lançamentos (329 sozinhos, 170 na fila em 12 perguntas, 2 recusados) | abre em menos de 0,1 s; lista mostra 60 e "E mais 269"; sem rolagem lateral |
| Descrição de 200 letras sem espaço, com HTML, vazia, com emoji; valor de R$ 9.999.999,99 e de R$ 0,01 | texto como texto, nada estoura a largura nos três tamanhos e dois temas |

Console: nenhum erro nem aviso do app em nenhum caso (fora o aviso do Playwright sobre o service worker bloqueado).

**Telas:** abri 54 capturas minhas em 3 folhas de contato (9 cenas de ataque × 390, 820 e 1280 × claro e escuro):
`entregas/open-finance/qa/contato-ataques-{cel,tab,pc}.jpg`, mais 11 das descrições enormes em 390 claro. Vi em tamanho
reduzido: nada cortado nem sobreposto; não medi contraste de novo (li o registro `conferir-of.txt` do commit `f54851d`,
5,04:1 no pior caso; de lá para cá só entrou o próprio registro). As 132 capturas da Duda eu não abri.

**Busca sozinha:** ao abrir, roda (os 35 chegam sem toque). Ao voltar para a tela, **não roda na demonstração**: o
`ofAuto` do `visibilitychange` está dentro de `if (!document.hidden && col)` (`web/src/app.js`, linha 1460), e na
demonstração não há conta. Com 31 minutos de relógio e a volta à tela, nada chegou. No uso real pode funcionar; aqui
ninguém viu.

**Quantos pedem ação:** rodei `node scripts/medir-of.mjs` e deu o que o OPEN-FINANCE.md diz: janeiro 19 de 50 (38%),
fevereiro 10 de 53 (19%). No `?demo&banco`, primeiro uso: 35 chegam, 20 entrariam sozinhos, 15 pedem resposta em 9
perguntas. Com o banco já ensinado: 5 de 35 (14%).

**Anomalia D4, que espera decisão, vista na tela:** semana passada fechada levando R$ 160,48; ao responder a fixa de
R$ 296,40, a semana fechada passa a dizer R$ 173,22 e o valor desta semana cai de R$ 598 para R$ 572, sem aviso.

**Outros apps (Aranda e Manga):** não têm fluxo de banco; não olhei.

`npm test`: 194 testes, 192 passam, 0 falham, 2 pendentes de propósito. `npm run build`: passou (61 módulos).
