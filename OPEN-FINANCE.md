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
3. **A chave secreta vence.** Um *client secret* vale 180 dias a partir de quando foi gerado; os gerados antes de
   24/11/2026 vencem em 24/11/2027. **[doc]** (a página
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

Uma função só, `pluggy`, em `supabase/functions/pluggy/`. **Construída e testada com Pluggy e Supabase de mentira;
nunca publicada nem chamada de verdade** (seção 11). Três arquivos: `nucleo.js` (toda a lógica, só APIs da Web, é o que
os testes rodam), `index.ts` (três linhas que ligam o núcleo ao Deno; **nunca executado aqui**) e `mascara.js` (cópia
idêntica de `web/src/mascara.js`; um teste falha se as duas divergirem). Nenhuma dependência externa. Endereço:
`<URL do projeto Supabase>/functions/v1/pluggy/<rota>`, a mesma origem que o site já fala; a política de conteúdo do
`index.html` não muda (**não verifiquei** no projeto do dono).

### Regras de toda rota

| Regra | Detalhe |
|---|---|
| Método | Só `POST` (e `OPTIONS` para o navegador). O resto: 405. |
| Sessão | Cabeçalho `Authorization: Bearer <sessão do Supabase>`. A função confere o token com o próprio Supabase (`GET <SUPABASE_URL>/auth/v1/user`, com a chave pública `SUPABASE_ANON_KEY`; as duas variáveis a plataforma fornece sozinha **[não confirmado]**), não só na borda. Sem token ou token inválido: 401. Servidor de sessão fora do ar: 503 `sessao_fora` (nunca "deixa passar"). Se o Supabase recusar **a chave do projeto** (a recusa fala de "api key"), a função confere de novo com a chave pública que o app mandou no cabeçalho `apikey` (o app usa a chave nova, `VITE_SUPABASE_PUBLISHABLE_KEY`; num projeto com as chaves antigas desligadas a `SUPABASE_ANON_KEY` do ambiente pode não servir). Quem diz se o token vale continua sendo o Supabase; a segunda chave não abre nada a quem não é o dono (teste OF-C16). Recusa do token é 401 `sem_sessao` na hora, com uma conferência só, mesmo que o pedido traga um `apikey` inventado (OF-S01). Se nenhuma chave serve: 503 `chave_do_projeto`, que não manda o dono "entrar de novo". **[hipótese: o texto que o Supabase usa ao recusar uma chave não foi verificado contra um projeto real]** |
| Rota | Só `estado` e `lancamentos`. Outra: 404 `rota`. A ordem das conferências é: método, sessão, dono, configuração, rota, corpo. Quem não é o dono não descobre nem quais rotas existem nem o que falta configurar. |
| Dono | O id do usuário da sessão tem de ser igual ao segredo `REAL_DONO_ID`. Diferente: 403. Segredo ausente: 503, **fecha por padrão**, e a resposta não traz nem o nome do segredo que falta (quem pergunta é só "um usuário do projeto"; o nome vai para o registro da função, campo `falta`). Motivo: as credenciais da Pluggy são de uma pessoa só; sem essa trava, qualquer conta criada no mesmo projeto Supabase (que serve três apps) leria o banco do dono. |
| Origem | `Access-Control-Allow-Origin` só para `REAL_ORIGEM`, que tem de ser `https://…` (ou `http://localhost`, para desenvolvimento); outro valor é acusado em `formato`. Não é segurança (quem tem token chama de qualquer lugar), é superfície menor. |
| Corpo | JSON de até 20 kB. Campo desconhecido, tipo errado ou tamanho acima do limite: 400, sem eco do que veio. A rota `estado` só aceita `{}`. |
| Banco de dados | A função **não lê nem grava** em tabela nenhuma e não usa a chave de serviço do Supabase. Se for invadida, não alcança `real_docs`. |
| Registro (log) | Uma linha por chamada: `{fn, rota, http, erro, contas, itens, fora, ms}`. Nunca token, chave, corpo, descrição, valor, id de usuário ou texto vindo da Pluggy (teste confere). |
| Chave temporária | Guardada só na memória da função, por até 90 min, e refeita uma vez se a Pluggy responder 401 ou 403. Nunca vai ao navegador **[doc: "nunca envie a API key ao navegador"]**. |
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
| `situacao` | `item.status` + `executionStatus` **[doc]** | `ok` (`UPDATED`), `atualizando` (`UPDATING`), `reconectar` (`LOGIN_ERROR`), `atrasado` (`OUTDATED`), `sumiu` (404: o `itemId` não existe mais), `semdado` (qualquer outra situação: a função não adivinha) |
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
  "rever": ["6ec156fe-e8ac-4d9a-a4b3-7770529ab01c"],
  "cont": { "0f9e8d7c6b5a": "<o `cont` devolvido na chamada anterior>" }
}
```

| Campo | Regra | Recusa (400) |
|---|---|---|
| `inicio` | Obrigatório. Data a partir da qual o dono quer lançamentos. Usada na primeira busca de cada conta (quando a conta não está em `desde`): vira `dateFrom`. | não é `AAAA-MM-DD` real, mais de 12 meses atrás, no futuro |
| `desde` | Por conta, o carimbo devolvido na busca anterior: vira `createdAtFrom` ("o que a Pluggy **registrou** depois disso", e não "o que tem data depois disso": compra antiga que o banco entrega atrasada não se perde). A Pluggy não aceita os dois filtros juntos **[doc]**. | chave que não é `ref` de 12 hex, valor que não é data e hora ISO com milissegundos, mais de 50 chaves |
| `rever` | Ids de lançamentos já recebidos que o app quer conferir de novo (pendentes e os dos últimos 10 dias). | mais de 500, item que não é UUID em minúsculas, repetido |
| `cont` | Opcional. Por conta, o marcador de "continue de onde parou" que a chamada anterior devolveu. | chave que não é `ref`, valor com mais de 300 caracteres ou fora de letras, números, `-`, `_`, `=`, `.` |

Saída 200:

```json
{
  "contas": [
    {
      "ref": "0f9e8d7c6b5a", "con": "a1b2c3d4e5f6", "tipo": "conta", "lida": true,
      "desde": "2026-12-22T09:14:07.000Z", "mais": false, "cont": null, "fora": 0,
      "itens": [
        { "id": "6ec156fe-e8ac-4d9a-a4b3-7770529ab01c", "d": "2026-12-21", "v": 84.9, "t": "out",
          "desc": "MERCADO EXEMPLO LTDA", "st": "ok", "op": "", "parc": null, "meu": false, "amb": false }
      ]
    }
  ],
  "revistos": [ { "id": "…", "d": "2026-12-20", "v": 30, "t": "out", "desc": "…", "st": "ok", "op": "", "parc": null, "meu": false, "amb": false, "ref": "0f9e8d7c6b5a" } ],
  "sumiram": ["…"],
  "reverCompleto": true,
  "conexoes": [ "… igual à rota estado …" ],
  "chaveGeradaEm": null
}
```

| Campo | De onde vem | Regra na função | O navegador recusa se (`conferirResposta`) |
|---|---|---|---|
| `id` | `transaction.id` (a Pluggy mantém o mesmo id entre atualizações **[doc]**) | repassado em minúsculas; sem UUID o item nem sai | não for UUID em minúsculas; repetido na mesma resposta |
| `d` | `transaction.date` | vira dia de Brasília (ver "Data", abaixo) | não for `AAAA-MM-DD` de um dia que existe; mais de 1 ano de distância de hoje |
| `v` | `transaction.amount` (ou `amountInAccountCurrency` quando a moeda não é BRL) | valor absoluto, arredondado no centavo | não for número; zero, negativo, infinito; acima do teto do app; mais de duas casas |
| `t` | `transaction.type`: `DEBIT` → `out`, `CREDIT` → `in`. A Pluggy diz que normaliza (compra no cartão é sempre `DEBIT`, pagamento de fatura `CREDIT`) **[doc]** | sem `type`, vale o sinal | não for `in` nem `out` |
| `amb` | comparação entre `type` e o sinal do valor (em conta, saída negativa **[doc, pelo exemplo]**; em cartão, compra positiva **[não confirmado]**) | `true` quando não combinam ou falta o `type` | não for booleano. Com `true`, o app **não adivinha**: fila (motivo `sinal`) |
| `desc` | `transaction.description` | só `description`: sem ela, ou se não for texto, vai vazia, e o texto bruto do banco (`descriptionRaw`, com agência e conta) nunca sai (OF-S02). Sem caracteres de controle nem invisíveis, letras e algarismos na forma comum; CPF, CNPJ, e-mail e telefone viram asteriscos (`maskDocs`) já na função; cortada em 200 | não for texto; mais de 200; quebra de linha, caractere de controle ou invisível, algarismo de outra escrita (OF-S03). HTML **passa como texto** (quem põe na tela usa `esc`) |
| `st` | `transaction.status`: `POSTED` → `ok`; qualquer outro → `pend` **[doc]** | | outro valor |
| `op` | `transaction.operationType` | só passa se estiver na lista conhecida; senão `""`. Os valores de cartão vieram do OpenAPI **[doc]**; os de conta (`PIX`, `TED`, `FOLHA_PAGAMENTO`…) são da lista do Open Finance Brasil, **de memória, [não confirmado]** | fora da lista (a mesma nos dois lados; teste confere) |
| `parc` | `creditCardMetadata.installmentNumber` e `totalInstallments` **[doc]** | `{ "n": 2, "de": 6 }` ou `null` | não inteiros, `n` < 1, `n` > `de`, `de` < 2, `de` > 420, campo a mais |
| `meu` | `paymentData`: pagador e recebedor com o **mesmo documento**, ou a outra ponta com o documento do titular da conta (`account.taxNumber`) | a comparação é feita na função; ao navegador vai só `true`/`false`. Que `paymentData` venha preenchido no acesso pessoal é **[não confirmado]** | não for booleano |
| `lida` | | `false` = a conexão desta conta está vencida, revogada ou sumida e **não foi lida**; `itens` vem vazio e `desde` não anda | não for booleano |
| `desde` | maior `createdAt` entre os lançamentos lidos; sem nenhum, devolve o que recebeu. **Nunca é inventado** (hora da função não entra) | o app guarda e manda de volta só quando `mais` é `false` | não for data e hora ISO nem `null` |
| `mais`, `cont` | a consulta `/v2/transactions` anda por cursor (`next`/`after`), não por número de página **[doc]**; a função lê até 5 páginas por conta por chamada | `mais: true` = chame de novo mandando o `cont` | `mais` sem `cont`, `cont` fora do formato |
| `fora` | | quantos lançamentos a função descartou por não ter id, valor ou data utilizáveis. Só a contagem | não for inteiro ≥ 0 |
| `sumiram`, `reverCompleto` | ids de `rever` que a Pluggy não devolveu (consulta por `ids`, até 500 **[doc]**) | `sumiram` só vem preenchido quando **todas** as contas foram lidas (`reverCompleto: true`). Conexão vencida não é "compra cancelada" | o app ignora `sumiram` se `reverCompleto` não for `true` |

Campo a mais em qualquer nível (item, conta, conexão, resposta) faz **aquele pedaço** ser recusado, com o motivo em
palavras nossas (o texto recusado nunca é copiado). O resto da resposta segue valendo.

**O que a função lê da Pluggy e joga fora antes de responder:** saldo, número de agência e conta, nome e CPF do
titular, limite do cartão, `paymentData` inteiro (nomes, CPF/CNPJ, banco e conta de quem pagou e de quem recebeu),
`merchant`, `category`, `balance` do lançamento, `providerCode`, `providerId`, `cardNumber`, `billId`. Um teste põe
todos esses campos na Pluggy de mentira e confere que nenhum aparece na resposta nem no log.

### Erros

Corpo sempre `{ "erro": "<código>", "msg": "<frase para a tela>" }`. A `msg` é fixa, escrita por nós; texto vindo da
Pluggy nunca é repassado.

| HTTP | `erro` | Quando | O que a tela diz ao dono |
|---|---|---|---|
| 401 | `sem_sessao` | sem token, token vencido ou inválido | entra de novo |
| 403 | `nao_e_o_dono` | sessão válida de outra conta | nada de banco para esta conta |
| 400 | `pedido_invalido` | corpo fora do contrato | (defeito nosso; registra e não repete) |
| 405 | `metodo` | não é POST | |
| 404 | `rota` | rota que não existe (só o dono chega a ver) | |
| 503 | `sessao_fora` | o servidor de sessão do Supabase não respondeu | "não consegui confirmar a sua sessão agora" |
| 503 | `chave_do_projeto` | o Supabase recusou a chave pública do projeto (a do ambiente e a que o app mandou) ao conferir a sessão | "o servidor não conseguiu conferir a sua sessão: o Supabase recusou a chave pública do projeto; sair e entrar de novo não resolve" |
| 503 | `nao_configurado` | falta segredo ou o valor tem a forma errada. `falta: ["PLUGGY_CLIENT_ID"]` e `formato: ["API_KEY_PLUGGY"]` trazem só **nomes**. `formato` acusa: `API_KEY_PLUGGY` com cara de chave temporária (`eyJ…`) ou igual ao `PLUGGY_CLIENT_ID` (o engano previsto na dúvida 9; segredo com cara de UUID **não** é mais recusado, ordem OF-C07), `PLUGGY_CLIENT_ID` que é chave temporária ou começa com o prefixo dos segredos, `PLUGGY_ITEM_IDS` que não são UUID, `REAL_ORIGEM` com caminho ou barra no fim, `PLUGGY_CHAVE_DESDE` que não é data | "falta configurar: …" ou "confira o valor de: …", com link para o passo a passo |
| 502 | `chave_recusada` | Pluggy respondeu `CLIENT_KEYS_UNAUTHORIZED` **[doc]** | "confira se `API_KEY_PLUGGY` tem o Client Secret e `PLUGGY_CLIENT_ID` o Client ID" |
| 502 | `chave_vencida` | `CLIENT_SECRET_EXPIRED` **[doc]** | "a chave da Pluggy venceu: gere outra no Passport e troque o segredo" |
| 502 | `acesso_desligado` | `CLIENT_DISABLED` **[doc]** | "o acesso via API foi desligado no Passport" |
| 502 | `ip_recusado` | `CLIENT_IP_NOT_ALLOWED` (403) **[doc]**: o acesso da Pluggy está restrito a certos endereços | "a Pluggy recusou o endereço do servidor: tire a restrição de IP no Passport" |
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
| `API_KEY_PLUGGY` | O **Client Secret** do acesso pessoal. Atenção ao nome: na Pluggy, "API key" é outra coisa (a chave temporária de 2 h que a função pede sozinha). Aqui vai o segredo que o Passport mostra **uma única vez** na criação do acesso. Pela documentação (página "Authentication", lida em 22/12/2026), os segredos novos começam com `pluggy_sk_` e têm 56 caracteres; os criados antes dessa mudança não têm o prefixo e continuam valendo até vencer **[doc]**. A página não diz como eram os antigos, então a função **não confere o formato**: só acusa em `formato` quando o valor é uma chave temporária (começa com `eyJ`) ou é igual ao `PLUGGY_CLIENT_ID`. Se o valor estiver errado de outro jeito, quem responde é a Pluggy (`chave_recusada`) | o dono (já criou) | nunca |
| `PLUGGY_CLIENT_ID` | O **Client ID** do mesmo acesso. Aparece no Passport junto com o segredo. Não é segredo sozinho, mas só serve junto com ele **[doc]**. A documentação não descreve o formato dele; a função só recusa quando ele é uma chave temporária ou começa com o prefixo dos segredos (o Client Secret colado no lugar errado) | o dono (**falta criar**) | nunca |
| `PLUGGY_ITEM_IDS` | Os `itemId` das conexões liberadas, separados por vírgula. Copiados de Passport → Acesso via API → "Conexões na API", embaixo de cada banco com "Disponível na API" **[doc]**. Não servem os ids da Carteira nem os do MCP **[doc]** | o dono (**falta criar**) | nunca |
| `REAL_DONO_ID` | O id (UUID) do usuário do dono no Supabase (Authentication → Users) | o dono (**falta criar**) | nunca |
| `REAL_ORIGEM` | A origem do site, sem barra no fim (ex.: `https://usuario.github.io`). Só `https://`; `http://` vale apenas para `localhost` | o dono (**falta criar**) | é pública |
| `PLUGGY_CHAVE_DESDE` | Opcional: o dia em que o Client Secret foi gerado (`AAAA-MM-DD`). Com ele o app avisa 30 dias antes do vencimento (180 dias, ou 24/11/2027 se a data for anterior a 24/11/2026) | o dono | vai na rota `estado` |

