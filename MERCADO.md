# Recursos de apps similares: o que foi avaliado

Lista dos recursos de apps de finanças pessoais que a equipe avaliou para o Real, com a decisão e o motivo.
Critério: o dono planeja **por semana**, lança na hora e confere com o extrato; quer organizar gastos do dia a
dia, fixas e assinaturas, parcelas e dívidas, e metas de reserva. O Real organiza dinheiro e não aconselha.

**Sobre as fontes (rodada 3).** Cada afirmação sobre outro produto, na coluna "De onde vem", leva uma de duas marcas:

- **Fonte:** o endereço que foi aberto, a data da consulta e, entre aspas, o que a página diz. Todas as consultas
  desta rodada foram em 22/12/2026, só à página pública indicada (página de divulgação do próprio produto). Ninguém
  instalou nem usou os apps: a fonte prova que o produto **anuncia** o recurso, não como ele funciona.
- **Suposição:** conhecimento geral da equipe, sem página conferida. Pode estar desatualizado ou errado. Onde a
  página foi aberta e **não** trazia o recurso, isso está dito ("não consta na página aberta").

Uma linha pode ter as duas marcas, cada uma na frente da afirmação a que se refere. Nenhum recurso foi acrescentado
nesta rodada; só as marcas mudaram.

## Entrou

| Recurso | De onde vem | Por que entrou | Onde está no Real |
|---|---|---|---|
| Um número só: quanto dá para gastar | **Fonte:** pocketguard.com, 22/12/2026: "You always know how much money you have left to spend after budgeting for necessities." **Suposição:** o nome antigo do recurso ("In My Pocket") não consta na página aberta. **Fonte:** ynab.com/features, 22/12/2026: "you decide what your money is for—before you spend it." | É a pergunta do dia a dia de quem planeja por semana | Cartão "Livre nesta semana", com o valor por dia |
| Dinheiro reservado antes de gastar | **Fonte:** goodbudget.com, 22/12/2026: o app se descreve como "based on the envelope budget system". **Fonte:** ynab.com/features, 22/12/2026: "you decide what your money is for—before you spend it." | O que tem custo planejado não pode parecer livre | "Reservado": tarefas do Aranda e idas ao mercado do Manga |
| Contas a vencer, com marcação de pago | **Fonte:** organizze.com.br, 22/12/2026: "Receba alertas de todas as suas contas a pagar e dê adeus aos juros!" **Suposição:** o Mobills tem contas a pagar (não consta na página aberta, mobills.com.br). **Suposição:** marcar como pago, em qualquer dos dois | Evita esquecer conta e contar o mesmo dinheiro duas vezes | "Vence nesta semana" e a tela Fixas; cria a tarefa "Pagar X" no Aranda |
| Compra parcelada | **Suposição:** recurso comum em apps brasileiros (Mobills, Organizze); não consta nas páginas abertas (mobills.com.br e organizze.com.br, 22/12/2026) | Parcela é hábito no Brasil e o dono pediu | Caixa "Parcelar a compra" em Lançar; a 1ª parcela sai da semana e as outras vão para Fixas |
| Importar o extrato do banco (CSV e OFX) | **Fonte:** support.ynab.com ("File-Based Import: A Guide"), 22/12/2026: dá para "download a file of transactions from your bank and drag and drop it into YNAB" (a página não lista os formatos). **Suposição:** Organizze e Minhas Economias aceitam OFX (não consta nas páginas abertas, organizze.com.br e minhaseconomias.com.br) | O dono confere o que lançou com o extrato | "Extrato do banco": lido no aparelho, com duplicado e fixa reconhecidos |
| Aprender o grupo pela descrição | **Fonte:** monarch.com/features/transactions, 22/12/2026: "AI categorization of your transactions gives you insights you need, without the heavy lifting." **Fonte:** copilot.money, 22/12/2026: um depoimento na página elogia "the automatic categorization of expenses". **Suposição:** que os dois tenham regras criadas pela pessoa (não consta nas páginas abertas) | Poupa trabalho na conferência seguinte | A conferência lembra o grupo; "Grupos lembrados" lista e apaga (rodada 2) |
| O que fazer com a sobra ou o estouro | **Fonte:** copilot.money, 22/12/2026: "Your rollover is last month’s leftover budget, carried forward." **Suposição:** YNAB e Monarch fazem o mesmo (não consta nas páginas abertas, ynab.com/features e monarch.com/features/transactions) | Planejar por semana pede um fechamento; sem ele a sobra some sem decisão | "Fechamento da semana": levar, guardar numa meta ou não levar (rodada 2) |
| Metas com valor por mês e previsão | **Fonte:** ynab.com/features, 22/12/2026: "Prioritize spending and savings goals with our powerful target-setting features, and track your progress at a glance." **Fonte:** pocketguard.com, 22/12/2026: "Create realistic, achievable goals that fit your budget." **Fonte:** minhaseconomias.com.br, 22/12/2026: "Defina e acompanhe seus objetivos no app." **Suposição:** objetivos no Mobills (a página aberta só fala em "juntar dinheiro e alcançar seus sonhos") | O dono pediu metas de reserva | Tela Metas, com Guardar e Retirar |
| Cópia de segurança em arquivo | **Suposição:** exportação em CSV é comum (Organizze, YNAB); não consta nas páginas abertas (organizze.com.br e ynab.com/features, 22/12/2026) | O dado é do dono e precisa sair do app quando ele quiser | Exportar, restaurar e CSV, em "Mês e ajustes" |
| Funcionar sem internet | **Suposição:** apps instaláveis costumam abrir sem rede; nenhuma página conferida | Lançar na hora não pode depender de sinal | Abre sem rede depois de uma visita; os dados ficam no aparelho e sobem depois |

