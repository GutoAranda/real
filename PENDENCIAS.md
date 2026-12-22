# Pendências do Real

Só o que está aberto, depois da auditoria de fecho da rodada 5 (Kaká, 22/12/2026). Conferido sobre o meu build: Real `e238692`, Aranda `f56f487`, Manga `d39f9a1`. Detalhe, hashes e saídas: `entregas/rodada-5/projetos/auditoria-de-fecho.md`. Histórico até a rodada 4: `entregas/rodada-5/projetos/PENDENCIAS-historico-ate-rodada-4.md`.

**O bloqueio de publicar os três apps juntos NÃO cai ainda.** O roteiro dos três passa (8 de 8), mas a R5-04 e a R5-07 não estão fechadas: faltam os itens 1, 2 e 3.

**Envios ao GitHub:** todos do orquestrador, como cópia de segurança, com o dono avisado. Real: `origin/inicio` em `d074576` (envios de 22/12 às 03:19 e 03:29 UTC); Aranda e Manga: `integracao-real` do remoto em `7159e5e` e `2807c74`. Nenhum envio da equipe na rodada 5: os commits dela estão só nesta máquina (Real 33 à frente). Nada em `main`.

| # | Aberto | Dono | Pronto quando | Evidência de hoje |
| --- | --- | --- | --- | --- |
| 1 | **Segura o bloqueio.** R5-04a e R5-04b (fila por aba no aparelho) sem revisão do Léo; mudou o armazenamento sem as ameaças validadas antes | Léo | Léo aprova sobre `e238692`; `node scripts/abas-saida.cjs <porta>` segue 8 de 8 | 8 de 8 no meu build; ameaças em `entregas/rodada-5/backend/R5-04a-ameacas-e-casos.md` |
| 2 | **Segura o bloqueio.** R5-07d (Manga, conta lenta) sem revisão do Léo; casos 3 e 4 dele nunca rodados | Léo revisa; Rafa roda os casos 3 e 4 | Léo aprova sobre Manga `d39f9a1`; os 4 casos de `R5-07-casos-leo.json` com saída colada | Casos 1 e 2: saída 0, 11 pesos e 8 itens (`projetos/fecho-manga-conta-lenta.txt`) |
| 3 | **Segura o bloqueio.** Duas abas no Manga e no Aranda: mesma causa da R5-04, não corrigida (Léo: "teste obrigatório") | Rafa, com o Léo antes de construir | `node scripts/tres-apps.cjs --so abas` cobre os três apps e passa | Hoje a conferência `abas` cobre só o Real |
| 4 | **Dinheiro.** Semana da virada do mês muda sozinha no dia 1: 675,45 vira 668,51 (não guardou) e 491,13 vira 512,90 (guardou a mais) | Claudia decide a regra; Rafa; Bia revisa | Regra escolhida, teste "R5-03b" atualizado para ela e texto na tela se o salto ficar | Teste fixa os números de hoje (`48bcfd0`); só na conta, não na tela |
| 5 | R5-03a, c e d sem a segunda revisão da Bia (a primeira reprovou a ordem) | Bia | Bia aprova sobre `e238692` | Minha conta à mão bate: `projetos/conta-da-kaka.txt` |
| 6 | R5-01, R5-02 e R5-05 nunca passaram pela Bia | Bia | Uma linha de veredito por ordem no `ESTADO.md` | Roteiros passam no meu build |
| 7 | R5-05a, R5-05b, R5-02a, R5-02b e R5-07e sem a segunda revisão do Léo | Léo | Veredito por id no `ESTADO.md` | `R5-05-casos-leo.mjs` 24 de 24 (resultado do Rafa, não rodei de novo) |
| 8 | R5-06c, d, e sem revisão do Theus; textos novos "Sair sem enviar?" (outra aba) e "Apareceu mais uma alteração…" nunca lidos por ele | Theus | Veredito no `ESTADO.md` e os dois textos aprovados ou reescritos | Abri 8 de 8 capturas de `frontend/R5-06-achados-theus/` e a do aviso |
| 9 | Manga: com a conta sem responder, a tela abre vazia ("lista vazia", metas padrão) sem dizer que está buscando; o dado não se perde mais | Claudia decide; Duda | Tela diz "Buscando seus dados", ou a decisão de não mexer fica escrita | Passo 4 de `manga/entregas/rodada-5/backend/R5-07d-conta-lenta.txt` |
| 10 | Decisões da Claudia: guarda de toque duplo (500 ou 350 ms); meta nova já com valor guardado sem linha no histórico; CPF de 10 dígitos só em transferência; guardar além do alvo; "Guardar" principal em meta alcançada | Claudia | Cada uma com resposta escrita no `ESTADO.md` | Recomendações nos relatos de Duda, Rafa, Bia e Theus |
| 11 | Mensagem rápida cobre título e botões no celular em conta de verdade (até 8 s) | Claudia leva ao dono (mudança visual); Duda | Dono aprova a posição nova pelas capturas em 390 e 820 px, 2 temas | Achado do Theus; proposta nunca renderizada |
| 12 | Enxugamento da cópia só roda quando o próprio app abre: sem abrir, a cópia inteira (saúde no Manga e no Aranda) fica no aparelho sem prazo | Claudia abre ordem; Rafa; Léo antes | Roteiro prova que sair por um app enxuga os outros dois sem abrir | Limite escrito nos dois READMEs e no `INTEGRACAO.md` |
| 13 | Manga não abre sem rede com uma visita só (o Real resolveu em `d271aa8`) | Claudia decide; Duda | `scripts/abre-sem-rede.cjs` do Manga passa com uma visita | O roteiro do Manga informa isso a cada execução |
| 14 | README do Real ainda diz "os 21 passos"; são 22 | Rafa | Linha 203 do `README.md` acertada | Meu resultado: 22 de 22, 69 conferências, 128 s |
| 15 | **Segunda vez (fecho da rodada 4 e agora).** Dois `vite preview` sem dono no ar (ids 794 e 9209, portas 4741 e 4742) | Orquestrador encerra | `pgrep -af vite` vazio | Lista de processos no anexo |
| 16 | Hora dos envios do orquestrador aos vizinhos não registrada, e os repositórios locais não guardam o histórico desses envios | Orquestrador | Linha com hora e commit no `ESTADO.md` | `git ls-remote` de hoje no anexo |
| 17 | Backlog antigo que a rodada 5 não tocou (grupo apagado e "Outros"; data ao concluir tarefa e leitura de 45 dias; duas edições do mesmo item; revisão dos commits de Open Finance; os "seria bom") | Claudia prioriza | Cada um vira ordem ou sai da lista | Não verifiquei o estado deles; lista no histórico |
| 18 | C3-B4 (cosmético, rodada calmo): em Lançar, com "Parcelar" aberto, a folha rola e o valor sai da vista. Medido digitando tudo pelo teclado: em 360x740 rola 159 px (valor e data somem); em 1280x800, 59 px (valor cortado); em 390x844 e 820x1180 continuam à vista. O texto do achado chegou cortado à Duda | Duda, com o Theus | Com as parcelas preenchidas, valor e data à vista em 360x740 e 1280x800, também com o teclado aberto | Medição da Duda em 22/12, na correção da revisão da C3 |
| 19 | Mensagem rápida (C3-T3): em 390 px, com "Ver a conta da semana" aberta e sem rolar, ela passa por 8 s sobre dois valores do gasto por dia. Rolando, nada fica coberto. Com a conta fechada, não cobre nada | Theus aceita ou pede outra posição | Decisão do Theus | `node scripts/conferir-mensagem.cjs 4517` |
| 20 | `conferir-of.cjs` ainda procura a Semana antiga; a frase nova do aviso de fechar foi trocada nele, mas o roteiro não foi rodado | Duda, na C5 | O roteiro passa inteiro | Já anotado no `ESTADO.md`, linha da C3 |
| 22 | C4-T3: Mês e Ajustes só trocaram o nome e os centavos; o cartão Bancos ainda fala em Pluggy, Supabase, "segredos da função" e OPEN-FINANCE.md. Desenho e textos prontos: `prototipos/calmo/mes.html`, `ajustes.html` e "Mês e Ajustes" em `entregas/calmo/design/textos.md` | Claudia abre ordem própria (Theus sugere depois da C5); Duda | As duas telas no visual calmo, sem termo técnico, em 390, 820 e 1280 px, claro e escuro | Achado do Theus na revisão da C4 |
| 23 | C4-T5: mês passado sem nenhuma conta marcada agora diz "Nada foi marcado neste mês." e "Sem marcação". Falta o Rafa confirmar a regra: conta sem "Vale a partir de" aparece também nos meses de antes de a pessoa usar o app | Rafa confirma | Resposta escrita no `ESTADO.md` | `node scripts/conferir-revisao-c4.cjs 4517` |
| 24 | **Dinheiro**, mesma família da C5-B2 (lido no código, não reproduzido na tela): criar ou editar uma conta ou um plano não refaz a dúvida do gasto do banco que já espera em "Falta você". Ex.: Luz de R$ 240,00 na fila sem conta cadastrada; o dono cria a conta Luz de R$ 240,00: até a próxima resposta ou busca, a conta sai do mês e o gasto inteiro sai da semana | Rafa; Bia revisa | Teste com conta e plano criados depois do gasto, com o peso igual ao da pergunta | `ofRever` só é chamado ao salvar, importar ou apagar lançamento (`web/src/app.js`) |
| 25 | Etiqueta "pendente" (C5-T6) segue na lista "O que você gastou" (`tagBanco`, `web/src/app.js`): o achado pedia só a linha de Do banco | Theus decide | Tirar ou manter, por escrito | Mesmo termo, outra tela |
| 26 | Textos escritos pela Duda na C5 sem desenho: ligação cancelada, banco que pede nova entrada, domingo com o banco vencido ("Para fechar, a semana espera o banco voltar."). O cartão "ainda não fechou" usa fundo cheio, e não o tracejado da espera, porque tem botão | Theus | Aprovados ou reescritos | `fraseCon` e `vSemana`, em `web/src/app.js` |

