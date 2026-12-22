# Relatório da CEO: fecho da rodada 4 (Claudia, 22/12/2026)

Substitui o relatório anterior. Tudo aqui foi conferido só com dados fictícios, no modo demonstração (`?demo`) e com
servidor de mentira. Ninguém da equipe tem acesso à sua conta nem ao banco de verdade.

## Conclusão

- **O Real ainda não está aprovado.** Sobraram dois defeitos que eu não aceito num app de dinheiro: uma conta errada
  em Metas e uma perda de lançamento com duas abas abertas. Os dois são pequenos de consertar e estão descritos abaixo.
- **Você já pode testar o Real com a sua conta**, se quiser começar a usar antes da correção. O defeito de Metas erra
  um número na tela, não estraga o que fica guardado; quando for corrigido, o número se acerta sozinho. Dois cuidados
  até lá: use uma aba só, e desconfie do "Livre" logo depois de guardar dinheiro numa meta com prazo.
- **O bloqueio de publicar os três apps no mesmo endereço fica.** A base está boa (o Léo e a Bia serviram os três
  juntos e a navegação, a sessão e os caches funcionaram), mas o Manga e o Aranda ficaram sem três correções que o
  Real recebeu nesta rodada. Uma delas deixa dado de saúde parado no aparelho sem prazo.
- **Falta uma rodada curta**, com 9 ordens fechadas (lista em "O que ainda falta"). Nenhuma abre frente nova.
- Das 16 ordens que eu tinha deixado para o Real (P1 a P8 e D1 a D8), as 16 foram entregues e eu conferi com os
  roteiros. O que reprova a rodada não é ordem descumprida: é o que a Bia e o Léo acharam depois, testando além do
  roteiro. É exatamente para isso que eles servem.

## O que mudou nesta rodada

No Real:

- Endereço estranho (um link ou favorito malformado) não derruba mais a tela: cai na Semana.
- Meta com prazo: a parcela é arredondada para cima no centavo e a previsão nunca passa do prazo que você informou.
- Valor típico do mercado: a tela diz de onde vem o valor ("é o valor que você definiu" ou "pelo seu histórico"), o
  valor que você digita vale até você apagar, e existe o link "Apagar o valor".
- Saída por outro app com lançamento ainda não enviado: o aparelho guarda só o que falta enviar, por até 30 dias, e a
  tela de entrada avisa e oferece "Descartar" (com confirmação).
- Extrato: CPF e CNPJ saem mascarados da anotação, e Pix ou transferência para pessoa não vira regra lembrada.
- O "·" não começa mais linha nenhuma, o item Notebook cabe em 2 linhas de apoio, e nome longo sem espaço não empurra
  a tela para o lado.
- Seletor "Gasto / Entrada extra" e "Guardar / Retirar": a opção escolhida agora aparece de verdade nos dois temas
  (o contraste foi de 1,20 para 6,29 no escuro e 13,85 no claro). Era a correção A1 do Theus.
- Atalhos para o Aranda e o Manga ligados com as pastas que você definiu (`/treinos/` e `/manga/`).

No Aranda e no Manga (branch `integracao-real` de cada um):

- Atalhos ligados com as pastas `/real/`, `/treinos/` e `/manga/`.
- No Aranda, no celular e no tablet, os atalhos saíram da barra de baixo (que voltou a ter só as quatro abas) e foram
  para uma linha "Outros apps" no fim da Rotina e dos Ajustes. No PC continuam na barra lateral.

Decisões da equipe que eu aceito: o link "Apagar o valor", a confirmação no "Descartar", as pastas já preenchidas
no arquivo de configuração e o novo lugar dos atalhos no Aranda (falta só o seu olho, ver a lista do dono).

## O que foi verificado, e por quem

**Por mim, nesta rodada:**

