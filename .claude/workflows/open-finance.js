export const meta = {
  name: 'real-open-finance',
  description: 'Rodada 5 de correções (ordens pequenas, revisão por ordem) e, em seguida, a etapa do Open Finance com plano da CEO, construção, revisão e relatório',
  phases: [
    { title: 'Rodada 5', detail: 'correções que sobraram, em ordens pequenas com revisão por ordem; roda junto com o projeto e o plano' },
    { title: 'Projeto', detail: 'back-end lê a documentação e escreve o contrato' },
    { title: 'Plano', detail: 'equipe faz o brainstorm, CEO pesquisa o mercado, avalia as sugestões do dono e decide o escopo' },
    { title: 'Construção', detail: 'função de servidor, lógica testada e tela' },
    { title: 'Revisão', detail: 'segurança, QA e design' },
    { title: 'Correção', detail: 'achados dos revisores' },
    { title: 'Relatório', detail: 'CEO decide e reporta ao dono' },
  ],
}

const BASE = `
Projeto: Real, app pessoal de finanças. A cópia de trabalho DESTA etapa é /home/user/real-of (branch open-finance, já criada; trabalhe só nela e não troque de branch; a pasta /home/user/real é de outra frente, não mexa lá) (JS puro, Vite, site estático no GitHub Pages, dados no Supabase do dono, tabela real_docs). Leia README.md, DESIGN.md, PENDENCIAS.md e o código antes de agir.

Etapa: entrada de lançamentos por Open Finance, usando a agregadora Pluggy no modo pessoal "Meu Pluggy" (o dono conecta as próprias contas). O dono pediu esta etapa. A importação por arquivo (CSV/OFX) continua existindo.

Regras que não se discutem:
- Trabalhe só no branch \`open-finance\`, criado a partir de \`inicio\`. Se ele não existir, crie; se existir, use. Nada de push, nada em \`main\`. Rode \`npm test\` antes de cada commit. Commits em português, sem citar modelo de IA.
- A chave secreta da Pluggy (client secret) NUNCA entra no código, em commit, em arquivo .env versionado, em log nem no navegador. Ela vive só como segredo de uma função de servidor (Supabase Edge Function). Não invente chave, id de cliente nem endereço; use nomes de variável. O dono já criou o segredo com o nome \`API_KEY_PLUGGY\` (o valor é desconhecido de todos aqui e assim deve continuar): a função lê a chave secreta dessa variável. A Pluggy pede também um id de cliente; leia-o de \`PLUGGY_CLIENT_ID\` e deixe claro no OPEN-FINANCE.md que o dono precisa criar esse segundo segredo, e o que exatamente cada um deve conter segundo a documentação.
- A função de servidor só atende usuário autenticado do Supabase (confere o JWT) e só devolve dados para o dono da sessão. Nada de endpoint aberto.
- Ninguém aqui tem conta na Pluggy nem acesso ao Supabase do dono: nada disso pode ser testado de verdade. Use dados fictícios e simulação no \`?demo\`. Diga no relato, sem enfeite, o que foi verificado e o que não foi. Não afirme como fato o que veio só da documentação.
- Proibido procurar ou usar dados financeiros reais do dono (existe uma conversa antiga com extratos: não toque).
- DIRETRIZ DO DONO (22/12/2026), é o objetivo desta etapa: "o openfinance é extremamente importante aqui, a ideia é dar o máximo de automação no processo de lançamento, com o user agindo mais como um copiloto do que um preenchedor de dados o tempo todo". Projete para isso:
  - O app busca os lançamentos do banco sozinho (ao abrir e ao voltar para a tela, com limite de frequência), sem o dono pedir.
  - O que o app reconhece com segurança entra sozinho, já no grupo certo e marcado como "do banco": descrição com grupo lembrado, conta fixa reconhecida (marca a fixa como paga), parcela conhecida, plano da semana ou ida ao mercado que casa em valor e data. Tudo isso com desfazer e com edição a um toque.
  - Só o que é dúvida vai para uma fila curta de conferência ("3 para conferir"): sem grupo conhecido, possível duplicado de lançamento feito à mão, valor que não casa. Cada resposta do dono ensina o app, para a mesma dúvida não voltar.
  - Lançamento feito à mão que depois chega pelo banco é casado, não duplicado.
  - Nunca entra em silêncio: a Semana mostra o que entrou sozinho desde a última visita. Transferência entre contas do próprio dono e estorno não viram gasto.
  - Tudo que chega de fora passa pelo validador estrito já existente e por esc() antes de ir para a tela.
  - A lógica de "entra sozinho x vai para a fila" é função pura com testes; na dúvida, fila. Meça no ?demo quantos lançamentos de um mês fictício exigem ação do dono e informe o número no relato.
- Guarde o mínimo: do banco só data, valor, descrição e um id da transação para não duplicar. Nada de saldo, número de conta, CPF ou dados de terceiros além do que a descrição já traz.
- Mudança visual vale para 390, 820 e 1280 px, claro e escuro, seguindo o DESIGN.md.
- Valem os "Acordos da equipe" de /home/user/real/.claude/agents/README.md e as "Lições da retrospectiva" do seu papel: um commit por ordem com o id no título, evidência colada (comando e saída), "não verifiquei" dito sem ninguém perguntar, a linha "Além do pedido", e relato com a conclusão na primeira linha e até 10 linhas no topo. Só a Kaká escreve no PENDENCIAS.md. Encerre os processos que abrir.
- Padrão pedido pelo dono: "gosto de ser surpreendido com algo melhor do que eu esperava".
`

