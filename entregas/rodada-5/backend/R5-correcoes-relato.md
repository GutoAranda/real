# Rodada 5, correções dos achados da revisão: relato do Rafa (22/12/2026)

Resumo e tabela por ordem: `ESTADO.md`, seção "Correções da revisão". Saída dos roteiros no fecho:
`entregas/rodada-5/backend/R5-fecho-roteiros.txt` (Real `ffd547d`, Manga `d39f9a1`, Aranda `f56f487`).

## Dinheiro: o que ainda muda sozinho (R5-03b, espera a Claudia)

A semana de 28/12 a 03/01 muda no dia 1 para quem não guardou exatamente a parcela. Exemplos fictícios, travados no
`npm test` (`web/src/rodada5.test.js`, "R5-03b"):

| Caso | Em 31/12 | Em 01/01 |
|---|---|---|
| A (sobram 3.349,60; meta 2.500,00 com 350,00 até mai/27), não guardou | 675,45 | 668,51 |
| A, guardou os 358,34 | 675,45 | 675,45 |
| C (sobram 2.400,00; meta 900,00 até mar/27), guardou os 900,00 de uma vez | 491,13 | 512,90 |
| C, não guardou | 491,13 | 483,87 |

Os cenários A e C da Bia não estão em arquivo do repositório: refiz os dois pelos números do achado (batem todos).
Recomendação: aceitar o salto e avisar na tela ("a partir de 1º de janeiro, sua parcela passa a ser R$ 430,00"). A outra
opção (supor o guardado de verdade para o mês seguinte) faz o valor da semana da virada subir quando a pessoa guarda a
parcela, que é justamente o que a R5-03 proibiu.

Outro ponto de dinheiro que achei e não é defeito novo: a soma das semanas de um mês pode passar do livre do mês em 1 ou
2 centavos (4 semanas de 672,63 = 2.690,52 para um livre de 2.690,50), porque cada semana é arredondada sozinha. Já era
assim; a R5-03d só acertou o meio centavo de cada semana.

## Mesma causa nos três apps

| Causa | Real | Manga | Aranda |
|---|---|---|---|
| Editar o guardado sem linha no histórico (R5-03a) | corrigido | não se aplica (não tem meta de dinheiro) | não se aplica |
| Soma de dinheiro em ponto flutuante (R5-03d) | corrigido na semana | não olhei | não olhei |
| Cópia do aparelho única para todas as abas (R5-04a) | corrigido | **existe, não corrigido** | **não verifiquei** (a fila é do IndexedDB, uma só para as abas; li só `App.jsx:165-170`) |
| Documento gravado por cima do da conta (R5-07d) | não se aplica (mescla por item) | corrigido | não se aplica, pela leitura do Léo |
| E-mail fictício em domínio registrável (R5-05b) | corrigido | não achei nenhum | não achei nenhum |
| Relógio atrasado renova o prazo (R5-07e) | registrado | registrado | registrado |

Pronto para virar ordem (não toquei):

| Arquivo:linha | Correção de uma linha |
|---|---|
| `manga/web/src/app.js:78` (`cacheLocal`) | gravar a fila da aba em `manga:pend:<aba>` e adotar ao abrir, como `tabCopy` e `adoptTabs` do Real; hoje a aba que salva depois regrava `manga:v1` sem a pendência da outra |
| `treinos/web/src/App.jsx:165-170` (`logout`) | antes de `wipeLocal`, perguntar às outras abas e reler a fila; falta teste com duas abas (S2 e S10) |
| `manga` e `treinos`, conferência `abas` do `scripts/tres-apps.cjs` | acrescentar S2 e S10 de cada um quando a correção existir |

## R5-04a: o que mudou no armazenamento

Tabela de ameaças e de casos: `entregas/rodada-5/backend/R5-04a-ameacas-e-casos.md` (não validada pelo Léo antes).
Chaves novas: `real:pend:<aba>` (só o que falta enviar; some ao enviar; botão Sair apaga todas) e `real:saiu` (id da
conta e hora da última saída pelo botão; sem dado financeiro; fica até a próxima saída pelo botão).

