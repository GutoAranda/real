// Rodada 5, ordem R5-03: guardar a parcela do mês não muda o livre do mês nem o valor da semana.
// Os dois exemplos têm a conta refeita à mão em entregas/rodada-5/backend/R5-03-conta-a-mao.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { goalMonthly, goalMonthRest, goalSavedAt, goalEta, goalDeposit, goalSetSaved, goalMonthDeposits, monthPlan, weekInfo, closeWeek, reopenWeek, addMonths, r2, pendingElsewhere, weekAllow, weekDays, dayRate, addDays, payFixed, TURN_FROM, TAB_COPY, tabCopy, tabCopies, leftByButton, mergeDoc } from './logic.js';

const guardar = (ctx, id, v, dia) => ({ ...ctx, goals: ctx.goals.map((g) => (g.id === id ? goalDeposit(g, v, dia).goal : g)) });

test('R5-03 exemplo 1: renda 3.000, meta de 1.000 até fev/27; guardar os 333,34 não muda livre nem semana', () => {
  const hoje = '2026-12-22', ym = '2026-12';
  const antes = { cfg: { income: [{ v: 3000 }], ws: 1 }, fixed: [], goals: [{ id: 'm', target: 1000, saved: 0, due: '2027-02-28' }], plan: [], entries: [] };
  // 1.000,00 / 3 meses (dez, jan, fev) = 333,333... -> 333,34 (para cima no centavo). Livre: 3.000,00 - 333,34 = 2.666,66.
  assert.deepEqual(monthPlan(antes, ym, ym), { income: 3000, fixed: 0, goals: 333.34, free: 2666.66 });
  // Semana de 21 a 27/12 (toda em dezembro, 31 dias): 2.666,66 / 31 x 7 = 602,149... -> 602,15.
  assert.equal(weekInfo(antes, hoje, hoje).allow, 602.15);
  assert.equal(goalMonthRest(antes.goals[0], ym), 333.34);

  const depois = guardar(antes, 'm', 333.34, hoje);
  assert.equal(depois.goals[0].saved, 333.34);
  assert.equal(goalMonthly(depois.goals[0], ym), 333.34, 'a reserva do mês continua 333,34 (antes caía para 222,22)');
  assert.deepEqual(monthPlan(depois, ym, ym), { income: 3000, fixed: 0, goals: 333.34, free: 2666.66 }, 'o livre continua 2.666,66 (antes subia para 2.777,78)');
  assert.equal(weekInfo(depois, hoje, hoje).allow, 602.15, 'a semana continua 602,15 (antes subia para 627,24)');
  assert.equal(goalMonthRest(depois.goals[0], ym), 0, 'a folha Guardar não sugere segunda parcela no mesmo mês');
  // A semana que atravessa a virada (28/12 a 03/01) também não muda: 4 dias de dezembro a 2.666,66/31 e 3 dias de
  // janeiro a 2.666,67/31 (janeiro: faltam 666,66 em 2 meses = 333,33; livre 2.666,67). 344,0852 + 258,0648 = 602,15.
  assert.equal(goalMonthly(antes.goals[0], '2027-01', ym), 333.33);
  assert.equal(goalMonthly(depois.goals[0], '2027-01', ym), 333.33);
  assert.equal(weekInfo(antes, '2026-12-28', hoje).allow, 602.15);
  assert.equal(weekInfo(depois, '2026-12-28', hoje).allow, 602.15);
  // Virou o mês: janeiro pede 333,33 e fevereiro 333,33. 333,34 + 333,33 + 333,33 = 1.000,00.
  const jan = guardar(depois, 'm', goalMonthRest(depois.goals[0], '2027-01'), '2027-01-10');
  assert.equal(goalMonthly(jan.goals[0], '2027-01'), 333.33);
  const fev = guardar(jan, 'm', goalMonthRest(jan.goals[0], '2027-02'), '2027-02-10');
  assert.equal(fev.goals[0].saved, 1000);
  assert.deepEqual(goalEta(fev.goals[0], '2027-02'), { state: 'done' });
});

test('R5-03 exemplo 2 (valor fixo por mês): renda 4.250, fixa 1.200, meta de 5.000 com 4.400 guardados a 450 por mês', () => {
  const hoje = '2027-03-10', ym = '2027-03';
  const antes = { cfg: { income: [{ v: 4250 }], ws: 1 }, fixed: [{ id: 'f', name: 'Aluguel', v: 1200, day: 5 }], goals: [{ id: 'm', target: 5000, saved: 4400, pm: 450 }], plan: [], entries: [] };
  // Faltam 600,00; a parcela é 450,00. Livre: 4.250,00 - 1.200,00 - 450,00 = 2.600,00.
  assert.deepEqual(monthPlan(antes, ym, ym), { income: 4250, fixed: 1200, goals: 450, free: 2600 });
  // Semana de 08 a 14/03 (toda em março, 31 dias): 2.600,00 / 31 x 7 = 587,096... -> 587,10.
  assert.equal(weekInfo(antes, hoje, hoje).allow, 587.1);

  const depois = guardar(antes, 'm', 450, hoje);
  // Antes da correção: faltariam 150,00, a reserva cairia para 150,00 e o livre subiria para 2.900,00 (semana 654,84).
  assert.deepEqual(monthPlan(depois, ym, ym), { income: 4250, fixed: 1200, goals: 450, free: 2600 });
  assert.equal(weekInfo(depois, hoje, hoje).allow, 587.1);
  assert.equal(goalMonthRest(depois.goals[0], ym), 0);
  // Abril: só faltam 150,00, então a parcela é 150,00 (livre 2.900,00), com ou sem o depósito de março já feito.
  assert.equal(monthPlan(antes, '2027-04', ym).free, 2900);
  assert.equal(monthPlan(depois, '2027-04', ym).free, 2900);
  assert.deepEqual(goalEta(depois.goals[0], ym), { state: 'ym', ym: '2027-04', months: 2 });
});

test('R5-03 invariante: nenhum movimento do mês de hoje (guardar, retirar, a mais, a menos) muda o livre de mês nenhum nem semana nenhuma', () => {
  const hoje = '2026-12-22', now = '2026-12';
  const metas = [
    { id: 'm', target: 1000, saved: 0, due: '2027-02-28' },
    { id: 'm', target: 1000, saved: 250.55, due: '2027-06-30' },
    { id: 'm', target: 5000, saved: 4400, pm: 450 },
    { id: 'm', target: 12000, saved: 3400, pm: 500, log: [{ d: '2026-12-02', v: 500 }] },
    { id: 'm', target: 800, saved: 100, due: '2026-10-01' }, // prazo vencido
    { id: 'm', target: 0.05, saved: 0, due: '2027-12-31' },
    { id: 'm', target: 300, saved: 300, pm: 50 }, // já cumprida: retirar não cria reserva no meio do mês
  ];
  const meses = ['2026-11', '2026-12', '2027-01', '2027-02', '2027-03'];
  const semanas = ['2026-11-30', '2026-12-22', '2026-12-28', '2027-01-20', '2027-02-26'];
  for (const g0 of metas) {
    const ctx0 = { cfg: { income: [{ v: 3000 }], ws: 1 }, fixed: [{ id: 'f', v: 700, day: 5 }], goals: [g0], plan: [], entries: [] };
    const foto = (c) => JSON.stringify([meses.map((m) => monthPlan(c, m, now)), semanas.map((k) => weekInfo(c, k, hoje).allow)]);
    const base = foto(ctx0), parcela = goalMonthly(g0, now);
    for (const v of [parcela, r2(parcela / 2), r2(parcela + 123.45), 0.01, 1e6, -0.01, -50, -(g0.saved || 0)]) {
      const r = goalDeposit(g0, v, hoje);
      if (r.err) continue; // movimento recusado (valor zero, retirada maior que o guardado): nada muda mesmo
      const ctx = { ...ctx0, goals: [r.goal] };
      assert.equal(foto(ctx), base, `${JSON.stringify(g0)} com ${v}`);
      // Dois movimentos seguidos no mês também não mudam nada.
      const r2o = goalDeposit(r.goal, 10, hoje);
      if (!r2o.err) assert.equal(foto({ ...ctx0, goals: [r2o.goal] }), base);
      // A sugestão da folha nunca passa do que falta para a meta, nem fica negativa.
      const resto = goalMonthRest(r.goal, now), falta = Math.max(0, r2(r.goal.target - r.goal.saved));
      assert.ok(resto >= 0 && resto <= falta, `sugestão ${resto}, falta ${falta}`);
    }
  }
});