const SUGESTOES = `
Sugestões que o dono mandou incluir no plano ("pode incluir tudo no plano, passa para a Claudia, ela deve seguir o mesmo protocolo de brainstorm e pesquisa, avaliar as minhas sugestões, features no mercado e seguir a partir disso"):
1. Saldo previsto até o fim do mês (saldo real menos fixas, parcelas e planos que ainda vão cair).
2. Cartão com fatura: fatura aberta e parcelas futuras; a compra entra na semana em que foi feita, não na data do pagamento da fatura. Responde também a pergunta antiga "cartão com fatura e dívida com juros entram?".
3. Caça-assinaturas: cobrança que se repete vira sugestão de conta fixa; aviso de aumento de preço e de assinatura duplicada.
4. Fixas que se conferem sozinhas: marca como paga e mostra se veio acima do normal.
5. Entradas reconhecidas: salário e entradas extras chegam sozinhos e o valor da semana se recalcula.
6. Metas com saldo de verdade, quando a reserva está em conta ou investimento conectado.
7. Integração mais fina com os vizinhos: compra no mercado fecha a ida do Manga com o valor pago; mensalidade casa com atividade do Aranda.
8. Fechamento do mês pronto, sem digitação, com o que mudou em relação ao mês anterior.
9. O Real como conselheiro de educação financeira (ver "Diretrizes do dono" no PENDENCIAS.md, com os limites de privacidade e de frequência de aviso).
10. Tutorial de primeiro acesso (ver "Diretrizes do dono" no PENDENCIAS.md): o dono precisa entender como o app funciona e qual é o papel dele antes de começar.
Guardar saldo, fatura ou investimento amplia a regra de "guardar o mínimo": só com justificativa por item, revisão do Léo e dito ao dono no relatório.
`

const ACHADOS = {
  type: 'object',
  properties: {
    aprovado: { type: 'boolean' },
    resumo: { type: 'string' },
    achados: { type: 'array', items: { type: 'object', properties: {
      gravidade: { type: 'string' }, onde: { type: 'string' }, problema: { type: 'string' }, correcao: { type: 'string' },
    }, required: ['gravidade', 'problema'] } },
  },
  required: ['aprovado', 'resumo', 'achados'],
}

// O papel vem do arquivo do agente, para o roteiro funcionar mesmo quando os tipos de agente não estão carregados.
const ag = (p, o) => agent('Antes de tudo, leia a definição do seu papel em /home/user/real/.claude/agents/' + o.agentType + '.md e siga-a.\n' + p, { label: o.label, phase: o.phase, schema: o.schema })


