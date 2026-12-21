export const meta = {
  name: 'equipe-produto',
  description: 'Equipe de agentes (CEO, projetos, design, front-end, back-end, QA, segurança) melhora um app em rodadas de implementação e revisão até o CEO aprovar',
  whenToUse: 'Para levar um app de protótipo a produto acabado com uma equipe de especialistas e ciclo de revisão. Passe em args: { contexto, objetivo, repo, vizinhos, maxRodadas }.',
  phases: [
    { title: 'Pesquisa', detail: 'mercado, sistema visual e auditoria do escopo, em paralelo' },
    { title: 'Decisão', detail: 'CEO transforma os relatórios em ordens' },
    { title: 'Construção', detail: 'back-end e depois front-end, a cada rodada' },
    { title: 'Revisão', detail: 'design, QA, projetos e segurança conferem o app rodando' },
    { title: 'Ecossistema', detail: 'mudanças ordenadas nos apps vizinhos' },
    { title: 'Relatório', detail: 'CEO reporta ao dono' },
  ],
}

const A = args || {}
const REPO = A.repo
const MAX = A.maxRodadas || 3
const papel = (nome) => `Você atua como o agente "${nome}". Antes de tudo, leia a definição do seu papel em ${REPO}/.claude/agents/${nome}.md e siga-a.\n\n`
const base = `## Contexto do projeto\n${A.contexto}\n\n## Objetivo desta rodada de trabalho\n${A.objetivo}\n\n`
const lista = (xs) => (xs && xs.length ? xs.map((x, i) => `${i + 1}. ${x}`).join('\n') : '(nenhuma)')

const DECISAO = {
  type: 'object',
  properties: {
    aprovado: { type: 'boolean', description: 'true só se não resta nenhuma ordem necessária para o app' },
    resumo: { type: 'string', description: 'decisões e motivos, em poucas linhas' },
    ordens_backend: { type: 'array', items: { type: 'string' } },
    ordens_frontend: { type: 'array', items: { type: 'string' } },
    ordens_vizinhos: { type: 'array', items: { type: 'object', properties: { app: { type: 'string' }, ordem: { type: 'string' } }, required: ['app', 'ordem'] }, description: 'mudanças em apps vizinhos; acumulam e são executadas no fim' },
    recusado: { type: 'array', items: { type: 'string' }, description: 'o que foi sugerido e você decidiu não fazer, com o motivo' },
  },
  required: ['aprovado', 'resumo', 'ordens_backend', 'ordens_frontend', 'ordens_vizinhos', 'recusado'],
}

phase('Pesquisa')
const [mercado, design, auditoria] = await parallel([
  () => agent(papel('ceo') + base + `Tarefa: pesquise na web os aplicativos similares do ramo (no Brasil e fora) e monte um relatório curto: o que é padrão do setor, o que é diferencial de cada um, e uma lista de no máximo 8 recursos que fariam sentido neste produto, em ordem, cada um com o motivo, o esforço estimado (pequeno, médio, grande) e a fonte. Leia antes o código do app para não sugerir o que já existe. Diga também o que você recomenda NÃO copiar e por quê. Devolva só o relatório.`, { label: 'CEO: mercado', phase: 'Pesquisa' }),
  () => agent(papel('marketing-design') + base + `Tarefa: escreva a especificação do sistema visual e da identidade deste app, pronta para o front-end implementar sem interpretação. Estude primeiro a referência indicada no contexto (leia o código de estilos e de marca dela e renderize o que precisar). Cubra: fontes, escala tipográfica completa em px com pesos e altura de linha para cada papel (título de tela, título de cartão, número principal, corpo, apoio, rótulo, navegação), espaçamentos, raios, cores por papel nos temas claro e escuro com contraste conferido, navegação, cartões, botões, campos, folhas, estados vazios; símbolo e ícone do app (descreva o SVG com precisão ou escreva-o), nome e assinatura; tom de voz e os microtextos a trocar; posicionamento em uma frase. Aponte tela a tela o que muda em relação ao que existe hoje (rode o app em modo demonstração e veja). Grave a especificação em ${REPO}/DESIGN.md e devolva o conteúdo dela.`, { label: 'Design: sistema visual', phase: 'Pesquisa' }),
  () => agent(papel('projetos') + base + `Tarefa: audite o estado atual contra o que o dono pediu (está no contexto). Rode os testes e o build, abra o app em modo demonstração e confira. Devolva: tabela de escopo (item pedido, status feito/parcial/faltando, evidência), backlog ordenado com dono e critério de aceite, riscos e dependências do dono. Crie ${REPO}/PENDENCIAS.md curto com isso.`, { label: 'Projetos: auditoria', phase: 'Pesquisa' }),
])

