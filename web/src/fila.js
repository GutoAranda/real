// Visual calmo: a fila "um pedido por vez" da Semana (DESIGN.md, seção 15) e os textos de número sem centavos.
// Funções puras: a tela só desenha o que sai daqui. A conta da semana está em logic.js (weekView e weekFix).
import { isDate, addDays, dkey } from './logic.js';

/** Valor de tela, em reais inteiros: sobra para baixo (87,93 -> 87), o que falta para cima (-20,40 -> -21). A mesma regra de `big`, em weekView. */
export const inteiro = (v) => { const c = Math.round((Number(v) || 0) * 100); return c < 0 ? -Math.ceil(-c / 100) : Math.floor(c / 100); };

/**
 * Os pedidos que esperam o dono, na ordem em que aparecem (15.1):
 *   1. 'estourada': a semana de hoje passou e ninguém escolheu de onde sai. É o próprio cartão de cima;
 *   2. 'fechar': a semana passada, com lançamento, ainda aberta;
 *   3. 'plano': cada plano sem resposta, o mais antigo primeiro (`pend`, de `pending` em logic.js);
 *   4. 'banco': um só, com qualquer quantidade (`banco` = quantos lançamentos faltam).
 * v: weekView da semana de hoje; past: weekView da semana passada, ou null se não teve lançamento ou ainda não dá para fechar.
 * adiado: o dono tocou em "Esperar mais" hoje; o pedido de fechar vai para o fim e não fica à vista, mesmo se for o único.
 * Devolve { topo, pedido, resto }: `topo` diz que o cartão de cima é o pedido (e então não há outro à vista); `resto` são
 * os que ficam atrás de "e mais N".
 */
export function filaDaSemana({ v, past = null, pend = [], banco = 0, adiado = false }) {
  const topo = v.when === 'cur' && v.state === 'passou' && !v.fix.chosen && !v.closed, l = [];
  const f = past && past.when === 'past' && !past.closed ? { tipo: 'fechar', v: past } : null;
  if (f && !adiado) l.push(f);
  for (const p of [...pend].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0))) l.push({ tipo: 'plano', p });
  if (banco > 0) l.push({ tipo: 'banco', n: banco });
  const pedido = topo ? null : l[0] || null, resto = topo ? l : l.slice(1);
  return { topo, pedido, resto: f && adiado ? [...resto, f] : resto };
}

/** A conta que vence ("Para depois"): a primeira ainda não paga e quantas mais. null se não há. */
export function paraDepois(dues = []) { const l = dues.filter((f) => !f.paid); return l.length ? { f: l[0], mais: l.length - 1 } : null; }

/**
 * Até que dia o banco está contado. O dado do banco chega com um dia de atraso (D1): o que ele atualizou num dia vale até a véspera.
 * `quando`: a hora da última atualização (emDiaAte, em of.js). Devolve o dia (AAAA-MM-DD), no máximo ontem, ou null sem data.
 */
export function contadoAte(quando, today) {
  const d = quando ? new Date(quando) : null; if (!d || Number.isNaN(+d) || !isDate(today)) return null;
  const k = addDays(dkey(d), -1), ontem = addDays(today, -1); return k < ontem ? k : ontem;
}

/**
 * Já dá para fechar a semana que termina em `fim` (D3)? Uma situação só:
 *   'pode'   sem banco ligado, semana de antes de o banco ser ligado (`ini`), ou banco contado até o último dia dela;
 *   'espera' é o dia seguinte ao fim e o banco ainda não trouxe o último dia: nada a fazer;
 *   'atraso' passaram 24 h disso e o banco segue sem trazer: o dono decide se fecha assim mesmo.
 * ini: início da busca ('' = sem banco); ate: contadoAte.
 */
export function podeFechar({ ini = '', ate = null, fim, today }) {
  if (!ini || fim < ini || (ate && ate >= fim)) return 'pode';
  return today <= addDays(fim, 1) ? 'espera' : 'atraso';
}
