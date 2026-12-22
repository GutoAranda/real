# Rodada "calmo": ordens

Claudia, 22/12/2026. O dono leu o parecer e respondeu **"pode seguir, Claudia"**: construir o visual calmo com os
quatro ajustes. Frase que guia a rodada toda: **"hoje ele me dá ansiedade só de olhar"**.

- **Onde:** Real em `/home/user/real-calmo`, branch `calmo` (saiu do `open-finance`, commit `196188c`). Aranda em
  `/home/user/gutoaranda/treinos-custo`, branch `custo-na-rotina` (commit `f56f487`). Sem push, sem tocar em `main`.
  Ninguém mexe em `/home/user/real-of`, `/home/user/real` nem `/home/user/gutoaranda/treinos` (outra rodada está lá).
- **Dona do conjunto dos apps nesta rodada:** Rafa (dono do contrato entre os apps).
- **Sequência:** C1 → C2 → C3 → C4 → C5 → C6 → C7. Uma ordem por vez; cada commit passa pelo revisor antes da seguinte.
- **Vale para todas:** `npm test` antes de cada commit; um commit por ordem, com o id no título; dados fictícios;
  nunca chamar Pluggy nem Supabase de verdade; mudança de tela vale em 390, 820 e 1280 px, claro e escuro; dinheiro
  errado na tela bloqueia; textos curtos, gentis, sem jargão e sem culpa; encerrar os processos que abrir.
- **Revisão do Kaká antes de distribuir:** pendente (eu não despacho; quem orquestra passa a tabela por ele).

## Tabela

