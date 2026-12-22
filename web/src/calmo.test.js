// Rodada "calmo", ordem C1: o que a Semana mostra (weekView) e os dados de "Ver como ajeitar" (weekFix, setWeekFix).
// Os exemplos são os das decisões D1 e D2 de entregas/calmo/ORDENS.md; a conta à mão está em entregas/calmo/backend/C1-conta-a-mao.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekView, weekFix, setWeekFix, FIX_TO, weekInfo, closeWeek, reopenWeek, monthPace, monthPlan, mergeDoc, addDays, weekDays, r2 } from './logic.js';
import { conferirDoc } from './backup.js';
import { filaNaSemana, responder } from './of.js';
import { demoD6 } from './of-tela.js';

// Fevereiro de 2027 tem 28 dias e começa numa segunda: quatro semanas inteiras. Renda 1.200,00 -> 300,00 por semana.
const base = (entries = [], extra = {}) => ({ cfg: { income: [{ v: 1200 }], ws: 1, ...extra.cfg }, fixed: extra.fixed || [], goals: [], plan: extra.plan || [], entries });
const gasto = (d, v, t) => ({ d, v, g: 'outros', ...(t ? { t } : {}) });
const SEG = '2027-02-01', TER = '2027-02-02', DOM = '2027-02-07';
const cents = (x) => Math.round(x * 100);

test('C1 D1: semana de 300,00 com 219,50 gastos, terça -> "Sobram R$ 80 até domingo", "dá uns R$ 13 por dia"; a conta tem 80,50', () => {
  const ctx = base([gasto(SEG, 200), gasto(TER, 19.5)]);
  assert.equal(weekInfo(ctx, TER, TER).allow, 300);
  const v = weekView(ctx, TER, TER);
  assert.deepEqual([v.state, v.big, v.tip, v.daysLeft, v.lastDay, v.when, v.endDow], ['sobra', 80, 13, 6, false, 'cur', 0]);
  assert.equal(v.free, 80.5); assert.equal(v.over, 0); assert.equal(v.fix, null);
  assert.ok(v.tip * v.daysLeft <= v.big, '13 x 6 = 78 não passa de 80');
  assert.deepEqual(v.detail, { allow: 300, carry: 0, extra: 0, total: 300, spent: 219.5, reserved: 0, conferir: 0, free: 80.5,
    byDay: [{ d: SEG, v: 200 }, { d: TER, v: 19.5 }, { d: '2027-02-03', v: 0 }, { d: '2027-02-04', v: 0 }, { d: '2027-02-05', v: 0 }, { d: '2027-02-06', v: 0 }, { d: DOM, v: 0 }] });
});

test('C1 D1: gastar R$ 30 num dia com dica de R$ 13 não cria estado nenhum; a dica de amanhã só fica menor', () => {
  const antes = base([gasto(SEG, 200), gasto(TER, 19.5)]), depois = base([...antes.entries, gasto(TER, 30)]);
  const a = weekView(antes, TER, TER), b = weekView(depois, TER, TER), c = weekView(depois, TER, '2027-02-03');
  assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort(), 'os mesmos campos: não nasce campo de aviso');
  assert.deepEqual([b.state, b.big, b.tip], ['sobra', 50, 8]); // 50,50 / 6 = 8,41
  assert.deepEqual([c.state, c.big, c.tip], ['sobra', 50, 10]); // quarta: 50,50 / 5 = 10,10
  for (const key of Object.keys(b)) assert.ok(!/warn|alert|aviso|acima|dayOver/i.test(key));
});

