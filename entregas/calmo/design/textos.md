# C2: textos de cada tela (para a Duda copiar)

Theus. Texto em `{chaves}` vem da conta ou do dado. Valor sem centavos: sobra arredonda para baixo, o que passou para cima
(`weekView`). Centavos só em "Ver a conta da semana", em Do banco e nos campos de digitar.

## Semana

| Onde | Texto |
| --- | --- |
| Sobra | "Sobram" / "R$ {big}" / "até {dia final}" |
| Sobra R$ 1 | "Sobra" / "R$ 1" / "até {dia final}" |
| Último dia | "Sobram" / "R$ {big}" / "até o fim de hoje" (sem dica) |
| Dica | "Dá uns R$ {tip} por dia." |
| De R$ 0,01 a R$ 0,99 | "Até domingo" / "Sobra menos de R$ 1." / "A semana está no fim do dinheiro, e está tudo certo: nada passou." |
| Zero | "Até domingo" / "Não sobra nada até domingo." / "Você usou exatamente o dinheiro da semana. Nada passou." |
| Banco | "O banco está contado até {dia}, {dd/mm}. O de hoje chega amanhã." A segunda frase só quando o banco está contado até ontem. |
| Conta que vence | "Para depois: {conta} vence na {dia}." |
| Fila | "e mais {N}". Do banco: "{N} esperam você" (um só: "1 espera você") |

**Estourada:** "Esta semana" / "O dinheiro da semana já foi usado." / "Passou R$ {big}. Acontece. Esse valor sai de algum
lugar, e é você quem escolhe de onde." Botões "Ver como ajeitar" e "Deixar assim". Rodapé: "Se deixar assim, o mês fecha
R$ {big} abaixo do planejado."

- Com gasto do banco sem resposta, embaixo do cartão: "Do banco: {N} esperam você", que abre Do banco. Os outros pedidos ficam em "e mais {N}".
- Escolheu tirar: "Passou R$ {big}. Você escolheu tirar da semana que vem: ela começa com R$ {after}." Botão "Trocar".
  Rodapé: "A semana que vem já conta com isso. Dá para trocar até segunda, quando esta fechar."
- Deixou assim: "Passou R$ {big}. Você deixou assim: as semanas não mudam e o mês fecha R$ {big} abaixo do planejado."
  Botão "Trocar". Rodapé: "Dá para trocar até segunda, quando a semana fechar."

**Ver a conta da semana:** "Dinheiro da semana", "Passou da semana passada" ou "Veio da semana passada" (só com valor),
"Entrada extra" (só com valor), "Você já gastou", "Do banco, esperando você" (só com valor), "Separado para {n} planos",
"Sobram" ou "Passou". O que sai leva o sinal de menos ("Você já gastou", "Do banco, esperando você", "Separado"): as linhas somam o total. Depois "Gasto por dia", "O que você gastou" ("{n} lançamentos"), "Planos desta semana", "Outras semanas".

## Ver como ajeitar

"Como ajeitar" / "Passou R$ {big} nesta semana. De onde ele sai?"

1. "sugerido" / "Tirar da semana que vem" / "A semana que vem começa com R$ {after}, em vez de R$ {before}."
2. "Deixar assim" / "As semanas não mudam. O mês fecha R$ {big} abaixo do planejado."

Botão "Escolher". Embaixo: "Dá para trocar até segunda, quando a semana fechar. Se você não escolher, fica “Deixar assim”."
Aberta na segunda pelo "Trocar", a opção 1 vira "Tirar desta semana" / "Esta semana fica com R$ {after}, em vez de R$ {before}."
(essa variação não está desenhada). {before} é o que a Semana mostra hoje sem esse desconto, já sem o que foi gasto e separado; {after} é
o que ela passa a mostrar. Vale também para "A semana que vem começa com".

## Fechar a semana

