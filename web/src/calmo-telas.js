// Visual calmo: contas de apoio de Contas, Planos, Metas e Mês (ordem C4). Funções puras: a tela só escreve o que sai daqui.
import { r2, mkey, pad, isYm, addDays, addMonths, daysInMonth, monthsBetween, monthPlan, weekDays, weekAllow, weekInfo } from './logic.js';
import { inteiro } from './fila.js';

/** O que SAI, em reais inteiros, para cima (39,90 -> 40): conta, plano, valor por mês. O que sobra ou está guardado usa `inteiro`, para baixo. */
export const custo = (v) => -inteiro(-(Number(v) || 0)) || 0;
/** Os valores à vista, sem centavos, somam o total à vista? Se não, a tela avisa que a soma pode variar. */
export const fechaSoma = (partes, total) => partes.reduce((a, b) => a + b, 0) === total;
/**
 * Quanto o dinheiro das semanas diminui (positivo) ou aumenta (negativo) se `antes` virar `depois` (dois ctx de logic.js):
 * { agora, so, trechos: [{ ym, ate, v }] }, do mês de hoje em diante e em ordem.
 *   agora: o que sobra na semana de hoje, exato, com o gasto que passa a pesar nela, ou deixa de pesar (RAFA-7); so: ela é a última que toca este mês;
 *   trechos: meses seguidos em que a mudança pesa igual. `v` é uma semana comum do trecho (0 = não muda), de `ym` até `ate` (null = daí em
 *   diante). O primeiro é sempre o resto deste mês, que pesa mais: a diferença do mês cai só nas semanas que faltam.
 * `limite`: o mês em que o efeito já é o definitivo (a conta começou, a parcela antiga acabou). Depois dele só interessa a primeira mudança,
 * e só se nada mudou até lá.
 */
export function mudaSemanas(antes, depois, today, limite = '') {
  const now = mkey(today), semana = weekDays(today, antes.cfg?.ws ?? 1), dif = (dias) => r2(weekAllow(antes, dias, now) - weekAllow(depois, dias, now));
  const dias = (ym, de) => Array.from({ length: 7 }, (_, i) => `${ym}-${pad(de + i)}`), mes = (ym) => r2(monthPlan(antes, ym, now).free - monthPlan(depois, ym, now).free);
  const so = mkey(addDays(semana[6], 1)) > now, agora = r2(weekInfo(antes, today, today).sobra - weekInfo(depois, today, today).sobra), fixo = Math.min(480, Math.max(1, isYm(limite) ? monthsBetween(now, limite) : 1));
  const trechos = [{ ym: now, ate: now, v: so ? agora : dif(dias(now, daysInMonth(now) - 6)) }];
  let c = null, mudou = Math.abs(trechos[0].v) >= 1;
  for (let i = 1; i <= fixo + 60 && (i <= fixo || !mudou); i++) {
    const ym = addMonths(now, i), x = mes(ym);
    if (c != null && Math.abs(x - c) < 1) { trechos.at(-1).ate = ym; continue; }
    c = x; const v = dif(dias(ym, 8)); trechos.push({ ym, ate: ym, v }); if (Math.abs(v) >= 1) mudou = true;
  }
  trechos.at(-1).ate = null;
  return { agora, so, trechos };
}
