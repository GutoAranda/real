# Pendências do Real

## Rodada 2, front-end (21/12/2026)

Estado depois das ordens D1 e F1 a F8, conferido no modo demonstração (`?demo`), com dados fictícios, sobre o build
de produção servido por `vite preview`. O que vem depois deste bloco é a auditoria da rodada 1, mantida como estava.

**Atenção: houve novo envio ao GitHub.** Enquanto o front-end estava parado no meio da rodada, o trabalho parcial
foi posto em commit (`7248f4c`) e enviado: `git reflog show origin/inicio` mostra um quinto "update by push", em
`7248f4c`. O front-end não fez esse envio. A regra da rodada era nenhum push; o dono precisa saber e dizer se foi a
pedido dele. O `main` não foi tocado.

| Ordem | Status | Evidência |
|---|---|---|
| D1 DESIGN.md | Feito | Seções 4, 5, 7, 8, 9 e 10 atualizadas; 12 (Fechamento da semana) e 13 (Grupos lembrados) novas; 14 registra o que a implementação acrescentou. |
| F1 Segurança na tela | Feito | Todo dado passa por `esc()`, `int()` ou `pct()`; política de conteúdo no `index.html`, travada por `csp.test.js`. Passo 8 do roteiro: cópia fictícia com HTML em id e em dia é recusada; posta direto na memória, 5 telas e 10 folhas não executam nada. |
| F2 Impacto | Feito | Respiro de 160 px medido no fim da rolagem (celular e tablet); símbolo com borda no escuro; "+ Lançar" escuro na barra lateral; "− R$" no prefixo. |
| F3 Acabamento | Feito | Passo 10 do roteiro; captura dos seis dígitos refeita sem a mensagem por cima. |
| F4 Defeitos do QA | Feito | Um passo por item (a) a (h), mais a Entrada. |
| F5 Telas novas e Sair | Feito, com uma parte sem prova | Fechamento e Grupos lembrados exercitados no demo, com o livre conferido. O aviso de "Sair" e o erro do `signOut` não rodam no demo (não há conta): conferidos só por leitura do código e pelo roteiro `troca-de-conta.cjs`, que segue passando. |
| F6 Cosméticos | Feito | Contraste medido: 6,43:1 no claro e 5,97:1 no escuro; sinal "− R$" medido nas 5 telas. |
| F7 MERCADO.md | Feito, sem fonte conferida | A lista existe, mas nenhuma fonte foi aberta: tudo está marcado como suposição. |
| F8 Conferência final | Feito, menos o "nenhum push" | Ver o aviso acima. |

O que continua aberto depois desta rodada:

1. Dono confirma os envios para `origin/inicio` (agora cinco).
2. Aprovação visual do dono pelas capturas `r2-antes-*` e `r2-depois-*` em `shots/`.
3. Conferir as fontes do MERCADO.md.
4. Mudanças no Aranda e no Manga: seguem sem alteração.
5. "Sair" com alteração não enviada e falha do `signOut`: testar com conta de verdade.
6. Guardar a sobra numa meta com prazo muda o valor mensal dela e, por isso, o livre da semana seguinte sobe um pouco (no demo, de 57,93 para 60,41). É a conta certa, mas a tela não explica. Dono: design.
7. Regra apagada em "Grupos lembrados" pode voltar pelo outro aparelho (decisão 4 do back-end, não corrigida).
8. Depois de fechar uma folha, o app desfaz uma entrada do histórico do navegador. Trocar o endereço à mão nos 60 ms seguintes pode cair na tela anterior. Só o roteiro automático consegue ser tão rápido; ficou uma pausa nele.
9. A política de conteúdo libera estilo em linha (`style-src 'unsafe-inline'`), porque as barras usam `style=""` para a largura. Script continua restrito.

Auditoria da rodada 1, feita em 21/12/2026 no modo demonstração (`?demo`), sobre o commit `d620d29` do branch `inicio`.

O que eu mesmo rodei:

- `npm test`: 31 de 31 passam.
- Build de produção já pronto em `web/dist` (não refiz), servido na porta 4183.
- `scripts/conferir-tela.cjs`: 21 conferências passam, sem erro no console.
- `scripts/sync-dois-aparelhos.cjs`: passa (11 gravações, 1 recusada por `updated_at`).
- Roteiro meu, independente: 5 telas, 3 tamanhos (390, 820, 1280 px), 2 temas. Sem rolagem lateral, sem erro no console, menor texto 12 px, nenhum alvo de toque abaixo de 44 x 44.
- Teste da contagem dupla (B1) contra o código anterior: falha com 155,50 no lugar de 35,50. No código atual, passa.

Não verificado, por falta de acesso à conta: entrada com senha, Supabase de verdade, leitura e escrita reais no Aranda e no Manga, instalação no celular, leitor de tela.

## Diferença entre relato e realidade (topo)

1. **Houve envio ao GitHub.** Os relatos dizem "nada publicado", mas o registro do git mostra 4 envios para `origin/inicio`, o último às 18:15 UTC, até o commit `6b0bda0`. Isso inclui B1, B2 e B3. O `main` não foi tocado e os 3 commits mais novos (B4 a B7 e todo o front-end) estão só no aparelho. Quem enviou e com que autorização: não verificado. O dono precisa confirmar se foi a pedido dele.
2. **Captura do valor de seis dígitos está coberta.** Em `conferir-seis-digitos-nome-longo-cel.png` a mensagem "Gasto registrado." fica em cima do número. O roteiro mede e passa, mas a imagem não serve de prova. Refazer a captura depois que a mensagem sumir.
3. **"R$" do cartão principal está em Jost 400.** A ordem F2 pede Jost sempre em 500. Diferença pequena.