/* ---------- Rodada 5: correções, no branch inicio, enquanto o projeto e o plano do Open Finance são escritos ---------- */
const R5 = `
Rodada 5 de correções do Real e dos vizinhos. Cópia de trabalho: /home/user/real (branch inicio). Vizinhos: /home/user/gutoaranda/treinos (Aranda) e /home/user/gutoaranda/manga (Manga), os dois no branch integracao-real. Nada de push, nada em main, nada de dado real do dono. A pasta /home/user/real-of é de outra frente (Open Finance): não mexa lá.
Valem os "Acordos da equipe" de /home/user/real/.claude/agents/README.md e as "Lições da retrospectiva" do seu papel. Em resumo: um commit por ordem com o id no título, npm test antes de cada commit, evidência colada (comando e saída), "não verifiquei" dito sem ninguém perguntar, a linha "Além do pedido", relato com a conclusão na primeira linha e até 10 linhas no topo, anexos em entregas/rodada-5/<papel>/. Só a Kaká escreve no PENDENCIAS.md. Ao fechar cada ordem, atualize a linha dela em /home/user/real/ESTADO.md (dono, situação, commit). Encerre os processos que abrir.
Contexto que você precisa saber: por ordem direta do dono, o orquestrador aplicou no commit 406e56c as mudanças de design do Theus (contorno no cartão do estouro, "Lançar" no meio da barra de baixo sem botão flutuante, tema escuro próprio). O DESIGN.md ainda descreve o desenho antigo. Os envios ao GitHub (origin/inicio e integracao-real dos vizinhos) foram todos do orquestrador, como cópia de segurança, e o dono foi avisado.
As ordens vêm da decisão da Claudia no RELATORIO-CEO.md ("O que ainda falta") e das ordens dela ao orquestrador na retrospectiva.
`
const ORD = {
  'R5-01': `R5-01 | Dono: Rafa, /home/user/real, inicio | Pedido: a equipe ser mais rápida (retrospectiva, ordem 5 ao orquestrador) | O quê: scripts/conferir-tela.cjs roda todos os passos e lista todas as falhas no fim (não para na primeira), aceita --passo N, grava o resultado com o hash do commit em entregas/rodada-5/, e ganha um modo --fumaca de menos de 1 minuto; as regras de conta saem dele para o npm test | Pronto quando: uma falha plantada em dois passos aparece nas duas linhas do resumo (e é retirada depois) e o modo de fumaça roda em menos de 60 s | Prova: node scripts/conferir-tela.cjs <porta> e node scripts/conferir-tela.cjs <porta> --fumaca, com tempo medido | Referência: scripts/conferir-tela.cjs | Vale para os vizinhos: não`,
  'R5-02': `R5-02 | Dono: Rafa (dono do conjunto dos três apps nesta rodada), /home/user/real, inicio | Pedido: os três apps coexistirem bem no mesmo endereço | O quê: roteiro versionado scripts/tres-apps.cjs que monta e serve os três apps juntos em /real/, /treinos/ e /manga/ e confere: ida e volta pelos atalhos sem perder a sessão, caches de cada app só com o que é dele, nenhuma violação da política de conteúdo, e quatro endereços estranhos (#constructor, #__proto__, #toString, #nada) em cada app sem erro na tela. O rascunho do Léo se perdeu: escreva do zero. Acerte também o INTEGRACAO.md (estado atual do Manga e as duas condições do Léo: nenhum outro site no mesmo endereço e nenhum código de terceiros nos três apps) | Pronto quando: o roteiro passa no que já está corrigido e falha, com mensagem clara, no que as ordens R5-07 ainda vão corrigir | Prova: node scripts/tres-apps.cjs, saída colada | Referência: INTEGRACAO.md, scripts/abre-sem-rede.cjs | Vale para os vizinhos: sim (é o próprio conjunto)`,
  'R5-03': `R5-03 | Dono: Rafa, /home/user/real, inicio | Pedido: número de dinheiro certo na tela | O quê: meta e livre do mês. Hoje, com renda de 3.000 e meta de 1.000 até fev/27, o app reserva 333,34 e o livre do mês é 2.666,66; depois de guardar os 333,34 a reserva cai para 222,22 e o livre sobe para 2.777,78 (guardar dinheiro faz o app dizer que sobrou mais para gastar). Vale também para meta com valor fixo por mês | Pronto quando: um teste no npm test prova que guardar a parcela do mês não muda o livre do mês nem o valor da semana, com o exemplo acima e um segundo exemplo com outros números refeito à mão; a folha Guardar não sugere segunda parcela no mesmo mês | Prova: npm test e a conta dos dois exemplos colada (entrada, esperado, obtido) | Referência: web/src/logic.js (goalMonthly, goalEta e quem calcula o livre do mês); confirme as linhas antes de começar | Vale para os vizinhos: não`,
  'R5-04': `R5-04 | Dono: Rafa, /home/user/real, inicio | Pedido: nenhum lançamento some em silêncio | O quê: perda com duas abas. Uma aba tem lançamento não enviado; a outra, sem nada pendente, toca em Sair; ninguém vê "Sair sem enviar?" e o lançamento some | Pronto quando: a aba do botão pergunta às outras antes de sair, o aviso aparece, e o caso entra no scripts/troca-de-conta.cjs | Prova: node scripts/troca-de-conta.cjs, saída colada | Referência: web/src/app.js (saída e aviso entre abas); confirme as linhas | Vale para os vizinhos: diga, uma linha por app: corrigido, não se aplica ou não olhei`,
  'R5-05': `R5-05 | Dono: Rafa, /home/user/real, inicio | Pedido: dado de terceiros não vai parar na conta do dono | O quê: extrato. Mascarar CPF escrito com espaço ou barra e CNPJ com letras; mascarar também e-mail e telefone depois de PIX. Escrever no README o que a máscara cobre e o que não cobre. A lista de casos fica versionada em web/src/ (arquivo de teste), não em pasta temporária | Pronto quando: os casos novos estão no npm test, com pelo menos 12 exemplos fictícios, incluindo os que NÃO devem ser mascarados (valor, data, número de pedido) | Prova: npm test | Referência: web/src/extrato.js | Vale para os vizinhos: não`,
  'R5-06': `R5-06 | Dono: Duda, /home/user/real, inicio | Pedido: telas sem miudeza que confunde | O quê: (a) a mensagem de sucesso some quando o campo seguinte dá erro; (b) o aviso da tela de entrada diz que outra conta entrando descarta o que estava à espera. Além disso, com o "Lançar" agora no meio da barra de baixo: confira em 360 px de largura se os cinco itens cabem sem cortar rótulo, e decida com evidência se a guarda de toque duplo de 500 ms (web/src/app.js, GUARD) atrapalha lançar duas vezes seguidas; se atrapalhar, proponha o ajuste à Claudia no relato, sem mudar sozinha | Pronto quando: os dois textos/estados aparecem em captura nos 3 tamanhos e 2 temas, sem aviso por cima, abertas todas em folha de contato | Prova: scripts/conferir-tela.cjs (modo novo da R5-01) e as folhas de contato em entregas/rodada-5/frontend/ | Referência: web/src/app.js | Vale para os vizinhos: não`,
  'R5-07': `R5-07 | Dono: Duda cobrindo os vizinhos (troca de dono avisada: o revisor é o Léo), /home/user/gutoaranda/manga e /home/user/gutoaranda/treinos, branch integracao-real | Pedido: os três apps coexistirem bem; é o que segura a publicação conjunta | O quê, um commit por item: (a) Manga: endereço estranho derruba a tela (/manga/#constructor mostra "[object Object]"); mesma causa que o Real já corrigiu (Object.hasOwn no mapa de telas). (b) Manga e Aranda: cópia que espera a conta. Com a sessão encerrada por fora e algo por enviar, o Manga deixa no aparelho perfil, peso e alimentação inteiros, sem data e sem prazo; o Aranda, a réplica inteira. Levar a regra do Real: só o que falta enviar, com dono e data, por prazo limitado, com aviso na entrada. O prazo é uma constante única, 30 dias, marcada no código como "suposição: aguardando decisão do dono". (c) Manga e Aranda: abrir o arquivo de manifesto troca a página guardada e, sem rede, o app mostra texto em vez da tela; mesma correção que o Real já tem | Pronto quando: cada item tem teste ou roteiro no próprio repositório, npm test passa nos dois, e os quatro endereços estranhos caem na tela inicial sem erro | Prova: npm test nos dois e o roteiro de cada item, saída colada | Referência: a correção equivalente no Real (git log do Real, rodadas 3 e 4) | Vale para os vizinhos: é neles`,
}
const linhas = (ids) => ids.map((i) => ORD[i]).join('\n\n')
const copia = 'Revise sobre o commit entregue, sem alterar código: se precisar rodar o app, crie uma cópia com "git worktree add --detach <pasta temporária> <commit>", ligue o node_modules por link simbólico, monte lá, e remova a cópia e encerre os servidores ao terminar. Achado de dinheiro ou de dado pessoal vai na primeira linha, com o efeito em números.'