Nenhum deles entra em código, commit, `.env` versionado, log ou navegador. Os valores são desconhecidos da equipe.

### Na conta do dono (`real_docs`, protegido por linha, como hoje)

| Onde | O quê | Por quê |
|---|---|---|
| lançamento (`m-AAAA-MM`) | os campos de hoje (`d`, `v`, `t`, `g`, `n`) mais `of` (id da transação na Pluggy) `ofa` (quando entrou, para "o que entrou desde a última visita") e `ofc` (a conta de onde veio, só a referência curta de 12 letras) | `of` é o que impede duplicar e o que marca "do banco"; `ofc` deixa o estorno desfazer só compra da mesma conta (OF-R2-03) |
| lançamento, marcas | `ofp: 1` (ainda pendente no banco), `ofm: 1` (era um lançamento feito à mão que o banco confirmou), `ofx: 1` (o dono mandou manter um valor diferente do banco: não perguntar de novo) | |
| lançamento e documento `of` | `of.apg`: a hora do último "Apagar o que veio do banco"; `ofg`, no lançamento: a mesma hora, em tudo o que o banco traz depois dela. Quem nunca apagou não tem os campos | outro aparelho que busque depois, sem saber, não traz de volta o que foi apagado: o que é de antes sai na mescla (F6-L3; `mesclar` e `limparApagados`, em `web/src/of-tela.js`). Contas que esse aparelho marcou como pagas continuam pagas, como no apagar |
| lançamento, campo `id` | derivado do id da Pluggy (`of-` + 32 hex), não sorteado | dois aparelhos que recebem a mesma transação geram o **mesmo** lançamento e a mescla junta, em vez de duplicar (teste) |
| plano (`plan`) | `nb`: os ids das transações que o dono disse que NÃO são este plano ("É outro", em "É o que já entrou?", ou ao desfazer a ligação); até 50. Sai em "Apagar o que veio do banco" | a pergunta deste par não volta, em nenhum aparelho |
| lançamento do banco e item da fila | `nb`: os ids das contas e dos lançamentos à mão que o dono disse que NÃO são este gasto; até 50. `gem`, no lançamento à mão: a transação que outro lançamento à mão já tem, quando cada aparelho ligou a um | a pergunta deste par não volta; e a mesma transação fica num lançamento só, sem apagar o que o dono fez (`semGemeos`, em `of-tela.js`, BIA-6) |
| lançamento do dono, confirmado ou não pelo banco | `nb` guarda também os ids dos planos. `cta`: a conta do mês que o dono disse que ele é (`id\|AAAA-MM`). Ficam em "Apagar o que veio do banco" e na edição | o lançamento continua na lista e só pesa o que passa da conta (KK-1). Conta apagada: volta a pesar, menos em semana que já tinha terminado |
| lançamento à mão, lançamento do banco e item da fila | `pm`, no à mão: as transações que pareciam a mesma conta quando o dono a apagou, pausou ou mudou. `cta`, no do banco: a conta que ele pagou e que saiu do mês. `fc`, no item da fila: a conta apagada que ele tinha pago (`id\|AAAA-MM`) | o gasto continua contado uma vez, a pergunta segue, e a conta que volta traz o número de antes |
| lançamento do dono | `rep: 1`: dois aparelhos ligaram um lançamento cada à mesma conta, e o dono disse que este é o mesmo que o outro (LEO-9) | pesa junto com o outro, uma vez, e não pergunta de novo |
| plano e lançamento | `nbu`: a hora da última mudança de `nb` | o valor mudado no Aranda depois, sem saber da resposta, não a apaga (LEO-1b) |
| conta fixa (`fixed`) | `pv`: por mês, o valor realmente pago quando difere do cadastrado (decisão D4) | o livre do mês usa o que saiu de verdade |
| conta fixa (`fixed`) | `pf`: por mês, o dia em que esse valor pago chegou (ordem OF-R4) | a diferença só conta da semana desse dia em diante: semana que já passou não muda sozinha |
| conta fixa (`fixed`) | `mao: 1`, por mês: esse valor pago foi digitado, ou veio do extrato, ao marcar a conta como paga, sem gasto lançado (MARCAR-VALOR) | o banco ainda pode trazer o mesmo pagamento, e ele não conta como outro gasto |
| conta fixa, renda e meta | `was`: o que o item valia antes de cada troca feita à mão, com o dia da troca (até 60). `x: 1`: item apagado, sem o nome, que fica só para a conta das semanas passadas (ordem C8) | semana que já terminou não muda quando o dono troca, pausa ou apaga (OF-R4-A1) |
| meta (`goals`) | `ini`: o mês em que a meta foi criada (ordem OF-R4) | a semana que atravessa a virada do mês não supõe parcela para meta que ainda não existia |
| documento novo `of` | `ini` (data de início), `ate` (última hora conhecida de atualização do banco, a mais antiga entre as conexões), `adi` (dia em que o dono tocou em "Esperar mais"), `avi` (já leu o aviso do primeiro uso), `car` (há cartão ligado), `bus` (hora da última busca), `cur` e `cont` (carimbo e continuação por conta), `topo` (maior carimbo visto durante uma leitura em partes), `fila`, `visto` (o que não é gasto: id, data, valor, tipo, e a anotação mascarada de até 80; limpo em 400 dias; na fixa reconhecida, também o dia e o valor com que o dono a tinha marcado como paga antes, `pa` e `pv0`, para o Desfazer devolver; `e: 1` quando é crédito; tipo `ap` = lançamento do banco que o dono apagou à mão, **só com id, data e valor, sem descrição**, OF-S06), `esp` (agendamentos à espera), `rend` (descrição de empresa → renda cadastrada), `nao` (descrição de empresa → "é fatura", "é transferência minha", "ignorar"), `plc` (placar do mês: quantos o Real resolveu sozinho, quantos perguntou e, dos resolvidos, quantos viraram lançamento) | a fila, o descarte e o que foi ensinado têm de valer nos dois aparelhos |
| item da `fila` | `id`, `d`, `v`, `t`, `n` (descrição mascarada, até 200), `m` (motivo), `ref` e `tp` (conta e tipo), e, **só enquanto a dúvida existe**, as pistas `st`, `op`, `pn`/`pd` (parcela), `meu`, `fi` (a fixa de que a pergunta fala) e `bd` (o dia que o banco deu, quando o dono já trocou o dia) | sem as pistas, a pergunta não pode ser refeita no outro aparelho. Respondida a dúvida, o item some e as pistas com ele |
| `cfg.rules`, `cfg.fixAlias` | os grupos e as fixas lembrados, **os mesmos do extrato** | o que o dono já ensinou importando arquivo vale para o banco no primeiro dia |

