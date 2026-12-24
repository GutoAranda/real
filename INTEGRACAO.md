# Contrato entre Real, Aranda e Manga

Os três apps usam a **mesma conta** e o **mesmo projeto Supabase**. Este arquivo diz, linha por linha, o que cada um
lê e escreve nos dados do outro, o que cada um guarda no aparelho e o que ainda não foi conferido na conta de verdade.

O resumo (quem lê e quem escreve o quê) está também no README.md, seção "Contrato entre os três apps"; os dois
mudam juntos.

Regra geral: cada app é dono dos próprios dados. Tocar no dado do vizinho só pelo que está escrito aqui. Mudou o
código de um lado? Muda este arquivo no mesmo commit.

Escrito em 21/12/2026 e acertado em 22/12/2026 (rodada 5, ordem R5-02), sobre o branch `inicio` do Real e o branch
`integracao-real` do Aranda (`39dd5e5`) e do Manga (`832caa2`). O que está escrito sobre os vizinhos vale para esses
commits; nada disso está no `main` deles ainda. Nos caminhos abaixo, `web/src/...` sem outro nome é do Real.

## Decisão do dono: os três apps ficam no mesmo endereço

Confirmado pelo dono em 21/12/2026: Real, Aranda e Manga serão publicados no mesmo endereço do GitHub Pages, cada um numa pasta. Consequências que valem para os três:

- **Cada app em pasta própria, nenhum na raiz.** As pastas, confirmadas pelo dono em 22/12/2026: `/treinos/` (Aranda),
  `/manga/` (Manga) e `/real/` (Real). Continuam sendo três apps separados. Nenhum pode ficar na raiz do endereço: o
  guardião de arquivos (service worker) de um app vale para a pasta dele e tudo o que está abaixo; na raiz, ele
  atenderia também as páginas dos outros dois.
- **Condições para publicar os três juntos.** As quatro precisam valer ao mesmo tempo; a 1 e a 2 são da segurança (Léo):
  1. **Nenhum outro site no mesmo endereço.** No navegador, "o mesmo endereço" é o domínio inteiro, não a pasta: qualquer
     página servida ali lê a sessão e as cópias dos três apps (`localStorage`, IndexedDB, Cache Storage) e pode registrar
     um guardião de arquivos por cima das pastas deles. No GitHub Pages, **todos os repositórios da mesma conta com Pages
     ligado saem no mesmo domínio** (`conta.github.io/repositório/`): cada um deles conta como "outro site". Enquanto
     os três estiverem nesse domínio, nenhum outro repositório da conta pode ter Pages ligado, e nada pode ficar na
     raiz. Se o dono quiser publicar outra coisa, o caminho é um domínio só para os três. **Quem confere: o dono**, na
     lista de repositórios com Pages; nenhum roteiro enxerga isso (o roteiro só prova que o conjunto montado não tem
     nada na raiz).
  2. **Nenhum código de terceiros nos três apps.** Nenhum script, folha de estilo ou fonte vem de outro endereço na
     hora do uso: sem CDN, sem medição de audiência, sem botão ou moldura de outro serviço. Código que roda em um app
     alcança os dados dos três. O que vem de pacotes (`package.json` de cada app) entra **dentro do build**, é servido
     da pasta do próprio app e tem a versão travada no `package-lock.json`: Real e Manga, `@supabase/supabase-js` e as
     fontes `@fontsource-variable`; Aranda, os mesmos mais `react` e `react-dom`; Manga, também `@zxing/library`
     (leitor de código de barras). Pacote novo, ou qualquer coisa carregada de fora, passa pela segurança antes.
     Rede para fora só existe uma, e é dado, não código: o Manga consulta `https://world.openfoodfacts.org` quando a
     pessoa lê um código de barras, e a resposta é tratada como texto. Link que abre outro site em outra aba, com
     `rel="noopener noreferrer"`, não conta como código de terceiros: é navegação, não código nem pedido feito pelo
     app (hoje, no Aranda: a busca "ver execução" no YouTube, `web/src/pages/Workout.jsx`, e o link que a pessoa fixa
     num exercício, `web/src/pages/Exercises.jsx`; no Real e no Manga não há nenhum). **Quem confere:** a política de
     conteúdo de cada app (`script-src 'self'` mais os hashes dos scripts da própria página) e o roteiro do conjunto,
     conferência `politica`. Condição confirmada pelo Léo em 22/12/2026 (revisão da R5-02, sobre o commit `83f4443`).
  3. **O roteiro do conjunto passa** (`node scripts/tres-apps.cjs`, seção 6), rodado sobre os commits que vão ser
     publicados, com os três repositórios sem alteração fora de commit.
  4. **Cada app na pasta combinada**, com o build feito a partir do `web/.env` que tem as pastas dos outros dois.

  Os dois pré-requisitos antigos da segurança já estão feitos no branch `integracao-real` dos vizinhos, e o roteiro
  do conjunto confere os dois a cada rodada:
  - **A1, feito** (Aranda `bd97b1a`, Manga `72db7d8`). O guardião de arquivos de cada app, ao ativar, apaga só os
    caches com o próprio prefixo (`aranda-`, `manga-`, `real-`). Conferência `caches`.
  - **A2, feito** (Manga `72db7d8` e `fab9523`). A cópia do Manga no aparelho leva o id da conta, cópia de outra conta
    é descartada e, em saída vinda de fora, fica só o que falta enviar (seção 3). Conferência `copia`.

- Os três compartilham o armazenamento do navegador e a sessão: sair de um encerra a sessão dos outros dois.
- **Quem sai, enxuga os três (item 17).** Terminada a sessão, o app apaga a própria cópia e tira dos outros dois, neste
  aparelho, o que a conta já tem. O que falta enviar fica, com dono e data, até a mesma conta entrar. A regra está em
  `web/src/vizinhos.js`, **igual byte a byte nos três repositórios** (mudou em um, muda nos três). Travas:
  - só mexe sem sessão no aparelho (`sb-…-auth-token`), conferindo antes de cada app; na dúvida, não apaga: texto
    ilegível, documento desconhecido, fila vencida ou de outra conta ficam como estão, e a data da espera não é renovada;
  - não grava a marca `real:saiu` nem `manga:saiu` do vizinho, não fala no canal dele e não toca em `real:pend:*`,
    `manga:pend:*`, fotos, temas, preferências nem caches;
  - abre o IndexedDB `treinos` sem criar, e lê a fila, decide e apaga na mesma transação;
  - repete na saída por fora e ao abrir qualquer um dos três sem sessão, para o caso de a aba fechar no meio.
  Se a sessão não terminar, nada é apagado em nenhum dos três e o app diz isso. Se um vizinho tem algo por enviar, o
  aviso antes de sair diz qual e que fica guardado (texto e aviso à espera da confirmação da Claudia).