const rodada5 = (async () => {
  const P = 'Rodada 5'
  const vizinhos = ag(`${R5}
Você é a Duda (front-end), cobrindo os vizinhos nesta ordem. Sua ordem:

${linhas(['R5-07'])}`, { label: 'R5-07 vizinhos (Duda)', phase: P, agentType: 'frontend' })

  const ferramentas = await ag(`${R5}
Você é a Rafa (back-end). Suas ordens, nesta sequência (crie também /home/user/real/ESTADO.md com uma linha por ordem da rodada, de R5-01 a R5-07, e faça commit):

${linhas(['R5-01', 'R5-02'])}`, { label: 'R5-01 e R5-02 ferramentas (Rafa)', phase: P, agentType: 'backend' })

  const metas = await ag(`${R5}
Você é a Rafa (back-end). Sua ordem:

${linhas(['R5-03'])}`, { label: 'R5-03 metas (Rafa)', phase: P, agentType: 'backend' })
  const revMetas = ag(`${R5}
Você é a Bia (QA). Revise a ordem R5-03, entregue assim:
${metas}

${ORD['R5-03']}

${copia} Refaça a conta à mão com números seus, diferentes dos da ordem, em pelo menos três cenários (meta com prazo, meta com valor fixo, guardar tudo no mesmo mês) e diga se o livre do mês e o valor da semana ficam certos antes e depois de guardar.`, { label: 'Revisão R5-03 (Bia)', phase: P, agentType: 'qa', schema: ACHADOS })

  const sessao = await ag(`${R5}
Você é a Rafa (back-end). Suas ordens, nesta sequência:

${linhas(['R5-04', 'R5-05'])}`, { label: 'R5-04 e R5-05 abas e extrato (Rafa)', phase: P, agentType: 'backend' })
  const revSessao = ag(`${R5}
Você é o Léo (segurança e privacidade). Revise as ordens R5-02, R5-04 e R5-05, entregues assim:
${ferramentas}

${sessao}

${linhas(['R5-02', 'R5-04', 'R5-05'])}

${copia} Tente quebrar: três abas, aba sem rede, formatos de CPF, CNPJ, e-mail e telefone que a máscara não pega, e o que ela mascara sem dever.`, { label: 'Revisão R5-02/04/05 (Léo)', phase: P, agentType: 'seguranca-privacidade', schema: ACHADOS })

  const telas = await ag(`${R5}
Você é a Duda (front-end). O back-end já fechou as ordens dele no Real. Sua ordem:

${linhas(['R5-06'])}`, { label: 'R5-06 telas (Duda)', phase: P, agentType: 'frontend' })
  const revTelas = ag(`${R5}
Você é o Theus (design). Duas tarefas, sobre o commit atual do branch inicio, sem alterar código do app:
1. Confira a ordem R5-06, entregue assim:
${telas}
2. Confira as suas próprias mudanças de design, que o orquestrador aplicou no commit 406e56c, em TODAS as telas e folhas, inclusive as que você não tinha visto com a paleta nova (Metas, Mês e ajustes, extrato, fechamento da semana, grupos lembrados, tela de entrada, avisos de erro e de atenção, etiqueta "alcançada", folha Guardar/Retirar), nos 3 tamanhos e 2 temas, abrindo todas em folha de contato. Olhe em especial: os dois verdes do tema escuro na mesma tela, o botão "Salvar" no escuro, a barra de cinco itens em 360 px.
3. Atualize o DESIGN.md para descrever o app como ele está (tema escuro próprio, papéis --hero e --hero-ink, Lançar na barra de baixo, contorno do estouro, tabela de contraste refeita) e faça commit (este arquivo é seu).
Devolva os achados para o front-end corrigir.`, { label: 'Revisão de design (Theus)', phase: P, agentType: 'marketing-design', schema: ACHADOS })

  const viz = await vizinhos
  const revViz = ag(`${R5}
Você é o Léo (segurança e privacidade). Revise a ordem R5-07 nos dois vizinhos, entregue assim:
${viz}

${ORD['R5-07']}

${copia} Confira em especial o que fica no aparelho sem sessão (dado de saúde), por quanto tempo e com que aviso, e rode scripts/tres-apps.cjs do Real se ele já existir.`, { label: 'Revisão R5-07 (Léo)', phase: P, agentType: 'seguranca-privacidade', schema: ACHADOS })

  const revs5 = (await Promise.all([revMetas, revSessao, revTelas, revViz])).filter(Boolean)
  const pend5 = revs5.flatMap((r) => r.achados || [])
  let corr5 = 'Nenhum achado a corrigir.'
  if (pend5.length) {
    corr5 = await ag(`${R5}
Você é a Rafa (back-end), com a Duda no que for de tela. Corrija os achados abaixo, do mais grave ao mais leve, um commit por achado com o id da ordem no título. Para cada um: reproduza, corrija, procure a mesma causa nos três apps e acrescente teste. O que decidir não corrigir, explique e deixe para a Claudia.

Achados:
${JSON.stringify(pend5, null, 1)}

Devolva uma lista: achado, corrigido ou não, evidência.`, { label: 'Correções da rodada 5', phase: P, agentType: 'backend' })
  }
  const auditoria = await ag(`${R5}
Você é a Kaká (projetos). Auditoria de fecho da rodada 5. Faça o seu próprio build de cada repositório e registre os hashes. Rode npm test nos três, scripts/conferir-tela.cjs e scripts/tres-apps.cjs no Real. Confira ordem por ordem (R5-01 a R5-07) se o "pronto quando" foi provado e se o pedido do dono foi atendido, não só a letra. Reescreva o PENDENCIAS.md só com o que está aberto (até 60 linhas, com dono, pronto quando e evidência; o histórico vai para entregas/rodada-5/), mantendo a seção "Diretrizes do dono para as próximas etapas", e registre nele que os envios ao GitHub foram do orquestrador. Atualize o ESTADO.md. Commit. Diga com todas as letras se o bloqueio de publicar os três apps juntos pode cair (depende das ordens R5-04 e R5-07 fechadas, do roteiro dos três passando e da revisão do Léo).

Entregas: ${ferramentas}
${metas}
${sessao}
${telas}
${viz}
Revisões: ${JSON.stringify(revs5, null, 1)}
Correções: ${corr5}`, { label: 'Auditoria da rodada 5 (Kaká)', phase: P, agentType: 'projetos' })
  return auditoria
})()

