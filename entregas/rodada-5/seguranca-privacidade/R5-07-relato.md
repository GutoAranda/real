# R5-07, revisão do Léo (segurança e privacidade)

**Dado pessoal: não aprovo o item (b) do Manga como está.** Depois de uma saída por fora com algo por enviar, se a mesma conta entra e a conta demora a responder, o que a pessoa mexer nesse intervalo regrava o documento inteiro: num roteiro fictício a conta ficou com 1 de 11 pesos (dado de saúde) e 1 de 8 itens de compras. Antes da R5-07b o mesmo roteiro dava 11 e 8.

- **Veredito:** Aranda (a, b, c) aprovado. Manga (a) e (c) aprovados. Manga (b) volta para correção: 1 bloqueio, com teste.
- **Bloqueio (testado):** `R5-07-manga-conta-lenta.cjs`, saída em `R5-07-manga-conta-lenta-saida.txt`. Sai com 1 em `832caa2` e com 0 em `2807c74`. Pronto quando: os casos 1 e 2 de `R5-07-casos-leo.json` passam.
- **Decisão que preciso (Claudia):** (1) o prazo de 30 dias segue sendo suposição; concordo com manter 30, igual ao Real. (2) No Aranda, quando OUTRA conta entra, a fila da primeira continua no aparelho por até 30 dias (no Real e no Manga ela é descartada). Recomendo deixar como está nesta rodada e levar ao dono junto com o prazo.
- **O que fica no aparelho sem sessão (medido no meu `tres-apps.cjs`, 6 de 6):** Manga, de 418 para 313 caracteres; Aranda, de 2417 para 1089; só o que falta enviar, com o id da conta e a data, por 30 dias, com aviso neutro e botão Descartar na entrada. Sem pendência, não fica nada.
- **Não verifiquei:** conta de verdade e aparelho físico; os roteiros próprios de cada vizinho (li o resultado gravado pela Duda para `832caa2` e `39dd5e5`; rodei eu mesmo `npm test` nos dois e o `tres-apps.cjs`); os casos 3 e 4 do arquivo de casos; o mesmo cenário no Real e no Aranda (só leitura do código); se houve envio ao remoto (os dois branches não têm rastreio configurado aqui).
- **Além do pedido:** a variante "primeiro acesso" do roteiro mostrou que a mesma causa já existia antes da R5-07: aparelho novo, conta lenta, e a conta perde 10 pesos, 7 itens e as metas (caso 2). Não é regressão da Duda, mas é a mesma correção.

## O bloqueio, por inteiro

Onde: Manga, `web/src/app.js:113-119` (`initRemote`: o que está em `touched` vence o que veio da conta, documento inteiro) somado a `app.js:83` (`loadLocal` com a cópia enxuta deixa vazios na memória os documentos que não estavam pendentes).

Cenário: fica uma alteração por enviar (água de hoje). A sessão é encerrada pelo Real ou pelo Aranda. A cópia vira enxuta (124 caracteres, só o dia pendente). A mesma conta entra; a leitura da conta não chega (rede ruim). O app abre com peso, compras, cozinha e metas vazios ("As metas ainda são as padrão", "lista vazia"), sem dizer que ainda está buscando. A pessoa registra o peso do dia e um item. A rede volta: `weights` e `shop` sobem com 1 registro cada, por cima dos 10 pesos e 7 itens da conta.

Família de cenários (mesma linha de código): peso, compras, cozinha (receitas, estoque, produtos) e metas; entrada pelo formulário com rede ruim (rodado), sessão que volta por outro app com o Manga aberto sem rede (caso 3, não rodado), e primeiro acesso em aparelho novo (caso 2, rodado, já existia).

Correção sugerida: enquanto a conta não respondeu pela primeira vez nesta entrada e a cópia do aparelho não é inteira (enxuta ou ausente), o Manga não deixa alterar: mostra "Buscando seus dados" com "Tentar de novo", como o Aranda já faz no primeiro acesso. O que estava pendente segue guardado e sobe quando a conta responder. Alternativa: em `initRemote`, documento alterado que não veio da cópia é mesclado com o da conta em vez de substituí-lo. O que a primeira opção piora: depois de uma saída por fora com pendência, o Manga precisa de internet na primeira abertura (igual ao Aranda).

