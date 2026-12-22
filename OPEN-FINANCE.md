# Open Finance no Real: projeto da integração com a Pluggy (modo pessoal)

Projeto escrito pelo back-end em 22/12/2026, **antes de qualquer código**. Nada aqui foi testado contra a Pluggy
nem contra o Supabase do dono: ninguém da equipe tem conta em nenhum dos dois. Cada afirmação sobre a Pluggy leva
uma marca:

- **[doc]** = confirmado na documentação pública, lida em 22/12/2026 (lista de páginas no fim). Quer dizer "está
  escrito lá", não "vimos funcionar".
- **[não confirmado]** = a documentação não diz, diz de outro caminho, ou é dedução nossa. Só uma conta de verdade
  responde.

O que é decisão nossa (do Real) vem sem marca: é projeto, pode mudar na revisão.

**Tabelas deste arquivo ainda não validadas por Bia (QA), Léo (segurança) e Claudia.** Valem como proposta.

---

## 1. O que mudou em relação ao que a equipe imaginava

Três coisas que a documentação de hoje diz e que mudam o plano:

1. **Não existe janela de "conectar banco" dentro do Real.** No modo pessoal, o dono conecta os bancos no site da
   própria Pluggy ("Pluggy Passport", o novo nome do Meu Pluggy, em `meu.pluggy.ai`), escolhe ali quais conexões
   libera para a API e copia de lá o identificador de cada conexão (`itemId`). **[doc]** O Real não mostra o widget
   da Pluggy, não cria *connect token* e não recebe senha de banco em momento nenhum. Menos código, menos risco.
2. **A Pluggy não lista as conexões do acesso pessoal.** `GET /v2/items` devolve lista vazia nesse modo; o `itemId`
   tem de ser copiado da tela do Passport. **[doc]** Por isso o `itemId` entra como configuração do servidor (seção 4).
3. **A chave secreta vence.** Um *client secret* vale 180 dias a partir de quando foi gerado. **[doc]** (a página
   fala das aplicações em geral; se o prazo é o mesmo para a credencial criada pelo Passport é **[não confirmado]**).
   De seis em seis meses, no pior caso, o dono gera outra e troca o segredo no Supabase. O app avisa (seção 7).

E um prazo: o endereço antigo `GET /transactions` está descontinuado e só funciona até **31/12/2026**; o novo é
`GET /v2/transactions`. **[doc]** O exemplo do guia de uso pessoal ainda usa o antigo. O Real nasce no novo.

---

## 2. O fluxo de ponta a ponta

```
 dono (uma vez)                         todo dia, sozinho
 ──────────────                         ─────────────────
 Passport: conecta os bancos            Pluggy atualiza cada conexão a cada 24 h [doc]
 Passport: "Acesso via API"                       │
   → Client ID, Client Secret, itemId             ▼
 Supabase: guarda como segredos         Real abre (ou volta para a tela)
 Supabase: publica a função `pluggy`      │  no máximo 1 busca a cada 30 min
                                          ▼
                              navegador ──POST + sessão do Supabase──▶ função `pluggy`
                                                                        │ confere a sessão e se é o dono
                                                                        │ troca id+segredo por chave de 2 h
                                                                        │ lê contas e lançamentos na Pluggy
                                                                        │ corta tudo que não é data, valor,
                                                                        ▼ descrição, id e 4 pistas
                              navegador ◀── lançamentos mínimos ────────┘
                                 │ validador estrito (mesmo rigor do extrato)
                                 │ função pura: entra sozinho  x  fila de conferência
                                 ▼
                              real_docs (como hoje, protegido por linha)
```

Passo a passo de uma busca:

1. O app abre, ou a aba volta a ficar visível. Se a última busca tem menos de 30 minutos, não faz nada. Como a Pluggy
   só renova os dados a cada 24 h **[doc]**, buscar mais vezes não traz nada novo; o limite existe para não gastar
   bateria nem rede. "Buscar agora" (um toque) ignora o limite, mas só relê o que a Pluggy já tem: no modo pessoal não
   dá para mandar o banco atualizar na hora (`MEU_PLUGGY_ITEM_UPDATE_NOT_ALLOWED`). **[doc]** para conexões do
   conector MeuPluggy; que a conexão liberada pelo Passport seja desse tipo é **[não confirmado]**.
2. O navegador chama a função com a sessão do Supabase. Não manda chave nenhuma da Pluggy: ele não tem.
3. A função confere a sessão, confere que é o dono, pega uma chave temporária na Pluggy (`POST /auth`, vale 2 h
   **[doc]**) e lê: a conexão (`GET /items/{id}`), as contas (`GET /accounts?itemId=`) e os lançamentos novos de cada
   conta (`GET /v2/transactions?accountId=&createdAtFrom=`). **[doc]** para os três endereços e para o cabeçalho
   `X-API-KEY`; que `GET /items/{id}` responda no acesso pessoal é **[não confirmado]** (o guia só mostra contas e
   lançamentos).
