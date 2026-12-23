// OF-05: o conjunto fictício de dois meses e a medição de quantos lançamentos pedem ação do dono.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conferirResposta } from './of.js';
import { simular, estadoInicial, respostaDoBanco, transacoes } from './of-demo.js';
import { conferirDoc } from './backup.js';
import { mkey } from './logic.js';

test('OF-05 dois meses fictícios: o validador aceita tudo, as contas fecham no centavo e fevereiro pergunta menos que janeiro', () => {
  const { meses, estado, recusados } = simular();
  assert.equal(recusados, 0); assert.equal(estado.of.fila.length, 0);
  const [jan, fev] = [meses['2027-01'], meses['2027-02']];
  for (const m of [jan, fev]) { assert.equal(m.recebidos, m.sozinho + m.perguntas); assert.equal(m.centavos.recebido, m.centavos.sozinho + m.centavos.fila); }
  assert.equal(jan.recebidos + fev.recebidos, transacoes().length, 'nenhuma transação se perde');
  // Os números medidos (scripts/medir-of.mjs). Mudou a regra ou o conjunto, muda aqui e no relato: nunca em silêncio.
  // RAFA-11: uma pergunta a mais em cada mês. O gasto de valor e dia parecidos com os de uma conta aberta pergunta por ela, mesmo com o grupo já ensinado.
  assert.deepEqual([jan.recebidos, jan.sozinho, jan.perguntas, jan.respostas], [50, 30, 20, 22]);
  assert.deepEqual([fev.recebidos, fev.sozinho, fev.perguntas, fev.respostas], [53, 42, 11, 11]);
  assert.ok(fev.perguntas / fev.recebidos < jan.perguntas / jan.recebidos);
  // Tudo o que o roteiro gravou passa no validador de documentos.
  assert.equal(conferirDoc('of', estado.of).fora.length, 0); assert.equal(conferirDoc('fixed', { items: estado.fixed }).fora.length, 0); assert.equal(conferirDoc('cfg', estado.cfg).fora.length, 0);
  for (const ym of ['2027-01', '2027-02']) assert.equal(conferirDoc(`m-${ym}`, { entries: estado.entries.filter((x) => mkey(x.d) === ym) }).fora.length, 0);
  // Nenhum nome de pessoa virou regra; a descrição com HTML ficou como texto na anotação.
  assert.ok(!/fulano|beltrana|ciclano|sicrano/.test(JSON.stringify([estado.cfg.rules, estado.cfg.fixAlias, estado.of.nao, estado.of.rend])));
  assert.ok(estado.entries.some((x) => x.n.includes('<img src=x onerror=alert(1)>')));
  // Dinheiro: salário confirmado não virou entrada; o aluguel e as outras fixas não viraram gasto; a transferência própria não mudou nada.
  assert.equal(estado.entries.filter((x) => x.t === 'in' && x.v >= 5200 && x.v < 5300).length, 0);
  assert.ok(estado.fixed.filter((f) => f.kind !== 'parcela').every((f) => f.paid['2027-01'] && f.paid['2027-02']));
  assert.equal(estado.entries.filter((x) => x.v === 800).length, 0);
  // A resposta do banco fictício respeita o contrato da função (a mesma forma, os mesmos campos).
  const c = conferirResposta(respostaDoBanco('2026-12-31', '2027-03-01', []), { today: '2027-03-01' });
  assert.equal(c.erro, ''); assert.equal(c.fora.length, 0); assert.equal(c.contas.reduce((a, x) => a + x.itens.length, 0), transacoes().length);
  assert.equal(estadoInicial().of.fila.length, 0);
});