- O service worker de cada app, ao ativar, apaga só os caches com o prefixo dele (`real-`, no Real:
  `web/public/sw.js`). Cache Storage é um só por endereço; apagar "tudo que não é meu" derrubaria os vizinhos.
- Uma falha que permita executar código em um app alcança os dados dos três. Validação e escape de tudo que entra de fora valem com o mesmo rigor nos três.
- Os atalhos entre os apps usam caminho no mesmo endereço, e a pasta de cada um vem da **configuração de build** de quem
  desenha o atalho, nunca do código. Pastas definidas pelo dono em 22/12/2026: Aranda em `/treinos/`, Manga em `/manga/`,
  Real em `/real/`.

  | App que desenha | Arquivo de configuração | Variáveis | Onde é lido |
  |---|---|---|---|
  | Real | `web/.env` | `VITE_ARANDA=/treinos/`, `VITE_MANGA=/manga/` | `web/src/irmaos.js` |
  | Aranda | `web/.env` | `VITE_REAL_BASE=/real/`, `VITE_MANGA_BASE=/manga/` | `web/src/irmaos.js` |
  | Manga | `web/.env` | `VITE_PASTA_ARANDA=/treinos/`, `VITE_PASTA_REAL=/real/` | `web/src/irmaos.js` |

  Variável vazia ou ausente: o atalho não é desenhado (`caminhoIrmao` só aceita caminho absoluto no mesmo endereço; a
  regra está em `irmaos.test.js` nos três). No Real, o roteiro `troca-de-conta.cjs` confere a tela fora da demonstração
  nos dois sentidos: build com as pastas mostra os dois links, build sem elas não mostra nenhum. Na demonstração
  (`?demo`) os dois atalhos aparecem, sem sair do Real. O `base` do `vite.config.js` dos três continua `'./'` (caminho
  relativo): cada app funciona na pasta em que for publicado; quem publica precisa pôr cada um na pasta da tabela.

## 1. O que o Real faz nos dados dos vizinhos

### Aranda: tabela `todos` (id bigint, user_id, date, text, done, created_at)

| # | O que o Real faz | Campos | Onde está |
|---|---|---|---|
| A1 | **Lê** as tarefas dos últimos 45 dias, ao entrar e sempre que o app volta para a frente. A consulta leva o id da conta (`user_id`), além da regra de acesso do banco | `id, date, text, done` | `web/src/app.js`, `loadExt` |
| A2 | Confere o formato do que leu antes de usar ou guardar (id numérico ou de texto simples, data que existe, texto até 200) | os mesmos | `web/src/app.js`, `cleanExt`; `web/src/backup.js`, `idTarefa` |
| A3 | **Cria** uma tarefa quando você planeja uma atividade com custo e deixa marcado "Criar também como tarefa" | grava `text` (até 200), `date`, `done: false`; `user_id` e `id` vêm do banco | `web/src/app.js`, `createTodo`, chamada por `commitPlan` |
| A4 | **Cria** a tarefa "Pagar X" a partir de uma fixa que vence na semana | os mesmos de A3; o id da tarefa fica em `fixed.items[].task[AAAA-MM]` | `web/src/app.js`, `createTodo`, chamada pela ação `duetask` |
| A5 | **Conclui** a tarefa (`done: true`) quando o gasto planejado é salvo, quando você toca "Não gastei" ou quando marca a fixa como paga. A alteração leva o id da conta e o id da tarefa | atualiza só `done` | `web/src/app.js`, `finishTodo`, chamada por `commitEntry`, `pskip` e `pay` |
| A6 | Acerta o planejado com a tarefa: nome e data seguem a tarefa; concluída lá, pede o valor aqui; sumiu de lá, avisa | nada é escrito no Aranda | `web/src/logic.js`, `reconcile`; `web/src/app.js`, `applyExt` |

O Real **nunca** apaga tarefa, nunca muda texto ou data de tarefa existente e não toca em `user_settings`
(`todo_plan`, `todo_recurring`) nem em nenhuma outra tabela do Aranda.

### Manga: tabela `manga_docs`, documento `shop`

| # | O que o Real faz | Campos | Onde está |
|---|---|---|---|
| M1 | **Lê** a lista de compras, ao entrar e sempre que o app volta para a frente. A consulta leva o id da conta (`user_id`) | `data.items[]`: usa só `when`, `done` e `spent` | `web/src/app.js`, `loadExt` |
| M2 | Joga fora o resto antes de guardar: nome do item, quantidade e categoria **não ficam** na memória nem no aparelho | fica `{ when, done, spent? }` | `web/src/app.js`, `shopItem` e `cleanExt` |
| M3 | Cada data com item por comprar vira uma "ida ao mercado" reservada na semana, com valor estimado: o valor típico definido pela pessoa e, sem ele, a mediana das últimas idas lançadas. As idas que ninguém ajustou à mão acompanham a estimativa sempre que ela muda | nada é escrito no Manga | `web/src/logic.js`, `reconcile`, `marketInfo` e `applyMarket`; `web/src/app.js`, `applyExt` e `syncMarket` |
| M4 | Quando os itens de uma data trazem `spent`, a soma aparece no aviso da Semana ("Lá consta R$ ...") e como valor já preenchido em "Quanto custou?", com a origem escrita embaixo do campo. Nada é lançado sozinho | soma de `spent` por `when`; soma zero não vira sugestão | `web/src/logic.js`, `reconcile` (campo `spent` do planejado) e `paidHint`; `web/src/app.js`, ação `pdone` e `drawEntry` |
| M5 | `spent` corrigido no Manga: vale o valor novo. Apagado com a ida ainda na lista: a sugestão sai. Data fora da lista: a última sugestão fica. Ida já lançada ou "não gastei": não muda mais | nada é escrito no Manga | `web/src/logic.js`, `reconcile`; regra travada em `web/src/logic.test.js` |

