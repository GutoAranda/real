// Tutorial (DESIGN.md, seção 17): quando abre sozinho, o que fica guardado e os textos. Dados fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GROUPS, stampDoc } from './logic.js';
import { conferirDoc } from './backup.js';
import { mesclar } from './of-tela.js';
import { TELAS, contaVazia, telaTutorial } from './tutorial.js';

const P = () => ({ income: [], ws: 1, groups: JSON.parse(JSON.stringify(DEFAULT_GROUPS)), rules: {}, market: 0 });
const V = (m = {}) => ({ cfg: null, fixed: { items: [] }, goals: { items: [] }, plan: { items: [] }, of: null, months: { '2026-12': { entries: [] } }, ...m });
const vazia = (m, rec) => contaVazia(V(m), P(), rec);

test('conta sem nada é vazia, também com a marca de visto, com os campos em outra ordem e com a ida que o Manga trouxe', () => {
  assert.equal(vazia(), true);
  assert.equal(vazia({ cfg: { ...P(), tut: 1, u: 5, fu: { tut: 5 } } }), true);
  assert.equal(vazia({ cfg: { ...P(), groups: DEFAULT_GROUPS.map(({ id, name, c }) => ({ c, u: 1, name, id })) } }), true);
  assert.equal(vazia({ plan: { items: [{ id: 'p', src: 'manga', ref: '2026-12-24', d: '2026-12-24', v: 0 }] } }), true);
});
test('qualquer dado, mesmo apagado ou ilegível, impede o tutorial de abrir sozinho', () => {
  const casos = { renda: { cfg: { ...P(), income: [{ id: 'i', v: 1 }] } }, 'dia da semana': { cfg: { ...P(), ws: 0 } }, domingo: { cfg: { ...P(), ws: 3 } }, grupo: { cfg: { ...P(), groups: [{ id: 'x', name: 'Outro', c: '--g1' }] } }, fechamento: { cfg: { ...P(), closes: { '2026-12-07': null } } },
    conta: { fixed: { items: [{ id: 'c', x: 1 }] } }, meta: { goals: { items: [{ id: 'g' }] } }, gasto: { months: { '2026-01': { entries: [{ id: 'e' }] } } }, 'gasto apagado': { months: { '2026-01': { entries: [], del: { e: 1 } } } }, 'conta apagada': { fixed: { items: [], del: { c: 1 } } },
    plano: { plan: { items: [{ id: 'p', src: 'livre' }] } }, tarefa: { plan: { items: [{ id: 'p', src: 'aranda' }] } }, 'ida ajustada': { plan: { items: [{ id: 'p', src: 'manga', adj: 1 }] } }, banco: { of: { ini: '2026-12-01' } } };
  for (const [n, m] of Object.entries(casos)) assert.equal(vazia(m), false, n);
  assert.equal(vazia({}, true), false, 'veio algo que não deu para ler');
});
test('visto em um aparelho vale no outro, e pular não apaga o que o outro cadastrou', () => {
  const visto = stampDoc(P(), { ...P(), tut: 1 }, 100), renda = stampDoc(P(), { ...P(), income: [{ id: 'i', name: 'Renda', v: 3100, day: 0 }] }, 90);
  for (const m of [mesclar('cfg', visto, renda), mesclar('cfg', renda, visto)]) { assert.equal(m.tut, 1); assert.equal(m.income[0].v, 3100); }
  assert.deepEqual(conferirDoc('cfg', visto).fora, []); assert.equal(conferirDoc('cfg', { ...visto, tut: '<b>' }).doc.tut, undefined);
});
test('quatro telas, com "exemplo" em todas; os botões mudam ao rever', () => {
  assert.equal(TELAS.length, 4); const b = (n, rever) => [...telaTutorial(n, { marca: '', rever }).matchAll(/<button[^>]*>([^<]+)/g)].map((m) => m[1]);
  for (const n of [1, 2, 3, 4]) assert.match(telaTutorial(n, { marca: '' }), /Exemplo, com valores inventados/);
  assert.deepEqual([b(1), b(3), b(4), b(4, true)], [['Pular', 'Continuar'], ['Pular', 'Voltar', 'Continuar'], ['Pular', 'Voltar', 'Começar'], ['Fechar', 'Voltar', 'Fechar']]);
});
