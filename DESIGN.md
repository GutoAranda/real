# Real: identidade e sistema visual

Especificação para o front-end implementar sem interpretação. A referência é o Aranda
(`treinos/web/src/styles.css`, `Brand.jsx`, `index.html`): o Real usa as mesmas fontes, os mesmos neutros,
os mesmos raios, sombras e componentes. O que é do Real: o símbolo, a cor do "reservado" e as cores dos grupos.

Os valores abaixo foram tirados do código do Aranda e conferidos contra o Real renderizado em modo
demonstração (390, 820 e 1280 px, claro e escuro). Os contrastes foram calculados (WCAG 2.1); onde o valor do
Aranda não passa, está indicado o desvio.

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
`real-mark.svg` a 124 px, fundo `#F3F2EE` no claro e `#3C4047` no escuro, barra em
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
| Prefixo "R$" do número principal | Jost | 0.5em / 1 | 400 | 0 | 6 px à direita, alinhado pela base |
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

## 5. Espaçamento, raios, sombras

- **Base 4 px.** Valores permitidos: 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 32, 36, 40, 64.
- Página no celular e no tablet: `padding: calc(20px + safe-top) 16px calc(104px + safe-bottom)`,
  `max-width: 720px`, centralizada. A partir de 900 px: `padding: 36px 40px 64px`, `max-width: 1180px`.
- Entre cartões e blocos (`.stack`): 16. Entre itens próximos (`.stack.tight`): 8. Em linha (`.row`): 10.
- Cartão: padding 18 (cartão principal: 22). Dentro do cartão, entre título e conteúdo: 12.
- Item de lista: `padding: 12px 2px`, intervalo 12, altura mínima 52, linha de 1 px `--border` entre itens
  (o último sem linha).
- Folha: `padding: 20px 18px calc(18px + safe-bottom)`, intervalo 14.
- **Raios:** cartão 20 (`--radius`); campo, aviso e menu 12 (`--radius-sm`); folha 24 em cima; botão, chip,
  etiqueta e seletor 999; caixa de marcar: círculo de 26; barra de progresso 5; barra do dia 7.
- **Sombras:** claro `--shadow: 0 1px 2px rgba(23,29,26,.05), 0 6px 20px rgba(23,29,26,.05)` e
  `--shadow-lg: 0 12px 40px rgba(23,29,26,.16)`; escuro `--shadow: 0 1px 2px rgba(0,0,0,.3)` e
  `--shadow-lg: 0 12px 40px rgba(0,0,0,.5)`. Superfícies se separam por tom e sombra, não por borda: os
  cartões do Real ganham `box-shadow: var(--shadow)` (hoje não têm).
- Alvo de toque mínimo 44 x 44. Foco: `outline: 2px solid var(--accent); outline-offset: 2px`.
- `@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important } }`.

## 6. Cores por papel

Trocar os nomes curtos atuais (`--pg --bg --sf --sf2 --bd --ink --mut --ok --bad --warn --blue --coin --btn
--hero --fab`) pelos do Aranda. `--pg` deixa de existir (não há mais moldura de celular).

| Variável | Papel | Claro | Escuro |
|---|---|---|---|
| `--bg` | fundo da página e das folhas | `#F3F2EE` | `#3C4047` |
| `--surface` | cartões, navegação | `#FFFFFF` | `#4A4D54` |
| `--surface-2` | campos, chips, botão comum, trilho de barra | `#ECEAE4` | `#55595F` |
| `--surface-3` | botão comum ao passar o mouse, caixa de marcar vazia | `#E2DFD7` | `#61646A` |
| `--border` | linhas entre itens | `#DDD9D0` | `#63666C` |
| `--field-bd` | contorno de campo e de caixa de marcar (novo) | `#85827C` | `#B4B7BC` |
| `--text` | texto | `#1F1E1C` | `#F1F2F3` |
| `--muted` | texto de apoio | `#65625C` | `#D0D1D3` |
| `--accent` | preenchimento principal: cartão do livre, botão principal, barra, marcado | `#2F7D4F` | `#74C995` |
| `--accent-strong` | texto verde, botão principal ao passar o mouse | `#1F5E39` | `#9DDAB4` |
| `--accent-ink` | texto sobre `--accent` | `#FFFFFF` | `#1F2A24` |
| `--accent-soft` | fundo de etiqueta "ok", item ativo da navegação | `#DCEFE2` | `#49615A` |
| `--danger` | texto e número de estouro, apagar | `#B3261E` | `#FFB4AA` |
| `--danger-soft` | fundo de aviso de erro e do cartão estourado | `#FBE3E0` | `#675053` |
| `--warn` | texto de atenção | `#B8551A` | `#F7B77C` |
| `--warn-soft` | fundo de aviso (pendências) | `#FBE7D6` | `#64564C` |
| `--res` | reservado: barra, ponto, parte do símbolo (novo; é o ipê do Aranda) | `#D99A06` | `#F2C24A` |
| `--res-soft` | fundo da etiqueta Manga | `#F7EBCD` | `#66593C` |
| `--res-ink` | texto sobre `--res-soft` | `#855A00` | `#F1F2F3` |
| `--info` | ponto e ícone do Aranda (cobalto) | `#1F4FA8` | `#8FB0F4` |
| `--info-soft` | fundo da etiqueta Aranda e do aviso de demonstração | `#DFE7F4` | `#48536A` |
| `--info-ink` | texto sobre `--info-soft` | `#1F4FA8` | `#F1F2F3` |
| `--ok-ink` | texto sobre `--accent-soft` | `#1F5E39` | `#F1F2F3` |

