# Pendências do Real

## Rodada 3, front-end (Duda, 22/12/2026)

Estado depois das ordens F1 a F8, conferido no modo demonstração (`?demo`, dados fictícios) e, para sessão e saída, com
servidor de mentira (`troca-de-conta.cjs`), sobre o build de produção em `web/dist`. Nada foi conferido na conta real.
O bloco seguinte (auditoria da rodada 2) fica como a Kaká escreveu.

| Ordem | Status | Evidência |
|---|---|---|
| F1 Ajustes do design | Feito | Passo 15 do `conferir-tela.cjs`: 246 trechos de segunda linha, nenhum partido (5 telas, 3 tamanhos, 2 temas); cabeçalho de Fixas com 56 px em 390 px nos 12 meses; ordem de "Mês e ajustes"; caixa desativada; menores. DESIGN.md, seções 10 e 13. Capturas `r3-antes-*` e `r3-depois-*`. |
| F2 Valor típico do mercado | Feito | Passo 16: 260 para 300 muda a ida não ajustada e o Reservado (385 para 425); vazio recusado embaixo do campo. |
| F3 A tela segue o endereço | Feito | Passo 17: endereço digitado, Semana > Fixas > Metas > voltar, folha aberta, recarregar com folha aberta. |
| F4 Atalhos entre os apps | Feito na demonstração; desligado na conta | Passo 18 e capturas `r3-f4-atalhos-*`. O `base` do Aranda e do Manga é `'./'`: sem caminho definido, o atalho não aparece na conta (conferido em `troca-de-conta.cjs`). |
| F5 Textos e casos de borda | Feito | Passo 19, um trecho por item, e capturas `r3-f5-*`. |
| F6 Sair | Feito, com servidor de mentira | `troca-de-conta.cjs`, casos 10 a 13. |
| F7 MERCADO.md | Feito | Cada linha com "Fonte:" (endereço, data, trecho) ou "Suposição:". 11 páginas abertas em 22/12/2026. |
| F8 Fecho | Feito | Testes, build, os seis roteiros e as capturas; nenhum push meu. |

O que esta rodada descobriu ou deixou aberto:

1. **Atalhos esperam uma decisão do dono.** Falta dizer em que pasta do endereço comum fica cada app. Com isso, o `base`
   de cada `vite.config.js` vira caminho absoluto e o valor é copiado para `web/src/irmaos.js`. Até lá o atalho só existe
   na demonstração. Dono: o dono; depois, front-end.
2. **Sair sem rede não falha: sai.** A biblioteca do Supabase encerra a sessão deste aparelho mesmo sem internet (caso 12
   do roteiro). A mensagem "Não foi possível sair agora…" só aparece se o aparelho não conseguir apagar a sessão (caso
   13, com armazenamento de mentira com defeito). O texto da seção 14 do DESIGN.md continua certo, mas é mais raro do que
   parecia.
3. **O roteiro `conferir-tela.cjs` só passava no dia em que foi escrito** (valores exatos que dependem de "hoje"). Agora
   ele fixa o relógio do navegador em 21/12/2026; outro dia pode ser passado como segundo argumento.
4. **Valor típico do mercado x histórico.** Com idas ao mercado já lançadas, a estimativa é a mediana das últimas
   (`marketEstimate`), e o campo "valor típico" só vale enquanto não há histórico. A tela não explica isso. Dono: design.
5. **Ida ajustada à mão antes desta versão** não tem a marca nova (`adj`) e acompanha o valor típico uma vez. Só vale
   para dados antigos; hoje não há uso real.
6. **Cópia com dois grupos de mesmo nome é recusada.** Uma conta que já tivesse dois grupos iguais (criados antes da
   trava da rodada 2) não conseguiria restaurar a própria cópia sem renomear um deles antes de exportar.
7. **Grupo apagado e "Outros".** Lançamento de grupo apagado aparece com o nome "Outros", mas em "Por grupo" não soma
   com o grupo Outros de verdade: pode haver duas linhas "Outros". Não é desta rodada; ficou anotado. Dono: back-end.
8. **Em 320 px** um trecho da segunda linha pode ser cortado com reticências (nunca partido), e o título de Fixas quebra
   de linha. Fora dos três tamanhos pedidos.
