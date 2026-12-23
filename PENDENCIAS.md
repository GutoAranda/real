# Pendências do Real

Só o que está aberto, depois da auditoria do KK-1 (Kaká, 23/12/2026), sobre builds meus: Real `c45ad5f` (`calmo`), Aranda `8d9fe30` (`custo-na-rotina`), Manga `47779a7`. Vereditos por id, contas e respostas da Claudia: fim do `ESTADO.md`. O quadro anterior está em `git show c45ad5f:PENDENCIAS.md`; os números dos itens são os mesmos de lá.

**Os nove abaixo estão corrigidos e esperam revisão** (RAFA-4, RAFA-5, RAFA-5b, RAFA-7, RAFA-8, RAFA-9, LEO-17, MANGA-1 e MANGA-2). O KK-1 está pronto nos casos pedidos.

**Envios ao GitHub:** nenhum de `calmo` nem de `custo-na-rotina`; nada em `main`. Os três envios de 22/12 estão no `ESTADO.md`.

## Bloqueia

| Id | Aberto | Dono | Pronto quando | Evidência |
| --- | --- | --- | --- | --- |
| MANGA-1 | Corrigido no Manga `50c42a3`: o cartão das calorias de Hoje se lê no escuro. Contraste de 1,01 para 12,25:1 (claro, 13,59:1), anel inclusive | Theus e Duda revisam | Veredito no `ESTADO.md` | Manga: `scripts/conferir-hoje-e-saida.cjs`, `entregas/bloqueios/` |
| MANGA-2 | Corrigido no Manga `50c42a3`: depois de sair, a barra some e nada registra sem conta | Léo e Theus revisam | Veredito no `ESTADO.md` | O mesmo roteiro, 390, 820 e 1280, claro e escuro |
| RAFA-5 | Corrigido em `0ab9531`: conta (ou parcela) marcada à mão e apagada; quando o banco chega, pesa uma vez e pergunta. Conta mantida com outro valor no banco também | Bia revisa | Veredito no `ESTADO.md` | `conta-apagada.test.js`; `kk1-conta-apagada.cjs`; sorteio, passo "depois" |
| RAFA-5b | Corrigido em `0720716`: conta marcada à mão e depois pausada ou encerrada, com outro valor no banco, conta uma vez e pergunta. Vale também para a **lançada** à mão e pausada, encerrada ou apagada na mesma semana | Bia revisa | Veredito no `ESTADO.md` | `marcada-e-banco.test.js`; `scripts/conferir-conta-marcada-e-banco.cjs`; sorteio, passo "depois", agora com a conta pausada |
| RAFA-8 | Corrigido em `0720716`: conta já paga à mão e gasto do banco com OUTRO nome, valor até 5% ou R$ 2 e até 5 dias do vencimento: conta uma vez e pergunta. Paga com atraso e com o nome dela, vale também o dia em que foi marcada. **A regra é proposta do Rafa: falta o aval da Claudia** | Claudia confirma; Bia e Theus revisam | Regra confirmada e veredito | O mesmo |
| RAFA-9 | Corrigido em `0720716`: a conta apagada guarda o nome (`nm`), fora de toda lista, até o banco trazer o pagamento ou, no máximo, até o fim do mês seguinte; com ele o app pergunta também com valor diferente. Conta apagada antes desta versão não tem o nome: segue o limite antigo. **Guardar o nome é proposta do Rafa** | Claudia confirma; Léo e Bia revisam | Regra confirmada e veredito | O mesmo |
| RAFA-7 | Corrigido em `0ab9531`: a dica de "Editar conta" diz que esta semana diminui 126, e ela vai de 987 a 861 | Bia e Theus revisam | Veredito no `ESTADO.md` | `scripts/conferir-conta-paga-e-muda.cjs`; `entregas/calmo/backend/bloqueios/` |
| LEO-17 | Corrigido no Real `214725c` e `8844536`, no Manga `50c42a3` e `0afa9ed` e no Aranda `1498ba8` (tinha a mesma causa): a saída só apaga o que o aviso mostrou | Léo revisa | Veredito no `ESTADO.md` | `tres-apps.cjs --so saida`, casos LEO-17; `saida-lenta.test.js` |
| RAFA-4 | Corrigido em `4c56ef1`, na regra da Claudia. `kk1-semana-passada.cjs` sai com 0 | Bia e Kaká revisam | Veredito no `ESTADO.md` | `paga-e-muda.test.js`; `sorteio-semanas.mjs`, "Contas que mudam depois de pagas" |

