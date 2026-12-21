# Real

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

- **Semana**: o livre da semana, quanto dá por dia, gasto por dia e por grupo, e o que está reservado.
- **Planos**: atividades com custo planejado. O valor fica reservado na semana em que a atividade cai; ao marcar
  "Feito", o app pergunta quanto saiu de verdade.
- **Lançar**: gasto em dois toques (valor e grupo) ou entrada extra.
- **Extrato**: importa CSV ou OFX do banco para conferir o que faltou. O arquivo é lido no aparelho; só o que você
  confirma vira lançamento, e o que parece já lançado vem desmarcado. O grupo escolhido é lembrado.
- **Fixas**: contas, assinaturas e parcelas (parcela N de M, quando termina, quanto falta), com "pago" por mês.
- **Metas**: valor e prazo, ou valor por mês; quanto guardar e quando chega.

## Integração

- **Aranda**: "Nova atividade com custo" cria a tarefa na Rotina do Aranda (tabela `todos`) e guarda o custo aqui.
  Tarefas abertas do Aranda aparecem em Planos para receber custo. Se a tarefa muda de data ou de nome lá, o
  planejado acompanha; concluída lá, o Real pede o valor real. Marcar "Feito" aqui conclui a tarefa lá.
- **Manga**: cada data da lista de compras (documento `shop` em `manga_docs`) vira uma **ida ao mercado** com valor
  estimado (a mediana das suas últimas idas, ou o valor típico que você informar). Só leitura.

O Real não altera nada no Manga; no Aranda, só cria e conclui tarefas.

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

## Desenvolvimento

```bash
npm install
npm run dev
npm test
```

Abra com `?demo` no endereço para ver o app com dados fictícios, sem entrar na conta e sem salvar nada.

## Estrutura

- `web/src/logic.js`: as contas (mês, semana, fixas, vencimentos, compra parcelada, fechamento da semana, metas), o acerto
  com Aranda e Manga e a mescla entre aparelhos.
- `web/src/extrato.js`: leitura de CSV e OFX, grupo sugerido, linha já lançada e linha que paga uma fixa.
- `web/src/backup.js`: cópia de segurança (exportar, conferir e restaurar) e CSV dos lançamentos.
- `web/src/app.js`: telas, folhas e sincronização.
- `supabase/`: SQL da tabela e das regras de segurança.

## Privacidade

Os lançamentos ficam na sua conta, visíveis só para você. A descrição importada do extrato pode trazer nome de quem
recebeu um PIX; ela vira a anotação do lançamento e pode ser apagada ou editada. Não coloque extratos nem dados
financeiros reais no repositório.

O Real organiza o seu dinheiro; não é consultoria financeira nem de investimentos.