9. **Aranda e Manga seguem sem alteração** (não era desta ordem).
10. **Fontes do mercado:** só páginas de divulgação, lidas por ferramenta; nenhuma central de ajuda brasileira.

## Auditoria da rodada 2 (Kaká, 21/12/2026)

Conferido por mim sobre o commit `e1308c1` do branch `inicio`, no modo demonstração (`?demo`), com dados fictícios,
no build de produção que já estava em `web/dist` (não refiz o build), servido na porta 4183.

O que eu mesmo rodei:

- `npm test`: 46 de 46 passam.
- `scripts/conferir-tela.cjs`: 42 conferências passam, nenhuma falha, nenhum erro no console.
- `conferir-compra-parcelada.cjs`, `abre-sem-rede.cjs` (15 arquivos guardados), `troca-de-conta.cjs` e `sync-dois-aparelhos.cjs`: os quatro passam.
- `scripts/csp-hash.cjs`: "Política em dia".
- Roteiro meu, independente: 5 telas, 3 tamanhos (390, 820, 1280 px), 2 temas. Sem rolagem lateral, sem erro no console, menor texto 12 px, só Jost e Figtree, nada gravado no aparelho no `?demo`.
- Abri a olho 4 capturas: Semana no celular claro e no PC escuro, Fechamento no tablet claro, Grupos lembrados no PC escuro.
- `git status` limpo. `npm run build` não rodei (ordem desta auditoria); vale o relato de quem fez.

Não verificado, por falta de acesso à conta: entrada com senha, Supabase de verdade, leitura e escrita reais no Aranda e no Manga, instalação no celular, leitor de tela.

### Diferença entre relato e realidade (topo)

1. **Houve mais um envio ao GitHub.** `git reflog show origin/inicio` mostra 5 envios; o quinto levou o commit `7248f4c` (trabalho parcial do front-end, mais os 8 commits do back-end e o roteiro de Open Finance). A regra da rodada era nenhum push. Back-end e front-end dizem que não foram eles; quem enviou não está verificado. O `main` não foi tocado e os 4 commits mais novos estão só no aparelho.
2. **Decisão do dono escrita, mas não implementada.** O INTEGRACAO.md (commit `5b97383`) diz que, com os três apps no mesmo endereço, sair de um limpa as chaves dos outros dois e há atalhos entre eles. No código do Real, `leave` apaga só `real:v1`, e não existe atalho para Aranda nem Manga. O contrato descreve o que ainda não roda.
3. **Os vizinhos não foram tocados.** Aranda segue em `main` (`9d3ca8d`) e Manga em `claude/manga-inicial` (`e4b5c66`), sem branch novo e sem alteração. O pedido 5 do dono continua em aberto.
4. **MERCADO.md não tem fonte.** O arquivo existe e está em commit, mas toda linha é "suposição". Cumpre a letra da ordem, não o espírito de "avaliar o mercado".
5. **Commits que não são das equipes.** `71cd074`, `3b69c75` e `5554128` (roteiro de Open Finance em `.claude/workflows/`) e `5b97383` entraram no meio da rodada, sem ordem correspondente e sem revisão.

### Ordens da rodada 2

