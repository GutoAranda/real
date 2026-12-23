# Pendências do Real

Só o que está aberto em 23/12/2026, com o que cada item impede. Commits conferidos: Real `8c3f550` (`calmo`), Aranda `750d6dc` (`custo-na-rotina`), Manga `4fb8522` (`integracao-real`). Vereditos, contas e a ordem de publicar: fim do `ESTADO.md`. Quadro anterior: `git show 8c3f550:PENDENCIAS.md`.

**Escopo fechado pelo dono:** o app sai completo, com o banco. Nada de melhoria nova; o que está em "Não impede" espera.

## Impede publicar os três

| Id | Aberto | Dono | Pronto quando |
| --- | --- | --- | --- |
| **PUB-5** | O Manga que está no ar (`main`, `6299acd`) tem 16 commits que o Manga conferido não tem: plano de várias semanas, refeições configuráveis, Corpo com fotos, telas de abertura. Publicar o conferido por cima **perde dado**: ao gravar a cozinha, ele joga fora o plano, as refeições, o Corpo e o período de compras. Juntar dá conflito em `web/src/app.js` (16 trechos), e `docs.js` precisa aceitar os campos novos | Rafa; Bia e Léo conferem | `origin/main` dentro de `integracao-real`; teste em que os campos novos vão e voltam, com dois aparelhos; `npm test`, build e `tres-apps.cjs` inteiro nos commits novos |
| **PUB-6** | O Aranda no ar (`5a0417f`) tem 1 commit a mais (busca no TikTok). Conflito pequeno em 3 arquivos; ensaiei em cópia: 203 testes, 0 falhas, build com saída 0 | Rafa | Junção feita em `custo-na-rotina`, `npm test` e build |
| **PUB-1** | Regras de acesso no Supabase: ninguém da equipe viu o banco de verdade | Dono | SQL `2026-12-21-real.sql` rodado; proteção por linha ligada em todas as tabelas; segunda conta de teste vê os três apps vazios |
| **PUB-2** | Outro site no mesmo endereço leria os dados dos três | Dono | Só Real, Aranda e Manga com Pages ligado; a raiz do endereço dá 404 |
| **PUB-3** | Cadastro de novos usuários aberto deixaria um estranho gravar no banco e gastar a chave de IA do Manga | Dono | Cadastro desligado em Authentication |
| **PUB-7** | O Real não tem `main` nem Pages ligado no GitHub | Dono, com a equipe | Passos 3 e 4 da ordem de publicar |
| **D3** | Aprovação do visual e autorização para publicar | Dono | Resposta dele sobre `shots/versao-completa/` (só nesta máquina) |

## Impede ligar o banco (o resto do app funciona)

| Id | Aberto | Dono | Pronto quando |
| --- | --- | --- | --- |
| LEO-20 | `OPEN-FINANCE.md`, linha 665, manda publicar a função pelo branch antigo `open-finance`, sem a máscara nova de CPF e CNPJ | Rafa | A linha aponta para a versão final |
| 4, BANCO-1 | A função `pluggy` nunca rodou de verdade, e o comando de publicar nunca foi testado | Dono; Rafa | Publicada da versão final; caso fictício sai mascarado; sem login ela recusa |
| BANCO-2 | Criar o acesso no Pluggy Passport e os segredos direto no Supabase, nunca em conversa | Dono | "Conferir a ligação" mostra cada banco "em dia"; 5 lançamentos batem com o app do banco, um deles de cartão |

## Decisões da Claudia

| Id | Pergunta | O que impede |
| --- | --- | --- |
| **MARCAR-VALOR** | Sem banco: conta "Academia" de 109, a pessoa lança 113,60 e aceita "Marcar Academia como paga", o botão principal. O app guarda 109: o mês mostra 6.119, certo 6.114,40. Vale para diferença de até 5% (conta de 187, de 177,70 a 196,30). Já era assim em `a96d2db`. Contorno: "Lançar mesmo assim" e depois "É o mesmo" | É dinheiro errado, pouco, em situação comum. **Decidir se segura o app.** Recomendo corrigir junto do PUB-5: marcar com o valor digitado |
| SB-3-FORA | Pôr custo no Aranda, ou lista no Manga, e abrir o Real sem o atalho: ele mostra o número sem o custo (1.400, certo 1.320) até o app de origem voltar ao foco, sem avisar | Nada, se aceito |
| SB-2-NOME | Lançado à mão sem o nome da conta, a mais de 5 dias do vencimento: conta duas vezes sem perguntar. Contorno: marcar como paga em Contas | Nada, se aceito |
| RAFA-11 | Confirmar os 20 dias de atraso | Nada |
| REAL-APAGAR, BIA-S2, 17a | Regra da conta apagada já paga em "Contas"; confirmar 700 no caso 3 da C5; confirmar a frase da saída | Nada |

## Não impede: casos raros