Desvios do Aranda, por contraste: `--danger` e `--warn` no escuro (os do Aranda, `#FF8A7E` e `#F2A45E`, dão
3,70 e 4,13 sobre o cartão); texto de etiqueta no escuro passa a `--text` (o tom forte dava de 3,56 a 4,18);
`--field-bd` é novo (o campo do Aranda só se distingue pelo tom, 1,2:1).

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

**Contraste conferido** (texto normal pede 4,5:1; texto grande e elementos gráficos, 3:1):

| Par | Claro | Escuro |
|---|---|---|
| `--text` sobre `--bg` / `--surface` / `--surface-2` | 14,87 / 16,66 / 13,85 | 9,29 / 7,55 / 6,29 |
| `--muted` sobre `--bg` / `--surface` / `--surface-2` | 5,43 / 6,08 / 5,05 | 6,82 / 5,54 / 4,61 |
| `--accent-ink` sobre `--accent` | 5,04 | 7,44 |
| `--accent-strong` sobre `--surface` / `--bg` | 7,73 / 6,90 | 5,29 / 6,51 |
| `--ok-ink` sobre `--accent-soft` | 6,43 | 5,97 |
| `--res-ink` sobre `--res-soft` | 5,12 | 6,12 |
| `--info-ink` sobre `--info-soft` | 6,15 | 6,89 |
| `--danger` sobre `--surface` / `--bg` | 6,54 / 5,84 | 4,98 / 6,13 |
| `--danger` sobre `--danger-soft` | 5,34 | 4,34 (só no número de 48 px; texto comum ali usa `--text`: 6,58) |
| `--text` sobre `--warn-soft` | 13,88 | 6,29 |
| `--warn` sobre `--surface` | 4,82 | 4,85 |
| `--field-bd` sobre `--surface-2` / `--bg` | 3,18 / 3,4 | 3,50 / 5,18 |
| grupos sobre `--surface` (o menor) | 4,07 | 3,90 |

Regras que saem da tabela:
- Texto verde é sempre `--accent-strong`. `--accent` é só preenchimento, ícone e barra (no escuro dá 4,25
  sobre o cartão).
- `--muted` não vai sobre `--surface-3` (3,88 no escuro).
- `--res` no claro (`#D99A06`) dá 2,45 sobre branco: só em barra e ponto com rótulo de texto ao lado, nunca
  como texto nem como único sinal.
- Dentro do cartão verde, todo texto é `--accent-ink` a 100% (a 80% de opacidade, como no Aranda, dá 3,86 no
  claro). A hierarquia ali vem do tamanho.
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
  Conteúdo com `max-width: 560px`, centralizado, 4 colunas iguais, `padding: 6px`.
- Quatro destinos: **Semana, Planos, Fixas, Metas**. Cada um: ícone de 22 px dentro de uma pílula de
  52 x 30 (raio 999) e, 3 px abaixo, o rótulo. Inativo: `--muted`. Ativo: rótulo `--text`, pílula
  `--accent-soft`, ícone `--accent-strong`. `aria-current="page"` no ativo.
- **Lançar** deixa de ser o círculo dourado no meio da barra e vira o botão flutuante do Aranda: pílula
  "+ Lançar", altura 52, `padding: 0 20px`, intervalo 8, `background: var(--text)`, `color: var(--bg)`,
  Figtree 600 16 px, sombra `0 8px 22px rgba(0,0,0,.22)`, `right: 16px`,
  `bottom: calc(92px + safe-bottom)`, `z-index: 25`. Aparece nas quatro telas; some com folha aberta.
