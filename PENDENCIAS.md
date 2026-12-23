# Pendências do Real

Só o que está aberto, depois da auditoria do Kaká de 23/12/2026 sobre Real `3c2b4c4` (`calmo`), Aranda `fe6a92f` (`custo-na-rotina`) e Manga `0afa9ed` (`integracao-real`). Vereditos, contas e decisões da Claudia: fim do `ESTADO.md`. O quadro anterior está em `git show 3c2b4c4:PENDENCIAS.md`; os números dos itens são os mesmos.

**A rodada não fecha: RAFA-12 e RAFA-11 mostram dinheiro errado na tela.** Nada enviado ao GitHub de `calmo` nem de `custo-na-rotina`, pelo registro local; nada em `main`.

## Bloqueia

| Id | Aberto | Dono | Pronto quando | Evidência |
| --- | --- | --- | --- | --- |
| RAFA-12 | Duas contas com uma palavra igual no nome, uma já marcada à mão: o pagamento da outra, com valor diferente, pesa duas vezes e o app só pergunta o grupo. Tela: restam 5.241, certo 5.359. Com a primeira pausada, encerrada ou apagada, é regressão do `0720716` (`2f78689` acertava). Mantida, já errava em `2f78689` | Rafa; Bia revisa | Conta uma vez e pergunta, com teste para mantida, pausada, encerrada, apagada, recriada com o mesmo nome, virada do mês e as duas marcadas ("Seguro casa" e "Seguro carro"); o sorteio passa a sortear nomes com palavra igual | `fixaForaDoValor` e `contasDe`, em `web/src/of.js`; contas no `ESTADO.md` |
| RAFA-11 | Antigo. (1) Conta **ainda não marcada** e outro nome no banco pesa duas vezes, sem pergunta. Tela: 5.319, certo 5.444. É o caso mais comum. (2) Paga com mais de 5 dias de atraso e com outro nome: o mesmo | Claudia decide; Rafa | O app pergunta também nesses casos, com teste, ou a Claudia aceita por escrito | O mesmo |

## Decisões da Claudia que faltam

| Id | Pergunta | Recomendação |
| --- | --- | --- |
| RAFA-8 | Conta já paga à mão e gasto do banco com OUTRO nome, valor até 5% ou R$ 2, até 5 dias do vencimento: conta uma vez e pergunta. Já está no app | Sim. Conferido por Bia e Kaká |
| RAFA-10 | O custo do RAFA-8: uma compra comum parecida com a conta marcada pesa a menos até a resposta. Conta de 240 e mercado de 243: o mês mostra 7.197; se for outro gasto, o certo é 6.957 | Aceitar junto com o RAFA-8, ou tolerância menor para valor baixo |
| RAFA-9 | A conta apagada guarda o nome até o banco trazer o pagamento, no máximo até o fim do mês seguinte. Já está no app. Apagada em versão antiga não tem nome e segue o limite antigo | Sim, depois de o Léo olhar a privacidade |
| RAFA-6, REAL-APAGAR | Conta criada, marcada e apagada na mesma semana sai de vez: apagar leva a 1.050 e pausar mantém 987, sem aviso na folha. E conta apagada, mas já paga, entra em "Contas" no Mês sem linha na tela Contas | Escrever a regra e avisar na folha |
| BIA-S2 | `conferir-revisao-c5.cjs` sai com 1 no caso 3: 50 do banco e 50 à mão, a 4 dias, mostra 700 e pergunta; o roteiro espera 650. É efeito da DECISAO-2 | Confirmar 700; a Bia atualiza o roteiro com o motivo |
| 17a | Frase sobre os vizinhos na saída: Léo e Theus aprovaram | Confirmar; o diálogo do Real é o modelo |

## Ordens abertas e revisões (não bloqueiam)