O Real **não escreve nada** no Manga.

## 2. O que Aranda e Manga leem do Real (`real_docs`)

Existe no branch `integracao-real` dos dois vizinhos (Aranda `faacde6`, em `web/src/real.js` e `web/src/data/real.js`;
Manga `72db7d8`, em `web/src/docs.js`, `realTrips` e `reservedFor`), ainda não no `main` deles. A tabela abaixo é o
contrato do lado do Real: o que cada documento garante a quem lê. Desde a ordem C6 há **uma** gravação de vizinho em
`real_docs`: o custo da tarefa, pelo Aranda (R5).

Tabela `real_docs` (`user_id`, `id`, `data` jsonb, `updated_at`), criada por `supabase/2026-12-21-real.sql`, com
acesso por linha só para o dono. Como a conta é a mesma, Aranda e Manga já conseguem ler sem SQL novo.

| # | Quem lê | O quê | Formato | Quem garante o formato no Real |
|---|---|---|---|---|
| R1 | Aranda | Custo planejado de uma tarefa | documento `plan`: em `data.items[]`, o item com `src: "aranda"` e `ref` igual ao `id` da tarefa. `v` = custo em reais; `entry` preenchido = já foi lançado; `skip: true` = "não gastei" | `web/src/app.js`, `commitPlan`; formato conferido em `web/src/backup.js`, `conferirDoc` (item `plano`) |
| R2 | Aranda | Tarefa "Pagar X" ligada a uma fixa | documento `fixed`: em `data.items[]`, `task` é `{ "AAAA-MM": id da tarefa }`; `v` = valor; `paid["AAAA-MM"]` = data em que foi paga | `web/src/app.js`, ações `duetask` e `pay`; `conferirDoc` (item `fixa`) |
| R3 | Manga | Valor reservado para uma ida ao mercado | documento `plan`: item com `src: "manga"` e `ref` igual à data (`when`, AAAA-MM-DD). `v` = valor reservado; `entry` preenchido = a compra já foi lançada no Real | `web/src/logic.js`, `reconcile`; `conferirDoc` (item `plano`) |
| R4 | Manga (escreve no próprio documento) | Quanto custou a compra | no item comprado de `shop.items[]`, `spent`: número em reais, de 0 a 9.999.999,99. O Real soma os `spent` da mesma data. Para informar o total da ida de uma vez, grave o total em um item e deixe os outros sem o campo | lido em `web/src/app.js`, `shopItem`; somado em `web/src/logic.js`, `reconcile` |

| R5 | **Aranda grava** (ordem C6, rodada "calmo"; branch `custo-na-rotina` do Aranda, ainda não publicado) | O custo que a pessoa digita na tarefa, em "Quanto custa?" | documento `plan`, o mesmo item de R1. **Tarefa sem item:** nasce `{ id, src: "aranda", ref, name, d, v, u }`: `id` = `ar-<id da tarefa>`, o mesmo que o Real usa (`idDoCusto` lá, `idDaTarefa` em `web/src/logic.js`), `ref` = id da tarefa (número), `name` = texto da tarefa (até 200), `d` = data da tarefa, `v` = custo em reais (0,01 a 9.999.999,99), sem `g` (o Real mostra em "Outros" até a pessoa escolher o grupo). **Tarefa com item em aberto:** muda só `v` (e o carimbo `u`); nunca cria outro. **Custo apagado:** o item em aberto sai de `items` e ganha marca em `del`. **Item já lançado (`entry`) ou "não gastei" (`skip`):** nunca é tocado. Nada além disso é escrito: nem outros itens, nem outros campos, nem outro documento | no Aranda: `web/src/data/real.js`, `aplicarCustos` e `enviarCustos` (testes em `web/src/data/real-custo.test.js`; roteiro `scripts/custo-na-rotina.cjs`). No Real: `commitPlan` usa o mesmo id e `umPorRef` (`web/src/logic.js`) deixa um item só por tarefa depois da mescla; o que o Real aceita e como mescla está travado em `web/src/calmo-c6.test.js` |

Regras para quem lê `real_docs`:

- **Só leitura, com uma exceção (R5).** Os documentos do Real carregam carimbos de sincronização (`u`, `del`, `fu`) e
  são gravados com conferência de `updated_at` (`web/src/logic.js`, `stampDoc` e `mergeDoc`; `web/src/app.js`,
  `flush`). Quem gravar sem esse cuidado apaga dado ou ressuscita o que foi excluído. Para qualquer outra coisa, o
  caminho continua sendo o vizinho escrever no documento dele e o Real ler (como em R4).
- **Como o Aranda grava em R5, passo a passo** (é o mesmo cuidado do `flush` do Real, sem a gravação forçada):
  1. Lê `plan` da própria conta (`user_id` e `id` na consulta), com `updated_at`.
  2. Aplica só os pedidos da fila sobre o que leu. Pedido mais velho que a mudança de valor no Real é descartado (seção 4,
     item 9). Item alterado ou novo: `u = max(hora em que foi digitado, u anterior + 1)`. Item apagado:
     `del[id] = max(hora em que foi digitado, u do item + 1)`. Documento: `u = max(agora, u anterior + 1)`. `fu` e os demais
     campos ficam como estavam.
  3. Grava só se `updated_at` ainda é o que foi lido (documento que não existe: insere; se outro inseriu antes, volta
     ao passo 1). Alguém gravou no meio: volta ao passo 1, até 3 vezes; depois desiste e **o pedido fica na fila**.
     O Aranda nunca grava por cima sem conferir.
  4. Documento fora do formato (`items` que não é lista, `del` que não é mapa, linha sem `updated_at`): não grava.
