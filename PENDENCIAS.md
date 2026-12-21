# Pendências do Real

Auditoria de 21/12/2026, feita no modo demonstração (`?demo`). Evidências: `npm test` (16 de 16 passam), `npm run build` (ok, JS de 284 kB), 30 capturas em `shots/auditoria/` (5 telas, 3 tamanhos, 2 temas) e um roteiro de uso (lançar, planejar, importar extrato) sem erro no console.

Não verificado, por falta de acesso à conta: entrada com senha, sincronização com o Supabase, leitura e escrita reais no Aranda e no Manga, instalação no celular.

## Escopo pedido

| Pedido do dono | Status | Evidência |
|---|---|---|
| App parecido com o Aranda, para finanças | Parcial | Mesmas fontes (Jost e Figtree) e mesma conta. Cores, pesos de letra e layout de PC diferem (ver abaixo). |
| Nome do app é Real | Parcial | Título, manifesto, README e textos dizem Real. O símbolo ainda é a moeda com "T" de Tostão: logo no topo, ícone da aba Semana, `icon.svg` e os 4 PNG (não foram refeitos). |
| Revisar todo o design, bem parecido com o Aranda | Faltando | Paleta azul-noite e dourado, o Aranda usa calcário, basalto e verde. Títulos em peso 600 e 700, o Aranda usa 500. Tamanhos em px, o Aranda em rem. |
| Funcionar em celular, tablet e PC | Parcial | Sem estouro lateral em nenhum tamanho. Em 820 e 1280 px o app é uma coluna de celular de 520 px no meio da tela; o Aranda tem barra lateral e várias colunas a partir de 900 px. |
| Planejar por semana | Feito | Tela Semana: "Livre nesta semana", por dia, gasto e reservado; navegação entre semanas; dia de início configurável. |
| Lançar na hora | Feito | Botão +: valor e grupo. No roteiro, o livre caiu de R$ 57,93 para R$ 32,43 após lançar R$ 25,50. |
| Importar extrato para conferir | Feito | CSV fictício de 2 linhas lido, grupo sugerido, duplicado desmarcado (testes 14 a 16). Só testado com arquivos fictícios. |
| Gastos do dia a dia | Feito | Lançamentos e "Para onde foi" por grupo. Falta busca e visão de semanas ou meses anteriores lado a lado. |
| Contas fixas e assinaturas | Feito | Tela Fixas com "pago" por mês. Sem aviso de vencimento. |
| Parcelas e dívidas | Parcial | Parcela N de M, término e saldo. Dívida com juros, sem número fixo de parcelas ou fatura de cartão não são tratadas. |
| Metas de reserva | Feito | Valor, prazo ou valor por mês, depósitos e previsão de chegada. |
| Aranda: criar atividade na rotina com custo planejado | Parcial | No demo, cria, reserva o valor e conclui. Escrita real na tabela `todos` não verificada. O Aranda não mostra o custo nem sabe do Real. Tarefas repetidas (`todo_recurring`) e horário (`todo_plan`) são ignorados. |
| Integrar com o Manga | Parcial | Lê a lista de compras e cria "Ida ao mercado" com valor estimado (só leitura). O Manga não mostra nem recebe nada do Real. |
| App irmão, mesma conta | Não verificado | Código usa o mesmo projeto Supabase; SQL de `real_docs` pronto, ainda não rodado pelo dono. |
| Recursos de apps similares do mercado | Faltando | Nenhuma pesquisa registrada no repositório. |
| Mudanças no Aranda e no Manga | Faltando | Os dois repositórios estão sem alteração e sem branch novo. |
| Guardar os agentes para outros projetos | Parcial | 7 definições em `.claude/agents/` e o fluxo em `.claude/workflows/`. Em commit (570e09a), mas só neste repositório; para outros projetos é preciso copiar a pasta. |

## Backlog (em ordem)

Precisa:

1. Troca de nome em commit: feito durante a auditoria (commit 570e09a no branch `inicio`). Resta só este arquivo fora de commit.
2. Marca Real: símbolo, logo e ícones. Dono: marketing e design, depois front-end. Aceite: nenhum "T" no topo, na barra, no `icon.svg` nem nos PNG (192, 512, mascarável, apple); legível em 16 px e nos dois temas.
3. Sistema visual alinhado ao Aranda. Dono: marketing e design define, front-end aplica. Aceite: tabela de cores, tamanhos e pesos lado a lado com `styles.css` do Aranda; capturas antes e depois nos 3 tamanhos e 2 temas.
4. Layout de tablet e PC. Dono: front-end. Aceite: a partir de 900 px, navegação lateral e conteúdo em mais de uma coluna, como no Aranda; folhas viram janela central.
5. Áreas de toque e leitura. Dono: front-end. Aceite: nenhum botão abaixo de 44 px (hoje: caixa "pago" 26x26, botões pequenos 36, título da meta 29); nenhum texto abaixo de 13 px (hoje 12 na tela Semana).
6. "Feito" só conclui a tarefa no Aranda depois de salvar o valor. Dono: front-end. Aceite: abrir "Feito" e fechar a folha não altera a tarefa. Hoje conclui antes de confirmar.
7. Confirmação ou desfazer ao excluir lançamento, fixa, meta e grupo. Dono: front-end. Aceite: toda exclusão pode ser desfeita.
8. Acessibilidade das folhas. Dono: front-end. Aceite: foco preso na folha aberta, volta ao botão de origem ao fechar, avisos lidos por leitor de tela.
9. Sincronização segura entre aparelhos. Dono: back-end. Aceite: teste que mostra que editar o mesmo mês em dois aparelhos não apaga lançamentos (hoje o documento inteiro é sobrescrito); `updated_at` usado na leitura.
10. Cópia de segurança. Dono: back-end. Aceite: exportar e importar todos os dados em arquivo, testado com dados fictícios.
11. Aranda mostra o custo. Dono: front-end, em branch novo do Aranda, por ordem do CEO. Aceite: tarefa com custo exibe o valor e um atalho para o Real; testes do Aranda passam.
12. Manga e Real nos dois sentidos. Dono: front-end, em branch novo do Manga, por ordem do CEO. Aceite: a lista de compras mostra o valor reservado da ida; ao concluir a compra, o valor pago chega ao Real.
13. Atalho entre os três apps. Dono: front-end. Aceite: de cada app se chega aos outros dois em um toque.
14. Pesquisa de mercado com decisão. Dono: CEO. Aceite: lista de recursos avaliados, cada um com "entra", "depois" ou "não", e o motivo.
15. Revisão de segurança e privacidade. Dono: segurança. Aceite: regras de acesso do SQL revisadas, saída da conta limpa os dados do aparelho, descrição de extrato tratada como dado pessoal.
16. Teste completo. Dono: QA. Aceite: roteiro automático no demo cobrindo as 5 telas e as folhas, nos 3 tamanhos e 2 temas, sem erro no console.

Seria bom (decisão do CEO):

17. Aviso de conta a vencer (o `sw.js` já recebe notificações, mas nada as envia).
18. Dívida com juros e fatura de cartão.
19. Tarefas repetidas do Aranda com custo (ex.: toda semana).
20. Fechamento da semana: resumo e o que fazer com a sobra ou o excesso.
21. Histórico: comparar semanas e meses, busca de lançamentos.
22. Reduzir o JS de 284 kB (a maior parte é a biblioteca do Supabase).

## Riscos

- Tudo que toca a conta real está sem verificação. O primeiro uso pode revelar erro de permissão, principalmente a criação de tarefas no Aranda.
- O Real escreve na tabela `todos` do Aranda. Um erro ali afeta a rotina do dono.
- Mudar o Aranda e o Manga é mexer em apps em uso; exige branch, testes dos próprios apps e aprovação.
- Sincronização por documento inteiro: uso em dois aparelhos ao mesmo tempo pode perder lançamentos.
- Importação só testada com arquivos fictícios; o formato do banco do dono pode não ser lido.
- Troca de paleta e de layout é grande; sem aprovação por capturas, há risco de retrabalho.
- "Perfeito" não tem critério. Proposta: pronto é quando os itens 1 a 16 tiverem o aceite cumprido.

## Depende do dono

- Rodar `supabase/2026-12-21-real.sql` no SQL Editor do projeto.
- Criar o repositório no GitHub, ativar o Pages e publicar (ninguém aqui tem acesso de escrita).
- Aprovar por capturas: símbolo e ícone, nova paleta, layout de PC.
- Autorizar e publicar as mudanças no Aranda e no Manga.
- Testar com a conta real e com um extrato do próprio banco, sem enviar o arquivo a ninguém.
- Dizer se cartão de crédito e dívida com juros entram nesta rodada.