| # | Aberto | Dono | Pronto quando |
| --- | --- | --- | --- |
| LEO-17, 17 | A Bia e o Kaká aprovaram a correção da saída. O Léo reprovou antes dela e ainda não releu. **Obrigatório antes de publicar os três** | Léo | Veredito sobre Real `8844536`, Manga `0afa9ed` e Aranda `1498ba8` no `ESTADO.md` |
| RAFA-9 | Nome da conta apagada guardado (privacidade); passagem entre dois aparelhos não testada | Léo; Bia | Veredito e teste com dois aparelhos |
| TEXTOS-NOVOS | "É a conta Ginástica, de R$ 124,90?", "É a conta que você apagou?" e a dica nova de pausar conta paga (RAFA-7) sem o olhar do Theus; barra e cartão do Manga (MANGA-1, MANGA-2) depois da correção, também | Theus | Veredito no `ESTADO.md` |
| 3 | Falta reler `4660dc3` e `aa52482` | Léo (LEO-8, LEO-9, dois aparelhos, campos novos na cópia) | Veredito no `ESTADO.md` |
| SORTEIO-5 | `sorteio-semanas.mjs --n 4000 --contas 40000 --semente 9311` sai com 1, e com 0 em `2f78689`: dois aparelhos, 1.217,88, certo 1.205,32. Achado da Bia, causa não investigada | Rafa | Causa escrita junto do RAFA-3; a semente passa |
| 4 | **Antes de ligar o banco:** publicar de novo a função `pluggy`, para a máscara de CPF e CNPJ valer no servidor | Claudia pede ao dono; Rafa | Função publicada e um caso fictício mascarado |
| 5 | LEO-6b: outras escritas de CPF e CNPJ com espaços passam sem máscara. Melhor antes do item 4 | Rafa | Cobertas, ou escritas no README e em `extrato-mascara.test.js` |
| 7 | V-2: folhas de antes e depois da C3 e da C4 estão velhas | Duda | Refeitas, "abri N de N, commit X" |
| 8 | Theus: V-3 ("guia de ligar o banco" duas vezes seguidas), V-4 (linha encostada em "Fechar"), V-5 (nome do plano repetido, opcional); `textos.md`, linhas 74 e 119 | Theus; Duda | Capturas nos 3 tamanhos e 2 temas |
| 10 | B3 da F6 sem veredito: a descrição do achado não está no repositório (BIA-8). **Segunda vez** | Orquestrador acha o texto; Bia | Veredito no `ESTADO.md` |
| 12 | OF-R4 e OF-R6 sem revisão registrada. **Terceira vez** | Bia e Theus | Veredito por id no `ESTADO.md` |
| 13 | Rodada 5 sem revisão registrada: R5-01, R5-02, R5-03a, c e d, R5-05 (Bia); R5-02a e b, R5-05a e b, R5-07e (Léo); R5-06c a e, textos do aviso de saída (Theus). **Terceira vez** | Bia, Léo, Theus | Veredito por id, ou a Claudia encerra as que o visual calmo substituiu |
| 14 | O roteiro dos três apps só cobre duas abas no Real | Rafa | `node scripts/tres-apps.cjs --so abas` cobre os três |
| 16a | Toque duplo: 350 ms nas duas guardas (`app.js:1794` e `toqueRepetido`, em `of-tela.js:87`; hoje 500). **Decidido, se o teste passar** | Duda | Teste do toque duplo passa com 350; se falhar, fica 500 e volta à Claudia |
| 16b | "Guardar" vira botão comum em meta alcançada (hoje é o principal, `app.js:715`). **Decidido** | Duda | Captura de meta alcançada, 3 tamanhos e 2 temas |
| 17b | Manga: o aviso de saída cobre "Sair mesmo assim" por cerca de 10 s (tablet e PC sempre; celular com dois vizinhos ou pendência própria). "Não foi possível sair agora" também cobre. O botão tem 36 px | Duda | Diálogo como o do Real, "Ficar" e "Sair", com 44 px |
| ARANDA-SAIDA | Aranda, com pendência própria e dos vizinhos: "serão PERDIDAS" e "ficam neste aparelho" parecem falar da mesma coisa | Duda | "Sair sem enviar?"; "O Aranda tem {n} alterações que ainda não foram para a conta. Se sair agora, elas se perdem."; em outro parágrafo, "O que falta enviar do Real e do Manga fica guardado neste aparelho."; "Ficar" e "Sair mesmo assim". O mesmo no Manga |
| LEO-18 | O aviso sobre os vizinhos é calculado uma vez, antes de sair. O que o vizinho ganhar durante a saída lenta fica guardado, mas sem aviso na hora | Rafa | Aviso na entrada, ou decisão de aceitar |
| 19 | **Nada agora.** Ordem da Claudia: (1) duas edições do mesmo item; (2) data ao concluir tarefa e leitura de 45 dias; (3) valor da conta paga no Aranda (OF-R4-A3); (4) grupo apagado e "Outros" | Claudia abre, nessa ordem | Cada um vira ordem |
| LEO-17-3ABAS | A Bia conferiu três abas do mesmo app (Real, Manga e Aranda com "Ficar"): passou. A conferência `saida` de `tres-apps.cjs` só usa duas | Rafa | O caso na conferência `saida`, nos três apps |
| RAFA-2 | Dois aparelhos: `of.visto` vale inteiro o do lado que mudou por último, e a anotação do outro se perde; pode sobrar a diferença entre os dois valores | Rafa; Léo | Mescla por anotação, sem desfazer o Desfazer |
| RAFA-3, BIA-S1 | Dois aparelhos: um cria a conta e diz "É o mesmo"; o outro, antes de sincronizar, liga o mesmo lançamento ao banco. O valor digitado fica **para sempre**, sem pergunta (não "até a busca seguinte"). Conta de 400, 420 à mão, 381 no banco: mês 4.230, certo 4.269; semana 910, certo 923. Na ordem inversa a busca corrige. Já existia em `c45ad5f`. É o que derruba `sorteio-semanas.mjs` (sementes 90417, 11 e 4) | Rafa | Teste nas duas ordens; as duas sementes saem com 0 |
| TEXTO-PERGUNTA | A mesma pergunta tem duas redações: "É o mesmo?" / "Não, é outro" (conta apagada antes da resposta) e "É o que já entrou?" / "É outro" | Duda | Unificada pela segunda |
| REAL-BANCO | Com banco ligado, a pergunta de plano e conta abre em "Do banco" e termina em "Nada pendente do banco" | Duda | Texto que sirva para as duas origens |
| MANGA-BUSCANDO | Enquanto busca, Compras mostra "0 de 0" e Hoje "Nada registrado ainda hoje". A faixa usa cor de alerta | Duda | Contagens e vazios escondidos enquanto busca; tom neutro |
| LEO-10, 11 | Respostas contrárias em dois aparelhos: vale uma sem aviso; a conta pode seguir marcada como paga | Rafa | Vale a mais nova, ou pergunta de novo |
| LEO-12 | "Apagar o que veio do banco" deixa o id da transação em `gem`. Segue aberto: o Léo confirmou com teste | Rafa; Léo | Campo sai no apagar, com teste |
| LEO-14 | O mesmo do LEO-12 com `pm`, se o outro aparelho anota o par depois do apagar: `limparApagados` não limpa. Só sobra o id, sem valor nem nome | Rafa; Léo | Campo sai no apagar, com teste |
| LEO-15 | `SUMIU` (`web/src/app.js`) não é zerado ao trocar de conta na mesma aba. Só lido pelo Léo; sem efeito visto em número | Rafa | Zerado na troca, com teste |
| LEO-13 | Conta apagada: o lançamento pode seguir dizendo "já está em Contas". Só lido no código, antes da última correção | Rafa | Rótulo só com a conta existindo |
| T-1, TELA-1 | Contas diz "Ela ainda não foi paga" e "Falta pagar" enquanto a linha pergunta "é o que já entrou?" | Duda | Textos do Theus (`ESTADO.md`) na tela |
| T-2, T-3 | "Casa parece a conta “Luz”" usa o grupo como nome; "desta semana" fala da semana passada | Duda | Textos do Theus (`ESTADO.md`) na tela |
| T-4, T-5 | "Planos desta semana": nome quebra em 320 px; "Responder" tem 36 px de altura | Duda | Botão na linha de baixo abaixo de 360 px; 44 px |
| T-6 | `textos.md` sem os textos de "É o que já entrou?" e "É a mesma coisa?" | Theus | Iguais à tela |