Do banco ficam guardados **só data, valor, descrição e id da transação**. A descrição segue as regras do extrato:
documentos mascarados (de novo no navegador, mesmo já vindo mascarada), cortada em 80 na anotação, e pagamento a
pessoa não ensina grupo nem guarda nome em regra (testes).

**Correção em relação à versão anterior deste documento:** (a) as pistas `op`, `parc`, `meu` e `st` não são
"descartadas na hora": ficam no item da fila até a resposta; (b) a hora da última busca fica em `of.bus`, na conta, e
não no aparelho (assim o limite de 30 minutos vale para os dois aparelhos juntos); (c) o apelido de cada conta
(`nomes`) **não foi construído**.

Mudança de modelo: campos novos opcionais e um documento novo. Dado antigo continua válido sem migração. O validador
(`conferirDoc`) já conhece tudo isso (`web/src/backup.js`). O app lê e grava o documento `of` como os outros da conta
(`of` está na lista de documentos do app, `DOC_IDS` em `web/src/logic.js`; a tela foi ligada na ordem OF-07). Nenhuma
tabela nova, nenhum SQL.

### No aparelho

Nenhuma chave, segredo ou resposta crua da Pluggy. Fica o que já ficava para os outros documentos, agora com o `of`:

- a cópia do aparelho (`real:v1`) e a fila por aba (`real:pend:<aba>`) guardam o documento `of` da conta junto com os
  demais (fila, anotações e cursores: data, valor, descrição já mascarada e id da transação), para o app abrir sem rede
  e não perder alteração por enviar;
- `real:of-visto`: só o id da conta e a hora (um número) até a qual o dono já viu o cartão "Do banco".

As três chaves saem do aparelho ao sair da conta pelo botão e quando a sessão termina sem nada por enviar (ordem
OF-C05b, conferido por `scripts/troca-de-conta.cjs`). **Se a sessão termina por fora com alteração por enviar**, o que
estava por enviar (o documento `of` também, com descrição e valor, se era ele) espera no aparelho a mesma conta voltar,
por até 30 dias, e a tela de entrada avisa e deixa descartar (OF-S05).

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

## 6. Entra sozinho ou vai para a fila (tabela de casos, como construída)

**Tabela não validada por Bia, Léo e Claudia.** Foi escrita pelo back-end a partir das decisões D1 a D7 do plano e é
o que o código faz hoje (`decidir`, em `web/src/of.js`, função pura; um teste por linha em `web/src/of.test.js`).
**Na dúvida, fila.** Os casos da revisão (segurança, QA e design) estão gravados em `web/src/of-casos.test.js` e no fim de `supabase/functions/pluggy/pluggy.test.js` (testes `OF-Cnn`), e rodam no `npm test`. Foram escritos pelo back-end a partir dos relatos; **a tabela de casos da segurança não foi validada pelo Léo**. Quando a tela foi construída eles não existiam.

