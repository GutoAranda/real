# Relatório final da Claudia (CEO) sobre o Real

Data: 22/12/2026. Tudo abaixo foi feito com dados fictícios e sem publicar nada.

## 1. Em três linhas

- O Real saiu de protótipo e virou um app com marca própria, visual no nível do Aranda, layout para celular, tablet e PC, e as contas da semana testadas (64 testes passando, build ok).
- **Não está pronto para publicar.** Fechei a última rodada como "não aprovado": sobraram 16 ordens pequenas no Real (2 mostram informação errada, 1 é de segurança) e nada foi testado com a sua conta de verdade.
- O Aranda e o Manga ganharam as mudanças de integração em branch local, prontas para você olhar. Publicar os três juntos depende de você aprovar essas mudanças.

## 2. Decisões e por quê

**Ordem de prioridade que usei:** seu pedido primeiro (marca e design), depois o que quebra confiança (conta errada, perda de dado, privacidade), depois clareza, e novidade por último.

**O que veio da pesquisa de mercado e entrou:**
- Extrato que reconhece as contas fixas, para o aluguel não contar duas vezes.
- "Vence nesta semana" na tela Semana, com botão para criar a tarefa de pagar no Aranda. É o nosso lembrete, sem precisar de servidor.
- Compra parcelada direto no Lançar.
- Exportar e restaurar os dados (cópia de segurança).
- Fechamento da semana, mostrando a sobra ou o estouro da semana passada.
- "Grupos lembrados": dá para ver e apagar o que o app aprendeu ao importar extrato.

**O que avaliei e recusei, com o motivo:**
- Orçamento por categoria com limite em cada uma: troca o seu número semanal por uma dúzia de números mensais.
- Patrimônio e investimentos: o Real organiza gasto e não dá conselho de investimento.
- Cartão completo com fatura, limite e bandeira: muito cadastro para pouco ganho; a compra parcelada cobre o que importa.
- Desafios, calculadoras e ofertas de crédito: ruído, e abrem porta para padrão enganoso.
- Compartilhamento em família e notificações próprias: o app é individual e não tem servidor.
- Busca, histórico de semanas e conta anual (IPVA, IPTU): fazem sentido, mas ficaram no backlog para a rodada não inchar.
- Dívida com juros e fatura de cartão: ficaram esperando sua resposta.

**Open Finance:** na pesquisa eu recomendei não copiar a sincronização bancária automática, porque pede servidor e guarda de credenciais. Não entrou nesta rodada. Existe no repositório um roteiro separado para a etapa de Open Finance (`.claude/workflows/open-finance.js`), para rodar depois desta. Essa decisão é sua e vale sobre a minha recomendação; esta rodada não implementou nada disso.

**Outras decisões:**
- Onde a auditoria e o DESIGN.md discordaram (letra mínima de 12 ou 13 px, o "R$" mais leve), valeu o DESIGN.md.
- Saída entre apps: cada app limpa só a própria cópia no aparelho. Recusei o Real apagar o que é do Aranda ou do Manga, porque poderia perder alteração ainda não enviada. A Duda recusou a ordem contrária nos vizinhos pelo mesmo motivo, e concordo.
- Publicar os três no mesmo endereço ficou bloqueado até os vizinhos pararem de apagar os arquivos uns dos outros. Isso já está corrigido nos branches (seção 5), mas não publicado.
- Recusei também: barrar depósito acima do alvo da meta, recusar nomes repetidos, e reverter o rótulo "20 mi" do gráfico (o valor exato aparece no cartão).
- Agente novo: continuo recomendando um só, "integração e dados", para cuidar do combinado entre os três apps. Criar é decisão sua; não criei.

## 3. O que cada especialista fez

- **Theus (marca e design):** nome Real, símbolo (hexágono verde com anel e um gomo amarelo), ícones do app, paleta, fontes Jost e Figtree, o DESIGN.md inteiro e a revisão das telas a cada rodada. Aprovou o design na rodada 3 com 2 ajustes pequenos ainda abertos.
- **Duda (front-end):** todas as telas no novo visual, navegação de celular, tablet e PC, as folhas (Lançar, extrato, fechamento, grupos lembrados) e as mudanças no Aranda e no Manga.
- **Rafa (back-end):** as contas da semana com teste, extrato que não duplica fixa nem aceita data impossível, parcelas ligadas ao lançamento, cópia de segurança que confere tudo que entra, cópia do aparelho ligada à conta, e o contrato entre os apps por escrito (INTEGRACAO.md).
- **Bia (qualidade):** usou o app como usuária tentando quebrar. Achou, entre outros, o extrato com ano absurdo, o endereço que não trocava a tela e os dois defeitos que ainda estão abertos (seção 6).
- **Léo (segurança e privacidade):** achou o arquivo de cópia adulterado que executava código (corrigido), os apps apagando arquivos uns dos outros e a cópia do Manga sem dono (corrigidos nos branches dos vizinhos).
- **Kaká (projetos):** backlog, critérios de pronto e auditoria de cada rodada. As 15 ordens da rodada 3 passaram, uma delas pela metade.
- **Eu (Claudia):** pesquisa de mercado, prioridades, ordens e as três decisões de "não aprovado".

## 4. O que foi verificado, e o que não foi