test('C1 D1: bordas da sobra (centavos, menos de R$ 1, zero) e da dica (último dia, menos de R$ 1 por dia)', () => {
  const com = (v, dia = TER) => weekView(base([gasto(SEG, v)]), dia, dia);
  assert.deepEqual([com(219.01).state, com(219.01).big, com(219.01).free], ['sobra', 80, 80.99], '80,99 mostra 80, nunca 81');
  assert.deepEqual([com(299.01).state, com(299.01).big, com(299.01).tip], ['pouco', 0, null], '0,99: "Sobra menos de R$ 1"');
  assert.deepEqual([com(299.99).state, com(299.99).free], ['pouco', 0.01]);
  assert.deepEqual([com(299).state, com(299).big, com(299).tip], ['sobra', 1, null], 'R$ 1 em 6 dias dá menos de R$ 1 por dia: sem dica');
  assert.deepEqual([com(300).state, com(300).big, com(300).tip, com(300).fix], ['zero', 0, null, null]);
  assert.deepEqual([com(294.01).tip, com(294).tip], [null, 1], '5,99 / 6 não chega a R$ 1; 6,00 / 6 = 1');
  const ult = com(219.5, DOM);
  assert.deepEqual([ult.big, ult.tip, ult.lastDay, ult.daysLeft], [80, null, true, 1], 'no último dia não há dica');
  assert.equal(com(219.5, '2027-02-06').tip, 40, 'sábado: 80,50 / 2 = 40,25');
});

test('C1 D1: semana futura, semana passada e valor de 6 dígitos', () => {
  const ctx = base([gasto(SEG, 219.5)]);
  const fut = weekView(ctx, '2027-02-08', TER), pas = weekView(ctx, SEG, '2027-02-09');
  assert.deepEqual([fut.when, fut.state, fut.big, fut.tip, fut.daysLeft, fut.lastDay], ['future', 'sobra', 300, null, 7, false]);
  assert.deepEqual([pas.when, pas.state, pas.big, pas.tip, pas.daysLeft, pas.lastDay], ['past', 'sobra', 80, null, 0, false]);
  const rico = { ...base(), cfg: { income: [{ v: 493827.12 }], ws: 1 } }; // 493.827,12 / 28 x 7 = 123.456,78
  const r = weekView(rico, TER, TER);
  assert.deepEqual([r.big, r.free, r.tip], [123456, 123456.78, 20576]); // 123.456,78 / 6 = 20.576,13
  const furo = weekView({ ...rico, entries: [gasto(SEG, 246913.57)] }, TER, TER);
  assert.deepEqual([furo.state, furo.big, furo.over], ['passou', 123457, 123456.79]);
});

test('C1 D1: semana que começa no domingo acaba no sábado (endDow 6); reservado e entrada extra entram na conta', () => {
  const ctx = base([gasto(TER, 50), gasto(TER, 20, 'in')], { cfg: { ws: 0 }, plan: [{ id: 'p', d: '2027-02-04', v: 30.25, name: 'Cabelo' }] });
  const v = weekView(ctx, TER, TER);
  assert.equal(v.endDow, 6); assert.equal(v.start, '2027-01-31');
  const d = v.detail;
  assert.equal(cents(d.total), cents(d.allow) + cents(d.carry) + cents(d.extra));
  assert.equal(cents(d.free), cents(d.total) - cents(d.spent) - cents(d.reserved) - cents(d.conferir));
  assert.deepEqual([d.extra, d.spent, d.reserved], [20, 50, 30.25]);
});

test('C1 invariantes: dica x dias nunca passa do número grande; número grande nunca promete mais que o livre; a conta fecha no centavo', () => {
  let n = 0;
  for (let i = 0; i < 400; i++) {
    const g = ((i * 7919) % 45000) / 100, conferir = i % 5 === 0 ? ((i * 31) % 900) / 100 : 0;
    for (const dia of weekDays(SEG)) {
      const v = weekView(base([gasto(SEG, g)]), dia, dia, { conferir }), d = v.detail;
      assert.equal(cents(d.free), cents(d.total) - cents(d.spent) - cents(d.reserved) - cents(d.conferir));
      assert.equal(cents(d.byDay.reduce((a, x) => a + x.v, 0)), cents(d.spent), 'os dias somam o gasto');
      if (v.state === 'passou') { assert.ok(v.big >= v.over && v.big - v.over < 1); assert.equal(v.tip, null); assert.equal(cents(v.over), -cents(v.free)); }
      else { assert.ok(v.big <= v.free && v.free - v.big < 1); assert.equal(v.over, 0); }
      if (v.tip != null) { assert.ok(Number.isInteger(v.tip) && v.tip >= 1); assert.ok(v.tip * v.daysLeft <= v.big); n++; }
      assert.ok(v.tip == null || v.tip > 0, 'a dica nunca é negativa nem zero');
    }
  }
  assert.ok(n > 500);
});