| Ordem | Status | Evidência |
|---|---|---|
| B1 Validação estrita | Feito | 4 testes novos em `backup.test.js` (os cinco casos, formato fechado, ida e volta, item ruim descartado) passam. |
| B2 Data impossível no extrato | Feito | Teste das três linhas passa; passo F4h do roteiro mostra as linhas travadas e com o motivo. |
| B3 Leitura única de valor e inteiro | Feito | 4 testes em `logic.test.js`; passo F4c recusa em 10 campos. |
| B4 Compra parcelada consistente | Feito | Teste dos R$ 100,00 em 3 vezes e `conferir-compra-parcelada.cjs` passam. |
| B5 Cópia local ligada à conta | Feito, só com servidor de mentira | `troca-de-conta.cjs` passa (nada de A em B; lista do Manga sem nome de item). Evento de saída do Supabase real não verificado. |
| B6 Regras de importação | Feito | Teste do PIX, da chave de 40 e do apagar passa. Regra apagada pode voltar pelo outro aparelho (não corrigido). |
| B7 Higiene | Feito | Abre sem rede depois de uma visita; `sw.js` sem `push`; `.gitignore` com `*.local`; comentário do `web/.env` aponta para `supabase/2026-12-21-real.sql`, que existe. Build não refeito por mim. |
| B8 INTEGRACAO.md | Feito, com um furo | Em commit; conferi 20 funções citadas, todas existem. Furo: a seção da decisão do dono (item 2 acima) não aponta função porque não há. |
| Regra "nenhum push" (back e front) | Não cumprida | Item 1 acima. |
| D1 DESIGN.md | Feito | Seções 12 e 13 novas e 14 com o que a implementação decidiu. A seção 14 ainda não passou pelo design. |
| F1 Segurança na tela | Feito | Passos de cópia maliciosa e de política de conteúdo passam; `csp.test.js` passa; `connect-src` do build só com o site e o projeto Supabase. |
| F2 Impacto | Feito, falta aprovar | Medição do fim da rolagem em celular e tablet passa; pílula escura e símbolo com borda vistos nas capturas. |
| F3 Acabamento | Feito, falta aprovar | Passo F3 do roteiro passa. |
| F4 Defeitos do QA (a a h) | Feito | Um passo por item, todos passam. |
| F5 Telas novas e Sair | Parcial | Fechamento e Grupos lembrados: passos passam, 90 capturas `r2-depois-*` (15 telas e folhas x 3 tamanhos x 2 temas). "Sair" com alteração não enviada e erro do `signOut` sem rede: sem prova, só leitura de código. |
| F6 Cosméticos | Feito | Contraste 6,43:1 (claro) e 5,97:1 (escuro); sinal "− R$" num formato só; demais itens no roteiro. |
| F7 MERCADO.md e pendências | Parcial | Em commit e `git status` limpo, mas sem nenhuma fonte conferida. |
| F8 Conferência final | Parcial | Roteiros, testes e capturas ok (78 `r2-antes-*`, 90 `r2-depois-*`). Falha no "nenhum push". Aprovação do dono pendente. |

## Auditoria da rodada 1 (histórico)

Auditoria da rodada 1, feita em 21/12/2026 no modo demonstração (`?demo`), sobre o commit `d620d29` do branch `inicio`.

O que eu mesmo rodei:

- `npm test`: 31 de 31 passam.
- Build de produção já pronto em `web/dist` (não refiz), servido na porta 4183.
- `scripts/conferir-tela.cjs`: 21 conferências passam, sem erro no console.
- `scripts/sync-dois-aparelhos.cjs`: passa (11 gravações, 1 recusada por `updated_at`).
- Roteiro meu, independente: 5 telas, 3 tamanhos (390, 820, 1280 px), 2 temas. Sem rolagem lateral, sem erro no console, menor texto 12 px, nenhum alvo de toque abaixo de 44 x 44.
- Teste da contagem dupla (B1) contra o código anterior: falha com 155,50 no lugar de 35,50. No código atual, passa.

Não verificado, por falta de acesso à conta: entrada com senha, Supabase de verdade, leitura e escrita reais no Aranda e no Manga, instalação no celular, leitor de tela.

### Rodada 1: diferença entre relato e realidade

1. **Houve envio ao GitHub.** Os relatos dizem "nada publicado", mas o registro do git mostra 4 envios para `origin/inicio`, o último às 18:15 UTC, até o commit `6b0bda0`. Isso inclui B1, B2 e B3. O `main` não foi tocado e os 3 commits mais novos (B4 a B7 e todo o front-end) estão só no aparelho. Quem enviou e com que autorização: não verificado. O dono precisa confirmar se foi a pedido dele.
2. **Captura do valor de seis dígitos está coberta.** Em `conferir-seis-digitos-nome-longo-cel.png` a mensagem "Gasto registrado." fica em cima do número. O roteiro mede e passa, mas a imagem não serve de prova. Refazer a captura depois que a mensagem sumir.
3. **"R$" do cartão principal está em Jost 400.** A ordem F2 pede Jost sempre em 500. Diferença pequena.

### Ordens da rodada 1