test('R5-03: sobra de semana mandada para a meta não muda a conta do mês e não conta como parcela; reabrir desfaz', () => {
  const hoje = '2026-12-22', now = '2026-12';
  const ctx = { cfg: { income: [{ v: 3000 }], ws: 1 }, fixed: [], goals: [{ id: 'm', target: 1000, saved: 0, due: '2027-02-28' }], plan: [], entries: [{ d: '2026-12-15', v: 500, g: 'x' }] };
  const livre = monthPlan(ctx, now, now).free, semana = weekInfo(ctx, hoje, hoje).allow;
  const f = closeWeek(ctx, '2026-12-15', { to: 'goal', goal: 'm', today: hoje });
  assert.equal(f.v, 102.15); // 602,15 da semana - 500,00 gastos
  const fechado = { ...ctx, cfg: { ...ctx.cfg, closes: f.closes }, goals: f.goals };
  assert.equal(fechado.goals[0].saved, 102.15);
  assert.equal(monthPlan(fechado, now, now).free, livre);
  assert.equal(weekInfo(fechado, hoje, hoje).allow, semana);
  assert.equal(goalMonthRest(fechado.goals[0], now), 333.34, 'a sobra é dinheiro a mais: a parcela do mês continua por guardar');
  const r = reopenWeek(fechado, '2026-12-15');
  assert.equal(r.goals[0].saved, 0); assert.equal(goalSavedAt(r.goals[0], now), 0);
  assert.equal(monthPlan({ ...fechado, goals: r.goals }, now, now).free, livre);
  // Quem guardou a mais em dezembro tem parcela menor em janeiro, quando o mês vira: faltam 564,51 em 2 meses = 282,26.
  const comParcela = goalDeposit(fechado.goals[0], 333.34, hoje).goal;
  assert.equal(goalMonthly(comParcela, '2027-01', '2027-01'), 282.26);
});

test('R5-03: seguir a sugestão da folha mês a mês fecha a meta no prazo, e as parcelas somam o alvo', () => {
  for (const g0 of [{ target: 1000, saved: 0, due: '2027-02-28' }, { target: 1000, saved: 0, due: '2056-12-31' }, { target: 100, saved: 0.01, due: '2029-07-15' }, { target: 9999999.99, saved: 0, due: '2056-12-31' }, { target: 5000, saved: 4400, pm: 450 }, { target: 777.77, saved: 0, pm: 100 }]) {
    let g = { ...g0 }, m = '2026-12', soma = 0, n = 0;
    while (g.saved < g.target) {
      const v = goalMonthRest(g, m); assert.ok(v > 0, `${JSON.stringify(g0)} em ${m}`);
      assert.equal(v, goalMonthly(g, m), 'sem depósito no mês, a sugestão é a parcela inteira');
      g = goalDeposit(g, v, `${m}-15`).goal; soma = r2(soma + v);
      assert.equal(goalMonthRest(g, m), 0, 'guardou a parcela: não há segunda sugestão no mês');
      assert.equal(goalMonthly(g, m), v, 'e a reserva do mês não muda');
      if (g.saved < g.target) m = addMonths(m, 1); assert.ok(++n < 700);
    }
    assert.equal(g.saved, g0.target); assert.equal(r2(g0.saved + soma), g0.target, 'nenhum centavo perdido');
    if (g0.due) assert.equal(m, g0.due.slice(0, 7), JSON.stringify(g0));
  }
});

test('R5-03 bordas: guardado em partes, histórico estragado, meta pausada, mês passado e virada de ano', () => {
  const ym = '2026-12', g = { id: 'm', target: 1000, saved: 0, due: '2027-02-28' };
  // Em partes: 100,00 e depois 233,34. A sugestão é sempre o que falta da parcela.
  const p1 = goalDeposit(g, 100, '2026-12-05').goal; assert.equal(goalMonthRest(p1, ym), 233.34);
  const p2 = goalDeposit(p1, 233.34, '2026-12-20').goal; assert.equal(goalMonthRest(p2, ym), 0);
  // Guardou e retirou no mês: a parcela volta a estar por guardar; a reserva do mês não muda em nenhum momento.
  const p3 = goalDeposit(p2, -333.34, '2026-12-21').goal; assert.equal(goalMonthRest(p3, ym), 333.34);
  for (const x of [g, p1, p2, p3]) assert.equal(goalMonthly(x, ym), 333.34);
  // Histórico com lixo (tipo errado, data impossível, HTML, valor não numérico): a linha é ignorada, a conta não quebra.
  const lixo = { ...g, saved: 200, log: [null, 7, 'x', { d: '2026-12-99', v: 50 }, { d: '<b>2026-12-01</b>', v: 50 }, { d: 20261201, v: 50 }, { d: '2026-12-01', v: '50' }, { d: '2026-12-01', v: NaN }, { d: '2026-12-01', v: Infinity }, { d: '2026-12-03', v: 200 }] };
  assert.equal(goalSavedAt(lixo, ym), 0); assert.equal(goalMonthly(lixo, ym), 333.34); assert.equal(goalMonthRest(lixo, ym), 133.34);
  assert.equal(goalSavedAt({ saved: 10, log: [{ d: '2026-12-03', v: 500 }] }, ym), 0, 'nunca negativo');
  assert.equal(goalSavedAt({ saved: 10 }, ym), 10); assert.equal(goalSavedAt({}, ym), 0);
  // Pausada: não reserva nada, na hora. Cumprida no começo do mês: zero.
  assert.equal(goalMonthly({ ...p1, off: true }, ym), 0); assert.equal(goalMonthRest({ ...p1, off: true }, ym), 0);
  assert.equal(goalMonthly({ target: 500, saved: 500, pm: 50 }, ym), 0);
  // Mês passado visto de hoje: novembro usa o guardado do começo de novembro (os depósitos de nov e dez saem da conta).
  const nov = { target: 1200, saved: 700, pm: 300, log: [{ d: '2026-11-10', v: 300 }, { d: '2026-12-10', v: 300 }] };
  assert.equal(goalSavedAt(nov, '2026-11'), 100); assert.equal(goalSavedAt(nov, '2026-12'), 400); assert.equal(goalSavedAt(nov, '2027-01'), 700);
  assert.deepEqual(['2026-11', '2026-12', '2027-01', '2027-02', '2027-03'].map((m) => goalMonthly(nov, m, ym)), [300, 300, 300, 200, 0]);
  // Sem `now`, o mês pedido vale como o de hoje (compatível com as chamadas antigas).
  assert.equal(goalMonthly(g, '2027-01'), 500); assert.equal(goalMonthly(g, '2027-01', ym), 333.33);
});