test('C1 D2: semana de 300,00 com 320,40 gastos -> "Passou R$ 21"; as duas saídas com a conta de cada uma', () => {
  const ctx = base([gasto(SEG, 320.4)]);
  const v = weekView(ctx, TER, TER);
  assert.deepEqual([v.state, v.big, v.over, v.free, v.tip], ['passou', 21, 20.4, -20.4, null]);
  assert.deepEqual(v.fix, { to: 'zero', chosen: false }, 'sem escolha vale "Deixar assim", e a tela diz');
  assert.deepEqual(weekFix(ctx, TER, TER), {
    start: SEG, end: DOM, over: 20.4, big: 21, chosen: null, to: 'zero', suggested: 'next', open: true, next: { start: '2027-02-08', end: '2027-02-14' },
    options: [{ to: 'next', week: { before: 300, after: 279.6 }, month: 0 }, { to: 'zero', week: { before: 300, after: 300 }, month: -20.4 }],
  });
  assert.deepEqual(FIX_TO, ['next', 'zero']);
  assert.equal(weekFix(base([gasto(SEG, 300)]), TER, TER), null, 'semana no zero não tem o que ajeitar');
  assert.equal(weekFix(base([gasto(SEG, 100)]), TER, TER), null);
  assert.equal(weekView(base([gasto(SEG, 320)]), TER, TER).big, 20, 'furo redondo não sobe: 20,00 mostra 20');
  assert.equal(weekView(base([gasto(SEG, 320.01)]), TER, TER).big, 21, '20,01 mostra 21');
});

test('C1 D2: a escolha fica guardada, dá para trocar, e "tirar da semana que vem" já aparece na semana seguinte', () => {
  const ctx = base([gasto(SEG, 320.4)]);
  const r = setWeekFix(ctx, TER, 'next', TER);
  assert.deepEqual(r, { over: { [SEG]: 'next' } });
  const c2 = { ...ctx, cfg: { ...ctx.cfg, ...r } };
  assert.deepEqual(weekView(c2, TER, TER).fix, { to: 'next', chosen: true });
  assert.deepEqual([weekFix(c2, TER, TER).chosen, weekFix(c2, TER, TER).to], ['next', 'next']);
  assert.deepEqual(weekFix(c2, TER, TER).options, weekFix(ctx, TER, TER).options, 'a conta das opções não depende da escolha');
  const prox = weekView(c2, '2027-02-08', TER);
  assert.deepEqual([prox.big, prox.free, prox.detail.carry, prox.detail.total], [279, 279.6, -20.4, 279.6], 'bate com o "after" da opção');
  assert.equal(weekView(ctx, '2027-02-08', TER).free, 300, 'sem escolha, a semana que vem não muda');
  // trocar para "Deixar assim"
  const c3 = { ...c2, cfg: { ...c2.cfg, ...setWeekFix(c2, TER, 'zero', TER) } };
  assert.equal(c3.cfg.over[SEG], 'zero');
  assert.equal(weekView(c3, '2027-02-08', TER).free, 300);
  // no fechamento de segunda vale a escolha: closeWeek com o `to` de weekFix dá o mesmo número que a tela já mostrava
  const seg2 = '2027-02-08', f = closeWeek(c2, SEG, { to: weekFix(c2, SEG, seg2).to, today: seg2 });
  assert.deepEqual(f.closes[SEG], { to: 'next', v: -20.4, at: seg2 });
  const fechada = { ...c2, cfg: { ...c2.cfg, closes: f.closes } };
  assert.equal(weekView(fechada, seg2, seg2).free, 279.6);
  assert.equal(weekView(c2, seg2, seg2).free, 279.6, 'antes de fechar a segunda já mostrava 279,60, não 300,00');
  assert.equal(setWeekFix(fechada, SEG, 'zero', seg2), null, 'semana fechada não troca mais');
  assert.deepEqual(weekView(fechada, SEG, seg2).fix, { to: 'next', chosen: false });
  // fechada com "zerar" mesmo tendo escolhido "tirar": vale o fechamento
  const z = closeWeek(c2, SEG, { to: 'zero', today: seg2 }), fz = { ...c2, cfg: { ...c2.cfg, closes: z.closes } };
  assert.equal(weekView(fz, seg2, seg2).free, 300);
  assert.equal(weekFix(fz, SEG, seg2).to, 'zero');
  // reabrir devolve a escolha guardada
  assert.equal(weekView({ ...fz, cfg: { ...fz.cfg, closes: reopenWeek(fz, SEG).closes } }, seg2, seg2).free, 279.6);
});