| Situação | Título | Frase | Botões |
| --- | --- | --- | --- |
| Domingo | (linha) | "A semana fecha amanhã, depois que o banco trouxer o domingo." | nenhum |
| Esperando | "A semana passada fecha hoje" | "Esperando o banco trazer o domingo. Você não precisa fazer nada." | nenhum |
| Esperando, com a ligação do banco vencida ou cancelada (C5-T1) | "A semana passada ainda não fechou" | "O banco parou de enviar. Renove a ligação para o domingo chegar, ou feche amanhã com o que já tem." Linha pequena, quando há outro pedido na frente: "A semana passada espera o banco voltar." | "Ver o banco" |
| Sobrou | "A semana passada sobrou R$ {n}" | "O banco já trouxe o domingo. Quer levar para esta semana?" (sem banco: "Quer levar para esta semana?") | "Levar", "Fazer outra coisa" |
| Passou | "A semana passada passou R$ {n}" | "Você escolheu tirar desta semana. O número de cima já conta com isso." ou "Você deixou assim: esta semana não muda." | "Fechar a semana", "Trocar" |
| 24 h sem banco | "O banco ainda não trouxe o domingo" | "Dá para fechar a semana passada com o que já chegou. Por enquanto, sobrou R$ {n}." | "Fechar assim mesmo", "Esperar mais" |
| 24 h sem banco, e a semana passou (C5-T2) | "O banco ainda não trouxe o domingo" | "Por enquanto, passou R$ {n}. Se fechar assim, esta semana não muda." Com gasto sem resposta: "{n} gastos ainda esperam você." | "Fechar assim mesmo", "Esperar mais"; link embaixo: "Escolher de onde sai" ("Trocar", se já escolheu) |
| Gasto sem resposta | "A semana passada sobrou R$ {n}" | "{n} gastos do banco dessa semana ainda esperam você. O valor pode mudar quando você responder." | "Ver os {n}", "Fechar assim mesmo" |

