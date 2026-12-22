// Bia (QA), ordem OF-R2: a tabela da seção 6 do OPEN-FINANCE.md refeita à mão, linha por linha.
// Uso: node entregas/open-finance/qa/refazer-secao6.mjs      (sai com 0 se tudo o que a tabela diz é o que o código faz)
// Tudo fictício. Os números esperados foram calculados por mim ANTES de rodar, com um cenário diferente do dos testes do
// back-end (renda 5.000,00; Aluguel 1.500,00 no dia 5; Luz 200,00 no dia 12), e a conta está escrita ao lado de cada um.
// Não chama rede, não toca em código de produção: só lê web/src/of.js e web/src/logic.js.
//
// Item 11 do quadro: as regras aprovadas depois da primeira versão entraram aqui, com a conta refeita à mão ao lado. São OF-R4 (valor pago ou
// renda que muda no meio do mês: a semana que passou fica como estava, e a diferença se divide pelos dias da semana de hoje até o fim do mês),
// C7-01 (gasto que parece um plano: pesa só o gasto, inteiro, e o plano deixa de ser separado), F6-B2 (plano de mesmo valor e outro grupo:
// pergunta) e C8 (renda confirma sozinha só com valor igual no centavo; fatura até 5 dias). Nenhuma conferência saiu.
// Os dias que recebem a diferença, com hoje em 20/01: de segunda 18/01 a 31/01 são 14; a semana leva 7 deles.
//
// Conta-base, à mão: livre do mês de janeiro/2027 = 5.000,00 − 1.500,00 − 200,00 = 3.300,00.
// Janeiro tem 31 dias; a semana de 18 a 24/01 (segunda a domingo) vale 3.300,00 × 7 / 31 = 745,1613 → 745,16.
import { decidir, aplicar, receber, responder, filaNaSemana, bancoNaSemana, pergunta } from '../../../web/src/of.js';
import { weekInfo, monthPlan } from '../../../web/src/logic.js';
import { livreComFila } from '../../../web/src/of-tela.js';
import { maskDocs } from '../../../web/src/mascara.js';

const HOJE = '2027-01-20', CONTA = 'aaaaaaaaaaa1', POUP = 'aaaaaaaaaaa2', CARTAO = 'bbbbbbbbbbb1';
let seq = 1;
const uuid = () => `11111111-1111-4111-8111-${String(seq++).padStart(12, '0')}`;
const L = (d, v, desc, x = {}) => ({ of: x.id || uuid(), d, v, dir: x.dir || 'out', desc, st: x.st || 'ok', op: x.op || '', parc: x.parc || null, meu: !!x.meu, amb: !!x.amb, ref: x.ref || CONTA, tipo: x.tipo || ((x.ref || CONTA) === CARTAO ? 'cartao' : 'conta') });
const base = (x = {}) => ({
  cfg: { income: [{ id: 'i1', name: 'Salário', v: 5000, day: 5 }], rules: { 'mercado exemplo': 'mercado', 'posto exemplo': 'transporte', 'livraria exemplo': 'lazer' }, fixAlias: {}, ws: 1, closes: {}, ...(x.cfg || {}) },
  fixed: x.fixed || [{ id: 'f1', kind: 'conta', name: 'Aluguel', v: 1500, day: 5, first: '', paid: {} }, { id: 'f2', kind: 'conta', name: 'Luz', v: 200, day: 12, first: '', paid: {} }],
  goals: [], plan: x.plan || [], entries: x.entries || [],
  of: { ini: '2027-01-01', obs: false, cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {}, ...(x.of || {}) },
});
const roda = (e, rows) => aplicar(e, decidir(e, rows, { today: HOJE }), { today: HOJE, agora: 9000 }).estado;
const dec = (e, rows) => decidir(e, rows, { today: HOJE });
const sem = (e, k = HOJE) => weekInfo({ cfg: e.cfg, fixed: e.fixed, goals: e.goals, plan: e.plan, entries: e.entries }, k, HOJE);
/** O Livre que a tela mostra, com a mesma composição do app (`ctx` e `doBancoEm`, em web/src/app.js): o plano em dúvida sai do separado, a fila desconta. */
const tela = (e, k = HOJE) => {
  const w = weekInfo({ cfg: e.cfg, fixed: e.fixed, goals: e.goals, plan: e.plan, entries: e.entries, conferir: (a, b) => bancoNaSemana(e, a, b) }, k, HOJE);
  return livreComFila(w, filaNaSemana(e.of, w.start, w.end, e.plan, e.fixed));
};
const mes = (e) => monthPlan({ cfg: e.cfg, fixed: e.fixed, goals: e.goals }, '2027-01').free;

const linhas = []; let atual = null;
const linha = (id, nome) => { atual = { id, nome, itens: [] }; linhas.push(atual); };
const igual = (oque, esperado, obtido) => atual.itens.push({ oque, esperado, obtido, ok: JSON.stringify(esperado) === JSON.stringify(obtido) });
/** Onde a tabela e o código dizem coisas diferentes: não é erro de conta do roteiro, é achado. */
const diverge = (id, oque, tabela, codigo) => atual.itens.push({ oque, esperado: tabela, obtido: codigo, ok: tabela === codigo, achado: id });