test('C1 D2: a escolha só vale para furo; pedido inválido é recusado e nada muda', () => {
  const furo = base([gasto(SEG, 320.4)]), sobra = base([gasto(SEG, 100)]);
  for (const to of ['goal', 'meta', '', null, undefined, 1, {}, '__proto__', 'constructor']) assert.equal(setWeekFix(furo, TER, to, TER), null);
  assert.equal(setWeekFix(sobra, TER, 'next', TER), null, 'semana com sobra não guarda escolha');
  // escolha guardada e depois a semana deixa de estar estourada (entrada extra): a sobra NÃO passa adiante sem fechar
  const c = { ...furo, cfg: { ...furo.cfg, over: { [SEG]: 'next' } }, entries: [...furo.entries, gasto(TER, 50, 'in')] };
  assert.equal(weekView(c, TER, TER).free, 29.6);
  assert.equal(weekView(c, '2027-02-08', TER).free, 300, 'escolha de furo não leva sobra');
  assert.equal(weekView(c, TER, TER).fix, null);
  // cfg.over com lixo não quebra nem muda conta
  for (const over of [null, 'next', 7, [], { [SEG]: 'goal' }, { [SEG]: { to: 'next' } }, { __proto__: { [SEG]: 'next' } }]) {
    const x = { ...furo, cfg: { ...furo.cfg, over } };
    assert.equal(weekView(x, '2027-02-08', TER).free, 300); assert.deepEqual(weekView(x, TER, TER).fix, { to: 'zero', chosen: false });
  }
});

test('C1 D2 (suposição da ordem, confirmada): com "Deixar assim" o mês termina 20,40 abaixo; com "tirar da semana que vem", no planejado', () => {
  const furo = base([gasto(SEG, 320.4)]);
  // nas três semanas seguintes a pessoa gasta exatamente o que a tela mostra como livre
  const viver = (ctx) => { let c = ctx; for (const s of ['2027-02-08', '2027-02-15', '2027-02-22']) c = { ...c, entries: [...c.entries, gasto(s, weekView(c, s, s).free)] }; return c; };
  const deixar = viver(furo), tirar = viver({ ...furo, cfg: { ...furo.cfg, over: { [SEG]: 'next' } } });
  assert.equal(monthPlan(furo, '2027-02').free, 1200);
  assert.equal(monthPace(deixar, '2027-02', '2027-02-28').left, -20.4);
  assert.equal(monthPace(tirar, '2027-02', '2027-02-28').left, 0);
  const f = weekFix(furo, TER, TER);
  assert.equal(f.options[1].month, monthPace(deixar, '2027-02', '2027-02-28').left);
  assert.equal(f.options[0].month, monthPace(tirar, '2027-02', '2027-02-28').left);
  assert.equal(cents(f.options[0].week.before) - cents(f.options[0].week.after), cents(f.over), 'o que sai da semana que vem é exatamente o que passou');
  // nenhuma saída cria nem some com dinheiro: gasto total do mês = 1.200,00 (tirar) ou 1.220,40 (deixar)
  const tot = (c) => r2(c.entries.reduce((a, e) => a + e.v, 0));
  assert.deepEqual([tot(tirar), tot(deixar)], [1200, 1220.4]);
});

