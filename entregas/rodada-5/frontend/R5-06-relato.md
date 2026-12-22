# R5-06, relato da Duda (front-end)

Commit da correção: `eb5005c` (branch `inicio`, sem push). Evidências geradas sobre o build desse commit.

## O que mudou

| Arquivo | O quê |
| --- | --- |
| `web/src/app.js` | `hideDoneToast()` e a chamada em `valid()`: a mensagem temporária de antes sai quando um campo dá erro. A mensagem com botão (Desfazer) fica. Texto novo do aviso da entrada (`waitNote`). |
| `scripts/conferir-tela.cjs` | Passo 22: os dois estados nos 3 tamanhos e 2 temas, captura que falha com mensagem por cima, folhas de contato, barra de baixo em 360 e 320 px. |
| `scripts/troca-de-conta.cjs` | A frase conferida do aviso acompanha o texto novo. |
| `scripts/medir-toque-duplo.cjs` | Novo. Só mede a guarda de toque duplo; não muda nada. |

Texto novo do aviso da entrada: "Há alterações deste aparelho esperando a conta voltar. Elas são enviadas quando a
mesma conta entrar. Se outra conta entrar neste aparelho, elas são descartadas."

## Provas (comando e saída em arquivo)

- `npm test`: 107 testes, 106 passam, 0 falham, 1 pendente (o todo da R5-03). `R5-06-npm-test.txt`.
- `node scripts/conferir-tela.cjs 4622`: 22 de 22 passos, 69 conferências, nenhum erro no console.
  `R5-06-conferir-tela.txt` e `../conferir-tela-eb5005c-completo.json`.
- O passo 22 no código de antes FALHA ("Valor salvo. 2 idas ao mercado passaram para R$ 200,00." ainda na tela ao
  lado do erro). `R5-06-antes-falha.txt`.
- `node scripts/troca-de-conta.cjs 4622`: "ok: troca de conta". `R5-06-troca-de-conta.txt`.
- Capturas: 22 em `R5-06/` (18 dos dois estados, 4 da barra). Folhas de contato: `R5-06-folha-a-planos-erro.png`,
  `R5-06-folha-a-lancar-erro.png`, `R5-06-folha-b-entrada-aviso.png`, `R5-06-folha-c-barra.png`.
  **Abri 4 de 4 folhas (22 de 22 capturas), commit eb5005c.** Nenhuma com mensagem por cima.

Medidas do passo 22 (por tamanho e tema): o erro do campo fica dentro da janela e não é coberto por faixa fixa
(barra de baixo, rodapé da folha); aviso da entrada com contraste 13,38:1 no claro e 11,11:1 no escuro, botão
Descartar com 44 px de toque, sem rolagem lateral, e sem mostrar valor, nome nem id.

## Barra de baixo em 360 px

Cabe com folga. Largura do rótulo / espaço do item, em px: Semana 43,7/69,6, Planos 35,6/69,6, Lançar 36,6/69,6,
Fixas 27,5/69,6, Metas 33,4/69,6. Uma linha, sem corte, alvo de 44 px ou mais, nas 5 telas, claro e escuro. Em 320 px
também cabe (espaço 61,6 px). Não havia o que corrigir.

## Guarda de toque duplo (GUARD, 500 ms): atrapalha, num caso

Medição em `R5-06-toque-duplo.txt` (`scripts/medir-toque-duplo.cjs`):

- O centro do "Lançar" fica a 10 px do centro do "Salvar" (360, 390 e 820 px). A guarda vale até 30 px.
- Quem toca o "Salvar" no meio e toca o "Lançar" antes de 500 ms tem o toque engolido, sem aviso nenhum:
  100, 200, 300, 400 e 450 ms engolidos; 550 e 700 ms abrem.
- Quem toca o "Salvar" fora do meio (a mais de 30 px do ponto onde vai tocar o "Lançar") não é afetado.

Suposição, não medi: em quanto tempo uma pessoa de verdade toca de novo. O teste que falta é no aparelho do dono,
lançando dois gastos seguidos.

Proposta à Claudia (não mudei): baixar a guarda de 500 para 350 ms. O toque duplo sem querer fica bem abaixo disso
(o passo 13 testa com 40 ms entre os toques), e o segundo lançamento de propósito passa a ser aceito 150 ms mais
cedo. O que isso piora: um toque duplo lento, entre 350 e 500 ms, abriria uma folha Lançar vazia (fecha com um
toque, não grava nada). Custo: uma constante em `web/src/app.js` (linha do `GUARD.t < 500`) e a espera do roteiro
(`lancar`, 550 ms). Alternativa sem mexer no tempo: nenhuma que eu recomende; avisar "toque de novo" seria mais uma
mensagem na tela.

## A mesma causa em outros lugares (CLAUDE.md)

Causa: mensagem temporária de sucesso que continua na tela quando aparece um erro que não passa por ela.

- Real, `valid()` (todas as folhas, o valor típico em Planos e a entrada): corrigido.
- Real, fechamento da semana (`drawClose` com erro): corrigido, mesma chamada. Sem captura própria.
- Real, "Não foi possível restaurar" (folha de erro da cópia): corrigido, mesma chamada. Sem captura própria.
- Real, erro da entrada vindo do servidor (`showLogin` com mensagem): corrigido, mesma chamada. Sem captura própria.
- Real, erro que já sai como mensagem temporária (sem conexão, arquivo grande): não se aplica, uma mensagem troca a outra.
- Manga (`web/src/app.js:346`, `toast`): não olhei se sucesso e erro convivem. O aviso da entrada (linha 516) já diz
  "se outra entrar, são descartadas".
- Aranda (`web/src/pages/Login.jsx:53`): o aviso não fala de outra conta, e ali não se aplica do mesmo jeito: a
  réplica com pendência fica quando outra conta entra (`tres-apps`, caso 3). Mensagem de sucesso x erro: não olhei.

## Não verifiquei

- Aparelho de verdade: tudo foi visto no Chromium do roteiro, em modo demonstração (a entrada, com cópia fictícia
  plantada e a rede cortada).
- Os três lugares corrigidos fora do `valid()` não têm conferência automática nem captura.
- Leitor de tela: o erro tem `role="alert"`; não ouvi a leitura.
- O texto novo do aviso é meu: falta o Theus ler. O Manga diz a mesma coisa com outra frase e mostra a data limite;
  o Real não mostra a data.

## Além do pedido

- A barra foi conferida também em 320 px (o menor aparelho), claro e escuro: cabe, com 61,6 px por item.
- Proposta, não feita: mostrar no aviso do Real "Ficam guardadas até <data>", como o Manga e o Aranda já fazem.
  Depende do prazo de 30 dias, que ainda é suposição à espera do dono.

## Processos

O servidor que abri (`vite preview`, porta 4622, pid 22979) foi encerrado. Ficaram três `vite preview` que não são
meus: pid 794 (`/home/user/real-theus`, desde 02:38), pid 9209 (pasta temporária `antes`, desde 02:54) e pid 22992
(pasta temporária `leo-r5`, desde 04:39). Não mexi neles.