4. A função devolve só o mínimo (seção 3). O navegador passa cada lançamento pelo validador, decide "entra sozinho"
   ou "fila" e grava em `real_docs`, como qualquer lançamento.
5. A Semana mostra o que entrou desde a última visita, com desfazer. Nada entra em silêncio.

**Consequência que o dono precisa saber antes:** o lançamento chega com até um dia de atraso (às vezes mais, em fim
de semana e feriado). Não é tempo real. O app mostra "banco atualizado há N horas" para isso nunca ser surpresa.

**Por que buscar por "criado desde" e não por data.** Um lançamento pode chegar à Pluggy dias depois de acontecer,
com data no passado (compra que a loja demora a fechar, pagamento de fatura). Quem busca por data perde essas linhas;
a documentação manda usar `createdAtFrom`. **[doc]** A primeira busca de todas é a exceção: usa `dateFrom` com a data
de início escolhida, para não despejar 12 meses de histórico na fila.

**Sem webhook.** A Pluggy avisa mudança e exclusão por webhook, que exigiria um endereço aberto na internet. A regra
da etapa é "nada de endpoint aberto", então o Real não usa. O custo: mudança em lançamento já recebido (pendente que
confirmou, compra que sumiu) não chega sozinha. Compensação: a cada busca o app pede de novo, por id, os lançamentos
dos últimos 10 dias e os que ainda estão pendentes (`ids=`, até 500 por pedido **[doc]**). Que um id apagado
simplesmente não volte nessa consulta é **[não confirmado]**.

---

## 3. Contrato da função de servidor

Uma função só, `pluggy`, em `supabase/functions/pluggy/` (a construir). Endereço:
`<URL do projeto Supabase>/functions/v1/pluggy/<rota>`, a mesma origem que o site já fala; a política de conteúdo do
`index.html` não muda (**não verifiquei** no projeto do dono).

### Regras de toda rota

| Regra | Detalhe |
|---|---|
| Método | Só `POST` (e `OPTIONS` para o navegador). O resto: 405. |
| Sessão | Cabeçalho `Authorization: Bearer <sessão do Supabase>`. A função confere o token com o próprio Supabase (`auth.getUser`), não só na borda. Sem token ou token inválido: 401. |
| Dono | O id do usuário da sessão tem de ser igual ao segredo `REAL_DONO_ID`. Diferente: 403. Segredo ausente: 503, **fecha por padrão**. Motivo: as credenciais da Pluggy são de uma pessoa só; sem essa trava, qualquer conta criada no mesmo projeto Supabase (que serve três apps) leria o banco do dono. |
| Origem | `Access-Control-Allow-Origin` só para `REAL_ORIGEM`. Não é segurança (quem tem token chama de qualquer lugar), é superfície menor. |
| Corpo | JSON de até 20 kB. Campo desconhecido, tipo errado ou tamanho acima do limite: 400, sem eco do que veio. |
| Banco de dados | A função **não lê nem grava** em tabela nenhuma e não usa a chave de serviço do Supabase. Se for invadida, não alcança `real_docs`. |
| Registro (log) | Só rota, código de resposta e contagens. Nunca token, chave, corpo, descrição ou valor. |
| Chave temporária | Guardada só na memória da função, por até 90 min, e refeita se a Pluggy responder 401. Nunca vai ao navegador **[doc: "nunca envie a API key ao navegador"]**. |
| Identificadores | O `itemId` e o id de conta da Pluggy não vão ao navegador. Cada conta vira uma referência curta (`ref`): os 12 primeiros caracteres do SHA-256 do id da conta. |

### Rota `estado`

Pergunta: "minhas conexões estão vivas?". Barata, sem lançamentos.

Entrada: `{}`

Saída 200:

```json
{
  "conexoes": [
    {
      "con": "a1b2c3d4e5f6",
      "banco": "Banco Exemplo",
      "situacao": "ok",
      "motivo": "",
      "bancoAtualizouEm": "2026-12-22T09:14:00Z",
      "consentimentoVence": null,
      "contas": [
        { "ref": "0f9e8d7c6b5a", "tipo": "conta" },
        { "ref": "5a6b7c8d9e0f", "tipo": "cartao" }
      ]
    }
  ],
  "chaveGeradaEm": "2026-12-01"
}
```

| Campo | De onde vem na Pluggy | Valores |
|---|---|---|
| `con` | hash do `itemId` | 12 caracteres hexadecimais |
| `banco` | `item.connector.name` | texto até 60 |
| `situacao` | `item.status` + `executionStatus` **[doc]** | `ok` (`UPDATED`), `atualizando` (`UPDATING`), `reconectar` (`LOGIN_ERROR`), `atrasado` (`OUTDATED`), `sumiu` (404: o `itemId` não existe mais) |
| `motivo` | `executionStatus` | `venceu` (`USER_AUTHORIZATION_EXPIRED`), `revogado` (`USER_AUTHORIZATION_REVOKED`), `parcial` (`PARTIAL_SUCCESS`: o banco limitou algum produto), `` |
| `bancoAtualizouEm` | `item.lastUpdatedAt` | data e hora ou `null` |
| `consentimentoVence` | `item.consentExpiresAt` | data e hora ou `null` (sem vencimento) |
| `contas[].tipo` | `account.type`: `BANK` → `conta`, `CREDIT` → `cartao` | |
| `chaveGeradaEm` | segredo opcional `PLUGGY_CHAVE_DESDE` | `AAAA-MM-DD` ou `null`; serve para o aviso de vencimento |

