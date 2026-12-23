# Real: identidade e sistema visual

Especificação para o front-end implementar sem interpretação. A referência é o Aranda
(`treinos/web/src/styles.css`, `Brand.jsx`, `index.html`): o Real usa as mesmas fontes, os mesmos neutros,
os mesmos raios, sombras e componentes. O que é do Real: o símbolo, a cor do "reservado" e as cores dos grupos.

Os valores abaixo foram tirados do código do Aranda e conferidos contra o Real renderizado em modo
demonstração (390, 820 e 1280 px, claro e escuro). Os contrastes foram calculados (WCAG 2.1); onde o valor do
Aranda não passa, está indicado o desvio.

**Estado em 22/12/2026 (rodada 5).** Depois da diretriz abaixo, o Real ganhou um desenho próprio em quatro pontos,
já no código (`web/src/styles.css`, commit `08d1f78`) e descritos aqui como estão: tema escuro próprio (seção 6),
os papéis `--hero` do cartão do livre (seções 6 e 8), o "Lançar" dentro da barra de baixo (seção 7) e o contorno do
cartão estourado (seção 8). A tabela de contraste da seção 6 foi refeita com esses valores e conferida no app
renderizado por `scripts/revisar-design.cjs` (seção 11). Onde este documento ainda diz "como no Aranda", leia como
origem do valor, não como regra.


## Diretriz do dono (22/12/2026), vale acima do resto deste documento

O Real começou com o visual do Aranda para sair do chão. Isso deixa de ser regra. São três apps com funções diferentes, e o design de cada um deve ser o melhor para o seu propósito; eles não precisam vestir o mesmo uniforme. O que se exige dos três é que sejam muito bons e convivam bem (mesmo login, atalhos entre eles, nenhum atrapalha o outro no mesmo endereço).

Consequências:
- "Igual ao Aranda" não é mais critério de aprovação nem motivo para manter um defeito. O que estiver pior por fidelidade ao Aranda deve ser corrigido no Real.
- Um redesenho do Real pode acontecer se melhorar a experiência de uso. Quem propõe mostra o ganho concreto e o custo, com telas renderizadas; nada troca sem a aprovação do dono.
- A proposta de aproximar o Manga do visual do Aranda está cancelada.

## 1. Posicionamento, nome e assinatura

- **Em uma frase:** o Real é para quem planeja por semana: mostra quanto está livre nesta semana, depois das
  contas fixas, das metas e do que já está planejado.
- **Três mensagens** (só o que o app faz hoje):
  1. Um número por semana: o livre, e quanto dá por dia até o fim dela.
  2. O que você planeja já vem reservado: tarefas do Aranda com custo e idas ao mercado do Manga.
  3. Lance na hora e confira depois com o extrato do banco; o arquivo é lido no aparelho.
- **Nome:** "Real", sempre com inicial maiúscula, sem artigo no título ("Real") e com artigo no texto corrido
  ("o Real calcula"). Nunca "REAL", "Real App" ou "R$". Quando o valor em moeda aparece perto do nome, escreva
  "reais" por extenso para não confundir ("R$ 57,93 livres", não "57,93 Real").