phase('Decisão')
let decisao = await agent(papel('ceo') + base + `Tarefa: decida o plano da primeira rodada. Você tem três relatórios abaixo. Transforme-os em ordens para o back-end e para o front-end (cada ordem com critério de pronto verificável), e em ordens para os apps vizinhos se fizer sentido (essas só são executadas no fim; registre-as desde já). A especificação de design completa deve ser implementada na primeira rodada. Do mercado, escolha só o que cabe ao jeito de usar do dono. Seja concreto e ordenado por prioridade.\n\n### Pesquisa de mercado\n${mercado}\n\n### Especificação de design (também em ${REPO}/DESIGN.md)\n${design}\n\n### Auditoria de projetos\n${auditoria}`, { label: 'CEO: plano', phase: 'Decisão', schema: DECISAO })

const historico = []
const vizinhos = []
let rodada = 0
while (decisao && rodada < MAX) {
  rodada++
  vizinhos.push(...(decisao.ordens_vizinhos || []))
  historico.push(`Rodada ${rodada} — decisão do CEO: ${decisao.resumo}`)
  if (decisao.aprovado && !decisao.ordens_backend.length && !decisao.ordens_frontend.length) break
  log(`Rodada ${rodada}: ${decisao.ordens_backend.length} ordens de back-end, ${decisao.ordens_frontend.length} de front-end`)

  phase('Construção')
  const back = decisao.ordens_backend.length
    ? await agent(papel('backend') + base + `Tarefa (rodada ${rodada}): execute as ordens do CEO abaixo, na ordem. Rode os testes antes de cada commit e faça commit no branch local de trabalho. Devolva o relato definido no seu papel, incluindo qualquer função ou dado novo que o front-end precise usar.\n\n### Ordens\n${lista(decisao.ordens_backend)}`, { label: `Back-end r${rodada}`, phase: 'Construção' })
    : 'Sem ordens de back-end nesta rodada.'
  const front = decisao.ordens_frontend.length
    ? await agent(papel('frontend') + base + `Tarefa (rodada ${rodada}): execute as ordens do CEO abaixo, na ordem, seguindo ${REPO}/DESIGN.md. Ao terminar: testes, build de produção atualizado (os revisores vão servir esse build sem refazê-lo), capturas dos três tamanhos e dois temas, commit no branch local. Devolva o relato definido no seu papel.\n\n### Ordens\n${lista(decisao.ordens_frontend)}\n\n### O que o back-end entregou nesta rodada\n${back}`, { label: `Front-end r${rodada}`, phase: 'Construção' })
    : 'Sem ordens de front-end nesta rodada.'

  phase('Revisão')
  const feito = `### Ordens desta rodada\nBack-end:\n${lista(decisao.ordens_backend)}\nFront-end:\n${lista(decisao.ordens_frontend)}\n\n### Relato do back-end\n${back}\n\n### Relato do front-end\n${front}`
  const servir = (porta) => `O build de produção já está pronto em web/dist: NÃO rode build (outros revisores usam a mesma pasta ao mesmo tempo). Sirva com "npx vite preview web --port ${porta}" e encerre esse processo, pelo id dele, ao terminar. Não altere código-fonte.`
  const revs = await parallel([
    () => agent(papel('marketing-design') + base + `Tarefa (rodada ${rodada}): revise as telas renderizadas contra ${REPO}/DESIGN.md e contra a referência de design do contexto. ${servir(4181)} Devolva os apontamentos em ordem de impacto, com o valor exato a usar, ou diga claramente que está aprovado.\n\n${feito}`, { label: `Design revisa r${rodada}`, phase: 'Revisão' }),
    () => agent(papel('qa') + base + `Tarefa (rodada ${rodada}): teste o app conforme o seu papel. ${servir(4182)} Devolva os defeitos reproduzidos por gravidade e o que passou.\n\n${feito}`, { label: `QA r${rodada}`, phase: 'Revisão' }),
    () => agent(papel('projetos') + base + `Tarefa (rodada ${rodada}): audite a entrega desta rodada: cada ordem foi cumprida segundo o critério de pronto? ${servir(4183)} Rode os testes você mesmo. Atualize ${REPO}/PENDENCIAS.md (único arquivo que você pode alterar) e devolva: ordens cumpridas, não cumpridas ou parciais com evidência, e o que ainda falta do pedido original do dono.\n\n${feito}`, { label: `Projetos audita r${rodada}`, phase: 'Revisão' }),
    () => agent(papel('seguranca-privacidade') + base + `Tarefa (rodada ${rodada}): revise o estado atual do repositório conforme o seu papel, com atenção ao que mudou nesta rodada. Leitura de código e dos arquivos SQL; não altere nada. Devolva os achados por gravidade, separando confirmado de hipótese.\n\n${feito}`, { label: `Segurança r${rodada}`, phase: 'Revisão' }),
  ])
  const [rDesign, rQa, rProj, rSeg] = revs.map((r) => r || 'Revisão não concluída nesta rodada (tratar como não verificado).')

  phase('Decisão')
  const ultima = rodada >= MAX
  decisao = await agent(papel('ceo') + base + `Tarefa: decida a próxima rodada (esta foi a ${rodada} de no máximo ${MAX}). Leia as quatro revisões. Aprove (aprovado=true, listas de ordens vazias) somente se não restar defeito que bloqueia ou atrapalha, apontamento de design de impacto, achado de segurança confirmado ou item pedido pelo dono em aberto. Caso contrário, emita as ordens da próxima rodada, só o necessário, com critério de pronto. Não repita ordem já cumprida; se uma ordem falhou duas vezes, mude a abordagem ou recuse com motivo.${ultima ? ' ATENÇÃO: o limite de rodadas foi atingido; as ordens que você emitir agora NÃO serão executadas e entram no relatório como pendências.' : ''}\n\n### Histórico\n${historico.join('\n')}\n\n### Revisão de design\n${rDesign}\n\n### QA\n${rQa}\n\n### Projetos\n${rProj}\n\n### Segurança e privacidade\n${rSeg}`, { label: `CEO decide r${rodada}`, phase: 'Decisão', schema: DECISAO })
  if (ultima) { vizinhos.push(...((decisao && decisao.ordens_vizinhos) || [])); historico.push(`Decisão final: ${decisao ? decisao.resumo : 'sem decisão'}`); break }
}