- "Mês e ajustes" continua no botão de ícone à direita do título (ícone de controles).
- No tablet (820), o conteúdo fica em uma coluna de 720 px; as grades `.grid` (ver telas) já dão duas colunas.

**A partir de 900 px (PC):**
- Barra lateral fixa à esquerda, 248 px (`--side`), `background: var(--surface)`, linha à direita de 1 px
  `--border`, `padding: 26px 16px 20px`, em coluna.
- De cima para baixo: marca (símbolo 32 + "Real" 23 px, `padding: 0 12px 22px`); botão principal
  "+ Lançar" em largura total (altura 44), 16 px abaixo dele os quatro destinos; no rodapé
  (`margin-top: auto`), "Mês e ajustes" como destino e, abaixo, o estado da sincronização.
- Destino: linha com ícone 22 + rótulo 15 px, `padding: 11px 14px`, intervalo 12, raio 14. Passar o mouse:
  `--surface-2`. Ativo: `background: var(--accent-soft); color: var(--accent-strong)`.
- O botão flutuante não aparece (o Lançar está na barra lateral).
- Conteúdo com `padding-left: 248px` e grades de duas colunas (`.cols`: `1.25fr 1fr`, intervalo 16).

**Ícones:** traço, `fill: none; stroke: currentColor; stroke-width: 1.6` (navegação) ou `1.8` (botões de
ícone); pontas e junções arredondadas; `viewBox="0 0 24 24"`.
- Semana (substitui a moeda com "T"): `<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14.5h9"/>`
- Planos (substitui o calendário com ✓, parecido demais com o de Semana): `<path d="M4 7l2 2 3-3.5M4 15.5l2 2 3-3.5M13 7.5h7M13 16h7"/>`
- Fixas (recibo), Metas (alvo), controles, setas, fechar e "+" ficam como estão, com o traço acima.

**Cabeçalho de tela (`.page-head`):** linha com o bloco de título à esquerda (eyebrow + `h1`) e as ações à
direita, alinhadas pela base, intervalo 12. Botão de ícone: 40 x 40, círculo, fundo transparente, cor
`--muted`; ao passar o mouse `--surface-2` e `--text`. Hoje os botões de ícone são círculos brancos sólidos:
ficam transparentes.

## 8. Componentes

**Cartão (`.card`):** `background: var(--surface); border-radius: 20px; padding: 18px; box-shadow:
var(--shadow)`. Variante `.flat`: `--surface-2`, sem sombra (cartão dentro de folha ou de outro cartão).
Linha de título (`.card-title`): título à esquerda, ação ou total à direita, intervalo 10.

**Cartão principal (`.card.hero`):** `background: var(--accent); color: var(--accent-ink); padding: 22px`,
intervalo interno 14. Conteúdo, de cima para baixo: rótulo (14 px), número principal, frase de apoio (16 px),
barra, trio de números.
- Barra: altura 10, raio 5, trilho `color-mix(in srgb, var(--accent-ink) 22%, transparent)`. Dois trechos
  separados por 2 px: **gasto** em `--accent-ink` sólido; **reservado** em listras diagonais
  `repeating-linear-gradient(135deg, var(--accent-ink) 0 3px, transparent 3px 6px)`. O que sobra do trilho é
  o livre. A diferença entre os trechos é de textura, não de cor (o dourado sobre o verde dava 2,06:1).
- Trio (Valor da semana, Gasto, Reservado): rótulo 12 px com o quadradinho da legenda (10 x 10, raio 3, com o
  mesmo preenchimento do trecho); número em Jost 500 20 px.
- **Estourado** (livre negativo), classe `.hero.neg`: `background: var(--danger-soft); color: var(--text)`;
  só o número principal em `--danger`; trilho `color-mix(in srgb, var(--text) 16%, transparent)`, trechos em
  `--text`. Sai o salmão fixo `#FFB29E` de hoje.
- Botões dentro do cartão verde: comum `background: color-mix(in srgb, var(--accent-ink) 18%, transparent);
  color: inherit`; principal `background: var(--surface); color: var(--accent-strong)` (no escuro,
  `background: var(--text); color: var(--bg)`).