### Rota `lancamentos`

Entrada:

```json
{
  "inicio": "2026-12-01",
  "desde": { "0f9e8d7c6b5a": "2026-12-21T09:14:00.000Z" },
  "rever": ["6ec156fe-e8ac-4d9a-a4b3-7770529ab01c"]
}
```

| Campo | Regra | Recusa (400) |
|---|---|---|
| `inicio` | Data a partir da qual o dono quer lançamentos. Usada na primeira busca de cada conta (quando a conta não está em `desde`). | não é `AAAA-MM-DD` real, mais de 12 meses atrás, no futuro |
| `desde` | Por conta, o carimbo devolvido na busca anterior. | chave que não é `ref` de 12 hex, valor que não é data e hora ISO, mais de 50 chaves |
| `rever` | Ids de lançamentos já recebidos que o app quer conferir de novo. | mais de 500, item que não é UUID |

Saída 200:

```json
{
  "contas": [
    {
      "ref": "0f9e8d7c6b5a", "con": "a1b2c3d4e5f6", "tipo": "conta",
      "desde": "2026-12-22T09:14:07.000Z", "mais": false,
      "itens": [
        { "id": "6ec156fe-e8ac-4d9a-a4b3-7770529ab01c", "d": "2026-12-21", "v": 84.9, "t": "out",
          "desc": "MERCADO EXEMPLO LTDA", "st": "ok", "op": "CARTAO", "parc": null, "meu": false }
      ]
    }
  ],
  "revistos": [ { "id": "…", "d": "2026-12-20", "v": 30, "t": "out", "desc": "…", "st": "ok", "op": "", "parc": null, "meu": false, "ref": "0f9e8d7c6b5a" } ],
  "sumiram": ["…"],
  "conexoes": [ "… igual à rota estado …" ]
}
```

| Campo | De onde vem | Regra na função | O navegador recusa se |
|---|---|---|---|
| `id` | `transaction.id` (a Pluggy mantém o mesmo id entre atualizações **[doc]**) | repassado | não for UUID |
| `d` | `transaction.date` | vira dia de Brasília (ver "Data", abaixo) | data que não existe, antes de `inicio`, mais de 5 anos fora (regra do extrato) |
| `v` | `transaction.amount` | valor absoluto, arredondado no centavo | não for número, ≤ 0 ou acima do teto do app |
| `t` | conta: `transaction.type` (`DEBIT` → `out`, `CREDIT` → `in`) **[doc]**. Cartão: sinal do valor (positivo = compra → `out`; negativo = pagamento ou estorno → `in`) **[doc]** | | não for `in` nem `out` |
| `desc` | `transaction.description` | cortada em 200; CPF e CNPJ viram asteriscos (`maskDocs`) já na função | não for texto, mais de 200 |
| `st` | `transaction.status`: `POSTED` → `ok`, `PENDING` → `pend` **[doc]** | | outro valor |
| `op` | `transaction.operationType` **[doc]** | só passa se estiver na lista conhecida; senão `""` | fora da lista |
| `parc` | `creditCardMetadata.installmentNumber` e `totalInstallments` **[doc]** | `{ "n": 2, "de": 6 }` ou `null` | não inteiros, `n` > `de`, `de` > 420 |
| `meu` | `paymentData`: pagador e recebedor com o **mesmo documento** | a comparação é feita na função; ao navegador vai só `true`/`false`. Que `paymentData` venha preenchido no acesso pessoal é **[não confirmado]** (a tabela de cobertura do conector MeuPluggy marca "Payment Data" como disponível **[doc]**) | não for booleano |
| `desde` | maior `createdAt` lido, ou a hora da busca | o app guarda e manda de volta | |
| `mais` | paginação: 500 por página **[doc]**; a função lê até 4 páginas por conta por chamada | `true` = chame de novo com o `desde` novo | |
| `sumiram` | ids de `rever` que a Pluggy não devolveu | | |

**O que a função lê da Pluggy e joga fora antes de responder:** saldo, número de agência e conta, nome e CPF do
titular, limite do cartão, `paymentData` inteiro (nomes, CPF/CNPJ, banco e conta de quem pagou e de quem recebeu),
`merchant`, `category`, `balance` do lançamento, `providerCode`, `providerId`, `cardNumber`, `billId`.

### Erros

