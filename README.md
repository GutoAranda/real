# Real

*Seu dinheiro, uma semana de cada vez.*

App pessoal de finanças, irmão do [Aranda](https://github.com/GutoAranda/treinos) (rotina, treino e saúde) e do
[Manga](https://github.com/GutoAranda/manga) (nutrição). Você planeja por **semana**; o Real mostra quanto está
**livre nesta semana** depois do que é fixo, do que vai para as metas e do que já está planejado.

É um site estático (Vite) publicado no **GitHub Pages**. Os dados ficam primeiro no aparelho e são sincronizados
com o **Supabase** (mesmo projeto e mesma conta do Aranda e do Manga), na tabela `real_docs`, protegida por linha.

## O método

1. A renda do mês paga primeiro o que é **fixo**: contas, assinaturas e parcelas.
2. Depois, o valor mensal das **metas**.
3. O que sobra é o **livre do mês**, repartido por dia; cada semana recebe a soma dos seus dias.
4. Na semana: `livre = valor da semana + entradas extras − gasto − reservado`.

## O que faz

- **Semana**: o livre da semana, quanto dá por dia, gasto por dia e por grupo, o que está reservado e o que
  **vence nesta semana** (marque paga ali mesmo; tocar no nome leva à conta, em Contas).
- **Planos**: atividades com custo planejado. O valor fica reservado na semana em que a atividade cai; ao marcar
  "Feito", o app pergunta quanto custou.
- **Lançar**: gasto em dois toques (valor e grupo) ou entrada extra. Com **Parcelar em N vezes**, só a primeira
  parcela sai da semana; as outras entram em Contas. Se o gasto parece ser uma conta do mês, o Real pergunta antes,
  para não contar o mesmo dinheiro duas vezes.
- **Desfazer**: apagar lançamento, conta, meta ou grupo pede confirmação na própria folha e pode ser desfeito.
- **Cópia de segurança** (em Mês e ajustes → Ajustes): exportar tudo num arquivo, restaurar de um arquivo (com confirmação)
  e baixar os lançamentos em CSV.
- **Extrato**: importa CSV ou OFX do banco para conferir o que faltou. O arquivo é lido no aparelho; só o que você
  confirma vira lançamento, e o que parece já lançado vem desmarcado. O grupo escolhido é lembrado.
- **Contas** (nos dados, `fixed`; no endereço, `#fixas`): contas, assinaturas e parcelas (parcela N de M, quando termina, quanto falta),
  com "paga" por mês. Tocar na conta abre "Lembrar no Aranda" (cria a tarefa "Pagar X") e "Editar".
- **Metas**: valor e prazo, ou valor por mês; quanto guardar e quando chega. Com prazo, a parcela do mês é o que
  falta dividido pelos meses até lá, arredondada para cima no centavo (R$ 1.000,00 em 3 meses = R$ 333,34), e a
  previsão é o próprio prazo: nunca passa dele. Com valor por mês, o mês atual conta na previsão só enquanto a
  parcela dele não foi guardada: se você já guardou a parcela deste mês, a contagem do que falta começa no mês que
  vem. A parcela do mês é decidida com o que havia guardado no começo dele e não muda mais dentro do mês: guardar,
  retirar ou mandar a sobra de uma semana para a meta não mexe no livre do mês nem no valor da semana, e a folha
  "Guardar" sugere só o que ainda falta da parcela (vazia quando ela já foi guardada). Trocar o "Já guardado" na
  folha "Editar meta" vale como um Guardar ou Retirar da diferença, feito no dia: fica no histórico da meta e também
  não mexe no livre (`goalSetSaved`). Meta nova criada já com valor guardado não deixa linha: é o ponto de partida.
  Quando o mês vira, a parcela é refeita com o guardado de verdade (`goalMonthly`, `goalMonthRest` e `goalEta`, em `web/src/logic.js`; prova em
  `web/src/rodada5.test.js`). A semana que atravessa a virada do mês guarda o valor com que começou (ordem OF-R4):
  até o último dia a conta supõe a parcela guardada inteira, e os dias do mês novo que pertencem a essa semana seguem
  com essa conta; a diferença para o guardado de verdade cai nas semanas seguintes do mês novo (exemplo fictício: sobram
  R$ 3.349,60, meta de R$ 2.500,00 com R$ 350,00 até mai/27, nada guardado em dezembro: a semana de 28/12 a 03/01 mostra
  R$ 675,45 antes e depois do dia 1, e cada semana de 04/01 em diante passa de R$ 675,45 para R$ 657,53). Vale das
  viradas de janeiro de 2027 em diante (`TURN_FROM`); meta criada no mês novo (`ini`) não entra nessa conta. Reabrir, num mês, o fechamento de semana feito em mês anterior
  cuja sobra foi para a meta tira o dinheiro da meta e refaz a parcela do mês atual (o mês do fechamento não muda);
  reabrir no mesmo mês do fechamento não muda nada.

## Integração

- **Aranda**: "Nova atividade com custo" cria a tarefa na Rotina do Aranda (tabela `todos`) e guarda o custo aqui.
  Tarefas abertas do Aranda aparecem em Planos para receber custo. Se a tarefa muda de data ou de nome lá, o
  planejado acompanha; concluída lá, o Real pede o valor real. "Feito" e "Não gastei" aqui concluem a tarefa lá,
  mas só depois de salvar: abrir a folha e desistir não mexe na rotina.
- **Manga**: cada data da lista de compras (documento `shop` em `manga_docs`) vira uma **ida ao mercado** com valor
  estimado: o valor típico que você definir em Planos e, enquanto não houver um definido, a mediana das suas últimas
  idas lançadas. O valor definido vale sobre o histórico até ser apagado; zero e campo vazio são recusados. As idas
  previstas que você não ajustou à mão acompanham a estimativa sempre que ela muda (ida lançada, corrigida ou
  apagada, valor definido ou apagado), não só ao salvar o campo. Quando o Manga informa quanto
  custou a compra (campo `spent` do item), o Real mostra esse valor no aviso da Semana ("Lá consta R$ ...") e já
  abre "Quanto custou?" com ele preenchido, dizendo de onde veio. Nada é lançado sozinho: você confere e salva.
  Só leitura.

## Contrato entre os três apps

Real, Aranda e Manga usam a mesma conta e o mesmo projeto Supabase. Cada app é dono dos próprios dados; no dado do
vizinho, só o que está nas tabelas abaixo. Mudou o código de um lado, muda este trecho e o
[INTEGRACAO.md](INTEGRACAO.md) no mesmo commit. O INTEGRACAO.md traz o detalhe: a função de cada linha, o que fica no
aparelho e o que ainda não foi conferido na conta de verdade.

**O que roda hoje** (código do Real, branch `inicio`):

| Quem | Tabela do vizinho | Lê | Escreve |
|---|---|---|---|
| Real | `todos` (Aranda) | `id`, `date`, `text`, `done` das tarefas dos últimos 45 dias | **Cria** linha com `text` (até 200 caracteres), `date` e `done: false`; `id`, `user_id` e `created_at` ficam por conta do banco. **Atualiza só `done` para `true`**, na linha de um `id` que ele conhece |
| Real | `manga_docs`, documento `shop` (Manga) | de cada item de `data.items[]`, só `when`, `done` e `spent` | nada |
| Real | `user_settings` (Aranda: `todo_plan`, `todo_recurring`) e as demais tabelas dos dois | nada | nada |
| Aranda | `real_docs` (Real) | nada, por enquanto | nada |
| Manga | `real_docs` (Real) | nada, por enquanto | nada |

Em `todos`, o Real **nunca** apaga linha, nunca muda `text` nem `date` de tarefa que já existe, nunca volta `done`
para `false` e não escreve em `user_id`, `id` nem `created_at`. São três os momentos em que ele escreve:

1. Planejar uma atividade com custo, com "Criar também como tarefa" marcado: cria a tarefa.
2. Em Contas, tocar na conta e em "Lembrar no Aranda": cria a tarefa "Pagar X".
3. Salvar o gasto de um planejado, tocar em "Não gastei" ou marcar a conta como paga: `done: true` na tarefa ligada.
   Desmarcar o "pago" depois não reabre a tarefa.

**O campo de valor pago do Manga** (`spent`):

- Fica no item comprado de `shop.items[]`. É um número em reais, de 0 a 9.999.999,99. Texto, negativo ou valor fora
  da faixa é ignorado.
- O Real soma os `spent` dos itens com a mesma data (`when`). Para informar o total da ida de uma vez, o Manga grava
  o total em um item e deixa os outros sem o campo.
- A soma vira sugestão, nunca lançamento. Soma zero não vira sugestão: a folha abre com a estimativa.
- Corrigido no Manga, vale o valor novo. Apagado no Manga com a ida ainda na lista, a sugestão sai. Se a data some
  da lista (lista limpa depois da compra), a última sugestão fica até você lançar ou tocar em "Não gastei".
- Depois de lançada ou marcada como "Não gastei", a ida não muda mais com o que vier do Manga.
- Do Manga, o Real guarda só `when`, `done` e `spent`. Nome do item, quantidade e categoria não ficam na memória
  nem no aparelho.

**O combinado com os vizinhos** (já existe no branch `integracao-real` do Aranda e do Manga; ainda não no `main` deles):

| Quem | O quê | Onde |
|---|---|---|
| Manga escreve no próprio `shop` | `spent` no item comprado | regras acima |
| Manga lê `real_docs` | valor reservado para a ida: documento `plan`, item com `src: "manga"` e `ref` igual à data (`when`); `v` é o reservado, `entry` preenchido quer dizer que a compra já foi lançada | só leitura |
| Aranda lê `real_docs` | custo da tarefa: documento `plan`, item com `src: "aranda"` e `ref` igual ao `id` da tarefa; `v` é o custo, `entry` = lançado, `skip: true` = "não gastei" | só leitura |
| Aranda lê `real_docs` | tarefa "Pagar X": documento `fixed`, `task["AAAA-MM"]` é o `id` da tarefa, `v` o valor, `paid["AAAA-MM"]` a data do pagamento | só leitura |

Ninguém escreve em `real_docs` além do Real: os documentos levam carimbos de sincronização (`u`, `del`, `fu`) e quem
gravar sem eles apaga dado ou traz de volta o que foi excluído. Se um vizinho precisar mandar algo para o Real, ele
grava no documento dele e o Real lê, como no `spent`.

## Cuidados com os dados

- **O que entra é conferido.** Cópia restaurada, dados da conta e cópia do aparelho passam pelo mesmo validador
  (`conferirDoc`, em `web/src/backup.js`). Na cópia, um item fora do formato recusa o arquivo inteiro; ao ler a conta
  ou o aparelho, o item ruim é deixado de lado e o app segue.
- **Valores e datas não são adivinhados.** `1,234.56`, `1e3` e data que não existe (31/02) são recusados com a
  mensagem embaixo do campo; no extrato, a linha aparece como "com problema" e não vira lançamento.
- **A cópia do aparelho é da conta que a gravou.** Sair pelo botão apaga a cópia (menos o que outra aba guardou depois do aviso) e a memória; outra conta que entrar
  no mesmo navegador não herda nada. Se a sessão for encerrada por fora (outra aba, Aranda ou Manga no mesmo endereço)
  com algo ainda por enviar, fica no aparelho só o que falta enviar, sem nada do Aranda nem do Manga, esperando a mesma
  conta voltar por até 30 dias, sem aparecer na tela de entrada (INTEGRACAO.md, seção 3). Com o Real aberto em mais
  de uma aba, cada aba guarda a própria fila de envio (`real:pend:<aba>`): a aba que fecha sem enviar não perde o
  lançamento, a próxima que abrir adota e envia; sair pelo botão apaga o que o aviso mostrou. Com sessão, do Manga ficam
  só a data da ida, se foi comprado e quanto custou.
- **Grupos lembrados do extrato** guardam uma chave curta (até 40 caracteres) e não aprendem com PIX (inclusive por
  QR Code), TED, transferência, envio, resgate ou "Pagamento Fulano" sem sinal claro de empresa, nem com descrição que
  traz CPF ou e-mail. Esquecer apaga o texto: fica só uma marca curta calculada a partir dele (um resumo de 32 bits), limpa em
  90 dias. A marca não guarda o texto, mas não é segredo: quem tem acesso à conta consegue testar descrições prováveis
  contra ela.
- **Anotação do extrato**: ao importar, o que identifica outra pessoa ou empresa na descrição vira asteriscos antes de
  ser gravado (`maskDocs`, em `web/src/extrato.js`); a pontuação fica e o tamanho do texto não muda. A lista de casos,
  com exemplos fictícios, é o teste `web/src/extrato-mascara.test.js` (roda no `npm test`).
  - **Cobre**: CPF com ponto, espaço, hífen, travessão ou barra (`123.456.789-00`, `123 456 789 00`,
    `123.456.789/00`, `123-456-789-00`, `123.456.789.00`, `123.456.789 -00`, `12345678900`); CNPJ com números, com
    pontuação ou espaço, inclusive com espaço em volta da barra e ponto no fim (`12.345.678/0001-90`,
    `12 345 678 0001 90`, `12.345.678 / 0001-90`, `12.345.678/0001.90`) ou só com hífens (`12-345-678-0001-90`); CPF e
    CNPJ com espaço dos dois lados do último hífen (`123.456.789 - 00`), só depois dele (`123.456.789- 00`) ou em volta
    de todos (`123 - 456 - 789 - 00`), se depois não vier data ou centavos; com espaços soltos ou repetidos em volta
    de qualquer separador (`123. 456. 789-00`, `12 .345 .678 /0001 -90`, `123  456  789  00`, até três de cada lado) ou
    um espaço entre todos os algarismos (`1 2 3 4 5 6 7 8 9 0 0`); CPF e CNPJ
    com zeros à esquerda (15 dígitos começando por zero, 13 começando por dois zeros); CPF que perdeu o zero da frente (10 dígitos), só em linha de transferência (PIX, TED, DOC,
    pagamento); CNPJ com letras, com a barra ou tudo junto (`12.ABC.345/01DE-35`, `12ABC34501DE35`); o que o banco já
    escondeu pela metade (`***.456.789-**`); e-mail, em qualquer linha, também com acento ou apóstrofo, cortado pelo
    banco antes do fim (`fulano.detal@exemplo`) ou com um espaço antes da arroba; telefone com DDD em linha que tem a
    palavra PIX, antes ou depois dela (`(11) 90000-0000`, `+55 11 90000-0000`, `11900000000`, `(11) 9 0000-0000`).
  - **Não cobre**: o nome que o banco escreveu (continua na anotação); telefone sem DDD ou em linha que não é PIX;
    chave PIX aleatória; CPF com vírgula, sublinhado, hífen duplo, dois-pontos, barra vertical, til ou ponto do meio;
    e-mail com espaço depois da arroba; CPF de 10 dígitos fora
    de linha de transferência; CNPJ com letras escrito com espaços, ou cujos 8 primeiros caracteres são todos letras;
    e-mail por extenso; qualquer outro dado (endereço, agência e conta, placa).
  - **Não mexe em**: valor, data (com barra, hífen ou ponto, inclusive seguida de hora), mês de referência
    (`DEZEMBRO/2026-12`), parcela (`03/10`), número de pedido que não tenha 10, 11 ou 14 dígitos, código longo (NSU).
  - **Mascara a mais, de propósito**: número solto de 11 ou 14 dígitos, de 15 começando por zero, de 13 começando por dois zeros, de 10 em linha de
    transferência, código de 14 letras e números com 6 dígitos ou mais, `palavra@palavra` e, em linha com PIX, número
    de 10 a 13 dígitos têm a mesma forma de CPF, CNPJ, e-mail ou telefone e são escondidos mesmo que sejam um número
    de pedido. Na dúvida, esconde. A lista de casos da revisão de segurança está em
    `entregas/rodada-5/seguranca-privacidade/R5-05-casos-leo.json` e roda no `npm test`.
  - Vale para o que é importado daqui em diante. Anotação gravada antes desta versão não é reescrita.
  - Linha com e-mail ou com CPF em qualquer desses formatos também não ensina grupo nem fixa reconhecida.
- **Extrato**: data fora de 5 anos para trás ou para a frente, linha sem valor ou ilegível e arquivo acima de 10 MB
  não entram, e a tela diz por quê.
- **Sem internet**, o app abre depois de uma única visita (`web/public/sw.js`).

## Dois aparelhos

Cada gravação lê o documento que está na conta, mescla **por item** e só então grava; nada é sobrescrito inteiro.
A exclusão viaja como marca (`del`), então um lançamento apagado no celular não volta pelo PC. Vale a edição mais
recente de cada item, pelo relógio do aparelho. Os carimbos (`u`, `fu`, `del`) ficam dentro do JSON de cada
documento: não há mudança de tabela. As regras estão em `mergeDoc` e `stampDoc` (`web/src/logic.js`);
`scripts/sync-dois-aparelhos.cjs` simula dois aparelhos contra um servidor de mentira.

## Configuração (uma vez)

1. **Supabase**: no SQL Editor do projeto do Aranda, rode `supabase/2026-12-21-real.sql`.
2. **GitHub Pages**: em Settings > Pages, escolha **GitHub Actions** como fonte. A cada push em `main`, o workflow
   roda os testes, gera o site e publica.

`web/.env` traz a URL e a chave **pública** do Supabase (as mesmas do Aranda). Nunca coloque a chave secreta no código.

`web/.env` também diz em que pasta do mesmo endereço fica cada app irmão: `VITE_ARANDA=/treinos/` e `VITE_MANGA=/manga/`
(o Real fica em `/real/`). É daí que saem os atalhos "Abrir o Aranda" e "Abrir o Manga" (cartão Conta e barra lateral);
o caminho não está escrito no código. Variável vazia: o atalho daquele app não aparece.

## Desenvolvimento

```bash
npm install
npm run dev
npm test
```

Abra com `?demo` no endereço para ver o app com dados fictícios, sem entrar na conta e sem salvar nada.
`?demo=vazio` mostra o primeiro uso, sem nada cadastrado.
`?demo&lento` faz o Aranda simulado demorar a responder (para conferir os botões que esperam a rede).
`?demo&pago` faz o Manga simulado trazer uma ida ao mercado já comprada, com o valor pago (para conferir a sugestão).

Conferência da interface (com o site gerado e servido em outra aba do terminal):

```bash
npm run build && npx vite preview web --port 4517
node scripts/conferir-tela.cjs 4517 --fumaca   # conferência rápida (uns 15 s): rode a cada mudança
node scripts/conferir-tela.cjs 4517            # os 23 passos, 3 ao mesmo tempo (uns 2 min); não para na primeira falha: lista todas no fim
node scripts/conferir-tela.cjs 4517 --passo 5  # só um passo (ou vários: --passo 5,9); --lista mostra o que cada um confere
                                               # o resultado fica em entregas/calmo/conferir-tela-<commit>-<modo>.json
                                               # o relógio do navegador fica fixo em 21/12/2026 (textos conferidos dependem do dia e do mês)
                                               # as regras de conta são provadas no `npm test` (web/src/conta-da-tela.test.js), não aqui
node scripts/gerar-icones.cjs         # refaz os PNG do ícone a partir de scripts/icone-app.svg
node scripts/sync-dois-aparelhos.cjs 4517      # dois aparelhos contra um servidor de mentira
node scripts/troca-de-conta.cjs 4517           # duas contas no mesmo navegador: nada de uma vai para a outra
node scripts/conferir-compra-parcelada.cjs 4517 # compra parcelada: os dois lados andam juntos
node scripts/conferir-guardar.cjs 4517          # guardar a parcela da meta não muda o livre; a folha não sugere segunda parcela
node scripts/abre-sem-rede.cjs 4517            # abre uma vez, corta a rede e recarrega
node scripts/tres-apps.cjs                     # os TRÊS apps juntos em /real/, /treinos/ e /manga/ (monta e serve sozinho; ver INTEGRACAO.md, seção 6)
                                               # roda em todo fecho de rodada e é condição para publicar
node scripts/capturar.cjs 4517 depois          # capturas das 5 telas, das folhas e da entrada, 3 tamanhos e 2 temas, em shots/
node scripts/csp-hash.cjs --gravar             # regrava os hashes da política de conteúdo (depois de mexer num script em linha do index.html)
```

O sistema visual (fontes, cores, componentes, textos) está em `DESIGN.md`; o símbolo, em `web/src/assets/`.

## Estrutura

- `web/src/logic.js`: as contas (mês, semana, fixas, vencimentos, compra parcelada, fechamento da semana, metas), o acerto
  com Aranda e Manga e a mescla entre aparelhos.
- `web/src/extrato.js`: leitura de CSV e OFX, grupo sugerido, linha já lançada e linha que paga uma fixa.
- `web/src/backup.js`: cópia de segurança (exportar, conferir e restaurar) e CSV dos lançamentos.
- `web/src/app.js`: telas, folhas e sincronização.
- `web/src/styles.css`: o sistema visual (variáveis por papel, dois temas, celular, tablet e PC).
- `supabase/`: SQL da tabela e das regras de segurança.

## Privacidade

Os lançamentos ficam na sua conta, visíveis só para você. A descrição importada do extrato pode trazer nome de quem
recebeu um PIX; ela vira a anotação do lançamento e pode ser apagada ou editada. Não coloque extratos nem dados
financeiros reais no repositório.

O Real organiza o seu dinheiro; não é consultoria financeira nem de investimentos.

## Política de conteúdo

`web/index.html` traz uma política de conteúdo (`Content-Security-Policy`): só roda script do próprio site, os dois
trechos em linha entram pelo hash, a rede só fala com o site e com o projeto Supabase (`VITE_SUPABASE_URL`), sem
objeto e sem `base`. Quem mudar um script em linha roda `node scripts/csp-hash.cjs --gravar`; o teste
`web/src/csp.test.js` falha se esquecer. Na tela, todo dado passa por `esc()` (texto e atributo) ou `int()`/`pct()`
(número) antes de entrar no HTML; `scripts/conferir-tela.cjs` (passo 8) prova isso com uma cópia fictícia maliciosa.
`frame-ancestors` não funciona em `<meta>`: para impedir o app dentro de moldura de outro site seria preciso
cabeçalho do servidor, que o GitHub Pages não deixa configurar.