Entrada hostil testada (`tabCopies`, 18 formas): valor nulo, número, texto, lista, objeto vazio; `uid` número, vazio ou
ausente; `pend` texto ou nulo; `docs` lista, nulo ou texto; ids com HTML, `__proto__`, `constructor`, mês 13, número e
nulo; corpo de documento que é texto ou lista; `pend` vazio. Todas vão para o descarte. `leftByButton`: 11 formas de
marca torta, todas recusadas. Data no futuro, zero, negativa, texto ou nula: vale "agora".

O que mudou de comportamento além do pedido: a aba que volta ao foco adota também a fila de uma aba que ainda está
aberta (não só das fechadas). Não perde nada (as duas enviam a mesma mescla por item), e o aviso de saída passa a dizer
"nesta aba e em outra aba" nesse caso.

## R5-05a: o que cada padrão recusa

| Campo | Cobre agora | Continua de fora (declarado no README e em `NAO_COBRE_R5_05A`) |
|---|---|---|
| Telefone | 9 separado, travessão, antes da palavra PIX, depois de `PIX*` | sem DDD; linha que não é PIX |
| E-mail | acento, apóstrofo, cortado sem `.com`, espaço antes da arroba | por extenso; "(arroba)" |
| CPF | hífen entre os blocos, ponto ou travessão no fim, espaço antes do hífen, 15 dígitos com zeros, 10 dígitos em transferência | vírgula, sublinhado, espaço dos dois lados do hífen, 10 dígitos fora de transferência |
| CNPJ | ponto no fim, espaço em volta da barra, hífen entre blocos, 15 dígitos com zero | com letras e espaços; com 8 letras antes da barra |
| Deixa de mascarar | `DEZEMBRO/2026-12`, `SERVICOS/2026-12`, `21-12-2026 1030`, `21.12.2026 1030` | |

Mascara a mais, de propósito: `palavra@palavra` (forma de e-mail cortado), 10 dígitos em linha de pagamento, 15 dígitos
começando por zero, 10 dígitos em linha com PIX também antes da palavra.

## Tela (R5-06c, d, e)

Medição em 360, 390, 820 e 1280 px, claro e escuro: `scripts/medir-achados-360.cjs`, saída e 8 capturas em
`entregas/rodada-5/frontend/R5-06-achados-theus/`. Abri 2 das 8 capturas (360 claro, foco 390 escuro); as outras 6
não abri, valem pela medição. A correção sugerida para o cabeçalho (`.page-head.one`) cortava o título
("14 a 20 dez" com reticências) em 360 e 390 px quando a pessoa está em outra semana e aparece o botão "Esta semana":
por isso ficou só na semana de hoje.

## Não verifiquei

- Navegador de verdade com aba congelada em segundo plano (a "aba surda" é simulação), celular de verdade, conta de verdade.
- Casos 3 e 4 do Léo na R5-07 na tela (o 4 tem teste de unidade; o 3 não tem nada).
- Linhas de lista com botão e nome de 40 caracteres em 360 px (Reservado com "Feito", Planos com "Definir custo").
- Leitor de tela no aviso refeito de "Sair mesmo assim".
- `npm test` não foi rodado entre os três commits de tela (R5-06c, d, e): rodei antes do primeiro e depois do último.
- Os textos novos de tela ("Apareceu mais uma alteração enquanto este aviso estava aberto."; no Manga, "A conta ainda
  não respondeu. O que você registrar agora é somado aos seus dados quando ela responder.") não passaram pelo Theus.

## Além do pedido

- `scripts/abas-saida.cjs`: o roteiro de investigação do Léo virou roteiro com assert (8 cenários, sai com 1 se falhar),
  com 3 cenários que ele não tinha: fila adotada por aba nova (S10b), aba fechada depois da adoção (S2b) e saída por
  fora com fila (S11).
- O "Último depósito" do cartão da meta passa a mostrar também a edição do "Já guardado" (consequência da R5-03a).

## Erro meu nesta passada

No commit `f6d0a41` troquei `exemplo.com` por `exemplo.test` no `conferir-tela.cjs` só em metade da linha e quebrei o
passo 11; achei ao rodar o roteiro completo e consertei em `145ae2a`. O `conferir-tela.cjs` regrava capturas da Duda em
`entregas/rodada-5/frontend/R5-06*`; restaurei as dela com `git checkout` depois de cada rodada.
