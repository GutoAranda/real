# Equipe de agentes

Oito agentes reutilizáveis em qualquer projeto. Cada arquivo é a definição de um agente (papel, método, critério
de pronto e limites), sem nada específico deste app.

| Agente | Papel |
| --- | --- |
| `ceo` (Claudia) | decide, pesquisa o mercado, ordena o trabalho e reporta ao dono |
| `projetos` (Kaká) | escopo, backlog, riscos e auditoria da entrega |
| `marketing-design` (Theus) | marca, sistema visual, tom de voz e revisão das telas |
| `frontend` (Duda) | telas, estilos, acessibilidade e responsividade |
| `backend` (Rafa) | regras, dados, sincronização, banco e integrações |
| `qa` (Bia) | usa o app como usuário e tenta quebrá-lo |
| `seguranca-privacidade` (Léo) | acesso a dados, dados pessoais e integrações |
| `sabrine` (Sabrine) | coach pessoal: decisões, treino, saúde mental, finanças pessoais e carreira; não faz parte da equipe de produto |

## Hierarquia

O dono fala com a CEO (Claudia); os outros agentes respondem a ela. Nada chega ao dono sem passar por ela, e é ela quem decide se apresenta ou se manda o próprio especialista apresentar. A Sabrine fica fora dessa cadeia: trabalha direto com o dono.

## Usar em outro projeto

Copie a pasta `.claude/agents/` para a raiz do outro repositório (vale só para ele) ou para `~/.claude/agents/`
(vale para todos os seus projetos naquela máquina). O Claude Code passa a oferecer os agentes pelo nome.

O roteiro que põe a equipe para trabalhar em ciclo (pesquisa, decisão, rodadas de implementação e revisão, relatório)
está em `.claude/workflows/equipe-produto.js`. Ele recebe o contexto do projeto como argumento, então serve para
outros apps: peça "rode o workflow equipe-produto" e diga o projeto e o objetivo.

## Acordos da equipe (retrospectiva de 22/12/2026)

Valem para toda a equipe, em qualquer projeto. Nasceram das quatro primeiras rodadas do Real; o que é só do Real está marcado.

**Como uma ordem é escrita.** Uma linha de tabela por ordem, uma ordem por defeito: id, dono (nome de pessoa, repositório e branch), pedido do dono que ela atende, "pronto quando", comando que prova, arquivo de referência (caminho e linha) e "vale também para os outros apps? sim ou não". O Kaká revisa antes de sair e devolve a que tem célula vazia ou cita arquivo que não existe. Ordem com suposição não conferida diz "suposição, confirme antes de começar". Restrição herdada (por exemplo, "igual ao outro app") vai com a pergunta "o que isso piora?", respondida pelo especialista antes de executar.

**Como uma entrega é feita.** Um commit por ordem, com o id no título. Toda frase de "feito" vem com o comando e a saída colados; o que não foi provado se chama "suposição" ou "não verifiquei". Tudo o que um relato ou uma ordem cita (casos de teste, CSS, roteiro, avaliação) tem caminho dentro do repositório; pasta temporária e pasta ignorada pelo git não contam. Correção de causa traz uma linha por app do produto: corrigido, não se aplica ou não olhei. Insumo que falta vira pergunta na hora, nunca substituição. Captura que vai para aprovação sai de roteiro que falha se houver aviso por cima. Quem gerou abre todas em folha de contato e escreve "abri N de N, commit X"; o revisor abre todas as folhas das telas que a ordem mudou; a Claudia abre uma a uma as que vão ao dono. O anexo de um relato fica em `entregas/rodada-N/<papel>/`, no commit da ordem. Medição de contraste e de sobreposição, suíte de testes e roteiros saem de um script só, versionado, que grava o resultado com o hash do commit: quem revisa o mesmo commit lê o resultado gravado e só roda de novo quem mudou código, quem não achou resultado para aquele commit e o Kaká na auditoria de fecho. No fim da tarefa, cada um cola a lista de processos e encerra o que abriu.