- **Fila no aparelho.** O custo digitado aparece na tela na hora e fica numa fila guardada no aparelho
  (`<id da conta>:custos`, no mesmo armazenamento da réplica do Aranda), até chegar ao Real. Só segue quando há rede
  **e** as tarefas já foram enviadas: o Real nunca recebe custo de tarefa que ainda não existe na conta. Sem rede, sem a
  tabela `real_docs` no projeto ou com resposta estranha: fica na fila, sem aviso de erro, e tenta de novo a cada
  sincronização. Sem espaço no aparelho, a mudança segue na memória da aba até ser gravada ou enviada (fechar a aba antes disso a perde). Fila com pedido conta como "alteração por enviar" na regra da cópia que espera a conta (seção 3).
- **Conta em que o Real nunca foi aberto:** o Aranda cria o documento `plan` só com `items` e `u`. O Real, ao abrir
  pela primeira vez, lê e mescla como qualquer documento vindo de outro aparelho.
- Item excluído não aparece em `items` (a marca fica em `del`). Ignore os campos `u`, `del` e `fu`.
- Valores são números em reais com duas casas; datas são `AAAA-MM-DD`; meses, `AAAA-MM`.
- O documento pode não existir (conta que nunca abriu o Real): trate como lista vazia.

Sem SQL novo nesta rodada: nada aqui precisa de tabela, coluna ou regra de acesso além do que já existe. A gravação
de R5 usa a regra de acesso que `real_docs` já tem (cada pessoa só acessa os próprios documentos), com o `user_id` na
linha e na consulta.

### Os três se atualizam sozinhos (24/12/2026, pedido do dono)

Ninguém precisa tocar em atalho nem trocar de app para a informação passar. `web/src/aovivo.js` é igual nos três:

- **Quem grava:** o Aranda envia o custo assim que a pessoa confirma, sem o 1,5 s de espera. Nos três, o que falta enviar segue também
  quando o app sai da tela (`aoSair`). Depois de gravar, o app avisa os outros abertos no mesmo navegador (canal `casa:mudou`, sem dado).
- **Quem recebe:** com o app na tela, a cada 6 segundos ele faz uma pergunta pequena à conta (só datas de gravação e as tarefas) e busca
  os dados apenas se algo mudou. Escondido, não pergunta. Sem resposta, o intervalo dobra até 1 minuto.
- **Tela ocupada:** com folha aberta ou campo em uso, no Real e no Manga, a novidade espera e entra depois.
- **Limite:** sem internet, a alteração fica guardada e segue quando a rede volta. Aparelho que derruba o app no mesmo instante do toque
  envia na próxima abertura do app de origem.
- **Conferência:** `scripts/tres-apps.cjs --so vivo`.

## 3. O que cada app guarda no aparelho

| App | Chave | O que tem | O que acontece ao sair | Onde está |
|---|---|---|---|---|
| Real | `localStorage["real:v1"]`, com sessão (em uso) | cópia dos documentos (`cfg`, `fixed`, `goals`, `plan`, meses), o **id da conta** dona da cópia (`uid`), a lista do que falta enviar (`pend`) e, dos vizinhos, tarefas (`id, date, text, done`) e compras (`when, done, spent`) | depende de como saiu e se há algo por enviar: ver a lista logo abaixo da tabela | `web/src/app.js`: `cacheLocal`, `loadLocal`, `leave`, `dropIdleCopy`, `copyPending`, `signOut` |
| Real | `localStorage["real:v1"]`, sem sessão (à espera) | **só o que falta enviar**: `uid`, `pend`, os documentos listados em `pend`, a marca `wait` e a data em que a espera começou (`at`). Nada do que a conta já tem, nenhuma tarefa do Aranda, nenhuma compra do Manga | fica por até **30 dias**; depois é apagada na próxima vez que o Real for aberto | `web/src/logic.js`, `waitingCopy`; `web/src/app.js`, `dropIdleCopy`, `loadLocal` |
| Real | `localStorage["real:pend:<aba>"]`, uma por aba com alteração por enviar (R5-04a) | a fila daquela aba: `uid`, a data em que a fila começou a esperar (`at`), `pend` e **só os documentos de `pend`**. `<aba>` é um código sorteado a cada abertura, sem dado da pessoa | some quando a aba envia tudo. Botão Sair (de qualquer aba): **sai o que o aviso mostrou**; o que uma aba guardou depois do aviso fica, até 30 dias (LEO-17). Saída por fora: ficam, até 30 dias, esperando a mesma conta. Outra conta entrando, prazo vencido ou conteúdo torto: apagada sem ser lida. Outra aba do Real que abrir ou voltar ao foco **adota** a fila (mescla, envia) e apaga a chave | `web/src/logic.js`, `tabCopy`, `tabCopies`; `web/src/app.js`, `tabCache`, `adoptTabs`, `wipeLocal` |
| Real | `localStorage["real:saiu"]` (R5-04a) | a marca da última saída pelo botão: id da conta, hora do fim e hora do aviso que a pessoa leu (`{ uid, t, de }`). Nenhum dado financeiro | fica até a próxima saída pelo botão (que a regrava). Serve para a aba que acorda depois saber que a saída foi pelo botão e não guardar nada | `web/src/logic.js`, `leftByButton`; `web/src/app.js`, `signOut`, `byButtonMark` |
| Real | canal entre abas `real:saida` (BroadcastChannel; nada é guardado) | a pergunta "alguém tem algo por enviar?" e as respostas (um número, com teto), e o aviso "a saída foi pelo botão Sair" (`{ by, uid, t, de, docs }`; `docs` é o texto do que o aviso mostrou, para a aba que ainda guardasse isso apagar; só em memória, entre abas do Real) | não se aplica | `web/src/app.js`, `byeSay`, `pendingInOtherTabs`, `signOut` |
| Real | `localStorage["real.theme"]` | tema claro ou escuro | fica (não é dado da conta) | `web/src/app.js`, ação `theme`; `web/index.html` |
| Real | Cache Storage `real-vN` | arquivos do site (página, JS, CSS, fontes, ícones); nenhum dado | fica | `web/public/sw.js` |
| Real | `localStorage["sb-…-auth-token"]` | sessão do Supabase | removida pela biblioteca ao sair | `web/src/app.js`, `signOut` |
| Real | modo `?demo` | nada: não lê nem grava dados no aparelho | não se aplica | `web/src/app.js`, `cacheLocal` (primeira linha) e `start` |
| Aranda | IndexedDB `treinos` (chaves com o id da conta na frente), com sessão | réplica de todas as tabelas, a fila de envio e as marcas de controle | o botão Sair apaga (avisa se há algo não enviado); se outra aba guardou algo depois do aviso, a fila fica à espera (LEO-17). Sessão encerrada por fora **sem** fila: a réplica é apagada. **Com** fila: ver a linha seguinte | Aranda `web/src/data/local-db.js`, `wipe` e `dropIdleCopies`; `web/src/api.js`, `wipeLocal` e `dropOtherCopies`; `web/src/App.jsx`, `logout` |
| Aranda | IndexedDB `treinos`, sem sessão (à espera) | **só a fila de envio**, sob o id da conta, e a data em que a espera começou. As tabelas (treinos, humor, sono, medicações, medidas, tarefas) saem do aparelho | fica por até **30 dias** (`COPY_WAIT_DAYS`, marcado no código como suposição à espera do dono); a tela de entrada avisa, sem mostrar dado, e deixa descartar. Fotos de progresso não são tocadas | Aranda `web/src/data/local-db.js`, `dropIdleCopies`; `web/src/pages/Login.jsx` (commit `d624aca`) |
| Aranda | `treinos.theme`, `treinos.unit`, `treinos.rest`, `treinos.lembretes` | preferências, descanso em andamento, lembretes já tocados | ficam | Aranda `web/src/util.js`, `web/src/pages/Workout.jsx`, `web/src/components/PlanReminders.jsx` |
| Manga | `localStorage["manga:v1"]`, com sessão | perfil, dias, pesos, cozinha e lista de compras, o **id da conta** dona da cópia (`uid`) e a lista do que falta enviar (`pend`) | o botão Sair apaga; o que outra aba guardou depois do aviso fica à espera (LEO-17). Outra conta entrando: a cópia é descartada sem ser lida. Sessão encerrada por fora **sem** nada por enviar: apagada. **Com** algo por enviar: ver a linha seguinte | Manga `web/src/app.js`, `cacheLocal`, `loadLocal`, `leave`, `dropIdleCopy`; `web/src/docs.js`, `readCopy` |
| Manga | `localStorage["manga:v1"]`, sem sessão (à espera) | **só os documentos que faltam enviar**, com `uid`, `pend`, a marca `wait` e a data (`at`). Perfil, peso e alimentação que a conta já tem saem do aparelho | fica por até **30 dias** (`COPY_WAIT_DAYS`, também marcado como suposição à espera do dono); a tela de entrada avisa, sem mostrar dado, e deixa descartar | Manga `web/src/docs.js`, `waitingCopy`; `web/src/app.js`, `dropIdleCopy` e `waitNote` (commit `fab9523`) |
| Manga | `localStorage["manga.theme"]` | tema | fica | Manga `web/index.html` |

