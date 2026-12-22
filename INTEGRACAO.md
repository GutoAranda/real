# Contrato entre Real, Aranda e Manga

Os três apps usam a **mesma conta** e o **mesmo projeto Supabase**. Este arquivo diz, linha por linha, o que cada um
lê e escreve nos dados do outro, o que cada um guarda no aparelho e o que ainda não foi conferido na conta de verdade.

O resumo (quem lê e quem escreve o quê) está também no README.md, seção "Contrato entre os três apps"; os dois
mudam juntos.

Regra geral: cada app é dono dos próprios dados. Tocar no dado do vizinho só pelo que está escrito aqui. Mudou o
código de um lado? Muda este arquivo no mesmo commit.

Escrito em 21/12/2026, sobre o branch `inicio` do Real, o `main` do Aranda (`9d3ca8d`) e o `claude/manga-inicial`
do Manga (`e4b5c66`). Nos caminhos abaixo, `web/src/...` sem outro nome é do Real.

## Decisão do dono: os três apps ficam no mesmo endereço

Confirmado pelo dono em 21/12/2026: Real, Aranda e Manga serão publicados no mesmo endereço do GitHub Pages, cada um numa pasta. Consequências que valem para os três:

- **Cada app em pasta própria, nenhum na raiz.** As pastas, confirmadas pelo dono em 22/12/2026: `/treinos/` (Aranda),
  `/manga/` (Manga) e `/real/` (Real). Continuam sendo três apps separados. Nenhum pode ficar na raiz do endereço: o
  guardião de arquivos (service worker) de um app vale para a pasta dele e tudo o que está abaixo; na raiz, ele
  atenderia também as páginas dos outros dois.
- **Pré-requisitos para publicar os três juntos** (achados A1 e A2 da segurança; são mudanças no Aranda e no Manga, não
  no Real). Enquanto não forem feitas, os três não devem ir para o mesmo endereço:
  - **A1.** O guardião de arquivos do Aranda e o do Manga (`web/public/sw.js` de cada um), ao ativar, apagam todo cache
    que não é o deles. Cache Storage é um só por endereço: abrir o Aranda apagaria o que o Real e o Manga guardam para
    funcionar sem rede, e vice-versa. Cada um precisa apagar só os caches com o próprio prefixo, como o Real faz com `real-`.
  - **A2.** A cópia do Manga no aparelho (`manga:v1`, com peso e alimentação) não guarda de que conta é e não é limpa
    quando a sessão acaba por outro caminho que não o botão Sair do Manga. Com a sessão dividida entre os três, quem
    entrar depois no mesmo navegador veria dados de saúde de outra conta. O Manga precisa gravar o id da conta na
    cópia, descartar cópia de outra conta e limpar em saída vinda de fora, como o Real faz (seção 3).

- Os três compartilham o armazenamento do navegador e a sessão: sair de um encerra a sessão dos outros dois.
- **Cada app limpa só o que é dele.** O Real mexe apenas em `localStorage["real:v1"]` e nos caches `real-*`. Ele
  **não apaga** `manga:v1` nem o IndexedDB `treinos` do Aranda: cada um desses tem dado que pode não ter sido enviado,
  e só o dono sabe dizer. O que o Real faz com a própria cópia em cada caso está na seção 3.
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

## 2. O que Aranda e Manga vão ler do Real (`real_docs`)

Ainda **não existe** no código dos vizinhos: é o combinado para as ordens deles. Eu não recebi o texto dessas ordens;
o que está aqui é a proposta do lado do Real, para quem for mexer lá conferir antes.

Tabela `real_docs` (`user_id`, `id`, `data` jsonb, `updated_at`), criada por `supabase/2026-12-21-real.sql`, com
acesso por linha só para o dono. Como a conta é a mesma, Aranda e Manga já conseguem ler sem SQL novo.

| # | Quem lê | O quê | Formato | Quem garante o formato no Real |
|---|---|---|---|---|
| R1 | Aranda | Custo planejado de uma tarefa | documento `plan`: em `data.items[]`, o item com `src: "aranda"` e `ref` igual ao `id` da tarefa. `v` = custo em reais; `entry` preenchido = já foi lançado; `skip: true` = "não gastei" | `web/src/app.js`, `commitPlan`; formato conferido em `web/src/backup.js`, `conferirDoc` (item `plano`) |
| R2 | Aranda | Tarefa "Pagar X" ligada a uma fixa | documento `fixed`: em `data.items[]`, `task` é `{ "AAAA-MM": id da tarefa }`; `v` = valor; `paid["AAAA-MM"]` = data em que foi paga | `web/src/app.js`, ações `duetask` e `pay`; `conferirDoc` (item `fixa`) |
| R3 | Manga | Valor reservado para uma ida ao mercado | documento `plan`: item com `src: "manga"` e `ref` igual à data (`when`, AAAA-MM-DD). `v` = valor reservado; `entry` preenchido = a compra já foi lançada no Real | `web/src/logic.js`, `reconcile`; `conferirDoc` (item `plano`) |
| R4 | Manga (escreve no próprio documento) | Quanto custou a compra | no item comprado de `shop.items[]`, `spent`: número em reais, de 0 a 9.999.999,99. O Real soma os `spent` da mesma data. Para informar o total da ida de uma vez, grave o total em um item e deixe os outros sem o campo | lido em `web/src/app.js`, `shopItem`; somado em `web/src/logic.js`, `reconcile` |

