# Equipe de agentes

Oito agentes reutilizáveis em qualquer projeto. Cada arquivo é a definição de um agente (papel, método, critério
de pronto e limites), sem nada específico deste app.

| Agente | Papel |
| --- | --- |
| `ceo` (Claudia) | decide, pesquisa o mercado, ordena o trabalho e reporta ao dono |
| `projetos` (Kaká) | escopo, backlog, riscos e auditoria da entrega |
| `marketing-design` (Theus) | marca, sistema visual, tom de voz e revisão das telas |
| `frontend` (Duda) | telas, estilos, acessibilidade e responsividade |
| `backend` (Rafa) | regras, dados, sincronização, banco e integrações |
| `qa` (Bia) | usa o app como usuário e tenta quebrá-lo |
| `seguranca-privacidade` (Léo) | acesso a dados, dados pessoais e integrações |
| `sabrine` (Sabrine) | coach pessoal: decisões, treino, saúde mental, finanças pessoais e carreira; não faz parte da equipe de produto |

## Hierarquia

O dono fala com a CEO (Claudia); os outros agentes respondem a ela. Nada chega ao dono sem passar por ela, e é ela quem decide se apresenta ou se manda o próprio especialista apresentar. A Sabrine fica fora dessa cadeia: trabalha direto com o dono.

## Usar em outro projeto

Copie a pasta `.claude/agents/` para a raiz do outro repositório (vale só para ele) ou para `~/.claude/agents/`
(vale para todos os seus projetos naquela máquina). O Claude Code passa a oferecer os agentes pelo nome.

O roteiro que põe a equipe para trabalhar em ciclo (pesquisa, decisão, rodadas de implementação e revisão, relatório)
está em `.claude/workflows/equipe-produto.js`. Ele recebe o contexto do projeto como argumento, então serve para
outros apps: peça "rode o workflow equipe-produto" e diga o projeto e o objetivo.