test('C1 D2: furo em cadeia, gasto do banco a conferir e a conta que vence continuam na conta', () => {
  // duas semanas seguidas com "tirar": a segunda leva o furo dela mais o que recebeu
  const c = { ...base([gasto(SEG, 320.4), gasto('2027-02-08', 290)]), cfg: { income: [{ v: 1200 }], ws: 1, over: { [SEG]: 'next', '2027-02-08': 'next' } } };
  assert.equal(weekView(c, '2027-02-08', '2027-02-09').over, 10.4); // 279,60 - 290,00
  assert.equal(weekView(c, '2027-02-15', '2027-02-09').free, 289.6);
  assert.deepEqual(weekFix(c, '2027-02-08', '2027-02-09').options[0].week, { before: 300, after: 289.6 });
  // banco: 80,50 livres com 100,00 a conferir -> passou 19,50 (mostra 20)
  const b = base([gasto(SEG, 219.5)]), v = weekView(b, TER, TER, { conferir: 100 });
  assert.deepEqual([v.state, v.big, v.over, v.detail.conferir], ['passou', 20, 19.5, 100]);
  assert.deepEqual(weekFix(b, TER, TER, { conferir: 100 }).options[0].week, { before: 300, after: 280.5 });
  assert.equal(weekFix(b, TER, TER), null);
  assert.deepEqual(setWeekFix(b, TER, 'next', TER, { conferir: 100 }), { over: { [SEG]: 'next' } });
  for (const conferir of [-5, NaN, 'x', null, Infinity]) assert.equal(weekView(b, TER, TER, { conferir }).free, 80.5, 'conferir inválido não entra na conta');
  // a conta que vence na semana aparece também na semana que passou do valor
  const comConta = { ...base([gasto(SEG, 320.4)]), fixed: [{ id: 'f1', name: 'Luz', kind: 'conta', v: 0.01, day: 4 }] };
  const d = weekView(comConta, TER, TER);
  assert.equal(d.state, 'passou');
  assert.deepEqual(d.dues.map((x) => [x.name, x.d, x.paid]), [['Luz', '2027-02-04', false]]);
});

test('C1: quem não usa a escolha nova tem a mesma conta de antes (weekInfo igual com e sem cfg.over vazio)', () => {
  const ctx = { ...base([gasto(SEG, 320.4), gasto('2027-02-09', 10)]), cfg: { income: [{ v: 1200 }], ws: 1, closes: { [SEG]: { to: 'next', v: -20.4, at: '2027-02-08' } } } };
  for (const k of [SEG, '2027-02-08', '2027-02-15']) {
    assert.deepEqual(weekInfo({ ...ctx, cfg: { ...ctx.cfg, over: {} } }, k, '2027-02-09'), weekInfo(ctx, k, '2027-02-09'));
    assert.deepEqual(weekInfo({ ...ctx, cfg: { ...ctx.cfg, over: { [SEG]: 'zero' } } }, k, '2027-02-09'), weekInfo(ctx, k, '2027-02-09'), 'fechamento vale sobre a escolha');
  }
});