| Id | Dono (pessoa, repositório, branch) | Pedido do dono que atende | Pronto quando | Comando que prova | Arquivo de referência | Vale para os outros apps? |
| --- | --- | --- | --- | --- | --- | --- |
| **C1** | **Rafa**, Real, `calmo`. Revisora: Bia | "dá ansiedade só de olhar" + ajustes 1 e 2 da Claudia | (a) Existe uma função só que devolve o que a Semana mostra: o número grande ("Sobram R$ 80 até domingo"), a dica ("dá uns R$ 13 por dia") e, na semana estourada, quanto passou e para onde vai. Regras nas decisões D1 e D2, abaixo. (b) A dica nunca pede cor nem aviso: a função não devolve nenhum estado de "passou do dia". (c) Testes com os exemplos de D1 e D2, mais: sobra com centavos, último dia, semana futura, semana passada, 6 dígitos. (d) Invariante testada: dica × dias que faltam nunca passa do número grande. (e) Nenhuma conta antiga muda: os testes de hoje passam sem editar. | `cd /home/user/real-calmo && npm test` (colar a contagem e os nomes dos testes novos) | `web/src/logic.js:599` (`weekInfo`: `free`, `perDay`, `daysLeft`), `:639` (`closeWeek`: destinos `next`, `goal`, `zero`); frase de hoje em `web/src/app.js:445` | Não |
| **C2** | **Theus**, Real, `calmo`. Revisora: Claudia (abro uma a uma) | "o app me dá ansiedade"; o dono só aprova o que vê | (a) Os dois protótipos aprovados entram no repositório, em `prototipos/calmo/` e `prototipos/banco-simples/` (cópia; não editar a origem), já com os 4 ajustes da Claudia. (b) Telas novas desenhadas: Lançar com teclado aberto (data e "entrada extra" à vista, parcelar recolhido); fechar a semana na segunda (esperando o banco, pode fechar, "Fechar assim mesmo"); "Ver como ajeitar"; nova meta; nova conta (com o "+ Tarefa" no toque na conta); Mês; ajustes; Do banco no visual calmo, lista curta com "ver os outros"; "Ver a conta da semana" com centavos e gasto por dia. (c) Estados: erro, foco, desativado, texto longo (nome de 60 letras) e valor de 6 dígitos (R$ 123.456), sem corte nem sobreposição. (d) Fila "um pedido por vez" fechada: a tela mostra no máximo um pedido ao dono; os outros esperam atrás de "ver os outros". (e) Capturas em 390, 820 e 1280, claro e escuro, saídas de roteiro versionado; folha de contato; "abri N de N, commit X"; contraste medido (4,5:1) gravado. (f) Lista de textos de cada tela em `entregas/calmo/design/textos.md`, para a Duda copiar. | `cd /home/user/real-calmo && node scripts/capturar-prototipo.cjs` (roteiro novo; falha se houver aviso por cima, texto cortado ou contraste abaixo de 4,5:1) | Origem, só leitura: `/home/user/real-of/prototipos/calmo/` (`semana.html`, `lancar.html`, `fixas.html`, `metas.html`, `planos.html`, `primeiro.html`, `contraste.txt`) e `/home/user/real-of/prototipos/banco-simples/` (`do-banco.html`, `semana.html`); capturas aprovadas em `/home/user/real-of/shots/para-o-dono/calmo-*.png` e `simples-*.png` | Não nesta rodada |
| **C3** | **Duda**, Real, `calmo`. Revisor: Theus (tela), Bia (números) | "dá ansiedade só de olhar" + ajustes 1, 2 e 3 | (a) Semana igual ao protótipo da C2: número grande "Sobram R$ X até domingo" sem centavos, dica pequena embaixo, nada vermelho por passar da dica. (b) Semana estourada: tom gentil, botão "Ver como ajeitar" abre a tela e a escolha funciona (D2); o aviso da conta que vence na semana continua aparecendo. (c) "Ver a conta da semana" mostra centavos e o gasto por dia. (d) Lançar: valor, data e "entrada extra" à vista; parcelar recolhido; funciona com teclado aberto em 390 px (botão de salvar não fica coberto). (e) Todo número vem da função da C1; a tela não faz conta. (f) `conferir-tela.cjs` atualizado para os textos novos, sem tirar conferência de número. | `cd /home/user/real-calmo && npm test && npm run build && (npx vite preview web --port 4517 &) && node scripts/conferir-tela.cjs 4517` (resultado gravado em `entregas/calmo/` com o commit) | `web/src/app.js:430` (`vSemana`), `:445` (frase do cartão), `:463` ("Gasto por dia"), `:714`–`:728` (`openEntry`, `drawEntry`), `:948` (`drawClose`); `web/src/styles.css` | Não |
| **C4** | **Duda**, Real, `calmo`. Revisor: Theus | "dá ansiedade só de olhar"; "a equipe fala complicado" | (a) "Fixas" vira "Contas" em todo texto que o dono lê (barra, títulos, avisos, mensagens); os dados gravados não mudam de nome. (b) Planos continua na barra. (c) "+ Tarefa" sai da Semana e aparece ao tocar na conta, em Contas. (d) Metas: data prevista na linha pequena. (e) Primeiro uso igual ao protótipo. (f) Centavos só em "Ver a conta da semana" e nas folhas de digitar valor. (g) Nenhuma tela perde número: lista "antes e depois" de cada valor em `entregas/calmo/frontend/C4-numeros.md`. | O mesmo da C3, mais `grep -n "Fixas" web/src/app.js web/index.html` (colar o que sobrou e dizer por que cada um fica) | `web/src/app.js:383` (`DEST`, barra), `:483` (`vPlanos`), `:503` (`vFixas`), `:519` (`vMetas`), `:542` (`vMes`), `:437` (primeiro uso), `:66` (`?demo=vazio`) | Não |
| **C5** | **Duda**, Real, `calmo`. Revisores: Theus (tela), Bia (regra da segunda), Léo (lê antes: mexe na tela de integração) | "eu confiro as datas do que entrou automático?" + ajuste 4 | (a) Do banco no visual calmo: poucas linhas e "ver os outros"; botão "Não é gasto"; somem "só observando", "Ensine o Real", aprovação em lote e perguntas uma a uma. (b) A tela diz até que dia o banco está contado ("O banco está contado até sábado, 19/12"). (c) Etiqueta "confira o dia" em gasto de domingo e de segunda. (d) Fechar na segunda: regra em D3, com teste. (e) Sem banco ligado, fechar a semana segue como hoje, sem espera. (f) `conferir-of.cjs` atualizado; os números do exemplo D6 continuam os mesmos (livre 155,10; a conferir 114,90; 500,00 fora da conta). | `cd /home/user/real-calmo && npm test && npm run build && (npx vite preview web --port 4970 &) && node scripts/conferir-of.cjs 4970` | `web/src/of-tela.js:65` (`ordemFila`), `:78` (`resumoAuto`), `:89` (`cincoDatas`), `:100` (`emDiaAte`); `web/src/app.js:1209`–`:1266` (`drawOfq`, `drawOfSabe`), `:1453` ("só observar") | Não |
| **C6** | **Rafa**, Aranda (`/home/user/gutoaranda/treinos-custo`, `custo-na-rotina`) e Real (`calmo`). Léo lê o plano **antes** da construção; Bia revisa depois | "a tarefa com custo parece unilateral do real para o aranda, o inverso acontece? deveria" | (a) No Aranda, ao criar ou editar a tarefa na Rotina há o campo "Quanto custa?" (vazio = sem custo). (b) O Real recebe sozinho: ao abrir ou voltar para a frente, a tarefa aparece como reservada na semana em que cai, sem o dono digitar nada no Real. (c) O sentido de hoje continua: custo posto no Real aparece no Aranda. (d) Regra de quem vale em D4, com teste nos dois repositórios. (e) `INTEGRACAO.md` do Real e o comentário de `web/src/data/real.js` do Aranda atualizados (hoje dizem "só leitura"). (f) Roteiro do conjunto passa. (g) Sem SQL novo; se precisar, **pare e me avise** (banco de produção é decisão do dono). | Aranda: `cd /home/user/gutoaranda/treinos-custo && npm test`. Real: `cd /home/user/real-calmo && npm test`. Conjunto: `cd /home/user/real-calmo && ARANDA_DIR=/home/user/gutoaranda/treinos-custo node scripts/tres-apps.cjs --saida entregas/calmo` (Manga no caminho padrão, só leitura para montar; **suposição, confirme antes de começar** que montar não escreve lá; se escrever, copie o Manga para uma pasta sua) | Aranda: `web/src/components/Todos.jsx:93` (`TodoAdd`), `:232` (`TodoSheet`), `:38`–`:47` (criar tarefa; `todo_plan` em `user_settings`); `web/src/data/real.js:1`–`:8` ("SÓ LEITURA"); `web/src/real.js`. Real: `INTEGRACAO.md:86`–`:94` (A1 a A6), `:119` (R1), `:126`–`:130` ("Só leitura… o caminho é escrever no documento dele e o Real ler"); `web/src/app.js` `loadExt`, `cleanExt`; `web/src/logic.js:687` (`reconcile`) | Manga: não se aplica (já escreve `spent` no próprio documento, R4) |
| **C7** | **Bia**, Real `calmo` e Aranda `custo-na-rotina`. Auditoria de fecho: Kaká | "dá ansiedade só de olhar": o dono precisa ver o antes e o depois | (a) Um cenário fictício só, escrito em arquivo, aplicado no antes (`196188c`) e no depois (último commit do `calmo`). (b) Capturas das telas da C3, C4 e C5 nos 3 tamanhos e 2 temas, antes e depois, lado a lado. (c) Tabela de números: cada valor do cenário refeito à mão, comparado com a tela do antes e do depois; diferença só onde uma decisão desta rodada explica. (d) C6 conferida no navegador: custo criado no Aranda aparece no Real e o contrário. (e) "abri N de N, commit X"; lista do que não verificou. (f) Qualquer número errado: para e devolve com o valor na primeira linha. | `cd /home/user/real-calmo && node scripts/conferir-calmo.cjs` (roteiro novo, versionado; grava em `entregas/calmo/qa/` com os dois commits) e os três comandos das ordens C3, C5 e C6 | `scripts/capturar.cjs`, `scripts/conferir-tela.cjs`, `scripts/conferir-of.cjs`, `scripts/tres-apps.cjs`; modelo de relato em `entregas/open-finance/qa/relato.md` | Aranda: só a parte (d) |