Regras para quem lê `real_docs`:

- **Só leitura.** Os documentos do Real carregam carimbos de sincronização (`u`, `del`, `fu`) e são gravados com
  conferência de `updated_at` (`web/src/logic.js`, `stampDoc` e `mergeDoc`; `web/src/app.js`, `flush`). Quem gravar
  sem esse cuidado apaga dado ou ressuscita o que foi excluído. Se um dia o vizinho precisar escrever, o caminho é
  escrever no documento dele e o Real ler (como em R4).
- Item excluído não aparece em `items` (a marca fica em `del`). Ignore os campos `u`, `del` e `fu`.
- Valores são números em reais com duas casas; datas são `AAAA-MM-DD`; meses, `AAAA-MM`.
- O documento pode não existir (conta que nunca abriu o Real): trate como lista vazia.

Sem SQL novo nesta rodada: nada aqui precisa de tabela, coluna ou regra de acesso além do que já existe.

## 3. O que cada app guarda no aparelho

| App | Chave | O que tem | O que acontece ao sair | Onde está |
|---|---|---|---|---|
| Real | `localStorage["real:v1"]`, com sessão (em uso) | cópia dos documentos (`cfg`, `fixed`, `goals`, `plan`, meses), o **id da conta** dona da cópia (`uid`), a lista do que falta enviar (`pend`) e, dos vizinhos, tarefas (`id, date, text, done`) e compras (`when, done, spent`) | depende de como saiu e se há algo por enviar: ver a lista logo abaixo da tabela | `web/src/app.js`: `cacheLocal`, `loadLocal`, `leave`, `dropIdleCopy`, `copyPending`, `signOut` |
| Real | `localStorage["real:v1"]`, sem sessão (à espera) | **só o que falta enviar**: `uid`, `pend`, os documentos listados em `pend`, a marca `wait` e a data em que a espera começou (`at`). Nada do que a conta já tem, nenhuma tarefa do Aranda, nenhuma compra do Manga | fica por até **30 dias**; depois é apagada na próxima vez que o Real for aberto | `web/src/logic.js`, `waitingCopy`; `web/src/app.js`, `dropIdleCopy`, `loadLocal` |
| Real | canal entre abas `real:saida` (BroadcastChannel; nada é guardado) | o aviso "a saída foi pelo botão Sair" (`{ by, t }`), sem dado da conta | não se aplica | `web/src/app.js`, `byeSay`, `signOut` |
| Real | `localStorage["real.theme"]` | tema claro ou escuro | fica (não é dado da conta) | `web/src/app.js`, ação `theme`; `web/index.html` |
| Real | Cache Storage `real-vN` | arquivos do site (página, JS, CSS, fontes, ícones); nenhum dado | fica | `web/public/sw.js` |
| Real | `localStorage["sb-…-auth-token"]` | sessão do Supabase | removida pela biblioteca ao sair | `web/src/app.js`, `signOut` |
| Real | modo `?demo` | nada: não lê nem grava dados no aparelho | não se aplica | `web/src/app.js`, `cacheLocal` (primeira linha) e `start` |
| Aranda | IndexedDB `treinos` (chaves com o id da conta na frente) | réplica de todas as tabelas e a fila de envio | o botão Sair apaga (avisa se há algo não enviado). Saída por outro caminho não apaga, mas a réplica é separada por conta | Aranda `web/src/data/local-db.js`, `wipe`; `web/src/api.js`, `wipeLocal`; `web/src/App.jsx`, `logout` |
| Aranda | `treinos.theme`, `treinos.unit`, `treinos.rest`, `treinos.lembretes` | preferências, descanso em andamento, lembretes já tocados | ficam | Aranda `web/src/util.js`, `web/src/pages/Workout.jsx`, `web/src/components/PlanReminders.jsx` |
| Manga | `localStorage["manga:v1"]` | perfil, dias, pesos, cozinha e lista de compras | o botão Sair apaga. **Saída por outro caminho não apaga, e a cópia não diz de que conta é** | Manga `web/src/app.js`, `cacheLocal`, `loadLocal`, ação `logout` |
| Manga | `localStorage["manga.theme"]` | tema | fica | Manga `web/index.html` |

