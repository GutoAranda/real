export const meta = {
  name: 'real-open-finance',
  description: 'Equipe acrescenta ao Real a entrada de lançamentos por Open Finance (Meu Pluggy), em branch separado, com revisão de segurança e QA',
  phases: [
    { title: 'Projeto', detail: 'back-end lê a documentação e escreve o contrato' },
    { title: 'Plano', detail: 'equipe faz o brainstorm, CEO pesquisa o mercado, avalia as sugestões do dono e decide o escopo' },
    { title: 'Construção', detail: 'função de servidor, lógica testada e tela' },
    { title: 'Revisão', detail: 'segurança, QA e design' },
    { title: 'Correção', detail: 'achados dos revisores' },
    { title: 'Relatório', detail: 'CEO decide e reporta ao dono' },
  ],
}

const BASE = `
Projeto: Real, app pessoal de finanças em /home/user/real (JS puro, Vite, site estático no GitHub Pages, dados no Supabase do dono, tabela real_docs). Leia README.md, DESIGN.md, PENDENCIAS.md e o código antes de agir.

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

phase('Projeto')
const projeto = await ag(`${BASE}
Você é a Rafa (back-end). Tarefa desta fase: projetar, sem construir a tela.
1. Leia a documentação pública atual da Pluggy (docs.pluggy.ai: autenticação, connect token, items, accounts, transactions, e o repositório github.com/pluggyai/meu-pluggy). Se uma página não abrir, diga qual e siga com o que tiver, marcando como não confirmado.
2. Escreva /home/user/real/OPEN-FINANCE.md: como o fluxo funciona de ponta a ponta, o contrato da função de servidor (rotas, entrada, saída, erros), o que fica guardado e onde, o que NÃO é guardado, como o consentimento vence e se renova, e o passo a passo do dono (criar conta no Meu Pluggy, conectar bancos, criar a aplicação, guardar a chave como segredo no Supabase, publicar a função). Marque cada afirmação sobre a Pluggy como "confirmado na documentação" ou "não confirmado".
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
3. Escreva /home/user/real/PLANO-OPEN-FINANCE.md (commit no branch open-finance): o escopo fechado desta etapa em ordens numeradas para back-end e front-end, as etapas seguintes em ordem, o que foi recusado e as perguntas que só o dono responde.

Levantamento do back-end: ${projeto}
Brainstorm da equipe: ${JSON.stringify(ideias, null, 1)}

Devolva o conteúdo do plano.`, { label: 'CEO: plano', phase: 'Plano', agentType: 'ceo' })

phase('Construção')
const back = await ag(`${BASE}
Você é a Rafa (back-end). O contrato está em OPEN-FINANCE.md. Resumo da fase anterior:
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
Você é a Claudia (CEO). Leia OPEN-FINANCE.md, o diff do branch open-finance e os relatos abaixo; rode npm test e o build você mesma. Decida se a etapa está pronta para o dono avaliar e escreva /home/user/real/RELATORIO-OPEN-FINANCE.md (commit no branch), em linguagem simples, começando pela conclusão: o que foi feito, o que foi verificado e como, o que NÃO foi verificado (tudo que depende da conta na Pluggy e do Supabase do dono), os riscos, o passo a passo do dono e o que você recomenda. Não suavize.

Plano: ${plano}
Construção (back-end): ${back}
Construção (front-end): ${front}
Revisões: ${JSON.stringify(revs, null, 1)}
Correções: ${correcao}

Devolva o conteúdo do relatório.`, { label: 'CEO: relatório', phase: 'Relatório', agentType: 'ceo' })