Ordem de avaliação: de cima para baixo, a primeira linha que casar decide.

| # | Caso | Decisão | Efeito em reais (exemplo dos testes) | Ensina o quê |
|---|---|---|---|---|
| 1 | Id já conhecido (lançamento, fila, `visto` ou `esp`), ou repetido no mesmo lote | ignora | nenhum | |
| 2 | Data antes de `ini` | ignora (nem guarda o id) | nenhum | |
| 2b | Pendente com data no futuro (agendamento) | espera em `esp`; é pedido de novo em `rever` e decidido quando confirmar; se sumir, sai sem pergunta | nenhum | |
| 2c | `amb`: sinal e tipo não combinam | fila (`sinal`) | pesa como "pode não ser gasto" | |
| 3 | Débito numa conta e crédito em **outra conta ligada**, mesmo valor, até 1 dia, um candidato só de cada lado, nenhum dos dois em cartão | **não vira gasto**: os dois vão para `visto` como transferência sua | R$ 800,00 de uma conta para a poupança: livre da semana igual antes e depois | |
| 4 | **D3.** Lançamento feito à mão, sem `of`, mesmo sentido e mesmo valor | **casa** (o lançamento do dono fica como está e ganha o `of`) só com **um** candidato e (mesmo dia, **ou** até 3 dias com o grupo ensinado da descrição igual ao do lançamento). Um candidato em até 3 dias sem essa confirmação, ou dois candidatos: fila (`dup`) | almoço de R$ 50,00 no dia 14 (dinheiro) e posto de R$ 50,00 no dia 16: **não casa**, pergunta; respondendo "é outro", a semana mostra R$ 100,00 e não R$ 50,00 | |
| 5 | Entrada com `op` de estorno ou a palavra "estorno/reembolso" | acha **uma** compra vinda do banco, de mesmo valor, na mesma conta, nos 60 dias antes, em semana aberta: **desfaz a compra** (os dois saem). Só quando quem diz que é estorno é o banco (crédito no cartão, ou `op` de estorno ou de cartão na conta). Compra de outra conta ou guardada antes de o Real anotar a conta; "reembolso" que pode vir de pessoa (nome de gente, PIX, TED, sem `op`); sem compra, duas candidatas, valor parcial ou semana fechada: fila (`estorno`), já com as compras que servem (OF-R2-03 e OF-R2-07, ordem C8). Nunca vira entrada | compra de R$ 239,90 estornada: o livre da semana volta exatamente ao que era | |
| 6 | Crédito no cartão com `op` de pagamento; e o débito de mesmo valor na conta, até 5 dias | **não vira gasto** nenhum dos dois (as compras já entraram uma a uma) | fatura de R$ 1.830,55: nenhum lançamento | |
| 7 | Débito com cara de fatura sem o crédito correspondente | fila (`fatura`): "é a fatura de um cartão?" | pesa como "pode não ser gasto" | a descrição passa a valer como fatura (`of.nao`) enquanto houver cartão ligado |
| 8 | Rendimento ou resgate de aplicação (`op`) | não vira gasto nem entrada | nenhum | |
| 9 | `meu: true` sem a outra ponta ligada | fila (`meu`): "transferência entre contas suas?" | R$ 500,00 **não** são descontados do Livre enquanto esperam (D6) | a resposta vale para todo `meu: true` seguinte; nenhum nome é guardado |
| 10 | **D1.** Entrada de empresa que o dono já disse ser a renda X, valor **igual no centavo** ao da renda cadastrada, primeira do mês | **confirma a renda, não cria entrada** | salário de R$ 7.000,00 com renda cadastrada de R$ 7.000,00: livre da semana **igual**. Se virasse entrada, o livre subiria R$ 7.000,00 (contado duas vezes) | |
| 10b | Mesma coisa com qualquer outro valor (R$ 5.001,50 para renda de R$ 5.000,00 também pergunta) | fila (`renda_valor`), com a diferença: confirmar, atualizar a renda ou lançar a diferença | veio R$ 7.180,00: "R$ 180,00 acima" | "atualizar" muda a renda cadastrada |
| 10c | Qualquer outra entrada (primeira vez, pessoa, segunda do mês) | fila (`entrada`), já com a sugestão de renda quando o valor bate | entrada na fila **não soma** ao Livre | empresa: lembra a descrição; pessoa: nunca |
| 11 | Parcela `n de N` igual a uma parcela cadastrada (mesmo N, mesmo valor, número da parcela daquele mês) | marca a parcela do mês como paga | nenhum (parcela já sai da renda) | |
| 11b | Parcela `n de N` desconhecida | fila (`parcelar` se n = 1, `parcela` se n ≥ 2). **Criar a compra parcelada a partir da resposta não foi construído**: a resposta hoje é só o grupo | pesa como gasto | o grupo; as outras parcelas iguais na fila se resolvem junto |
| 12 | **D4.** Conta fixa reconhecida (`matchFixed` do extrato: nome ou apelido, valor até 5% ou R$ 2, até 5 dias do vencimento) | marca como paga **e guarda o valor pago**; não cria lançamento | aluguel de R$ 1.200,00 pago a R$ 1.260,00: o livre do **mês** cai R$ 60,00 (1.620,00 → 1.560,00 no teste). A diferença cai só da semana aberta em diante (abaixo). Se o banco já pagou essa conta no mês e chega outro pagamento: fila (`grupo`), sem trocar o valor pago (ordem C8) | |
| 12a | **OF-R4.** Conta fixa reconhecida com valor diferente do normal, de um mês que já não tem semana aberta (a semana de hoje começou depois do último dia dele) | fila (`fixa_fechada`): sozinho, o Real não mexe em semana que já passou | não pesa enquanto espera; confirmado, a diferença cai da semana do pagamento em diante, com o efeito dito na pergunta | o apelido |
| 12b | **D5.** Mesma fixa (por apelido ensinado), valor fora da tolerância | fila (`fixa_valor`) com a diferença | "Luz" de R$ 180,00 e débito de R$ 236,40: "veio R$ 56,40 acima" | |
| 12c | Duas fixas que servem | fila (`fixa_qual`) | | o apelido da escolhida |
| 13 | Planejado ou ida ao mercado: **grupo ensinado** igual ao do plano, mesma semana, valor até 5% ou R$ 2 | fecha o plano com o valor pago; se um plano de outro grupo, ou sem grupo, combina melhor com o valor, pergunta (`plano_qual`, BIA-4) | ida de R$ 400,00 paga a R$ 412,30: reservado vira gasto, o livre cai só R$ 12,30 | |
| 13b | Mesmo caso, valor fora da tolerância mas pelo menos metade do planejado | fila (`plano_valor`); dois planos que servem: `plano_qual` | **C7-01:** até a resposta pesa só o gasto do banco, inteiro, e o plano deixa de ser separado (R$ 470,00 contra R$ 400,00: saem R$ 470,00). Vale para todo plano que o app sugere, também sem grupo ensinado (linha 16). Com dois planos que servem sai do separado um só (BIA-4) | |
| 13c | **F6-B1 e F6-B2.** Grupo ensinado, e o plano da mesma semana com esse valor (até 5% ou R$ 2) é de **outro grupo ou não tem grupo** (o custo digitado no Aranda nasce sem) | fila (`plano_valor`, "É o plano?"); mais de um plano assim: `plano_qual`. Não entra sozinho, nem por causa da resposta dada a outro gasto igual | como na linha 13b: semana de R$ 840,00, gastos de R$ 50,00 e R$ 180,00 e plano de R$ 180,00: sobram R$ 610,00 antes e depois de responder os R$ 50,00 | o grupo escolhido |
| 14 | Pagamento a pessoa (regra `personTransfer` do extrato) ou descrição com CPF, inteiro ou já escondido pela função (OF-R2-04; CNPJ é empresa e não entra aqui) | fila (`pessoa`) **sempre** | pesa como gasto; se há um plano da semana com esse valor, a pergunta diz qual e ele deixa de ser separado (BIA-3) | nada: nome de pessoa nunca vira regra |
| 15 | **D2.** Gasto com grupo **ensinado** (regra exata em `cfg.rules`, de grupo que existe) | entra no grupo, marcado "do banco" | o valor vira gasto da semana da compra | |
| 15b | **D7.** Mesmo caso, mas a semana da compra já foi fechada | fila (`fechada`), com o grupo já preenchido | nenhum até o dono responder | |
| 16 | Qualquer outro gasto. Palpite por palavra ("SHOW DE BOLA PNEUS" → lazer) **não entra sozinho** | fila (`grupo`), com o palpite e o plano sugerido já preenchidos | pesa como gasto | o grupo escolhido vira regra; os iguais na fila se resolvem junto |