## Ficou no backlog

| Recurso | De onde vem | Por que não agora | O que falta para entrar |
|---|---|---|---|
| Ligação direta com o banco (Open Finance) | **Fonte:** organizze.com.br, 22/12/2026: "Conecte contas e cartões para importar lançamentos direto do banco." **Fonte:** mobills.com.br, 22/12/2026: "Conecte suas contas e cartões". **Fonte:** ynab.com/features, 22/12/2026: "Securely link your accounts and import transactions automatically." **Suposição:** o Guiabolso usava agregação de contas; nenhuma página conferida | Exige um serviço pago de terceiros, uma chave secreta e um servidor: o Real hoje é só um site estático | Há um roteiro separado para essa etapa (`.claude/workflows/open-finance.js`); depende do dono e de revisão de segurança |
| Aviso de conta a vencer por notificação | **Fonte:** organizze.com.br, 22/12/2026: "Receba alertas de todas as suas contas a pagar" (a página não diz por qual canal). **Suposição:** que o aviso seja notificação no celular; e que o Mobills também avise (não consta na página aberta) | Notificação sem o app aberto precisa de servidor para enviar | Por ora o aviso vira tarefa no Aranda, que já é aberto todo dia |
| Fatura de cartão de crédito e dívida com juros | **Fonte:** organizze.com.br, 22/12/2026: "Limite e vencimento de cada cartão à vista". **Fonte:** ynab.com/features, 22/12/2026: "Demolish debt with YNAB's loan planner tool." **Fonte:** pocketguard.com, 22/12/2026: plano de quitação que mostra "exactly when you'll become debt-free". **Suposição:** tela de fatura no Mobills (a página aberta só cita conectar cartões) | É um modelo novo de dados (fatura, fechamento, juros) e o dono ainda não disse se quer | Resposta do dono; depois, desenho do back-end |
| Histórico e comparação entre semanas e meses | **Fonte:** monarch.com/features/transactions, 22/12/2026: "Endless report options, from spending by category to the fan favorite Sankey diagram." **Fonte:** organizze.com.br, 22/12/2026: "Resumos incríveis, com gráficos simples e completos." **Fonte:** minhaseconomias.com.br, 22/12/2026: "Tenha acesso às análises dos seus gastos por período". **Suposição:** relatórios no Mobills (não consta na página aberta) | O uso do dono é olhar a semana; relatório vem depois do básico estar aprovado | Decisão do CEO; os dados já existem |
| Busca de lançamentos | **Fonte:** monarch.com/features/transactions, 22/12/2026: "Easily search for any transaction, across all your accounts." **Suposição:** comum nos demais; nenhuma outra página conferida | Mesmo motivo do histórico | Uma tela de lista com filtro |
| Tarefa repetida do Aranda com custo | **Fonte:** copilot.money, 22/12/2026: "See every subscription and recurring charge." **Suposição:** lançamento recorrente criado pela pessoa no Mobills e no Organizze (não consta nas páginas abertas) | Depende de ler `todo_recurring` do Aranda, que o Real ainda não lê | Contrato no INTEGRACAO.md e mudança no Aranda |
| Foto do recibo | **Suposição:** Mobills e Organizze aceitam anexo; não consta nas páginas abertas (mobills.com.br e organizze.com.br, 22/12/2026) | Precisa de armazenamento de arquivos e aumenta o dado pessoal guardado | Decisão do dono |