A cópia do Real (`real:v1`) leva dois campos de controle: `uid` (id da conta dona) e `pend` (ids dos documentos com
alteração que ainda não chegou à conta; gravado por `cacheLocal` a partir da fila `dirty`). Sem sessão, ela é enxugada por `waitingCopy` (`web/src/logic.js`):
ficam só os documentos de `pend`, com `wait` e `at`. Em `web/src/app.js`:

| Situação | O que acontece com `real:v1` | Função |
|---|---|---|
| Botão Sair do Real | Tenta enviar antes. Se sobrar algo, pergunta ("Sair sem enviar?"). Saindo, é **apagado** o que a conta já tem e o que o aviso mostrou. O que outra aba guardou depois do aviso (sem internet, sair pode levar meio minuto) fica à espera da conta, e a entrada avisa (LEO-17) | ação `logout`, `signOut`, `leave(msg, true)` |
| Sessão encerrada por fora (outra aba, Aranda ou Manga no mesmo endereço, sessão vencida), **sem** nada por enviar | **apagada** | `leave` → `dropIdleCopy` |
| Sessão encerrada por fora, **com** alteração por enviar | **fica só o que falta enviar**: os documentos pendentes, `uid`, `pend`, `wait` e a data (`at`). O resto da cópia (o que a conta já tem, tarefas do Aranda, compras do Manga) é apagado. A memória é zerada e a tela de entrada não mostra dado nenhum | `leave` (chama `cacheLocal` antes de `reset`) → `dropIdleCopy` → `waitingCopy` |
| Outra aba do Real saiu pelo botão Sair (inclusive "Sair mesmo assim") e esta aba tinha alteração por enviar | **apagado o que foi alterado até a hora do aviso** (`de`, na marca): a pessoa já foi avisada, na aba do botão, de que se perde. O que esta aba alterou depois fica à espera (LEO-17). A aba do botão grava a marca `real:saiu` depois que a sessão termina (LEO-16: se ela não terminar, a outra aba não pode apagar nada); a aba que recebe a saída, na hora ou ao acordar muito depois, lê a marca e apaga essa parte em vez de guardar (antes era uma janela de 15 s) | `signOut`; `leftByButton`; `onAuthStateChange` (`SIGNED_OUT`) |
| Duas abas do Real na mesma conta, uma com alteração por enviar | cada aba guarda a própria fila em `real:pend:<aba>`; a outra aba regravar `real:v1` não apaga essa fila. O botão Sair conta as filas das outras abas e as respostas delas antes de sair; "Sair mesmo assim" pergunta de novo e refaz o aviso se apareceu mais coisa | `tabCache`; `pendingInOtherTabs`; ações `logout` e `logoutgo` |
| Aba fechada sem enviar | a fila dela fica no aparelho; a próxima aba do Real que abrir ou voltar ao foco, na mesma conta, adota e envia | `start` e `visibilitychange` → `adoptTabs` |
| Cópia à espera há mais de 30 dias | **apagada** na próxima vez que o Real for aberto, com ou sem sessão. A alteração que não foi enviada se perde | `dropIdleCopy`, `loadLocal`, `copyPending` → `waitingCopy` |
| A mesma conta entra de novo (em até 30 dias) | a cópia é carregada, `pend` volta para a fila e o que faltava é enviado (mescla por item com o que está na conta; os documentos que não estavam na cópia vêm da conta) | `start` → `loadLocal`; `initRemote` → `pull` e `flush` |
| Outra conta entra | a cópia é **descartada** sem ser lida para a tela nem enviada. O que a primeira conta não tinha enviado se perde | `loadLocal` |
| Abrir o Real sem sessão, cópia sem nada por enviar | **apagada** | `onAuthStateChange` (`INITIAL_SESSION`) → `dropIdleCopy` |
| Abrir o Real sem sessão, cópia com algo por enviar | **fica só o que falta enviar** (como na saída por fora), esperando a mesma conta por até 30 dias. A data não é renovada a cada abertura | o mesmo |
| Cópia sem `uid` (de versão antiga) | **descartada**, com ou sem `pend`: sem dono não dá para saber em que conta gravar | `loadLocal`, `copyPending` |