**Botões (`.btn`):** altura mínima 44, `padding: 10px 18px`, raio 999, Figtree 600 16 px, intervalo 6, sem
borda.
- Comum: `--surface-2`; ao passar o mouse `--surface-3`.
- Principal (`.primary`): `--accent` com `--accent-ink`; ao passar o mouse `--accent-strong` (no escuro o
  texto continua `--accent-ink`). Um por tela ou folha.
- Discreto (`.ghost`): transparente; ao passar o mouse `--surface-2`. Sai o contorno de 1,5 px de hoje.
- Perigo (`.danger`): comum com texto `--danger`. Apagar nunca é o botão principal.
- Pequeno (`.sm`): altura mínima 36, `padding: 6px 14px`, 14 px. Para "Feito", "Guardar", "Definir custo"
  dentro de listas; a área de toque sobe para 44 com `::after { inset: -4px 0 }`.
- Largura total (`.block`) no botão final das folhas.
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
`padding: 8px 16px`, cor `--muted`; escolhida: `--surface`, `--text`, `--shadow`. No celular as opções
dividem a largura.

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

**Mensagem rápida (`.toast`):** em cima, como no Aranda: `top: calc(14px + safe-top)`, centralizada,
`background: var(--text); color: var(--bg)`, raio 999, `padding: 12px 18px`, 16 px / 600, `max-width: 90vw`
com quebra de linha permitida (hoje não quebra e corta frases longas), `--shadow-lg`, `role="status"`.

**Estado vazio (`.empty`):** bloco centralizado, `background: var(--surface-2)`, raio 20,
`padding: 32px 16px`; uma frase em 16 px `--text`, uma de apoio em 14 px `--muted` e, quando há o que fazer,
um botão. Dentro de um cartão que já tem título, o vazio é só a frase de apoio (14 px, `--muted`,
`padding: 12px 0`), sem bloco.

## 9. Tom de voz e microtextos

Direto, em segunda pessoa ("você"), frases curtas, verbo no início dos botões. O app descreve o que está
acontecendo com o dinheiro e não julga nem aconselha. Erro diz o que houve e o que fazer, sem culpar. Valores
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

Ficam como estão: "Livre nesta semana", "R$ 8,28 por dia até domingo.", "Valor da semana", "Gasto",
"Reservado", "Feito", "Não gastei", "Guardar", "Entrada extra", "É a mesma conta do Aranda e do Manga.",
"Demonstração com dados fictícios. Nada é salvo."

## 10. O que muda, tela a tela

Vale para todas: fundo `#F3F2EE` / `#3C4047` no lugar do papel `#F6F1E7` e do azul-noite `#131A24`; cartões
com sombra; Jost em 500; botões, chips e etiquetas em Figtree; navegação de quatro destinos com pílula;
"+ Lançar" flutuante ou na barra lateral; página inteira rolando; sem moldura de celular no tablet e no PC.

**Semana**
- Topo: no lugar de "moeda T + Real" em 26 px / 700 e de uma linha separada com as setas, um cabeçalho só:
  eyebrow "Esta semana" (ou "Semana passada", "Próxima semana", "Semana de 4 a 10 jan"), `h1` "21 a 27 dez",
  e à direita seta anterior, seta seguinte e controles. No celular, o símbolo (28 px) vem antes do eyebrow.
- Aviso de demonstração: de bloco azul com raio 16 para `.banner` de informação, acima do cabeçalho.
- Cartão do livre: de azul-noite com número 44 px / 600 para verde `--accent` com número 48 a 56 px / 500 e
  "R$" menor; barra com gasto sólido e reservado listrado; trio com números de 20 px.
- Gráfico dos dias: ganha o título "Gasto por dia"; barra de hoje verde (hoje é dourada); os outros dias
  deixam de usar a cor do texto pura.
- Reservado: etiqueta Aranda/Manga desce para a segunda linha; "Feito" vira botão pequeno comum (sem
  contorno); o botão "Planejar" do título vira botão pequeno discreto.
- Lançamentos e "Por grupo": mesmos itens de lista; a barra de cada grupo com altura 8.
- Pendências ("Quanto custou?"): `.banner` de atenção com os dois botões na segunda linha.
- Primeiro uso (sem renda): cartão verde com "Quanto entra por mês?" em 24 px e botão principal invertido
  (sai o botão dourado com cor fixa `#1D2A3A`); "Como funciona" vira lista numerada em 14 px.
- PC: duas colunas. Esquerda: cartão do livre, pendências, lançamentos. Direita: gasto por dia, reservado,
  por grupo. Tablet: uma coluna de 720 px.