## Decisões da Claudia que faltam

| Id | Pergunta | Recomendação |
| --- | --- | --- |
| DECISAO-1 | Respondida: também pergunta. Feita em `f9a3d6f` | Botões "É o mesmo" e "É outro", da ordem; o Theus tinha escrito "É a mesma" e "São duas" |
| DECISAO-2 | Respondida: tolerância da conta. Feita em `65d2c26` | Dois gastos diferentes de valor próximo, um do banco e um à mão, em até 5 dias, contam como um até a resposta |
| LEO-9 | A mesma conta lançada nos dois aparelhos pesa uma vez e pergunta (987). Troca o 798 que um teste fixava | Sim. Já aplicado |
| KK1-C | Apagar o lançamento ligado deixa a conta paga, com o valor que ele tinha | Manter (Bia) |
| KAKA-1 | Lançamento um pouco acima da conta: o que passa pesa todo nesta semana até a resposta, e depois se reparte no mês. Conta de 231, 237 à mão: 1.142 esperando, 1.146 em "É o mesmo" | Aceitar: conta uma vez só, e a espera erra para menos. A releitura já tinha aceitado 980 e 984,67 |
| SORTEIO-1 | Medido, sem mudar a regra. Em 60.000 semanas inventadas (sementes 1, 5425 e 231237), 9.173 tinham dois gastos ou mais para o mesmo plano. O app fechou o plano sozinho 314 vezes, 96 com o errado; e, esperando a resposta, ficou com um só em 13.874 planos, 4.300 com o errado | O número da semana fica certo nos dois casos: só a ligação muda. O sorteio força valores parecidos: não é a taxa do uso real |

## Ordens abertas e revisões (não bloqueiam a tela de hoje)