test('C1 entrada hostil: cfg.over só aceita data -> "next" | "zero" | null; o resto sai e o documento segue', () => {
  const cfg = (over) => ({ income: [], ws: 1, over });
  assert.deepEqual(conferirDoc('cfg', cfg({ [SEG]: 'next', '2027-02-08': 'zero', '2027-02-15': null })).fora, []);
  for (const ruim of ['next', 7, ['next'], true]) {
    const r = conferirDoc('cfg', cfg(ruim));
    assert.equal(r.erro, ''); assert.equal(r.fora.length, 1); assert.equal(r.fora[0].onde, 'over'); assert.ok(!('over' in r.doc));
  }
  for (const [k, v] of [[SEG, 'goal'], [SEG, '<b>next</b>'], [SEG, { to: 'next' }], [SEG, 1], ['2027-02-30', 'next'], ['hoje', 'next'], ['<img src=x>', 'zero'], ['constructor', 'next']]) {
    const r = conferirDoc('cfg', cfg({ [k]: v, '2027-02-08': 'zero' }));
    assert.equal(r.erro, ''); assert.equal(r.fora.length, 1, `${k}: ${JSON.stringify(v)}`);
    assert.deepEqual(r.doc.over, { '2027-02-08': 'zero' });
  }
});

test('C1 dois aparelhos: a escolha feita num aparelho chega ao outro; mexida nos dois, vale a mais nova', () => {
  const a = { ws: 1, over: { [SEG]: 'next' }, u: 2000, fu: { over: 2000 } }, b = { ws: 1, over: { [SEG]: 'zero', '2027-01-25': 'next' }, u: 1000, fu: { over: 1000 } };
  assert.deepEqual(mergeDoc(a, b).over, { [SEG]: 'next', '2027-01-25': 'next' });
  assert.deepEqual(mergeDoc(b, a), mergeDoc(a, b));
  assert.deepEqual(mergeDoc({ ws: 1, u: 500 }, a).over, { [SEG]: 'next' });
  assert.equal(addDays(SEG, 7), '2027-02-08');
});

/* ---------- revisão da C3: o gasto do banco sem resposta vale em todo lugar (C3-T1, C3-B1, C3-B2) e a frase diz o que a Semana mostra (C3-B3) ---------- */
const comBanco = (ctx, porSemana) => ({ ...ctx, conferir: (ini) => porSemana[ini] || 0 });
const SEG2 = '2027-02-08', SEG3 = '2027-02-15';

test('C3-B1: "tirar da semana que vem" tira também o que passou por causa do gasto do banco sem resposta', () => {
  const ctx = comBanco(base([gasto(SEG, 260)]), { [SEG]: 100 }); // 300 - 260 - 100 = passou 60
  const f = weekFix(ctx, TER, TER); assert.equal(f.over, 60); assert.deepEqual(f.options[0].week, { before: 300, after: 240 });
  const c2 = { ...ctx, cfg: { ...ctx.cfg, ...setWeekFix(ctx, TER, 'next', TER) } };
  assert.equal(weekView(c2, SEG2, TER).free, 240); assert.equal(weekView(c2, SEG2, TER).detail.carry, -60);
  // respondeu o grupo: vira lançamento e nada muda; "Não é gasto": sobram 40 e a semana que vem volta a 300
  const grupo = comBanco({ ...c2, entries: [...c2.entries, gasto(SEG, 100)] }, {}), nao = comBanco(c2, {});
  assert.equal(weekView(grupo, SEG2, TER).free, 240); assert.equal(weekView(nao, SEG2, TER).free, 300); assert.equal(weekView(nao, TER, TER).free, 40);
});