// ---- 1: id já conhecido, ou repetido no lote
linha('1', 'Id já conhecido ou repetido no lote: ignora');
{
  const id = uuid(), e = base({ entries: [{ id: 'x1', d: '2027-01-19', v: 30, g: 'mercado', t: 'out', of: id }] });
  igual('livre antes = 745,16 − 30,00 = 715,16', 715.16, sem(e).free);
  const d = dec(e, [L('2027-01-19', 30, 'MERCADO EXEMPLO', { id })]);
  igual('destino', 'ignora', d[0].destino);
  igual('livre depois, igual', 715.16, sem(roda(e, [L('2027-01-19', 30, 'MERCADO EXEMPLO', { id })])).free);
  const rep = uuid(), d2 = dec(base(), [L('2027-01-19', 30, 'MERCADO EXEMPLO', { id: rep }), L('2027-01-19', 30, 'MERCADO EXEMPLO', { id: rep })]);
  igual('repetido no mesmo lote: um entra, o outro é ignorado', ['entra', 'ignora'], d2.map((x) => x.destino));
  igual('livre com o repetido: 745,16 − 30,00 (uma vez só)', 715.16, sem(roda(base(), [L('2027-01-19', 30, 'MERCADO EXEMPLO', { id: rep }), L('2027-01-19', 30, 'MERCADO EXEMPLO', { id: rep })])).free);
}
// ---- 2: antes da data de início
linha('2', 'Data antes de ini: ignora e nem guarda o id');
{
  const e = base({ of: { ini: '2027-01-10' } }), r = L('2027-01-09', 55.5, 'MERCADO EXEMPLO'), f = roda(e, [r]);
  igual('destino', 'ignora', dec(e, [r])[0].destino);
  igual('id não fica em lugar nenhum', false, JSON.stringify(f).includes(r.of));
  igual('no dia de ini entra (borda)', 'entra', dec(e, [L('2027-01-10', 55.5, 'MERCADO EXEMPLO')])[0].destino);
}
// ---- 2b: agendamento
linha('2b', 'Pendente com data no futuro: espera; se sumir, sai sem pergunta');
{
  const e = base(), r = L('2027-01-25', 120, 'MERCADO EXEMPLO', { st: 'pend' }), f = roda(e, [r]);
  igual('destino', 'espera', dec(e, [r])[0].destino);
  igual('guardado em esp com a data', '2027-01-25', f.of.esp[r.of]);
  igual('nenhum lançamento, fila vazia', [0, 0], [f.entries.length, f.of.fila.length]);
  igual('livre da semana de 25/01 não muda (745,16)', 745.16, tela(f, '2027-01-25').free);
  const some = receber(f, { erro: '', contas: [], revistos: [], sumiram: [r.of], completo: true, conexoes: [], chaveGeradaEm: null, fora: [] }, { today: HOJE, agora: 9500 }).estado;
  igual('sumiu: sai de esp e não vira pergunta', [0, 0], [Object.keys(some.of.esp).length, some.of.fila.length]);
  igual('pendente de HOJE não é agendamento: entra', 'entra', dec(e, [L(HOJE, 120, 'MERCADO EXEMPLO', { st: 'pend' })])[0].destino);
}
// ---- 2c: sinal e tipo que não combinam
linha('2c', 'amb: fila (sinal), pesa como "pode não ser gasto"');
{
  const e = base(), r = L('2027-01-19', 77.3, 'MERCADO EXEMPLO', { amb: true }), f = roda(e, [r]), t = tela(f);
  igual('motivo', 'sinal', f.of.fila[0]?.m);
  igual('livre não desconta (745,16); 77,30 à parte', [745.16, 0, 77.3], [t.free, t.conferir, t.fora]);
}
// ---- 3: transferência entre contas ligadas
linha('3', 'Débito numa conta e crédito em outra ligada, mesmo valor, até 1 dia: não vira gasto');
{
  const e = base(), a = L('2027-01-19', 650, 'PIX ENVIADO CONTA EXEMPLO', { op: 'PIX' }), b = L('2027-01-20', 650, 'PIX RECEBIDO CONTA EXEMPLO', { dir: 'in', ref: POUP, op: 'PIX' });
  const f = roda(e, [a, b]);
  igual('os dois anotados como transferência', ['tr', 'tr'], [f.of.visto[a.of]?.k, f.of.visto[b.of]?.k]);
  igual('livre antes e depois: 745,16 e 745,16', [745.16, 745.16], [tela(e).free, tela(f).free]);
  igual('nenhum lançamento, nada na fila', [0, 0], [f.entries.length, f.of.fila.length]);
  const dois = dec(e, [L('2027-01-18', 650, 'PIX ENVIADO CONTA EXEMPLO', { op: 'PIX' }), L('2027-01-20', 650, 'PIX RECEBIDO CONTA EXEMPLO', { dir: 'in', ref: POUP, op: 'PIX' })]);
  igual('2 dias de distância: não casa (nenhum dos dois vira "visto")', false, dois.some((x) => x.destino === 'visto'));
  const cart = dec(e, [L('2027-01-19', 650, 'PIX ENVIADO CONTA EXEMPLO', { op: 'PIX' }), L('2027-01-19', 650, 'CREDITO EXEMPLO', { dir: 'in', ref: CARTAO })]);
  igual('outra ponta em cartão: não casa como transferência', false, cart.some((x) => x.destino === 'visto' && x.k === 'tr'));
  const tres = dec(e, [L('2027-01-19', 650, 'PIX ENVIADO CONTA EXEMPLO', { op: 'PIX' }), L('2027-01-19', 650, 'PIX RECEBIDO UM', { dir: 'in', ref: POUP, op: 'PIX' }), L('2027-01-20', 650, 'PIX RECEBIDO DOIS', { dir: 'in', ref: 'aaaaaaaaaaa3', op: 'PIX' })]);
  igual('dois candidatos do outro lado: não casa', false, tres.some((x) => x.destino === 'visto'));
}
// ---- 4: D3, lançamento feito à mão
linha('4', 'D3: casa com lançamento à mão só com um candidato e (mesmo dia, ou até 3 dias com o mesmo grupo ensinado)');
{
  const mao = (d, g) => ({ id: 'm1', d, v: 42, g, t: 'out', n: 'almoço' });
  const e1 = base({ entries: [mao('2027-01-18', 'comida')] }), r1 = L('2027-01-20', 42, 'POSTO EXEMPLO');
  igual('livre antes: 745,16 − 42,00 = 703,16', 703.16, tela(e1).free);
  const f1 = roda(e1, [r1]);
  igual('almoço de 42,00 no dia 18 e posto de 42,00 no dia 20 (grupos diferentes): fila, possível duplicado', 'dup', f1.of.fila[0]?.m);
  igual('enquanto espera, a semana mostra 42,00 de gasto e 42,00 à parte; livre 703,16', [42, 703.16, 42], [sem(f1).spent, tela(f1).free, tela(f1).fora]);
  const f2 = responder(f1, r1.of, { tipo: 'outro' }, { today: HOJE, agora: 9100 }).estado;
  igual('respondendo "é outro": gasto 84,00, não 42,00; livre 745,16 − 84,00 = 661,16', [84, 661.16], [sem(f2).spent, tela(f2).free]);
  const e3 = base({ entries: [mao('2027-01-20', 'comida')] }), f3 = roda(e3, [L('2027-01-20', 42, 'POSTO EXEMPLO')]);
  igual('mesmo dia: casa; continua um lançamento só, do dono, agora ligado; livre 703,16', [1, 'm1', true, 703.16], [f3.entries.length, f3.entries[0].id, !!f3.entries[0].of, tela(f3).free]);
  const e4 = base({ entries: [mao('2027-01-18', 'transporte')] }), f4 = roda(e4, [L('2027-01-20', 42, 'POSTO EXEMPLO')]);
  igual('2 dias, grupo ensinado igual ao do lançamento: casa', [1, 703.16], [f4.entries.length, tela(f4).free]);
  const e5 = base({ entries: [mao('2027-01-20', 'comida'), { ...mao('2027-01-20', 'comida'), id: 'm2' }] });
  igual('dois candidatos, mesmo no mesmo dia: fila', 'dup', dec(e5, [L('2027-01-20', 42, 'POSTO EXEMPLO')])[0].m);
  const e6 = base({ entries: [mao('2027-01-16', 'transporte')] });
  igual('4 dias: nem casa nem pergunta duplicado (entra pelo grupo ensinado)', 'entra', dec(e6, [L('2027-01-20', 42, 'POSTO EXEMPLO')])[0].destino);
}
// ---- 5: estorno
linha('5', 'Estorno: desfaz UMA compra do banco de mesmo valor, até 60 dias antes, em semana aberta; nunca vira entrada');
{
  const c = L('2027-01-18', 199.9, 'LIVRARIA EXEMPLO'), e1 = roda(base(), [c]);
  igual('com a compra: 745,16 − 199,90 = 545,26', 545.26, tela(e1).free);
  const es = L('2027-01-20', 199.9, 'ESTORNO LIVRARIA EXEMPLO', { dir: 'in', op: 'ESTORNO' }), e2 = roda(e1, [es]);
  igual('estornada: livre volta a 745,16; nenhum lançamento, nenhuma entrada', [745.16, 0, 0], [tela(e2).free, e2.entries.length, sem(e2).extra]);
  const parcial = roda(e1, [L('2027-01-20', 100, 'ESTORNO LIVRARIA EXEMPLO', { dir: 'in', op: 'ESTORNO' })]);
  igual('valor parcial: fila; a compra fica (545,26) e os 100,00 não somam', ['estorno', 545.26, 0], [parcial.of.fila[0]?.m, tela(parcial).free, sem(parcial).extra]);
  const duas = roda(roda(e1, [L('2027-01-19', 199.9, 'LIVRARIA EXEMPLO')]), [es]);
  igual('duas compras candidatas: fila; livre 745,16 − 399,80 = 345,36', ['estorno', 345.36], [duas.of.fila[0]?.m, tela(duas).free]);
  const fech = roda({ ...roda(base(), [L('2027-01-12', 199.9, 'LIVRARIA EXEMPLO')]), cfg: { ...base().cfg, closes: { '2027-01-11': { to: 'zero', v: 545.26 } } } }, [es]);
  igual('compra em semana fechada: fila', 'estorno', fech.of.fila[0]?.m);
  const sem60 = roda(roda(base({ of: { ini: '2026-11-01' } }), [L('2026-11-20', 199.9, 'LIVRARIA EXEMPLO')]), [es]);
  igual('compra 61 dias antes (20/11 a 20/01): fila', 'estorno', sem60.of.fila[0]?.m);
  // "na mesma conta": compra no cartão, crédito de estorno na conta corrente
  const cc = L('2027-01-18', 199.9, 'LIVRARIA EXEMPLO', { ref: CARTAO }), outra = roda(roda(base(), [cc]), [L('2027-01-20', 199.9, 'ESTORNO LIVRARIA EXEMPLO', { dir: 'in', op: 'ESTORNO', ref: CONTA })]);
  diverge('OF-R2-03', 'compra no CARTÃO e estorno na CONTA: a tabela diz "na mesma conta" (iria para a fila)', 'fila', outra.of.fila.length ? 'fila' : 'desfez sozinho');
}
// ---- 6: pagamento de fatura com as duas pontas
linha('6', 'Crédito no cartão com op de pagamento e o débito de mesmo valor na conta: nenhum dos dois vira gasto');
{
  const cr = L('2027-01-19', 1234.56, 'PAGAMENTO RECEBIDO', { dir: 'in', ref: CARTAO, op: 'PAGAMENTO' }), db = L('2027-01-18', 1234.56, 'PAGAMENTO FATURA CARTAO EXEMPLO');
  const f = roda(base(), [cr, db]);
  igual('os dois anotados como fatura; nenhum lançamento; livre 745,16', ['fa', 'fa', 0, 745.16], [f.of.visto[cr.of]?.k, f.of.visto[db.of]?.k, f.entries.length, tela(f).free]);
  const d3 = roda(base(), [L('2027-01-19', 1234.56, 'PAGAMENTO RECEBIDO', { dir: 'in', ref: CARTAO, op: 'PAGAMENTO' }), L('2027-01-16', 1234.56, 'PAGAMENTO FATURA CARTAO EXEMPLO')]);
  igual('3 dias de distância (borda da tabela): não vira gasto', 0, d3.of.fila.length);
  const d5 = roda(base(), [L('2027-01-19', 1234.56, 'PAGAMENTO RECEBIDO', { dir: 'in', ref: CARTAO, op: 'PAGAMENTO' }), L('2027-01-14', 1234.56, 'PAGAMENTO FATURA CARTAO EXEMPLO')]);
  diverge('OF-R2-02', 'débito 5 dias antes do crédito (borda da tabela, "até 5 dias"): não vira gasto', 'não gasto, sozinho', d5.of.fila.length ? 'fila' : 'não gasto, sozinho');
  const d6 = roda(base(), [L('2027-01-19', 1234.56, 'PAGAMENTO RECEBIDO', { dir: 'in', ref: CARTAO, op: 'PAGAMENTO' }), L('2027-01-13', 1234.56, 'PAGAMENTO FATURA CARTAO EXEMPLO')]);
  igual('6 dias antes: passa da borda, o débito vai para a fila', ['fatura'], d6.of.fila.map((x) => x.m));
}
// ---- 7: cara de fatura sem o crédito
linha('7', 'Débito com cara de fatura sem o crédito: fila (fatura), pesa como "pode não ser gasto"; a resposta ensina');
{
  const r = L('2027-01-19', 980, 'PAGAMENTO FATURA CARTAO EXEMPLO'), f = roda(base(), [r]), t = tela(f);
  igual('motivo', 'fatura', f.of.fila[0]?.m);
  igual('livre 745,16; 980,00 à parte', [745.16, 0, 980], [t.free, t.conferir, t.fora]);
  const g = responder(f, r.of, { tipo: 'nao', k: 'fa' }, { today: HOJE, agora: 9200 }).estado;
  igual('resposta "é fatura": nenhum lançamento; livre 745,16', [0, 745.16], [g.entries.length, tela(g).free]);
  const r2 = L('2027-01-20', 990, 'PAGAMENTO FATURA CARTAO EXEMPLO');
  igual('a mesma descrição, SEM cartão ligado: pergunta de novo', 'fila', dec(g, [r2])[0].destino);
  igual('a mesma descrição, COM cartão ligado: não pergunta', 'visto', dec({ ...g, of: { ...g.of, car: 1 } }, [r2])[0].destino);
}
// ---- 8: rendimento e resgate
linha('8', 'Rendimento ou resgate de aplicação: nem gasto nem entrada');
{
  const a = L('2027-01-19', 12.34, 'RENDIMENTO EXEMPLO', { dir: 'in', op: 'RENDIMENTO_APLIC_FINANCEIRA' }), b = L('2027-01-19', 900, 'RESGATE EXEMPLO', { dir: 'in', op: 'RESGATE_APLIC_FINANCEIRA' }), f = roda(base(), [a, b]);
  igual('anotados; nenhum lançamento; entrada extra 0; livre 745,16', ['rd', 'rd', 0, 0, 745.16], [f.of.visto[a.of]?.k, f.of.visto[b.of]?.k, f.entries.length, sem(f).extra, tela(f).free]);
}
// ---- 9: "é conta minha" sem a outra ponta
linha('9', 'meu: true sem a outra ponta: fila (meu); não desconta do Livre; a resposta vale para os seguintes');
{
  const r = L('2027-01-19', 500, 'PIX ENVIADO EXEMPLO', { meu: true, op: 'PIX' }), f = roda(base(), [r]), t = tela(f);
  igual('motivo', 'meu', f.of.fila[0]?.m);
  igual('livre 745,16 (os 500,00 não são descontados); 500,00 à parte', [745.16, 0, 500], [t.free, t.conferir, t.fora]);
  const g = responder(f, r.of, { tipo: 'nao', k: 'tr' }, { today: HOJE, agora: 9300 }).estado;
  igual('o seguinte com meu: true não pergunta', 'visto', dec(g, [L('2027-01-20', 310, 'TED ENVIADA OUTRO EXEMPLO', { meu: true })])[0].destino);
  igual('o que ficou ensinado não tem nome: só "#meu"', ['#meu'], Object.keys(g.of.nao));
}
// ---- 10, 10b, 10c: entradas
linha('10', 'D1: entrada de empresa já ensinada como a renda X, primeira do mês: confirma a renda, não cria entrada');
{
  const e = base({ of: { rend: { 'empresa exemplo ltda': 'i1' } } }), r = L('2027-01-05', 5000, 'EMPRESA EXEMPLO LTDA', { dir: 'in' }), f = roda(e, [r]);
  igual('destino', 'renda', dec(e, [r])[0].destino);
  igual('semana de 04/01: 745,16 antes e depois; nenhum lançamento (se virasse entrada seria 5.745,16)', [745.16, 745.16, 0], [tela(e, '2027-01-05').free, tela(f, '2027-01-05').free, f.entries.length]);
  const d1 = dec(e, [L('2027-01-05', 5001.5, 'EMPRESA EXEMPLO LTDA', { dir: 'in' })])[0];
  diverge('OF-R2-01', 'veio 5.001,50 (R$ 1,50 acima): só confirma sozinha a renda igual no centavo; pergunta', 'fila (renda_valor)', d1.destino === 'fila' ? `fila (${d1.m})` : d1.destino);
  const d2 = dec(e, [L('2027-01-05', 5200, 'EMPRESA EXEMPLO LTDA', { dir: 'in' })])[0];
  diverge('OF-R2-01', 'veio 5.200,00 (4% acima): pergunta', 'fila (renda_valor)', d2.destino === 'fila' ? `fila (${d2.m})` : d2.destino);
}
linha('10b', 'Mesma entrada com valor fora da tolerância: fila (renda_valor) com a diferença; "atualizar" muda a renda');
{
  const e = base({ of: { rend: { 'empresa exemplo ltda': 'i1' } } }), r = L('2027-01-05', 5300, 'EMPRESA EXEMPLO LTDA', { dir: 'in' }), d = dec(e, [r])[0], f = roda(e, [r]);
  igual('motivo e diferença: 5.300,00 − 5.000,00 = 300,00 acima', ['renda_valor', 300], [d.m, d.sug.dif]);
  igual('enquanto espera, livre 745,16', 745.16, tela(f, '2027-01-05').free);
  const g = responder(f, r.of, { tipo: 'renda', inc: 'i1', modo: 'atualizar' }, { today: HOJE, agora: 9400 }).estado;
  igual('"atualizar": renda 5.300,00; livre do mês 3.600,00; a semana de 04/01, que passou, segue 745,16', [5300, 3600, 745.16], [g.cfg.income[0].v, mes(g), tela(g, '2027-01-05').free]);
  igual('"atualizar", semana de hoje: 745,16 + 300,00 × 7 / 14 = 895,16', 895.16, tela(g).free);
  const h = responder(f, r.of, { tipo: 'renda', inc: 'i1', modo: 'confirmar' }, { today: HOJE, agora: 9400 }).estado;
  igual('"confirmar": renda segue 5.000,00; semana 745,16; nenhum lançamento', [5000, 745.16, 0], [h.cfg.income[0].v, tela(h, '2027-01-05').free, h.entries.length]);
}
linha('10c', 'Qualquer outra entrada: fila (entrada); não soma ao Livre; empresa ensina, pessoa nunca');
{
  const e = base(), r = L('2027-01-19', 5000, 'EMPRESA NOVA LTDA', { dir: 'in' }), d = dec(e, [r])[0], f = roda(e, [r]);
  igual('primeira vez: fila, com a sugestão da renda (o valor bate)', ['entrada', 'i1'], [d.m, d.sug.inc]);
  igual('na fila não soma: livre 745,16, entrada extra 0', [745.16, 0], [tela(f).free, sem(f).extra]);
  const e2 = roda(base({ of: { rend: { 'empresa exemplo ltda': 'i1' } } }), [L('2027-01-05', 5000, 'EMPRESA EXEMPLO LTDA', { dir: 'in' })]);
  igual('segunda do mês, mesma empresa e mesmo valor: fila, não confirma duas vezes', 'entrada', dec(e2, [L('2027-01-19', 5000, 'EMPRESA EXEMPLO LTDA', { dir: 'in' })])[0].m);
  const p = L('2027-01-19', 150, 'PIX RECEBIDO FULANO DE TAL', { dir: 'in', op: 'PIX' }), fp = roda(base(), [p]);
  const gp = responder(fp, p.of, { tipo: 'renda', inc: 'i1', modo: 'confirmar' }, { today: HOJE, agora: 9400 }).estado;
  igual('pessoa: fila; a resposta não guarda a descrição', ['entrada', 0], [fp.of.fila[0]?.m, Object.keys(gp.of.rend).length]);
  const ex = responder(fp, p.of, { tipo: 'renda', inc: 'i1', modo: 'extra' }, { today: HOJE, agora: 9400 }).estado;
  igual('respondida como entrada extra: 745,16 + 150,00 = 895,16', 895.16, tela(ex).free);
}
// ---- 11, 11b: parcelas
const PARC = { id: 'p1', kind: 'parcela', name: 'Geladeira', v: 150, n: 10, first: '2026-11', day: 15, paid: {} };
linha('11', 'Parcela n de N igual a uma cadastrada (mesmo N, mesmo valor, número do mês): marca como paga');
{
  // com a parcela: livre do mês 3.300,00 − 150,00 = 3.150,00; semana 3.150 × 7 / 31 = 711,29
  const e = base({ fixed: [...base().fixed, PARC] }), r = L('2027-01-15', 150, 'LOJA EXEMPLO PARC 03/10', { parc: { n: 3, de: 10 }, ref: CARTAO }), f = roda(e, [r]);
  igual('parcela 3 de 10 em janeiro (começou em nov/2026): marcada como paga no dia', '2027-01-15', f.fixed.find((x) => x.id === 'p1').paid['2027-01']);
  igual('efeito: nenhum. Semana 711,29 antes e depois; nenhum lançamento', [711.29, 711.29, 0], [tela(e, '2027-01-15').free, tela(f, '2027-01-15').free, f.entries.length]);
  igual('número errado (4 de 10 em janeiro): não marca, pergunta', 'fila', dec(e, [L('2027-01-15', 150, 'LOJA EXEMPLO PARC 04/10', { parc: { n: 4, de: 10 }, ref: CARTAO })])[0].destino);
  igual('N diferente (3 de 12): pergunta', 'fila', dec(e, [L('2027-01-15', 150, 'LOJA EXEMPLO PARC 03/12', { parc: { n: 3, de: 12 }, ref: CARTAO })])[0].destino);
  igual('valor diferente (151,00): pergunta', 'fila', dec(e, [L('2027-01-15', 151, 'LOJA EXEMPLO PARC 03/10', { parc: { n: 3, de: 10 }, ref: CARTAO })])[0].destino);
}
linha('11b', 'Parcela n de N desconhecida: fila (parcelar se n = 1, parcela se n ≥ 2); pesa como gasto');
{
  const a = L('2027-01-19', 89.9, 'OFICINA EXEMPLO PARC 01/06', { parc: { n: 1, de: 6 }, ref: CARTAO }), b = L('2027-01-19', 60, 'OTICA EXEMPLO PARC 02/05', { parc: { n: 2, de: 5 }, ref: CARTAO });
  const f = roda(base(), [a, b]), t = tela(f);
  igual('motivos', ['parcelar', 'parcela'], [f.of.fila.find((x) => x.id === a.of)?.m, f.of.fila.find((x) => x.id === b.of)?.m]);
  igual('pesa como gasto: 745,16 − 89,90 − 60,00 = 595,26', [595.26, 149.9], [t.free, t.conferir]);
  const g = responder(f, a.of, { tipo: 'grupo', g: 'transporte' }, { today: HOJE, agora: 9500 }).estado;
  igual('respondida com o grupo: vira gasto; a tela segue em 595,26', 595.26, tela(g).free);
}
// ---- 12, 12b, 12c: fixas
linha('12', 'D4: conta fixa reconhecida: marca como paga e guarda o valor pago; não cria lançamento');
{
  const e = base(), r = L('2027-01-05', 1560, 'ALUGUEL IMOBILIARIA EXEMPLO LTDA'), d = dec(e, [r])[0], f = roda(e, [r]);
  igual('destino (1.560,00 está a 60,00 de 1.500,00; tolerância 5% = 75,00)', 'fixa', d.destino);
  igual('paga no dia, valor pago guardado, nenhum lançamento', ['2027-01-05', 1560, 0], [f.fixed[0].paid['2027-01'], f.fixed[0].pv['2027-01'], f.entries.length]);
  igual('livre do MÊS cai 60,00: 3.300,00 → 3.240,00', [3300, 3240], [mes(e), mes(f)]);
  igual('semana de hoje: 745,16 − 60,00 × 7 / 14 = 715,16', [745.16, 715.16], [tela(e).free, tela(f).free]);
  igual('a semana de 04/01, que passou, segue 745,16', [745.16, 745.16], [tela(e, '2027-01-05').free, tela(f, '2027-01-05').free]);
  igual('fevereiro não muda: 3.300,00', 3300, monthPlan({ cfg: f.cfg, fixed: f.fixed, goals: [] }, '2027-02').free);
  igual('76,00 acima (fora dos 5%): não marca sozinho', 'fila', dec(e, [L('2027-01-05', 1576, 'ALUGUEL IMOBILIARIA EXEMPLO LTDA')])[0].destino);
  igual('6 dias depois do vencimento: não marca como fixa', false, dec(e, [L('2027-01-11', 1500, 'ALUGUEL IMOBILIARIA EXEMPLO LTDA')])[0].destino === 'fixa');
}
linha('12b', 'D5: mesma fixa com valor fora da tolerância: fila (fixa_valor) com a diferença');
{
  const e = base({ cfg: { fixAlias: { 'energia exemplo distribuidora': 'f2' } } }), r = L('2027-01-12', 260, 'ENERGIA EXEMPLO DISTRIBUIDORA'), d = dec(e, [r])[0], f = roda(e, [r]), t = tela(f, '2027-01-12');
  igual('"Luz" de 200,00 e débito de 260,00: fila, "veio 60,00 acima"', ['fixa_valor', 60], [d.m, d.sug.dif]);
  igual('enquanto espera pesa só o que passa da fixa: 745,16 − 60,00 = 685,16', [685.16, 60], [t.free, t.conferir]);
  const g = responder(f, r.of, { tipo: 'fixa', id: 'f2', ym: '2027-01' }, { today: HOJE, agora: 9600 }).estado;
  igual('"é, só neste mês": livre do mês 3.300,00 − 60,00 = 3.240,00; a semana de 11/01, que passou, 745,16; a de hoje 745,16 − 30,00 = 715,16; nenhum lançamento', [3240, 745.16, 715.16, 0], [mes(g), tela(g, '2027-01-12').free, tela(g).free, g.entries.length]);
}
linha('12c', 'Duas fixas que servem: fila (fixa_qual); a resposta ensina o apelido');
{
  const fx = [{ id: 'f1', kind: 'conta', name: 'Internet casa', v: 100, day: 10, first: '', paid: {} }, { id: 'f2', kind: 'conta', name: 'Internet celular', v: 100, day: 10, first: '', paid: {} }];
  // livre do mês: 5.000,00 − 200,00 = 4.800,00; semana 4.800 × 7 / 31 = 1.083,87
  const e = base({ fixed: fx }), r = L('2027-01-10', 100, 'INTERNET EXEMPLO TELECOM'), f = roda(e, [r]), t = tela(f, '2027-01-10');
  igual('motivo', 'fixa_qual', f.of.fila[0]?.m);
  igual('não pesa: semana de 04/01 segue 1.083,87', [1083.87, 0, 0], [t.free, t.conferir, t.fora]);
  const g = responder(f, r.of, { tipo: 'fixa', id: 'f2', ym: '2027-01' }, { today: HOJE, agora: 9700 }).estado;
  igual('escolhida a segunda: paga; apelido aprendido', ['2027-01-10', 'f2'], [g.fixed[1].paid['2027-01'], Object.values(g.cfg.fixAlias)[0]]);
}
// ---- 13, 13b: planejado
const PL = (x = {}) => ({ id: 'pl1', d: '2027-01-21', v: 300, g: 'mercado', name: 'Ida ao mercado', ...x });
linha('13', 'Planejado: grupo ensinado igual ao do plano, mesma semana, valor até 5% ou R$ 2: fecha o plano com o valor pago');
{
  const e = base({ plan: [PL()] }), r = L('2027-01-20', 309.9, 'MERCADO EXEMPLO'), f = roda(e, [r]);
  igual('antes: 745,16 − 300,00 reservados = 445,16', 445.16, tela(e).free);
  igual('ida de 300,00 paga a 309,90 (tolerância 15,00): plano fechado', 'plano', dec(e, [r])[0].destino);
  igual('depois: 745,16 − 309,90 = 435,26 (caiu só 9,90); reservado 0', [435.26, 0, 309.9], [tela(f).free, sem(f).reserved, sem(f).spent]);
  igual('outra semana (27/01): não fecha o plano, entra como gasto comum', 'entra', dec(e, [L('2027-01-27', 309.9, 'MERCADO EXEMPLO')])[0].destino);
  const po = L('2027-01-20', 309.9, 'POSTO EXEMPLO'), dpo = dec(e, [po])[0], fpo = roda(e, [po]);
  igual('grupo ensinado diferente do plano (posto = transporte): não fecha, pergunta', ['fila', 'plano_valor', 0], [dpo.destino, dpo.m, fpo.entries.length]);
  igual('enquanto espera pesa só o gasto: 745,16 − 309,90 = 435,26', [435.26, 309.9], [tela(fpo).free, tela(fpo).conferir]);
}
linha('13b', 'Planejado com valor fora da tolerância e pelo menos metade: fila (plano_valor); dois planos: plano_qual');
{
  const e = base({ plan: [PL()] }), r = L('2027-01-20', 380, 'MERCADO EXEMPLO'), d = dec(e, [r])[0], f = roda(e, [r]), t = tela(f);
  igual('380,00 contra 300,00: fila, 80,00 acima', ['plano_valor', 80], [d.m, d.sug.dif]);
  igual('na fila pesa só o gasto, inteiro, e o plano deixa de ser separado: 745,16 − 380,00 = 365,16', [365.16, 380], [t.free, t.conferir]);
  const g = responder(f, r.of, { tipo: 'plano', plan: 'pl1' }, { today: HOJE, agora: 9800 }).estado;
  igual('respondida: 745,16 − 380,00 = 365,16 (o mesmo número de antes da resposta)', 365.16, tela(g).free);
  igual('menos da metade (140,00): não é o plano; entra como gasto e a reserva fica: 745,16 − 300,00 − 140,00 = 305,16', ['entra', 305.16], [dec(e, [L('2027-01-20', 140, 'MERCADO EXEMPLO')])[0].destino, tela(roda(e, [L('2027-01-20', 140, 'MERCADO EXEMPLO')])).free]);
  const e2 = base({ plan: [PL(), PL({ id: 'pl2', d: '2027-01-22' })] }), f2 = roda(e2, [L('2027-01-20', 300, 'MERCADO EXEMPLO')]), t2 = tela(f2);
  igual('dois planos que servem: fila (plano_qual); pesa o gasto, e um dos dois planos sai do separado: 745,16 − 300,00 − 300,00 = 145,16', ['plano_qual', 145.16, 300], [f2.of.fila[0]?.m, t2.free, t2.conferir]);
}
// ---- 14: pessoa
linha('14', 'Pagamento a pessoa ou descrição com documento mascarado: fila (pessoa) sempre; pesa como gasto; não ensina');
{
  const r = L('2027-01-19', 70, 'PIX ENVIADO FULANO DE TAL', { op: 'PIX' }), e = base({ cfg: { rules: { 'pix enviado fulano de tal': 'lazer' } } }), f = roda(e, [r]), t = tela(f);
  igual('mesmo com regra antiga para a descrição: fila', 'pessoa', f.of.fila[0]?.m);
  igual('pesa como gasto: 745,16 − 70,00 = 675,16', [675.16, 70], [t.free, t.conferir]);
  const b = base(), fb = roda(b, [L('2027-01-19', 70, 'PIX ENVIADO FULANO DE TAL', { op: 'PIX', id: r.of })]), g = responder(fb, r.of, { tipo: 'grupo', g: 'lazer' }, { today: HOJE, agora: 9900 }).estado;
  igual('respondida: vira gasto (675,16) e nenhuma regra nova', [675.16, 3], [tela(g).free, Object.keys(g.cfg.rules).length]);
  igual('descrição com CPF à vista (documento que escapou da máscara do servidor): fila (pessoa)', 'pessoa', dec(base(), [L('2027-01-19', 70, 'FULANO DE TAL 123.456.789-00')])[0].m);
  // O caminho de verdade: a função de servidor mascara antes de mandar (supabase/functions/pluggy/nucleo.js, linha 106),
  // então o app recebe "***.***.***-**", sem dígito nenhum.
  const masc = maskDocs('FULANO DE TAL 123.456.789-00'), dm = dec(base(), [L('2027-01-19', 70, masc)])[0];
  diverge('OF-R2-04', `a mesma descrição como a função a entrega ("${masc}"): a tabela diz fila (pessoa) sempre`, 'fila (pessoa)', `fila (${dm.m})`);
  const fm = roda(base(), [L('2027-01-19', 70, masc)]), gm = responder(fm, fm.of.fila[0].id, { tipo: 'grupo', g: 'lazer' }, { today: HOJE, agora: 9910 }).estado;
  diverge('OF-R2-04', 'respondida "Lazer": a tabela diz que nome de pessoa nunca vira regra', 'nenhuma regra nova', Object.hasOwn(gm.cfg.rules, 'fulano de tal') ? 'regra "fulano de tal" = lazer' : 'nenhuma regra nova');
  const seg = dec(gm, [L('2027-01-20', 250, masc)])[0];
  diverge('OF-R2-04', 'o pagamento seguinte à mesma pessoa, de 250,00: a tabela diz fila (pessoa)', 'fila (pessoa)', seg.destino === 'entra' ? `entra sozinho em ${seg.g}` : `fila (${seg.m})`);
  const lojaDoc = dec(base(), [L('2027-01-19', 70, maskDocs('MERCADO EXEMPLO 123.456.789-00'))])[0];
  diverge('OF-R2-04', 'loja já ensinada com documento mascarado na descrição: a tabela diz fila (pessoa) sempre', 'fila (pessoa)', lojaDoc.destino === 'entra' ? `entra sozinho em ${lojaDoc.g}` : `fila (${lojaDoc.m})`);
}
// ---- 15, 15b, 16
linha('15', 'D2: gasto com grupo ensinado: entra no grupo, marcado "do banco", na semana da compra');
{
  const r = L('2027-01-13', 64.2, 'MERCADO EXEMPLO'), f = roda(base(), [r]);
  igual('lançamento com o grupo e o id do banco', ['mercado', r.of], [f.entries[0]?.g, f.entries[0]?.of]);
  igual('cai na semana da compra (11 a 17/01): 745,16 − 64,20 = 680,96; a semana de hoje segue 745,16', [680.96, 745.16], [tela(f, '2027-01-13').free, tela(f).free]);
  igual('regra para grupo que não existe mais: não entra sozinho', 'fila', dec(base({ cfg: { rules: { 'mercado exemplo': 'grupo-apagado' } } }), [L('2027-01-13', 64.2, 'MERCADO EXEMPLO')])[0].destino);
}
linha('15b', 'D7: mesmo caso com a semana da compra fechada: fila (fechada) com o grupo; nenhum efeito até responder');
{
  const e = base({ cfg: { closes: { '2027-01-11': { to: 'zero', v: 745.16 } } } }), r = L('2027-01-13', 64.2, 'MERCADO EXEMPLO'), d = dec(e, [r])[0], f = roda(e, [r]), t = tela(f, '2027-01-13');
  igual('motivo e grupo já preenchido', ['fechada', 'mercado'], [d.m, d.sug.g]);
  igual('semana fechada segue 745,16; nada descontado', [745.16, 0, 0], [t.free, t.conferir, f.entries.length]);
}
linha('16', 'Qualquer outro gasto: fila (grupo) com o palpite; pesa como gasto; a resposta vira regra e resolve os iguais');
{
  const a = L('2027-01-19', 84.9, 'SHOW DE BOLA PNEUS'), b = L('2027-01-20', 30, 'SHOW DE BOLA PNEUS'), d = dec(base(), [a])[0], f = roda(base(), [a, b]), t = tela(f);
  igual('palpite por palavra não entra sozinho: fila, com "lazer" sugerido', ['fila', 'grupo', 'lazer'], [d.destino, d.m, d.sug.g]);
  igual('pesa como gasto: 745,16 − 84,90 − 30,00 = 630,26', [630.26, 114.9], [t.free, t.conferir]);
  const g = responder(f, a.of, { tipo: 'grupo', g: 'transporte' }, { today: HOJE, agora: 9950 }).estado;
  igual('uma resposta resolve os dois; regra aprendida; a tela segue em 630,26', [0, 2, 'transporte', 630.26], [g.of.fila.length, g.entries.length, g.cfg.rules['show de bola pneus'], tela(g).free]);
  igual('o seguinte igual entra sozinho', 'entra', dec(g, [L('2027-01-21', 12, 'SHOW DE BOLA PNEUS')])[0].destino);
}
// ---- D6: o exemplo do plano (não é linha da tabela; está logo abaixo dela)
linha('D6', 'Exemplo do parágrafo D6: valor da semana 700,00, gasto 310,00, reservado 120,00, fila 84,90 + 30,00 + 500,00 (conta minha)');
{
  // valor da semana 700,00 = livre do mês 3.100,00 × 7 / 31 → renda 5.000,00, fixas 1.900,00
  const e0 = base({ fixed: [{ id: 'f1', kind: 'conta', name: 'Aluguel', v: 1900, day: 5, first: '', paid: {} }], plan: [PL({ v: 120 })], entries: [{ id: 'g1', d: '2027-01-18', v: 310, g: 'casa', t: 'out' }] });
  const f = roda(e0, [L('2027-01-19', 84.9, 'LOJA SEM REGRA UM'), L('2027-01-19', 30, 'LOJA SEM REGRA DOIS'), L('2027-01-19', 500, 'PIX ENVIADO EXEMPLO', { meu: true, op: 'PIX' })]), t = tela(f);
  igual('valor da semana', 700, sem(f).allow);
  igual('Livre: 700 − 310 − 120 − 84,90 − 30,00 = 155,10, com 500,00 a conferir à parte', [155.1, 500], [t.free, t.fora]);
  igual('sem descontar nada: 270,00 (114,90 otimista)', [270, 114.9], [sem(f).free, t.conferir]);
  igual('descontando tudo: 270,00 − 614,90 = −344,90', -344.9, Math.round((sem(f).free - 614.9) * 100) / 100);
}
// ---- Anomalia D4 (os números do texto)
linha('D4', 'Anomalia, resolvida pela OF-R4: renda 3.000,00, fixa 1.200,00 paga a 1.260,00 em 20/01: a semana de 04/01 fica em 406,45');
{
  const e = base({ cfg: { income: [{ id: 'i1', name: 'Salário', v: 3000, day: 5 }] }, fixed: [{ id: 'f1', kind: 'conta', name: 'Aluguel', v: 1200, day: 20, first: '', paid: {} }] });
  const f = roda(e, [L('2027-01-20', 1260, 'ALUGUEL IMOBILIARIA EXEMPLO LTDA')]);
  igual('1.800 × 7 / 31 = 406,45 antes e depois (0,00 de diferença), na semana de 04/01, já passada', [406.45, 406.45, 0], [sem(e, '2027-01-04').allow, sem(f, '2027-01-04').allow, Math.round((sem(e, '2027-01-04').allow - sem(f, '2027-01-04').allow) * 100) / 100]);
  const fechada = { ...e, cfg: { ...e.cfg, closes: { '2027-01-04': { to: 'zero', v: 406.45 } } } }, f2 = roda(fechada, [L('2027-01-20', 1260, 'ALUGUEL IMOBILIARIA EXEMPLO LTDA')]);
  igual('na semana de hoje: 406,45 − 60,00 × 7 / 14 = 376,45', 376.45, sem(f).allow);
  igual('com a semana de 04/01 FECHADA o banco marca sozinho e ela segue 406,45', ['fixa', 406.45], [dec(fechada, [L('2027-01-20', 1260, 'ALUGUEL IMOBILIARIA EXEMPLO LTDA')])[0].destino, sem(f2, '2027-01-04').allow]);
}