**D6, quanto a fila pesa no Livre** (`bancoNaSemana`): só o que é gasto na certa é descontado. Motivos que pesam como
gasto: `grupo`, `pessoa`, `fixa_valor` (só o que passa do valor da fixa, que já está em Fixas; ordem OF-C01),
`parcela`, `parcelar`, `plano_valor`, `plano_qual`, `desfeito`. Se o app sugere que o gasto é um plano (`p` no item), o plano sai do
separado até a resposta (decisão C7-01): responder "É o plano" não muda o número, e responder outra coisa conta os dois. Cada plano, conta ou lançamento à mão cobre um gasto só: três gastos de R$ 30,00 e dois
planos de R$ 30,00 pesam R$ 90,00 (BIA-5), e um `dup` que não tem mais lançamento à mão para ele pesa como gasto. Motivos mostrados à parte, sem descontar: `dup`,
`meu`, `fatura`, `sinal`. O resto não pesa (`fixa_qual` e `fixa_fechada` inclusive: a fixa já está na conta). Exemplo do
plano, em teste: valor da semana R$ 700,00, gasto R$ 310,00, reservado R$ 120,00, na fila R$ 84,90 e R$ 30,00 sem
grupo e uma possível transferência sua de R$ 500,00 → Livre **R$ 155,10**, com R$ 500,00 "a conferir". Sem descontar
nada daria R$ 270,00 (otimista em R$ 114,90); descontando tudo, R$ 344,90 negativos (estouro falso). O valor vale igual em toda conta de semana (`ctx.conferir`,
em `weekInfo`): cartão do Livre, semana passada, fechamento e o que passa para a semana seguinte.

**Pendente, mudança e sumiço.** Pendente de hoje ou do passado é decidido como qualquer outro e, se entrar, leva a
marca `ofp`. Quando confirma com o mesmo valor e a mesma data, perde a marca sem pergunta. Se o valor ou a data
mudam (gorjeta, ajuste), **nada muda sozinho**: fila (`mudou`), com "atualizar" ou "manter". Se some do banco com a
leitura completa, fila (`sumiu`): "apagar" ou "manter".

**Desfazer e corrigir.** Tudo o que entra sozinho pode ser desfeito (`desfazer`): o lançamento sai (ou perde a
ligação, se era do dono), a fixa volta ao que era antes do banco (não paga, ou paga no dia e com o valor que o dono
tinha posto à mão; ordem OF-C09), o plano reabre, a compra estornada volta; o item vai para a fila como `desfeito` e
nunca mais entra sozinho. O dono também corrige sem desfazer:
`trocarGrupo` (ensina quando foi o banco que criou o lançamento), `corrigir` ("Não é gasto", entrada extra, outra
resposta; esquece o que levou ao engano) e `mudarDia`. O dia e o valor que o banco deu ficam em `ofd` e `ofv` (`bd` na
fila), para a busca seguinte não achar que "o banco mudou". Trocar o dia de um item da fila refaz a dúvida e o peso dele na
semana (C5-B2), e o início da busca não tira da fila o que já está nela (C5-B1). O modo "só observar", o "Ensine o Real" e a aprovação em
lote saíram na ordem C5: o que o Real reconhece entra sozinho desde a primeira busca.

**Até quando está contado, e fechar a semana (ordem C5, decisão D3).** O banco entrega com um dia de atraso: a tela diz
"O banco está contado até" a véspera da última atualização, no máximo ontem (`contadoAte`, em `fila.js`). A semana só
fecha depois que essa data chega ao último dia dela (`podeFechar`): na segunda sem o domingo, espera sem botão; do dia
seguinte em diante, "Fechar assim mesmo" e "Esperar mais". Sem banco, ou em semana anterior a `ini`, fecha como sempre.

**Lançado à mão, apagado à mão, importado por arquivo (ordens OF-C03, OF-C04 e OF-C11).** O item que espera na fila
e é o mesmo gasto que o dono lançou depois vira a pergunta "é o mesmo que você lançou?" e sai da conta do Livre
(`casarFila`, depois de salvar, importar ou apagar). O mesmo vale para conta e plano (C7-B1):
criar, editar ou apagar, neste ou em outro aparelho, refaz a dúvida do gasto que espera. Ex.: gasto "LUZ" de R$ 240,00 na fila e
conta Luz de R$ 240,00 criada depois: a conta tira R$ 80,00 da semana e o gasto não pesa de novo. No arquivo de extrato, a linha que o banco já resolveu ou que
está na fila vem desmarcada, com o motivo (`marcarDoBanco`). Editar um lançamento do banco mantém a ligação; trocar o
grupo de um lançamento criado pelo banco ensina a descrição. Apagar à mão um lançamento do banco anota a transação
(`ap`, sem a descrição) e ela não volta na busca seguinte. Se a função de verdade reenvia um id já entregue, **não sabemos** (só uma
conta real diz); o app está coberto nos dois casos.

**O plano que chega depois: "É o que já entrou?" (item 1 do fecho da rodada calmo).** O gasto do banco já foi lançado sozinho e chega
um plano livre, um custo do Aranda ou uma ida do Manga, da mesma semana e com valor próximo (5%, no mínimo R$ 2,00, a mesma regra da
fila). Até a resposta pesa só o gasto, em todo lugar (hoje, semana passada, fechamento, o que passa adiante). Vale também para a **conta do mês** criada depois do gasto dela
(BIA-1: nome, valor e dia pela regra de quando o gasto chega; do gasto pesa só o que passa da conta) e para o **lançamento feito à mão** do mesmo valor,
até 3 dias (BIA-2: pesa o que o dono lançou), ou de valor próximo, a até 5% ou R$ 2 do valor do banco e até 5 dias, se não parece uma conta (DECISAO-2: pesa o do banco; o app nunca junta sozinho). Funções em `web/src/of.js`:

- `jaEntrou(estado)` devolve as perguntas: `[{ plan | conta e ym | mao, id, entry, d, v, n, g, dif, meu? }]` = id do plano, da conta (e o mês) ou do lançamento à mão, id da transação, id do lançamento, e do
  gasto o dia, o valor, a descrição (texto de fora: passar por `esc`), o grupo e quanto passou do plano ou da conta. Uma pergunta por gasto. `meu: 1`: quem lançou foi o
  dono; `n` é a anotação dele e pode ser vazia, e `id` é o id do lançamento quando ele não tem transação.
- `responderJaEntrou(estado, pergunta, 'mesmo' | 'outro')` devolve o estado novo (gravar com `ofAdota`), ou `null` se a pergunta já não vale.
  'mesmo' liga o gasto ao plano, marca a conta como paga com o valor que veio, ou deixa só o lançamento do dono, ligado ao banco. 'outro' anota em `nb` (no
  plano, os gastos; no lançamento do banco e no item da fila, as contas e os lançamentos à mão), e os dois pesam.
- Na tela, o plano com pergunta não pode oferecer "Sim, gastei" no lugar dela: isso lança um segundo gasto.

| Semana de R$ 980,00, gasto e custo de R$ 23,70 | esperam você | "É o mesmo" | "É outro" |
|---|---|---|---|
| sobra | 956,30 | 956,30 | 932,60 |

**O que o dono lançou à mão também pergunta (KK-1).** Lançamento à mão, confirmado ou não pelo banco, com valor (5%, no mínimo R$ 2,00) e vencimento (5 dias) próximos dos de uma conta
do mês: o nome não precisa bater, a ordem de criação não importa, e vale com o banco desligado. A mesma pergunta serve para o plano da semana. "É o mesmo" não apaga o que o dono lançou:
ele fica ligado à conta (`cta`), que fica paga. Compra parcelada não entra nisso: já anda junto com a parcela em Contas.

**A conta que o banco pagou com outro valor (KK1-A, KK1-B).** Lançamento à mão parecido com a conta, com valor ou dia diferente do que o banco trouxe: é o mesmo dinheiro até o dono dizer que não. Vale o número do
banco, e o do dono não pesa. Sem o banco, de cada conta o que passa do valor dela pesa uma vez. Uma pergunta por vez: a do banco antes. Lançamento que repete outro gasto do banco fica com esse gasto.
**Corrigir depois de "É o mesmo" (KK1-C).** Mudar o valor ou o dia do lançamento muda o pagamento da conta (`contaSegue`), se foi ele que a pagou. Apagar o lançamento não desmarca a conta.
**Dois aparelhos (LEO-8, LEO-9).** Um liga e o outro apaga sem saber: o gasto do banco volta (`mesclar`), o plano reabre, e o gasto que pagou uma conta apagada volta para a fila (`semGemeos`, da semana de hoje em diante).
Quem apagou um lançamento já ligado marca em `del` também o do banco, e ele não volta. A mesma conta ligada a um lançamento em cada aparelho pesa uma vez e pergunta. Testes: `origens.test.js` e `aparelhos-kk1.test.js`.