**Conferi eu mesma hoje:**
- `npm test` no Real: 64 de 64 passam.
- `npm run build` no Real: passa.
- Testes do Aranda no branch novo: 125 de 125. Testes do Manga no branch novo: 25 de 25.
- Abri 6 capturas: Semana no celular claro e no PC escuro, a Semana com valor vindo do Manga no tablet, Tarefas do Aranda com custo, Compras do Manga com valor pago e o ícone. Texto legível, nada estourando. Nas capturas de página inteira a barra de baixo aparece no meio da tela; é efeito da captura, não do app.
- No código: o guardião de arquivos do Aranda e do Manga, nos branches novos, só apaga o que é do próprio app.
- No código: o ponto de segurança do endereço (`VIEWS[h]`) **continua aberto** no Real, nas linhas 476, 491, 494 e 1078 de `web/src/app.js`.

**Verificado pela equipe, que eu não refiz:** os roteiros de tela nos 3 tamanhos e 2 temas, troca de conta, dois aparelhos, abrir sem rede, e as demais capturas (são 994 arquivos em `shots/`; olhei 6).

**Não verificado por ninguém:**
- Nada com a sua conta: entrada, Supabase de verdade, regras de acesso, criar e concluir tarefa no Aranda real.
- Os três apps publicados juntos no mesmo endereço.
- Celular físico, instalação como app e leitor de tela.
- Um extrato do seu banco (só arquivos fictícios).
- Câmera e código de barras do Manga com a nova política de segurança.
- As fontes da pesquisa de mercado são páginas de divulgação; ninguém testou os apps concorrentes.

## 5. Mudanças nos apps vizinhos

Foram feitas depois da minha decisão final, em branch local `integracao-real` em cada um, sem publicar e sem SQL novo. Os originais (`main` do Aranda e `claude/manga-inicial` do Manga) estão intactos. Os patches estão em `/home/user/real/patches/`.

**Aranda (2 commits):**
- A Rotina mostra o custo planejado no Real ao lado da tarefa, na folha da tarefa e na Agenda. Só lê; não muda a tabela de tarefas.
- Atalhos para o Real e o Manga na navegação, desligados até você dizer a pasta de cada app.
- Para de apagar os arquivos guardados pelos outros dois apps.
- Mesma proteção de conteúdo do Real, e um conserto num link de nota de exercício que aceitava qualquer endereço.
- Atenção: com os atalhos ligados, a barra de baixo passa de 4 para 6 itens. É mudança visual na tela de referência e precisa da sua aprovação.

**Manga (1 commit):**
- Cada ida ao mercado mostra "Reservado para esta ida", lido do Real, e pede "Quanto custou?" quando tudo foi comprado. O Real usa esse valor como sugestão, que você confere antes de lançar.
- A cópia no aparelho passa a ter dono: outra conta no mesmo navegador não herda seus dados de alimentação.
- Para de apagar os arquivos dos outros apps, e ganhou a mesma proteção de conteúdo.
- Risco: quem tiver dado antigo nunca enviado e a conta vazia perde esse dado na primeira abertura.

**Real (1 commit, no branch `manga-valor-pago`):** mostra "Feito no Manga. Lá consta R$ X. Confira e lance." Nada é lançado sozinho.

**Não foi feito:** abrir o Real na semana exata da tarefa (o Real ainda não entende isso), e a convergência visual do Manga com os outros dois.

## 6. Pendências que dependem de você, em ordem

1. **Envios antigos ao GitHub.** O registro mostra 5 envios para `origin/inicio`, até o commit `7248f4c`. Isso contraria a regra "nada é publicado" e não consegui estabelecer quem enviou. Diga se foi a seu pedido. Não mexi no remoto.
2. **Aprovar o visual.** Capturas `r3-depois-*` (Real), `aranda-depois-*`, `manga-depois-*` e o ícone, em `/home/user/real/shots/`.
3. **Autorizar mais uma rodada curta no Real** para as 16 ordens que ficaram. As que importam mais:
   - previsão de meta que cai um mês depois do prazo;
   - valor típico do mercado que muda a ida prevista para um valor que você não digitou;
   - o ponto de segurança do endereço;
   - a cópia que espera a conta voltar guardar só o pendente, por 30 dias;
   - esconder números com cara de CPF ou CNPJ na anotação do extrato;
   - dois ajustes de design na linha de apoio dos itens.
4. **Arrumar a casa no repositório do Real.** O branch atual é `manga-valor-pago`, um commit à frente do `inicio`; o `PENDENCIAS.md` está modificado sem commit; a pasta `patches/` e este relatório estão fora de commit. Quatro servidores de preview de outros agentes seguem ligados (ids 977, 11471, 11824 e 14064); não encerrei porque não são meus.
5. **Confirmar a pasta de cada app** no endereço comum. Os atalhos entre os três só ligam depois disso.
6. **Revisar e publicar as mudanças do Aranda e do Manga**, se aprovar.
7. **Rodar o SQL** (`supabase/2026-12-21-real.sql`) e **testar com a sua conta** e com um extrato do seu banco. Diga também se o banco exporta CSV sem cabeçalho.
8. **Decidir:** dívida com juros, fatura de cartão, a etapa de Open Finance e o agente "integração e dados".

Resumo sincero: a base ficou boa e dá gosto de ver, mas eu não publicaria hoje. Com a rodada curta do item 3 e o seu teste na conta real, aí sim.
