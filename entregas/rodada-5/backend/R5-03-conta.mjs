// R5-03: a conta dos dois exemplos, com a regra de um logic.js dado. Uso: node R5-03-conta.mjs <caminho do logic.js>
import { pathToFileURL } from 'node:url';
const L = await import(pathToFileURL(process.argv[2]).href);
const brl = (n) => n.toFixed(2).replace('.', ',');
const exemplos = [
  { nome: 'Exemplo 1: renda 3.000,00; meta de 1.000,00 até fev/27 (prazo); hoje 22/12/2026; guarda 333,34',
    hoje: '2026-12-22', dep: 333.34, esperado: { reserva: 333.34, livre: 2666.66, semana: 602.15 },
    ctx: { cfg: { income: [{ v: 3000 }], ws: 1 }, fixed: [], goals: [{ id: 'm', target: 1000, saved: 0, due: '2027-02-28' }], plan: [], entries: [] } },
  { nome: 'Exemplo 2: renda 4.250,00; fixa 1.200,00; meta de 5.000,00 com 4.400,00 guardados, 450,00 por mês; hoje 10/03/2027; guarda 450,00',
    hoje: '2027-03-10', dep: 450, esperado: { reserva: 450, livre: 2600, semana: 587.1 },
    ctx: { cfg: { income: [{ v: 4250 }], ws: 1 }, fixed: [{ id: 'f', name: 'Aluguel', v: 1200, day: 5 }], goals: [{ id: 'm', target: 5000, saved: 4400, pm: 450 }], plan: [], entries: [] } },
];
let falhas = 0;
for (const e of exemplos) {
  const ym = e.hoje.slice(0, 7);
  const foto = (c) => { const m = L.monthPlan(c, ym, ym); return { reserva: m.goals, livre: m.free, semana: L.weekInfo(c, e.hoje, e.hoje).allow }; };
  const depois = { ...e.ctx, goals: [L.goalDeposit(e.ctx.goals[0], e.dep, e.hoje).goal] };
  console.log(e.nome);
  for (const [quando, f] of [['antes de guardar ', foto(e.ctx)], ['depois de guardar', foto(depois)]]) for (const k of ['reserva', 'livre', 'semana']) {
    const ok = f[k] === e.esperado[k]; if (!ok) falhas++;
    console.log(`  ${quando} | ${k.padEnd(7)} | esperado ${brl(e.esperado[k]).padStart(9)} | obtido ${brl(f[k]).padStart(9)} | ${ok ? 'ok' : 'ERRADO'}`);
  }
  if (L.goalMonthRest) console.log(`  folha Guardar sugere: antes ${brl(L.goalMonthRest(e.ctx.goals[0], ym))}, depois ${brl(L.goalMonthRest(depois.goals[0], ym))} (0,00 = campo vazio)`);
  else console.log(`  folha Guardar sugere (regra antiga, goalMonthly): antes ${brl(L.goalMonthly(e.ctx.goals[0], ym))}, depois ${brl(L.goalMonthly(depois.goals[0], ym))}`);
}
console.log(falhas ? `${falhas} número(s) diferente(s) do esperado` : 'tudo igual ao esperado');
process.exit(falhas ? 1 : 0);