A cópia do Real (`real:v1`) leva dois campos de controle: `uid` (id da conta dona) e `pend` (ids dos documentos com
alteração que ainda não chegou à conta; gravado por `cacheLocal` a partir da fila `dirty`). Sem sessão, ela é enxugada por `waitingCopy` (`web/src/logic.js`):
ficam só os documentos de `pend`, com `wait` e `at`. Em `web/src/app.js`:

| Situação | O que acontece com `real:v1` | Função |
|---|---|---|
| Botão Sair do Real | Tenta enviar antes. Se sobrar algo, pergunta ("Sair sem enviar?"). Saindo, a cópia é **apagada** | ação `logout`, `signOut`, `leave(msg, true)` |
| Sessão encerrada por fora (outra aba, Aranda ou Manga no mesmo endereço, sessão vencida), **sem** nada por enviar | **apagada** | `leave` → `dropIdleCopy` |
| Sessão encerrada por fora, **com** alteração por enviar | **fica só o que falta enviar**: os documentos pendentes, `uid`, `pend`, `wait` e a data (`at`). O resto da cópia (o que a conta já tem, tarefas do Aranda, compras do Manga) é apagado. A memória é zerada e a tela de entrada não mostra dado nenhum | `leave` (chama `cacheLocal` antes de `reset`) → `dropIdleCopy` → `waitingCopy` |
| Outra aba do Real saiu pelo botão Sair (inclusive "Sair mesmo assim") e esta aba tinha alteração por enviar | **apagada**: a pessoa já foi avisada, na aba do botão, de que o que não foi enviado se perde. A aba do botão avisa as outras pelo canal `real:saida`; se o aviso chegar depois de esta aba já ter guardado a cópia à espera, a cópia é apagada na hora | `signOut` → `byeSay`; ouvinte de `BYE`; `onAuthStateChange` (`SIGNED_OUT`) |
| Cópia à espera há mais de 30 dias | **apagada** na próxima vez que o Real for aberto, com ou sem sessão. A alteração que não foi enviada se perde | `dropIdleCopy`, `loadLocal`, `copyPending` → `waitingCopy` |
| A mesma conta entra de novo (em até 30 dias) | a cópia é carregada, `pend` volta para a fila e o que faltava é enviado (mescla por item com o que está na conta; os documentos que não estavam na cópia vêm da conta) | `start` → `loadLocal`; `initRemote` → `pull` e `flush` |
| Outra conta entra | a cópia é **descartada** sem ser lida para a tela nem enviada. O que a primeira conta não tinha enviado se perde | `loadLocal` |
| Abrir o Real sem sessão, cópia sem nada por enviar | **apagada** | `onAuthStateChange` (`INITIAL_SESSION`) → `dropIdleCopy` |
| Abrir o Real sem sessão, cópia com algo por enviar | **fica só o que falta enviar** (como na saída por fora), esperando a mesma conta por até 30 dias. A data não é renovada a cada abertura | o mesmo |
| Cópia sem `uid` (de versão antiga) | **descartada**, com ou sem `pend`: sem dono não dá para saber em que conta gravar | `loadLocal`, `copyPending` |

Limites conhecidos: com o Real aberto em duas abas da mesma conta, a última aba que gravar a cópia define `pend`. O prazo
de 30 dias só é conferido quando o Real é aberto: se ninguém abrir o Real nesse navegador, a cópia à espera continua lá
(o Aranda e o Manga não mexem nela). O relógio é o do aparelho. O aviso entre abas depende de `BroadcastChannel`; em
navegador sem ele, a outra aba trata a saída como vinda de fora e guarda o que falta enviar.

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
5. **Manga não limpa a cópia em saída que não seja pelo botão**, e a cópia não guarda de que conta é: é a mesma
   falha que o Real tinha (ordens M1 e M2 da segurança). Vale a mesma correção lá.
6. **Regras apagadas e mapas.** Na mescla entre aparelhos, mapas são unidos. Em `cfg.closes`, apagar é gravar `null`
   na chave. Em `cfg.rules` e `cfg.fixAlias` (rodada 3), esquecer **tira a chave** e grava uma marca sem texto (não é segredo: é um resumo de 32 bits, e quem tem acesso à conta
   consegue testar descrições prováveis contra ele):
   `"#" + hash curto da chave` com a data (`web/src/extrato.js`, `removeRule`; `web/src/logic.js`, `mapTomb`). A mescla
   aplica as marcas (`sweepTextMap`, chamada por `mergeDoc`): a regra esquecida não volta pelo outro aparelho, mesmo
   que ele mexa nas regras depois. Marcas com mais de 90 dias são limpas; um aparelho que ficar mais de 90 dias sem
   sincronizar pode devolver uma regra esquecida. Ensinar de novo a mesma descrição cancela a marca (`setRule`); se
   outro aparelho mexer nas regras por último sem ter visto isso, vale a marca dele. Quem lê `real_docs` deve ignorar
   as chaves que começam com `#`.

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
- R1 a R4 não existem no Aranda nem no Manga: são o combinado, não o que roda.