## Depende do dono (pela Claudia)

| # | O quê | Como ele confere |
| --- | --- | --- |
| D1 | Prazo de 30 dias da cópia à espera (suposição nos três apps, `COPY_WAIT_DAYS`); a equipe recomenda manter | Responde sim ou outro número |
| D2 | Aranda: quando outra conta entra, a fila da primeira fica até 30 dias (Real e Manga descartam) | Escolhe manter ou descartar; README e aviso do Aranda seguem a resposta |
| D3 | Aprovação visual: desenho novo (commit `08d1f78`: contorno no estouro, "Lançar" na barra, tema escuro) e avisos de entrada dos três apps | Folhas em `entregas/rodada-5/design/folhas/` e nas pastas `frontend/` de cada repositório |
| D4 | Nenhum outro repositório da conta com Pages ligado (condição 1 do Léo) | 5 minutos: abrir `conta.github.io/` e esperar 404; Settings, Pages de cada repositório |
| D5 | Regras de acesso do banco nas três tabelas (`real_docs`, `todos`, `manga_docs`) | Entrar com uma segunda conta de teste e ver que não enxerga nada da primeira |
| D6 | Uso com a conta de verdade, em aparelho de verdade, com extrato do próprio banco | Ninguém da equipe viu: tudo foi provado com banco fictício e navegador de teste |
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