## Recusado

| Recurso | De onde vem | Por que não |
|---|---|---|
| Recomendação de investimento ou de produto financeiro | **Suposição:** vários apps gratuitos oferecem cartão, empréstimo ou investimento de parceiros; nenhuma página conferida | O Real organiza dinheiro e não aconselha; indicar produto exigiria habilitação e cria conflito de interesse |
| Anúncios e ofertas de parceiros | **Suposição:** modelo comum em app gratuito; nenhuma página conferida | App pessoal, de uso próprio; anúncio só atrapalha |
| Nota de crédito e consulta de CPF | **Suposição:** Serasa e apps de bancos; nenhuma página conferida | Fora do propósito e envolve dado sensível de terceiros |
| Senha do banco guardada no app | **Suposição:** era como alguns agregadores antigos funcionavam, antes do Open Finance; nenhuma página conferida | Risco alto; o Real nunca pede senha de banco. A conferência é por arquivo exportado pelo próprio dono |
| Pontuação, sequência de dias e medalhas | **Suposição:** comum em apps de hábito e em alguns de finanças; nenhuma página conferida | Pressiona a abrir o app sem ajudar a decidir; a equipe não usa padrão que empurra a pessoa |
| Várias pessoas na mesma conta, com divisão de despesas | **Fonte:** splitwise.com, 22/12/2026: "Keep track of your shared expenses and balances with housemates, trips, groups, friends, and family." **Fonte:** goodbudget.com, 22/12/2026: "Sync & share budgets". **Fonte:** ynab.com/features, 22/12/2026: assinatura dividida com "partners, families, and other close-knit groups of up to six people". **Fonte:** spendee.com, 22/12/2026: carteira compartilhada, "where everyone sees the same numbers" | O app é de uma pessoa só; muda o modelo de dados e as regras de acesso |
| Câmbio e várias moedas | **Suposição:** Wallet (BudgetBakers) e Spendee; várias moedas não consta na página aberta (spendee.com, 22/12/2026) e a do Wallet não foi aberta | O dono usa reais; o nome do app é Real |

## Páginas abertas em 22/12/2026

pocketguard.com · ynab.com/features · support.ynab.com (File-Based Import: A Guide) · goodbudget.com · organizze.com.br ·
mobills.com.br · minhaseconomias.com.br · monarch.com/features/transactions (monarchmoney.com redireciona para lá) ·
copilot.money · splitwise.com · spendee.com

Limites desta conferência: só a página inicial ou a de recursos de cada produto, lida por ferramenta automática (o texto
entre aspas é o que a ferramenta devolveu, não uma captura de tela); nenhuma central de ajuda brasileira foi aberta; preços
e planos não foram conferidos. Página de divulgação muda sem aviso: a data vale para aquele dia.
