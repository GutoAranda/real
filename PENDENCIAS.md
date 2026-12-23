# Pendências do Real

Só o que está aberto, depois da auditoria do Kaká de 23/12/2026 sobre Real `3c2b4c4` (`calmo`), Aranda `fe6a92f` (`custo-na-rotina`) e Manga `0afa9ed` (`integracao-real`). Vereditos, contas e decisões da Claudia: fim do `ESTADO.md`. O quadro anterior está em `git show 3c2b4c4:PENDENCIAS.md`; os números dos itens são os mesmos.

**RAFA-12 e RAFA-11 corrigidos pelo Rafa, à espera de Bia e Kaká.** Tabela e contas em `OPEN-FINANCE.md` (CM-01 a CM-16). Nada enviado ao GitHub de `calmo` nem de `custo-na-rotina`, pelo registro local; nada em `main`.

## Bloqueia

| Id | Aberto | Dono | Pronto quando | Evidência |
| --- | --- | --- | --- | --- |
| RAFA-12 | Corrigido, sem revisão. Duas contas com uma palavra igual: o pagamento conta uma vez e o app pergunta pela de nome mais parecido, ou qual | Bia; Kaká | Conferido por outra pessoa em clone próprio | CM-06 a CM-10; `scripts/sorteio-contas.mjs`; `scripts/conferir-conta-do-mes.cjs` |
| RAFA-11 | Corrigido, sem revisão. Conta não marcada e outro nome no banco: conta uma vez e pergunta; "É uma conta do mês" para o valor muito diferente; atraso de até 20 dias com valor igual | Bia; Kaká. Claudia confirma os 20 dias | O mesmo | CM-01 a CM-05, CM-11, CM-12 |

## Decisões da Claudia que faltam

| Id | Pergunta | Recomendação |
| --- | --- | --- |
| RAFA-9 | A conta apagada guarda o nome até o banco trazer o pagamento, no máximo até o fim do mês seguinte. Já está no app. Apagada em versão antiga não tem nome e segue o limite antigo | Sim, depois de o Léo olhar a privacidade |
| REAL-APAGAR | A folha já avisa que a conta paga à mão sai do mês ao apagar (RAFA-6). Falta: conta apagada, mas já paga, entra em "Contas" no Mês sem linha na tela Contas | Escrever a regra |
| BIA-S2 | `conferir-revisao-c5.cjs` sai com 1 no caso 3: 50 do banco e 50 à mão, a 4 dias, mostra 700 e pergunta; o roteiro espera 650. É efeito da DECISAO-2 | Confirmar 700; a Bia atualiza o roteiro com o motivo |
| 17a | Frase sobre os vizinhos na saída: Léo e Theus aprovaram | Confirmar; o diálogo do Real é o modelo |

## Ordens abertas e revisões (não bloqueiam)

