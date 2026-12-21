# Recursos de apps similares: o que foi avaliado

Lista dos recursos de apps de finanças pessoais que a equipe avaliou para o Real, com a decisão e o motivo.
Critério: o dono planeja **por semana**, lança na hora e confere com o extrato; quer organizar gastos do dia a
dia, fixas e assinaturas, parcelas e dívidas, e metas de reserva. O Real organiza dinheiro e não aconselha.

**Sobre as fontes.** Nesta rodada ninguém da equipe abriu os sites nem os apps citados: não houve pesquisa na
internet. Tudo o que está na coluna "De onde vem" é **suposição**, baseada no conhecimento geral da equipe sobre
esses produtos, e pode estar desatualizado ou errado. A coluna diz onde conferir (o site oficial de cada produto).
Antes de usar esta lista para qualquer decisão maior, alguém precisa conferir na fonte e trocar "suposição" pelo
endereço e pela data da consulta.

## Entrou

| Recurso | De onde vem | Por que entrou | Onde está no Real |
|---|---|---|---|
| Um número só: quanto dá para gastar | Suposição: PocketGuard ("In My Pocket") e YNAB. Conferir em pocketguard.com e ynab.com | É a pergunta do dia a dia de quem planeja por semana | Cartão "Livre nesta semana", com o valor por dia |
| Dinheiro reservado antes de gastar | Suposição: orçamento por envelope (YNAB, Goodbudget). Conferir em ynab.com e goodbudget.com | O que tem custo planejado não pode parecer livre | "Reservado": tarefas do Aranda e idas ao mercado do Manga |
| Contas a vencer, com marcação de pago | Suposição: Mobills e Organizze. Conferir em mobills.com.br e organizze.com.br | Evita esquecer conta e contar o mesmo dinheiro duas vezes | "Vence nesta semana" e a tela Fixas; cria a tarefa "Pagar X" no Aranda |
| Compra parcelada | Suposição: recurso comum em apps brasileiros (Mobills, Organizze). Conferir nos mesmos sites | Parcela é hábito no Brasil e o dono pediu | Caixa "Parcelar a compra" em Lançar; a 1ª parcela sai da semana e as outras vão para Fixas |
| Importar o extrato do banco (CSV e OFX) | Suposição: Organizze e Minhas Economias aceitam OFX. Conferir nos sites | O dono confere o que lançou com o extrato | "Extrato do banco": lido no aparelho, com duplicado e fixa reconhecidos |
| Aprender o grupo pela descrição | Suposição: regras de categorização do Monarch e do Copilot. Conferir em monarchmoney.com e copilot.money | Poupa trabalho na conferência seguinte | A conferência lembra o grupo; "Grupos lembrados" lista e apaga (rodada 2) |
| O que fazer com a sobra ou o estouro | Suposição: "rollover" de orçamento (YNAB, Monarch). Conferir nos sites | Planejar por semana pede um fechamento; sem ele a sobra some sem decisão | "Fechamento da semana": levar, guardar numa meta ou não levar (rodada 2) |
| Metas com valor por mês e previsão | Suposição: objetivos do Mobills e do YNAB. Conferir nos sites | O dono pediu metas de reserva | Tela Metas, com Guardar e Retirar |
| Cópia de segurança em arquivo | Suposição: exportação em CSV é comum (Organizze, YNAB). Conferir nos sites | O dado é do dono e precisa sair do app quando ele quiser | Exportar, restaurar e CSV, em "Mês e ajustes" |
| Funcionar sem internet | Suposição: apps instaláveis costumam abrir sem rede | Lançar na hora não pode depender de sinal | Abre sem rede depois de uma visita; os dados ficam no aparelho e sobem depois |

## Ficou no backlog

| Recurso | De onde vem | Por que não agora | O que falta para entrar |
|---|---|---|---|
| Ligação direta com o banco (Open Finance) | Suposição: Mobills, Organizze e Guiabolso usam ou usaram agregação de contas. Conferir nos sites | Exige um serviço pago de terceiros, uma chave secreta e um servidor: o Real hoje é só um site estático | Há um roteiro separado para essa etapa (`.claude/workflows/open-finance.js`); depende do dono e de revisão de segurança |
| Aviso de conta a vencer por notificação | Suposição: Mobills e Organizze avisam por notificação. Conferir nos sites | Notificação sem o app aberto precisa de servidor para enviar | Por ora o aviso vira tarefa no Aranda, que já é aberto todo dia |
| Fatura de cartão de crédito e dívida com juros | Suposição: Mobills e Organizze têm tela de cartão. Conferir nos sites | É um modelo novo de dados (fatura, fechamento, juros) e o dono ainda não disse se quer | Resposta do dono; depois, desenho do back-end |
| Histórico e comparação entre semanas e meses | Suposição: relatórios existem em quase todos (Mobills, Monarch). Conferir nos sites | O uso do dono é olhar a semana; relatório vem depois do básico estar aprovado | Decisão do CEO; os dados já existem |
| Busca de lançamentos | Suposição: comum em todos | Mesmo motivo do histórico | Uma tela de lista com filtro |
| Tarefa repetida do Aranda com custo | Suposição: lançamento recorrente é comum (Mobills, Organizze) | Depende de ler `todo_recurring` do Aranda, que o Real ainda não lê | Contrato no INTEGRACAO.md e mudança no Aranda |
| Foto do recibo | Suposição: Mobills e Organizze aceitam anexo. Conferir nos sites | Precisa de armazenamento de arquivos e aumenta o dado pessoal guardado | Decisão do dono |

## Recusado

| Recurso | De onde vem | Por que não |
|---|---|---|
| Recomendação de investimento ou de produto financeiro | Suposição: vários apps gratuitos oferecem cartão, empréstimo ou investimento de parceiros | O Real organiza dinheiro e não aconselha; indicar produto exigiria habilitação e cria conflito de interesse |
| Anúncios e ofertas de parceiros | Suposição: modelo comum em app gratuito | App pessoal, de uso próprio; anúncio só atrapalha |
| Nota de crédito e consulta de CPF | Suposição: Serasa e apps de bancos | Fora do propósito e envolve dado sensível de terceiros |
| Senha do banco guardada no app | Suposição: era como alguns agregadores antigos funcionavam, antes do Open Finance | Risco alto; o Real nunca pede senha de banco. A conferência é por arquivo exportado pelo próprio dono |
| Pontuação, sequência de dias e medalhas | Suposição: comum em apps de hábito e em alguns de finanças | Pressiona a abrir o app sem ajudar a decidir; a equipe não usa padrão que empurra a pessoa |
| Várias pessoas na mesma conta, com divisão de despesas | Suposição: Splitwise e o modo casal de alguns apps. Conferir em splitwise.com | O app é de uma pessoa só; muda o modelo de dados e as regras de acesso |
| Câmbio e várias moedas | Suposição: Wallet (BudgetBakers) e Spendee. Conferir nos sites | O dono usa reais; o nome do app é Real |
