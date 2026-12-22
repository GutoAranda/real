# R5-06 e desenho novo: revisão de design (Theus), 22/12/2026

**Conclusão: R5-06 aprovada na parte de design (tela e texto); o desenho novo fica, com 4 acertos para o front-end; `DESIGN.md` atualizado.**

- Sobre o build do commit `37c43ed` (código do app igual ao de `eb5005c`). Abri as 82 folhas de contato da 1ª passada (cel 26, 360 px 8, tablet 24, PC 24) e as 11 folhas da 2ª passada que têm cena nova ou corrigida; mais as 4 folhas da Duda.
- Medido no app renderizado (362 capturas, 91 folhas): nenhum texto, contorno de campo ou texto de exemplo abaixo do limite, nos dois temas; nenhuma folha fora da janela; nenhuma rolagem lateral; sobra de 35 px no fim de cada página; 0 erro de console.
- Os três pontos pedidos: dois verdes no escuro, aprovado (são dois papéis, agora escritos no `DESIGN.md`); "Salvar" no escuro, aprovado (7,96:1; com o mouse 9,92:1); barra de cinco itens em 360 px, aprovada.
- Achados (abaixo): anel de foco some no cartão verde; mensagem rápida cobre título e botões no celular em conta de verdade; em 360 px o cabeçalho da Semana quebra e a data de "Vence nesta semana" é cortada.
- Não verifiquei: aparelho de verdade; conta de verdade (folha "Sair sem enviar?", textos de sincronização, erro do servidor na entrada); leitor de tela; seletor de data nativo; estados de passar o mouse e de pressionado; abaixo de 320 px; Aranda e Manga; o texto novo do R5-04.
- Fora desta aprovação: a decisão do tempo da guarda de toque duplo (é da Claudia); qualquer coisa de dado, sessão ou segurança.
- Erro de registro: as mudanças de design estão no commit `08d1f78`, não no `406e56c` citado na ordem e no `ESTADO.md` (`406e56c` só mexe em `scripts/conferir-tela.cjs`).
- Além do pedido: criei `scripts/revisar-design.cjs` (captura tudo, mede contraste, foco, cobertura e monta as folhas). Não alterei código do app.

## R5-06

| Item | Resultado |
|---|---|
| (a) sucesso sai quando o campo seguinte dá erro | Aprovado. Na folha "Lançar" ("Informe o valor.") e em Planos ("Não entendi esse valor. Escreva como 1.234,56."), 3 tamanhos, 2 temas: só o erro na tela. |
| (b) texto do aviso da entrada | Aprovado como está: "Há alterações deste aparelho esperando a conta voltar. Elas são enviadas quando a mesma conta entrar. Se outra conta entrar neste aparelho, elas são descartadas." Diz a consequência antes de a pessoa agir, sem nomear ninguém. Quatro linhas em 390 px, cabe. |
| barra em 360 px | Aprovado: cinco itens, rótulos em uma linha, sem corte (também em 320 px, nas capturas da Duda). |
| guarda de toque duplo | Opinião de design, a decisão é da Claudia: a pílula "Lançar" fica exatamente onde nasce o "Salvar" da folha no celular, então a guarda precisa existir. 350 ms é aceitável desde que o teste de toque duplo continue passando; não medi tempo. |

## Achados para o front-end

1. **Alta. Anel de foco invisível no cartão verde.** Onde: primeiro uso, botão "Informar a renda" (e qualquer botão em `.card.hero:not(.neg)`). Medido: anel `--accent` sobre `--hero` dá 1,00:1 no claro e 2,53:1 no escuro (mínimo 3:1). Correção: `.card.hero:not(.neg) :focus-visible { outline-color: var(--hero-ink); }` (5,04:1). Ver `folhas/cel-26.jpg`.
2. **Média. Mensagem rápida cobre título e botões no celular em conta de verdade.** Onde: até 899 px, sem a faixa de demonstração. Medido em 390 px: a mensagem ocupa de 14 a 59 px e cobre o botão de ajustes (Semana, Mês) e o "Nova fixa" (Fixas) por até 8 s quando tem "Desfazer"; em 820 px encosta no título. Proposta (mudança visual, pede aprovação do dono; não renderizei): até 899 px, `top: auto; bottom: calc(73px + safe-bottom)`; a partir de 900 px fica em cima. Ver `folhas/cel-24.jpg` e `cel-25.jpg`.
3. **Média. Cabeçalho da Semana quebra em duas linhas em 360 px.** Título "21 a 27 dez" numa linha, setas e ajustes na de baixo: cerca de 50 px perdidos antes do cartão do livre. Em 390 px cabe. Já era assim antes do desenho novo. Correção: a Semana usa `.page-head.one` (como Fixas): sem quebra, `h1` de 26 px abaixo de 390 px. Ver `folhas/c360-01.jpg`.
4. **Média. Data cortada em "Vence nesta semana" em 360 px.** A linha mostra "Qua, 23 d..." ao lado do valor e do "+ Tarefa", e o nome quebra. Correção: abaixo de 390 px o botão "+ Tarefa" desce para uma segunda linha, à direita; a data nunca leva reticências. Ver `folhas/c360-01.jpg`.
5. **Baixa, sugestão.** Meta alcançada ("Meta cumprida.") ainda mostra "Guardar" como botão principal verde. Sugestão: quando alcançada, "Guardar" vira botão comum pequeno. Não bloqueia.

## Evidência

Comando: `node scripts/revisar-design.cjs 4877 --commit 37c43ed --saida <pasta>` contra `npx vite preview` do build de `37c43ed`. Saída completa em `revisar-design-37c43ed.txt` (resumo) e `.json` (todas as medições); folhas em `folhas/`.

```
== CONTRASTE ABAIXO DO LIMITE (agrupado por par de cores e tema) ==
nenhum
== ANEL DE FOCO (--accent, 2 px) por fundo ==
[claro] --bg 4.5:1 · --surface 5.04:1 · --surface-2 4.19:1 · --hero 1:1 ABAIXO · --danger-soft 4.12:1 · --info-soft 4.05:1 · --warn-soft 4.2:1 · --text 3.31:1
[escuro] --bg 8.36:1 · --surface 7.22:1 · --surface-2 6.01:1 · --hero 2.53:1 ABAIXO · --danger-soft 6.16:1 · --info-soft 6.24:1 · --warn-soft 5.6:1 · --text 1.78:1 ABAIXO
   cel mensagem-sem-faixa-semana [claro]: cobre button.ico ""
   cel mensagem-sem-faixa-fixas [claro]: cobre button.ico "", button.btn "Nova fixa"
   cel mensagem-sem-faixa-mes [claro]: cobre button.ico ""
== FOLHAS: todas dentro da janela · ROLAGEM LATERAL: nenhuma · CENAS QUE NÃO DEU PARA MONTAR: nenhuma · ERROS NO CONSOLE: nenhum
362 capturas, 91 folhas de contato
```

O "ABAIXO" de `--text` no escuro é a mensagem rápida, onde o código já troca o anel para `--bg`; não é achado. Os campos de data aparecem em formato americano nas capturas: é do navegador de teste.