Folha: "O que fazer com os R$ {n}?" / "É o que sobrou da semana de {período}." Opções: "Levar para esta semana" ("Esta semana
fica com R$ {n} a mais."), "Guardar numa meta" ("Vai para a meta {meta}." Com a opção marcada e mais de uma meta, aparecem os nomes para escolher), "Deixar no mês" ("As semanas não mudam. Os
R$ {n} ficam para o fim do mês."). Botão "Fechar a semana".

## Lançar

"Quanto você gastou?" (entrada extra: "Quanto entrou?"). À vista: data ("Hoje, terça") e "É entrada extra". "Com o quê?" e os
grupos. Recolhido: "Parcelar", com "Em quantas vezes?" e "Dia do vencimento". Resultado: "{n} parcelas de R$ {v}. A primeira entra
nesta semana; as outras vão para Contas." Botão "Salvar"; enviando, "Salvando…". Erro: "Digite um valor para salvar."

Entrada extra: "Entrada extra é dinheiro que não é a renda do mês: um presente, uma venda, um reembolso. Ela aumenta o que
sobra nesta semana."

## Planos

"Você separou R$ {v} para {n} coisas desta semana." Vencido: "era ontem. Aconteceu?" com "Sim, gastei", "Não aconteceu", "Mudar o
dia" e "Se não aconteceu, os R$ {v} voltam para a semana." Na fila: "O {plano} era ontem. Aconteceu?" "Novo plano", "Semana que
vem", "{n} tarefas do Aranda ainda sem valor".

## Contas

"Contas do mês" / "{n} de {total} já estão pagas." "Ainda vão vencer", "Já pagas ({n}) · R$ {v}", "As {n} contas do mês somam R$ {v}.",
"Nova conta". Toque na conta: "Lembrar no Aranda" (é o antigo "+ Tarefa"), "Editar" e "“Lembrar no Aranda” cria a tarefa “Pagar {conta}”
para {dia}."

**Nova conta:** "Nome", "Quanto por mês?" (parcelada: "Quanto por parcela?"), "Vence em que dia?", "Todo mês", "Tem número de
parcelas", "Quantas parcelas faltam?", "A última cai em {mês}.", "Entra nas contas a partir de {mês}. O dinheiro das semanas diminui
uns R$ {v} por semana." Erros: "Dê um nome para a conta." e "O dia vai de 1 a 31."

## Metas

"Você já guardou R$ {v}." Linha pequena: "de R$ {alvo} · R$ {v} por mês · previsto para {mês}". "Guardar", "Nova meta".

**Nova meta:** "Para quê?", "Quanto quer juntar?", "Quanto por mês?", "Nesse ritmo você chega lá em {mês}. O dinheiro das semanas
diminui uns R$ {v} por semana.", "Já tenho algo guardado", "Quanto já tem?", "Criar meta". Erro: "Diga quanto dá para guardar por mês.
Pode ser pouco."

## Mês e Ajustes

**Mês:** "Depois das contas e das metas, ficam R$ {v} para as semanas." "Entra no mês", "Contas", "Metas", "Fica para as semanas",
"Dá uns R$ {v} por semana." "Como o mês está indo": "Até hoje você gastou R$ {v}. São R$ {v} a menos do que o previsto para o dia {d}.
Ainda restam R$ {v}." (acima do previsto: "São R$ {v} a mais do que o previsto para o dia {d}."). "O que entra", "Mudar o que entra".
Os outros estados (F3): "Passou R$ {v} do que ficou para as semanas." (aqui a frase do previsto não aparece) "O dinheiro das semanas acabou, sem passar." "Até hoje você não gastou nada."
"Já conta R$ {v} do banco que esperam a sua resposta." "Já desconta R$ {v} de entrada extra." Contas acima do que entra: "As contas passam do que entra em
R$ {v} neste mês. Se faltou alguma renda, acrescente em “Mudar o que entra”." e "Falta" no lugar do total. Sem renda: "Diga quanto entra por mês, e o Real
mostra quanto fica para as semanas." e "Dizer quanto entra".

**Ajustes:** "{Banco}" ("ligado · contado até {dia}, {dd/mm}"), "Grupos de gasto", "A semana começa na", "Aparência" (Automática, Clara,
Escura), "Conferir com um arquivo do banco", "O que o Real aprendeu", "Cópia de segurança", "Conta" ("É a mesma conta do Aranda e do
Manga. Está tudo salvo."), "Abrir o Aranda", "Abrir o Manga", "Sair".
"Está tudo salvo." só quando é verdade: com algo por enviar, "O que você mudou agora ainda não foi para a conta. Está salvo neste aparelho."; sem conexão,
"Sem conexão com a conta agora. O que você fez está salvo neste aparelho e vai para a conta depois." Banco com problema: "precisa de atenção". Sem banco:
"Ligar o banco" ("para os gastos entrarem sozinhos").

**Bancos** (tela de dentro): situação de cada banco, "Última busca", "Buscando desde", "Banco contado até", "Esperam você", "Buscar agora", "O que o Real fez",
"O que o Real sabe do banco" e "Quem vê o quê". Nenhum nome técnico: o que falta aparece como "Falta completar a ligação do banco. No guia de ligar o banco, preencha na tabela: itens {N} e {N}.", e o guia é o `OPEN-FINANCE.md`, seção 10.
"Pluggy", "Meu Pluggy" e "Pluggy Passport" ficam, com a explicação do que são: dizem quem guarda os dados e onde renovar.

## Do banco

"O banco está contado até {dia}, {dd/mm}. O de hoje chega amanhã." "Esperam você": "O Real não soube o grupo destes. Toque e escolha."
"Entrou sozinho": "O Real já cuidou destes. Toque se o grupo ou o dia estiver errado." "Ver os outros {n}" (um só: "Ver o outro").
Etiqueta "confira o dia". Linha aberta: os grupos, "Não é gasto", "Dia da compra" e "O Real lembra da escolha nas próximas. “Não é
gasto” serve para dinheiro que só mudou de lugar, como transferência entre contas suas, ou para estorno." Confirmação: "{nome} ficou
em {grupo}." ou "{nome}: não é gasto. Ficou fora da semana.", com "Desfazer". Quando o Real aprende a regra (não vale para pagamento a pessoa nem para fatura), a segunda ganha: "Os próximos iguais ficam fora." Vazio: "Tudo conferido. Nada pendente do banco."
Dinheiro que entrou leva "+ " na frente, também quando "não entra na conta" (OF-D01). Na linha, saída que não conta é "não é gasto".
Ligação vencida: "A ligação com o {banco} venceu em {dia}. Renove no Meu Pluggy e confirme no app do banco. Até lá, lance os gastos à mão."

## Primeiro uso e falhas

"Vamos começar pelo começo." / "Quanto entra por mês? Pode ser um valor aproximado. Dá para mudar depois." / "Continuar" / "Com isso
o Real já diz quanto sobra na sua semana." Falha ao salvar: "Não deu para salvar agora. O que você digitou continua aqui neste
aparelho. O Real tenta de novo sozinho quando a internet voltar."