phase('Ecossistema')
const porApp = {}
vizinhos.forEach((v) => { (porApp[v.app.toLowerCase().trim()] = porApp[v.app.toLowerCase().trim()] || []).push(v.ordem) })
const apps = Object.keys(porApp)
log(apps.length ? `Mudanças nos vizinhos: ${apps.join(', ')}` : 'O CEO não ordenou mudanças nos apps vizinhos')
const relVizinhos = await parallel(apps.map((app) => () =>
  agent(papel('frontend') + `Leia também ${REPO}/.claude/agents/backend.md: nesta tarefa você cobre os dois papéis no app vizinho.\n\n` + base + `Tarefa: execute no app vizinho "${app}" as ordens do CEO abaixo. Os repositórios dos vizinhos estão descritos no contexto; siga o CLAUDE.md do repositório em que for mexer (testes antes do commit, conferência nos três tamanhos e dois temas, nada de publicar). Trabalhe num branch local novo criado a partir do estado atual, faça commit lá e gere um arquivo de patch (git format-patch) em ${REPO}/patches/${app}/ para o dono poder aplicar. Se uma ordem for arriscada para dados existentes ou exigir mudança no banco, não execute: explique. Devolva: o que mudou, como verificou, capturas salvas, e o que não fez e por quê.\n\n### Ordens\n${lista(porApp[app])}`, { label: `Vizinho: ${app}`, phase: 'Ecossistema' }).then((r) => `## ${app}\n${r}`)))

phase('Relatório')
const relatorio = await agent(papel('ceo') + base + `Tarefa: escreva o relatório final ao dono do projeto e grave-o em ${REPO}/RELATORIO-CEO.md. Antes, confira você mesmo o estado final: rode os testes e o build e olhe as capturas mais recentes. Estrutura: (1) em três linhas, como o app ficou e se está pronto para publicar; (2) decisões tomadas e por quê, incluindo o que veio da pesquisa de mercado e o que você recusou; (3) o que cada especialista fez; (4) o que foi verificado e como, e o que NÃO foi verificado; (5) mudanças nos apps vizinhos; (6) pendências que dependem do dono, em ordem. Linguagem simples, sem jargão. Devolva o texto do relatório.\n\n### Histórico das rodadas\n${historico.join('\n')}\n\n### Última decisão\n${decisao ? JSON.stringify(decisao) : 'sem decisão'}\n\n### Pesquisa de mercado\n${mercado}\n\n### Apps vizinhos\n${relVizinhos.filter(Boolean).join('\n\n') || 'Nenhuma mudança ordenada.'}`, { label: 'CEO: relatório', phase: 'Relatório' })

return { rodadas: rodada, aprovado: !!(decisao && decisao.aprovado), historico, vizinhos: apps, relatorio }
