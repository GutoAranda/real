// Fecho da rodada 5 (Kaká): conta refeita à mão com números MEUS, diferentes dos do teste, da Bia e do Rafa.
// Uso: node entregas/rodada-5/projetos/conta-da-kaka.mjs web/src/logic.js      Sai com 1 se algum número diferir do esperado.
// Esperado, feito à mão:
// K1 (prazo): renda 4.100,00; fixa 1.275,30; meta 1.900,00 com 250,00 já guardados, até abr/27; hoje 14/01/2027.
//   faltam 1.650,00 em 4 meses (jan a abr): 412,50 por mês. Livre: 4.100,00 - 1.275,30 - 412,50 = 2.412,20.
//   semana de 11 a 17/01 (janeiro, 31 dias): 2.412,20 / 31 x 7 = 544,6903... = 544,69.
//   Guardar os 412,50 e depois trocar o "Já guardado" de 662,50 para 800,00 não pode mudar nenhum dos três.
// K2 (valor fixo, meio centavo): renda 2.950,02; meta 6.000,00 com 5.890,00, 180,00 por mês; hoje 17/02/2027.
//   reserva: menor entre 180,00 e os 110,00 que faltam = 110,00. Livre: 2.840,02.
//   semana de 15 a 21/02 (fevereiro, 28 dias): 2.840,02 / 28 x 7 = 710,005 = 710,01 (meio centavo para cima).
import { pathToFileURL } from 'node:url';
const L = await import(pathToFileURL(process.argv[2]).href);
const br = (n) => n.toFixed(2).replace('.', ',');
let falhas = 0;
const foto = (c, hoje) => { const ym = hoje.slice(0, 7); const m = L.monthPlan(c, ym, ym); return { reserva: m.goals, livre: m.free, semana: L.weekInfo(c, hoje, hoje).allow }; };
const linha = (cena, quando, f, esp) => { for (const k of Object.keys(esp)) { const ok = f[k] === esp[k]; if (!ok) falhas++; console.log(`${cena} | ${quando.padEnd(28)} | ${k.padEnd(7)} | esperado ${br(esp[k]).padStart(9)} | obtido ${br(f[k]).padStart(9)} | ${ok ? 'ok' : 'ERRADO'}`); } };
{ const hoje = '2027-01-14', esp = { reserva: 412.5, livre: 2412.2, semana: 544.69 };
  const c = { cfg: { income: [{ v: 4100 }], ws: 1 }, fixed: [{ id: 'f', name: 'Conta ficticia', v: 1275.3, day: 8 }], goals: [{ id: 'm', target: 1900, saved: 250, due: '2027-04-30' }], plan: [], entries: [] };
  linha('K1', 'antes de guardar', foto(c, hoje), esp);
  const g1 = L.goalDeposit(c.goals[0], 412.5, hoje).goal; const c1 = { ...c, goals: [g1] };
  linha('K1', 'depois de guardar 412,50', foto(c1, hoje), esp);
  const sug = L.goalMonthRest(g1, '2027-01'); if (sug !== 0) falhas++; console.log(`K1 | folha Guardar de novo no mês: esperado vazia (0,00) | obtido ${br(sug)} | ${sug === 0 ? 'ok' : 'ERRADO'}`);
  const r = L.goalSetSaved(g1, 800, hoje); const g2 = { ...g1, saved: r.saved, log: r.log }; const c2 = { ...c, goals: [g2] };
  linha('K1', '"Já guardado" 662,50 -> 800,00', foto(c2, hoje), esp); }
{ const hoje = '2027-02-17', esp = { reserva: 110, livre: 2840.02, semana: 710.01 };
  const c = { cfg: { income: [{ v: 2950.02 }], ws: 1 }, fixed: [], goals: [{ id: 'm', target: 6000, saved: 5890, pm: 180 }], plan: [], entries: [] };
  linha('K2', 'antes de guardar', foto(c, hoje), esp);
  const c1 = { ...c, goals: [L.goalDeposit(c.goals[0], 110, hoje).goal] };
  linha('K2', 'depois de guardar 110,00', foto(c1, hoje), esp); }
console.log(falhas ? `${falhas} número(s) diferente(s) do esperado` : 'tudo igual ao esperado');
process.exit(falhas ? 1 : 0);