| Ordem | Status | Evidência |
|---|---|---|
| B1 Extrato reconhece fixas | Feito | Teste falha antes (155,50) e passa depois; no demo, linha casada marca a fixa e o livre só desce R$ 18,50. |
| B2 Sincronização segura | Feito, sem prova no servidor real | Teste dos dois aparelhos passa; simulação em navegador passa; sem SQL novo. Filtro por `updated_at` no Supabase de verdade não verificado. |
| B3 Cópia de segurança | Feito | 4 testes em `backup.test.js`: ida e volta idêntica, arquivo estranho recusado, CSV. |
| B4 Vencimentos da semana | Feito | Teste cobre mês curto, semana em dois meses e fixa paga. |
| B5 Compra parcelada | Feito | R$ 100,00 em 3 vezes soma 100,00; no demo, 33,34 sai da semana. |
| B6 Sobra e estouro (só a conta) | Feito | Teste cobre os três destinos e o estouro; os 16 testes antigos seguem passando. Tela fica para a rodada 2. |
| B7 Higiene | Feito | `git status` limpo; `shots/` ignorada; este arquivo em commit. |
| F1 Marca Real | Feito | Nenhum "Tost" nem moeda com "T" no código; SVG iguais aos do DESIGN.md; 4 PNG nos tamanhos certos; `shots/marca-tamanhos.png`. |
| F2 Variáveis, fontes e escala | Feito, com um desvio | Sem cor fora das variáveis; menor texto 12 px; botões em Figtree. Desvio: "R$" em Jost 400. |
| F3 Estrutura e navegação | Feito | Barra de baixo com 4 destinos até 899 px; barra lateral de 248 px a partir de 900; `aria-current` no ativo; sem `#scroll`. |
| F4 Componentes | Feito | Alvos de 44 x 44 medidos por dois roteiros; folha de 560 px centralizada no PC; capturas das folhas nos 3 tamanhos e 2 temas. |
| F5 Telas e microtextos | Feito, com uma prova fraca | Roteiro acha os textos da tabela; estourada, primeiro uso e vazios capturados. Captura dos seis dígitos coberta (item 2 acima). |
| F6 "Feito" só conclui ao salvar | Feito | Roteiro: fechar a folha deixa a tarefa aberta; salvar e "Não gastei" concluem. |
| F7 Desfazer e confirmação | Feito | Roteiro nos 4 tipos; "Desfazer" visível depois de 6 s; item volta idêntico. |
| F8 Acessibilidade das folhas | Feito | `role="dialog"` com título, foco no primeiro campo, Tab preso, Esc e fundo fecham, foco volta. Leitor de tela real não verificado. |
| F9 Recursos do mercado (a, b, c, d) | Feito | Os quatro exercitados no demo em 390 e 1280 px, com o livre conferido. |
| F10 Conferência final | Parcial | 114 capturas `depois-*`, testes e build ok. A parte "sem push" não se sustenta (item 1 acima). |

## Pedido original do dono (estado depois da rodada 2)

| Pedido | Status | Evidência ou o que falta |
|---|---|---|
| 1. Nome Real, com marca, símbolo e ícone | Feito, falta aprovar | Símbolo em todo lugar, inclusive com borda no escuro. Falta o dono aprovar e ver o ícone instalado no celular. |
| 2. Revisar todo o design, bem parecido com o Aranda | Feito, falta aprovar | Fontes, cores, espaçamento e componentes revistos em duas rodadas; 3 tamanhos e 2 temas conferidos. Falta comparação lado a lado com o Aranda aberto (ele exige conta) e a aprovação pelas capturas. |
| 3. Melhorias de front-end, back-end, design e projeto | Feito no que dá para provar sem a conta | Segurança, QA, validação, sem rede, fechamento da semana. Falta tudo que depende da conta real. |
| 4. Recursos de apps similares | Parcial | 10 recursos entraram e há lista escrita (MERCADO.md), mas sem fonte conferida. |
| 5. Mudanças no Aranda e no Manga | Faltando | Nenhum dos dois foi alterado. Só existe a proposta no INTEGRACAO.md. |
| Aranda: atividade na rotina com custo | Parcial | Funciona no demo. Escrita real em `todos` não verificada. O Aranda não mostra o custo. |
| Integração com o Manga | Parcial | Real lê a lista e já aceita `spent`; o Manga ainda não grava `spent` nem mostra o reservado. |
| Três apps no mesmo endereço (decisão de 21/12) | Faltando | Só o texto no INTEGRACAO.md. Falta limpar as chaves dos três ao sair, os atalhos e conferir a política de conteúdo e o modo sem rede em subpasta. |
| Planejar por semana, lançar na hora, importar extrato | Feito | Telas e testes; fechamento da semana na tela. Extrato só com arquivos fictícios. |
| Fixas, assinaturas, parcelas | Feito | Compra parcelada ligada pelos dois lados. |
| Dívidas | Parcial | Dívida com juros e fatura de cartão não são tratadas. |
| Metas de reserva | Feito | Com "Guardar" e "Retirar". |