| Conta de 189 | esperam você | "É o mesmo" | "É outro" |
|---|---|---|---|
| à mão 190 + banco 189,90, já pago | 986,70 | 986,70 | 796,70 |
| à mão 196 + banco 196, conta criada depois | 980 | 984,67 | 788,67 |
| à mão em cada aparelho, os dois ligados à conta | 987 | 987 | 798 |

**Tabela das combinações.** Renda 4.650 (semana de 1.050); cada origem vale 189; a conta é criada em 13/01 e tira 63 por semana. Provada nas duas ordens de chegada, com o banco ligado e
desligado, em `web/src/origens.test.js`; as mesmas combinações estão em `scripts/sorteio-semanas.mjs`. Custo do Aranda e plano livre dão o mesmo.

| Par | esperam você | "É o mesmo" | "É outro" |
|---|---|---|---|
| conta + banco, à mão ou à mão confirmado | 987 | 987 | 798 |
| plano ou custo do Aranda + banco, à mão ou à mão confirmado | 861 | 861 | 672 |
| banco + à mão | 861 | 861 | 672 |
| entrada extra do banco + entrada extra à mão | 1.239 | 1.239 | 1.428 |
| dois do banco (inclusive um já confirmado); dois à mão; à mão + à mão confirmado; dois planos ou custos | 672, sem pergunta: são dois | | |
| plano ou custo + conta, sem gasto nenhum | 798, sem pergunta: contam os dois | | |
| duas contas | 924, sem pergunta | | |
| entrada extra + gasto ou plano | 1.050, sem pergunta (1.050 + 189 - 189) | | |
| entrada extra + conta | 1.176, sem pergunta | | |
| duas entradas extras do banco, ou duas à mão | 1.428, sem pergunta | | |
| banco + à mão + conta, os três do mesmo dinheiro | 987 | 987 | |

**Invariantes com teste:** cada transação termina em exatamente um destino; rodar duas vezes a mesma busca não muda
nada; entrou + casou + fixas + renda + não-gasto + estornos + fila + ignorado + espera = recebido, no centavo;
transferência entre contas próprias não muda o livre da semana; `decidir` e `aplicar` não alteram o estado recebido.

### Semana que já passou não muda sozinha (D4, ordem OF-R4)

O valor pago da fixa entra na conta do **mês**, e o valor de cada semana é o livre do mês repartido pelos dias. Sem
cuidado, pagar uma fixa acima do normal no dia 20 baixava também o valor das semanas que **já passaram, inclusive
fechadas** (renda R$ 3.000,00; fixa de R$ 1.200,00 paga a R$ 1.260,00 em 20/01/2027: a semana de 04/01 ia de R$ 406,45
a R$ 392,90). **Decisão da Claudia (22/12/2026), construída:** a diferença cai só nas semanas ainda abertas do mês.

- A fixa guarda, além do valor pago (`pv`), o dia em que o pagamento **chegou** (`pf`, por mês). A diferença para o
  valor normal conta do começo da semana desse dia até o fim do mês (`paidFrom`, `weekAllow`, em `web/src/logic.js`).
  No exemplo: as semanas de 04/01 e 11/01 seguem R$ 406,45; os R$ 60,00 caem nos 14 dias de 18 a 31/01 e as semanas de
  18/01 e 25/01 passam a R$ 376,45. O livre do mês continua R$ 1.740,00 (17 dias x 58,0645 + 14 dias x 53,7788).
- Vale o dia em que chegou, não o dia do pagamento: pago no domingo 24/01 e chegando na segunda 25/01, a semana de 18
  a 24 fica em R$ 406,45 e os R$ 60,00 caem todos em 25 a 31/01 (R$ 346,45).
- A tela diz de quanto para quanto, no cartão da semana que mudou: "Aluguel veio R$ 60,00 acima do normal. Valor da
  semana: de R$ 406,45 para R$ 376,45." (`weekInfo().moved`).
