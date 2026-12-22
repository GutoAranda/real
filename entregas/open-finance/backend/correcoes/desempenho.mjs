import { receber, responder, conferirResposta } from '../../../../web/src/of.js';
import { addDays } from '../../../../web/src/logic.js';
import { createHash } from 'node:crypto';
const HOJE = '2027-01-20', A = 'aaaaaaaaaaa1', B = 'aaaaaaaaaaa2';
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
function caso(n, modo) {
  const it = (i, t) => ({ id: uuid(i), d: addDays(HOJE, -(i % 340) - 1 - (modo === 'pares' && t === 'in' ? 0 : 0)), v: modo === 'pares' ? 50 + (i % n) : 50, t, desc: t === 'out' ? 'PIX ENVIADO' : 'PIX RECEBIDO', st: 'ok', op: 'PIX', parc: null, meu: false, amb: false });
  const contas = [{ ref: A, con: 'cccccccccccc', tipo: 'conta', itens: Array.from({ length: n }, (_, i) => it(i, 'out')), fora: 0, mais: false, cont: null, desde: null, lida: true },
    { ref: B, con: 'cccccccccccc', tipo: 'conta', itens: Array.from({ length: n }, (_, i) => ({ ...it(i, 'in'), id: uuid(100000 + i) })), fora: 0, mais: false, cont: null, desde: null, lida: true }];
  return { contas, revistos: [], sumiram: [], reverCompleto: true, conexoes: [], chaveGeradaEm: null };
}
const base = (obs) => ({ cfg: { income: [], rules: {}, fixAlias: {}, ws: 1, closes: {} }, fixed: [], plan: [], entries: [], of: { ini: '2026-01-25', obs, cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } });
for (const [n, modo, obs] of [[500, "iguais", true], [500, "pares", false], [2500, "iguais", true], [2500, "iguais", false], [2500, "pares", false]]) {
  const conf = conferirResposta(caso(n, modo), { today: HOJE }); if (conf.erro) throw new Error(conf.erro);
  let t = performance.now(); const r = receber(base(obs), conf, { today: HOJE, agora: 1 }); const t1 = performance.now() - t;
  const e = r.estado, f = e.of.fila.find((x) => x.m !== 'auto');
  let t2 = 0; if (f) { t = performance.now(); const x = responder(e, f.id, f.t === 'out' ? { tipo: 'grupo', g: 'outros' } : { tipo: 'renda', modo: 'extra' }, { today: HOJE, agora: 2 }); t2 = performance.now() - t; if (!x) throw new Error('resp'); }
  const h = createHash('sha256').update(JSON.stringify(e)).digest('hex').slice(0, 16);
  console.log(`${n} ${modo} obs=${obs}: receber ${t1.toFixed(0)} ms, resposta ${t2.toFixed(0)} ms, fila ${e.of.fila.length}, visto ${Object.keys(e.of.visto).length}, of ${(JSON.stringify(e.of).length / 1024).toFixed(0)} kB, hash ${h}`);
}