- `npm test` nos três: Real 82 de 82, Aranda 125 de 125, Manga 25 de 25.
- `npm run build` nos três: os três fecham sem erro.
- No Real, sobre o build que eu mesma fiz: `conferir-tela.cjs` (60 conferências, nenhum erro no console),
  `troca-de-conta.cjs`, `abre-sem-rede.cjs` na raiz e em `/real/`, `sync-dois-aparelhos.cjs`,
  `conferir-compra-parcelada.cjs` e `csp-hash.cjs`. Todos passam.
- Refiz a conta do defeito de Metas direto na lógica e ele se confirma (números em "O que ainda falta", item 1).
- Li no código do Manga e do Aranda os pontos dos achados 1 e 4 do Léo: estão lá como ele descreveu.
- Abri 12 capturas `final-*` e 4 comparações da proposta de design:
  - Real: `final-real-cel-dark-semana`, `final-real-cel-light-planos`, `final-real-cel-dark-folha-guardar`,
    `final-real-cel-dark-folha-lancar`, `final-real-tab-dark-fixas`, `final-real-tab-light-entrada`,
    `final-real-pc-light-metas`, `final-real-pc-dark-mes`.
  - Aranda: `final-aranda-cel-dark-atalhos`, `final-aranda-tab-dark-tarefas`.
  - Manga: `final-manga-cel-light-compras-com-valor`, `final-manga-pc-dark-voce-fim`.
  - Proposta: `comparacao-1`, `comparacao-3`, `comparacao-4` e `comparacao-6`.
- O que eu vi nelas:
  - O seletor novo está legível no escuro; nenhum "·" começando linha; Notebook em 2 linhas no tablet.
  - Em `final-real-cel-light-planos`, o botão "+ Lançar" cobre o "Feito" de uma ida ao mercado. É o problema que o
    Theus apontou, e ele continua no app.
  - Nas duas capturas do Manga, a mensagem "Valor guardado" ficou por cima do conteúdo (numa delas, em cima do botão
    de apagar dados). É descuido de captura, não defeito do app, mas é captura para você aprovar e saiu suja.
  - O campo de data aparece como 12/22/2026. A equipe diz que é o navegador de teste; ninguém conferiu num aparelho.
  - Nas capturas de página inteira do celular, a barra de baixo aparece no meio da imagem. É do modo de captura.
- Encerrei pelo id os dois servidores que abri. Continuam no ar dois que não são meus (ids 794 e 9209, portas 4741 e
  4742); não toquei.
- `origin/inicio` continua em `31e80a8`. Nenhum push da equipe nesta rodada, nada em `main`.

**Pela Bia (testes de uso, sem alterar código):** os três apps servidos juntos em `/real/`, `/treinos/` e `/manga/`;
ida e volta pelos atalhos nos 3 tamanhos e 2 temas sem perder a sessão; contas refeitas à mão em dois cenários, tudo
batendo fora do defeito de Metas; metas com prazo, valor típico, endereços estranhos, cópia à espera e extrato.
Resultado dela: nada que impeça o uso, um defeito de conta e três miudezas.

**Pelo Léo (segurança, sem alterar código):** os três juntos num endereço só, com projeto de banco fictício; os quatro
caches convivem; nenhuma violação da política de conteúdo; texto vindo de fora não executa em nenhum dos três; toda
leitura do Real e do Manga leva o id da conta. Resultado dele: não aprova a queda do bloqueio.

**Pelo Rafa e pelo front-end:** os roteiros de cada ordem, descritos no PENDENCIAS.md.

**Pelo Theus:** a avaliação de design, sobre o build anterior a esta rodada (`31e80a8`).

## O que NÃO foi verificado

- **Conta e banco de verdade.** Entrada com senha, regras de acesso do Supabase (inclusive nas tabelas do Aranda e do
  Manga), criar e concluir tarefa do Aranda pelo Real, ler a lista do Manga. O SQL você já rodou; se as regras estão
  ativas, ninguém da equipe viu.