test('R5-03: a folha Guardar (app.js) sugere o que falta da parcela do mês, não a parcela de novo', () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const linha = app.split('\n').find((l) => l.startsWith('function openDeposit('));
  assert.match(linha, /inVal\(goalMonthRest\(g, mkey\(today\(\)\)\)\)/);
  assert.doesNotMatch(linha, /goalMonthly\(/);
});

// Era o teste pendente (todo) da R5-03. Passou a valer com a R5-03a: a folha Editar meta grava a diferença no histórico
// (goalSetSaved). O teste antigo montava a meta editada SEM a linha no histórico, que é justamente o que a folha deixou
// de gravar; agora monta o que a folha grava. Sem histórico não há como a conta distinguir "editou hoje" de "já estava
// guardado no começo do mês" (meta nova com valor guardado), então aquele formato continua mudando a parcela, de propósito.
test('R5-03: trocar o "Já guardado" na folha Editar meta não muda o livre do mês', () => {
  const ym = '2026-12', ctx = { cfg: { income: [{ v: 3000 }] }, fixed: [], goals: [{ id: 'm', target: 1000, saved: 0, due: '2027-02-28' }] };
  const editado = { ...ctx, goals: [{ ...ctx.goals[0], ...goalSetSaved(ctx.goals[0], 333.34, '2026-12-22') }] }; // o que commitGoal (app.js) grava
  assert.equal(editado.goals[0].saved, 333.34);
  assert.equal(monthPlan(editado, ym, ym).free, monthPlan(ctx, ym, ym).free);
  assert.equal(monthPlan(editado, ym, ym).free, 2666.66);
});

// R5-03a (achado da Bia, bloqueio): a folha "Editar meta" grava a diferença do "Já guardado" no histórico (goalSetSaved).
const editar = (g, saved, dia) => ({ ...g, ...goalSetSaved(g, saved, dia) });
test('R5-03a: trocar o "Já guardado" (para mais ou para menos) não muda o livre de mês nenhum nem semana nenhuma', () => {
  const hoje = '2026-12-21', now = '2026-12';
  // Cenário A da Bia, refeito pelos números do achado: sobram 3.349,60 depois das fixas; meta de 2.500,00 com 350,00
  // guardados até mai/27. Faltam 2.150,00 em 6 meses = 358,333... -> 358,34. Livre 2.991,26; semana 2.991,26/31x7 = 675,45.
  const A = { cfg: { income: [{ v: 3349.6 }], ws: 1 }, fixed: [], goals: [{ id: 'm', target: 2500, saved: 350, due: '2027-05-31' }], plan: [], entries: [] };
  assert.deepEqual(monthPlan(A, now, now), { income: 3349.6, fixed: 0, goals: 358.34, free: 2991.26 });
  assert.equal(weekInfo(A, hoje, hoje).allow, 675.45);
  // Antes: 350,00 -> 708,34 pela folha Editar dava reserva 298,61, livre 3.050,99 e semana 688,93.
  const sem = { ...A, goals: [{ ...A.goals[0], saved: 708.34 }] };
  assert.equal(monthPlan(sem, now, now).free, 3050.99, 'sem a linha no histórico o livre sobe (o defeito)');
  const ed = { ...A, goals: [editar(A.goals[0], 708.34, hoje)] };
  assert.deepEqual(ed.goals[0].log, [{ d: hoje, v: 358.34 }]);
  assert.deepEqual(monthPlan(ed, now, now), monthPlan(A, now, now));
  assert.equal(weekInfo(ed, hoje, hoje).allow, 675.45);
  assert.equal(goalMonthRest(ed.goals[0], now), 0, 'a diferença conta como a parcela do mês: a folha Guardar não sugere outra');
  // Variante da Bia: guardar 358,34 pela folha Guardar e depois editar para 1.000,00 (antes: livre 3.039,87).
  const v = { ...A, goals: [editar(goalDeposit(A.goals[0], 358.34, hoje).goal, 1000, hoje)] };
  assert.equal(v.goals[0].saved, 1000); assert.equal(monthPlan(v, now, now).free, 2991.26);
  // Invariante: qualquer valor novo, em metas de todo tipo, deixa meses e semanas como estavam.
  const meses = ['2026-11', '2026-12', '2027-01', '2027-02'], semanas = ['2026-11-30', '2026-12-21', '2026-12-28', '2027-01-20'];
  for (const g0 of [A.goals[0], { id: 'm', target: 3000, saved: 600, pm: 300 }, { id: 'm', target: 12000, saved: 3400, pm: 500, log: [{ d: '2026-12-02', v: 500 }] }, { id: 'm', target: 300, saved: 300, pm: 50 }, { id: 'm', target: 800, saved: 100, due: '2026-10-01' }]) {
    const c0 = { ...A, goals: [g0] }, foto = (c) => JSON.stringify([meses.map((m) => monthPlan(c, m, now)), semanas.map((k) => weekInfo(c, k, hoje).allow)]);
    for (const novo of [0, 0.01, 350, 900, g0.target, g0.target + 10, 9999999.99]) {
      const g = editar(g0, novo, hoje);
      assert.equal(g.saved, novo); assert.equal(foto({ ...A, goals: [g] }), foto(c0), `${JSON.stringify(g0)} para ${novo}`);
      assert.equal(goalSavedAt(g, now), goalSavedAt(g0, now), 'o guardado do começo do mês é o mesmo');
      assert.equal(foto({ ...A, goals: [editar(g, g0.saved, hoje)] }), foto(c0), 'ida e volta');
    }
  }
  // Editar em janeiro não refaz a parcela de dezembro (antes refazia): dezembro continua 358,34.
  const jan = editar(A.goals[0], 900, '2027-01-10');
  assert.equal(goalMonthly(jan, '2026-12', '2027-01'), 358.34); assert.equal(goalMonthly(jan, '2027-01', '2027-01'), 430);
});
test('R5-03a bordas: mesmo valor não cria linha, meta nova não cria linha, entrada torta vale zero, histórico fica em 60', () => {
  const g = { id: 'm', target: 1000, saved: 200, due: '2027-02-28', log: [{ d: '2026-12-01', v: 200 }] };
  assert.deepEqual(goalSetSaved(g, 200, '2026-12-21'), { saved: 200, log: g.log }, 'salvar a folha sem mexer no campo não deixa rastro');
  assert.deepEqual(goalSetSaved(null, 500, '2026-12-21'), { saved: 500, log: [] }, 'meta nova já com valor: ponto de partida, sem linha');
  assert.deepEqual(goalSetSaved(undefined, NaN, '2026-12-21'), { saved: 0, log: [] });
  for (const lixo of [NaN, Infinity, -5, '900', null, undefined, {}, '<b>']) assert.equal(goalSetSaved(g, lixo, '2026-12-21').saved, 0, String(lixo));
  assert.equal(goalSetSaved(g, 1e12, '2026-12-21').saved, 9999999.99, 'nunca passa do maior valor aceito');
  assert.deepEqual(goalSetSaved(g, 900, '2026-12-99'), { saved: 900, log: g.log }, 'data impossível não vira linha');
  assert.deepEqual(goalSetSaved({ saved: 100, log: 'x' }, 150, '2026-12-21').log, [{ d: '2026-12-21', v: 50 }], 'histórico que não é lista');
  assert.deepEqual(goalSetSaved({ saved: 0.1 }, 0.3, '2026-12-21').log, [{ d: '2026-12-21', v: 0.2 }], 'diferença em centavos exatos');
  const cheio = { saved: 60, log: Array.from({ length: 60 }, () => ({ d: '2026-12-01', v: 1 })) };
  assert.equal(goalSetSaved(cheio, 70, '2026-12-21').log.length, 60);
  assert.equal(g.log.length, 1, 'não altera a meta recebida');
});
test('R5-03a (achado 6): guardar pela folha e depois zerar o "Já guardado" devolve a sugestão da folha Guardar', () => {
  const now = '2026-12', g = { id: 'm', target: 1000, saved: 0, due: '2027-02-28' };
  const dep = goalDeposit(g, 333.34, '2026-12-05').goal; assert.equal(goalMonthRest(dep, now), 0);
  const semLinha = { ...dep, saved: 0 }; assert.equal(goalMonthRest(semLinha, now), 0, 'o defeito: nada guardado e a folha vazia');
  const zerado = editar(dep, 0, '2026-12-21');
  assert.equal(goalMonthDeposits(zerado, now), 0); assert.equal(goalMonthRest(zerado, now), 333.34); assert.equal(goalMonthly(zerado, now), 333.34);
});
test('R5-03a: a folha Editar meta (app.js) grava o guardado por goalSetSaved, a partir da meta que está gravada', () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  // C4: a leitura dos campos passou para goalRow (serve também para dizer o efeito enquanto se digita); commitGoal grava o que ela devolve.
  const corpo = app.slice(app.indexOf('function goalRow('), app.indexOf('function openDeposit('));
  assert.match(corpo, /function commitGoal\(\) \{\s*const \{ row, tg, sv, pm \} = goalRow\(\)/);
  assert.match(corpo, /if \(was\) Object\.assign\(row, goalSetSaved\(was, row\.saved, today\(\)\)\)/);
  // Nenhum outro lugar do app escreve `saved` de meta fora de goalDeposit, goalSetSaved, closeWeek e reopenWeek.
  assert.equal((app.match(/saved: (?!0[,}]|r\.goal\.saved|sv\.v|\d)/g) || []).length, 0);
});

