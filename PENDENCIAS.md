# Pendências do Real

Só o que está aberto, depois da auditoria final da rodada calmo (Kaká, 22/12/2026), sobre builds meus: Real `19a7234` (`calmo`), Aranda `eba55f5` (`custo-na-rotina`), Manga `47779a7`. Saídas: `entregas/calmo/projetos/G-fecho-roteiros.txt`. Vereditos por id: fim do `ESTADO.md`. O quadro anterior está em `git show 19a7234:PENDENCIAS.md`.

**A rodada não fecha ainda: o item 1 é dinheiro errado na tela.** Os 9 bloqueios das releituras estão corrigidos e conferidos por mim com outros números.

**Envios ao GitHub:** nenhum desta rodada. `calmo` e `custo-na-rotina` só existem nesta máquina; nada em `main`.

| # | Aberto | Dono | Pronto quando | Evidência de hoje |
| --- | --- | --- | --- | --- |
| 1 | **Dinheiro (KK-1).** Conta do mês criada depois de um gasto lançado à mão: contam os dois, sem pergunta. (a) O banco já confirmou o lançamento, mas a anotação dele, que é opcional, não diz o nome da conta. (b) Lançamento só à mão, sem banco, mesmo com o nome igual; também quando a conta já existia | Claudia decide; Rafa faz; Bia revisa. Recomendo perguntar nos dois casos, com a regra do item 1 anterior | Os 4 casos do roteiro dão 987,00 e perguntam. Ou a Claudia aceita o limite por escrito | 798,00 no lugar de 987,00: `node entregas/calmo/projetos/G-fecho-conta-e-mao.cjs <porta>`. Já era assim antes desta correção. (b) com a conta já criada: só medi nas funções |
| 2 | Aval para o que o Rafa já aplicou: (a) a pergunta do item 1 vale também para conta, lançamento à mão e pix; (b) caso F, dois planos e um gasto, muda de 302 para 482; (c) "De qual plano é?" pesa como gasto do banco e deixa de separar um dos planos | Claudia. Recomendo sim nos três: responder deixa de mudar o número | Resposta no `ESTADO.md` | Meus números: 987, 1.125,70, 1.045 e 774, todos certos |
| 3 | Correção `758e5cd` a `19a7234` sem releitura. O Rafa mudou o app e as regras do sorteio da Bia juntos | Bia (conta e sorteio), Léo (LEO-7b, LEO-1b), Theus (telas novas da conta e do lançamento à mão) | Um veredito por id no `ESTADO.md` | Só eu conferi, com contas que não usam o sorteio |
| 4 | **Antes de ligar o banco:** publicar de novo a função `pluggy`, para a máscara de CPF e CNPJ valer no servidor | Claudia pede ao dono; Rafa | Função publicada e um caso fictício mascarado | A máscara nova está só no código |
| 5 | LEO-6b: outras escritas de CPF e CNPJ com espaços passam sem máscara e não estão na lista "Não cobre" do README. Melhor antes do item 4, para publicar uma vez só | Rafa | Cobertas, ou escritas no README e em `extrato-mascara.test.js` | Testei 4 escritas fictícias: as 4 passam |
| 6 | V-1: no Aranda, o texto cinza dentro dos campos quase some no escuro (1,53:1; o mínimo é 4,5:1) | Claudia autoriza; Duda | Contraste medido no build, claro e escuro | Medido pelo Theus; confirmei que o CSS não define a cor |
| 7 | V-2: folhas de antes e depois da C3 e da C4 estão velhas | Duda | Refeitas no commit atual, "abri N de N" | Theus abriu 2; faltam 10 |
| 8 | Ajustes de tela do Theus: V-3 ("guia de ligar o banco" duas vezes seguidas), V-4 (linha encostada em "Fechar"), V-5 (nome do plano repetido, opcional); e `textos.md`, linhas 74 e 119, sem os textos novos | Theus escreve; Duda | Capturas nos 3 tamanhos e 2 temas; `textos.md` igual à tela | Relato do Theus; vi a V-3 no código |
| 9 | Na Semana, "Luz venceu na terça" continua enquanto a pergunta sobre a mesma Luz espera | Theus decide; Duda | A linha some durante a pergunta, ou a decisão de deixar fica escrita | Vi nas montagens, 3 tamanhos e 2 temas |
| 10 | B3 da F6 sem veredito: a descrição do achado não está no repositório (BIA-8) | Orquestrador acha o texto; Bia confere | Veredito no `ESTADO.md` | Só a citação em `c9c83bb` |
| 11 | Limites escritos no `INTEGRACAO.md`, sem a palavra da Claudia: custo que volta ao valor antigo com o Aranda sem rede e custo antigo que pode voltar uma vez. O Léo recomenda aceitar | Claudia | Aceitos ou viram ordem. **Segunda vez** | `INTEGRACAO.md`, seção 4 |
| 12 | OF-R4 e OF-R6 (virada do mês, conta fora do normal, aviso ao fechar) sem revisão registrada. **Segunda vez** | Bia e Theus | Veredito por id no `ESTADO.md` | `ESTADO.md`, seção Open Finance |
| 13 | Rodada 5 sem revisão registrada: R5-01, R5-02, R5-03a, c e d, R5-05 (Bia); R5-02a e b, R5-05a e b, R5-07e (Léo); R5-06c a e, e os textos do aviso de saída (Theus). **Segunda vez** | Bia, Léo, Theus | Veredito por id, ou a Claudia encerra as que o visual calmo substituiu | `ESTADO.md` ainda diz "falta" |
| 14 | Duas abas no Manga e no Aranda: corrigido (C9), mas o roteiro dos três apps só cobre o Real | Rafa | `node scripts/tres-apps.cjs --so abas` cobre os três | Cabeçalho do roteiro, linha 32 |
| 15 | Manga: com a conta sem responder, a tela abre vazia sem dizer que está buscando; e não abre sem rede com uma visita só | Claudia decide; Duda | Tela diz "Buscando seus dados" e `abre-sem-rede.cjs` do Manga passa, ou a decisão de não mexer fica escrita | Não conferi nesta rodada |
| 16 | Decisões da rodada 5: guarda de toque duplo (500 ou 350 ms); meta nova já com valor guardado sem linha no histórico; CPF de 10 dígitos só em transferência; guardar além do alvo; "Guardar" principal em meta alcançada | Claudia | Cada uma com resposta no `ESTADO.md` | `entregas/open-finance/ceo/anexo.md:38`: "não decidi aqui" |
| 17 | A cópia inteira de um app (saúde no Manga e no Aranda) só enxuga quando ele abre: sem abrir, fica no aparelho sem prazo | Claudia abre ordem; Rafa; Léo antes | Roteiro prova que sair por um app enxuga os outros dois | Limite escrito no `INTEGRACAO.md` |
| 18 | Envios do orquestrador sem registro: `dba8772` e `864c4e3` (22/12, 09:08 UTC), `8da743d` (10:15 UTC), e os dos vizinhos, sem hora. **Terceira vez** | Orquestrador | Linha com hora, commit, motivo e autorização no `ESTADO.md` | Histórico de envios em `G-fecho-roteiros.txt` |
| 19 | Backlog antigo: grupo apagado e "Outros"; data ao concluir tarefa e leitura de 45 dias; duas edições do mesmo item; tirar de uma meta para cobrir semana estourada; valor da fixa paga no Aranda (OF-R4-A3) | Claudia prioriza | Cada um vira ordem ou sai da lista | Não verifiquei |