## Backlog (em ordem)

Precisa:

1. Dono confirma os 5 envios para `origin/inicio`. Dono: o dono. Aceite: resposta registrada aqui.
2. Aprovação visual. Dono: o dono. Aceite: símbolo, paleta e layout aprovados pelas capturas `r2-antes-*` e `r2-depois-*`.
3. Aranda mostra o custo (R1 e R2 do INTEGRACAO.md). Dono: front-end, em branch novo do Aranda. Aceite: tarefa com custo exibe o valor; testes do Aranda passam.
4. Manga e Real nos dois sentidos (R3 e R4). Dono: front-end, em branch novo do Manga. Aceite: a lista mostra o reservado; ao concluir a compra, `spent` chega ao Real.
5. Mesmo endereço para os três. Dono: back-end e front-end, nos três repositórios. Aceite: sair de um app limpa as chaves dos três; de cada app se chega aos outros dois em um toque; cópia do Manga ligada à conta; roteiro prova.
6. "Sair" com alteração não enviada e erro do `signOut`. Dono: QA. Aceite: roteiro com servidor de mentira cobre os dois casos.
7. Fontes do MERCADO.md. Dono: projetos. Aceite: cada linha com endereço e data da consulta, ou marcada como suposição mantida.
8. Design revê a seção 14 do DESIGN.md e decide se a tela explica a mudança do livre ao guardar a sobra em meta com prazo (57,93 → 60,41 no demo).
9. Concluir tarefa pelo Real grava também a data (achado 1 do INTEGRACAO.md) e leitura de tarefas abertas com mais de 45 dias (achado 2). Dono: back-end.
10. Regra apagada não volta pelo outro aparelho. Dono: back-end.
11. Sincronização: duas edições do mesmo item (depósitos na mesma meta em dois aparelhos). Dono: back-end.
12. Revisão dos commits de Open Finance (`.claude/workflows/open-finance.js`) antes de rodar essa etapa. Dono: CEO e segurança.

Seria bom (decisão do CEO):

13. Aviso de conta a vencer por notificação.
14. Dívida com juros e fatura de cartão.
15. Tarefas repetidas do Aranda com custo.
16. Histórico, comparação entre semanas e busca de lançamentos.
17. Poda das marcas de exclusão da sincronização.
18. Tirar o `style-src 'unsafe-inline'` da política de conteúdo.
19. Trocar de endereço à mão em até 60 ms depois de fechar uma folha pode cair na tela anterior.

## Riscos

- Tudo que toca a conta real segue sem verificação. O primeiro uso pode revelar erro de permissão, principalmente ao criar tarefa no Aranda.
- Mesmo endereço: uma falha em qualquer dos três apps alcança os dados dos três. O Manga ainda não tem a validação nem a limpeza que o Real ganhou.
- Item fora do formato na conta é descartado da memória e some da conta na gravação seguinte. As faixas não foram conferidas contra dados reais.
- Sessão vencida apaga o que não foi enviado, sem perguntar.
- A sincronização confia no relógio de cada aparelho e nunca rodou contra o Supabase de verdade.
- Mudar o Aranda e o Manga é mexer em apps em uso: exige branch, testes dos próprios apps e aprovação.
- Importação só testada com arquivos fictícios; o formato do banco do dono pode não ser lido.
- O que foi enviado ao GitHub sem autorização registrada inclui código parcial.

## Depende do dono

- Dizer se os envios para `origin/inicio` foram a pedido dele.
- Aprovar por capturas: símbolo e ícone, paleta, layout, telas novas.
- Rodar `supabase/2026-12-21-real.sql`, se ainda não rodou. Não há SQL novo nesta rodada.
- Testar com a conta real em dois aparelhos, e um extrato do próprio banco, sem enviar o arquivo a ninguém.
- Autorizar as mudanças no Aranda e no Manga e a publicação dos três no mesmo endereço.
- Dizer se cartão de crédito e dívida com juros entram, e se a etapa de Open Finance segue.