test('C3-B2: o fechamento move o mesmo valor que a semana passada mostra, e a resposta depois acerta a semana seguinte', () => {
  const ctx = { ...comBanco(base([gasto(SEG, 200)]), { [SEG]: 80 }), goals: [{ id: 'g', name: 'Reserva', saved: 10, log: [] }] };
  assert.equal(weekView(ctx, SEG, SEG2).free, 20);
  const r = closeWeek(ctx, SEG, { to: 'next', today: SEG2 }), c2 = { ...ctx, cfg: { ...ctx.cfg, closes: r.closes } };
  assert.equal(r.v, 20); assert.equal(weekView(c2, SEG2, SEG2).free, 320);
  assert.equal(weekView(comBanco({ ...c2, entries: [...c2.entries, gasto(SEG, 80)] }, {}), SEG2, SEG2).free, 320, 'virou gasto: igual');
  assert.equal(weekView(comBanco(c2, {}), SEG2, SEG2).free, 400, 'não era gasto: os 80 voltam');
  const g = closeWeek(ctx, SEG, { to: 'goal', goal: 'g', today: SEG2 }); assert.equal(g.goals[0].saved, 30); assert.equal(g.goals[0].log[0].v, 20);
  assert.equal(closeWeek(comBanco(ctx, { [SEG]: 100 }), SEG, { to: 'goal', goal: 'g', today: SEG2 }), null, 'sem sobra de verdade, nada vai para a meta');
  const furo = comBanco(ctx, { [SEG]: 130 }); assert.equal(closeWeek(furo, SEG, { to: 'next', today: SEG2 }).v, -30);
});

test('C3-B3: "fica com" e "começa com" dizem o número que a Semana mostra depois da escolha', () => {
  const ctx = { ...comBanco(base([gasto(SEG, 350), gasto(SEG2, 200)], { plan: [{ id: 'p', d: '2027-02-10', v: 30, name: 'Cabelo' }] }), { [SEG2]: 15.5 }) };
  const f = weekFix(ctx, SEG, SEG2), antes = weekView(ctx, SEG2, SEG2).free; assert.equal(antes, 54.5);
  assert.deepEqual(f.options[0].week, { before: 54.5, after: 4.5 });
  const c2 = { ...ctx, cfg: { ...ctx.cfg, ...setWeekFix(ctx, SEG, 'next', SEG2) } }; assert.equal(weekView(c2, SEG2, SEG2).free, 4.5);
  assert.deepEqual(weekFix(c2, SEG, SEG2).options[0].week, { before: 54.5, after: 4.5 }, 'trocar não desconta duas vezes');
  const plano = base([gasto(SEG, 350)], { plan: [{ id: 'p', d: '2027-02-10', v: 100, name: 'Curso' }] });
  assert.deepEqual(weekFix(plano, TER, TER).options[0].week, { before: 200, after: 150 }, 'semana que vem com plano separado');
});

test('C3-T1: exemplo D6 depois que a semana vira: 155,10 na vista, no fechamento e na semana seguinte', () => {
  const d = demoD6('2026-12-22'), SEGD = '2026-12-21', VIROU = '2026-12-29';
  const de = (of, entries) => ({ cfg: { income: d.income, ws: 1 }, fixed: [], goals: [], plan: d.plan, entries, conferir: (i, f) => filaNaSemana(of, i, f, d.plan, []).conferir });
  const ctx = de(d.of, d.entries), v = weekView(ctx, SEGD, VIROU);
  assert.deepEqual([v.when, v.big, v.free, v.detail.conferir], ['past', 155, 155.1, 114.9]);
  const r = closeWeek(ctx, SEGD, { to: 'next', today: VIROU }); assert.equal(r.v, 155.1);
  const depois = { ...ctx, cfg: { ...ctx.cfg, closes: r.closes } };
  assert.equal(weekInfo(depois, VIROU, VIROU).carry, 155.1);
  // responde um dos gastos depois de fechar: vira lançamento, a conta não muda
  const e = responder({ cfg: depois.cfg, fixed: [], goals: [], plan: d.plan, entries: d.entries, of: d.of }, d.of.fila[0].id, { tipo: 'grupo', g: 'mercado' }, { today: VIROU, agora: 1 });
  const est = e.estado || e; assert.equal(est.entries.length, 2); assert.equal(weekInfo({ ...de(est.of, est.entries), cfg: depois.cfg }, VIROU, VIROU).carry, 155.1);
});