## Da releitura do KK-1 (Rafa, 23/12/2026): não bloqueiam

| Id | Aberto | Dono | Pronto quando |
| --- | --- | --- | --- |
| DECISAO-1 | Dinheiro, decisão: plano ou custo do Aranda igual a uma conta do mês, sem gasto, pesa os dois sem pergunta (798; se for a mesma coisa, 987) | Claudia. Recomendo perguntar | Resposta no `ESTADO.md` |
| DECISAO-2 | Dinheiro, decisão: sem conta do mês, banco e à mão com valores diferentes (118 e 116,37), ou a mais de 3 dias, pesam os dois sem pergunta | Claudia. Recomendo a tolerância da conta | Resposta no `ESTADO.md` |
| RAFA-2 | Dois aparelhos: o mapa `of.visto` vale inteiro o do lado que mudou por último, e a anotação do outro se perde. O valor pago fica na conta; o que pode sobrar é a diferença entre os dois valores. Já era assim | Rafa e Léo | Mescla por anotação, sem desfazer o Desfazer |
| RAFA-3 | Dois aparelhos: um diz "É o mesmo" e o outro edita o lançamento à mão depois, sem saber: a ligação com o banco se perde. O número fica certo | Rafa | Teste nas duas ordens |
| SORTEIO-1 | Com dois gastos que servem para o mesmo plano, o app escolhe sem perguntar | Claudia; Bia | Decisão |
| SORTEIO-2 | O sorteio e o oráculo não apagam, pausam nem mudam o começo de uma conta paga. Por ora cobrem `conta-sai.test.js` e `kk1-respostas.cjs` | Rafa; Bia | Os três passos no sorteio |
| RAFA-4 | Conta paga na semana passada e apagada ou pausada nesta: o gasto fica só no pedaço da conta que a semana passada já levou, e o resto do mês é liberado. É a regra atual ("semana que terminou não muda"), já com teste | Claudia confirma ou muda a regra | Resposta no `ESTADO.md` |
| T-7 | Textos novos sem o olhar do Theus: "já contado", no lançamento que repete outro; "Se for o mesmo, vale o valor do banco e conta uma vez só." | Theus | Aprovados e em `textos.md` |
| LEO-10, LEO-11 | Respostas contrárias em dois aparelhos: vale uma sem aviso; a conta pode seguir marcada como paga | Rafa | Vale a mais nova, ou pergunta de novo |
| LEO-12 | "Apagar o que veio do banco" deixa o id da transação em `gem` | Rafa; Léo | Campo sai no apagar |
| TELA-1, T-1 | Contas diz "Ela ainda não foi paga" e "Falta pagar" enquanto a linha pergunta "é o que já entrou?" | Theus escreve; Duda | Textos iguais nas duas partes |
| T-2 | Gasto sem anotação: a pergunta usa o grupo como nome ("Casa parece a conta “Luz”") | Theus; Duda | "Um gasto em Casa parece a conta “Luz”." |
| T-3 | Fechar a semana: "desta semana" fala da semana passada | Theus; Duda | "dessa semana" |
| T-4, T-5 | "Planos desta semana": nome quebra no meio em 320 px; "Responder" tem 36 px de altura | Duda | Botão na linha de baixo abaixo de 360 px; 44 px |
| T-6 | `textos.md` sem os textos de "É o que já entrou?" (inclui o novo "Ela já está paga.") | Theus | Igual à tela |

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

**Não verificado por ninguém:** conta e banco de verdade; endereço publicado; celular, app instalado e leitor de tela; aba congelada em navegador de verdade (só simulação).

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
