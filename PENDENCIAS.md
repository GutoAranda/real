# Pendências do Real

Só o que está aberto em 23/12/2026. Commits conferidos: Real `3a7db6b` (`calmo`), Aranda `ed58914` (`custo-na-rotina`), Manga `6c8eb70` (`integracao-real`). Provas, ordem de publicar e de voltar atrás: fim do `ESTADO.md`. Quadro anterior: `git show 3a7db6b:PENDENCIAS.md`.

**Escopo fechado pelo dono.** O visual foi aprovado em 23/12. Consertos, junção, conselheiro e tutorial estão feitos, e nenhuma conferência achou algo que segure o app. Melhoria nova espera.

## Impede publicar os três

| Id | Aberto | Dono | Pronto quando |
| --- | --- | --- | --- |
| **ROTEIRO-TRES-APPS** | Consertado: o roteiro inteiro sai com 0, 10 de 10, com Aranda `ed58914`, Manga `6c8eb70` e o app do Real igual a `3a7db6b` (`entregas/rodada-5/tres-apps-1a29e45.json`). LEO-21 e LEO-22 são exceções com nome, impressas na saída; outra sobra plantada faz falhar. Rodar com `ARANDA_DIR=<pasta do custo-na-rotina>`: sem isso ele usa outra cópia do Aranda. Falta a Bia conferir | Bia | A Bia repete e o roteiro inteiro sai com 0 |
| **PUB-1** | Regras de acesso no Supabase: ninguém da equipe viu o banco de verdade | Dono | SQL `2026-12-21-real.sql` rodado; proteção por linha ligada em todas as tabelas; área `fotos-corpo` privada; segunda conta de teste vê os três apps vazios |
| **PUB-2** | Outro site no mesmo endereço leria os dados dos três | Dono | Só Real, Aranda e Manga com Pages ligado; a raiz do endereço dá 404 |
| **PUB-3** | Cadastro aberto deixaria um estranho gravar no banco e gastar a chave de IA do Manga | Dono | Cadastro desligado em Authentication |
| **PUB-7** | O Real não tem `main` nem Pages ligado no GitHub | Dono, com a equipe | Passos 3 e 4 da ordem de publicar |
| **D3** | Autorização para publicar (o visual já está aprovado) | Dono | Resposta dele, depois de ver as telas novas de `shots/etapa-final/` (só nesta máquina) |

## Impede ligar o banco (o resto do app funciona)

| Id | Aberto | Dono | Pronto quando |
| --- | --- | --- | --- |
| 4, BANCO-1 | A função `pluggy` nunca rodou de verdade, e o comando de publicar nunca foi testado | Dono; Rafa | Publicada da versão final; caso fictício sai mascarado; sem login ela recusa |
| BANCO-2 | Criar o acesso no Pluggy Passport e os segredos direto no Supabase, nunca em conversa | Dono | "Conferir a ligação" mostra cada banco "em dia"; 5 lançamentos batem com o app do banco, um deles de cartão |

## Decisões da Claudia

| Id | Pergunta |
| --- | --- |
| ENVIO-MANGA | Respondido em 23/12: o envio de `4fb8522` para o `integracao-real` do Manga foi feito pela sessão principal, a pedido do aviso automático de commits não enviados, e contado ao dono (informação da própria sessão principal). Não é o `main` e não publicou nada |
| COPIA | `calmo` e `custo-na-rotina` não estão no GitHub, e o `integracao-real` do Manga está lá sem a junção: o trabalho final só existe nesta máquina. Pedir ao dono autorização para enviar os três ramos, sem tocar em `main`? Recomendo que sim |
| LEO-21 (MANGA-APAGAR-PESO) | "Apagar todos os meus dados", no Manga, responde "Dados apagados", mas medidas e fotos do corpo ficam na conta e os pesos voltam. Já é assim no ar. Recomendo corrigir a frase do botão; apagar de verdade mexe no Aranda e é decisão do dono. No roteiro, aceito pela Claudia como exceção com nome |
| LEO-22 | Sair pelo Real ou pelo Aranda deixa no aparelho `manga:corpo:dono`, só com o código da conta. O aviso de saída do Real também não cita medida do corpo por enviar (ela não se perde). Aceito pela Claudia: exceção com nome no roteiro |

## Aceito pela Claudia, segue conhecido

| Id | Situação |
| --- | --- |
| SB-3-FORA | Custo posto no Aranda, ou lista no Manga, e Real aberto sem o atalho: mostra o número antigo até o app de origem voltar ao foco |
| SB-2-NOME | Conta lançada à mão sem o nome, a mais de 5 dias do vencimento: conta duas vezes. Contorno: marcar em Contas |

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

## Não impede: telas, textos e privacidade

| Id | Aberto |
| --- | --- |
| LEO-23 | Fotos do corpo já enviadas ficam no aparelho depois de Sair, sem aviso. Sugestão: tirar só as que a conta já tem |
| LEO-24 | Desligar o banco só existe junto com "Apagar o que veio do banco". Sugestão: um botão que só pare a busca |
| THEUS-F1 | Na Semana, "Sobram R$ 666 até domingo" e "Faltam R$ 120 para fechar as contas do mês" aparecem juntos. Números certos, um da semana e outro do mês; pode confundir |
| AVISO-CONTAS-ESPERA | Se a semana estoura e o mês fica negativo juntos, o aviso das contas espera a resposta sobre a semana. É a regra de um pedido por vez |
| THEUS-F2, THEUS-F3 | Compras do Manga no tablet e no computador: texto do carrinho desce de linha. Tutorial com o celular deitado: é preciso rolar até "Continuar" |
| T-1 a T-6, TELA-1 | Textos do Theus (`ESTADO.md`) ainda fora da tela; nome quebra em 320 px; `textos.md` incompleto |
| 8, 16a, 16b, TEXTO-PERGUNTA, REAL-BANCO, MANGA-BUSCANDO | Acertos pequenos de texto e botão (detalhe em `git show 8c3f550:PENDENCIAS.md`) |
| 14, LEO-17-3ABAS | `tres-apps.cjs` cobre duas abas só no Real, e nenhum caso com três |
| 19 | Fila para depois: edição do mesmo item, data ao concluir tarefa, valor da conta paga no Aranda, grupo apagado |

## Depende do dono, sem impedir

D1: prazo de 30 dias da cópia à espera (a equipe recomenda manter). D2: no Aranda, a fila da primeira conta fica até 30 dias quando outra entra; manter ou descartar. D6: primeiro uso em celular de verdade, com o campo "O que é" acima de Salvar com o teclado aberto. D7: cartão de crédito e dívida com juros entram? Os envios antigos a `origin/inicio` foram a pedido dele?

**Pedido do dono que fica para depois:** o conselheiro considerar humor (Aranda) e alimentação (Manga). São dados de saúde: só com ele ligando, calculado no aparelho, sem cópia no Real, sem afirmar causa, e depois da orientação do encarregado de privacidade.

**Não verificado por ninguém:** Supabase, Pluggy e conta de verdade; endereço publicado; celular, Safari, app instalado e leitor de tela.