- **Endereço publicado.** Os atalhos só funcionam se cada app for publicado exatamente na pasta combinada.
- **Celular de verdade, app instalado, leitor de tela.**
- **Outro navegador além do Chromium.** O aviso entre abas e o funcionamento sem rede só rodaram nele.
- **O design depois das correções.** O Theus avaliou o build anterior. O separador "·" foi feito pelo front-end com
  CSS próprio (o "CSS que o Theus testou", citado na minha ordem, não existia em arquivo nenhum; erro meu na ordem).
  Eu vi as capturas e está bom, mas o design não conferiu.
- **A maior parte das capturas.** São 186 `final-*`; o front-end abriu 14 e eu abri 12. As outras foram conferidas só
  por medição automática.
- **A perda com duas abas (achado do Léo).** Ele reproduziu; eu não refiz.
- **Os oito exemplos de extrato "do Léo".** O Rafa não achou a lista original e montou a dele. O Léo testou outros
  casos por conta própria e achou brechas (item 8 abaixo).
- **A proposta de tema escuro (B2)** só foi desenhada em 5 telas. Metas, Mês e ajustes, extrato, fechamento, entrada e
  avisos não foram vistos com as cores novas.
- Nenhum dado financeiro ou de saúde real foi usado ou procurado.

## O que ainda falta (ordens da próxima rodada, só correção)

No Real:

1. **Meta e livre do mês (conta de dinheiro; achado da Bia, confirmado por mim).** Com renda de 3.000 e meta de 1.000
   até fev/27, o app reserva 333,34 e o livre do mês é 2.666,66. Depois de guardar os 333,34, a reserva cai para
   222,22 e o livre sobe para 2.777,78: guardar dinheiro faz o app dizer que sobrou mais para gastar. Guardando tudo
   no mesmo mês, o livre volta a 3.000,00 com 1.000 já fora da conta. Vale também para meta com valor fixo por mês.
   Pronto quando: um teste prova que guardar a parcela não muda o livre do mês nem o valor da semana, e a folha
   Guardar não sugere segunda parcela no mesmo mês. Dono: back-end.
2. **Perda silenciosa com duas abas (achado do Léo).** Uma aba tem lançamento não enviado; a outra, sem nada
   pendente, toca em Sair. Ninguém vê "Sair sem enviar?" e o lançamento some. Pronto quando: a aba do botão pergunta
   às outras antes de sair, o aviso aparece, e o caso entra no `troca-de-conta.cjs`. Dono: back-end.
3. **Semana estourada: contorno no cartão** (correção A2 do Theus, aprovada). Hoje o cartão do estouro é o menos
   visível da tela. Capturas nos 3 tamanhos e 2 temas. Dono: front-end.
4. **"+ Lançar" na barra de baixo, sem botão flutuante** (B1 do Theus, aprovada por mim como correção: hoje o botão
   cobre valores e o "Feito"). Capturas antes e depois nos 3 tamanhos e 2 temas, e você vê na aprovação. Dono:
   front-end, com conferência do Theus.
5. **Duas miudezas de tela:** a mensagem de sucesso some quando o campo seguinte dá erro; o aviso da entrada diz que
   outra conta entrando descarta o que estava à espera. Dono: front-end.
6. **Extrato:** mascarar CPF escrito com espaço ou barra e CNPJ com letras; mascarar também e-mail e telefone depois
   de PIX (é dado de outra pessoa indo para a sua conta). Escrever no README o que a máscara cobre e o que não cobre.
   Dono: back-end.

No Manga e no Aranda (o que segura o bloqueio):

7. **Manga: endereço estranho derruba a tela** (`/manga/#constructor` mostra "[object Object]"). É a mesma causa que
   o Real corrigiu nesta rodada e ninguém levou ao vizinho. Pronto quando: roteiro abre os quatro endereços e cai em
   Hoje sem erro.
8. **Manga e Aranda: cópia que espera a conta.** Com a sessão encerrada por fora e algo por enviar, o Manga deixa no
   aparelho perfil, peso e alimentação inteiros, sem data e sem prazo; o Aranda, a réplica inteira. Levar a regra do
   Real: só o que falta enviar, com dono e data, por prazo limitado, com aviso na entrada.