Corpo sempre `{ "erro": "<código>", "msg": "<frase para a tela>" }`. A `msg` é fixa, escrita por nós; texto vindo da
Pluggy nunca é repassado.

| HTTP | `erro` | Quando | O que a tela diz ao dono |
|---|---|---|---|
| 401 | `sem_sessao` | sem token, token vencido ou inválido | entra de novo |
| 403 | `nao_e_o_dono` | sessão válida de outra conta | nada de banco para esta conta |
| 400 | `pedido_invalido` | corpo fora do contrato | (defeito nosso; registra e não repete) |
| 405 | `metodo` | não é POST | |
| 503 | `nao_configurado` | falta segredo; `falta: ["PLUGGY_CLIENT_ID"]` traz só **nomes** | "falta configurar: …", com link para o passo a passo |
| 502 | `chave_recusada` | Pluggy respondeu `CLIENT_KEYS_UNAUTHORIZED` **[doc]** | "confira se `API_KEY_PLUGGY` tem o Client Secret e `PLUGGY_CLIENT_ID` o Client ID" |
| 502 | `chave_vencida` | `CLIENT_SECRET_EXPIRED` **[doc]** | "a chave da Pluggy venceu: gere outra no Passport e troque o segredo" |
| 502 | `acesso_desligado` | `CLIENT_DISABLED` **[doc]** | "o acesso via API foi desligado no Passport" |
| 502 | `pluggy_fora` | 5xx, tempo esgotado (10 s por chamada) ou resposta fora do formato | "não consegui falar com o banco agora; tento de novo depois". Lançamentos manuais e extrato seguem funcionando |
| 429 | `devagar` | Pluggy respondeu 429 (limite de 360 por minuto por IP **[doc]**); `esperar` em segundos | silencioso, tenta na próxima |

Conexão com problema **não é erro da chamada**: vem em `conexoes[].situacao`, para uma conta vencida não esconder
os lançamentos das outras.

### Data: o ponto que mais pode dar errado

A Pluggy devolve a data em UTC e diz: "para ler como horário do Brasil, converta para GMT-3". **[doc]** Mas o
exemplo dela é `2021-04-12T00:00:00.000Z`: meia-noite UTC, que convertida vira **21h do dia anterior**. Se o banco
manda só o dia e a Pluggy completa com zeros, converter joga o gasto um dia para trás, e um gasto de segunda cai na
semana errada.

Regra proposta: hora exatamente `00:00:00.000Z` = o banco mandou só o dia, usa o dia como está; qualquer outra hora
= converte para Brasília. **[não confirmado]**: só olhando lançamentos de verdade de cada banco. Vai como teste
pendente e como primeira conferência do dono no dia em que ligar (seção 9, dúvida 1).

---

## 4. O que fica guardado, e onde

### No servidor (segredos da função, no Supabase)

| Segredo | O que deve conter | Quem cria | Sai do servidor? |
|---|---|---|---|
| `API_KEY_PLUGGY` | O **Client Secret** do acesso pessoal. Atenção ao nome: na Pluggy, "API key" é outra coisa (a chave temporária de 2 h que a função pede sozinha). Aqui vai o segredo que o Passport mostra **uma única vez** na criação do acesso. Segredos novos começam com `pluggy_sk_` e têm 56 caracteres **[doc]** | o dono (já criou) | nunca |
| `PLUGGY_CLIENT_ID` | O **Client ID** do mesmo acesso. Aparece no Passport junto com o segredo. Não é segredo sozinho, mas só serve junto com ele **[doc]** | o dono (**falta criar**) | nunca |
| `PLUGGY_ITEM_IDS` | Os `itemId` das conexões liberadas, separados por vírgula. Copiados de Passport → Acesso via API → "Conexões na API", embaixo de cada banco com "Disponível na API" **[doc]**. Não servem os ids da Carteira nem os do MCP **[doc]** | o dono (**falta criar**) | nunca |
| `REAL_DONO_ID` | O id (UUID) do usuário do dono no Supabase (Authentication → Users) | o dono (**falta criar**) | nunca |
| `REAL_ORIGEM` | A origem do site, sem barra no fim (ex.: `https://usuario.github.io`) | o dono (**falta criar**) | é pública |
| `PLUGGY_CHAVE_DESDE` | Opcional: o dia em que o Client Secret foi gerado (`AAAA-MM-DD`). Com ele o app avisa 30 dias antes dos 180 | o dono | vai na rota `estado` |

Nenhum deles entra em código, commit, `.env` versionado, log ou navegador. Os valores são desconhecidos da equipe.

### Na conta do dono (`real_docs`, protegido por linha, como hoje)