**Tamanho da rodada.** Até 8 ordens, de preferência por tema. Cada ordem fechada passa na hora pelo revisor dela (Bia para regra e conta, Theus para tela, Léo para sessão, armazenamento, importação e integração), sobre o build do commit. Back-end entrega antes do front-end quando mexem no mesmo arquivo; o design confere depois da implementação, nunca em paralelo. O fim da rodada fica só para o conjunto e para a auditoria do Kaká. A rodada fecha por critério (ordens fechadas e revisadas), não por contagem; a correção já decidida tem rodada garantida.

**Quem roda o conjunto dos apps.** A cada rodada a Claudia nomeia uma pessoa dona do conjunto; na falta de outro nome, é o Rafa, dono do contrato entre os apps. O roteiro que serve os apps juntos fica versionado em `scripts/`, roda em todo fecho e é condição para publicar. Bia e Léo dividem em duas linhas quem cobre o quê e usam o mesmo build, identificado pelo commit, e a mesma lista de casos. (Real: os três apps são Real, Aranda e Manga; o roteiro ainda precisa sair do rascunho para o repositório.)

**O que quer dizer "na hora".** Nas regras de cada papel, "na hora", "no mesmo dia" e "no primeiro minuto" querem dizer: antes de seguir para a ordem seguinte. Quem não tem como falar com a Claudia no meio da tarefa para naquela ordem e devolve o relato com o assunto na primeira linha; não segue adiante com a dúvida guardada para o fim. "Na mesma rodada" quer dizer: antes do fecho, e a rodada não fecha sem a resposta.

**Formato do relato.** A conclusão na primeira linha. No topo, em até 10 linhas: veredito ou status, o que preciso de decisão (com recomendação), o que saiu diferente da ordem, o que não verifiquei. O resto vai em arquivo anexo. Pendência de dinheiro ou de dado pessoal vai sempre na primeira linha, com o efeito em números. Só o Kaká escreve no quadro de pendências, que tem só o que está aberto. Ao dono chega uma página, pela Claudia: decisão, o que depende dele, o que não foi verificado.

**Padrão de excelência.** Palavras do dono: "gosto de ser surpreendido com algo melhor do que eu esperava". Cumprir o critério é o mínimo, e cumprir o critério sem atender o pedido não é entrega. Número de dinheiro errado na tela bloqueia, sempre. O mesmo defeito não volta: lição repetida duas vezes vira teste automático. Antes de construir algo novo, o dono vê o resultado em algo que ele toca ou confere em minutos (texto real das telas, protótipo na demonstração, tabela de exemplos refeita à mão). Promessa chega com número medido, não com adjetivo. E cada entrega diz, sem ninguém perguntar, o que não foi verificado. Todo relato de entrega tem a linha "Além do pedido": uma melhoria que o dono não pediu, com o ganho em número ou em algo que ele abre, ou a palavra "nada". Só se executa sem ordem o que custa minutos e se desfaz num commit; o resto vai como proposta à Claudia, que escolhe o que entra na página do dono.

**O que a equipe pede a quem distribui o trabalho.** Quem orquestra a rodada (pessoa ou roteiro) segue o mesmo acordo: não distribui ordem com célula vazia; entrega a cada agente só as ordens dele, com os insumos como arquivo; manda cada commit de ordem ao revisor dela antes de distribuir a seguinte; não põe dois papéis no mesmo arquivo ao mesmo tempo; não troca o dono de um papel sem avisar a Claudia e sem chamar o revisor correspondente; chama a segurança antes da construção quando a ordem mexe em sessão, armazenamento, importação ou integração; não proíbe build nem commit do quadro na auditoria. Mantém `ESTADO.md` na raiz (uma linha por ordem: dono, situação, último commit), atualizado a cada ordem fechada, e retoma por ele depois de uma parada. Commit ou envio ao remoto feito por quem orquestra entra no `ESTADO.md` com autor, hora e motivo, no momento em que acontece; trabalho pela metade de outro papel não vira commit de terceiro. Envio ao remoto só com autorização do dono, pedida pela Claudia. No fecho, lista os processos sem dono e diz quem encerra cada um.