// ---- saída
const fmt = (v) => JSON.stringify(v);
let ruins = 0, achados = new Map();
for (const l of linhas) {
  const erro = l.itens.filter((i) => !i.ok && !i.achado), div = l.itens.filter((i) => !i.ok && i.achado);
  ruins += erro.length; for (const d of div) achados.set(d.achado, (achados.get(d.achado) || 0) + 1);
  console.log(`${erro.length ? 'NÃO BATE' : div.length ? 'bate, com divergência no texto' : 'bate'}  linha ${l.id}: ${l.nome}`);
  for (const i of l.itens) console.log(`    ${i.ok ? 'ok ' : i.achado ? `${i.achado} ` : 'ERRO '} ${i.oque}${i.ok ? `  → ${fmt(i.obtido)}` : `  | a tabela (ou a minha conta): ${fmt(i.esperado)} | o código: ${fmt(i.obtido)}`}`);
}
const tabela = linhas.filter((l) => !['D6', 'D4'].includes(l.id));
console.log(`\nrefiz ${tabela.length} de 25 linhas da tabela, mais o exemplo do D6 e a anomalia D4; ${linhas.reduce((a, l) => a + l.itens.length, 0)} conferências`);
console.log(`contas que não bateram com a minha: ${ruins}; trechos em que a tabela diz uma coisa e o código faz outra: ${[...achados.keys()].join(', ') || 'nenhum'}`);
process.exit(ruins ? 1 : achados.size ? 2 : 0);