| Onde | O quê | Por quê |
|---|---|---|
| lançamento (`m-AAAA-MM`) | os campos de hoje (`d`, `v`, `t`, `g`, `n`) mais `of`: o id da transação na Pluggy | `of` é o que impede duplicar e o que marca "do banco" |
| lançamento, campo `id` | derivado do id da Pluggy (`of-` + 32 hex), não sorteado | dois aparelhos que recebem a mesma transação geram o **mesmo** lançamento e a mescla junta, em vez de duplicar |
| documento novo `of` | `cur` (carimbo `desde` por conta), `fila` (o que espera conferência: id, data, valor, descrição, motivo da dúvida), `visto` (ids descartados: transferência própria, estorno, "não é gasto", com a data, limpos em 400 dias), `ini` (data de início), `nomes` (apelido que o dono deu a cada conta) | a fila e o descarte têm de valer nos dois aparelhos |
| `cfg.rules`, `cfg.fixAlias` | os grupos e as fixas lembrados, **os mesmos do extrato** | o que o dono já ensinou importando arquivo vale para o banco no primeiro dia |

Do banco ficam guardados **só data, valor, descrição e id da transação**. `op`, `parc`, `meu` e `st` são pistas
usadas na hora de decidir e descartadas; a exceção é a ligação com uma parcela, que usa o campo `inst` que o
lançamento já tem. A descrição segue as regras do extrato: CPF e CNPJ mascarados, cortada em 80 na anotação, e
pagamento a pessoa não ensina grupo nem guarda nome em regra.

Mudança de modelo: campo novo opcional (`of`) e documento novo (`of`). Dado antigo continua válido sem migração; o
validador (`conferirDoc`) ganha as duas regras na construção. Nenhuma tabela nova, nenhum SQL.

### No aparelho

Só a hora da última busca, para o limite de 30 minutos. Nada da Pluggy.

## 5. O que NÃO é guardado (nem no servidor, nem na conta, nem no aparelho)

- Senha de banco: nunca passa pelo Real. A conexão é feita no site da Pluggy. **[doc]**
- Client Secret e chave temporária: só na função.
- Saldo de conta, limite e fatura de cartão, investimentos, empréstimos. A função lê `/accounts` (que traz saldo) só
  para descobrir as contas, e descarta. Se o plano aprovar "saldo previsto" ou "cartão com fatura", isso **amplia** a
  regra de guardar o mínimo: item por item, com revisão do Léo (seção 8).
- Número de agência, conta e cartão; nome e CPF do titular.
- `paymentData`: nome, CPF/CNPJ, banco e conta de terceiros. Fica na função; sai dela um sim ou não (`meu`).
- Categoria e dados de loja calculados pela Pluggy (são de plano pago e o Real não pede).
- Cadastro pessoal (`/identity`): a função nunca chama.

**Limite honesto:** a Pluggy guarda tudo isso do lado dela, porque é ela quem fala com o banco. "Não guardado" vale
para o Real. Apagar do lado de lá é no Passport (revogar o acesso ou excluir a conta). **[doc]**

---

## 6. Entra sozinho ou vai para a fila (rascunho da tabela de casos)

A regra é função pura, com teste por linha, a construir. **Na dúvida, fila.** Tabela ainda não validada.

| # | Caso | Decisão | Ensina o quê |
|---|---|---|---|
| 1 | `of` já existe em algum lançamento, na fila ou em `visto` | ignora | |
| 2 | Data antes de `ini`, ou pendente com data no futuro (agendamento, parcela futura) | ignora por ora; volta quando confirmar | |
| 3 | Débito numa conta e crédito em outra conta conectada, mesmo valor, até 1 dia de diferença | **não vira gasto**; os dois vão para `visto`; aparece em "entrou sozinho" como transferência sua | |
| 4 | `meu: true` (mesmo documento dos dois lados) e a outra ponta não está conectada | fila, com "transferência entre contas suas?" já sugerido | resposta vale para a mesma descrição |
| 5 | Cartão com valor negativo: `op` de estorno → procura a compra de mesmo valor nos 60 dias antes; achou, **apaga o efeito** (com desfazer); não achou, fila | não vira entrada | |
| 6 | Cartão com valor negativo e `op` de pagamento de fatura; ou débito em conta que casa em valor com esse pagamento | **não vira gasto** (as compras já entraram uma a uma) | |
| 7 | Débito em conta com cara de fatura de cartão **não conectado** | fila: "é a fatura de um cartão?" | vira fixa lembrada |
| 8 | Lançamento feito à mão com mesmo valor e data até 3 dias, sem `of` | **casa**: o lançamento à mão ganha o `of`, nada é criado. Dois candidatos: fila | |
| 9 | Casa com conta fixa (regra `matchFixed` do extrato: nome ou apelido, valor até 5% ou R$ 2, até 5 dias) | marca a fixa como paga; valor acima da tolerância: fila com a diferença em reais | apelido da fixa |
| 10 | `parc` com `n` ≥ 2 e parcela conhecida de mesmo valor | marca a parcela do mês | |
| 11 | `parc` com `n` = 1 e `de` ≥ 2, sem parcela conhecida | fila: "parcelar em N vezes?" (cria a compra parcelada como o Lançar já faz) | |
| 12 | Plano da semana ou ida ao mercado: mesma semana, valor até 5% ou R$ 2 do planejado; ou descrição com grupo lembrado igual ao do plano | fecha o plano com o valor pago; valor fora da tolerância: fila | |
| 13 | Gasto com grupo lembrado (`classify`) | entra no grupo, marcado "do banco" | |
| 14 | Entrada (`in`) em conta: `op` de folha de pagamento ou descrição lembrada como renda | entra como entrada reconhecida; primeira vez: fila | lembra a descrição |
| 15 | Rendimento ou resgate de aplicação (`op`) | não vira gasto nem entrada; `visto` | |
| 16 | Pagamento a pessoa (PIX, TED para nome próprio) | fila sempre: não se aprende grupo por nome de pessoa (regra que já existe) | |
| 17 | Qualquer outra coisa: sem grupo conhecido, sinal e tipo que não combinam, valor zero | fila | grupo escolhido vira regra |