## Decisões que as ordens usam (com a conta refeita)

**D1. O número grande e a dica.**
- Número grande = o que sobra na semana (`free` de `weekInfo`), em reais inteiros, **arredondado para baixo**: nunca
  prometer dinheiro que não existe. Sobra entre R$ 0,01 e R$ 0,99: "Sobra menos de R$ 1".
- Dica = sobra ÷ dias que faltam (contando hoje), também para baixo. No último dia, ou se der menos de R$ 1, a dica não
  aparece.
- Exemplo: a semana vale R$ 300,00, já saíram R$ 219,50. Sobram 80,50 → tela: **"Sobram R$ 80 até domingo"**. Hoje é
  terça: faltam 6 dias (terça a domingo). 80,50 ÷ 6 = 13,41 → **"dá uns R$ 13 por dia"**. Confere: 13 × 6 = 78, não
  passa de 80. Em "Ver a conta da semana": R$ 80,50.
- Gastar R$ 30 num dia com dica de R$ 13 não muda cor nem cria aviso: amanhã a dica só fica menor.

**D2. Semana estourada: para onde vai o que passou.**
- Quanto passou aparece em reais inteiros, **arredondado para cima** (não esconder furo).
- Exemplo: a semana vale R$ 300,00, saíram R$ 320,40. Passou 20,40 → tela: "Passou R$ 21 nesta semana".
- "Ver como ajeitar" oferece duas saídas, e a tela diz a consequência de cada uma:
  1. **"Tirar da semana que vem"** (sugerida): a próxima semana, de R$ 300,00, começa com R$ 279,60. É o destino `next`
     que já existe.
  2. **"Deixar assim"**: as semanas não mudam; os R$ 20,40 saem do que ia sobrar no fim do mês. É o destino `zero`.
     **Suposição, Rafa confirma com teste antes de escrever o texto:** que com `zero` o mês termina R$ 20,40 abaixo.