phase('Projeto')
const projeto = await ag(`${BASE}
Você é a Rafa (back-end). Tarefa desta fase: projetar, sem construir a tela.
1. Leia a documentação pública atual da Pluggy (docs.pluggy.ai: autenticação, connect token, items, accounts, transactions, e o repositório github.com/pluggyai/meu-pluggy). Se uma página não abrir, diga qual e siga com o que tiver, marcando como não confirmado.
2. Escreva /home/user/real-of/OPEN-FINANCE.md: como o fluxo funciona de ponta a ponta, o contrato da função de servidor (rotas, entrada, saída, erros), o que fica guardado e onde, o que NÃO é guardado, como o consentimento vence e se renova, e o passo a passo do dono (criar conta no Meu Pluggy, conectar bancos, criar a aplicação, guardar a chave como segredo no Supabase, publicar a função). Marque cada afirmação sobre a Pluggy como "confirmado na documentação" ou "não confirmado".
3. Faça commit do arquivo no branch open-finance.
4. Diga, item por item e marcando o que é confirmado pela documentação e o que não é, o que a Pluggy no modo pessoal entrega além de transações: saldo de conta, fatura e parcelas de cartão, investimentos, empréstimos. Isso decide o que cabe no plano.
Devolva um resumo do contrato, do que a fonte entrega e das dúvidas em aberto.`, { label: 'Back-end: contrato', phase: 'Projeto', agentType: 'backend' })