Ordem de avaliação: de cima para baixo, a primeira que casar decide. Invariantes com teste: cada transação termina em
exatamente um destino (lançamento, casada, fila, visto); rodar duas vezes a mesma busca não muda nada; a soma do que
entrou mais o que está na fila mais o descartado é igual à soma recebida, no centavo; transferência entre contas
próprias nunca muda o livre da semana.

---

## 7. Como o acesso vence e como se renova

São três prazos diferentes, um em cima do outro:

| Camada | Prazo | Como o Real fica sabendo | Como renova |
|---|---|---|---|
| **Client Secret** (segredo `API_KEY_PLUGGY`) | 180 dias desde a geração **[doc]** (para a credencial do Passport: **[não confirmado]**) | `POST /auth` responde 401 `CLIENT_SECRET_EXPIRED` **[doc]** → erro `chave_vencida`. Com `PLUGGY_CHAVE_DESDE`, o app avisa 30 dias antes | Passport → Acesso via API → gerar novo secret **[doc]**; trocar o segredo no Supabase. Não precisa publicar a função de novo (**não verifiquei** no Supabase) |
| **Liberação das conexões para a API** | **[não confirmado]**. A documentação fala em **1 ano** para o caminho antigo (aplicação do Dashboard com o conector MeuPluggy) **[doc]**; para o "Acesso via API" do Passport não diz prazo | `item.consentExpiresAt` e `situacao: reconectar`, `motivo: venceu`. A leitura para: as listas voltam vazias **[doc]**, por isso a função olha a situação antes e nunca confunde "venceu" com "não houve gasto" | Refazer a liberação no Passport. **O `itemId` pode mudar** **[doc: "não presuma o mesmo itemId"]**: conferir e trocar `PLUGGY_ITEM_IDS`. Os lançamentos já gravados não duplicam se o id da transação se mantiver; se a conexão for recriada, os ids mudam **[doc]** e o app casa por data, valor e descrição (caso 8 da tabela) |
| **Consentimento de cada banco** (dado no app do banco, dentro do Passport) | Por padrão **sem vencimento**; alguns bancos, 1 ano; o dono pode revogar no app do banco quando quiser **[doc]** | A revogação só aparece na atualização seguinte: `motivo: revogado` **[doc]** | No Passport, reconectar o banco |