- A escolha feita no meio da semana fica guardada e vale no fechamento de segunda; dá para trocar até lá. Sem escolha,
  vale "Deixar assim" (é o que o app faz hoje), e a tela diz isso. Nunca dar a entender que o furo some.
- Tirar de uma meta para cobrir o furo: **fora desta rodada** (mexe na conta das metas); vai para o backlog do Kaká.

**D3. Fechar na segunda.**
- Com banco ligado: a semana fecha na segunda, depois que o banco trouxer o domingo (banco contado até domingo ou
  depois). Enquanto não trouxer: "Esperando o banco trazer o domingo."
- "Fechar assim mesmo" aparece quando a segunda inteira passou sem o banco atualizar (a partir de terça, 0h). Conto
  as 24 h a partir do começo da segunda, para não depender de relógio guardado.
- Exemplo: semana de 14 a 20/12. Segunda 21/12, banco contado até sábado 19 → espera. Banco chega a 20 → pode fechar.
  Terça 22/12, banco ainda no 19 → aparece "Fechar assim mesmo".
- Sem banco ligado: nada de espera, fecha como hoje.

**D4. Custo dos dois lados: quem vale.** (reescrita em 22/12/2026 com o texto do Léo, parecer em `projetos/F-fecho-roteiros.txt`)
- O Aranda grava o custo da tarefa no documento `plan` do Real, só no item daquela tarefa (R5), e o Real lê. Vale o custo mexido
  por último, de qualquer lado, inclusive quando a última mexida foi tirar o custo. Uma tarefa tem no máximo um custo em aberto.
  Tarefa já lançada ou "não gastei" não muda. Parecer do Léo: aprovado, com F6-L1 e F6-L2 corrigidas antes de publicar.
- Exemplo: tarefa "Cortar o cabelo", sábado. No Aranda, custo R$ 60 → o Real reserva R$ 60 na semana, sozinho. Depois,
  no Real, o dono troca para R$ 70 → o Aranda mostra R$ 70. Depois, no Aranda, apaga o custo → a reserva sai do Real.
- Tarefa que se repete: o custo vale para uma ocorrência só (limite já conhecido, `INTEGRACAO.md:200`); a tela do
  Aranda diz isso em uma linha.

## Fora desta rodada (com o motivo)

- Cartão de crédito: o dono não usa por enquanto.
- Tirar de uma meta para cobrir semana estourada: mexe na conta das metas; pede rodada própria.
- Visual calmo no Aranda e no Manga: esta rodada é do Real; no Aranda entra só o campo do custo.
- Publicar, push e qualquer SQL em banco de verdade: decisão do dono, peço eu.

## O que eu não verifiquei ao escrever

- Os números de linha foram conferidos por busca no commit `196188c` (Real) e `f56f487` (Aranda); não rodei os roteiros.
- Não abri as capturas do protótipo nesta tarefa (abri no parecer anterior); a C2 parte dos arquivos, não da minha memória.
- `scripts/capturar-prototipo.cjs` e `scripts/conferir-calmo.cjs` ainda não existem: são entregas da C2 e da C7.
- Se montar o conjunto (`tres-apps.cjs`) escreve na pasta do Manga: não conferi (marcado como suposição na C6).