## Ordens da rodada 1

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

## Pedido original do dono

| Pedido | Status | Evidência ou o que falta |
|---|---|---|
| Nome Real, com marca, símbolo e ícone | Feito, falta aprovar | Símbolo novo em todo lugar. Falta o dono aprovar pelas capturas e ver o ícone instalado no celular. |
| Revisar todo o design, bem parecido com o Aranda | Feito, falta aprovar | Paleta, fontes, pesos e estrutura do Aranda aplicados. Falta comparação lado a lado com o Aranda aberto (ele exige conta) e a aprovação do dono. |
| Celular, tablet e PC, claro e escuro | Feito | Capturas nos 3 tamanhos e 2 temas. |
| Melhorias de front-end, back-end, design e projeto | Parcial | Rodada 1 entregue. Falta revisão de segurança, QA independente e os itens do backlog abaixo. |
| Recursos de apps similares do mercado | Parcial | Quatro recursos entraram (F9). Não há lista escrita no repositório com o que foi avaliado e o motivo de cada decisão. |
| Mudanças no Aranda e no Manga | Faltando | Os dois repositórios seguem sem alteração e sem branch novo. |
| Aranda: atividade na rotina com custo | Parcial | Funciona no demo. Escrita real em `todos` não verificada. O Aranda não mostra o custo. |
| Integração com o Manga | Parcial | Só leitura da lista de compras. O Manga não recebe nada do Real. |
| Planejar por semana, lançar na hora, importar extrato | Feito | Telas e testes. Extrato só testado com arquivos fictícios. |
| Fixas, assinaturas, parcelas | Feito | Inclui vencimentos da semana e compra parcelada. |
| Dívidas | Parcial | Dívida com juros e fatura de cartão não são tratadas. |
| Metas de reserva | Feito | Sem mudança de função nesta rodada. |

## Backlog (em ordem)

Precisa:

1. Dono confirma os envios para `origin/inicio`. Dono: o dono. Aceite: resposta registrada aqui.
2. Aprovação visual. Dono: o dono. Aceite: símbolo, paleta e layout de PC aprovados pelas capturas `depois-*`.
3. Fechamento da semana na tela (a conta do B6 está pronta). Dono: front-end. Aceite: semana encerrada pede destino da sobra; os três destinos e o estouro conferidos no demo.
4. Aranda mostra o custo. Dono: front-end, em branch novo do Aranda. Aceite: tarefa com custo exibe o valor e um atalho para o Real; testes do Aranda passam.
5. Manga e Real nos dois sentidos. Dono: front-end, em branch novo do Manga. Aceite: a lista mostra o valor reservado; ao concluir a compra, o valor pago chega ao Real.
6. Atalho entre os três apps. Dono: front-end. Aceite: de cada app se chega aos outros dois em um toque.
7. Revisão de segurança e privacidade. Dono: segurança. Aceite: ids vindos de "Restaurar de arquivo" escapados no HTML (hoje vão sem escape); regras de acesso do SQL revistas; saída da conta limpa os dados do aparelho.
8. Pesquisa de mercado escrita. Dono: CEO. Aceite: lista de recursos avaliados, cada um com "entra", "depois" ou "não", e o motivo.
9. QA independente. Dono: QA. Aceite: o roteiro roda por alguém que não escreveu a tela; captura dos seis dígitos refeita.
10. Respiro do "+ Lançar" no celular. Dono: design decide, front-end aplica. Aceite: no fim da rolagem o botão não cobre o último cartão (hoje cobre nas capturas da Semana).
11. Dois botões verdes no PC ("+ Lançar" e o principal do cabeçalho). Dono: design. Aceite: decisão registrada no DESIGN.md.
12. "R$" do cartão principal em Jost 500. Dono: front-end.
13. Sincronização: duas edições do mesmo item. Dono: back-end. Aceite: depósitos na mesma meta em dois aparelhos se somam; "pago" de meses diferentes na mesma fixa não se perde. Hoje vence a edição mais recente inteira.
14. Campo `task` na fixa (criado pelo front-end). Dono: back-end. Aceite: confirmado que passa pela mescla sem perda.

Seria bom (decisão do CEO):

15. Aviso de conta a vencer por notificação.
16. Dívida com juros e fatura de cartão.
17. Tarefas repetidas do Aranda com custo.
18. Histórico: comparar semanas e meses, busca de lançamentos.
19. Poda das marcas de exclusão da sincronização.
20. Reduzir o JS (310 kB; a maior parte é a biblioteca do Supabase).

## Riscos

- Tudo que toca a conta real está sem verificação. O primeiro uso pode revelar erro de permissão, principalmente ao criar tarefa no Aranda.
- A sincronização nova nunca rodou contra o Supabase de verdade. Se o filtro por `updated_at` não bater, ela grava sem a conferência depois de 3 tentativas (ainda mesclada).
- A sincronização confia no relógio de cada aparelho.
- "Restaurar de arquivo" aceita ids de fora do app, e eles vão para o HTML sem escape.
- Mudar o Aranda e o Manga é mexer em apps em uso: exige branch, testes dos próprios apps e aprovação.
- Importação só testada com arquivos fictícios; o formato do banco do dono pode não ser lido.

## Depende do dono

- Confirmar se os envios para `origin/inicio` foram a pedido dele.
- Aprovar por capturas: símbolo e ícone, paleta, layout de PC.
- Testar com a conta real em dois aparelhos: um lançamento feito num aparece no outro ao reabrir.
- Testar um extrato do próprio banco, sem enviar o arquivo a ninguém.
- Autorizar e publicar as mudanças no Aranda e no Manga quando existirem.
- Dizer se cartão de crédito e dívida com juros entram.
