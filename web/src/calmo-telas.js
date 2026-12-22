// Visual calmo: contas de apoio de Contas, Planos, Metas e Mês (ordem C4). Funções puras: a tela só escreve o que sai daqui.
import { r2, mkey, addMonths, weekDays, weekAllow } from './logic.js';
import { inteiro } from './fila.js';

/** O que SAI, em reais inteiros, para cima (39,90 -> 40): conta, plano, valor por mês. O que sobra ou está guardado usa `inteiro`, para baixo. */
export const custo = (v) => -inteiro(-(Number(v) || 0)) || 0;
/** Os valores à vista, sem centavos, somam o total à vista? Se não, a tela avisa que a soma pode variar. */
export const fechaSoma = (partes, total) => partes.reduce((a, b) => a + b, 0) === total;
/**
 * Quanto o dinheiro da semana diminui (positivo) ou aumenta (negativo) se `antes` virar `depois` (dois ctx de logic.js):
 * { agora, depois, ym }. `agora`: a semana de hoje, que pode pesar mais, porque a diferença do mês cai só no que resta dele;
 * `depois`: uma semana comum do primeiro mês inteiro em que a mudança vale (`ym`), nunca antes de `from`.
 */
export function mudaSemanas(antes, depois, today, from = '') {
  const now = mkey(today), seg = addMonths(now, 1), ym = from > seg ? from : seg, dif = (dias) => r2(weekAllow(antes, dias, now) - weekAllow(depois, dias, now));
  return { agora: dif(weekDays(today, antes.cfg?.ws ?? 1)), depois: dif(Array.from({ length: 7 }, (_, i) => `${ym}-${String(8 + i).padStart(2, '0')}`)), ym };
}