// R5-03b (achado da Bia): a semana que atravessa a virada do mês.
// TESTE ANTIGO ALTERADO NA ORDEM OF-R4. Motivo: ele fixava a regra de antes ("no dia 1 vale o guardado de verdade, e a
// semana muda sozinha": 675,45 virava 668,51; 491,13 virava 512,90 ou 483,87) à espera da decisão da Claudia. A decisão
// veio (entregas/open-finance/ceo/anexo.md, decisão 2): a semana que atravessa a virada guarda o valor com que começou,
// e a diferença vai para as semanas seguintes do mês novo. Os cenários e as contas de dezembro são os mesmos; mudaram os
// números esperados em 01/01, e entraram as semanas seguintes (conta do back-end, NÃO refeita à mão pela Bia).
test('R5-03b / OF-R4: semana de 28/12 a 03/01 vista em 31/12 e em 01/01 não muda, para quem não guardou, guardou a parcela e guardou a mais; a diferença cai de 04/01 em diante', () => {
  const sem = (c, hoje, k = '2026-12-28') => weekInfo(c, k, hoje).allow;
  const seguintes = (c, hoje) => ['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'].map((k) => sem(c, hoje, k));
  // Cenário A (ver R5-03a): sobram 3.349,60; meta de 2.500,00 com 350,00, até mai/27. Dezembro: 358,34, livre 2.991,26.
  const A = { cfg: { income: [{ v: 3349.6 }], ws: 1 }, fixed: [], goals: [{ id: 'm', target: 2500, saved: 350, due: '2027-05-31' }], plan: [], entries: [] };
  // Não guardou. Em 31/12 janeiro supõe 358,34 guardados: faltam 1.791,66 em 5 meses = 358,34, livre 2.991,26.
  // 4 dias x 2.991,26/31 + 3 dias x 2.991,26/31 = 675,45.
  assert.equal(monthPlan(A, '2027-01', '2026-12').free, 2991.26); assert.equal(sem(A, '2026-12-31'), 675.45);
  // Em 01/01 vale o guardado de verdade (350,00): faltam 2.150,00 em 5 meses = 430,00, livre de janeiro 2.919,60 (71,66 a menos).
  // A semana de 28/12 segue 675,45 até domingo (antes caía para 668,51 no dia 1).
  assert.equal(monthPlan(A, '2027-01', '2027-01').free, 2919.6);
  for (const hoje of ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-20', '2027-03-15']) assert.equal(sem(A, hoje), 675.45, `vista em ${hoje}`);
  // Os dias 1 a 3 ficam com 3 x 2.991,26/31 = 289,4768. Para os 28 dias de 04 a 31/01 sobram 2.919,60 - 289,4768 =
  // 2.630,1232: 657,53 por semana (em 31/12 cada uma valia 675,45; sem a regra valeriam 659,26).
  assert.deepEqual(seguintes(A, '2026-12-31'), [675.45, 675.45, 675.45, 675.45]);
  assert.deepEqual(seguintes(A, '2027-01-01'), [657.53, 657.53, 657.53, 657.53]);
  // Guardou exatamente a parcela: nada muda na virada, nem depois.
  const Ap = { ...A, goals: [goalDeposit(A.goals[0], 358.34, '2026-12-10').goal] };
  assert.equal(sem(Ap, '2026-12-31'), 675.45); assert.equal(sem(Ap, '2027-01-01'), 675.45); assert.deepEqual(seguintes(Ap, '2027-01-01'), [675.45, 675.45, 675.45, 675.45]);
  // Cenário C: sobram 2.400,00; meta de 900,00 até mar/27 (4 meses): 225,00 por mês, livre 2.175,00.
  const C = { cfg: { income: [{ v: 2400 }], ws: 1 }, fixed: [], goals: [{ id: 'm', target: 900, saved: 0, due: '2027-03-31' }], plan: [], entries: [] };
  assert.equal(monthPlan(C, '2026-12', '2026-12').free, 2175);
  // Guardou os 900,00 de uma vez em dezembro. Em 31/12 janeiro ainda supõe só a parcela (225,00): 2.175,00/31 x 7 = 491,13.
  const Cm = { ...C, goals: [goalDeposit(C.goals[0], 900, '2026-12-10').goal] };
  assert.equal(sem(Cm, '2026-12-31'), 491.13);
  // Em 01/01 a meta está cumprida: janeiro não reserva nada, livre 2.400,00. A semana segue 491,13 (antes subia para 512,90).
  // Para 04 a 31/01 sobram 2.400,00 - 3 x 2.175/31 = 2.189,5161: 547,38 por semana.
  assert.equal(monthPlan(Cm, '2027-01', '2027-01').free, 2400); assert.equal(sem(Cm, '2027-01-01'), 491.13); assert.equal(sem(Cm, '2027-01-03'), 491.13);
  assert.deepEqual(seguintes(Cm, '2027-01-01'), [547.38, 547.38, 547.38, 547.38]);
  // Não guardou nada em C: janeiro passa a pedir 300,00 (900/3), livre 2.100,00. A semana segue 491,13 (antes caía para
  // 483,87); para 04 a 31/01 sobram 2.100,00 - 210,4839 = 1.889,5161: 472,38 por semana.
  assert.equal(sem(C, '2026-12-31'), 491.13); assert.equal(sem(C, '2027-01-01'), 491.13);
  assert.deepEqual(seguintes(C, '2027-01-01'), [472.38, 472.38, 472.38, 472.38]);
});
test('OF-R4 virada do mês, invariante: a semana que atravessa a virada vale o mesmo no último dia do mês, no dia 1 e meses depois, com qualquer depósito ou retirada; os dias do mês novo somam o livre dele', () => {
  const dias = (ym) => Array.from({ length: new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate() }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`);
  const metas = [{ id: 'a', target: 2500, saved: 350, due: '2027-11-30' }, { id: 'b', target: 12000, saved: 3400, pm: 500, due: '' }];
  // Viradas de 2027 (todas de TURN_FROM em diante), com a semana começando na segunda, no domingo e no sábado.
  for (const ym of ['2027-01', '2027-02', '2027-03', '2027-04', '2027-07', '2027-10']) for (const ws of [1, 0, 6]) for (const mov of [[], [358.34], [900], [0.01], [200, -150], [500, 500, 40.07], [-300]]) {
    const antes = addMonths(ym, -1), um = `${ym}-01`, ultimo = addDays(um, -1);
    let goals = metas.map((g) => ({ ...g }));
    mov.forEach((v, i) => { const r = goalDeposit(goals[i % 2], v, `${antes}-${String(5 + i * 7).padStart(2, '0')}`); if (r.goal) goals[i % 2] = r.goal; });
    const c = { cfg: { income: [{ v: 5200 }], ws }, fixed: [{ id: 'f', kind: 'conta', name: 'Aluguel', v: 1450, day: 5, first: '', paid: {} }], goals, plan: [], entries: [] };
    const k = weekDays(um, ws)[0], rot = `${ym} ws ${ws} mov ${mov}`;
    const naVespera = weekInfo(c, k, ultimo).allow;
    // 1. A semana da virada: igual vista na véspera, em cada dia dela no mês novo, e muito depois.
    // (Mês que começa junto com a semana não tem semana atravessando: a primeira semana dele ainda não tinha começado.)
    if (k < um) {
      for (const hoje of [um, addDays(k, 6), addDays(um, 20), `${addMonths(ym, 2)}-15`]) assert.equal(weekInfo(c, k, hoje).allow, naVespera, `${rot}: semana de ${k} vista em ${hoje}`);
      // Depósito feito já no mês novo, dentro da própria semana, também não mexe nela.
      const depois = { ...c, goals: [goalDeposit(goals[0], 123.45, um).goal, goals[1]] };
      assert.equal(weekInfo(depois, k, addDays(um, 1)).allow, naVespera, `${rot}: depósito no dia 1`);
    }
    // 2. Os dias do mês novo somam o livre do mês novo (nada some, nada sobra).
    const livre = monthPlan(c, ym, ym).free;
    assert.ok(Math.abs(dias(ym).reduce((a, d) => a + dayRate(c, d, ym), 0) - livre) < 1e-6, `${rot}: dias de ${ym} não somam ${livre}`);
    // 3. Semanas inteiras do mês novo, depois da virada, valem todas o mesmo (a diferença é repartida por igual).
    const ini = k === um ? um : addDays(k, 7), inteiras = [];
    for (let s = ini; addDays(s, 6) <= dias(ym).at(-1); s = addDays(s, 7)) inteiras.push(weekInfo(c, s, um).allow);
    assert.ok(inteiras.every((v) => Math.abs(v - inteiras[0]) < 0.005), `${rot}: ${inteiras}`);
    // 4. O mês anterior, visto do mês novo, não muda.
    assert.equal(monthPlan(c, antes, ym).free, monthPlan(c, antes, antes).free, rot);
  }
});
test('OF-R4 virada do mês, bordas: mês que começa junto com a semana, meta criada no mês novo, meta pausada, virada de antes da regra e ano bissexto', () => {
  const base = (goals, ws = 1) => ({ cfg: { income: [{ v: 2400 }], ws }, fixed: [], goals, plan: [], entries: [] });
  const meta = (x = {}) => ({ id: 'm', target: 900, saved: 0, due: '2027-06-30', ...x });
  // Fevereiro e março de 2027 começam numa segunda: nenhuma semana atravessa a virada, e o mês inteiro usa o guardado de verdade.
  const c = base([meta()]);
  assert.equal(weekInfo(c, '2027-02-01', '2027-02-01').allow, r2(monthPlan(c, '2027-02', '2027-02').free / 4));
  // Com a semana começando no domingo, 31/01 a 06/02 atravessa: guarda o valor da véspera (sábado 30/01).
  const cd = base([meta()], 0);
  assert.equal(weekInfo(cd, '2027-01-31', '2027-02-01').allow, weekInfo(cd, '2027-01-31', '2027-01-30').allow);
  assert.notEqual(monthPlan(cd, '2027-02', '2027-02').free, monthPlan(cd, '2027-02', '2027-01').free, 'o caso tem diferença de verdade');
  // Meta criada em janeiro (ini = 2027-01): não existia na virada, nada foi suposto; janeiro inteiro usa a conta de janeiro.
  const nova = base([meta({ ini: '2027-01' })]), livreJan = monthPlan(nova, '2027-01', '2027-01').free;
  assert.equal(weekInfo(nova, '2027-01-04', '2027-01-10').allow, r2((livreJan / 31) * 7));
  // No mês seguinte ela já existia: a semana de 29/03 a 04/04 guarda o valor da véspera.
  assert.equal(weekInfo(nova, '2027-03-29', '2027-04-01').allow, weekInfo(nova, '2027-03-29', '2027-03-31').allow);
  // `ini` torto não derruba a conta: vale como meta que já existia.
  for (const ini of ['2027-13', 7, null, '<b>', {}]) assert.equal(weekInfo(base([meta({ ini })]), '2026-12-28', '2027-01-01').allow, weekInfo(base([meta()]), '2026-12-28', '2027-01-01').allow);
  // Meta pausada não reserva nada, nem antes nem depois: sem diferença.
  const pausada = base([meta({ off: true })]);
  assert.equal(weekInfo(pausada, '2026-12-28', '2027-01-01').allow, r2((2400 / 31) * 7));
  // Sem metas: nada muda.
  assert.equal(weekInfo(base([]), '2026-12-28', '2027-01-01').allow, 541.94);
  // Virada de antes da regra (30/11 a 06/12/2026): fica como era, para o valor de semana passada não mudar no dia da atualização.
  assert.equal(TURN_FROM, '2027-01');
  const dez = monthPlan(c, '2026-12', '2026-12').free, nov = monthPlan(c, '2026-11', '2026-12').free;
  assert.equal(weekInfo(c, '2026-11-30', '2026-12-01').allow, r2(nov / 30 + (dez / 31) * 6)); assert.notEqual(monthPlan(c, '2026-12', '2026-12').free, monthPlan(c, '2026-12', '2026-11').free, 'o caso tem diferença de verdade');
  // Fevereiro bissexto (2028-02 tem 29 dias; 01/03/2028 é quarta): a semana de 28/02 a 05/03 guarda o valor da véspera.
  const b = base([meta({ due: '2028-12-31', target: 5000 })]);
  assert.equal(weekInfo(b, '2028-02-28', '2028-03-01').allow, weekInfo(b, '2028-02-28', '2028-02-29').allow);
  // Virada do ano com fixa paga pelo banco fora do normal na mesma semana: as duas regras somam (a semana de 28/12 guarda
  // a parte das metas; a fixa de janeiro chegou em 02/01, com a semana de 28/12 aberta, e vale para janeiro inteiro).
  const f = payFixed([{ id: 'f1', kind: 'conta', name: 'Aluguel', v: 600, day: 2, first: '', paid: {} }], [{ id: 'f1', ym: '2027-01', d: '2027-01-02', v: 631, from: '2027-01-02' }]);
  const cf = { ...base([meta()]), fixed: f }, cf0 = { ...base([meta()]), fixed: [{ ...f[0], paid: {}, pv: undefined, pf: undefined }] };
  assert.equal(r2(weekInfo(cf0, '2026-12-28', '2027-01-02').allow - weekInfo(cf, '2026-12-28', '2027-01-02').allow), 3, '31,00 em 31 dias: 3 dias de janeiro nesta semana');
});
// R5-03c (achado da Bia): reabrir, num mês, o fechamento feito em mês anterior tira dinheiro da meta e refaz a parcela
// do mês atual. É a mesma regra da virada ("quando o mês vira, vale o guardado de verdade"); está escrita no README.
test('R5-03c: reabrir em janeiro a semana de dezembro cuja sobra foi para a meta refaz a parcela de janeiro; dezembro não muda', () => {
  const C = { cfg: { income: [{ v: 2400 }], ws: 1 }, fixed: [], goals: [{ id: 'm', target: 900, saved: 0, due: '2027-03-31' }], plan: [], entries: [{ d: '2026-12-15', v: 400, g: 'x' }] };
  const f = closeWeek(C, '2026-12-14', { to: 'goal', goal: 'm', today: '2026-12-22' });
  assert.equal(f.v, 91.13); // 491,13 da semana - 400,00 gastos
  const fechado = { ...C, cfg: { ...C.cfg, closes: f.closes }, goals: f.goals };
  // Janeiro com a semana fechada: faltam 808,87 em 3 meses = 269,63; livre 2.130,37.
  assert.equal(monthPlan(fechado, '2027-01', '2027-01').free, 2130.37);
  const r = reopenWeek(fechado, '2026-12-14');
  const reaberto = { ...fechado, cfg: { ...fechado.cfg, closes: r.closes }, goals: r.goals };
  // Reaberta em janeiro: a meta volta a 0,00, faltam 900,00 em 3 meses = 300,00; livre 2.100,00 (30,37 a menos).
  assert.equal(reaberto.goals[0].saved, 0); assert.equal(monthPlan(reaberto, '2027-01', '2027-01').free, 2100);
  // Dezembro, visto de janeiro, é o mesmo com a semana fechada ou reaberta: 225,00 de reserva, livre 2.175,00.
  assert.equal(monthPlan(fechado, '2026-12', '2027-01').free, 2175); assert.equal(monthPlan(reaberto, '2026-12', '2027-01').free, 2175);
  // Reaberta ainda em dezembro (mesmo mês do fechamento): nem dezembro nem a semana mudam (já tinha teste; aqui com estes números).
  assert.equal(monthPlan(fechado, '2026-12', '2026-12').free, 2175); assert.equal(monthPlan(reaberto, '2026-12', '2026-12').free, 2175);
});

// R5-03d (achado da Bia): meio centavo exato no valor da semana.
test('R5-03d: a semana é somada em centavos inteiros (2.690,50 de livre em fevereiro dá 672,63, não 672,62)', () => {
  const B = { cfg: { income: [{ v: 2690.5 }], ws: 1 }, fixed: [], goals: [], plan: [], entries: [] };
  assert.equal(weekInfo(B, '2027-02-08', '2027-02-08').allow, 672.63); // 2.690,50 / 28 x 7 = 672,625
  assert.equal(r2(weekDays('2027-02-08').reduce((a, d) => a + dayRate(B, d, '2027-02'), 0)), 672.62, 'a soma antiga, em ponto flutuante');
  // Livre negativo (fixas maiores que a renda): o meio centavo também vai para longe do zero.
  assert.equal(weekInfo({ ...B, fixed: [{ id: 'f', v: 5381, day: 5 }] }, '2027-02-08', '2027-02-08').allow, -672.63);
  // As quatro semanas inteiras de fevereiro de 2027 (1 a 28, de segunda a domingo) somam o livre do mês, sem perder centavo... 4 x 672,63 = 2.690,52:
  // o arredondamento por semana pode passar 2 centavos do mês; o que o teste trava é cada semana, que é o que a tela mostra.
  // Invariante: em qualquer semana, a conta nova difere da antiga em no máximo 1 centavo, e só quando a antiga caiu em meio centavo.
  for (const inc of [3000, 2690.5, 1234.56, 0.01, 9999999.99, 0]) for (const k of ['2026-12-21', '2026-12-28', '2027-02-08', '2027-02-26', '2028-02-28', '2027-06-30']) {
    const c = { ...B, cfg: { income: [{ v: inc }], ws: 1 } }, dias = weekDays(k);
    const novo = weekAllow(c, dias, '2026-12'), velho = r2(dias.reduce((a, d) => a + dayRate(c, d, '2026-12'), 0));
    assert.ok(Math.abs(novo - velho) < 0.0101, `${inc} em ${k}: ${novo} e ${velho}`);
    assert.equal(novo, Math.round(novo * 100) / 100);
  }
  // Semana toda num mês de 7 x N dias: o livre do mês dividido certinho. Lista de dias vazia: zero.
  assert.equal(weekAllow(B, [], '2027-02'), 0);
  assert.equal(weekInfo({ ...B, cfg: { income: [{ v: 2800 }], ws: 1 } }, '2027-02-08', '2027-02-08').allow, 700);
});

// R5-04: antes de sair pelo botão, a aba pergunta às outras e olha a cópia do aparelho. A tabela de casos está em
// entregas/rodada-5/backend/R5-04-casos.md; o caso de ponta a ponta (duas abas de verdade) é o 18 do scripts/troca-de-conta.cjs.
test('R5-04: pendência fora desta aba conta para o aviso de saída (respostas das abas e cópia do aparelho)', () => {
  const copia = (pend, uid = 'u-b') => ({ uid, pend });
  assert.equal(pendingElsewhere(null, 'u-b', [], []), 0, 'nada em lugar nenhum: sai sem perguntar');
  assert.equal(pendingElsewhere(copia([]), 'u-b', [], [0, 0]), 0, 'outras abas abertas, todas sem pendência');
  assert.equal(pendingElsewhere(copia([]), 'u-b', [], [1]), 1, 'outra aba respondeu que tem 1');
  assert.equal(pendingElsewhere(copia([]), 'u-b', [], [1, 2, 0]), 3, 'duas abas com pendência somam');
  assert.equal(pendingElsewhere(copia(['m-2026-12']), 'u-b', [], []), 1, 'ninguém respondeu (aba dormindo ou fechada), mas a cópia tem pendência');
  assert.equal(pendingElsewhere(copia(['m-2026-12', 'cfg']), 'u-b', ['cfg'], []), 1, 'o que é desta aba não conta como "de fora"');
  assert.equal(pendingElsewhere(copia(['m-2026-12']), 'u-b', ['m-2026-12'], []), 0, 'a pendência da cópia é a desta aba: o aviso comum já cobre');
  assert.equal(pendingElsewhere(copia(['m-2026-12']), 'u-b', [], [1]), 1, 'cópia e resposta falam da mesma alteração: não conta em dobro');
  assert.equal(pendingElsewhere(copia(['m-2026-12', 'm-2026-12']), 'u-b', [], []), 1, 'id repetido na cópia conta uma vez');
});
test('R5-04, entrada hostil: cópia de outra conta, sem dono ou torta e resposta que não é número não inventam nem escondem pendência', () => {
  assert.equal(pendingElsewhere({ uid: 'u-a', pend: ['cfg'] }, 'u-b', [], []), 0, 'cópia de outra conta');
  assert.equal(pendingElsewhere({ pend: ['cfg'] }, 'u-b', [], []), 0, 'cópia sem dono');
  assert.equal(pendingElsewhere({ uid: 'u-b', pend: 'cfg' }, 'u-b', [], []), 0, 'pend que não é lista');
  assert.equal(pendingElsewhere({ uid: 'u-b', pend: ['<img src=x>', '__proto__', 7, null, 'm-2026-13'] }, 'u-b', [], []), 0, 'ids que não são de documento');
  for (const lixo of ['texto', 7, [], undefined]) assert.equal(pendingElsewhere(lixo, 'u-b', [], []), 0);
  assert.equal(pendingElsewhere(null, 'u-b', [], ['2', -1, 1.5, NaN, Infinity, null, {}, '<b>']), 0, 'respostas que não são inteiro positivo valem zero');
  assert.equal(pendingElsewhere(null, 'u-b', [], ['2', 1]), 1, 'a resposta boa no meio das ruins conta');
  assert.equal(pendingElsewhere({ uid: 'u-b', pend: ['cfg'] }, '', [], []), 0, 'sem conta nesta aba');
  assert.equal(pendingElsewhere({ uid: 'u-b', pend: ['cfg'] }, 'u-b', 'cfg', 'x'), 1, 'mine e replies que não são lista não quebram');
  // R5-04b (achado do Léo, S7): resposta forjada no canal. 1e308 é inteiro para o JavaScript; duas delas somavam Infinity.
  assert.equal(pendingElsewhere(null, 'u-b', [], [1e308, 1e308]), 500, 'duas respostas de 1e308: teto, não Infinity');
  assert.equal(pendingElsewhere(null, 'u-b', [], [1e308]), 500); assert.equal(pendingElsewhere(null, 'u-b', [], [501]), 500); assert.equal(pendingElsewhere(null, 'u-b', [], [500]), 500);
  assert.equal(pendingElsewhere(null, 'u-b', [], Array(1000).fill(1)), 500, 'mil abas de mentira: a soma também tem teto');
  assert.equal(pendingElsewhere(null, 'u-b', [], [Number.MAX_SAFE_INTEGER, 2 ** 53, -1e308, 3]), 500);
  assert.equal(pendingElsewhere({ uid: 'u-b', pend: ['cfg'] }, 'u-b', [], [-1e308, -5]), 1, 'resposta falsa não esconde pendência de verdade');
  for (const r of [[1e308, 1e308], [Infinity], [NaN, 1e308]]) assert.ok(Number.isSafeInteger(pendingElsewhere(null, 'u-b', [], r)));
});

// R5-04a (achados do Léo): cada aba guarda a própria fila numa chave só dela (real:pend:<aba>); a aba que abre ou volta
// ao foco adota as filas deixadas no aparelho; a saída pelo botão deixa uma marca (conta e hora) em vez da janela de 15 s.
// De ponta a ponta, com abas de verdade: scripts/abas-saida.cjs (S2, S8, S9 e S10 do roteiro do Léo, com assert).
test('R5-04a: a fila de uma aba (tabCopy) leva só o que falta enviar, e some quando não há nada', () => {
  const mem = { cfg: { ws: 1 }, 'm-2026-12': { entries: [{ id: 'e', d: '2026-12-21', v: 97 }] }, fixed: { items: [] } };
  const get = (id) => mem[id];
  assert.deepEqual(tabCopy('u-b', ['m-2026-12'], get, 5), { uid: 'u-b', at: 5, pend: ['m-2026-12'], docs: { 'm-2026-12': mem['m-2026-12'] } });
  assert.deepEqual(Object.keys(tabCopy('u-b', new Set(['m-2026-12', 'cfg']), get, 5).docs), ['m-2026-12', 'cfg'], 'documento sincronizado (fixed) não entra');
  assert.equal(tabCopy('u-b', [], get, 5), null); assert.equal(tabCopy('u-b', ['goals'], get, 5), null, 'pendência sem conteúdo');
  assert.equal(tabCopy('', ['cfg'], get, 5), null); assert.equal(tabCopy(null, ['cfg'], get, 5), null);
  assert.equal(tabCopy('u-b', ['__proto__', 'm-2026-13', '<img>', 7, null], get, 5), null, 'id que não é de documento');
});
test('R5-04a: filas deixadas no aparelho (tabCopies): a da mesma conta é adotada; a de outra conta, vencida ou torta é apagada', () => {
  const now = 1e12, dia = 864e5, doc = { entries: [{ id: 'e', d: '2026-12-21', v: 97 }] };
  const boa = { uid: 'u-b', at: now - dia, pend: ['m-2026-12'], docs: { 'm-2026-12': doc } };
  const r = tabCopies([[`${TAB_COPY}b`, boa], [`${TAB_COPY}c`, { ...boa, uid: 'u-a' }], [`${TAB_COPY}d`, { ...boa, at: now - 31 * dia }], [`${TAB_COPY}e`, { ...boa, at: now - 30 * dia }]], 'u-b', now);
  assert.deepEqual(r.keep.map((c) => c.key), [`${TAB_COPY}b`, `${TAB_COPY}e`], '30 dias ainda vale; 31 não');
  assert.deepEqual(r.drop, [`${TAB_COPY}c`, `${TAB_COPY}d`]);
  assert.deepEqual(r.keep[0], { key: `${TAB_COPY}b`, uid: 'u-b', at: now - dia, pend: ['m-2026-12'], docs: { 'm-2026-12': doc } });
  // Sem ninguém dentro (tela de entrada): não há "outra conta"; só o prazo e a forma decidem.
  assert.deepEqual(tabCopies([[`${TAB_COPY}c`, { ...boa, uid: 'u-a' }], [`${TAB_COPY}d`, { ...boa, at: now - 31 * dia }]], '', now), { keep: [{ key: `${TAB_COPY}c`, uid: 'u-a', at: now - dia, pend: ['m-2026-12'], docs: { 'm-2026-12': doc } }], drop: [`${TAB_COPY}d`] });
  // Relógio do aparelho atrasado (data no futuro) ou data torta: a espera conta de agora, sem quebrar.
  for (const at of [now + dia, -1, 0, NaN, '5', null, undefined]) assert.equal(tabCopies([[`${TAB_COPY}x`, { ...boa, at }]], 'u-b', now).keep[0].at, now, String(at));
  // Entrada hostil, campo a campo: tudo vai para o descarte, nada é adotado.
  const tortas = [null, 7, 'x', [], {}, { ...boa, uid: 7 }, { ...boa, uid: '' }, { ...boa, uid: undefined }, { ...boa, pend: 'm-2026-12' }, { ...boa, pend: null }, { ...boa, docs: [] }, { ...boa, docs: null }, { ...boa, docs: 'x' },
    { ...boa, pend: ['<img src=x onerror=alert(1)>', '__proto__', 'constructor', 'm-2026-13', 7, null] }, { ...boa, pend: ['cfg'] }, { ...boa, docs: { 'm-2026-12': 'texto' } }, { ...boa, docs: { 'm-2026-12': [1] } }, { ...boa, pend: [] }];
  tortas.forEach((t, i) => assert.deepEqual(tabCopies([[`${TAB_COPY}t${i}`, t]], 'u-b', now), { keep: [], drop: [`${TAB_COPY}t${i}`] }, JSON.stringify(t)));
  // Documento herdado do protótipo não é lido; id repetido conta uma vez; chave que não é do Real nem é olhada.
  assert.deepEqual(tabCopies([[`${TAB_COPY}p`, { ...boa, pend: ['cfg'], docs: Object.create({ cfg: { ws: 1 } }) }]], 'u-b', now).keep, []);
  assert.deepEqual(tabCopies([[`${TAB_COPY}r`, { ...boa, pend: ['m-2026-12', 'm-2026-12'] }]], 'u-b', now).keep[0].pend, ['m-2026-12']);
  assert.deepEqual(tabCopies([['manga:v1', boa], ['real:v1', boa], [7, boa], null, 'x'], 'u-b', now), { keep: [], drop: [] });
  for (const lixo of [null, undefined, 'x', 7, {}]) assert.deepEqual(tabCopies(lixo, 'u-b', now), { keep: [], drop: [] });
});
test('R5-04a invariante: adotar a fila de outra aba nunca perde lançamento, em qualquer ordem, e adotar duas vezes não duplica', () => {
  const e = (id, v, u) => ({ id, d: '2026-12-21', v, g: 'x', t: 'out', u });
  const naConta = { entries: [e('a', 10, 1)] }, abaA = { entries: [e('a', 10, 1), e('b', 96, 2)] }, abaB = { entries: [e('a', 10, 1), e('c', 97, 3)] };
  const vals = (d) => d.entries.filter((x) => !x.del).map((x) => x.v).sort((x, y) => x - y);
  // S10: a aba A (sem o 97) adota a fila da aba B fechada. S8: A tem o 96 e B o 97, no mesmo documento.
  assert.deepEqual(vals(mergeDoc(structuredClone(naConta), abaB)), [10, 97]);
  const ab = mergeDoc(structuredClone(abaA), abaB), ba = mergeDoc(structuredClone(abaB), abaA);
  assert.deepEqual(vals(ab), [10, 96, 97]); assert.deepEqual(vals(ba), [10, 96, 97]);
  assert.deepEqual(vals(mergeDoc(structuredClone(ab), abaB)), [10, 96, 97], 'adotar de novo a mesma fila não muda nada');
  assert.deepEqual(vals(mergeDoc(null, abaB)), [10, 97], 'aba que abriu sem o mês na memória');
});
test('R5-04a: a marca da saída pelo botão (leftByButton) vale para a aba que já estava dentro, acorde quando acordar', () => {
  const now = 1e12, m = { uid: 'u-b', t: now - 17000 };
  assert.equal(leftByButton(m, 'u-b', now - 60000, now), true, 'S9: a aba entrou antes da marca e acorda 17 s depois');
  assert.equal(leftByButton({ uid: 'u-b', t: now - 5 * 864e5 }, 'u-b', now - 6 * 864e5, now), true, 'acorda 5 dias depois: continua valendo');
  assert.equal(leftByButton(m, 'u-b', now - 1000, now), false, 'sessão aberta depois da marca: a saída dela não foi pelo botão');
  assert.equal(leftByButton(m, 'u-a', now - 60000, now), false, 'marca de outra conta');
  assert.equal(leftByButton({ uid: 'u-b', t: now + 1 }, 'u-b', now - 60000, now), false, 'hora no futuro não vale');
  for (const lixo of [null, undefined, 7, 'x', [], {}, { uid: 'u-b' }, { uid: 'u-b', t: '5' }, { uid: 'u-b', t: NaN }, { uid: 7, t: now }, { t: now }]) assert.equal(leftByButton(lixo, 'u-b', 0, now), false, JSON.stringify(lixo));
  assert.equal(leftByButton(m, '', now - 60000, now), false); assert.equal(leftByButton(m, null, now - 60000, now), false); assert.equal(leftByButton(m, 'u-b', NaN, now), false);
});
test('R5-04a: o app (app.js) grava a fila por aba, adota ao abrir e ao voltar ao foco, e a saída pelo botão apaga o que estava no aviso', () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  assert.match(app, /return tabCache\(\); \}/, 'toda gravação da cópia grava também a fila da aba');
  assert.match(app, /loadLocal\(\); adoptTabs\(\);/, 'adota ao abrir');
  assert.match(app, /visibilitychange[^\n]*adoptTabs\(\)/, 'adota ao voltar ao foco');
  assert.match(app, /if \(byButton\) wipeAccepted\(docs\); else dropIdleCopy\(\);/, 'só o que foi visto no aviso (LEO-17)');
  assert.doesNotMatch(app, /byeRecent|BYE_AT|15000/, 'a janela de 15 s saiu');
  assert.match(app, /if \(n > shown\.n \|\| fora > shown\.fora\) return askLeave\(n, fora, ret, true\);/, '"Sair mesmo assim" refaz a pergunta');
});

// Achados do Theus na revisão da R5-06 (tela). A medição na tela, em 4 larguras e 2 temas, é scripts/medir-achados-360.cjs.
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
test('R5-06c: o anel de foco dentro do cartão verde usa a cor do texto do cartão (contraste de pelo menos 3:1 nos três temas)', () => {
  assert.match(css, /\.card\.hero:not\(\.neg\) :focus-visible \{ outline-color: var\(--hero-ink\); \}/);
  const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const pares = [...css.matchAll(/--hero: (#[0-9A-Fa-f]{6}); --hero-ink: (#[0-9A-Fa-f]{6});/g)];
  assert.equal(pares.length, 3, 'claro, escuro por preferência do aparelho e escuro escolhido');
  for (const [, fundo, anel] of pares) assert.ok(cr(fundo, anel) >= 3, `${anel} sobre ${fundo}: ${cr(fundo, anel).toFixed(2)}:1`);
  assert.equal(cr('#2F7D4F', '#FFFFFF').toFixed(2), '5.04');
});
test('OF-R4 virada do mês, dado: o validador aceita `ini` (mês de criação da meta) e recusa o que não é AAAA-MM; o app grava `ini` na meta nova', async () => {
  const { conferirDoc } = await import('./backup.js');
  const meta = (x = {}) => ({ id: 'm1', name: 'Meta fictícia', target: 900, saved: 0, pm: 0, due: '2027-06-30', log: [], ...x });
  assert.equal(conferirDoc('goals', { items: [meta({ ini: '2027-01' })] }).fora.length, 0);
  assert.equal(conferirDoc('goals', { items: [meta()] }).fora.length, 0, 'meta antiga, sem `ini`, continua válida');
  for (const ini of ['2027-13', '2027-1', 202701, '<b>2027-01</b>', '2027-01-01', [], {}]) assert.equal(conferirDoc('goals', { items: [meta({ ini })] }).fora.length, 1, JSON.stringify(ini));
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  assert.match(app, /if \(was\) Object\.assign\(row, goalSetSaved\(was, row\.saved, today\(\)\)\); else row\.ini = mkey\(today\(\)\);/);
});