9. **Manga e Aranda: abrir o arquivo de manifesto troca a página guardada**, e sem rede o app mostra texto em vez da
   tela. Mesma correção que o Real já tem.

Junto com 7 a 9: guardar no repositório do Real um **roteiro que serve os três apps juntos** (hoje só existe no
rascunho do Léo, que some) e exigir que passe antes de publicar. E acertar o INTEGRACAO.md, que ainda descreve o
Manga como estava antes das correções dele e não registra duas condições do Léo: nenhum outro site no mesmo endereço
e nenhum código de terceiros nos três apps.

**O bloqueio cai quando** os itens 2, 7, 8 e 9 estiverem fechados, o roteiro dos três juntos passar e o Léo revisar.

Recusado ou adiado, com o motivo:

- **Redesenhar o Real:** recusado. O Theus não recomenda e eu concordo: a estrutura funciona, e redesenhar antes de
  você usar uma semana é trocar um palpite por outro.
- **Opção do seletor com 44 px de altura** e **texto repetido no cartão do estouro:** ficam anotados, sem ordem agora.
- **Prazo de 30 dias só conferido ao abrir o Real** e **"só os pendentes" levar o mês inteiro:** limites aceitos,
  ficam escritos.
- **Leitura de tarefas do Aranda sem o id da conta:** não mexer agora; depende de conferir as regras do banco (lista
  abaixo).
- **Open Finance:** nada foi feito, como você decidiu. Fica para o roteiro próprio.

## O que depende de você

1. **Olhar as capturas e dizer se aprova o visual.** Estão em `shots/`: `final-real-*`, `final-aranda-*`,
   `final-manga-*`. No Aranda, comparar `aranda-r3-barra-com-atalhos-*` (antes) com `final-aranda-*-atalhos` (depois).
2. **Tema escuro do Real: manter a ardósia de hoje ou trocar pelo escuro proposto pelo Theus.** A apresentação dele
   vem junto com este relatório. Eu recomendo trocar, mas é gosto seu.
3. **Testar com a sua conta**, se quiser, com os dois cuidados da conclusão. Isso exige você rodar o app ou autorizar
   uma publicação de teste: a equipe não publica nem faz push.
4. **Conferir as regras de acesso do banco** nas três tabelas (`real_docs`, `todos`, `manga_docs`). O jeito mais
   simples é entrar com uma segunda conta de teste e ver que ela não enxerga nada da primeira. Só você tem acesso.
5. **Existe ou vai existir outro site no mesmo endereço do GitHub Pages?** No mesmo endereço, qualquer página alcança
   os dados dos três apps. Se houver, precisamos saber antes de publicar junto.
6. **Por quanto tempo um dado de saúde não enviado pode ficar no aparelho sem sessão** (item 8). A equipe propõe os
   mesmos 30 dias do Real. Dado de saúde e dado de terceiros no extrato são assunto de privacidade: se tiver dúvida
   sobre a regra, vale consultar quem cuida de privacidade antes de decidir.
7. **Publicar** (qualquer coisa em `main`) continua sendo decisão sua, depois do bloqueio cair.
8. **Criar o agente de integração** entre os três apps: continuo recomendando. Os achados 7, 8 e 9 passaram três
   rodadas porque ninguém era dono de rodar os três juntos.

## Sobre a equipe, sem enfeite

- O que funcionou: as ordens vieram com evidência, e a Bia e o Léo testaram os três apps juntos de verdade, o que
  ninguém tinha feito.
- O que falhou: a regra "procure a mesma causa no resto" foi aplicada dentro do Real e parou na porta dos vizinhos.
  Três dos achados do Léo são isso.
- Erro meu: ordenei "o CSS que o Theus testou" sem conferir que ele existia, e fechei a rodada 3 sem um dono para o
  conjunto dos três apps.
- O defeito de Metas estava anotado pelo Rafa como "precisa de decisão" ("300 vira 262,50") e ninguém olhou o efeito
  no livre do mês. Pendência de dinheiro sem dono vira defeito; passa a ter dono no mesmo dia.