- **Assinatura:** "Seu dinheiro, uma semana de cada vez." (par da assinatura do Aranda, "Corpo, mente e rotina,
  um dia de cada vez"). Usar em `manifest.webmanifest` (`description`), na tela de entrada e no README.
- **Família:** o que é comum aos três apps é o hexágono, Jost + Figtree e os neutros calcário/ardósia (hoje só
  o Aranda e, com esta especificação, o Real; o Manga usa outras fontes e cores e deve convergir numa rodada
  própria). O que distingue o Real é o símbolo da moeda em sete partes e o verde-folha escuro como cor de marca.

## 2. Símbolo e ícone

Ideia: uma moeda dividida em sete partes (os dias da semana), com uma parte em ipê (o dia de hoje, ou o que
está reservado), dentro do hexágono da família. Sem letra, sem cifrão. Substitui a moeda com "T" (resto do
nome antigo) em todo lugar: `LOGO` em `app.js`, ícone da aba Semana, `icon.svg` e os PNG.

Cores fixas do símbolo (não mudam com o tema): verde `#1F5E39`, creme `#F4EFE2`, ipê `#F2C24A`.
Contraste: creme sobre verde 6,73:1; ipê sobre verde 4,63:1.

**`web/src/assets/real-mark.svg`** (48 px ou mais; a borda creme separa o símbolo do fundo escuro):

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 1L93 25.5V74.5L50 99L7 74.5V25.5Z" fill="#F4EFE2"/><path d="M50 4L89.84 27V73L50 96L10.16 73V27Z" fill="#1F5E39"/><g fill="none" stroke-width="9" transform="rotate(-90 50 50)"><circle cx="50" cy="50" r="25" stroke="#F4EFE2" stroke-dasharray="17.44 5" stroke-dashoffset="-2.5"/><circle cx="50" cy="50" r="25" stroke="#F2C24A" stroke-dasharray="17.44 139.64" stroke-dashoffset="-2.5"/></g><circle cx="50" cy="50" r="10" fill="#F4EFE2"/></svg>
```

**`web/src/assets/real-mark-small.svg`** (abaixo de 48 px: sem borda, traço mais grosso):

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 1L93 25.5V74.5L50 99L7 74.5V25.5Z" fill="#1F5E39"/><g fill="none" stroke-width="11" transform="rotate(-90 50 50)"><circle cx="50" cy="50" r="26" stroke="#F4EFE2" stroke-dasharray="16.34 7" stroke-dashoffset="-3.5"/><circle cx="50" cy="50" r="26" stroke="#F2C24A" stroke-dasharray="16.34 147.02" stroke-dashoffset="-3.5"/></g><circle cx="50" cy="50" r="9" fill="#F4EFE2"/></svg>
```

**`web/public/icon.svg`** (favicon): o conteúdo de `real-mark-small.svg`.

**Ícone do app** (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` 180 px):
uma composição só, quadrada, sem cantos arredondados (o sistema recorta). O hexágono ocupa 76% da altura e
cabe na área segura do ícone adaptável (raio 191 de 205 permitidos). Gerar os PNG a partir deste SVG:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#F3F2EE"/><g transform="translate(256 256) scale(3.9) translate(-50 -50)"><path d="M50 1L93 25.5V74.5L50 99L7 74.5V25.5Z" fill="#1F5E39"/><g fill="none" stroke-width="9" transform="rotate(-90 50 50)"><circle cx="50" cy="50" r="25" stroke="#F4EFE2" stroke-dasharray="17.44 5" stroke-dashoffset="-2.5"/><circle cx="50" cy="50" r="25" stroke="#F2C24A" stroke-dasharray="17.44 139.64" stroke-dashoffset="-2.5"/></g><circle cx="50" cy="50" r="10" fill="#F4EFE2"/></g></svg>
```

Regras de uso: área livre em volta igual a 1/4 da largura do símbolo; não girar, não trocar as cores, não
pôr sombra, não mudar qual parte é ipê (é a primeira depois do topo, no sentido horário). O símbolo é imagem
decorativa ao lado do nome: `alt=""` e `aria-hidden="true"`.

**Nome escrito (wordmark):** "Real" em Jost 500, espaçamento 0, cor `--text`. Ao lado do símbolo: símbolo
32 px, intervalo 10 px, texto 23 px (barra lateral). No celular, só na tela Semana e na de entrada.

`manifest.webmanifest`: `background_color` e `theme_color` `#F3F2EE`; `description` com a assinatura.
`index.html`: `theme-color` `#F3F2EE`; acrescentar a tela de abertura do Aranda (mesmo CSS, com
`real-mark.svg` a 124 px, fundo `#F3F2EE` no claro e `#1B1F1D` no escuro, barra em
`linear-gradient(90deg, #F2C24A, #2F7D4F)`).

## 3. Fontes

- Títulos, nome e números: **Jost Variable** (`@fontsource-variable/jost`, já instalada).
- Texto, rótulos, botões, chips, etiquetas e navegação: **Figtree Variable** (`@fontsource-variable/figtree`).
- `--display: 'Jost Variable', 'Figtree Variable', system-ui, sans-serif`
- `--body: 'Figtree Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`
- A Jost entra sempre em peso **500** (hoje o Real usa 600 e 700: trocar). Negrito em texto é 600
  (`b, strong { font-weight: 600 }`).
- Todo número de dinheiro usa `font-variant-numeric: tabular-nums`.
- Hoje botões, chips, etiquetas e seletor usam Jost: passam para Figtree.

## 4. Escala tipográfica

Nenhum texto abaixo de 12 px. `body { font: 400 16px/1.5 var(--body) }`.

| Papel | Fonte | Tamanho / altura de linha | Peso | Espaçamento | Onde |
|---|---|---|---|---|---|
| Título de tela (`h1`) | Jost | `clamp(32px, 27.2px + 1.2vw, 40px)` / 1.06 (32 px em 390; 37 px em 820; 40 px em 1280) | 500 | -0.025em | topo de cada tela; `text-wrap: balance` |
| Linha acima do título (`.eyebrow`) | Figtree | 14 / 1.45 | 400 | 0 | cor `--muted`, 2 px abaixo |
| Título de folha | Jost | 24 / 1.2 | 500 | -0.01em | topo de folha e diálogo |
| Título de cartão (`h2`) | Jost | 20 / 1.2 | 500 | -0.005em | cartões |
| Título de seção (`.section-title`) | Jost | 19 / 1.2 | 500 | 0 | entre grupos de cartões |
| Número principal (`.hero .big`) | Jost | `clamp(48px, 40px + 2vw, 56px)` / 1 | 500 | -0.02em | "Livre nesta semana" |
| Prefixo "R$" do número principal | Jost | 0.5em / 1 | 400 | 0 | 6 px à direita, alinhado pela base. É o único uso de Jost 400 (aprovado na rodada 2). Na semana estourada o sinal vai dentro do prefixo: "− R$" |
| Número de cartão (`.stat b`, totais) | Jost | 24 / 1.1 | 500 | -0.01em | total das fixas, guardado na meta, trio do cartão principal |
| Valor em linha (`.val`) | Jost | 16 / 1.3 | 500 | 0 | valor de cada item de lista |
| Campo de valor grande (`.amt`) | Jost | 32 / 1.2 | 500 | -0.01em | valor em Lançar, Guardar, Custo real |
| Corpo | Figtree | 16 / 1.5 | 400 | 0 | texto e nome dos itens (nome do item: 16 / 1.3) |
| Apoio (`.small.muted`) | Figtree | 14 / 1.45 | 400 | 0 | segunda linha do item, explicações, avisos |
| Rótulo de campo (`label.field`) | Figtree | 14 / 1.3 | 500 | 0 | cor `--muted`; o campo em 16 / 400 |
| Botão | Figtree | 16 / 1 (pequeno: 14) | 600 | 0 | |
| Chip e seletor (`.chip`, `.seg`) | Figtree | 14 / 1.2 | 500 (seletor: 600) | 0 | |
| Etiqueta (`.tag`) | Figtree | 12 / 1.3 | 500 | 0 | Aranda, Manga, alcançada, pausada |
| Dia da semana no gráfico | Figtree | 12 / 1.2 | 600 | 0.04em, maiúsculas | "SEG" ... "DOM" |
| Número sobre a barra do dia | Jost | 12 / 1.2 | 500 | 0 | |
| Navegação no celular | Figtree | 12 / 1.2 | 600 | 0 | o Aranda usa 11,2 px; aqui 12 px, pelo piso |
| Navegação na barra lateral | Figtree | 15 / 1.2 | 600 | 0 | |
| Estado de sincronização | Figtree | 12.5 / 1.3 | 500 | 0 | rodapé da barra lateral |

**Tamanhos reduzidos (aprovados na rodada 2).** Servem para valor grande não quebrar nem cortar em 390 px:
- Número principal com mais de 9 caracteres (contando pontos, vírgula e, no estouro, o sinal e o espaço: "100.000,00"
  tem 10): classe `.big.long`, **40 px** fixos no lugar do `clamp`. O prefixo continua 0.5em (20 px).
- Trio do cartão principal: quando qualquer um dos três valores passa de 9 caracteres ("R$ 150.000" tem 10), os três
  números passam de 20 px para **16 px** (classe `.trio.tight`). Os rótulos seguem em 12 px.

## 5. Espaçamento, raios, sombras

- **Base 4 px.** Valores permitidos: 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 32, 36, 40, 64.
- Página no celular e no tablet (até 899 px): `padding: calc(20px + safe-top) 16px calc(96px + safe-bottom)`,
  `max-width: 720px`, centralizada. Os **96 px** de baixo são a barra (61) + 35 de folga: no fim da rolagem o
  último item de qualquer lista fica inteiro acima da barra (medido: sobram 35 px em 360, 390 e 820 px, nas
  cinco telas). Eram 160 px enquanto existiu o botão flutuante; sem ele, o respiro extra saiu.
  A partir de 900 px: `padding: 36px 40px 64px`, `max-width: 1180px`.
- Entre cartões e blocos (`.stack`): 16. Entre itens próximos (`.stack.tight`): 8. Em linha (`.row`): 10.
- Cartão: padding 18 (cartão principal: 22). Dentro do cartão, entre título e conteúdo: 12.
- Item de lista: `padding: 12px 2px`, intervalo 12, altura mínima 52, linha de 1 px `--border` entre itens
  (o último sem linha).
- Folha: `padding: 20px 18px calc(18px + safe-bottom)`, intervalo 14.
- **Raios:** cartão 20 (`--radius`); campo, aviso e menu 12 (`--radius-sm`); folha 24 em cima; botão, chip,
  etiqueta e seletor 999; caixa de marcar: círculo de 26; barra de progresso 5; barra do dia 7.
- **Sombras:** claro `--shadow: 0 1px 2px rgba(23,29,26,.05), 0 6px 20px rgba(23,29,26,.05)` e
  `--shadow-lg: 0 12px 40px rgba(23,29,26,.16)`; escuro `--shadow: 0 1px 2px rgba(0,0,0,.4)` e
  `--shadow-lg: 0 12px 40px rgba(0,0,0,.6)`. Superfícies se separam por tom e sombra, não por borda: os
  cartões do Real ganham `box-shadow: var(--shadow)` (hoje não têm).
- Alvo de toque mínimo 44 x 44. Foco: `outline: 2px solid var(--accent); outline-offset: 2px`. O anel precisa de
  3:1 contra o fundo em que cai (medido: de 4,05 a 5,04 no claro e de 5,60 a 8,36 no escuro sobre página, cartão,
  campo e avisos). Duas exceções, porque `--accent` some ali: sobre a mensagem rápida o anel é `--bg` (no código);
  **dentro do cartão do livre o anel é `--hero-ink`** (`.card.hero:not(.neg) :focus-visible { outline-color:
  var(--hero-ink) }`, 5,04:1). Esta segunda **ainda não está no código** (achado da revisão da rodada 5): hoje o
  anel ali dá 1,00:1 no claro e 2,53:1 no escuro.
- `@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important } }`.

## 6. Cores por papel

Toda cor do app sai das variáveis abaixo. O claro mantém os neutros de origem (calcário); **o escuro é próprio do
Real** desde a rodada 5: fundo quase preto esverdeado em vez da ardósia cinza do Aranda (`#3C4047`), com mais
distância entre fundo, cartão e campo e contraste de texto maior em todos os pares.

| Variável | Papel | Claro | Escuro |
|---|---|---|---|
| `--bg` | fundo da página e das folhas | `#F3F2EE` | `#1B1F1D` |
| `--surface` | cartões, navegação | `#FFFFFF` | `#262B28` |
| `--surface-2` | campos, chips, botão comum, trilho de barra | `#ECEAE4` | `#323834` |
| `--surface-3` | botão comum ao passar o mouse, caixa de marcar vazia | `#E2DFD7` | `#3E4540` |
| `--border` | linhas entre itens | `#DDD9D0` | `#3E4540` |
| `--field-bd` | contorno de campo e de caixa de marcar | `#85827C` | `#8C928E` |
| `--text` | texto; fundo da pílula "Lançar", do chip escolhido e da mensagem rápida | `#1F1E1C` | `#F1F2F3` |
| `--muted` | texto de apoio | `#65625C` | `#B9BEBA` |
| `--accent` | ação e progresso: botão principal, barra, marcado, anel de foco | `#2F7D4F` | `#74C995` |
| `--accent-strong` | texto verde, botão principal ao passar o mouse | `#1F5E39` | `#9DDAB4` |
| `--accent-ink` | texto sobre `--accent` | `#FFFFFF` | `#14261B` |
| `--accent-soft` | fundo de etiqueta "ok", item ativo da navegação | `#DCEFE2` | `#264334` |
| `--ok-ink` | texto sobre `--accent-soft` | `#1F5E39` | `#F1F2F3` |
| `--hero` | fundo do cartão do livre (o mesmo nos dois temas) | `#2F7D4F` | `#2F7D4F` |
| `--hero-ink` | texto, barra e legenda dentro do cartão do livre | `#FFFFFF` | `#FFFFFF` |
| `--hero-btn` | fundo do botão principal dentro do cartão do livre | `#FFFFFF` | `#FFFFFF` |
| `--hero-btn-ink` | texto desse botão | `#1F5E39` | `#1F5E39` |
| `--danger` | texto e número de estouro, apagar, contorno do cartão estourado | `#B3261E` | `#FFB4AA` |
| `--danger-soft` | fundo de aviso de erro e do cartão estourado | `#FBE3E0` | `#4D2C2B` |
| `--warn` | texto de atenção | `#B8551A` | `#F7B77C` |
| `--warn-soft` | fundo de aviso (pendências) | `#FBE7D6` | `#4A3823` |
| `--res` | reservado: barra, ponto, parte do símbolo | `#D99A06` | `#F2C24A` |
| `--res-soft` | fundo da etiqueta Manga | `#F7EBCD` | `#4A3E1C` |
| `--res-ink` | texto sobre `--res-soft` | `#855A00` | `#F1F2F3` |
| `--info` | ponto e ícone do Aranda (cobalto) | `#1F4FA8` | `#8FB0F4` |
| `--info-soft` | fundo da etiqueta Aranda e do aviso de demonstração | `#DFE7F4` | `#26344F` |
| `--info-ink` | texto sobre `--info-soft` | `#1F4FA8` | `#F1F2F3` |

**Os dois verdes do tema escuro.** No escuro a mesma tela tem o verde-folha `#2F7D4F` (cartão do livre) e o
menta `#74C995` (ações e progresso). Não são a mesma cor em dois tons por descuido: são dois papéis.
- `--hero` é **superfície**: só o fundo do cartão do livre, com texto branco. É a cor da marca e não muda com o
  tema, para o número da semana ser reconhecido de relance nos dois.
- `--accent` é **ação e progresso**: botão principal (com texto escuro `--accent-ink`), barra, caixa marcada, pílula
  do destino ativo, anel de foco. No escuro precisa ser claro para aparecer sobre o fundo.
- Nunca trocar um pelo outro: `--hero` como fundo de botão no escuro deixaria o botão principal com 2,86:1 contra
  o cartão; `--accent` como fundo do cartão do livre no escuro pediria texto escuro e tiraria a cor da marca.
- Dentro do cartão do livre não entra `--accent`: a regra `.card.hero:not(.neg) { --accent-ink: var(--hero-ink) }`
  faz tudo o que ali usava `--accent-ink` (barra, legenda, botão comum) sair branco nos dois temas.

**Grupos de gasto** (pontos e barras, nunca texto): contraste mínimo 3:1 sobre o cartão.

| Variável | Grupo padrão | Claro | Escuro |
|---|---|---|---|
| `--g1` | Mercado | `#2F7D4F` | `#74C995` |
| `--g2` | Comer fora | `#D24E2A` | `#FF9A73` |
| `--g3` | Transporte | `#1F4FA8` | `#8FB0F4` |
| `--g4` | Casa | `#7A4FC2` | `#C9A0FF` |
| `--g5` | Saúde | `#C73A68` | `#FF8FB0` |
| `--g6` | Lazer | `#A87400` | `#F2C24A` |
| `--g7` | Compras | `#0E8794` | `#5CCFDA` |
| `--g8` | Outros | `#6B7684` | `#C3C9D1` |

**Contraste conferido** (texto normal pede 4,5:1; texto grande, contorno de campo, anel de foco e elementos
gráficos, 3:1). Refeita na rodada 5 com os valores do código; calculada (WCAG 2.1) e conferida no app renderizado:
em 326 capturas (360, 390, 820 e 1280 px, claro e escuro, build `37c43ed`) nenhum texto, contorno ou texto de
exemplo ficou abaixo do limite.

| Par | Claro | Escuro |
|---|---|---|
| `--text` sobre `--bg` / `--surface` / `--surface-2` / `--surface-3` | 14,87 / 16,66 / 13,85 / 12,51 | 14,87 / 12,84 / 10,70 / 8,80 |
| `--muted` sobre `--bg` / `--surface` / `--surface-2` / `--surface-3` | 5,43 / 6,08 / 5,05 / 4,56 | 8,84 / 7,64 / 6,36 / 5,23 |
| `--hero-ink` sobre `--hero` (cartão do livre) | 5,04 | 5,04 |
| `--hero-btn-ink` sobre `--hero-btn` | 7,73 | 7,73 |
| `--accent-ink` sobre `--accent` / `--accent-strong` (botão principal, parado e com o mouse) | 5,04 / 7,73 | 7,96 / 9,92 |
| `--accent-strong` sobre `--surface` / `--bg` | 7,73 / 6,90 | 9,00 / 10,41 |
| `--accent` sobre `--surface` / `--bg` / `--surface-2` (barra, marcado, anel de foco) | 5,04 / 4,50 / 4,19 | 7,22 / 8,36 / 6,01 |
| `--bg` sobre `--text` (pílula "Lançar", chip escolhido, mensagem rápida) | 14,87 | 14,87 |
| `--ok-ink` sobre `--accent-soft` | 6,43 | 9,68 |
| `--res-ink` sobre `--res-soft` | 5,12 | 9,38 |
| `--info-ink` sobre `--info-soft` | 6,15 | 11,11 |
| `--danger` sobre `--surface` / `--bg` / `--surface-2` | 6,54 / 5,84 / 5,43 | 8,47 / 9,81 / 7,06 |
| `--danger` sobre `--danger-soft` (número e contorno do cartão estourado) | 5,34 | 7,23 |
| `--text` sobre `--danger-soft` / `--warn-soft` / `--info-soft` | 13,62 / 13,88 / 13,38 | 10,95 / 9,96 / 11,11 |
| `--warn` sobre `--surface` | 4,82 | 8,24 |
| `--field-bd` sobre `--surface-2` / `--bg` / `--surface` | 3,18 / 3,42 / 3,83 | 3,78 / 5,25 / 4,54 |
| grupos sobre `--surface` (o menor) | 4,07 | 6,64 |

Os pares mais justos hoje: no claro, texto branco no cartão do livre (5,04), `--muted` sobre campo (5,05) e a
etiqueta Manga (5,12); no escuro, texto branco no cartão do livre (5,04) e `--muted` sobre `--surface-3` (5,23).

Regras que saem da tabela:
- Texto verde é sempre `--accent-strong`. `--accent` é preenchimento, ícone, barra e anel de foco.
- `--muted` sobre `--surface-3` passa por pouco no claro (4,56): só em estado de passar o mouse, nunca como fundo
  parado de texto de apoio.
- `--res` no claro (`#D99A06`) dá 2,45 sobre branco: só em barra e ponto com rótulo de texto ao lado, nunca
  como texto nem como único sinal.
- Dentro do cartão do livre, todo texto é `--hero-ink` a 100% (a 80% de opacidade dá 3,86). A hierarquia ali vem
  do tamanho. Nenhum texto menor que 12 px ali.
- `--danger-soft` quase não se separa da página (1,09:1 no claro, 1,36:1 no escuro): por isso o cartão estourado
  tem contorno (seção 8) e não depende só do fundo.
- Cor nunca é o único sinal: entrada tem "+ " na frente; estouro tem a frase "acima do valor da semana";
  pago tem o ✓.

Tema: `color-scheme` e as duas formas do Aranda (`@media (prefers-color-scheme: dark)` com
`:root:not([data-theme="light"])`, e `:root[data-theme="dark"]`). Chave de armazenamento: `real.theme`.

## 7. Estrutura e navegação

A moldura de celular centralizada (coluna de 520 px com cantos e sombra em telas largas) sai. A página rola
no `body` (hoje rola dentro de `#scroll` com `body { overflow: hidden }`); a navegação fica fixa.

**Até 899 px (celular e tablet):**
- Barra de baixo fixa: `background: color-mix(in srgb, var(--surface) 92%, transparent)`,
  `backdrop-filter: blur(14px)`, linha de cima de 1 px `--border`, `padding-bottom: safe-bottom`.
  Conteúdo com `max-width: 560px`, centralizado, **5 colunas iguais** (`repeat(5, minmax(0, 1fr))`), `padding: 6px`.
- Cinco itens, nesta ordem: **Semana, Planos, Lançar, Fixas, Metas**. Cada um: ícone de 22 px dentro de uma
  pílula de 52 x 30 (raio 999) e, 3 px abaixo, o rótulo (Figtree 600 12 px, uma linha). Altura mínima 48.
- Destino inativo: `--muted`. Ativo: rótulo `--text`, pílula `--accent-soft`, ícone `--accent-strong`,
  `aria-current="page"`.
- **Lançar fica no meio da barra** (rodada 5; antes era um botão flutuante sobre o conteúdo). Não é destino, é
  ação: pílula `background: var(--text); color: var(--bg)` com o sinal "+" (Figtree 500 22 px) e rótulo "Lançar"
  em `--text`. Nunca recebe `aria-current`. Abre a folha "Lançar" em qualquer tela, inclusive em "Mês e ajustes".
  Não existe mais `.fab` nem `--shadow-fab`.
- Por que na barra: o flutuante ficava sobre o conteúdo durante a rolagem e pedia 160 px de respiro no fim da
  página; na barra, nada fica por baixo e o respiro caiu para 96 px.
- Largura: em 360 px cada coluna tem 69,6 px e o rótulo mais largo 43,7 px; em 320 px também cabe em uma linha
  (medido pelo front-end no R5-06). Abaixo de 320 px não foi conferido.
- O "Lançar" da barra ocupa o mesmo ponto da tela em que fica o "Salvar" da folha recém-aberta no celular: por
  isso existe a guarda de toque duplo na folha (decisão de tempo: gerente de projeto).
- "Mês e ajustes" continua no botão de ícone à direita do título (ícone de controles).
- **Símbolo no tema escuro:** o hexágono verde `#1F5E39` sobre `--bg` escuro `#1B1F1D` dá 2,16:1 e some. No
  tema escuro, o símbolo de 28 px (cabeçalho da Semana no celular) e o de 32 px (barra lateral) usam
  `real-mark.svg`, com a borda creme, e não o `real-mark-small.svg`. No claro, abaixo de 48 px, segue o pequeno
  sem borda. Implementação: os dois SVG vão no HTML (`.mark.lt` e `.mark.dk`) e o CSS mostra um só por tema;
  vale para o tema escolhido à mão e para o automático. O favicon não muda.
- No tablet (820), o conteúdo fica em uma coluna de 720 px; as grades `.grid` (ver telas) já dão duas colunas.

**A partir de 900 px (PC):**
- Barra lateral fixa à esquerda, 248 px (`--side`), `background: var(--bg)`, "Lançar" depois de Metas (C3-T5), linha à direita de 1 px
  `--border`, `padding: 26px 16px 20px`, em coluna.
- De cima para baixo: marca (símbolo 32 + "Real" 23 px, `padding: 0 12px 22px`); botão "+ Lançar" em largura
  total (altura 44), como **pílula escura** (`background: var(--text); color: var(--bg)`, sem sombra; ao passar o
  mouse `opacity: .88`), o mesmo par da pílula da barra de baixo: o verde fica só para a ação principal da tela
  (decisão da rodada 2: antes havia dois botões verdes no PC). 16 px abaixo dele os quatro destinos; no rodapé
  (`margin-top: auto`), "Mês e ajustes" como destino e, abaixo, o estado da sincronização.
- Destino: linha com ícone 22 + rótulo 15 px, `padding: 11px 14px`, intervalo 12, raio 14. Passar o mouse:
  `--surface-2`. Ativo: `background: var(--accent-soft); color: var(--ok-ink)` (no claro é o mesmo verde
  `#1F5E39`, 6,43:1; no escuro `--accent-strong` dava 4,29:1 e passa a `#F1F2F3`, 5,97:1).
- A barra de baixo não aparece (o Lançar está na barra lateral).
- Conteúdo com `padding-left: 248px` e grades de duas colunas (`.cols`: `1.25fr 1fr`, intervalo 16).

**Ícones:** traço, `fill: none; stroke: currentColor; stroke-width: 1.6` (navegação) ou `1.8` (botões de
ícone); pontas e junções arredondadas; `viewBox="0 0 24 24"`.
- Semana (substitui a moeda com "T"): `<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14.5h9"/>`
- Planos (substitui o calendário com ✓, parecido demais com o de Semana): `<path d="M4 7l2 2 3-3.5M4 15.5l2 2 3-3.5M13 7.5h7M13 16h7"/>`
- Fixas (recibo), Metas (alvo), controles, setas, fechar e "+" ficam como estão, com o traço acima.

**Cabeçalho de tela (`.page-head`):** linha com o bloco de título à esquerda (eyebrow + `h1`) e as ações à
direita, alinhadas pela base, intervalo 12. Botão de ícone: 40 x 40, círculo, fundo transparente, cor
`--muted`; ao passar o mouse `--surface-2` e `--text`.
- **Uma linha só até 899 px (`.page-head.one`):** título e ações na mesma linha, sem quebra; abaixo de 390 px o
  `h1` desce de 32 para 26 px; abaixo de 360 px a linha pode quebrar. Hoje só Fixas usa. **A Semana também deve
  usar** (achado da rodada 5, ainda não está no código): em 360 px o título "21 a 27 dez" e os três botões de ícone
  quebram em duas linhas e a tela perde cerca de 50 px antes do cartão do livre; em 390 px cabem em uma.

## 8. Componentes

**Cartão (`.card`):** `background: var(--surface); border-radius: 20px; padding: 18px; box-shadow:
var(--shadow)`. Variante `.flat`: `--surface-2`, sem sombra (cartão dentro de folha ou de outro cartão).
Linha de título (`.card-title`): título à esquerda, ação ou total à direita, intervalo 10.

**Cartão principal (`.card.hero`):** `background: var(--hero); color: var(--hero-ink); padding: 22px`,
intervalo interno 14. O fundo é o verde-folha `#2F7D4F` com texto branco **nos dois temas** (ver "Os dois verdes do
tema escuro", seção 6). Conteúdo, de cima para baixo: rótulo (14 px), número principal, frase de apoio (16 px),
barra, trio de números.
- Barra: altura 10, raio 5, trilho `color-mix(in srgb, var(--hero-ink) 22%, transparent)`. Dois trechos
  separados por 2 px: **gasto** em `--hero-ink` sólido; **reservado** em listras diagonais
  `repeating-linear-gradient(135deg, var(--hero-ink) 0 3px, transparent 3px 6px)`. O que sobra do trilho é
  o livre. A diferença entre os trechos é de textura, não de cor (o dourado sobre o verde dava 2,06:1). No código
  esses valores chegam por `--accent-ink`, que o cartão redefine para `--hero-ink`.
- Trio (Valor da semana, Gasto, Reservado): rótulo 12 px com o quadradinho da legenda (10 x 10, raio 3, com o
  mesmo preenchimento do trecho); número em Jost 500 20 px.
- Trecho da barra com valor maior que zero tem `min-width: 4px` (um gasto pequeno não some); com valor zero o
  trecho não é desenhado.
- **Estourado** (livre negativo), classe `.hero.neg`: `background: var(--danger-soft); color: var(--text)` e
  **contorno por dentro** `box-shadow: inset 0 0 0 1.5px var(--danger), var(--shadow)` (rodada 5). O contorno é o
  que separa o cartão da página: o fundo sozinho dá 1,09:1 no claro e 1,36:1 no escuro contra `--bg`; o contorno dá
  5,34:1 e 7,23:1 contra o próprio cartão. Só o número principal em `--danger`, com o sinal dentro do prefixo:
  `<small>− R$</small>242,07` (0.5em, peso 400, `--danger`). O número fica sozinho em tamanho cheio; trilho
  `color-mix(in srgb, var(--text) 16%, transparent)`, trechos em `--text`. O estouro continua dito em texto
  ("acima do valor da semana"); o contorno não é o único sinal.
- Botões dentro do cartão verde: comum `background: color-mix(in srgb, var(--hero-ink) 18%, transparent);
  color: inherit`; principal `background: var(--hero-btn); color: var(--hero-btn-ink)` (branco com verde-escuro,
  7,73:1, igual nos dois temas).
- Foco dentro do cartão verde: anel `--hero-ink` (ver seção 5; ainda não está no código).

**Botões (`.btn`):** altura mínima 44, `padding: 10px 18px`, raio 999, Figtree 600 16 px, intervalo 6, sem
borda.
- Comum: `--surface-2`; ao passar o mouse `--surface-3`.
- Principal (`.primary`): `--accent` com `--accent-ink`; ao passar o mouse `--accent-strong` (no escuro o
  texto continua `--accent-ink`). Um por tela ou folha. No escuro é menta `#74C995` com texto `#14261B`
  (7,96:1) e, com o mouse, `#9DDAB4` (9,92:1): o "Salvar" das folhas é este botão.
- Discreto (`.ghost`): transparente; ao passar o mouse `--surface-2`. Sai o contorno de 1,5 px de hoje.
- Perigo (`.danger`): comum com texto `--danger`. Apagar nunca é o botão principal.
- Pequeno (`.sm`): altura mínima 36, `padding: 6px 14px`, 14 px. Para "Feito", "Guardar", "Definir custo"
  dentro de listas; a área de toque sobe para 44 com `::after { inset: -4px 0 }`.
- Largura total (`.block`) no botão final das folhas.
- **Lançar é sempre a pílula de `--text` com `--bg`** (escura no tema claro, clara no escuro), no meio da barra
  de baixo até 899 px e na barra lateral a partir de 900 px. Nunca verde, nunca `.primary`.
- Botão que espera a rede ("+ Tarefa", "Salvar" de um plano que cria tarefa no Aranda): fica desativado e com
  `aria-busy="true"` até a resposta; o rótulo não muda.
- Desativado: `opacity: .45`; o principal desativado é sólido: `--surface-3` com texto `--muted`.
- Hoje o botão padrão é azul-noite `#1D2A3A` com Jost: passa a ser o comum cinza, e só a ação principal fica
  verde.

**Campos:** `background: var(--surface-2); border: 1px solid var(--field-bd); border-radius: 12px;
padding: 10px 12px; min-height: 48px; font-size: 16px` (16 px evita o zoom do iPhone). Foco:
`border: 1.5px solid var(--accent); background: var(--surface); outline: none`. Erro:
`border-color: var(--danger)` e, 6 px abaixo, a mensagem em 14 px `--danger` com `role="alert"`. Texto de
exemplo em `--muted`. Rótulo em cima (`label.field`, intervalo 6). Dois campos lado a lado: grade de 2
colunas, intervalo 10; abaixo de 360 px, uma coluna. Data, mês e listas com a mesma altura (`appearance:
none`, texto à esquerda; lista com a seta do Aranda). Campo de valor grande: centralizado, 32 px, altura 64.

**Chips (`.chip`):** `--surface-2`, raio 999, `padding: 7px 14px`, altura mínima 38 (44 de área de toque),
14 px / 500, cor `--muted`. Escolhido: `background: var(--text); color: var(--bg)`. Com ponto de grupo:
10 x 10, raio 3, 6 px antes do texto. Dentro de folha (fundo `--bg`) o chip continua `--surface-2`.

**Seletor de duas opções (`.seg`):** trilho `--surface-2`, raio 999, `padding: 4px`; opção 14 px / 600,
`padding: 8px 16px`, cor `--muted`; escolhida (rodada 4): fundo `--text` e rótulo `--bg`, sem sombra, o mesmo
par do chip escolhido. No escuro dá 10,70:1 entre a opção e o trilho; antes a escolhida era `--surface` com sombra
(1,20:1, mais escura que o trilho), mantida só por ser igual ao Aranda. No celular as opções dividem a largura.

**Etiquetas (`.tag`):** raio 999, `padding: 2px 9px`, 12 px / 500. Neutra: `--surface-2` com `--muted`.
Aranda: `--info-soft` com `--info-ink`. Manga: `--res-soft` com `--res-ink`. Alcançada, pago: `--accent-soft`
com `--ok-ink`. A etiqueta vai na segunda linha do item, antes da data, e não ao lado do nome (hoje ela
quebra o nome em duas linhas no celular).

**Caixa de marcar (`.check`):** círculo de 26, contorno de 2 px `--field-bd`; marcada: `--accent` com ✓ em
`--accent-ink` (13 px / 700). Área de toque 44. Hoje é quadrada com raio 8: vira círculo, como no Aranda.

**Item de lista (`.list-item`):** nome (16 / 1.3) e, embaixo, apoio (14, `--muted`); à direita o valor
(`.val`) e, se houver, um botão pequeno. O valor nunca quebra linha; o nome quebra. Item marcado: nome em
`--muted`, sem risco.

**Barra de progresso (`.bar`):** altura 8, raio 5, trilho `--surface-2`; preenchimento `--accent` (fixas
pagas, ritmo dentro do previsto), `--danger` (ritmo acima), `--res` (meta: quanto já está guardado). Sempre
com o número ao lado.

**Barras do dia (`.days`):** 7 colunas, intervalo 6. Coluna: largura máxima 28, altura 64, raio 7, trilho
`--surface-2`. Preenchimento: `--accent` no dia de hoje; `color-mix(in srgb, var(--text) 55%, var(--surface))`
nos outros. Rótulo do dia em 12 px maiúsculas; hoje em `--text`, os outros em `--muted`. O dia de hoje ganha
a célula do Aranda: fundo `--surface-2`, raio 14.

**Aviso (`.banner`):** raio 12, `padding: 10px 14px`, 14 px, texto `--text`. Atenção: `--warn-soft`.
Erro: `--danger-soft`. Informação e demonstração: `--info-soft`. Com ações: os botões pequenos vão numa
segunda linha, à direita.

**Folha (`.modal`):** fundo escurecido `rgba(10,16,13,.5)`; folha com `background: var(--bg)`, raio 24 em
cima, largura total até `max-width: 640px`, `padding: 20px 18px calc(18px + safe-bottom)`, intervalo 14,
`box-shadow: var(--shadow-lg)`. Altura pelo conteúdo, até `90dvh`; a conferência do extrato usa `90dvh`
fixos. Topo: título de folha (24 px) e botão de fechar (40 x 40). O corpo rola; o botão principal fica
fora da área que rola, sempre visível. A partir de 900 px: centralizada, raio 20 nos quatro cantos, altura
até `min(82vh, 760px)`, largura 560. Fecha no botão, no fundo e com Esc; o foco entra no primeiro campo e
volta ao botão que abriu. A folha é `position: fixed` sobre a página inteira (hoje é `absolute` dentro da
coluna).

**Mensagem rápida (`.toast`):** centralizada, com a posição descrita abaixo,
`background: var(--text); color: var(--bg)`, raio 999, `padding: 12px 18px`, 16 px / 600, `max-width: 90vw`
com quebra de linha permitida, `--shadow-lg`, `role="status"`, `z-index: 60`. Fica 8 s quando traz "Desfazer".
Sai na hora quando o passo seguinte dá erro num campo (R5-06): sucesso antigo e erro novo não ficam juntos na tela.
**Posição (C3-T3):** até 899 px, 12 px acima da barra de baixo (`bottom: calc(73px + safe-bottom)`); a partir de 900 px, no pé da
coluna de conteúdo (`bottom: 24px`). Com folha aberta continua em cima, para não cobrir o botão da folha.

**Estado vazio (`.empty`):** bloco centralizado, `background: var(--surface-2)`, raio 20,
`padding: 32px 16px`; uma frase em 16 px `--text`, uma de apoio em 14 px `--muted` e, quando há o que fazer,
um botão. Dentro de um cartão que já tem título, o vazio é só a frase de apoio (14 px, `--muted`,
`padding: 12px 0`), sem bloco. **Sem botão repetido:** quando o cabeçalho da tela já tem a mesma ação (Planos:
"Planejar atividade"; Fixas: "Nova fixa"; Metas: "Nova meta"), o estado vazio fica só com as duas frases.

**Opção de escolha única em folha (`.opt`):** linha inteira clicável, `role="radio"`, altura mínima 56,
`padding: 12px 14px`, raio 12, `background: var(--surface-2)`, intervalo 12; à esquerda a caixa de marcar de 26;
título 16 / 1.3 `--text` e, embaixo, apoio 14 / 1.45 `--muted`. Escolhida: `box-shadow: inset 0 0 0 2px
var(--accent)` e a caixa preenchida. Entre opções: 8.

### Peças do banco (Open Finance, revisão OF-R3 de 22/12/2026)

Descrevem o que está construído no commit `071a81e` (capturas `shots/open-finance/depois-*`, 22 cenas x 3 tamanhos x
2 temas; medição de contraste e de sobreposição em `entregas/open-finance/frontend/conferir-of.txt`, menor contraste
5,04:1). Nenhuma peça cria cor, fonte ou raio: todas usam os tokens das seções 4 a 6.

**Linha "fora da conta" do cartão principal (`.of-l`, dentro de `.card.hero`):** abaixo do trio, coluna com intervalo
4, 14 px / 1.45, cor do cartão (`--hero-ink`). Até três frases, nesta ordem, cada uma só quando o valor é maior que
zero:
1. `A conferir R$ X: gasto que veio do banco e espera a sua resposta. Já saiu do livre.` Leva na frente o quadradinho
   da legenda `.lg.cf` (10 x 10, raio 3, **vazado**: `background: transparent; box-shadow: inset 0 0 0 2px
   var(--hero-ink)`), centrado na altura da frase. É a única das três que entra na conta do Livre.
2. `R$ X do banco esperando você aprovar, fora da conta.` Só em "só observar": o que o Real lançaria sozinho. Não
   desconta do Livre e não tem quadradinho nem trecho na barra.
3. `R$ X esperando sua resposta, fora da conta.` Saída cuja dúvida é "isto é gasto?". Não desconta, sem quadradinho.
   **Texto a trocar (achado OF-D03):** `R$ X que podem não ser gasto esperam sua resposta, fora da conta.`
- **Terceiro trecho da barra (`.hbar .cf`):** "a conferir" vem depois de gasto e reservado, separado por 2 px, vazado
  com o mesmo contorno de 2 px do quadradinho. Três texturas (sólido, listras, vazado), nenhuma cor nova. Só existe
  quando a frase 1 existe.

**Cartão "Do banco" (`#c-of`, tela Semana, logo abaixo do cartão principal):** `.card` comum.
- Título "Do banco" e, à direita, **um** botão pequeno principal (`.btn.sm.primary`): "Conferir N" com a automação
  ligada, "Ensinar o Real" em "só observar". Sem nada na fila, não há botão.
- **Resumo que abre a lista (`.of-sum`):** botão de largura total, altura mínima 44, 14 px / 1.45, `--text`, texto à
  esquerda e seta de 20 px em `--muted` à direita, que gira 90° aberta (`aria-expanded`). Três trechos separados por
  " · ": `N resolvidos sozinhos` (ou `nada novo do banco`), `N para conferir` (ou `nada para conferir`),
  `banco atualizado ontem, 18:00`. Em 390 px o terceiro trecho desce para a segunda linha. Sem lançamento novo o
  resumo fica desativado e sem seta.
- **Em "só observar"** o resumo dá lugar a um parágrafo `.lead` (14 px, `--muted`): "O Real está só observando: 35
  lançamentos chegaram do banco e nenhum entrou. Ele lançaria 20 sozinho e tem 9 perguntas para você."
- **Lista aberta (`#of-lista`):** intervalo 12; frase de apoio 14 px `--muted`; itens `.li` com nome (quebra linha),
  segunda linha com etiqueta neutra "pendente" quando houver, data curta e destino (grupo, "fixa paga", "não é gasto",
  "estorno"); valor à direita, que nunca quebra; "Desfazer" como `.btn.sm.ghost` em toda linha. No fim, "Marcar como
  visto" (`.btn.sm`). Até 60 linhas; depois, "E mais N, mais antigos."
- **Sinal do valor:** entrada de dinheiro leva `+ ` e a cor `--accent-strong` (`.val.in`); a cor nunca é o único sinal.
  **Regra a corrigir (achado OF-D01):** hoje só estorno e renda levam o `+ `; passa a levar **toda linha que é crédito
  no banco**, inclusive as marcadas "não é gasto" (rendimento, Pix recebido, pagamento recebido), como a folha da fila
  já faz.
- **Problema no banco** (autorização vencida, erro): `.banner` de atenção dentro do cartão, com o nome do banco em
  negrito e o botão pequeno "Ver em Bancos" na segunda linha, à direita. Fica entre o resumo e "Ainda vai cair".
- Última linha, sempre: "Ainda vai cair neste mês: **R$ X** (N contas e planejados)." em `.lead`.

**Etiqueta "do banco" (`.tag.bk`):** etiqueta neutra com o ícone do banco de 12 px, intervalo 4. Vai na segunda linha
do lançamento na lista geral; **não** se repete dentro do cartão "Do banco", onde tudo é do banco.
**Etiqueta de atenção (`.tag.wn`):** `--warn-soft` com `--text`, sempre com "! " na frente ("! autorização vencida",
"! sem buscar"). Estado bom: `.tag.ok` com "✓ " ("✓ em dia", "✓ automação ligada"). Modo: etiqueta neutra "só
observando".

**Folha da fila ("Ensine o Real" em "só observar", "Conferir o banco" com a automação ligada):** é a folha da
conferência do extrato (`90dvh` até 899 px; centralizada de 560 a partir de 900 px). De cima para baixo:
1. Aviso da resposta anterior, quando houver: `.banner` de informação com o que aconteceu ("1 lançado em Transporte.";
   em "só observar": "Anotado: Transporte. 4 esperam a sua aprovação; nada entrou ainda.") e "Desfazer" na segunda
   linha, à direita.
2. Contador "Pergunta N de M" (14 px, `--muted`). Não recomeça depois de uma resposta.
3. O lançamento (`.imp`): ícone do banco em 26 x 26 (`.ofi`, desenho de 18, `--muted`), descrição do banco como
   texto puro, segunda linha com data e "cartão" ou "conta", valor à direita (crédito com `+ ` e `--accent-strong`).
   Pergunta que junta vários: "N lançamentos · cartão" e, embaixo, cada data com o valor (`.of-dias`).
4. **Enunciado (`.of-q`):** Jost 500 19 px / 1.3, com quebra em qualquer ponto (descrição longa não estoura). Recebe o
   foco quando não há sugestão, **sem anel**: não é controle.
5. Apoio de uma frase (14 px, `--muted`): o que a resposta ensina, ou por que não ensina ("Pagamento a uma pessoa: o
   Real não guarda regra com nome de gente e vai perguntar de novo na próxima.").
6. Chips de grupo, com o rótulo "Grupo" ou, quando há sugestão, "Outro grupo": **o grupo sugerido sai dos chips**,
   porque já é o botão principal.
7. Rodapé fixo (`.m-foot`, fora da área que rola), intervalo 8: a sugestão como botão principal de largura total ("É
   Lazer"), depois os comuns ("Não é gasto", "Entrada extra: soma à semana", "Não contar") e, por último, "Deixar para
   depois" como discreto. Sem sugestão não há botão principal: a resposta é o chip. Rótulo longo quebra em duas linhas
   (`white-space: normal; line-height: 1.25`).
- **Primeira conferência (cinco datas):** enunciado "Estes 5 caíram no dia certo?", lista `.imp`, principal "Sim, os
  dias batem", comum "Não, algum dia está diferente". Dia errado: enunciado "A automação não foi ligada.", `.banner`
  de atenção com "O que dizer à equipe:" em negrito, e só "Fechar".
- **Aprovar o primeiro lote:** enunciado "Ao aprovar, o Real lança N assim:", lista do que entra por tipo (14 px,
  `--muted`, as parcelas somam N), "Um por um" em `.imp` com "entra em {grupo}" na segunda linha; principal "Aprovar os
  N e ligar a automação", comum "Continuar só observando".

**Cartão "Bancos" (tela Mês e ajustes, antes de "Extrato do banco"):** `.card` com "Buscar agora" (`.btn.sm`) no
título quando há banco ligado.
- Parágrafo de abertura em `.lead`: de onde vêm os lançamentos e **quem guarda o quê** (a Pluggy, empresa de fora,
  recebe e guarda o que o banco entrega, saldo e dados da conta inclusive; o Real guarda data, valor, descrição e
  identificador). **A dividir em dois parágrafos (achado OF-D04).**
- Banco: nome 16 px; segunda linha com a etiqueta de estado, "atualizado ontem, 18:00" e "2 contas e 1 cartão"; com
  problema, uma frase 14 px `--muted` dizendo o que venceu, quando, e o que fazer.
- Avisos de busca e de chave (`.banner` de atenção) ficam acima da lista de números, nunca por cima dela.
- Números em `.eq` (rótulo à esquerda, valor à direita em Jost, linha de 1 px `--border`): "Última busca", "Buscando
  desde", "Para conferir".
- Placar do mês em uma frase 14 px `--text`, números em negrito: "Neste mês o Real resolveu **30** sozinho (18 viraram
  lançamento, 12 foram só anotados: fixa paga, renda, transferência sua, estorno) e perguntou **5**." O 30 é o mesmo do
  resumo do cartão "Do banco"; o 18 é o mesmo de "Lançamentos criados pelo banco".
- Modo: etiqueta e uma frase. Botões em linha, com quebra: principal "Conferir N", comuns "Voltar para só observar" e
  "O que o Real sabe do banco".
- **Começar:** campo de data "Buscar lançamentos desde" e principal "Começar" na mesma linha; apoio `.lead` embaixo.
- **Desligado e falta configurar:** frase de estado em `--text`, lista numerada dos 4 passos (14 px), apoio; na
  demonstração, principal "Ligar o banco de exemplo"; faltando segredo, comum "Conferir de novo".

**Folha "O que o Real sabe do banco":** três parágrafos em 16 px `--text` (o que guarda, com as quatro coisas em
negrito; o que não guarda; "**Isso vale para o Real.**" seguido do que a Pluggy guarda e de que apagar aqui não apaga
lá); "Para o banco parar de enviar…" em 14 px `--muted`, **antes** dos contadores; contadores em `.eq`; "Onde fica" em
14 px `--muted`. Rodapé: principal "Fechar" e, embaixo, "Apagar o que veio do banco" como `.btn.sm.danger`, centrado.
**Contador a corrigir (achado OF-D02):** "Na fila de conferência" mostra lançamentos (7) e o cartão mostra perguntas
(5); passa a `7 lançamentos, em 5 perguntas`.

**Fixa paga acima do normal:** terceira linha do item, 14 px `--muted`: "R$ 4,90 acima do normal". Sem cor de alerta.

#### Veredito da revisão OF-R3 (Theus, sobre `071a81e`)

Abri as 3 folhas de contato (132 de 132 miniaturas) e, em tamanho cheio, claro e escuro: no celular as 22 cenas; no
tablet as cenas 03, 06, 11, 12, 13, 14, 15 e 21; no PC as cenas 03, 06, 11, 12, 13, 14, 15 e 21.

| Ordem | Veredito | O que vi |
| --- | --- | --- |
| OF-C02 | **aprovada** | Cena 03: Livre R$ 80,43 com "R$ 8,90 do banco esperando você aprovar, fora da conta." nos 3 tamanhos e 2 temas; 759 − 294 − 385 = 80, o Livre com o trio arredondado. Cena 21: 700 − 310 − 120 − 114,90 = 155,10 e 155,10 / 6 = 25,85, como na tela |
| OF-C05 | **aprovada, com um apontamento baixo (OF-D04)** | Cartão "Bancos" (cenas 01, 02, 14, 18 a 20, 22) e folha (cena 15) dizem que a Pluggy guarda, que apagar aqui não apaga lá e que o nome do Pix fica; "para o banco parar de enviar" está antes dos contadores |
| OF-C13 | **aprovada na parte pedida; sobra OF-D02** | 30 no cartão "Do banco" e 30 no placar; 18 no placar e 18 na folha; contador "Pergunta 2 de 5" não recomeça |
| OF-C14 | **aprovada na parte pedida; sobra OF-D01** | "+ " no estorno, etiqueta "do banco" sem repetição no cartão, "banco atualizado", enunciado com foco sem anel (cena 06), grupo sugerido fora dos chips (cena 12) |

| Achado | Gravidade | Onde | O que trocar | Dono |
| --- | --- | --- | --- | --- |
| OF-D01 | média | Cartão "Do banco", lista aberta (cena 11) | Crédito marcado "não é gasto" sai sem sinal: "PIX RECEBIDO… R$ 800,00" e "PIX ENVIADO… R$ 800,00" ficam iguais, e o rendimento aparece "+ R$ 3,21" na folha (cena 04) e "R$ 3,21" no cartão. Todo crédito leva `+ ` e `.val.in`. Nenhum total muda | Duda (Rafa, se o sentido não chega à lista) |
| OF-D02 | média | Folha "O que o Real sabe do banco" x cartão "Bancos" (cenas 14 e 15) | "Para conferir 5" e "Na fila de conferência 7" para a mesma fila. Trocar o valor da folha por `7 lançamentos, em 5 perguntas` | Duda |
| OF-D03 | média | Cartão principal, exemplo D6 (cena 21) | Duas frases seguidas com "espera a sua resposta" e efeitos opostos (uma saiu do Livre, a outra não). Trocar a terceira por `R$ 500,00 que podem não ser gasto esperam sua resposta, fora da conta.` | Duda |
| OF-D04 | baixa | Cartão "Bancos", parágrafo de abertura | 8 linhas em 390 px com a frase da Pluggy no meio. Quebrar em dois parágrafos; o segundo começa em "A Pluggy é uma empresa de fora:". Texto igual | Duda |

**Fora desta aprovação:** etiqueta "do banco" na lista geral de lançamentos e a tela Fixas com valor acima do normal no
tablet e no PC (só na folha de contato, em miniatura); cenas 01, 02, 04, 05, 07 a 10, 16 a 20 e 22 no tablet e no PC
(idem); estados sem cena (`atrasado`, `sumiu`, `revogado`, `semdado`, nove motivos de fila); 360 px; foco por teclado;
leitor de tela; celular de verdade; conta de verdade. Contraste e sobreposição: li o resultado gravado, não medi de novo.

## 9. Tom de voz e microtextos

Direto, em segunda pessoa ("você"), frases curtas, verbo no início dos botões. O app descreve o que está
acontecendo com o dinheiro e, poucas vezes, avisa algo que vale olhar (seção 16; aprovado pelo dono em 23/12/2026).
**O aviso** compara o dono com ele mesmo, mostra os números usados e para aí: não julga, não culpa, não diz a causa, não
faz diagnóstico e não indica investimento, banco ou produto. Quem decide é ele. Na tela o nome é "Aviso do Real"; nunca
"conselho", "alerta", "dica" ou "análise". Sem "cuidado", "você deveria", "parabéns" nem ponto de exclamação. Erro diz o que houve e o que fazer, sem culpar. Valores
sempre com "R$", espaço e duas casas (`R$ 57,93`); sem casas só no trio do cartão principal. Datas por
extenso e curtas: "hoje", "amanhã", "quarta, 23 dez", "dezembro de 2026".

| Onde | Hoje | Passa a ser |
|---|---|---|
| Descrição no manifesto | O dinheiro da semana, as contas fixas, as parcelas e as metas | Seu dinheiro, uma semana de cada vez. |
| Botão central da barra | (só o "+") | + Lançar |
| Semana, pendência | Quanto saiu de verdade? | Quanto custou? |
| Semana, cartão | Para onde foi | Por grupo |
| Semana, sem lançamentos | Nenhum lançamento nesta semana. Use o botão + para registrar. | Nada lançado nesta semana. (com o botão "Lançar") |
| Semana, sem reservado | Nada com custo planejado nesta semana. | Nada reservado nesta semana. |
| Semana, fora da semana atual | voltar para hoje (link no meio da data) | Botão pequeno "Esta semana" ao lado das setas |
| Planos, botão | Nova atividade com custo | Planejar atividade (o título da folha continua "Nova atividade com custo") |
| Planos, tarefas do Aranda | Pôr custo | Definir custo |
| Planos, sem tarefas | Todas as tarefas abertas já têm custo, ou não há tarefas. | Nenhuma tarefa aberta sem custo. |
| Planos, Aranda fora do ar | Não deu para ler as tarefas do Aranda agora. | Não foi possível ler as tarefas do Aranda agora. Elas voltam quando a conexão voltar. |
| Planos, título | Idas ao mercado do Manga | Mercado |
| Planos, texto do mercado | 2 idas previstas pela lista de compras. O valor é uma estimativa: a mediana das suas últimas idas ou o valor abaixo. | 2 idas previstas na lista de compras do Manga. O valor de cada uma é uma estimativa. |
| Fixas, botão | Nova | Nova fixa |
| Fixas, resumo | R$ 1.722,00 já pago · falta R$ 670,00 | Pago R$ 1.722,00 · falta R$ 670,00 |
| Fixas, sem itens | nenhuma conta neste mês | Nenhuma conta neste mês. |
| Metas, texto de abertura | O valor mensal de cada meta sai da renda antes do dinheiro da semana. Guardar é a primeira conta, não a sobra. | O valor mensal de cada meta sai da renda antes do dinheiro da semana. |
| Metas, linha da meta | R$ 300,00 por mês · chega em jul/27 · prazo jul/27 | R$ 300,00 por mês · chega em jul/27 (o prazo só aparece quando for diferente da chegada) |
| Mês, título da tela | Conta do mês | Mês (eyebrow: "Dezembro de 2026"); "Conta do mês" vira o título do primeiro cartão |
| Mês, ritmo | Ritmo de dez | Ritmo de dezembro |
| Mês, ritmo | R$ 1.801,38 abaixo do ritmo do calendário. | Você gastou R$ 1.801,38 a menos do que o previsto até hoje. (acima: "a mais") |
| Mês, extrato | Importe o arquivo que o banco exporta (CSV ou OFX) para conferir o que faltou lançar. O arquivo é lido neste aparelho; só o que você confirmar vira lançamento. | Confira o que faltou lançar com o arquivo do banco (CSV ou OFX). Ele é lido neste aparelho; só o que você confirmar vira lançamento. |
| Extrato, botão final | Lançar 12 linhas · R$ ... | Lançar 12 itens · R$ ... |
| Extrato, arquivo sem dados | Não encontrei lançamentos nesse arquivo. Use CSV ou OFX. | Nenhum lançamento encontrado nesse arquivo. Tente o CSV ou o OFX do banco. |
| Sem tabela no banco | Falta criar a tabela do Real no Supabase (veja o README). | O Real ainda não foi configurado nesta conta. Veja o README. |
| Aranda fora do ar ao salvar | Sem conexão com o Aranda agora: ficou só aqui no Real. | Salvo no Real. A tarefa não foi criada no Aranda: sem conexão agora. |
| Validação | Informe nome e valor. | (mensagem embaixo do campo que falta) Informe o nome. / Informe o valor. |
| Rodapé do Mês | O Real organiza o seu dinheiro; não é consultoria financeira nem de investimentos. | sem mudança |
| Fixas, acima do total (rodada 2) | (sem rótulo) | Fixas do mês |
| Fixas, linha da conta | vence dia 5 | Vence dia 5 |
| Mês, linha da renda | cai dia 5 | Cai dia 5 |
| Mês, dia em que a semana começa | dom, seg, ter… | Dom, Seg, Ter… |
| Lançar, caixa de parcelar | Parcelar em N vezes | Parcelar a compra |
| Metas, último movimento | último: R$ 500,00 em 1 dez (ao lado dos botões) | Último depósito: R$ 500,00 em 1 dez (linha de apoio acima dos botões; retirada: "Última retirada: …") |
| Metas, retirar | Use um valor negativo para registrar uma retirada. | Seletor "Guardar / Retirar" na folha e botão "Retirar" no cartão; o valor é sempre positivo |
| Itens de lista, segunda linha | Quarta, 23 dez · 3 itens na lista · Mercado | Qua, 23 dez · 3 itens (dia abreviado; o item do Manga não repete o grupo) |
| Extrato, botão final com fixas | Lançar 1 item · R$ 18,50 e marcar 1 fixa como paga | Botão: "Lançar 1 item · R$ 18,50". Acima dele, fora da rolagem, a linha de apoio: "1 fixa será marcada como paga." Só fixas: botão "Marcar 1 fixa como paga" |
| Cópia de segurança | …guarde em lugar seguro. | …guarde em lugar seguro e não envie por mensagem. |
| Valor negativo, em todo o app | -R$ 50,00 / − R$ 50,00 | sempre "− R$ 50,00" (sinal de menos tipográfico, espaço, R$) |
| Título da semana em outro ano | 28 dez a 3 jan | 28 dez a 3 jan 2027 (o ano entra quando o fim da semana não é no ano atual) |

Ficam como estão: "Livre nesta semana", "R$ 8,28 por dia até domingo.", "Valor da semana", "Gasto",
"Reservado", "Feito", "Não gastei", "Guardar", "Entrada extra", "É a mesma conta do Aranda e do Manga.",
"Demonstração com dados fictícios. Nada é salvo."

## 10. O que muda, tela a tela

Vale para todas: fundo `#F3F2EE` / `#1B1F1D`; cartões com sombra; Jost em 500; botões, chips e etiquetas em
Figtree; barra de baixo com quatro destinos e o "Lançar" no meio, ou barra lateral a partir de 900 px; página
inteira rolando; sem moldura de celular no tablet e no PC.

**Semana**
- Topo: no lugar de "moeda T + Real" em 26 px / 700 e de uma linha separada com as setas, um cabeçalho só:
  eyebrow "Esta semana" (ou "Semana passada", "Próxima semana", "Semana de 4 a 10 jan"), `h1` "21 a 27 dez",
  e à direita seta anterior, seta seguinte e controles. No celular, o símbolo (28 px) vem antes do eyebrow.
- Aviso de demonstração: de bloco azul com raio 16 para `.banner` de informação, acima do cabeçalho.
- Cartão do livre: de azul-noite com número 44 px / 600 para verde `--accent` com número 48 a 56 px / 500 e
  "R$" menor; barra com gasto sólido e reservado listrado; trio com números de 20 px.
- Gráfico dos dias: ganha o título "Gasto por dia"; barra de hoje verde (hoje é dourada); os outros dias
  deixam de usar a cor do texto pura.
- Segunda linha dos itens (rodada 3, separador refeito na rodada 4; vale para todas as listas e para as linhas de
  apoio feitas de trechos, como "Pago R$ 1.722,00 · falta R$ 670,00"): cada trecho vai num `span` com
  `white-space: nowrap`; a linha é `display: flex; flex-wrap: wrap; align-items: center; gap: 2px 14px`. A quebra só
  acontece entre dois trechos, nunca no meio de um. Trecho maior que a linha inteira é cortado com reticências.
  Frase corrida depois de etiqueta (motivo da linha do extrato) continua texto normal.
- Separador "·" por CSS (rodada 4): o "·" **não está no texto**. Do segundo trecho em diante o `span` leva a classe
  `sep`, e o CSS desenha o ponto antes dele (`.sep::before { content: "·" }`), centrado num recuo de 14 px
  (`--sep`). A linha é puxada 14 px para a esquerda (`margin-left: -14px; padding-left: 14px`) e essa faixa é cortada
  (`clip-path: inset(-2px -2px -2px 14px)`); o trecho `sep` recua os mesmos 14 px (`margin-left: -14px;
  padding-left: 14px`). No meio da linha o ponto aparece entre os dois trechos; quando o trecho começa uma linha, ele
  fica rente à margem e o ponto cai na faixa cortada. Resultado: nenhuma linha começa com "·", em qualquer largura.
  Exemplo, parcela em Fixas, em 390 px: "4 de 10 · até jun/27" na primeira linha e "faltam R$ 2.170,00" na segunda
  (antes: "4 de 10 · termina em jun/27" / "· faltam R$ 2.170,00", e três linhas no tablet e no PC). Etiqueta
  (Aranda, Manga, pago) e o trecho seguinte ficam a 6 px, sem ponto. No fechamento da semana a linha
  (`.result .bits`) é centralizada, linha por linha. Em frase corrida que usa "·" (aviso de pendência, resumo do
  extrato, botão "Lançar 2 itens · R$ 108,50") o ponto fica no texto, preso à palavra de antes por espaço que não
  quebra.
- Palavra maior que a linha (rodada 4): quebra dentro da caixa (`overflow-wrap: break-word` no `body`; título de
  cartão com `overflow-wrap: anywhere; min-width: 0`). Chip com nome maior que a linha quebra em duas linhas
  (`max-width: 100%`) em vez de sair da folha.
- Cartão do livre com valores de oito dígitos (rodada 3): até 479 px o trio vira três linhas, rótulo à esquerda e
  valor à direita, intervalo 6. Rótulo do gráfico dos dias: inteiro com separador de milhar ("12.345"); de 100 mil
  para cima, que não cabe na coluna do dia em 390 px, a forma abreviada ("120 mil", "20 mi").
- Reservado: etiqueta Aranda/Manga desce para a segunda linha; "Feito" vira botão pequeno comum (sem
  contorno); o botão "Planejar" do título vira botão pequeno discreto.
- Lançamentos e "Por grupo": mesmos itens de lista; a barra de cada grupo com altura 8.
- Pendências ("Quanto custou?"): `.banner` de atenção com os dois botões na segunda linha.
- Primeiro uso (sem renda): cartão verde com "Quanto entra por mês?" em 24 px e botão principal invertido
  (sai o botão dourado com cor fixa `#1D2A3A`); "Como funciona" vira lista numerada em 14 px.
- PC: duas colunas, em duas faixas, para a ordem do código ser a mesma do celular (leitor de tela e Tab seguem
  a tela). Faixa 1: esquerda, cartão do livre, fechamento, pendências e "Vence nesta semana"; direita, gasto por
  dia e reservado. Faixa 2: esquerda, lançamentos; direita, por grupo. Entre as faixas, 16. Tablet: uma coluna de
  720 px. Ordem no celular e no código: livre, fechamento, pendências, vence nesta semana, gasto por dia,
  reservado, lançamentos, por grupo.

**Planos**
- Cabeçalho com `h1` "Planos" e, à direita, o botão principal "Planejar atividade". O cartão só com texto
  explicativo e botão escuro de largura total sai; a explicação vira uma linha de apoio sob o título.
- Cada semana continua um cartão, com o total (24 px) à direita do título.
- PC: esquerda, as semanas; direita, "Tarefas do Aranda sem custo" e "Mercado". Tablet: uma coluna.
- "Mercado": campo e botão "Salvar" na mesma linha, os dois com 48 de altura (hoje desalinhados).
- "Mercado" (rodada 3, revisto na 4): campo vazio e zero são recusados com "Informe o valor." embaixo da linha, sem
  mensagem rápida. Ao salvar, as idas que ninguém ajustou à mão passam para o valor novo e a mensagem diz o que
  ficou: "Valor salvo. 1 ida ao mercado passou para R$ 300,00." ou, se nenhuma mudou, "Valor salvo. Cada ida ao
  mercado prevista vale R$ 300,00." Ida com valor mudado na folha deixa de acompanhar.
- "Mercado", de onde vem a estimativa (rodada 4), em apoio 14 `--muted` embaixo do campo, com o valor em 600:
  "Cada ida prevista vale R$ 300,00: é o valor que você definiu. Pelo seu histórico seria R$ 180,00." e o link
  "Apagar o valor e usar o histórico" (sem histórico: "Apagar o valor"); "Cada ida prevista vale R$ 180,00, pelo seu
  histórico de idas lançadas. Um valor definido aqui passa a valer no lugar dele."; "Sem estimativa ainda: defina um
  valor aqui, ou lance uma ida ao mercado para o Real usar o seu histórico." Apagar responde "Valor apagado. A
  estimativa volta a vir do seu histórico: R$ 180,00." e o foco vai para o campo.

**Fixas**
- Cabeçalho, a partir de 900 px: eyebrow "Fixas", `h1` "Dezembro de 2026", setas à direita e o botão principal
  "Nova fixa".
- Cabeçalho, até 899 px (rodada 3): eyebrow "Fixas · 2026" e `h1` só com o mês ("Dezembro"); setas, "Nova fixa" e
  controles na linha do título, sem quebrar (`flex-wrap: nowrap`, intervalo 8 entre título e ações, 0 entre as
  ações). Para caber, "Nova fixa" usa as medidas do botão pequeno (altura 36, `padding: 6px 12px`, 14 px, área de
  toque de 44) e continua verde. Em 390 px o cabeçalho mede 56 px (20 + 2 + 34) nos doze meses. Abaixo de 390 px o
  `h1` desce para 26 px; abaixo de 360 px a linha pode quebrar.
- Resumo: total em 24 px (hoje 28 px / 600), frase "Pago ... · falta ...", barra verde de 8. Sem nenhuma conta no mês
  (total zero) a barra não é desenhada (rodada 3).
- Caixa de marcar desativada, em qualquer lista (rodada 3): `opacity: .45; cursor: not-allowed; border-style: dashed`.
- Contas, Assinaturas, Parcelas e dívidas: caixas de marcar redondas; total do grupo em `.val`.
- Tablet e PC: os três grupos em grade (`repeat(auto-fill, minmax(300px, 1fr))`, intervalo 14); o resumo
  ocupa a largura toda.

**Metas**
- Cabeçalho com `h1` "Metas" e o botão principal "Nova meta"; o cartão de texto com botão escuro sai.
- Cartão da meta: nome (`h2`), guardado em 24 px com "de R$ 12.000,00" em apoio, barra `--res` de 8, linha de
  apoio, botão pequeno principal "Guardar" (só um botão verde por cartão).
- Tablet e PC: metas em grade de duas ou três colunas (mesma grade das Fixas), com `align-items: stretch`: os
  cartões da mesma linha têm a mesma altura e a linha de botões fica embaixo (`margin-top: auto`) (rodada 3).
- Linha de apoio do cartão (rodada 3), uma frase inteira para cada estado de `goalEta`: "R$ 500,00 por mês · chega em
  jun/27" (com "· prazo jul/27" se for diferente); "R$ 0,01 por mês. Nesse ritmo, a meta leva mais de 50 anos: aumente
  o valor por mês ou informe um prazo."; "Sem valor mensal definido: informe um prazo ou quanto guardar por mês."; "Pausada:
  não sai da renda do mês."; "Meta cumprida."
- Guardar acima do maior valor aceito: recusa embaixo do campo, "Com esse valor o guardado passaria de
  R$ 9.999.999,99, o maior valor aceito. Cabem mais R$ 9,99."; a folha continua aberta.
- Sem metas: bloco de estado vazio "Nenhuma meta ainda." / "Defina um valor e um prazo, ou quanto guardar por
  mês.", sem botão (o cabeçalho já tem "Nova meta"). O mesmo vale para Planos ("Planejar atividade").

**Mês e ajustes**
- Cabeçalho: voltar não é necessário (é destino da barra lateral no PC e botão de controles no celular);
  eyebrow com o mês, `h1` "Mês". Nesta tela, até 899 px, o botão de controles leva `aria-current="page"` e a cor
  `--text` (rodada 3): é ele o destino atual.
- "Conta do mês": linhas com 12 de padding; a linha "Livre no mês" em 600 com linha de 2 px `--text` em cima;
  valores negativos com "− " e cor `--text` (não vermelho: é conta, não erro).
- Grupos de gasto, Semana, Aparência: chips do sistema (`--surface-2`, escolhido em `--text`). Hoje os chips
  não escolhidos somem no cartão branco, sem fundo.
- Extrato: botão comum "Escolher arquivo".
- PC (rodada 3): duas colunas iguais. Esquerda, o dinheiro do mês e o extrato: Conta do mês, Ritmo, Renda, Extrato
  do banco, Grupos lembrados. Direita, os ajustes: Grupos de gasto, Semana, Aparência, Cópia de segurança, Conta. No
  celular e no tablet, uma coluna, na mesma sequência (esquerda inteira, depois direita): é a ordem do código.
- Grupo de gasto (folha): "Outros" não tem "Apagar"; no rodapé, apoio 14 `--muted`: "O grupo Outros não pode ser
  apagado: é nele que aparecem os lançamentos de grupos apagados. Dá para mudar o nome e a cor." Com um grupo só: "Este
  é o único grupo e o Real precisa de pelo menos um. Para apagar este, crie outro antes."
- Conta (rodada 3): abaixo do apoio, os atalhos para os apps irmãos, botões comuns com a seta de saída (↗) e o texto
  "Abrir o Aranda" e "Abrir o Manga"; depois, "Sair". No PC os mesmos atalhos ficam no pé da barra lateral, acima de
  "Mês e ajustes", como destinos em `--muted` / 500, separados por uma linha `--border`. A pasta de cada um vem da
  configuração de build (rodada 4: `VITE_ARANDA` e `VITE_MANGA` em `web/.env`, lidas só em `web/src/irmaos.js`; hoje
  `/treinos/` e `/manga/`, com o Real em `/real/`). Sem a variável, o atalho não é desenhado. Na demonstração os dois aparecem, mas o toque só avisa: "Na demonstração, o atalho não sai
  do Real. Na sua conta, ele abre o Manga."
- Restaurar cópia: recusa com "Nada foi alterado" uma vez só. Cópia sem configuração: antes do aviso, "Esta cópia não
  traz a renda, os grupos nem os ajustes."; o aviso diz "Restaurar troca os lançamentos, as fixas, as metas e os
  planejados que estão no Real hoje, neste aparelho e na conta, pelo conteúdo da cópia. A renda, os grupos e os ajustes
  ficam como estão hoje. Para guardar o estado atual, exporte os dados antes."
- Navegação (rodada 3): a tela segue o endereço (`#semana`, `#planos`, `#fixas`, `#metas`, `#mes`). Trocar de tela cria
  uma entrada no histórico, então o "voltar" do navegador volta para a tela anterior; com folha aberta, fecha a folha.
- Endereço trocado com folha aberta (rodada 4): se há algo digitado na folha, ela fica como está, o endereço volta para
  o da tela e aparece a mensagem "Salve ou feche esta folha antes de trocar de tela."; se a folha está sem nada
  digitado, ela fecha, a tela pedida aparece e um único "voltar" leva à tela anterior.

**Folhas** (Lançar, Nova atividade com custo, Nova fixa, Nova meta, Guardar, Renda do mês, grupo, extrato)
- Título 24 px / 500 (hoje 22 px / 600); campos com fundo `--surface-2` e contorno `--field-bd` (hoje brancos
  com contorno bege de 1,5 px); botão final "Salvar" principal verde de largura total, fora da rolagem.
- Lançar: seletor Gasto / Entrada extra como `.seg`; valor em 32 px; chips de grupo; Data e Anotação lado a
  lado. Parcelar em 2 vezes (rodada 3): "Desta semana sai só a 1ª parcela, de R$ 50,00. A outra, de R$ 50,00, entra em
  Fixas a partir de jan/27." (três ou mais: "As outras 2, de R$ 33,33, entram…").
- Renda do mês: cada renda num `.card.flat`; "Outra renda" como botão discreto.
- Apagar: botão pequeno de perigo no fim da folha, separado 8 px do Salvar, com confirmação na própria folha
  ("Apagar este lançamento?" / "Apagar" / "Cancelar").
- PC: folha centralizada de 560 px, não presa à coluna do app.

**Entrada**
- Fundo `--bg`; cartão centralizado (`max-width: 400px`, `--shadow-lg`, padding 24) com símbolo de 64 px,
  "Real" em 32 px, a assinatura em apoio, E-mail, Senha, botão principal "Entrar" de largura total e a linha
  "É a mesma conta do Aranda e do Manga.".
- Cópia à espera (rodada 4): quando há, no aparelho, alteração esperando a conta voltar, entre a assinatura e o E-mail
  vai um `.banner` de informação, neutro (não diz de quem nem o quê): "Há alterações deste aparelho esperando a conta
  voltar. Elas são enviadas quando a mesma conta entrar. Se outra conta entrar neste aparelho, elas são
  descartadas." (terceira frase do R5-06, lida e aprovada pelo design) com o botão pequeno "Descartar". O toque troca o aviso por
  um `.banner` de atenção com `role="alert"`: "Descartar apaga deste aparelho o que ainda não foi enviado para a
  conta. Não dá para desfazer.", "Cancelar" (discreto) e "Descartar" (perigo). Descartado, o aviso sai, aparece
  "Alterações descartadas deste aparelho." e o foco vai para o E-mail.

## 11. Conferência

- Capturar em 390, 820 e 1280 px, claro e escuro, com `?demo`, antes e depois. Nas capturas, abrir o
  navegador com `locale: 'pt-BR'`: sem isso os campos de data aparecem em formato americano (12/21/2026), o
  que é do navegador de teste e não do app.
- Conferir à parte: semana estourada (livre negativo), primeiro uso (sem renda), listas vazias, nome de item
  com 40 caracteres, valor de seis dígitos no cartão principal em 390 px (não pode quebrar nem cortar).
- Não há valor de cor fora das variáveis da seção 6 no CSS nem em `style=""` no `app.js`.
- **Revisão de design de ponta a ponta:** `node scripts/revisar-design.cjs <porta> [--saida pasta] [--commit hash]`
  contra um `vite preview` do build. Captura todas as telas, folhas e estados em demonstração (390, 820 e 1280 px,
  mais 360 px nas cinco telas; claro e escuro; relógio fixo), mede no app renderizado o contraste de cada texto,
  o contorno de campos e caixas, o anel de foco por fundo, o que a mensagem rápida e a barra de baixo cobrem, a
  sobra no fim da página e a rolagem lateral, e monta as folhas de contato. Não substitui abrir as folhas: o que
  está apertado, desalinhado ou quebrado em duas linhas só aparece olhando.
- Em 360 px, conferir à parte: cabeçalho de cada tela em uma linha, a barra de cinco itens e as linhas de lista
  com botão à direita (hoje a linha de "Vence nesta semana" corta a data com reticências; a regra está abaixo).
- **Linha de lista com botão, abaixo de 390 px** (achado da rodada 5, ainda não está no código): quando nome, valor
  e botão não cabem, o botão desce para uma segunda linha, alinhado à direita; a data nunca é cortada com
  reticências e o nome quebra em no máximo duas linhas.

## 12. Fechamento da semana (tela nova, rodada 2)

A conta está em `closeWeek` e `reopenWeek` (`logic.js`). A tela só mostra o resultado e grava a escolha.

**Onde aparece**
- **Na semana atual**, quando a semana passada terminou, não foi fechada e teve pelo menos um lançamento:
  `.banner` de informação (`--info-soft`), logo abaixo do cartão do livre. Texto: "A semana passada terminou com
  **R$ 87,93** de sobra." ou "A semana passada passou **R$ 42,07** do valor." Na segunda linha, à direita, um botão
  pequeno comum: "Fechar a semana".
- **Numa semana encerrada** (navegando com as setas): cartão "Fechamento", na mesma posição. Aberta: apoio "Decida
  o que fazer com a sobra desta semana." (estouro: "…com o que passou do valor nesta semana.") e botão pequeno
  comum "Fechar a semana". Fechada: apoio com o resultado ("Fechada em 21 dez. R$ 87,93 levados para a próxima
  semana." / "…R$ 87,93 guardados em Reserva de emergência." / "…Nada foi levado.") e botão pequeno discreto
  "Reabrir".
- Semana atual ou futura: nada aparece.

**Folha "Fechamento da semana"** (folha padrão da seção 8; 560 px no PC)
- Linha de apoio (14, `--muted`): o período, "Semana de 14 a 20 dez".
- Bloco do resultado: `.card.flat`, `padding: 18px`, centralizado, intervalo 4. Rótulo 14 / 1.45 `--muted`
  ("Sobrou" ou "Passou do valor da semana"); número em Jost 500 32 / 1.2, `-0.01em`, `tabular-nums` ("R$ 87,93" em
  `--text`; estouro "− R$ 42,07" em `--danger`); abaixo, 14 `--muted`: "Valor da semana R$ 679,23 · gasto R$ 591,30".
- Pergunta (rótulo 14 / 500 `--muted`): "O que fazer com a sobra?" (estouro: "O que fazer com o que passou?").
- Três opções `.opt` (`role="radiogroup"`), nenhuma marcada ao abrir (o app não escolhe pela pessoa):
  1. "Levar para a próxima semana". Apoio: "Os R$ 87,93 somam ao valor da próxima semana." (estouro: "Os R$ 42,07
     saem do valor da próxima semana.")
  2. "Guardar numa meta". Apoio: "Os R$ 87,93 entram no guardado da meta." Só aparece com sobra maior que zero.
     Sem metas: opção desativada, com o apoio "Você ainda não tem metas." Escolhida, abre logo abaixo os chips das
     metas (`role="radiogroup"`, rótulo "Meta"); com uma meta só, ela já vem marcada.
  3. "Não levar". Apoio: "A sobra fica na conta e a próxima semana começa do valor dela." (estouro: "A próxima
     semana começa do valor dela, sem desconto.")
- Rodapé, fora da rolagem: botão principal de largura total "Fechar a semana". Sem opção: mensagem embaixo das
  opções, `role="alert"`, "Escolha o que fazer." Meta não escolhida: "Escolha a meta."
- Depois de fechar: mensagem rápida "Semana fechada. R$ 87,93 levados para a próxima semana." (ou "…guardados em
  {meta}." / "Semana fechada. Nada foi levado."), com "Desfazer". O "Valor da semana" da semana seguinte passa a
  incluir o que veio.
- O app não recomenda destino: os três têm o mesmo peso visual e nenhum é o padrão.

## 13. Grupos lembrados (tela nova, rodada 2)

O que a conferência do extrato aprendeu (`cfg.rules`: descrição → grupo; `cfg.fixAlias`: descrição → fixa). A
pessoa vê tudo o que está guardado e apaga quando quiser.

**Cartão em "Mês e ajustes"**, no fim da coluna da esquerda, logo depois de "Extrato do banco" (rodada 3: é de lá
que as descrições vêm; antes ficava na direita, depois de "Grupos de gasto"): título "Grupos lembrados"; apoio
"Ao conferir o extrato, o Real lembra em que grupo você pôs cada descrição. Há 3 descrições lembradas." (uma: "Há 1
descrição lembrada."); botão comum "Ver e apagar". Sem nenhuma: só o apoio "Nenhuma descrição lembrada ainda. Elas
aparecem depois que você confere um extrato.", sem botão.

**Folha "Grupos lembrados"** (folha padrão; o corpo rola)
- Apoio (14, `--muted`): "O Real usa estas descrições para sugerir o grupo na próxima conferência do extrato.
  Apagar não mexe nos lançamentos já feitos."
- Lista (`.li`): ponto do grupo (10 x 10), a descrição como está guardada (16 / 1.3, quebra de linha permitida) e,
  embaixo, o nome do grupo (14, `--muted`); à direita, botão pequeno comum "Esquecer"
  (`aria-label="Esquecer {descrição}"`).
- Se houver ligações com fixas: título de seção (19 px) "Fixas reconhecidas" e a mesma lista, com o apoio "Paga a
  fixa {nome}" (fixa apagada: "Fixa que não existe mais").
- Rodapé, fora da rolagem: botão comum de perigo, largura total, "Esquecer todos". Confirmação na própria folha:
  "**Esquecer todos os grupos lembrados?** O Real volta a sugerir o grupo só pelas palavras da descrição." com
  "Cancelar" e "Esquecer todos".
- Esquecer um: o item sai da lista, a folha continua aberta e a mensagem rápida "Grupo esquecido." traz
  "Desfazer". Esquecer todos: a folha fecha, "Todos os grupos lembrados foram esquecidos." com "Desfazer".
- Lista vazia dentro da folha: "Nenhuma descrição lembrada.", sem rodapé.
- Segunda linha de cada item em trechos que não quebram no meio (seção 10, Semana), como nas outras listas.

**Conferência do extrato** (rodada 3): a linha do topo conta tudo o que foi lido, inclusive o que não entra ("5 linhas
lidas · 4 com problema, que não entram"). Linha com problema: caixa de marcar desativada (tracejada, 45%), etiqueta
"não entra" e o motivo em frase corrida ("Aspas sem fechar na linha", "Linha sem valor", "Valor zero", "Valor que não
deu para ler", "Data fora da faixa aceita (…)"), seguido de "Lance à mão, se for o caso." Linha de total e de saldo não
são movimento e não entram na contagem.

## 14. Acréscimos da implementação (rodada 2)

Decididos ao implementar, com os tokens já existentes. Ficam valendo até o design rever.

- **Compra parcelada travada:** título da folha "Editar compra parcelada"; no topo, `.banner` de informação com a
  explicação; campo travado com contorno tracejado, fundo transparente e texto `--muted`; o seletor de tipo não
  aparece; o foco entra no primeiro campo que dá para mudar. Botão de apagar: "Apagar a compra". Confirmações:
  "Apagar esta compra parcelada? Saem este lançamento e as parcelas que estão em Fixas." (pelo lançamento) e
  "…Saem as parcelas e o lançamento da 1ª parcela, que está na semana da compra." (por Fixas).
- **"Quanto custou?":** sem o seletor Gasto / Entrada extra (é sempre gasto).
- **Guardar e retirar:** seletor `.seg` "Guardar / Retirar" na folha; título "Guardar em {meta}" ou "Retirar de
  {meta}"; apoio "Guardado hoje: R$ …"; retirada maior que o guardado: "Só há R$ … guardados nesta meta." No cartão,
  "Retirar" é botão pequeno comum e só aparece com valor guardado.
- **Fechamento com estouro levado adiante:** "R$ 42,07 descontados da próxima semana." (cartão e mensagem rápida).
- **Sair com alteração não enviada:** folha "Sair sem enviar?", aviso de atenção "Há N alterações que ainda não
  foram para a conta. Sair apaga a cópia deste aparelho: o que não foi enviado se perde.", botão principal "Ficar"
  e botão de perigo "Sair mesmo assim". Falha ao sair: "Não foi possível sair agora. Nada foi apagado deste
  aparelho. Tente de novo."
- **Extrato, linha com problema:** etiqueta neutra "não entra" antes do motivo; caixa de marcar desativada.
- **Entrada:** "Informe o e-mail.", "Confira o e-mail: falta o @ ou o final.", "Informe a senha.", embaixo do campo.
- **Grupo repetido:** "Já existe um grupo com esse nome." (não diferencia maiúsculas).
- **Datas:** campo de data de 5 anos atrás a 5 à frente (prazo de meta: até 30); fora disso, "Informe uma data
  entre AAAA e AAAA."
- **Mercado (Planos):** rótulo em cima, campo e "Salvar" na mesma linha, os dois com 48; erro embaixo da linha.

## 15. Visual calmo (rodada "calmo"): a fila "um pedido por vez"

Vale acima das seções 7, 8, 10 e 12 onde houver diferença. Desenho: `prototipos/calmo/` (cada arquivo lista os seus
estados no topo). Textos exatos: `entregas/calmo/design/textos.md`. Conferência: `node scripts/capturar-prototipo.cjs`.

**A regra em uma frase:** a Semana mostra no máximo **um** pedido ao dono. O resto espera atrás de "e mais 2".

### 15.1 Quem vem primeiro

| Ordem | Pedido | Aparece quando | Sai da fila quando |
| --- | --- | --- | --- |
| 1 | Semana estourada | a semana de hoje passou (`state: 'passou'`) e ninguém escolheu (`fix.chosen` falso) | ele escolhe "Tirar da semana que vem" ou "Deixar assim" |
| 2 | Fechar a semana passada | ela pode ser fechada (15.4) | a semana é fechada |
| 3 | Plano vencido | um plano com valor tem data antes de hoje e não foi respondido | "Sim, gastei", "Não aconteceu" ou "Mudar o dia" para hoje ou depois |
| 4 | Do banco | há lançamento sem resposta ("esperam você") | todos foram respondidos |

- O motivo da ordem: primeiro o que muda o número grande, depois o que tem dia certo, depois o que pode esperar.
- Dentro do mesmo tipo, o mais antigo vem primeiro. **Do banco** é sempre um pedido só, com qualquer quantidade.
- O pedido 1 não é um cartão a mais: é o próprio cartão de cima, em areia. Enquanto ele pede, nenhum outro cartão de
  pedido aparece; só "Do banco: 2 esperam você", se houver, e "e mais N" com os outros.
- A ordem não muda enquanto a tela está aberta. Respondeu, o próximo entra no lugar.

### 15.2 "e mais 2"

- N = pedidos que esperam, sem contar o que está à vista. Com zero, a linha não existe.
- Tocar abre, embaixo, uma lista de uma linha por pedido, sem botões; cada linha leva à tela onde se responde. Tocar de
  novo fecha. Não fica aberta de uma visita para a outra.
- Não contam: a conta que vence, a espera do banco e a tarefa do Aranda sem valor. São avisos, não pedidos.
- Sem número vermelho, sem bolinha na barra de baixo, sem repetir o pedido em outra tela.

**A conta que vence** tem linha própria, "Para depois: Luz e internet vence na quinta.", sempre, também com a semana
estourada. Mais de uma: "Para depois: Luz e internet vence na quinta, e mais 1 conta."

### 15.3 "Deixar assim" e "Agora não"

- **"Deixar assim" (semana estourada) é uma resposta, não um adiamento.** Grava a escolha (`setWeekFix`, `'zero'`): as
  próximas semanas não mudam e o mês fecha abaixo do planejado, no valor exato que passou. O cartão continua em areia,
  diz o que foi escolhido e troca os botões por "Trocar". O pedido sai da fila e o próximo aparece.
- Se depois disso ele gastar mais, a escolha continua valendo para o novo valor. O pedido **não volta**.
- Sem resposta nenhuma, a conta é a mesma de "Deixar assim", e a tela diz isso antes. Nunca escrever que o valor some, nem
  que ele sai "do que ia sobrar no fim do mês": pode não haver sobra (conta do Rafa, `C1-conta-a-mao.md`).
- "Tirar da semana que vem" já desconta desde o começo da segunda, antes de fechar. O número grande não pode cair na hora
  em que ele toca em "Fechar a semana".
- **"Esperar mais"** (fechar sem o banco) guarda o cartão até o dia seguinte ou até o banco atualizar, o que vier antes.
  Enquanto isso ele conta em "e mais N".

### 15.4 Fechar a semana

| Situação | O que a tela mostra | É pedido? |
| --- | --- | --- |
| Domingo | linha "A semana fecha amanhã, depois que o banco trouxer o domingo." | não |
| Segunda, banco antes do domingo | cartão tracejado "A semana passada fecha hoje", sem botão | não |
| Segunda, com a ligação do banco vencida ou cancelada (C5-T1) | cartão "A semana passada ainda não fechou", com "Ver o banco" | não |
| Banco contado até domingo ou depois | cartão com "Levar" (sobrou) ou "Fechar a semana" (passou) | sim |
| De terça em diante, banco ainda antes do domingo | "Fechar assim mesmo" e "Esperar mais" | sim |
| Pode fechar, mas há gasto do banco daquela semana sem resposta | "Ver os 3" e "Fechar assim mesmo" | sim |
| Sem banco ligado | direto o cartão com botão, sem espera e sem a linha do banco | sim |

Quando há gasto daquela semana sem resposta, "Levar" não aparece: o valor que sobrou ainda pode mudar. "Ver os 3" abre
Do banco. O pedido Do banco continua contando na fila, porque ele inclui também os gastos de outras semanas.

### 15.5 Plano vencido

- Vencido = data antes de hoje, com valor, sem resposta. No dia, ainda não é pedido.
- O valor continua separado enquanto ele não responde, então o número grande não muda sozinho.
- "Sim, gastei" abre Lançar com valor, grupo e data preenchidos. "Não aconteceu" devolve o valor para a semana do plano.
  "Mudar o dia" abre só a data; se o dia novo cai em outra semana, o valor vai junto.
- Tarefa já marcada como feita no Aranda ou no Manga: a pergunta vira "Quanto custou?".

### 15.6 Gasto do banco sem resposta ("a conferir")

- **Já está descontado** do número grande desde que chega, na semana da compra. Por isso ele é o último da fila: esperar
  não esconde dinheiro. Responder um grupo não muda o número; "Não é gasto" devolve o valor. Vale também para a semana passada, até ela ser fechada, e para o que passa dela para a seguinte.
- O que pode ser transferência entre contas dele **não** é descontado e continua fora até ele responder.
- Em "Ver a conta da semana" a linha se chama "Do banco, esperando você" e só aparece com valor.
- Do banco mostra 3 linhas por lista e "Ver os outros N". A confirmação com "Desfazer" fica dentro do cartão, no lugar da
  linha respondida: nada flutua por cima de valor ou botão.

### 15.7 Mês, Ajustes e Bancos (ordem F3)

- Uma coluna, como as outras telas; vale no lugar do que as seções 13 e 14 dizem do cartão "Bancos" e das duas colunas de "Mês e ajustes".
- O botão de cima volta para quem abriu a tela (Semana, Mês, Ajustes ou Do banco). Na barra lateral, "Mês e ajustes" fica marcado em Mês, Ajustes e Bancos.
- Linha de Ajustes: 60 px, nome e apoio de 14 px; a que tem o que escolher abre ali mesmo, a que tem tela própria leva até ela.
- A barra do mês não fica vermelha quando passa. Os textos estão em `entregas/calmo/design/textos.md`.

### 15.8 Medidas que o protótipo não deixa óbvias

- Número grande: 76 px no celular e 96 px a partir de 760 px. Com 4 ou 5 dígitos, 64 e 80. Com 6 ou mais, 46 e 64.
- "R$" nunca se separa do número: espaço que não quebra (`\u00a0`).
- Areia não é alerta. A cor de erro (`--alert`, #8A3A1C no claro e #F4B8A0 no escuro) é só para campo errado e falha ao
  salvar; nunca para dinheiro.
- A dica "Dá uns R$ 13 por dia." tem 14 px na cor de apoio do cartão e nenhum outro estado.
- Folha de digitar: título, valor, data e "É entrada extra" à vista e o botão preso embaixo, acima do teclado.
  Valor e data ficam presos no alto enquanto o resto rola (F5). Com o teclado aberto, data e "É entrada extra" ficam menores e cabem na mesma linha desde 360 px.
- Alvo de toque de 44 px. Anel de foco de 3 px, afastado 2 px, em `--accent-text`.

## 16. Avisos do Real (o conselheiro)

Fonte: ordem da Claudia, etapa 1, aprovada pelo dono em 23/12/2026. Quando avisar é regra do Rafa; aqui estão os textos e
o desenho. Texto em `{chaves}` vem da conta. Dinheiro em reais inteiros: o que sobra e as médias para baixo, o que falta para
cima, como no resto do app. "R$" nunca se separa do número (`\u00a0`). Nome de grupo, conta e meta entra como texto puro.

### 16.1 Ao fechar a semana (no máximo 1, o primeiro que valer)

{Semana} é "A semana passada" ou "A semana de {período}", como no título do cartão de fechar.

| Aviso | Texto | Variações |
| --- | --- | --- |
| Semanas apertadas | "Três das últimas quatro semanas passaram do valor. Quer rever as contas e as metas do mês?" | as quatro: "As últimas quatro semanas passaram do valor. Quer rever as contas e as metas do mês?" |
| Gasto acima do costume | "{Grupo}: R$ 210 na semana passada. Nas quatro anteriores, a média foi R$ 140." | semana mais antiga: "{Grupo}: R$ 210 na semana de {período}. …"; média zero: "Nas quatro anteriores, não houve gasto nesse grupo." Mais de um grupo: só o de maior diferença em reais |
| Sobra seguida | "Terceira semana seguida com sobra. Se guardar estes R$ 87 na meta {meta}, faltam R$ 1.663." | da quarta em diante: "Já são {n} semanas seguidas com sobra. …"; se completa a meta: "Se guardar estes R$ 87 na meta {meta}, ela fica completa."; falta R$ 1: "falta R$ 1". Mais de uma meta aberta: a primeira da tela Metas |

Duas palavras mudam em relação à ordem, porque o aviso aparece já na semana nova: "nesta semana" vira "na semana passada" e
"desta" vira "estes". No Real, "esta semana" é sempre a de hoje. "na meta {meta}" serve para nome masculino e feminino.

### 16.2 Durante a semana (no máximo 1 por semana; o primeiro tem prioridade)

| Aviso | Texto | Variações |
| --- | --- | --- |
| Contas do mês | "Faltam R$ 120 para fechar as contas do mês. A próxima é {conta}, R$ 150, na terça." | R$ 1: "Falta R$ 1"; dia: "hoje", "amanhã", "na {dia}" ou "no {dia}" até 6 dias, depois "no dia 28"; já venceu: "A próxima é {conta}, R$ 150, que venceu ontem." (ou "que venceu no dia 12."); uma conta só: "Falta pagar {conta}, R$ 150, na terça." no lugar de "A próxima é…" |
| Semana indo rápido | "Já foram R$ 640 dos R$ 786 da semana. Restam R$ 146 até domingo, uns R$ 29 por dia." | com plano separado: "Já foram R$ 640 dos R$ 786 da semana, e R$ 100 estão separados para planos. Restam R$ 46 até domingo, uns R$ 9 por dia."; resta R$ 1: "Resta R$ 1"; sem a dica no cartão de cima, a frase acaba em "até domingo." |

- **Os números são os da tela.** "Restam" é o "Sobram" do cartão de cima, e "por dia" é a dica dele. O total da semana já
  inclui o que veio da semana passada e a entrada extra. O gasto mostrado é total − separado − restam, para a soma fechar.
- Se já não sobra nada, o cartão de cima diz isso e o aviso "Semana indo rápido" não aparece.

### 16.3 Desenho

Uma peça só, com o rótulo, a frase e dois botões:
- Rótulo "Aviso do Real": 14 / 1.45, `--muted`. Diz de quem é a frase e é o mesmo nome que está em Ajustes.
- Frase: 15 / 1.45, `--text`, 4 px abaixo. Sem ícone, sem cor de alerta, sem título grande.
- Botões, 14 px abaixo, intervalo 8, 44 de altura: "Entendi" (`.btn.sm`, cinza) e "Não avisar mais sobre isso"
  (`.btn.sm.ghost`, `--muted`). Nenhum é verde: o verde fica para o pedido. Em tela estreita o segundo desce de linha.

**Durante a semana:** cartão próprio (`.card.pede.cons`), logo abaixo do cartão da resposta. `<section aria-label="Aviso do
Real">`, sem mover o foco. **Um por vez também aqui:** o aviso espera enquanto houver cartão de pedido à vista ("Faltam as
contas do mês", fechar, plano vencido, banco, semana estourada sem escolha). Enquanto espera, não conta como mostrado.

**Ao fechar:** dentro do cartão de fechar (`#wk-close`), depois dos botões dele, separado por linha de 1 px `--border` (18 px
antes, 16 depois). Fica no cartão e não na folha, porque "Levar" fecha a semana sem abrir a folha. Só nos cartões que fecham
sem ressalva (sobrou, sem sobra, passou). O aviso nunca impede de fechar.

```css
.cons .lb { display: block; font-size: 14px; line-height: 1.45; color: var(--muted); }
.cons .d { color: var(--text); margin-top: 4px; }
.pede .cons { margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--border); }
.calmo .doneline .link { flex: none; display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; font-weight: 600; }
.calmo .doneline .link::after { content: none; }
```

### 16.4 O que acontece depois

| Ação | O que aparece |
| --- | --- |
| "Entendi" | O aviso some, sem mensagem. Não vem outro no lugar até a próxima semana (durante) ou o próximo fechamento. O foco vai para o que vem depois dele; no cartão de fechar, para o primeiro botão do cartão |
| "Não avisar mais sobre isso" | No lugar do aviso, a linha `.doneline`: "O Real não avisa mais sobre {assunto}. Dá para religar em Ajustes." com "Desfazer", que recebe o foco (`role="status"` na frase). Some ao sair da tela |
| "Desfazer" | O aviso volta como estava, com o foco em "Entendi" |
| Fechou a semana sem tocar no aviso | O aviso sai junto com o cartão e conta como visto |
| O motivo acabou (pagou, mudou um valor) | O aviso some sozinho, sem mensagem |
| Visto ou desligado em outro aparelho | Some aqui também, sem mensagem |

"Sobre isso" vale para o assunto inteiro, não só para aquele grupo, conta ou meta. {assunto}: "semanas apertadas", "gasto
acima do costume", "sobra seguida", "contas do mês", "semana indo rápido".

**Silêncio.** Sem motivo, com resposta do banco pendente, com banco atrasado ou com menos de 4 semanas fechadas (só as
comparações), nada aparece: nem cartão vazio, nem "está tudo bem", nem linha avisando que não há aviso.

### 16.5 Em Ajustes: "Avisos do Real"

Linha que abre ali mesmo, no primeiro cartão, depois de "A semana começa na". Apoio: "todos ligados", "1 desligado", "{n}
desligados" ou "todos desligados". Aberta, de cima para baixo:
1. "No máximo um ao fechar a semana e um durante ela. Com resposta sua faltando ou banco atrasado, o Real espera." (14, `--muted`)
2. Só com menos de 4 semanas fechadas: "Ainda faltam semanas para comparar." (14, `--muted`)
3. Os cinco, sempre nesta ordem; nome 16 e apoio 14 `--muted`, linha com `padding: 10px 0` (`.set .pn .rows .ln`):

| Nome | Apoio |
| --- | --- |
| Semanas apertadas | três das últimas quatro passaram |
| Gasto acima do costume | um grupo acima da média |
| Sobra seguida | três semanas seguidas com sobra |
| Contas do mês | o que resta do mês não cobre as contas |
| Semana indo rápido | quase tudo usado logo no começo |

À direita: ligado, a palavra "ligado" (14, `--muted`), sem botão; desligado, o botão "Religar" (`.btn.sm`, `aria-label="Religar
{nome}"`). Ao tocar, a linha passa a "ligado", o foco vai para o nome da linha (`tabindex="-1"`) e o leitor de tela ouve
"{Nome}: ligado de novo." Desligar é só no próprio aviso.

## 17. Tutorial e primeiro acesso

Fonte: ordem da Claudia, etapa 2. Vale no lugar do que a seção 15 e `entregas/calmo/design/textos.md` dizem do primeiro uso, menos
a tela "Quanto entra por mês?", que não muda.

### 17.1 As quatro telas

| | Exemplo desenhado | Título | Apoio | Botões |
| --- | --- | --- | --- | --- |
| 1 | Cartão da resposta: "Sobram R$ 414 até domingo", "Dá uns R$ 82 por dia." | "O Real mostra quanto você pode gastar nesta semana." | "As contas e as metas já foram descontadas." | "Continuar" |
| 2 | "Mercado Exemplo", "entrou em Mercado", R$ 62,40; "Loja Exemplo", "**espera você**", R$ 38,90 | "O banco traz os gastos. Você confere as dúvidas." | "Sem banco, toque em Lançar." | "Voltar", "Continuar" |
| 3 | "Responder as dúvidas", "quando aparecerem", "2 esperam"; "Fechar a semana", "uma vez por semana", "sobrou R$ 87"; "Decidir a sobra", "levar, guardar ou deixar no mês", "R$ 87" | "Seu papel: responder as dúvidas, fechar a semana e decidir o que fazer com a sobra." | "Às vezes o Real avisa algo que vale olhar." | "Voltar", "Continuar" |
| 4 | "Data", 22 dez; "Valor", R$ 38,90; "Descrição", Loja Exemplo; "Código", exemplo-01 | "Seus dados são seus." | "O Real guarda data, valor, descrição e um código de cada lançamento. Dá para desligar o banco em Ajustes." | "Voltar", "Começar" |

Em todas: "Pular" no alto à direita, "Exemplo, com valores inventados" (14, `--muted`) em cima do exemplo e "{n} de 4" (14, `--muted`,
centro) em cima dos botões. Sem bolinhas de página, sem deslizar com o dedo, sem animação e sem barra de baixo ou lateral.

### 17.2 Desenho

- De cima para baixo: marca (a de `.first`) e "Pular" (`.btn.sm.ghost`, `--muted`, 44 de altura); exemplo; título; apoio; passo; botões.
- Título Jost 500 28 / 1.15, `-0.02em`; apoio 17 / 1.45 `--muted`, 10 px abaixo. Exemplo a 24 px do título.
- Botões de 54 de altura, lado a lado e de mesma largura, intervalo 10; na tela 1, "Continuar" ocupa a linha. O principal é o verde.
- O exemplo usa as peças do app (`.answer`, `.card.linhas`), **sem seta e sem botão**, para não parecer que dá para tocar. No cartão da
  resposta, número de 64 px e `padding: 24px 24px 22px`. É conteúdo de leitura, não imagem.
- Até 759 px os botões ficam no pé da tela; a partir de 760 px o bloco inteiro fica centrado, com 32 px entre as partes.

```css
.tut { min-height: calc(100dvh - 40px); display: flex; flex-direction: column; gap: 20px; }
.tut .cima { display: flex; align-items: center; justify-content: space-between; min-height: 44px; }
.tut .cima .btn { min-height: 44px; padding: 0 12px; margin-right: -12px; color: var(--muted); font-weight: 500; }
.tut .cima .btn::after { content: none; }
.tut .meio { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 24px; }
.tut .ex > .lb { display: block; margin: 0 6px 8px; font-size: 14px; color: var(--muted); }
.tut .ex .answer { padding: 24px 24px 22px; }
.tut .ex .answer .big { font-size: 64px; }
.tut h1 { font-size: 28px; line-height: 1.15; letter-spacing: -.02em; }
.tut h1 + p { margin-top: 10px; font-size: 17px; line-height: 1.45; color: var(--muted); }
.tut .pe { display: flex; flex-direction: column; gap: 12px; }
.tut .pe .btn { min-height: 54px; }
.tut .pe .row .btn { flex: 1; }
.tut .passo { text-align: center; font-size: 14px; color: var(--muted); }
@media (min-width: 760px) { .tut { justify-content: center; gap: 32px; } .tut .meio { flex: none; } }
@media (min-width: 900px) { .tut { min-height: calc(100dvh - 56px); } }
```

**Teclado e leitor de tela:** ao trocar de tela o foco vai para o título (`h1`, `tabindex="-1"`), que o leitor lê; Tab passa por "Pular",
"Voltar" e "Continuar"; Esc faz o mesmo que "Pular".

### 17.3 Depois das quatro telas

"Começar" e "Pular" levam ao mesmo lugar: "Quanto entra por mês?". Essa tela não tem "Fazer depois", porque sem ela não há número
da semana. Depois vêm duas perguntas, com a mesma moldura, sem "Pular", sem "{n} de 4" e sem exemplo:

| Pergunta | Texto | Botões |
| --- | --- | --- |
| Contas, sem nenhuma | "Quais contas vencem todo mês?" / "Aluguel, luz, internet. Elas saem do mês antes do dinheiro da semana." | "Pôr uma conta" (abre a folha Nova conta), "Fazer depois" |
| Contas, com alguma | Igual, com a lista embaixo (nome, "dia {n}", valor) e a linha "Nova conta" | "Continuar" |
| Banco | "Quer ligar o banco?" / "Os gastos passam a entrar sozinhos, e você só confere as dúvidas. A preparação é feita uma vez, fora do Real." Embaixo, 14 `--muted`: "Quem faz a ponte é a Pluggy, uma empresa de fora. Ela recebe e guarda do lado dela o que o banco entrega, com saldo e dados da conta." | "Ver como ligar" (abre Ligar o banco), "Fazer depois" |

- "Fazer depois" é `.btn.ghost.block`, embaixo do principal, e não pede confirmação nem mostra mensagem.
- **Contas para depois:** a Semana mostra o cartão que já existe, "Faltam as contas do mês". **Banco para depois:** nada na Semana; fica em
  Ajustes, "Ligar o banco". O app não volta a perguntar.
- Fim: a Semana, com o número já certo e sem mensagem de boas-vindas. Saindo de Ligar o banco pelo botão de cima, também a Semana.

### 17.4 Quando aparece, pular e reabrir

| Situação | O que acontece |
| --- | --- |
| A conta ainda não respondeu | "Buscando os seus dados…", como hoje. Nunca o tutorial |
| Conta vazia, tutorial não visto | Tela 1 |
| "Pular" ou "Começar" | Fica visto, também nos outros aparelhos, e vem "Quanto entra por mês?" |
| Fechou o app no meio das quatro telas | Na volta, tela 1 |
| Fechou depois de pular ou começar, sem dizer quanto entra | Na volta, direto "Quanto entra por mês?" |
| Fechou nas contas ou no banco | Na volta, a Semana. Vale como "Fazer depois" |
| Conta com qualquer dado | O tutorial nunca abre sozinho |

**Reabrir:** em Ajustes, no cartão de "Cópia de segurança", última linha: "Como o Real funciona", apoio "quatro telas curtas". Abre as
mesmas quatro, com duas trocas: "Pular" vira "Fechar" e, na tela 4, "Começar" vira "Fechar" (só o de baixo é verde). Os dois voltam
para Ajustes, com o foco na linha. Não passa pelas perguntas e não muda nada na conta.

### 17.5 O que foi testado

Desenho estático com o `styles.css` do app no commit `09ca3af`, em 23/12/2026: 11 telas (aviso na semana com plano separado, aviso no
cartão de fechar, linha "não avisa mais", Ajustes, as quatro do tutorial, contas com e sem lista, banco) em 360, 390, 820 e 1280 px, claro e
escuro. Menor contraste de texto 5,79:1; nenhuma rolagem lateral; nenhum botão com menos de 44 px. As telas do tutorial cabem sem
rolar desde 360 x 640. **Falta conferir no app pronto:** nome de 60 letras, foco, teclado, leitor de tela, "Fechar" ao reabrir e as
variações de texto das tabelas.