| # | Aberto | Dono | Pronto quando |
| --- | --- | --- | --- |
| LEO-17, 17 | A Bia e o Kaká aprovaram a correção da saída. O Léo reprovou antes dela e ainda não releu. **Obrigatório antes de publicar os três** | Léo | Veredito sobre Real `8844536`, Manga `0afa9ed` e Aranda `1498ba8` no `ESTADO.md` |
| RAFA-9 | Nome da conta apagada guardado (privacidade); passagem entre dois aparelhos não testada | Léo; Bia | Veredito e teste com dois aparelhos |
| RAFA-13 | Antigo, igual em `a96d2db`: conta apagada **sem estar paga** num mês que já passou. O pagamento atrasado que chega depois conta como gasto, além do valor que o mês passado guarda | Rafa | Regra decidida, com teste |
| RAFA-14 | Extrato em arquivo: a linha de outro nome não pergunta se é a conta (o dono revisa cada linha antes de gravar). Lido no código, sem medir | Rafa; Bia | Medido na tela |
| RAFA-15 | "É uma conta do mês" num mês sem semana aberta não mostra antes o efeito na última semana, como a pergunta por nome mostra. Dá para desfazer | Rafa; Theus | A frase do efeito aparece ao escolher |
| TEXTOS-NOVOS | Os textos do Theus (DIA1-1 a DIA1-4 e TXT-*) estão nas telas, com a saída em diálogo no Aranda `750d6dc` e no Manga `4fb8522`. Falta ele ver | Theus | Visto em `shots/para-o-dono/montagem-textos-*.png`; `scripts/conferir-textos.cjs` |
| SB-1, SB-2 | Corrigido, sem revisão: lançado à mão com o nome da conta, conta uma vez e pergunta, com outro valor, com outra conta de nome parecido e em qualquer dia do mês | Bia | `web/src/conta-a-mao.test.js`; `node scripts/sorteio-a-mao.mjs --antes <pasta do 7d81e29>` |
| SB-2-NOME | Sem o nome da conta na anotação ("ENEL" ou vazia, para a Luz) e a mais de 5 dias do vencimento, o lançamento à mão não pergunta, e o gasto do banco adiantado também não (caso que a Duda viu): o app não tem como saber. Também a conta do mês seguinte paga ainda neste mês. Contorno: marcar como paga em Contas | Claudia | Aceito, ou nova ordem |
| SB-3 | Corrigido, sem revisão: o atalho para o Real envia antes o custo (Aranda) e a lista (Manga); sem envio, pergunta | Bia | `node scripts/tres-apps.cjs --so atalho` em clone próprio |
| SB-3-FORA | Quem fecha o Aranda sem usar o atalho e abre o Real pelo ícone em menos de uns 5 s ainda pode ver o número sem o custo; ele chega quando o Aranda reabrir | Duda | Aceito, ou nova ordem |
| 3 | Falta reler `4660dc3` e `aa52482` | Léo (LEO-8, LEO-9, dois aparelhos, campos novos na cópia) | Veredito no `ESTADO.md` |
| SORTEIO-5 | `sorteio-semanas.mjs --n 4000 --contas 40000 --semente 9311` sai com 1, e com 0 em `2f78689`: dois aparelhos, 1.217,88, certo 1.205,32. Achado da Bia, causa não investigada | Rafa | Causa escrita junto do RAFA-3; a semente passa |
| 4 | **Antes de ligar o banco:** publicar de novo a função `pluggy`, para a máscara de CPF e CNPJ valer no servidor | Claudia pede ao dono; Rafa | Função publicada e um caso fictício mascarado |
| 7 | V-2: folhas de antes e depois da C3 e da C4 estão velhas | Duda | Refeitas, "abri N de N, commit X" |
| 8 | Theus: V-3 ("guia de ligar o banco" duas vezes seguidas), V-4 (linha encostada em "Fechar"), V-5 (nome do plano repetido, opcional); `textos.md`, linhas 74 e 119 | Theus; Duda | Capturas nos 3 tamanhos e 2 temas |
| 10 | B3 da F6 sem veredito: a descrição do achado não está no repositório (BIA-8). **Segunda vez** | Orquestrador acha o texto; Bia | Veredito no `ESTADO.md` |
| 12 | OF-R4 e OF-R6 sem revisão registrada. **Terceira vez** | Bia e Theus | Veredito por id no `ESTADO.md` |
| 13 | Rodada 5 sem revisão registrada: R5-01, R5-02, R5-03a, c e d, R5-05 (Bia); R5-02a e b, R5-05a e b, R5-07e (Léo); R5-06c a e, textos do aviso de saída (Theus). **Terceira vez** | Bia, Léo, Theus | Veredito por id, ou a Claudia encerra as que o visual calmo substituiu |
| 14 | O roteiro dos três apps só cobre duas abas no Real | Rafa | `node scripts/tres-apps.cjs --so abas` cobre os três |
| 16a | Toque duplo: 350 ms nas duas guardas (`app.js:1794` e `toqueRepetido`, em `of-tela.js:87`; hoje 500). **Decidido, se o teste passar** | Duda | Teste do toque duplo passa com 350; se falhar, fica 500 e volta à Claudia |
| 16b | "Guardar" vira botão comum em meta alcançada (hoje é o principal, `app.js:715`). **Decidido** | Duda | Captura de meta alcançada, 3 tamanhos e 2 temas |
| ARANDA-AJUSTES | Antigo: em conta nova, abrir Ajustes no Aranda grava os ajustes de fábrica. Sem internet, a saída diz que há 1 alteração por enviar, sem a pessoa ter mexido em nada; nada dela se perde | Duda | Ajustes de fábrica fora da conta do aviso |
| LEO-18 | O aviso sobre os vizinhos é calculado uma vez, antes de sair. O que o vizinho ganhar durante a saída lenta fica guardado, mas sem aviso na hora | Rafa | Aviso na entrada, ou decisão de aceitar |
| 19 | **Nada agora.** Ordem da Claudia: (1) duas edições do mesmo item; (2) data ao concluir tarefa e leitura de 45 dias; (3) valor da conta paga no Aranda (OF-R4-A3); (4) grupo apagado e "Outros" | Claudia abre, nessa ordem | Cada um vira ordem |
| LEO-17-3ABAS | A Bia conferiu três abas do mesmo app (Real, Manga e Aranda com "Ficar"): passou. A conferência `saida` de `tres-apps.cjs` só usa duas | Rafa | O caso na conferência `saida`, nos três apps |
| RAFA-2 | Dois aparelhos: `of.visto` vale inteiro o do lado que mudou por último, e a anotação do outro se perde; pode sobrar a diferença entre os dois valores | Rafa; Léo | Mescla por anotação, sem desfazer o Desfazer |
| RAFA-3, BIA-S1 | Dois aparelhos: um cria a conta e diz "É o mesmo"; o outro, antes de sincronizar, liga o mesmo lançamento ao banco. O valor digitado fica **para sempre**, sem pergunta (não "até a busca seguinte"). Conta de 400, 420 à mão, 381 no banco: mês 4.230, certo 4.269; semana 910, certo 923. Na ordem inversa a busca corrige. Já existia em `c45ad5f`. É o que derruba `sorteio-semanas.mjs` (sementes 90417, 11 e 4) | Rafa | Teste nas duas ordens; as duas sementes saem com 0 |
| TEXTO-PERGUNTA | A mesma pergunta tem duas redações: "É o mesmo?" / "Não, é outro" (conta apagada antes da resposta) e "É o que já entrou?" / "É outro" | Duda | Unificada pela segunda |
| REAL-BANCO | Com banco ligado, a pergunta de plano e conta abre em "Do banco" e termina em "Nada pendente do banco" | Duda | Texto que sirva para as duas origens |
| MANGA-BUSCANDO | Enquanto busca, Compras mostra "0 de 0" e Hoje "Nada registrado ainda hoje". A faixa usa cor de alerta | Duda | Contagens e vazios escondidos enquanto busca; tom neutro |
| LEO-10, 11 | Respostas contrárias em dois aparelhos: vale uma sem aviso; a conta pode seguir marcada como paga | Rafa | Vale a mais nova, ou pergunta de novo |
| LEO-6b, 12, 14 | Corrigido, sem revisão: CPF e CNPJ com espaços soltos, repetidos ou entre todos os algarismos saem escondidos, no app e na cópia da função `pluggy` (não publicada: item 4). "Apagar o que veio do banco" leva também os ids de `gem`, `pm` e `nb`, mesmo anotados depois no outro aparelho | Léo | `extrato-mascara.test.js` e `apagar-dois-aparelhos.test.js` em clone próprio |
| LEO-12-GEM | Raro, já era assim: o mesmo gasto lançado à mão em dois aparelhos, os dois ligados ao banco e ainda sem resposta. Ao apagar o que veio do banco, os dois passam a contar, sem pergunta | Rafa | Pergunta também sem o banco, ou aceito |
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