Regra do app: conexão em `reconectar` ou `sumiu` vira **um** aviso na Semana ("O Banco X parou de mandar lançamentos
em 12/03. Reconectar leva 2 minutos"), com o passo a passo. Não repete a cada abertura. Enquanto isso o resto do app
funciona, e o extrato por arquivo cobre o buraco.

Atualização manual por API não renova nada e não deve ser tentada em laço. **[doc]** O Real nunca chama `PATCH /items`.

---

## 8. O que a Pluggy no modo pessoal entrega além de lançamentos

| Item | Entrega? | Base | Observação para o plano |
|---|---|---|---|
| Lançamentos de conta | sim | **[doc]** guia pessoal mostra a chamada | até 12 meses de histórico **[doc]**; atualização diária **[doc]** |
| **Saldo de conta** | sim | **[doc]**: `GET /accounts` é o exemplo do próprio guia pessoal e traz `balance` | É o saldo da última atualização (até 24 h). Saldo "agora" (`/accounts/{id}/balance`) é só para conectores Open Finance **[doc]** e o MeuPluggy é listado como conector direto **[doc]**: no modo pessoal, **[não confirmado]**, provável que não. Em Itaú, BB e Banrisul o `balance` já inclui a aplicação automática **[doc]** |
| Cartão: conta, limite, vencimento | sim | **[doc]** cobertura do MeuPluggy marca "Credit Cards"; `creditData` traz limite e vencimento | data de fechamento **não vem** em Open Finance (sempre `null`) **[doc]** |
| Cartão: compras | sim | **[doc]** | chegam como **pendentes** enquanto a fatura está aberta e viram confirmadas com a fatura fechada **[doc]**. Ou seja: a compra aparece no dia, o que serve à regra "entra na semana em que foi feita" |
| **Cartão: fatura** (`/bills`) | **[não confirmado]** | **[doc]** diz: obrigatória nas conexões Open Finance reguladas; em conector direto, só Inter PF. Se as conexões do Passport contam como reguladas, a documentação não diz | Mesmo onde existe, **fatura aberta não vem**: só depois de fechada ou vencida **[doc]**. "Fatura aberta" teria de ser a soma das compras pendentes, calculada pelo Real |
| **Cartão: parcelas** | parcial | **[doc]** `installmentNumber` e `totalInstallments` por compra, "quando o banco manda" | Valor total da compra **não vem** em Open Finance **[doc]**. Parcelas futuras: cada banco faz de um jeito (todas de uma vez, ou uma por fatura) **[doc]**. O Real não pode contar com elas: projeta a partir de "parcela N de M", como já faz nas Fixas |
| **Investimentos** | sim | **[doc]** cobertura do MeuPluggy marca "Investments" e "Investment Transactions"; outra página cita conexões Meu Pluggy devolvendo movimentações | saldo por aplicação, tipo, vencimento, rentabilidade. Atualização diária. Só aplicações ativas na primeira conexão **[doc]** |
| **Empréstimos** | **não** | **[doc]** cobertura do MeuPluggy marca "Loans" como **não disponível** | "dívida com juros" não chega por aqui; se entrar no plano, é digitada |
| Boletos a vencer (DDA) | não | **[doc]**: a Pluggy não tem DDA em produto nenhum | "o que vai vencer" continua vindo das Fixas |
| Agendamentos (pagamento futuro já marcado) | alguns bancos | **[doc]**: Itaú e C6, 90 dias à frente, como pendente com data futura | pode alimentar "saldo previsto"; **[não confirmado]** no modo pessoal |
| Categoria, loja, cobranças recorrentes | não | **[doc]**: inteligência de dados é só de plano pago | caça-assinaturas e grupos são regra do próprio Real (já é assim) |
| Cadastro (nome, CPF, endereço) | sim, e **não queremos** | **[doc]** | a função nunca chama |
| Custo | gratuito para ler os próprios dados em uso pessoal | **[doc]** guia do Passport | uso comercial ou dados de terceiros exige plano pago **[doc]** |

A tabela de cobertura é do **conector MeuPluggy**. Que o "Acesso via API" do Passport entregue exatamente o mesmo
conjunto é **[não confirmado]**: o guia novo só demonstra contas e lançamentos.

Leitura para as sugestões do dono: (1) saldo previsto é viável, com saldo de até um dia; (2) cartão com fatura é
viável pelas compras, não pela fatura; parcelas futuras o Real projeta; dívida com juros não vem; (3), (4), (5), (7)
e (8) dependem só de lançamentos, que é o que a fonte entrega melhor; (6) metas com saldo de verdade é viável para
investimento e conta, e é o item que mais amplia o que se guarda.

---

## 9. Dúvidas em aberto (só uma conta de verdade responde)

| # | Dúvida | Efeito se a suposição estiver errada | Como tirar |
|---|---|---|---|
| 1 | Data: meia-noite UTC é "só o dia" ou é horário de verdade? | gasto cai um dia antes; perto da virada, na **semana errada** | no primeiro dia, o dono confere 5 lançamentos com o app do banco |
| 2 | Compras de cartão chegam no dia, como pendentes, no modo pessoal? | se só chegarem com a fatura fechada, o cartão atrasa até 30 dias e a regra "na semana da compra" não se sustenta | observar uma semana |
| 3 | Sinal e `type` em cartão; `type` e sinal em conta | gasto vira entrada, ou o contrário. Por isso: sinal e tipo que não combinam vão para a fila (caso 17) | primeiras transações |
| 4 | `GET /items/{id}`, `/bills`, `/investments` respondem no acesso do Passport? | sem `/items/{id}` o app não sabe a situação nem o vencimento; a função cai para "lista vazia = suspeita" | primeira chamada |
| 5 | Prazo da liberação pelo Passport (1 ano? sem prazo?) | só muda a data do aviso | campo `consentExpiresAt` |
| 6 | O Client Secret do Passport vence em 180 dias? | aviso antecipado erra a data; o erro `chave_vencida` funciona do mesmo jeito | tela do Passport |
| 7 | `paymentData` vem preenchido? | `meu` é sempre falso e a transferência para conta não conectada vai para a fila (mais toques, nenhum erro de dinheiro) | primeiras transferências |
| 8 | Id apagado some da consulta por `ids`? | compra cancelada fica no app até o dono apagar | caso real |
| 9 | O segredo `API_KEY_PLUGGY` que o dono já criou contém o Client Secret (e não o Client ID nem uma chave temporária)? | `chave_recusada` na primeira chamada, com a mensagem que diz o que conferir | primeira chamada |
| 10 | Supabase: função no mesmo endereço do projeto, troca de segredo sem publicar de novo, `auth.getUser` dentro da função | detalhe de construção | o dono publica e roda o roteiro de verificação |

---

## 10. Passo a passo do dono

Tudo no navegador, menos o último passo. **Nunca cole Client Secret, Client ID ou `itemId` em conversa, e-mail,
issue ou arquivo do repositório.**

1. **Conta no Passport.** Entre em `https://meu.pluggy.ai` e crie a conta. **[doc]**
2. **Conectar os bancos.** Na Carteira, conecte cada banco e cartão. A autorização acontece no app ou site do próprio
   banco. **[doc]** Para que transferência entre contas suas não vire gasto, conecte as duas pontas.
3. **Criar o acesso.** Abra "Acesso via API". Confirme o CPF se pedir. Crie um time pessoal. Marque as conexões que o
   Real pode ler e toque em "Criar acesso". **[doc]** (No modo pessoal é isto que faz o papel de "criar a aplicação":
   o Passport cria sozinho, sem passar pelo Dashboard. **[doc]**)
4. **Copiar três coisas**, direto para o Supabase (passo 5), sem parar em lugar nenhum:
   - **Client ID**;
   - **Client Secret**: aparece **uma vez só** **[doc]**. Perdeu, gere outro;
   - o **`itemId`** de cada banco, em "Conexões na API", quando aparecer "Disponível na API". **[doc]** Conexão nova
     não é liberada sozinha: precisa voltar aqui, marcar e copiar o id dela. **[doc]**
5. **Guardar no Supabase.** No painel do projeto, em Edge Functions → Secrets (nome do menu **não verificado**), crie
   ou confira:

   | Nome | Valor |
   |---|---|
   | `API_KEY_PLUGGY` | o Client Secret (já existe: confira se é ele mesmo) |
   | `PLUGGY_CLIENT_ID` | o Client ID |
   | `PLUGGY_ITEM_IDS` | os `itemId`, separados por vírgula, sem espaço |
   | `REAL_DONO_ID` | o seu id de usuário (Authentication → Users → copiar o UID) |
   | `REAL_ORIGEM` | o endereço do site, só até o domínio |
   | `PLUGGY_CHAVE_DESDE` | a data de hoje, `AAAA-MM-DD` (opcional; liga o aviso de vencimento) |

   Pelo painel, o valor não passa pelo histórico do terminal. Se preferir a linha de comando, use
   `supabase secrets set --env-file <arquivo fora do repositório>` e apague o arquivo depois.
6. **Publicar a função.** Na pasta do Real: `supabase functions deploy pluggy`. (A função ainda não existe: vem na
   fase de construção. Comando **não verificado** aqui.)
7. **Conferir.** Abra o Real → Mês e ajustes → Bancos. Cada conexão deve aparecer como "ok", com a hora da última
   atualização. Escolha a data de início. Confira 5 lançamentos contra o app do banco (dúvida 1).
8. **Daqui a seis meses** (o app avisa): gerar novo secret no Passport e trocar `API_KEY_PLUGGY` e
   `PLUGGY_CHAVE_DESDE`.

**Para desligar tudo:** Passport → Acesso via API → revogar. **[doc]** A partir daí a função recebe
`acesso_desligado` e o Real volta a ser só manual e extrato. Os lançamentos já gravados ficam.

---

## 11. O que foi e o que não foi verificado

- **Lido:** as páginas abaixo, o OpenAPI público e os dois README do repositório `pluggyai/meu-pluggy`, em
  22/12/2026. Todas abriram. `products/loans` e `products/investments` foram só consultadas (campos no OpenAPI e
  tabela de cobertura), não lidas linha a linha.
- **Não aberto:** a lista de arquivos do repositório `meu-pluggy` pela API do GitHub (acesso negado nesta sessão);
  só os README foram lidos, pelo endereço de arquivo bruto. As telas do Passport depois do login.
- **Não testado:** tudo. Nenhuma chamada à API da Pluggy, nenhuma função publicada, nenhum segredo lido.
- **Não medido:** quantos lançamentos de um mês fictício exigem ação do dono. Depende da função pura da seção 6,
  que é da fase de construção.

### Fontes (docs.pluggy.ai, versão em inglês, 22/12/2026)

`guides/meu-pluggy-personal-use`, `authentication`, `security/credentials`, `security/connect-tokens`,
`connections/item`, `connections/item-lifecycle`, `connections/consents`, `connections/connectors-coverage`,
`open-finance/overview`, `open-finance/considerations-faq`, `open-finance/rate-limits`, `products/accounts`,
`products/real-time-balance`, `products/transactions`, `products/credit-card-bills`,
`products/credit-card-installments`, `products/investments`, `products/loans`, `developer-tools/rate-limits`,
`developer-tools/error-codes`, `integration-checklist/data-sync`, `get-started/contact` (plano gratuito e teste),
`openapi/pluggy-api.json`. Fora da documentação: `passport.pluggy.ai/api-guide` (guia do acesso pessoal) e
`github.com/pluggyai/meu-pluggy` (`README.md` e `README.pt-BR.md`).
