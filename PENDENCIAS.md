# Pendências do Real

Só o que está aberto, depois do fecho da rodada calmo (Kaká, 22/12/2026), sobre builds meus: Real `e5d7c09` (`calmo`), Aranda `97727a6` (`custo-na-rotina`), Manga `47779a7`. Saídas: `entregas/calmo/projetos/F-fecho-roteiros.txt`. O quadro anterior, com os itens que fecharam, está em `git show e5d7c09:PENDENCIAS.md`.

**A rodada não fecha ainda: o item 1 é dinheiro.** Os 4 bloqueios da F6 estão corrigidos e conferidos por mim com outros números; falta quem revisou reler (item 3).

**Envios ao GitHub:** nenhum desta rodada. `calmo` e `custo-na-rotina` só existem nesta máquina; nada em `main`.

| # | Aberto | Dono | Pronto quando | Evidência de hoje |
| --- | --- | --- | --- | --- |
| 1 | **Dinheiro.** O gasto do banco entra sozinho e o plano, ou o custo do Aranda, do mesmo valor chega depois: contam os dois, sem pergunta. Pode ser outro gasto de verdade, e por isso a saída é perguntar, não juntar | Claudia decide; Rafa faz; Bia revisa | Com o gasto já lançado, o plano que chega pergunta "É o que já entrou?", com teste para custo do Aranda e plano livre. Ou a decisão de não perguntar fica escrita | 831,10 vira 822,20 na tela: `node entregas/calmo/projetos/F-fecho-plano-depois.cjs <porta>`; nas funções, 956,30 vira 932,60 |
| 2 | **F2 aberta.** A D4 de `entregas/calmo/ORDENS.md` ainda diz que o Aranda não grava no Real | Rafa | D4 reescrita com o texto do Léo, que está em `F-fecho-roteiros.txt` | Linhas 61 a 64 de `ORDENS.md`, sem mudança |
| 3 | Correções da F6 sem releitura de quem achou; vereditos da F6 não estão no `ESTADO.md` | Bia (B1 a B4), Léo (L1, L2), Theus (T-1 a T-8); Rafa e Duda atualizam o `ESTADO.md` | Uma linha por id, com o commit | Real `3e024c4`, `84e62a2`, `c9c83bb`; Aranda `e8a2771`, `8c2e95e` |
| 4 | **Privacidade, antes de ligar o banco (F6-L3).** Um aparelho apaga o que veio do banco, o outro busca depois, e tudo volta à conta | Rafa; Léo revisa | Teste com A apagando e B buscando: zero lançamentos do banco, fila e mapas vazios | Achado do Léo nas funções (voltam 8 lançamentos); não reproduzi |
| 5 | **Antes de ligar o banco:** publicar de novo a função `pluggy`, para a máscara nova de CPF e CNPJ valer no servidor | Claudia pede ao dono; Rafa | Função publicada e um caso fictício mascarado | A máscara nova está só no código (L4) |
| 6 | Dois formatos de CPF passam pela máscara: espaço só depois do hífen e espaço em volta de todos os hífens | Rafa | Cobertos, ou escritos no README e em `extrato-mascara.test.js` | Achado do Léo (L4) |
| 7 | Suspeita, só por leitura: lançar o item no Real, sem enviar, e mudar o valor no Aranda pode soltar a ligação com o lançamento | Rafa reproduz; Bia | Teste que mostre que acontece (e correção) ou que não acontece | Relato da correção da F6; ninguém reproduziu |
| 8 | Limites aceitos por escrito no `INTEGRACAO.md`, sem a palavra da Claudia: custo que volta ao valor antigo com o Aranda sem rede (F6-B5) e custo antigo, de id sorteado, que pode voltar uma vez | Claudia | Aceitos ou viram ordem | `INTEGRACAO.md`, seção 4 |
| 9 | Textos: com o gasto esperando, Planos diz "Você separou R$ 240", que a conta da semana não separa (F6-B6); em "É o plano?", o alto da lista diz que o Real não soube o grupo, e ele sabe | Theus escreve; Duda troca | Textos aprovados nas duas telas | Vi os dois no meu build |
| 10 | `revisar-design.cjs` sai com 0 sem montar 48 cenas: o 0 não prova nada | Duda | Sai com 1 quando falta cena, e monta as telas novas | Achado da Bia (F6-B6); não rodei |
| 11 | `refazer-secao6.mjs` (6 contas) e `sonda-porta.mjs` (1 caso) saem com 1 porque esperam regras antigas | Claudia nomeia; proponho Rafa | Os dois saem com 0 nas regras aprovadas. **Segunda vez** que aponto | Relato da Bia na F6 |
| 12 | Perguntas minhas de `ORDENS-FECHO.md` sem resposta escrita: descontar o gasto sem resposta também na semana passada e no fechamento; casos G e H (667 e 740); "Ver todas as contas" | Claudia | Três respostas no `ESTADO.md` | Os testes já fixam G e H; "Ver todas as contas" não mudou |
| 13 | OF-R4 e OF-R6 (virada do mês, fixa fora do normal, aviso ao fechar) sem revisão registrada | Bia e Theus | Veredito por id no `ESTADO.md` | `ESTADO.md`, seção Open Finance |
| 14 | Rodada 5 sem revisão registrada: R5-01, R5-02, R5-03a, c e d, R5-05 (Bia); R5-02a e b, R5-05a e b, R5-07e (Léo); R5-06c a e, e os textos do aviso de saída (Theus) | Bia, Léo, Theus | Veredito por id no `ESTADO.md`, ou a Claudia encerra as que o visual calmo substituiu | `ESTADO.md` ainda diz "falta" |
| 15 | Duas abas no Manga e no Aranda: corrigido (C9), mas o roteiro dos três apps só cobre o Real | Rafa | `node scripts/tres-apps.cjs --so abas` cobre os três | `duas-abas.cjs` do Aranda passa; a saída do conjunto diz "ainda não cobertos" |
| 16 | Manga: com a conta sem responder, a tela abre vazia sem dizer que está buscando; e não abre sem rede com uma visita só | Claudia decide; Duda | Tela diz "Buscando seus dados" e `abre-sem-rede.cjs` do Manga passa com uma visita, ou a decisão de não mexer fica escrita | Não conferi nesta rodada |
| 17 | Decisões da rodada 5: guarda de toque duplo (500 ou 350 ms); meta nova já com valor guardado sem linha no histórico; CPF de 10 dígitos só em transferência; guardar além do alvo; "Guardar" principal em meta alcançada | Claudia | Cada uma com resposta no `ESTADO.md` | `entregas/open-finance/ceo/anexo.md:38`: "não decidi aqui" |
| 18 | A cópia inteira de um app (saúde no Manga e no Aranda) só enxuga quando ele abre: sem abrir, fica no aparelho sem prazo | Claudia abre ordem; Rafa; Léo antes | Roteiro prova que sair por um app enxuga os outros dois | Limite escrito no `INTEGRACAO.md` |
| 19 | Envios do orquestrador sem registro: `dba8772` e `864c4e3` (22/12, 09:08 UTC), `8da743d` (10:15 UTC), e os dos vizinhos, sem hora | Orquestrador | Linha com hora, commit, motivo e autorização no `ESTADO.md`. **Segunda vez** | Histórico de envios em `F-fecho-roteiros.txt` |
| 20 | Servidor sem dono na porta 4996 (pasta `real-of`, no ar desde 10:08 UTC) | Orquestrador encerra | `pgrep -af vite` vazio. **Terceira vez** com servidor sem dono | Processo 31703 |
| 21 | Backlog antigo: grupo apagado e "Outros"; data ao concluir tarefa e leitura de 45 dias; duas edições do mesmo item; tirar de uma meta para cobrir semana estourada; valor da fixa paga no Aranda (OF-R4-A3) | Claudia prioriza | Cada um vira ordem ou sai da lista | Não verifiquei |

## Depende do dono (pela Claudia)

| # | O quê | Como ele confere |
| --- | --- | --- |
| D1 | Prazo de 30 dias da cópia à espera (suposição nos três apps, `COPY_WAIT_DAYS`); a equipe recomenda manter | Responde sim ou outro número |
| D2 | Aranda: quando outra conta entra, a fila da primeira fica até 30 dias (Real e Manga descartam) | Escolhe manter ou descartar; README e aviso do Aranda seguem a resposta |
| D3 | Aprovação visual do app calmo pronto (Mês, Ajustes, Bancos, Lançar, Do banco), do custo na tarefa do Aranda e dos avisos de entrada dos três apps | Folhas em `entregas/calmo/frontend/folhas/`; no Aranda, `shots/custo/`; avisos nas pastas `frontend/` de cada repositório |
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