Limites conhecidos: com o Real aberto em duas abas da mesma conta, a última aba que gravar `real:v1` define o `pend` dela;
por isso o que decide é a fila por aba (`real:pend:<aba>`), não esse campo. Sem espaço no aparelho para gravar a fila, a
pendência da aba segue só na memória dela (o botão Sair ainda a enxerga pela resposta da aba, se ela estiver acordada). O prazo
de 30 dias só é conferido quando o Real é aberto: se ninguém abrir o Real nesse navegador, a cópia à espera continua lá
(o Aranda e o Manga tiram dela só o que a conta já tem; o que falta enviar, vencido ou não, fica para o Real decidir). O relógio é o do aparelho. Se ele for atrasado para antes da data gravada, a espera
recomeça de "agora" e o prazo de 30 dias é renovado, na cópia e na fila por aba (limite aceito, igual no Manga e no
Aranda: tratar data no futuro como vencida apagaria alteração não enviada de quem só acertou o relógio). O aviso entre abas depende de `BroadcastChannel`; em
navegador sem ele vale só o que está gravado no aparelho (as filas e a marca `real:saiu`). Conferido com abas de verdade
e servidor de mentira (`scripts/abas-saida.cjs`); a "aba congelada" é simulada, não verificada em celular de verdade.

A sessão do Supabase é uma só por navegador e por endereço. Publicados no mesmo domínio do GitHub Pages, os três
apps compartilham a sessão: sair de um encerra a sessão dos outros. Conferido só com servidor de mentira
(`scripts/troca-de-conta.cjs`, casos 6 a 9); não verificado em produção.

## 4. Diferenças e riscos que eu achei lendo o código dos vizinhos

Nada disto foi alterado nesta rodada. São decisões para o CEO.

1. **Data da tarefa concluída.** O Aranda, ao concluir, grava `done: true` **e** `date = hoje`
   (`web/src/data/store.js`, rota `PUT todos/:id`): a data passa a ser o dia em que foi feita. O Real grava só
   `done: true` (A5). Tarefa concluída pelo Real fica no histórico do Aranda no dia planejado, não no dia em que
   foi feita. Acerto sugerido: `finishTodo` gravar também `date`.
2. **Tarefa aberta com mais de 45 dias.** O Aranda mantém a tarefa visível até ser resolvida, com a data antiga. O
   Real só lê os últimos 45 dias (A1). Uma tarefa aberta mais antiga, com custo, aparece no Real como "não está
   mais no Aranda". Acerto sugerido: ler "abertas, de qualquer data, mais as concluídas dos últimos 45 dias".
3. **Tarefas que se repetem.** O Aranda cria a ocorrência do dia quando o app dele é aberto
   (`todo_recurring`). O Real só enxerga a ocorrência depois disso; custo em tarefa repetida vale para uma
   ocorrência só.
4. **Aranda trabalha com réplica no aparelho.** Tarefa criada pelo Real só aparece no Aranda quando ele sincroniza.
   E tarefa criada no Aranda sem rede só chega ao Real quando o Aranda enviar.
5. **Cópia do Manga em saída que não seja pelo botão: resolvido** no branch `integracao-real` (`72db7d8` e `fab9523`):
   a cópia diz de que conta é e, sem sessão, fica só o que falta enviar, por prazo limitado (seção 3). O Aranda ganhou
   a mesma regra para a réplica (`d624aca`). Diferenças que ficaram, conhecidas: o enxugamento só acontece quando o
   próprio app roda (quem sai pelo Real e nunca mais abre o Manga deixa a cópia inteira lá até abrir); o Manga não
   avisa as outras abas dele quando uma sai pelo botão (o Real avisa); e o prazo de 30 dias dos dois vizinhos é
   suposição à espera do dono.
6. **Regras apagadas e mapas.** Na mescla entre aparelhos, mapas são unidos. Em `cfg.closes`, apagar é gravar `null`
   na chave. Em `cfg.rules` e `cfg.fixAlias` (rodada 3), esquecer **tira a chave** e grava uma marca sem texto (não é segredo: é um resumo de 32 bits, e quem tem acesso à conta
   consegue testar descrições prováveis contra ele):
   `"#" + hash curto da chave` com a data (`web/src/extrato.js`, `removeRule`; `web/src/logic.js`, `mapTomb`). A mescla
   aplica as marcas (`sweepTextMap`, chamada por `mergeDoc`): a regra esquecida não volta pelo outro aparelho, mesmo
   que ele mexa nas regras depois. Marcas com mais de 90 dias são limpas; um aparelho que ficar mais de 90 dias sem
   sincronizar pode devolver uma regra esquecida. Ensinar de novo a mesma descrição cancela a marca (`setRule`); se
   outro aparelho mexer nas regras por último sem ter visto isso, vale a marca dele. Quem lê `real_docs` deve ignorar
   as chaves que começam com `#`.
7. **O Aranda lê as próprias tabelas sem pôr o id da conta na consulta** (`web/src/data/local-db.js`, `pull`:
   `select('*')` em `todos` e nas demais, sem `user_id`). Quem separa as contas ali é só a regra de acesso do banco. O
   Real e o Manga põem o id da conta em toda consulta, como segunda trava. Decisão da Claudia (rodada 4): não mexer
   agora; depende de alguém conferir, na conta de verdade, que as regras de acesso das tabelas do Aranda estão ativas
   (seção 5).