phase('Plano')
const ideias = (await parallel([
  ['projetos', 'a Kaká (projetos)', 'ordem de entrega, dependências entre os itens, o que cabe nesta etapa e o que vira etapa própria, riscos de prazo'],
  ['marketing-design', 'o Theus (design)', 'como o dono vive isso na tela como copiloto: o que entra sozinho, a fila de dúvidas, o saldo previsto, o tom dos avisos do conselheiro'],
  ['frontend', 'a Duda (front-end)', 'o que o app atual já permite reaproveitar, o que é caro de construir e ideias de interação que tiram digitação'],
  ['seguranca-privacidade', 'o Léo (segurança e privacidade)', 'o que cada sugestão exige guardar, o risco de cada dado novo (saldo, fatura, investimento, humor e alimentação cruzados com dinheiro) e a condição para aceitar'],
  ['qa', 'a Bia (QA)', 'onde a automação pode lançar errado sem o dono perceber e como cada item seria conferido'],
].map(([t, quem, foco]) => () => ag(`${BASE}${SUGESTOES}
Você é ${quem}. Brainstorm para a Claudia, sem alterar código. O back-end levantou:
${projeto}

Avalie cada sugestão do dono pelo seu ângulo (${foco}) e proponha até 3 ideias suas que sirvam ao objetivo de automação. Seja direto: para cada item, vale ou não vale, por quê, custo e risco. No máximo uma página.`, { label: 'Brainstorm: ' + t, phase: 'Plano', agentType: t })))).filter(Boolean)