- **Mês sem semana aberta** (o pagamento de janeiro chega com a semana de hoje já em fevereiro): não entra sozinho. Vai
  para a fila com o motivo `fixa_fechada`, que não pesa no Livre; a pergunta mostra o efeito antes ("Marcar como paga
  muda o valor da semana de 25 a 31 jan: de X para Y") e, se o dono confirma, a diferença cai da semana do pagamento
  (ou da última semana do mês) em diante. A pergunta `fixa_valor` ganhou o mesmo aviso nesse caso.
- Pagamento que chega na semana do dia 1 (ou antes) vale para o mês inteiro, como antes. Dado antigo, com `pv` e sem
  `pf`, também. O "Ritmo do mês" (`monthPace`) usa a mesma conta: o previsto até hoje não é refeito para trás.
- Desfazer devolve o que havia antes (`pf0` na anotação); marcar ou desmarcar à mão tira `pv` e `pf` do mês.

**Troca à mão e ida ao mercado (OF-R4-A1 e A2, ordem C8), pela mesma regra: valor de semana que já terminou não muda
sozinho.**

- Trocar o valor de uma conta, de uma renda ou de uma meta, pausar, apagar ou criar vale do começo da semana aberta em
  diante. Conta de R$ 1.200,00 trocada para R$ 1.260,00 em 20/01/2027, renda R$ 3.000,00: as semanas de 04/01 e 11/01
  seguem R$ 406,45, as de 18/01 e 25/01 passam a R$ 376,45, dezembro não muda, e o livre de janeiro é R$ 1.740,00.
- O item guarda o que valia antes (`was`). Duas trocas na mesma semana contam como uma; voltar ao valor de antes apaga a
  história. O que foi apagado fica na lista sem nome (`x`), e a tela que lista usa `alive`. Exceção (RAFA-9): a conta que o
  dono marcou ou lançou à mão guarda o nome em `nm` até o banco trazer o pagamento ou, no máximo, até o fim do mês seguinte.
- Conta já paga à mão, em uso, pausada, encerrada ou apagada: o gasto do banco com o nome dela (qualquer valor) ou com outro
  nome (até 5% ou R$ 2, até 5 dias do vencimento) conta uma vez e pergunta (RAFA-5b, RAFA-8). Testes: `marcada-e-banco.test.js`. Ainda não marcada, o mesmo: tabela abaixo.
- Quem grava passa por `setFixed`, `removeFixed`, `setIncome`, `setGoal` e `removeGoal` (`web/src/logic.js`). As respostas
  "o valor passa a ser este" da fila já passam. **As folhas de editar em `web/src/app.js` ainda não** (ordem C5, Duda):
  até lá, editar pela folha segue refazendo as semanas passadas.
- Ida ao mercado ainda não lançada de semana que terminou fica com o valor que tinha (`applyMarket`); a desta semana em
  diante acompanha a estimativa.
- Troca feita antes desta versão não tem história: o valor de hoje segue valendo para trás, como sempre valeu.

### A conta do mês e o nome no banco (RAFA-11 e RAFA-12)

Até a resposta, o mesmo dinheiro conta uma vez. Um teste por linha em `web/src/conta-do-mes.test.js`, com o mesmo código. "Restam" é o do mês. Sorteio: `scripts/sorteio-contas.mjs`. Tela: `scripts/conferir-conta-do-mes.cjs`.

| Código | Caso | O app faz | Restam |
|---|---|---|---|
| CM-01 | Luz 187 não marcada, chega ENEL 187, com ou sem grupo ensinado. Renda 6.200 | "É a conta Luz?" | 6.013; "É a conta" 6.013; "Casa" 5.826 (não é a Luz) |
| CM-02 | O mesmo nos dois meses seguintes, depois de "Casa" | pergunta de novo a cada mês | 6.013 |
| CM-03 | O mesmo, depois de "É a conta" | entra sozinho, pelo nome ensinado | 6.013 |
| CM-04 | Luz 187, marcada ou não, chega ENEL 230 | pergunta o grupo; "É uma conta do mês" deixa escolher a Luz e ensina o nome | 5.783 até a resposta; escolhida a Luz, 5.970; no mês seguinte já 5.970 |
| CM-05 | O mesmo, já lançado sozinho pelo grupo ensinado | o mesmo botão em "Entrou sozinho" | 5.783; escolhida a Luz, 5.970 |
| CM-06 | Plano saúde 187 e Plano celular 90, celular chega com 99: nenhuma, uma ou as duas marcadas. Seguro casa 200 e Seguro carro 300 marcadas, chega SEGURO CARRO 340 | pergunta pela conta de nome mais parecido | 5.914; 5.660 |
| CM-07 | A primeira marcada e depois mantida, pausada, encerrada ou apagada; chega a segunda com outro valor (inclui Curso violão 240 e Curso inglês 60, chega 66, renda 7.440) | o mesmo | 5.914, 5.660 e 7.134 |
| CM-08 | Academia natação 85 marcada, Academia 118 aberta, chegam ACADEMIA 124,90 e 30,90 (renda 5.600). Ginástica 124,90 aberta com os mesmos dois | "ACADEMIA" é o nome inteiro da Academia: a natação fica fora | 5.359; 5.444 |
| CM-09 | Marcada, apagada e recriada com o mesmo nome; o pagamento seguinte chega com outro nome | pergunta pela nova | 6.013 nos dois meses |
| CM-10 | O banco só diz a palavra em comum (SEGURO), com nenhuma, uma ou as duas marcadas | "Qual conta?" com as duas | uma vez; a certa, 5.796 |
| CM-11 | Paga com atraso e outro nome | valor igual no centavo, até 20 dias depois do vencimento: pergunta. Valor diferente, ou mais tarde: só o grupo, com o botão | 6.013; 5.823 |
| CM-12 | Virada: conta do dia 30, ENEL em 02/02 | pergunta pela de janeiro | 6.013 em cada mês |
| CM-13 | Conta pausada sem estar paga | pergunta o grupo: ela não tira nada do mês | 6.013 |
| CM-14 | Conta de 240 e mercado de 243, renda 7.440 (RAFA-10, aceito) | pergunta pela conta | 7.197; outro gasto, 6.957 |
| CM-15 | Pagamento a uma pessoa, no valor do Aluguel | pergunta; o nome nunca fica guardado | 5.000 |
| CM-16 | "Parcela 3 de 10" no valor da Luz | não é conta do mês: não pergunta por ela | 5.826 |

Escolhas que vão além do texto da decisão e podem mudar: os 20 dias de atraso (`ATRASO_DIAS`), e a lista do botão, que mostra de cada conta só o mês mais perto do gasto (até 40 dias depois do vencimento, ou 10 antes) e não mostra a que o banco já pagou naquele mês.

### Medição em dois meses fictícios

`node scripts/medir-of.mjs` (dados inventados em `web/src/of-demo.js`: conta, poupança e cartão; o Real começa sem
nenhuma regra ensinada; busca uma vez por dia; o dono responde a fila no mesmo dia; fevereiro usa o que janeiro
ensinou). Resultado gravado em `entregas/open-finance/backend/`:

| Mês | Recebidos | Entraram sozinhos | Pediram ação do dono | Respostas dadas |
|---|---|---|---|---|
| Janeiro/2027 (primeiro mês, nada ensinado) | 50 | 30 (60%) | 20 (40%) | 22 |
| Fevereiro/2027 (com o que janeiro ensinou) | 53 | 42 (79%) | 11 (21%) | 11 |

Janeiro, por motivo da pergunta: grupo 10, entrada 2, qual conta 2, pessoa 2, fatura 1, duplicado 1, conta minha 1, parcela 1.
Fevereiro: pessoa 3, grupo 3, entrada 2, semana fechada 1, qual conta 1, fixa com valor diferente 1 (uma pergunta a mais em cada mês com o RAFA-11). Em janeiro há 22 respostas
para 20 perguntas porque duas transações pediram uma segunda resposta (um pendente que mudou de valor e um desfazer).
**Estes números medem o conjunto inventado, não o banco do dono.** O conjunto foi escrito por quem escreveu a
regra; os casos do Léo (OF-01) ainda não passaram por ela.

---

## 7. Como o acesso vence e como se renova

São três prazos diferentes, um em cima do outro:

| Camada | Prazo | Como o Real fica sabendo | Como renova |
|---|---|---|---|
| **Client Secret** (segredo `API_KEY_PLUGGY`) | 180 dias desde a geração **[doc]**. Exceção da mesma página: segredo gerado **antes de 24/11/2026 vence em 24/11/2027**, às 00:00 UTC **[doc]** (o app usa essa regra quando `PLUGGY_CHAVE_DESDE` é anterior a 24/11/2026). Para a credencial do Passport: **[não confirmado]** | `POST /auth` responde 401 `CLIENT_SECRET_EXPIRED` **[doc]** → erro `chave_vencida`. Com `PLUGGY_CHAVE_DESDE`, o app avisa 30 dias antes | Passport → Acesso via API → gerar novo secret **[doc]**; trocar o segredo no Supabase. Não precisa publicar a função de novo (**não verifiquei** no Supabase) |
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
| 3 | Sinal e `type` em cartão; `type` e sinal em conta | gasto vira entrada, ou o contrário. Por isso: sinal e tipo que não combinam vão para a fila (`amb`, caso 2c). Se a suposição de sinal do cartão estiver errada, **toda** compra de cartão vai para a fila (muitos toques, nenhum erro de dinheiro) | primeiras transações |
| 4 | `GET /items/{id}`, `/bills`, `/investments` respondem no acesso do Passport? | sem `/items/{id}` o app não sabe a situação nem o vencimento; a função cai para "lista vazia = suspeita" | primeira chamada |
| 5 | Prazo da liberação pelo Passport (1 ano? sem prazo?) | só muda a data do aviso | campo `consentExpiresAt` |
| 6 | O Client Secret do Passport vence em 180 dias (ou em 24/11/2027, se foi gerado antes de 24/11/2026)? | aviso antecipado erra a data; o erro `chave_vencida` funciona do mesmo jeito | tela do Passport |
| 7 | `paymentData` vem preenchido? | `meu` é sempre falso e a transferência para conta não conectada vai para a fila (mais toques, nenhum erro de dinheiro) | primeiras transferências |
| 8 | Id apagado some da consulta por `ids`? | compra cancelada fica no app até o dono apagar | caso real |
| 9 | O segredo `API_KEY_PLUGGY` que o dono já criou contém o Client Secret (e não o Client ID nem uma chave temporária)? Pergunta ao dono, sem dizer o valor: ele começa com `pluggy_sk_`? Se não começa, pode ser um segredo do formato antigo (vale até 24/11/2027 **[doc]**) ou outra coisa colada no lugar | `chave_recusada` na primeira chamada, com a mensagem que diz o que conferir. A função não barra mais segredo "com cara de UUID" (OF-C07) | primeira chamada |
| 10 | Supabase: função no mesmo endereço do projeto, troca de segredo sem publicar de novo, `SUPABASE_URL` e `SUPABASE_ANON_KEY` fornecidas sozinhas, o `index.ts` e os dois `.js` empacotam no `deploy` | a função responde 503 (fecha, não abre) | o dono publica e roda o roteiro de verificação |
| 11 | `createdAtFrom` traz mesmo "o que foi registrado depois" (inclusive compra antiga entregue atrasada)? E o cursor `next`/`after` funciona como o OpenAPI descreve? | lançamento atrasado não chega; ou a leitura em partes para na primeira página | comparar uma semana com o app do banco |
| 12 | A lista de `operationType` de conta (PIX, TED, folha…) é a que a Pluggy manda? | `op` vem vazio: estorno e rendimento passam a depender só da descrição; mais perguntas, nenhum erro de dinheiro | primeiras transações |
| 13 | O `verify_jwt` padrão da plataforma aceita a sessão do app na borda? | 401 antes de a função rodar | primeira chamada |
| 14 | A `SUPABASE_ANON_KEY` do ambiente da função serve para conferir a sessão no projeto do dono (ou as chaves antigas estão desligadas)? | a função tenta de novo com a chave que o app mandou; se nenhuma servir, `chave_do_projeto` | primeira chamada; registro da função |
| 15 | Quanto tempo leva um pedido de verdade (um pedido vira dezenas de chamadas à Pluggy: por conexão 1 + contas; por conta até 5 páginas e até 5 conferências por id) e qual é o limite de tempo da função no Supabase? | busca cortada no meio; o app repete e retoma pelo cursor | na primeira semana, ler no registro da função os campos `ms`, `contas` e `itens`; se `ms` passar de 20 000, baixar `PAGINAS` em `nucleo.js` |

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

   **Itens do guia.** A tela do Real não mostra nome técnico (ordem F3): ela diz só o número do item desta tabela.

   | Item | Nome | Valor |
   |---|---|---|
   | 1 | `API_KEY_PLUGGY` | o Client Secret (já existe: confira se é ele mesmo) |
   | 2 | `PLUGGY_CLIENT_ID` | o Client ID |
   | 3 | `PLUGGY_ITEM_IDS` | os `itemId`, separados por vírgula, sem espaço |
   | 4 | `REAL_DONO_ID` | o seu id de usuário (Authentication → Users → copiar o UID) |
   | 5 | `REAL_ORIGEM` | o endereço do site, só até o domínio |
   | 6 | `PLUGGY_CHAVE_DESDE` | o dia em que o Client Secret foi gerado no Passport, `AAAA-MM-DD` (opcional; liga o aviso de vencimento). Se o segredo já existia antes de hoje, é a data de criação dele, não a de hoje: com data anterior a 24/11/2026 o aviso usa o vencimento de 24/11/2027 **[doc]** |

   Pelo painel, o valor não passa pelo histórico do terminal. Se preferir a linha de comando, use
   `supabase secrets set --env-file <arquivo fora do repositório>` e apague o arquivo depois.
6. **Publicar a função, pelo site do Supabase** (não precisa instalar nada). Edge Functions → "Deploy a new function" → "Via
   Editor". Apague o exemplo, cole o conteúdo inteiro de `supabase/functions/pluggy.bundle.ts`, dê o nome `pluggy` (só minúsculas)
   e toque em "Deploy function". "Verify JWT" pode ficar ligado: a verificação da plataforma aceita a sessão do app. **[doc]**
   Mexeu em `supabase/functions/pluggy/`? Rode `npm run build:function` e cole de novo (um teste acusa se o arquivo ficou velho).
   Quem tem a ferramenta pode usar `supabase functions deploy pluggy`. **Não publique pelo branch `open-finance`:** a função de lá
   é antiga e não esconde CPF e CNPJ em todos os casos.
   Em 24/12/2026 o arquivo rodou no Deno, com Supabase e Pluggy de mentira. No projeto de verdade, naquele dia, a função ainda
   não existia (404): é o motivo de a tela dizer que a ligação não está pronta.
7. **Conferir.** Abra o Real → Mês e ajustes → Ajustes → Ligar o banco → "Conferir a ligação". Cada conexão deve aparecer "em dia", com
   a hora da última atualização. Escolha a data de início e toque em "Começar": o que o Real reconhece entra
   sozinho e o resto espera em Do banco. Confira o dia de alguns lançamentos contra o app do banco (dúvida 1). (A tela existe e foi
   conferida só na demonstração, com banco fictício; contra a função publicada **nunca foi testada**.)
8. **Daqui a seis meses** (o app avisa): gerar novo secret no Passport e trocar `API_KEY_PLUGGY` e
   `PLUGGY_CHAVE_DESDE`.

**O que a tela diz e o que é** (o app não mostra o termo técnico; a causa está aqui):

| A tela diz | Causa (seção 3) | O que fazer |
|---|---|---|
| "Falta completar a ligação do banco: item N da tabela do guia." | `nao_configurado`, falta o segredo do item N | criar o segredo, passo 5 |
| "Confira o item N da tabela do guia: o valor não serve." | `nao_configurado`, segredo do item N com formato errado | refazer o valor, passo 5 |
| "A ligação com o banco ainda não está pronta nesta conta." | `sem_funcao` (404) | publicar a função, passo 6 |
| "A Pluggy não aceitou as chaves de acesso." | `chave_recusada` | item 1 é o Client Secret e item 2 o Client ID, os dois do mesmo acesso |
| "A chave de acesso ao banco venceu." | `chave_vencida` | passo 8 |
| "O acesso do Real ao banco está desligado no Pluggy Passport…" | `acesso_desligado` | religar em "Acesso via API" |
| "A Pluggy não aceitou o pedido do Real…" | `ip_recusado` | tirar a restrição de IP no Passport |
| "Esta ligação não existe mais na Pluggy." | conexão `sumiu` | item 3: tirar ou trocar o `itemId` |
| "O Real não conseguiu confirmar a sua entrada para buscar o banco…" | `chave_do_projeto`: o Supabase recusou a chave pública | conferir as chaves públicas do projeto (dúvida 14) |
| "Esta conta não tem banco ligado: a ligação é de outra conta." | `nao_e_o_dono` | item 4, `REAL_DONO_ID` |
| "Algo falhou no Real, e não foi você." | `pedido_invalido`, `metodo`, `rota` | defeito do app: ver o registro da função |
| "O que veio do banco chegou com defeito e foi ignorado." | resposta fora do contrato (`formato`) | ver o registro da função |

**Para desligar tudo:** Passport → Acesso via API → revogar. **[doc]** A partir daí a função recebe
`acesso_desligado` e o Real volta a ser só manual e extrato. Os lançamentos já gravados ficam.

---

## 11. O que foi e o que não foi verificado

- **Lido:** as páginas abaixo, o OpenAPI público e os dois README do repositório `pluggyai/meu-pluggy`, em
  22/12/2026. Todas abriram. `products/loans` e `products/investments` foram só consultadas (campos no OpenAPI e
  tabela de cobertura), não lidas linha a linha.
- **Não aberto:** a lista de arquivos do repositório `meu-pluggy` pela API do GitHub (acesso negado nesta sessão);
  só os README foram lidos, pelo endereço de arquivo bruto. As telas do Passport depois do login.
- **Relido em 22/12/2026, na construção:** o OpenAPI público (`openapi/pluggy-api.json`). Dele saíram três correções
  ao contrato anterior: a consulta de lançamentos anda por cursor (não por página de 500); existe o erro
  `CLIENT_IP_NOT_ALLOWED`; `dateFrom` e `createdAtFrom` não podem ir juntos.
- **Verificado por teste automático (`npm test`, 271 testes em 22/12/2026, depois da ordem C8: todos passam, nenhum pendente):** a função inteira
  contra uma Pluggy e um Supabase **de mentira** (porta fechada sem sessão, outro usuário, falta de segredo, corpo
  hostil, resposta mínima, log sem dado, erros da Pluggy, cache da chave, cursor, conexão vencida, CORS, regra de
  data); o validador do navegador campo por campo; a tabela da seção 6 linha por linha; os invariantes de dinheiro; o
  conjunto de dois meses. Em cada bloco foram feitas mutações (tirar a trava do dono, devolver saldo, pôr o token no
  log, ler conexão vencida, casar com qualquer lançamento de mesmo valor, aceitar palpite como regra, ignorar semana
  fechada, tratar pessoa como loja, ignorar o modo observar) e em todas algum teste falhou.
- **Não testado de verdade, e não dá para testar aqui:** nenhuma chamada à API da Pluggy; nenhuma função publicada;
  nenhum segredo lido; `index.ts` nunca rodou (não há Deno nesta máquina); o empacotamento do `deploy`; a sessão real
  do Supabase. Tudo o que está marcado **[doc]** é leitura de documentação, não fato observado.
- **Construído depois, pelo front-end (conferido só na demonstração):** a tela (Bancos e "Do banco": Esperam você, Entrou
  sozinho, desfazer; refeita na ordem C5), a busca ao abrir e ao voltar ao app, a simulação em `?demo&banco` e o uso de
  `bancoNaSemana` no Livre. Roteiro: `node scripts/conferir-of.cjs <porta>`. Quem nunca ligou o banco só vê a seção
  "Ligar o banco" em Ajustes; o app não chama a função antes de a pessoa tocar em "Conferir a ligação".
- **Correções da revisão (segurança, QA e design), ordens OF-C01 a OF-C18:** os casos estão em
  `web/src/of-casos.test.js` e no fim de `supabase/functions/pluggy/pluggy.test.js`. Na tela, conferidas só na
  demonstração: `node entregas/open-finance/qa/reproduzir.cjs <porta>` (os 8 casos do QA) e
  `node scripts/conferir-of.cjs <porta>`. Registro em `entregas/open-finance/backend/correcoes/`. Medido antes e
  depois (2.500 dúvidas iguais numa busca): de 8 a 17 s para menos de 50 ms, com o estado final idêntico byte a byte.
  **Não medido:** o tamanho do documento `of` com milhares de itens na fila (cerca de 800 kB com 5.000) contra o
  limite do armazenamento do aparelho; a tela de início avisa para começar pelo mês atual.
- **Fica para decisão (não corrigido):** descrições que só diferem por um número viram uma pergunta só (é a regra de
  lembrar grupos que já existia no arquivo de extrato; mudar muda também o arquivo).
- **Não construído:** criar compra parcelada pela fila, apelido de conta.
- **Medido:** ver "Medição em dois meses fictícios", na seção 6.

### Fontes (docs.pluggy.ai, versão em inglês, 22/12/2026)

`guides/meu-pluggy-personal-use`, `authentication`, `security/credentials`, `security/connect-tokens`,
`connections/item`, `connections/item-lifecycle`, `connections/consents`, `connections/connectors-coverage`,
`open-finance/overview`, `open-finance/considerations-faq`, `open-finance/rate-limits`, `products/accounts`,
`products/real-time-balance`, `products/transactions`, `products/credit-card-bills`,
`products/credit-card-installments`, `products/investments`, `products/loans`, `developer-tools/rate-limits`,
`developer-tools/error-codes`, `integration-checklist/data-sync`, `get-started/contact` (plano gratuito e teste),
`openapi/pluggy-api.json`. Fora da documentação: `passport.pluggy.ai/api-guide` (guia do acesso pessoal) e
`github.com/pluggyai/meu-pluggy` (`README.md` e `README.pt-BR.md`).
