# Open Finance no Real: relatório da Claudia (22/12/2026)

**Conclusão: está pronto para você avaliar na demonstração, e não está pronto para ligar no seu banco.** A equipe construiu tudo (servidor, regra e tela), mas nada foi testado contra a Pluggy nem contra o seu Supabase, e as 27 correções feitas depois da revisão ainda não voltaram para os três revisores.

## Decisão

- **O que existe** (branch `open-finance`, 44 commits antes deste relatório, nenhum envio ao GitHub, nada em `main`): o Real busca o banco sozinho ao abrir e ao voltar para a tela (no máximo a cada 30 min); o que ele reconhece entra sozinho, marcado "do banco", com Desfazer; a dúvida vai para a fila "N para conferir"; cada resposta ensina. O arquivo (CSV e OFX) continua.
- **Quanto você trabalha, em números** (dados inventados, não o seu banco): no primeiro mês, 20 de 50 lançamentos pedem você (40%); no segundo, com o que o primeiro ensinou, 11 de 53 (21%). Na demonstração da tela: no primeiro uso, 15 de 35 viram 9 perguntas; depois disso, 5 de 35.
- **Começa "só observando":** nada entra e nada mexe no Livre até você conferir 5 datas contra o app do banco e aprovar o primeiro lote.
- **Rodei eu mesma, no último commit:** testes 221 de 222 passam (1 pendente de propósito, ver abaixo); o build fecha; os 8 defeitos que a Bia achou não se reproduzem mais; o roteiro da tela passa em 390, 820 e 1280 px, claro e escuro; a troca de conta passou 6 de 6.
- **Um número de dinheiro ainda sai errado e segura a ligação de verdade:** quando o banco mostra uma conta fixa paga acima do normal, o valor de semanas já fechadas muda sozinho (renda 3.000,00, fixa de 1.200,00 paga a 1.260,00 no dia 20: a semana de 04/01 cai de 406,45 para 392,90). Decidi a regra: semana fechada não muda; a diferença cai só nas semanas abertas (as duas últimas passam de 406,45 para 376,45). Falta construir.
- **Rodada 5 e publicar os três apps juntos:** o Real corrigido **não está aprovado** e **o bloqueio fica**. Os roteiros passam, mas duas correções que mexem em armazenamento nunca foram revistas pelo Léo, e o defeito das duas abas continua no Manga e no Aranda.

## O que depende de você (um pedido por vez)

1. **Agora, 10 minutos: olhar a demonstração.** Na pasta do projeto: `npm run build`, depois `npx vite preview web`, e abra o endereço que aparecer com `?demo&banco` no fim (primeiro uso) e `?demo&banco=ligado` (já ensinado). Me diga se a fila e o cartão "Do banco" são o copiloto que você pediu. As telas são mudança visual: só publico com a sua aprovação.
2. **Uma conferência, 1 minuto, sem nos dizer o valor:** o segredo `API_KEY_PLUGGY` que você criou é o *Client Secret*? Na Pluggy, "API key" é outra coisa (uma chave temporária de 2 horas). Ele começa com `pluggy_sk_`?
3. **Depois que eu avisar que a revisão fechou, cerca de 40 minutos, uma vez:** criar a conta em meu.pluggy.ai e ligar os bancos; criar o "Acesso via API"; guardar no Supabase mais 4 segredos (`PLUGGY_CLIENT_ID`, `PLUGGY_ITEM_IDS`, `REAL_DONO_ID`, `REAL_ORIGEM`); publicar a função; rodar o roteiro de 5 minutos do Léo. O que cada segredo contém e cada passo estão no `OPEN-FINANCE.md`, seções 4 e 10. Nunca cole esses valores em conversa ou arquivo.
4. **Duas restrições para aceitar ou não:** o lançamento chega com até um dia de atraso, e a chave vence (a documentação fala em 180 dias) e você troca à mão. É o preço do modo pessoal gratuito. Recomendo aceitar.
5. **Privacidade:** a Pluggy guarda do lado dela tudo o que o banco entrega (saldo e dados da conta inclusive), e o nome de quem recebe ou manda um Pix fica guardado no Real, dentro da descrição. É dado pessoal de terceiros: vale ouvir o encarregado de privacidade antes de ligar. A equipe não dá parecer.

## O que NÃO foi verificado

- **Nenhuma chamada de verdade à Pluggy.** Tudo o que sabemos dela veio da documentação lida em 22/12/2026.
- **A função nunca foi publicada nem executada:** o arquivo que a liga ao servidor (`index.ts`) nunca rodou. Os testes usam uma Pluggy e um Supabase de mentira.
- **Sessão e conta de verdade, dois aparelhos, celular de verdade, leitor de tela.**
- **Se a data do banco cai no dia certo.** Se não cair, o gasto vai para a semana errada; por isso o modo "só observar".
- **Se compra de cartão chega no dia** ou só com a fatura; qual caminho de acesso pessoal a Pluggy mostra para você hoje.
- **As correções não foram revistas** pelo Léo, pela Bia e pelo Theus. A tabela de casos de segurança foi escrita por quem construiu.
- **Eu:** abri 2 das 3 folhas de contato (celular e PC, 44 cenas em miniatura; a de tablet não) e nenhuma captura em tamanho cheio; não li o `README.md` nem o `DESIGN.md`; não rodei o roteiro geral da tela.

**Riscos, sem enfeite:** a primeira ligação pode falhar por motivo que só a sua conta mostra (o `OPEN-FINANCE.md` lista 15 dúvidas); a troca de conta falhou 1 vez em 10 para o Rafa, sem causa achada (comigo, 6 de 6); o documento do contrato ainda tem duas frases velhas na seção 4.

**Recomendo:** avaliar a demonstração agora; uma rodada curta de 6 ordens (revisão das correções e a regra da fixa); só então ligar o banco, observando.

Anexo, com comandos, saídas, decisões e ordens: `entregas/open-finance/ceo/anexo.md`.