const plano = await ag(`${BASE}${SUGESTOES}
Você é a Claudia (CEO). Siga o mesmo protocolo da etapa anterior: brainstorm da equipe, pesquisa de mercado e decisão.
1. Pesquise na web o que os apps de finanças pessoais com Open Finance fazem hoje com os dados do banco (no Brasil e fora): categorização automática, previsão de saldo, assinaturas, cartão, avisos. Cite as fontes e separe o que você leu do que você supõe. Acrescente ao MERCADO.md.
2. Avalie cada sugestão do dono e cada ideia da equipe: entra nesta etapa, vira etapa seguinte (em que ordem) ou é recusada, sempre com o motivo. O dono mandou incluir tudo no plano: nada some sem explicação. Respeite o que a fonte de dados entrega de verdade.
3. Escreva /home/user/real-of/PLANO-OPEN-FINANCE.md (commit no branch open-finance): o escopo fechado desta etapa em ordens numeradas para back-end e front-end, as etapas seguintes em ordem, o que foi recusado e as perguntas que só o dono responde.

Levantamento do back-end: ${projeto}
Brainstorm da equipe: ${JSON.stringify(ideias, null, 1)}

Devolva o conteúdo do plano.`, { label: 'CEO: plano', phase: 'Plano', agentType: 'ceo' })

const fecho5 = await rodada5
log('Rodada 5 fechada; começa a construção do Open Finance sobre ela.')

phase('Construção')
const back = await ag(`${BASE}
Você é a Rafa (back-end). Primeiro passo, antes de qualquer código: em /home/user/real-of rode git merge inicio (a rodada 5 de correções fechou no branch inicio; resolva conflito se houver e rode npm test). Use o scripts/conferir-tela.cjs novo, com o modo de fumaça.
Fecho da rodada 5 (auditoria da Kaká):
${fecho5}

O contrato está em OPEN-FINANCE.md. Resumo da fase anterior:
${projeto}

Plano da Claudia (PLANO-OPEN-FINANCE.md). Execute as ordens de back-end do escopo desta etapa, além da lista abaixo, e atualize o contrato:
${plano}

Construa:
1. A função de servidor em supabase/functions/ (Deno/TypeScript), conforme o contrato: confere o JWT do Supabase, lê a chave de variáveis de ambiente, fala com a Pluggy e devolve só o mínimo. Sem dependência desnecessária. CORS restrito à origem configurada por variável.
2. Um módulo puro em web/src/ que transforma a resposta da função nas mesmas linhas que o extrato já usa (reaproveite prepare/importPlan/matchFixed), com id de transação para não importar duas vezes, e testes com dados fictícios cobrindo: duplicado entre banco e arquivo, estorno, transação pendente, valor de entrada e de saída, descrição maliciosa, resposta malformada, conta fixa reconhecida.
3. Mesma causa em outros lugares: se achar outro ponto do app que aceita dado de fora sem validar, corrija ou explique.
Não mexa em tela além do necessário para o módulo existir. Commit por parte. Relate o que foi verificado e o que não foi.`, { label: 'Back-end: função e lógica', phase: 'Construção', agentType: 'backend' })

const front = await ag(`${BASE}
Você é a Duda (front-end). O back-end entregou:
${back}

Plano da Claudia (PLANO-OPEN-FINANCE.md). Execute as ordens de front-end do escopo desta etapa, além da lista abaixo:
${plano}

Construa a tela, seguindo o DESIGN.md:
1. Em "Mês e ajustes", uma seção "Bancos": estado (não configurado, conectado, consentimento vencido, erro), botão para buscar lançamentos e texto curto e honesto dizendo que os dados passam pela Pluggy e pelo servidor do dono. Se a função não estiver configurada, a seção explica o que falta e aponta para OPEN-FINANCE.md, sem erro na tela.
2. A busca do banco é automática; o que é certo entra sozinho (com desfazer) e só as dúvidas abrem a fila de conferência, que reaproveita a folha do extrato. Há também um "Buscar agora" manual.
3. No \`?demo\`, simule o banco com dados fictícios para a tela poder ser vista inteira.
4. Acessibilidade das folhas igual ao resto do app.
Rode o app no \`?demo\` e capture em shots/open-finance/ os três tamanhos e os dois temas, antes e depois. Sem erro no console. Commit e relato do que foi verificado.`, { label: 'Front-end: tela Bancos', phase: 'Construção', agentType: 'frontend' })