**Planos**
- Cabeçalho com `h1` "Planos" e, à direita, o botão principal "Planejar atividade". O cartão só com texto
  explicativo e botão escuro de largura total sai; a explicação vira uma linha de apoio sob o título.
- Cada semana continua um cartão, com o total (24 px) à direita do título.
- PC: esquerda, as semanas; direita, "Tarefas do Aranda sem custo" e "Mercado". Tablet: uma coluna.
- "Mercado": campo e botão "Salvar" na mesma linha, os dois com 48 de altura (hoje desalinhados).

**Fixas**
- Cabeçalho: eyebrow "Fixas", `h1` "Dezembro de 2026", setas à direita e o botão principal "Nova fixa".
- Resumo: total em 24 px (hoje 28 px / 600), frase "Pago ... · falta ...", barra verde de 8.
- Contas, Assinaturas, Parcelas e dívidas: caixas de marcar redondas; total do grupo em `.val`.
- Tablet e PC: os três grupos em grade (`repeat(auto-fill, minmax(300px, 1fr))`, intervalo 14); o resumo
  ocupa a largura toda.

**Metas**
- Cabeçalho com `h1` "Metas" e o botão principal "Nova meta"; o cartão de texto com botão escuro sai.
- Cartão da meta: nome (`h2`), guardado em 24 px com "de R$ 12.000,00" em apoio, barra `--res` de 8, linha de
  apoio, botão pequeno principal "Guardar" (só um botão verde por cartão).
- Tablet e PC: metas em grade de duas ou três colunas (mesma grade das Fixas).
- Sem metas: bloco de estado vazio "Nenhuma meta ainda." / "Defina um valor e um prazo, ou quanto guardar por
  mês." com o botão "Nova meta".

**Mês e ajustes**
- Cabeçalho: voltar não é necessário (é destino da barra lateral no PC e botão de controles no celular);
  eyebrow com o mês, `h1` "Mês".
- "Conta do mês": linhas com 12 de padding; a linha "Livre no mês" em 600 com linha de 2 px `--text` em cima;
  valores negativos com "− " e cor `--text` (não vermelho: é conta, não erro).
- Grupos de gasto, Semana, Aparência: chips do sistema (`--surface-2`, escolhido em `--text`). Hoje os chips
  não escolhidos somem no cartão branco, sem fundo.
- Extrato: botão comum "Escolher arquivo".
- PC: duas colunas iguais. Esquerda: conta do mês, ritmo, renda. Direita: extrato, grupos, semana, aparência,
  conta.

**Folhas** (Lançar, Nova atividade com custo, Nova fixa, Nova meta, Guardar, Renda do mês, grupo, extrato)
- Título 24 px / 500 (hoje 22 px / 600); campos com fundo `--surface-2` e contorno `--field-bd` (hoje brancos
  com contorno bege de 1,5 px); botão final "Salvar" principal verde de largura total, fora da rolagem.
- Lançar: seletor Gasto / Entrada extra como `.seg`; valor em 32 px; chips de grupo; Data e Anotação lado a
  lado.
- Renda do mês: cada renda num `.card.flat`; "Outra renda" como botão discreto.
- Apagar: botão pequeno de perigo no fim da folha, separado 8 px do Salvar, com confirmação na própria folha
  ("Apagar este lançamento?" / "Apagar" / "Cancelar").
- PC: folha centralizada de 560 px, não presa à coluna do app.

**Entrada**
- Fundo `--bg`; cartão centralizado (`max-width: 400px`, `--shadow-lg`, padding 24) com símbolo de 64 px,
  "Real" em 32 px, a assinatura em apoio, E-mail, Senha, botão principal "Entrar" de largura total e a linha
  "É a mesma conta do Aranda e do Manga.".

## 11. Conferência

- Capturar em 390, 820 e 1280 px, claro e escuro, com `?demo`, antes e depois. Nas capturas, abrir o
  navegador com `locale: 'pt-BR'`: sem isso os campos de data aparecem em formato americano (12/21/2026), o
  que é do navegador de teste e não do app.
- Conferir à parte: semana estourada (livre negativo), primeiro uso (sem renda), listas vazias, nome de item
  com 40 caracteres, valor de seis dígitos no cartão principal em 390 px (não pode quebrar nem cortar).
- Não há valor de cor fora das variáveis da seção 6 no CSS nem em `style=""` no `app.js` (hoje há
  `#1D2A3A`, `#FFB29E` e `var(--coin)` em linha).