| Id | Aberto |
| --- | --- |
| MARCADA-MENOR | Conta marcada como paga e lançada de novo por valor menor: "É o mesmo" mantém o valor da conta (5.413, certo 5.450) |
| MARCADA-LONGE | Conta marcada num dia e lançada à mão a mais de 5 dias dali: conta duas vezes sem perguntar |
| ATRASO-VIRA-MES-SEGUINTE | Conta do começo do mês paga com mais de 20 dias de atraso, com outro valor: a pergunta vai para a do mês seguinte |
| SORTEIO-31337 | Duas contas parecidas com o mesmo nome no banco: valor trocado entre meses até responder |
| RAFA-2, RAFA-3, BIA-S1, SORTEIO-5 | Dois aparelhos: anotação ou valor de um pode se perder ou ficar errado. No RAFA-3 fica para sempre (mês 4.230, certo 4.269). Causa do SORTEIO-5 não investigada |
| LEO-10, LEO-11 | Respostas contrárias em dois aparelhos: vale uma, sem aviso |
| LEO-12-GEM | O mesmo gasto lançado em dois aparelhos conta duas vezes depois de "Apagar o que veio do banco" |
| LEO-19 | Três abas do Real sem envio: um gasto que a pessoa aceitou perder fica no aparelho por até 30 dias e pode voltar (2 em 54) |
| RAFA-13 | Conta apagada sem estar paga em mês que já passou: o pagamento atrasado conta a mais |
| RAFA-14, RAFA-15 | Extrato em arquivo não pergunta pela conta de outro nome; "É uma conta do mês" sem semana aberta não mostra o efeito antes |
| RAFA-9-a, RAFA-9-b | Nome da conta apagada: o prazo pode passar do que o guia diz, e ele vai na cópia baixada mesmo sem banco |
| LEO-6b, LEO-12 | Número de 9 algarismos com mais dois ao lado é escondido como CPF; o id da transação apagada fica na lista de exclusões, sem valor nem nome |
| LEO-13, LEO-15, LEO-18, ARANDA-AJUSTES | Rótulo "já está em Contas" de conta apagada; aviso não zerado na troca de conta; ganho do vizinho durante a saída sem aviso; Aranda avisa 1 alteração que a pessoa não fez |

## Não impede: telas, textos, testes e revisões antigas

| Id | Aberto |
| --- | --- |
| T-1 a T-6, TELA-1 | Textos do Theus (`ESTADO.md`) ainda fora da tela; nome quebra em 320 px; `textos.md` incompleto |
| 8, 16a, 16b, TEXTO-PERGUNTA, REAL-BANCO, MANGA-BUSCANDO | Acertos de texto e botão já decididos ou pequenos (detalhe no quadro anterior) |
| 7, THEUS-V1 | Folhas e montagens antigas; mostrar ao dono só `shots/versao-completa/` |
| 14, LEO-17-3ABAS | `tres-apps.cjs` cobre duas abas só no Real, e nenhum caso com três |
| 10, 12, 13 | B3 da F6, OF-R4, OF-R6 e itens da rodada 5 sem revisão registrada. **Quarta vez:** proponho a Claudia encerrar os que o visual calmo substituiu |
| 19 | Fila da Claudia para depois: edição do mesmo item, data ao concluir tarefa, valor da conta paga no Aranda, grupo apagado |

## Depende do dono, sem impedir

D1: prazo de 30 dias da cópia à espera (a equipe recomenda manter). D2: no Aranda, a fila da primeira conta fica até 30 dias quando outra entra; manter ou descartar. D6: primeiro uso em celular de verdade, com o campo "O que é" acima de Salvar com o teclado aberto. D7: cartão de crédito e dívida com juros entram? Os envios antigos a `origin/inicio` foram a pedido dele?

**Não verificado por ninguém:** Supabase, Pluggy e conta de verdade; endereço publicado; celular, Safari, app instalado e leitor de tela.

## Diretrizes do dono para as próximas etapas (22/12/2026)

1. **Open Finance é prioridade e serve à automação.** Palavras do dono: "a ideia é dar o máximo de automação no processo de lançamento, com o user agindo mais como um copiloto do que um preenchedor de dados o tempo todo". O detalhe está no roteiro `.claude/workflows/open-finance.js`.
2. **O Real também é conselheiro.** Palavras do dono: "o app também precisa considerar feedbacks importantes para o user no processo de educação financeira, como um conselheiro, ele pode eventualmente considerar dados do aranda e do manga para isso, como variações de humor alimentação etc". Etapa posterior ao Open Finance (depende de lançamentos chegando sozinhos). A definir pela Claudia com a equipe, com estes limites desde já:
   - observação com base no que o próprio dono registrou, dita com clareza e sem culpar; é educação financeira, não recomendação de investimento nem diagnóstico de saúde;
   - humor e alimentação são dados sensíveis de saúde: o cruzamento é opcional, ligado pelo dono, calculado no aparelho, e o Real não guarda cópia desses dados (lê do Aranda e do Manga pelo contrato do INTEGRACAO.md);
   - correlação não é causa: só afirmar padrão com volume de dados suficiente, e dizer quando não há;
   - poucas observações e úteis: o lugar normal é o fechamento da semana. Ajuste do dono: "o aviso pode acontecer fora do bloco semanal, desde que haja uma razão considerável". Fora do fechamento, só com motivo forte e dito na hora (ex.: ritmo de gasto que estoura a semana antes de quinta, conta fixa sem saldo previsto, padrão que se repete e ainda dá tempo de agir). A equipe define os gatilhos e o limite de frequência.
3. **Tutorial de primeiro acesso.** Palavras do dono: "vou precisar que esse app tenha um tutorial de primeiro acesso, ele é muito amplo e como usuário final vou precisar entender como funciona antes de começar, meu papel, etc". A definir pela Claudia com o Theus e a Duda, com estes pontos de partida:
   - explica o método (a semana, o "livre"), o que o app faz sozinho e qual é o papel do dono como copiloto (conferir dúvidas, fechar a semana, decidir);
   - curto, pulável e reabrível depois em "Mês e ajustes"; usa os dados fictícios do modo demonstração para mostrar o app cheio antes de a pessoa preencher o seu;
   - termina na configuração inicial (renda, fixas, conectar banco), para o primeiro acesso já sair com o app funcionando;
   - deve ser escrito depois do Open Finance e do conselheiro estarem definidos, para descrever o app como ele ficou, e vale para os três tamanhos e os dois temas.