| # | Aberto | Dono | Pronto quando |
| --- | --- | --- | --- |
| 3 | Falta reler as correções `4660dc3` e `aa52482`. A Bia já aprovou os números | Léo (LEO-8, LEO-9, dois aparelhos, campos novos na cópia); Theus (T-7) | Veredito no `ESTADO.md` |
| 4 | **Antes de ligar o banco:** publicar de novo a função `pluggy`, para a máscara de CPF e CNPJ valer no servidor | Claudia pede ao dono; Rafa | Função publicada e um caso fictício mascarado |
| 5 | LEO-6b: outras escritas de CPF e CNPJ com espaços passam sem máscara. Melhor antes do item 4 | Rafa | Cobertas, ou escritas no README e em `extrato-mascara.test.js` |
| 7 | V-2: folhas de antes e depois da C3 e da C4 estão velhas | Duda | Refeitas, "abri N de N, commit X" |
| 8 | Theus: V-3 ("guia de ligar o banco" duas vezes seguidas), V-4 (linha encostada em "Fechar"), V-5 (nome do plano repetido, opcional); `textos.md`, linhas 74 e 119 | Theus; Duda | Capturas nos 3 tamanhos e 2 temas |
| 10 | B3 da F6 sem veredito: a descrição do achado não está no repositório (BIA-8). **Segunda vez** | Orquestrador acha o texto; Bia | Veredito no `ESTADO.md` |
| 12 | OF-R4 e OF-R6 sem revisão registrada. **Terceira vez** | Bia e Theus | Veredito por id no `ESTADO.md` |
| 13 | Rodada 5 sem revisão registrada: R5-01, R5-02, R5-03a, c e d, R5-05 (Bia); R5-02a e b, R5-05a e b, R5-07e (Léo); R5-06c a e, textos do aviso de saída (Theus). **Terceira vez** | Bia, Léo, Theus | Veredito por id, ou a Claudia encerra as que o visual calmo substituiu |
| 14 | O roteiro dos três apps só cobre duas abas no Real | Rafa | `node scripts/tres-apps.cjs --so abas` cobre os três |
| 15 | Manga diz "Buscando seus dados…" com a conta sem responder. **Feito, aguardando revisão.** `node scripts/buscando.cjs`, no Manga. Compras ainda mostra "lista vazia" abaixo do aviso | Duda, Theus e Bia revisam | Veredito no `ESTADO.md` |
| 16a | Toque duplo: 350 ms nas duas guardas (`app.js:1794` e `toqueRepetido`, em `of-tela.js:87`; hoje 500). **Decidido, se o teste passar** | Duda | Teste do toque duplo passa com 350; se falhar, fica 500 e volta à Claudia |
| 16b | "Guardar" vira botão comum em meta alcançada (hoje é o principal, `app.js:715`). **Decidido** | Duda | Captura de meta alcançada, 3 tamanhos e 2 temas |
| 17 | Sair por um app enxuga a cópia dos outros dois. **Feito, aguardando revisão. Obrigatório antes de publicar os três.** `node scripts/tres-apps.cjs --so saida`, com `ARANDA_DIR` na pasta do branch `custo-na-rotina` | Léo e Bia revisam | Veredito no `ESTADO.md` |
| 17a | Aviso antes de sair sobre os vizinhos: Léo e Theus aprovaram a frase. O diálogo do Real é o modelo para os três | Claudia confirma | Decisão escrita |
| 17b | Manga: o aviso de saída cobre "Sair mesmo assim" por cerca de 10 s (tablet e PC sempre; celular com dois vizinhos ou pendência própria). "Não foi possível sair agora" também cobre. O botão tem 36 px | Duda | Diálogo como o do Real, "Ficar" e "Sair", com 44 px |
| ARANDA-SAIDA | Aranda, com pendência própria e dos vizinhos: "serão PERDIDAS" e "ficam neste aparelho" parecem falar da mesma coisa | Duda | "Sair sem enviar?"; "O Aranda tem {n} alterações que ainda não foram para a conta. Se sair agora, elas se perdem."; em outro parágrafo, "O que falta enviar do Real e do Manga fica guardado neste aparelho."; "Ficar" e "Sair mesmo assim". O mesmo no Manga |
| LEO-18 | O aviso sobre os vizinhos é calculado uma vez, antes de sair. O que o vizinho ganhar durante a saída lenta fica guardado, mas sem aviso na hora | Rafa | Aviso na entrada, ou decisão de aceitar |
| 18 | Envios dos vizinhos (`integracao-real`) em 22/12 sem hora. **Diverge:** o `ESTADO.md` diz que estão no remoto (`7159e5e` e `2807c74`), mas nos clones daqui nenhum branch remoto os contém. **Quarta vez** | Orquestrador | Hora, ou "não houve envio", no `ESTADO.md` |
| 19 | **Nada agora.** Ordem da Claudia: (1) duas edições do mesmo item; (2) data ao concluir tarefa e leitura de 45 dias; (3) valor da conta paga no Aranda (OF-R4-A3); (4) grupo apagado e "Outros" | Claudia abre, nessa ordem | Cada um vira ordem |
| RAFA-10 | Custo do RAFA-8: um gasto comum de valor e dia parecidos com uma conta marcada à mão (corrida de 23,90 e assinatura de 22) para de entrar sozinho e pergunta, até o banco trazer o pagamento dela. Enquanto espera, o gasto pesa a menos | Claudia decide; Rafa | Aceito, ou tolerância menor para valor baixo |
| RAFA-11 | Ainda pesa duas vezes: paga com mais de 5 dias de atraso e com outro nome no banco; duas contas com uma palavra igual no nome ("Seguro casa" e "Seguro carro"), as duas marcadas e o banco com outro valor; conta **ainda não marcada** e outro nome no banco (até ela ser marcada: aí o app pergunta) | Claudia decide; Rafa | Regra escrita e teste |
| SORTEIO-4 | Corrigido em `0720716`: o lançamento que o dono disse que era uma conta, depois apagada, não vira pergunta sobre outra conta parecida. A semente 4 passa em "Contas que mudam" | Bia revisa | Veredito |
| LEO-17-3ABAS | A Bia conferiu três abas do mesmo app (Real, Manga e Aranda com "Ficar"): passou. A conferência `saida` de `tres-apps.cjs` só usa duas | Rafa | O caso na conferência `saida`, nos três apps |
| RAFA-2 | Dois aparelhos: `of.visto` vale inteiro o do lado que mudou por último, e a anotação do outro se perde; pode sobrar a diferença entre os dois valores | Rafa; Léo | Mescla por anotação, sem desfazer o Desfazer |
| RAFA-3, BIA-S1 | Dois aparelhos: um cria a conta e diz "É o mesmo"; o outro, antes de sincronizar, liga o mesmo lançamento ao banco. O valor digitado fica **para sempre**, sem pergunta (não "até a busca seguinte"). Conta de 400, 420 à mão, 381 no banco: mês 4.230, certo 4.269; semana 910, certo 923. Na ordem inversa a busca corrige. Já existia em `c45ad5f`. É o que derruba `sorteio-semanas.mjs` (sementes 90417, 11 e 4) | Rafa | Teste nas duas ordens; as duas sementes saem com 0 |
| SORTEIO-2 | Feito em `4c56ef1`: pausar, apagar, valor, vencimento, começo, fim, parcelas e retomar, em três semanas e na virada do mês, num aparelho só | Bia | Veredito |
| BIA-S2 | `conferir-revisao-c5.cjs` sai com 1 no caso 3 (50 do banco e 50 à mão, 4 dias de diferença): mostra 700, com a pergunta; o roteiro espera 650. Efeito da tolerância de 5 dias da DECISAO-2 | Claudia confirma; Bia | Roteiro atualizado com o motivo |
| REAL-APAGAR | Conta paga à mão nesta semana: pausar mantém 987, apagar leva a 1.050, e a folha não avisa. É o RAFA-6 (criada, marcada e apagada na mesma semana). Já era assim em `5238e12` | Claudia decide com o RAFA-6; Rafa | Regra escrita e aviso na folha |
| TEXTO-PERGUNTA | A mesma pergunta tem duas redações: "É o mesmo?" / "Não, é outro" (conta apagada antes da resposta) e "É o que já entrou?" / "É outro" | Duda | Unificada pela segunda |
| REAL-BANCO | Com banco ligado, a pergunta de plano e conta abre em "Do banco" e termina em "Nada pendente do banco" | Duda | Texto que sirva para as duas origens |
| MANGA-BUSCANDO | Enquanto busca, Compras mostra "0 de 0" e Hoje "Nada registrado ainda hoje". A faixa usa cor de alerta | Duda | Contagens e vazios escondidos enquanto busca; tom neutro |
| RAFA-6 | Conta criada, marcada e apagada na mesma semana sai de vez. Conta apagada, mas já paga, entra em "Contas" no Mês sem linha na tela Contas | Claudia decide; Rafa | Regra escrita e teste |
| LEO-10, 11 | Respostas contrárias em dois aparelhos: vale uma sem aviso; a conta pode seguir marcada como paga | Rafa | Vale a mais nova, ou pergunta de novo |
| LEO-12 | "Apagar o que veio do banco" deixa o id da transação em `gem`. Segue aberto: o Léo confirmou com teste | Rafa; Léo | Campo sai no apagar, com teste |
| LEO-14 | O mesmo do LEO-12 com `pm`, se o outro aparelho anota o par depois do apagar: `limparApagados` não limpa. Só sobra o id, sem valor nem nome | Rafa; Léo | Campo sai no apagar, com teste |
| LEO-15 | `SUMIU` (`web/src/app.js`) não é zerado ao trocar de conta na mesma aba. Só lido pelo Léo; sem efeito visto em número | Rafa | Zerado na troca, com teste |
| LEO-16 | A marca de saída era gravada antes de a sessão terminar, e outra aba podia apagar sem aviso. **Corrigido** no Real e no Manga, com teste na conferência `saida` | Léo revisa | Veredito |
| LEO-13 | Conta apagada: o lançamento pode seguir dizendo "já está em Contas". Só lido no código, antes da última correção | Rafa | Rótulo só com a conta existindo |
| T-1, TELA-1 | Contas diz "Ela ainda não foi paga" e "Falta pagar" enquanto a linha pergunta "é o que já entrou?" | Duda | Textos do Theus (`ESTADO.md`) na tela |
| T-2, T-3 | "Casa parece a conta “Luz”" usa o grupo como nome; "desta semana" fala da semana passada | Duda | Textos do Theus (`ESTADO.md`) na tela |
| T-4, T-5 | "Planos desta semana": nome quebra em 320 px; "Responder" tem 36 px de altura | Duda | Botão na linha de baixo abaixo de 360 px; 44 px |
| T-6, T-7 | `textos.md` sem os textos de "É o que já entrou?"; "já contado" e "vale o valor do banco" sem o olhar do Theus | Theus | Aprovados e iguais à tela |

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
