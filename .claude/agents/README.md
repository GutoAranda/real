# Equipe de agentes

Sete agentes reutilizáveis em qualquer projeto. Cada arquivo é a definição de um agente (papel, método, critério
de pronto e limites), sem nada específico deste app.

| Agente | Papel |
| --- | --- |
| `ceo` (Helena) | decide, pesquisa o mercado, ordena o trabalho e reporta ao dono |
| `projetos` (Otávio) | escopo, backlog, riscos e auditoria da entrega |
| `marketing-design` (Clarice) | marca, sistema visual, tom de voz e revisão das telas |
| `frontend` (Caio) | telas, estilos, acessibilidade e responsividade |
| `backend` (Dora) | regras, dados, sincronização, banco e integrações |
| `qa` (Tomás) | usa o app como usuário e tenta quebrá-lo |
| `seguranca-privacidade` (Íris) | acesso a dados, dados pessoais e integrações |

## Usar em outro projeto

Copie a pasta `.claude/agents/` para a raiz do outro repositório (vale só para ele) ou para `~/.claude/agents/`
(vale para todos os seus projetos naquela máquina). O Claude Code passa a oferecer os agentes pelo nome.

O roteiro que põe a equipe para trabalhar em ciclo (pesquisa, decisão, rodadas de implementação e revisão, relatório)
está em `.claude/workflows/equipe-produto.js`. Ele recebe o contexto do projeto como argumento, então serve para
outros apps: peça "rode o workflow equipe-produto" e diga o projeto e o objetivo.