phase('Revisão')
const revs = (await parallel([
  () => ag(`${BASE}
Você é o Léo (segurança e privacidade). Revise o branch open-finance contra \`inicio\` (git diff inicio...open-finance), sem alterar código. Olhe com rigor: a chave pode vazar por algum caminho (código, log, resposta, erro, histórico do git)? A função confere o JWT e isola por usuário? CORS? O que chega do banco consegue executar código ou travar o app? O que fica guardado é o mínimo? O texto ao dono é honesto sobre quem vê os dados? Teste o que der no \`?demo\` e diga o que não pôde testar.`, { label: 'Segurança', phase: 'Revisão', agentType: 'seguranca-privacidade', schema: ACHADOS }),
  () => ag(`${BASE}
Você é a Bia (QA). Sem alterar código, use o app do branch open-finance no \`?demo\` como usuária e tente quebrar o fluxo de bancos: buscar duas vezes, misturar com extrato por arquivo, cancelar no meio, função fora do ar, consentimento vencido, 500 lançamentos, descrição enorme, nos três tamanhos e dois temas. Confira as contas à mão. Rode npm test e o build. Relate defeitos reproduzíveis com passos.`, { label: 'QA', phase: 'Revisão', agentType: 'qa', schema: ACHADOS }),
  () => ag(`${BASE}
Você é o Theus (design). Sem alterar código, revise as telas novas do branch open-finance no \`?demo\` (390, 820, 1280; claro e escuro) contra o DESIGN.md e revise os textos: curtos, claros e honestos sobre privacidade. Aponte só o que importa.`, { label: 'Design', phase: 'Revisão', agentType: 'marketing-design', schema: ACHADOS }),
])).filter(Boolean)

phase('Correção')
const pend = revs.flatMap(r => r.achados || [])
let correcao = 'Nenhum achado a corrigir.'
if (pend.length) {
  correcao = await ag(`${BASE}
Você é a Rafa (back-end), com a Duda no front quando o achado for de tela. Corrija os achados abaixo no branch open-finance, do mais grave ao mais leve. Para cada um: reproduza, corrija, procure a mesma causa em outros lugares e acrescente teste quando der. O que você decidir não corrigir, explique por quê. Refaça as capturas que mudarem. npm test antes de cada commit.

Achados:
${JSON.stringify(pend, null, 1)}

Devolva uma lista: achado, corrigido ou não, evidência.`, { label: 'Correções', phase: 'Correção', agentType: 'backend' })
} else {
  log('Revisores não apontaram achados.')
}

phase('Relatório')
return await ag(`${BASE}
Você é a Claudia (CEO). Leia OPEN-FINANCE.md, o diff do branch open-finance e os relatos abaixo; rode npm test e o build você mesma. Decida também, com base na auditoria da rodada 5 abaixo, se o Real corrigido está aprovado e se o bloqueio de publicar os três juntos cai. O relatório ao dono é UMA página: decisão, o que depende dele, o que não foi verificado; o resto vai em anexo. Decida se a etapa está pronta para o dono avaliar e escreva /home/user/real-of/RELATORIO-OPEN-FINANCE.md (commit no branch), em linguagem simples, começando pela conclusão: o que foi feito, o que foi verificado e como, o que NÃO foi verificado (tudo que depende da conta na Pluggy e do Supabase do dono), os riscos, o passo a passo do dono e o que você recomenda. Não suavize.

Auditoria da rodada 5: ${fecho5}
Plano: ${plano}
Construção (back-end): ${back}
Construção (front-end): ${front}
Revisões: ${JSON.stringify(revs, null, 1)}
Correções: ${correcao}

Devolva o conteúdo do relatório.`, { label: 'CEO: relatório', phase: 'Relatório', agentType: 'ceo' })