## Achados menores

| Onde | Cenário | Gravidade | Sugestão |
| --- | --- | --- | --- |
| Aranda, `local-db.js` `dropIdleCopies` | Outra conta entra: a fila da primeira (linhas de saúde por enviar) fica até 30 dias; no Real e no Manga é descartada. O README diz "é a mesma regra do Real" | baixa (confirmado por leitura e pelo "ok 3" gravado) | decisão do dono; acertar a frase do README |
| Manga `docs.js:128`, Aranda `local-db.js:206` | Relógio do aparelho atrasado faz a data da espera recomeçar (prazo renovado) | baixa (leitura) | aceitar; registrar no README |
| Os dois, limite já escrito nos READMEs | Sessão encerrada por um app e o outro nunca mais aberto: a cópia inteira dele fica sem prazo até a próxima abertura | média, conhecida (proposta 3 da Duda) | ordem própria: o app que encerra a sessão avisa os vizinhos |
| Manga, aviso da entrada | Texto neutro, sem dado; confere com o comportamento. No Aranda o texto não diz o que acontece se outra conta entrar | informativo | incluir a frase quando a decisão acima sair |

Conferido e sem achado: mapas lidos com chave de fora no Manga (`VIEWS`, `ACT`, `FM`, `FID` e os mapas criados sem protótipo); `decode` do Aranda; guardião dos dois só guarda HTML como página; Descartar mexe só na chave ou no prefixo do próprio app; data do aviso sai de número conferido (sem HTML de fora); diffs sem e-mail, endereço ou chave de verdade (só `a@exemplo.test`, `localhost`, `site.exemplo`); abri 2 de 2 folhas de contato (Manga `fab9523`, Aranda `d624aca`), sem dado e sem mensagem por cima.

## Evidência

```
Manga 832caa2:  npm test -> tests 30, pass 30, fail 0
Aranda 39dd5e5: npm test -> tests 133, pass 133, fail 0
node scripts/tres-apps.cjs --saida entregas/rodada-5/seguranca-privacidade
Resumo (Real 37c43ed, Aranda 39dd5e5, Manga 832caa2): 6 conferência(s), 6 passaram, 0 falharam, 86 s
node R5-07-manga-conta-lenta.cjs 4899   (832caa2)
6. conta depois: {"pesos":1,"compras":1,"receitas":2,"metas":2000}
FALHOU: a conta perdeu dado (esperado 11 pesos e 8 itens; ficou com 1 e 1)
node R5-07-manga-conta-lenta.cjs 4898   (2807c74)
ok: nada se perdeu (11 pesos, 8 itens, 2 receitas, metas)
```

## Roteiro de 5 minutos para o dono (o que só ele verifica)

1. No celular, com os três apps publicados juntos, entre no Manga e ponha o aparelho em modo avião.
2. Registre um copo de água. Tire do modo avião e, sem abrir o Manga, abra o Real e toque em Sair.
3. Abra o Manga. Esperado: tela de entrada com o aviso "Há alterações deste aparelho esperando a conta voltar... até DD/MM/AAAA" e o botão Descartar.
4. Entre com a mesma conta. Esperado: a água aparece e, em Metas e progresso, o histórico de peso está inteiro.
5. Não mexa em nada antes de os dados aparecerem (é o bloqueio acima, ainda aberto).

## Processos

Abri e encerrei dois `vite preview` (portas 4899 e 4898) e removi as duas cópias temporárias do Manga. Ficam no ar, e não são meus: pid 794 (4741, `real-theus`), pid 9209 (4742, pasta `antes`) e um `vite preview` na 4877 (`theus-r5`). Não mexi em `/home/user/real-of` nem alterei código dos vizinhos. Meus anexos ficaram em `seguranca-privacidade/`, separados de `seguranca/`, que outra revisão estava gravando na mesma hora.