## Depende do dono (pela Claudia)

| # | O quê | Como ele confere |
| --- | --- | --- |
| D1 | Prazo de 30 dias da cópia à espera (suposição nos três apps, `COPY_WAIT_DAYS`); a equipe recomenda manter | Responde sim ou outro número |
| D2 | Aranda: quando outra conta entra, a fila da primeira fica até 30 dias (Real e Manga descartam) | Escolhe manter ou descartar; README e aviso do Aranda seguem a resposta |
| D3 | Aprovação visual do app calmo pronto (Mês, Ajustes, Bancos, Lançar, Do banco), do custo na tarefa do Aranda e dos avisos de entrada dos três apps | Montagens em `shots/para-o-dono/` (só nesta máquina, fora do git). As folhas de antes e depois em `entregas/calmo/frontend/folhas/` estão velhas (item 7). No Aranda, `shots/custo/`; avisos nas pastas `frontend/` de cada repositório |
| D4 | Nenhum outro repositório da conta com Pages ligado (condição 1 do Léo) | 5 minutos: abrir `conta.github.io/` e esperar 404; Settings, Pages de cada repositório |
| D5 | Regras de acesso do banco nas três tabelas (`real_docs`, `todos`, `manga_docs`) | Entrar com uma segunda conta de teste e ver que não enxerga nada da primeira |
| D6 | Uso com a conta de verdade, em aparelho de verdade, com extrato do próprio banco. No celular, abrir Lançar, Parcelar, e ver se o campo "O que é" fica acima de Salvar com o teclado aberto | Ninguém da equipe viu: tudo foi provado com banco fictício e navegador de teste |
| D7 | Os 5 envios antigos a `origin/inicio` (rodadas 1 e 2) foram a pedido dele? Cartão de crédito e dívida com juros entram? | Resposta registrada aqui |

**Não verificado por ninguém:** se o GitHub tem os branches `integracao-real` e `custo-na-rotina` (os clones daqui não mostram, ver `ESTADO.md`); conta e banco de verdade; endereço publicado; celular, app instalado e leitor de tela; aba congelada em navegador de verdade (só simulação).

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