9. **Custo digitado no Aranda (R5): o que ficou de fora, conhecido.**
   - *Tarefa aberta com mais de 45 dias* (item 2 desta lista): o custo chega ao plano, mas o Real não lê a tarefa e
     mostra o planejado como "não está mais no Aranda". Mesma correção do item 2 (`web/src/app.js`, `loadExt`).
   - *Tarefa que se repete* (item 3): o custo vale para a ocorrência em que foi digitado; a próxima nasce sem custo.
   - *Tarefa descartada no Aranda com custo já no Real*: o Aranda não apaga o planejado; o Real avisa que a tarefa
     sumiu e a pessoa decide (A6). Se o custo ainda estava só na fila, o pedido é descartado junto com a tarefa.
   - *Custo digitado sem rede e mudado no Real antes do envio* (achado L2, corrigido no Aranda): vale o que foi mexido por
     último. O pedido leva a hora em que foi digitado (`at`) e o item e o valor que a pessoa via (`item`, `era`); o `u` do item
     passa a ser essa hora, não a do envio. Ex.: 45 às 10h sem rede, 60 no Real às 12h, envio às 14h: fica 60. Custo tirado no
     Real às 12h não volta. Se no Real só mudou nome, dia ou grupo, o 45 vale. Limite: se o Real mudou o valor e
     voltou ao que a pessoa via (30, 60 e 30 de novo), vale o pedido.
   - *Custo posto nos dois apps sem um ter visto o outro* (F6-L1) *e custo tirado no Real que voltava no reenvio* (F6-L2): corrigidos
     com o id fixo por tarefa. A mescla junta os dois em um, com o valor mexido por último, e a marca em `del` do id fixo barra o pedido
     mais velho que ela, mesmo que o Aranda nunca tenha lido o item. Digitar de novo depois de ver que saiu vale. Item criado por
     versão antiga (id sorteado) continua com o id que tem; se houver dois da mesma tarefa, o Real fica com um ao mesclar: o já
     lançado ou "não gastei" responde pela tarefa, senão vale o mexido por último. Limite: custo com id sorteado, criado por versão antiga,
     tirado no Real e com pedido na fila do Aranda que nunca viu esse item ainda pode voltar uma vez.
   - *Item lançado no Real, ainda não enviado, e valor mudado no Aranda depois* (item 7, corrigido no Real): o item do Aranda era o mais novo e
     a ligação com o lançamento se perdia (semana de 980, custo e gasto de 23,70, custo mudado para 30: sobravam 926,30 em vez de 956,30). Agora
     o já lançado, ou "não gastei", não reabre na mescla (`fechadoFica`, em `web/src/logic.js`). Só reabre o que o dono soltou no Real, que guarda
     em `so` do que se soltou e em `se` a hora em que aquela ligação foi feita (`fe`, no item fechado): religado ao mesmo lançamento, por Desfazer, a marca
     antiga não vale mais (LEO-7b). Os campos `so`, `se`, `fe`, `nb`, `nbu` ("é outro gasto", ver `OPEN-FINANCE.md`), `nc` e `cta` (o plano que não é, ou que é, uma conta do mês; o que é leva também `skip: true`, e o Aranda o lê como "não gastei") são do Real: quem grava no `plan` os deixa como estão.
   - *Relógio do aparelho*: os carimbos `u` usam a hora do aparelho, como no Real. Aparelho com relógio atrasado pode
     perder para uma alteração mais antiga feita em outro aparelho no mesmo item (nunca perde item novo nem exclusão
     de item que o outro lado não mexeu depois).
   - *Custo apagado no Aranda e lançado no Real sem ter visto a exclusão*: vale o lançamento (dinheiro lançado não
     some). Travado em `web/src/calmo-c6.test.js`.
   - *Sair pelo botão "Sair" do Aranda com custo ainda na fila*: o Aranda tenta enviar antes; se não der, o aviso de
     "alterações ainda não enviadas" conta os custos e, se a pessoa confirmar, a fila é apagada com a réplica (a mesma
     regra das tarefas por enviar).
   - O campo existe na folha da tarefa (lista e agenda) e ao criar pela tela Tarefas. Criar pelo check-in da noite e
     pela agenda continua sem o campo: o custo entra depois, tocando na tarefa.
8. **Endereço estranho e manifesto na barra de endereço: resolvidos nos três.** `#constructor`, `#__proto__`,
   `#toString` ou um nome que não é tela caem na tela inicial (Real `inicio`, rodada 4; Manga `87af1b1`; o Aranda já
   caía em Hoje nesses quatro, e o `39dd5e5` acertou o `%` solto na biblioteca de exercícios). Abrir `manifest.webmanifest` ou um ícone pela barra de endereço não troca mais a página guardada
   para uso sem rede (Real, rodada 4; Manga `832caa2`; Aranda `8b4ecd2`).

## 5. O que não foi verificado na conta real

Não há acesso à conta nem ao banco. Tudo abaixo foi conferido só com dados fictícios e servidor de mentira
(`scripts/sync-dois-aparelhos.cjs`, `scripts/troca-de-conta.cjs`) ou no modo `?demo`:

- Se `supabase/2026-12-21-real.sql` já foi rodado no projeto, e se as regras de acesso de `real_docs` estão ativas.
- Criar e concluir tarefa em `todos` pelo Real (A3, A4, A5): permissão, valor padrão de `user_id`, formato do `id`.
- Ler `manga_docs` pelo Real (M1) e o formato real de `shop.items` na conta do dono.
- A conferência por `updated_at` na gravação (`flush`): depende de o banco devolver o carimbo no mesmo formato em que
  foi lido.
- O evento de saída do Supabase de verdade (sessão vencida, saída em outro aparelho) disparando a limpeza.
- Abrir sem rede no endereço publicado (GitHub Pages, em subpasta) e depois de instalar no celular.
- Nenhum extrato de banco de verdade foi usado: só arquivos fictícios.
- R1 a R4: no branch `integracao-real` o Aranda mostra o custo planejado (R1 e R2) e o Manga, a reserva da ida e o
  valor pago (R3 e R4); conferidos pelos roteiros de cada vizinho, com banco de mentira. Na conta de verdade, não.
- R5 (o Aranda grava o custo no `plan`): conferido com banco de mentira (`scripts/custo-na-rotina.cjs`, no Aranda) e
  com testes dos dois lados. Na conta de verdade, não: se a regra de acesso de `real_docs` deixa o Aranda inserir e
  atualizar, se o `updated_at` volta no mesmo formato em que foi lido (a conferência depende disso), e o caminho
  inteiro com o Real aberto em outro aparelho. O roteiro do conjunto (seção 6) ainda não cobre R5.
- O conjunto dos três no endereço publicado: o roteiro da seção 6 usa um servidor local e um banco de mentira. A
  sessão dividida de verdade, as regras de acesso das tabelas dos três e a lista de sites do domínio (condição 1 do
  começo deste arquivo) ninguém da equipe viu.

## 6. Roteiro do conjunto (`scripts/tres-apps.cjs`)

Dono: Rafa (dono do contrato entre os apps), a menos que a Claudia nomeie outra pessoa na rodada. **Roda em todo fecho
de rodada e é condição para publicar** (condição 3 do começo deste arquivo).

```bash
node scripts/tres-apps.cjs             # monta os três, serve e confere tudo (cerca de 8 min)
node scripts/tres-apps.cjs --lista     # as conferências
node scripts/tres-apps.cjs --so copia  # uma só
node scripts/tres-apps.cjs --servir 4900   # só monta e serve, para abrir no navegador
```

Ele monta cada app com o `vite build` do próprio repositório, numa pasta temporária (não escreve nada nos repositórios
dos vizinhos; `ARANDA_DIR` e `MANGA_DIR` dizem onde eles estão), com um **projeto de banco fictício**, e serve os três
num servidor próprio que só tem `/real/`, `/treinos/` e `/manga/`. O resultado fica em
`entregas/rodada-5/tres-apps-<commit do Real>.json`, com o commit e o estado dos três repositórios: é por esse arquivo
que QA e segurança sabem que olharam o mesmo build.

| Conferência | O que prova | O que não prova |
|---|---|---|
| `atalhos` | uma entrada só, no Real, e ida e volta pelos atalhos nas seis direções, no celular (390 px) e no PC (1280 px), com a sessão de pé; o voltar do navegador também | tablet e tema escuro (a posição dos atalhos é a mesma do celular); sessão do Supabase de verdade |
| `caches` | cada cache tem o prefixo do dono e só arquivos da pasta dele; três guardiões, cada um valendo para a própria pasta; ativar um não apaga cache de outro nem de quem não é dos três; nada na raiz | o que acontece com um quarto site no mesmo domínio (condição 1) |
| `enderecos` | `#constructor`, `#__proto__`, `#toString` e `#nada` em cada app, abrindo direto e trocando com o app aberto: tela inicial, sem erro de página nem de console, sem código na tela | outros nomes; endereço estranho na tela de entrada (cada vizinho tem roteiro próprio) |
| `manifesto` | depois de abrir `manifest.webmanifest` e `icon.svg` na barra de endereço, sem rede o app abre a tela dele | instalado no celular |
| `copia` | sessão encerrada por outro app (Sair no Real, para o Manga e o Aranda; Sair no Manga, para o Real) com alteração por enviar: no aparelho fica a alteração pendente, com o id da conta, e some o que a conta já tem (renda, peso, remédio); a tela de entrada não mostra dado | a data e o prazo de 30 dias; o aviso da tela de entrada; a cópia quando o app dono não é aberto (é a `saida`). A data, o prazo e o aviso estão nos roteiros `troca-de-conta.cjs` de cada app |
| `saida` | item 17, nos três: sair por um app, com e sem fila, tira dos outros dois o que a conta já tem **sem abri-los** e guarda o que falta enviar, que chega à conta quando ela volta; o aviso diz qual app tem algo por enviar; sem rede, com acesso válido e vencido; sessão que não termina (nada é apagado); aba fechada no meio; outra aba do mesmo app gravando durante uma saída lenta (LEO-17); Aranda gravando durante a limpeza; cópia ilegível, vencida ou de outra conta; fotos, temas e caches inteiros; `vizinhos.js` igual nos três | celular de verdade, Safari e Firefox, Supabase de verdade; app instalado com armazenamento separado (iPhone) |
| `barras` | Manga: a resposta do Open Food Facts (respondida pelo roteiro, com `<img onerror>`, `<script>` e `<b>` no nome, na marca e na quantidade) aparece como texto; nada roda e a política não registra violação | Open Food Facts de verdade; leitura pela câmera |
| `abas` | Real: duas abas da mesma conta com alteração por enviar numa delas. Aba fechada sem enviar: a outra adota a fila e o lançamento chega à conta (S10). Sair com pendência em outra aba, depois de a aba do botão voltar ao foco: o aviso aparece e, com "Ficar", o lançamento chega (S2). Roteiro completo: `scripts/abas-saida.cjs` | **Manga e Aranda: a mesma causa existe e não está corrigida nem coberta**; aba congelada de verdade |
| `politica` | nenhuma violação da política de conteúdo em nenhuma página aberta pelo roteiro; nenhum pedido a endereço que não seja o site ou o banco; scripts e folhas de estilo só da pasta do app; a política barra de fato script em linha e pedido a outro endereço | o caminho do código de barras do Manga (Open Food Facts) e as telas que o roteiro não abre |

**Exceções aceitas**, impressas na saída e gravadas no resultado (`EXCECOES`, no roteiro). LEO-21: depois de "Apagar todos
os meus dados", no Manga, ficam as medidas, as fotos e os pesos do corpo (só peso igual ao da medida do mesmo dia).
LEO-22: sair pelo Real ou pelo Aranda deixa `manga:corpo:dono`, só com o código da conta. Qualquer outra sobra falha.
As fotos são conferidas só no aparelho: o banco fictício não tem a área de arquivos.

O roteiro falha com a frase do defeito e a correção esperada. Exemplo, sobre os commits de antes da ordem R5-07
(Manga `2807c74`, Aranda `7159e5e`): `enderecos` acusa "Manga #constructor: a tela mostra código ou valor quebrado
("[object Object]")", `manifesto` acusa o guardião do Manga e o do Aranda, e `copia` acusa "o peso (dado de saúde) que
a conta JÁ TEM continua guardado neste aparelho". A saída inteira está em
`entregas/rodada-5/backend/R5-02-antes-da-R5-07.txt`.
