// Dois meses FICTÍCIOS de banco (janeiro e fevereiro de 2027) para medir a automação do Open Finance e para o ?demo.
// Nada aqui é de ninguém: nomes, lojas, valores e ids foram inventados. Usado por scripts/medir-of.mjs e por of.test.js.
//
// O conjunto imita uma pessoa com uma conta, uma poupança e um cartão ligados: salário, cinco fixas, uma compra
// parcelada, mercado, padaria, transporte por app, PIX a pessoas, transferência entre contas próprias, estorno, pagamento
// de fatura, rendimento, uma compra pendente que muda de valor, uma compra que chega depois de a semana fechar e os
// casos de dúvida que a equipe levantou (posto de R$ 50 dois dias depois de um almoço de R$ 50 lançado à mão).
// No primeiro dia o Real não sabe NADA: nenhuma regra ensinada. É o pior caso, de propósito.
import { addDays, mkey, closeWeek, DEFAULT_GROUPS } from './logic.js';
import { ruleKey } from './extrato.js';
import { conferirResposta, receber, pedido, pergunta, responder } from './of.js';

export const CONTA = 'aaaaaaaaaaa1', POUPANCA = 'aaaaaaaaaaa2', CARTAO = 'bbbbbbbbbbb1', CONEXAO = 'cccccccccccc';
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** O estado antes de ligar o banco: renda, fixas, uma parcela, dois planejados e três lançamentos feitos à mão. */
export function estadoInicial() {
  return {
    cfg: { income: [{ id: 'i1', name: 'Salário', v: 5200, day: 5 }], groups: DEFAULT_GROUPS.map((g) => ({ ...g })), rules: {}, fixAlias: {}, ws: 1, closes: {}, market: 400 },
    fixed: [
      { id: 'f1', kind: 'conta', name: 'Aluguel', v: 1500, day: 5, first: '', paid: {} },
      { id: 'f2', kind: 'conta', name: 'Luz', v: 180, day: 12, first: '', paid: {} },
      { id: 'f3', kind: 'conta', name: 'Internet', v: 120, day: 15, first: '', paid: {} },
      { id: 'f4', kind: 'assinatura', name: 'Academia', v: 110, day: 10, first: '', paid: {} },
      { id: 'f5', kind: 'assinatura', name: 'Música', v: 22, day: 8, first: '', paid: {} },
      { id: 'f6', kind: 'parcela', name: 'Notebook', v: 310, n: 10, first: '2026-10', day: 15, paid: {} },
    ],
    goals: [],
    plan: [
      { id: 'p1', src: 'manga', ref: '2027-01-09', name: 'Ida ao mercado', d: '2027-01-09', v: 400, g: 'mercado' },
      { id: 'p2', src: 'manga', ref: '2027-02-06', name: 'Ida ao mercado', d: '2027-02-06', v: 400, g: 'mercado' },
      { id: 'p3', src: 'livre', name: 'Presente de aniversário', d: '2027-02-20', v: 150, g: 'compras' },
    ],
    entries: [
      { id: 'm1', d: '2027-01-07', v: 61.89, g: 'saude', n: 'Farmácia', t: 'out' },
      { id: 'm2', d: '2027-01-14', v: 50, g: 'comida', n: 'Almoço (dinheiro)', t: 'out' },
      { id: 'm3', d: '2027-02-03', v: 38.5, g: 'comida', n: 'Jantar', t: 'out' },
    ],
    of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} },
  };
}

/* Cada linha: [dia do mês, valor, sentido, descrição, extra]. `ref` padrão: conta para o que não é compra, cartão para compra. */
const C = { ref: CARTAO }, P = { ref: POUPANCA };
const MES = (ym, n) => {
  const d = (dia) => `${ym}-${String(dia).padStart(2, '0')}`, jan = ym === '2027-01';
  const l = [
    [5, 5200, 'in', 'PAGTO SALARIO EMPRESA EXEMPLO LTDA', { op: 'FOLHA_PAGAMENTO' }],
    [5, 1500, 'out', 'ALUGUEL IMOBILIARIA EXEMPLO LTDA', { op: 'BOLETO' }],
    [12, jan ? 187.4 : 236.4, 'out', 'DEB AUT ENEL DISTRIBUICAO EXEMPLO', {}],
    [15, 120, 'out', 'VIVO FIBRA INTERNET', { op: 'BOLETO' }],
    [10, 110, 'out', 'ACADEMIA EXEMPLO', C],
    [8, 22, 'out', 'MUSICA STREAM EXEMPLO', C],
    [15, 310, 'out', 'LOJA NOTEBOOK EXEMPLO', { ...C, parc: { n: jan ? 4 : 5, de: 10 } }],
    [6, 800, 'out', 'PIX ENVIADO MESMA TITULARIDADE', { op: 'PIX', meu: true }],
    [6, 800, 'in', 'PIX RECEBIDO MESMA TITULARIDADE', { ...P, op: 'PIX', meu: true }],
    [20, 500, 'out', 'TED CORRETORA EXEMPLO MESMA TITULARIDADE', { op: 'TED', meu: true }],
    [9, 80, 'out', 'PIX ENVIADO FULANO DE TAL', { op: 'PIX' }],
    [23, 45, 'out', 'PIX ENVIADO BELTRANA EXEMPLO', { op: 'PIX' }],
    [25, 200, 'in', 'PIX RECEBIDO CICLANO EXEMPLO', { op: 'PIX' }],
    [10, jan ? 1830.55 : 2104.1, 'out', 'PAGAMENTO FATURA CARTAO EXEMPLO', {}],
    [11, jan ? 1830.55 : 2104.1, 'in', 'PAGAMENTO RECEBIDO', { ...C, op: 'PAGAMENTO_FATURA' }],
    [28, jan ? 3.21 : 3.4, 'in', 'RENDIMENTO POUPANCA', { ...P, op: 'RENDIMENTO_APLIC_FINANCEIRA' }],
    [18, 95, 'out', 'BOLETO CONDOMINIO EXEMPLO', { op: 'BOLETO' }],
    [17, 100, 'out', 'SAQUE 24H EXEMPLO', { op: 'SAQUE' }],
    [jan ? 9 : 6, jan ? 412.3 : 395.75, 'out', 'MERCADO EXEMPLO LTDA', C],
    [16, 87.2, 'out', 'MERCADO EXEMPLO LTDA', C], [23, 64.05, 'out', 'MERCADO EXEMPLO LTDA', C], [27, 132.9, 'out', 'MERCADO EXEMPLO LTDA', C],
    ...[3, 8, 13, 18, 22, 26].map((dia, i) => [dia, [12.5, 9.8, 15, 11.2, 8.9, 14.3][i], 'out', 'PADARIA EXEMPLO', C]),
    ...[4, 7, 11, 14, 19, 21, 25, 27].map((dia, i) => [dia, [18.9, 23.4, 15.7, 31.2, 19.9, 27.5, 16.4, 22.1][i], 'out', 'APP TRANSPORTE EXEMPLO', C]),
    ...[2, 12, 20, 24].map((dia, i) => [dia, [72, 54.9, 118.4, 63.5][i], 'out', 'RESTAURANTE EXEMPLO', C]),
    [jan ? 7 : 9, jan ? 61.89 : 34.2, 'out', 'FARMACIA EXEMPLO', C], [21, 27.9, 'out', 'FARMACIA EXEMPLO', C],
    [jan ? 16 : 13, 50, 'out', 'POSTO EXEMPLO', C], [26, 180, 'out', 'POSTO EXEMPLO', C],
    [19, 39.9, 'out', 'STREAM VIDEO EXEMPLO', C],
    [22, 150, 'out', 'LOJA MOVEIS EXEMPLO', { ...C, parc: { n: jan ? 1 : 2, de: 3 } }],
  ];
  if (jan) l.push(
    [13, 239.9, 'out', 'LOJA EXEMPLO ONLINE', C], [17, 239.9, 'in', 'ESTORNO LOJA EXEMPLO ONLINE', { ...C, op: 'ESTORNO' }],
    [28, 88, 'out', 'RESTAURANTE EXEMPLO', { ...C, st: 'pend', muda: { v: 96.8, chega: '2027-02-02' } }], // gorjeta: o banco confirma com outro valor
    [30, 64, 'out', '<b>BAR</b> <img src=x onerror=alert(1)> EXEMPLO', C], // descrição com HTML: é texto, e segue texto até a tela
  );
  else l.push(
    [5, 5380, 'in', 'PAGTO SALARIO EMPRESA EXEMPLO LTDA', { op: 'FOLHA_PAGAMENTO', chega: '2027-02-27' }], // segunda entrada do mesmo pagador no mês (décimo terceiro, acerto)
    [3, 38.5, 'out', 'RESTAURANTE EXEMPLO', C], // é o jantar lançado à mão no mesmo dia
    [6, 13.6, 'out', 'PADARIA EXEMPLO', { ...C, chega: '2027-02-10' }], // grupo já ensinado, mas chega depois de a semana de 01 a 07/02 fechar
    [16, 57.3, 'out', 'PETSHOP EXEMPLO', C],
    [14, 89.9, 'out', 'LIVRARIA EXEMPLO', C], [20, 149.9, 'out', 'LOJA PRESENTES EXEMPLO', C],
    [24, 310, 'out', 'TED ENVIADA SICRANO DE TAL', { op: 'TED' }],
  );
  return l.map(([dia, v, t, desc, x = {}]) => ({ d: d(Math.min(dia, n)), v, t, desc, ref: x.ref || CONTA, st: x.st || 'ok', op: x.op || '', parc: x.parc || null, meu: !!x.meu, amb: false, chega: x.chega || null, muda: x.muda || null }));
};

/** Todas as transações fictícias dos dois meses, com id fixo e o dia em que o banco as entrega (`chega`: um dia depois, por padrão). */
export function transacoes() {
  return [...MES('2027-01', 31), ...MES('2027-02', 28)].map((t, i) => ({ ...t, id: uuid(i + 1), chega: t.chega || addDays(t.d, 1) }));
}

const tipoDe = (ref) => (ref === CARTAO ? 'cartao' : 'conta');
const item = (t) => ({ id: t.id, d: t.d, v: t.v, t: t.t, desc: t.desc, st: t.st, op: t.op, parc: t.parc, meu: t.meu, amb: t.amb });
/**
 * A resposta que a função `pluggy` daria na busca do dia `ate`, com o que chegou depois de `de` (formato do contrato).
 * `rever`: ids que o app pediu para conferir de novo; a compra pendente volta confirmada, com o valor novo.
 */
export function respostaDoBanco(de, ate, rever = []) {
  const txs = transacoes(), novas = txs.filter((t) => t.chega > de && t.chega <= ate);
  const contas = [CONTA, POUPANCA, CARTAO].map((ref) => ({ ref, con: CONEXAO, tipo: tipoDe(ref), itens: novas.filter((t) => t.ref === ref).map(item), fora: 0, mais: false, cont: null, desde: `${ate}T09:00:00.000Z`, lida: true }));
  const revistos = txs.filter((t) => rever.includes(t.id)).map((t) => ({ ...item(t), ...(t.muda && ate >= t.muda.chega ? { v: t.muda.v, st: 'ok' } : {}), ref: t.ref }));
  return {
    contas, revistos, sumiram: [], reverCompleto: true, chaveGeradaEm: '2026-12-22',
    conexoes: [{ con: CONEXAO, banco: 'Banco Exemplo', situacao: 'ok', motivo: '', bancoAtualizouEm: `${ate}T09:00:00.000Z`, consentimentoVence: null, contas: [CONTA, POUPANCA, CARTAO].map((ref) => ({ ref, tipo: tipoDe(ref) })) }],
  };
}

/* O roteiro de respostas do dono: fixo, por descrição. É o que uma pessoa responderia; o medidor não inventa nada. */
const GRUPO = {
  'mercado exemplo ltda': 'mercado', 'padaria exemplo': 'mercado', 'app transporte exemplo': 'transporte', 'restaurante exemplo': 'comida', 'farmacia exemplo': 'saude', 'posto exemplo': 'transporte',
  'stream video exemplo': 'lazer', 'loja moveis exemplo': 'casa', 'loja exemplo online': 'compras', 'boleto condominio exemplo': 'casa', 'saque h exemplo': 'outros', 'petshop exemplo': 'outros',
  'livraria exemplo': 'lazer', 'loja presentes exemplo': 'compras', 'pix enviado fulano de tal': 'outros', 'pix enviado beltrana exemplo': 'lazer', 'ted enviada sicrano de tal': 'casa', 'loja notebook exemplo': 'compras',
};
/**
 * A resposta do dono para a pergunta `q` ({ item, m, sug }, ver `pergunta` em of.js). Sempre a mesma para a mesma
 * dúvida. Devolve o objeto que `responder` espera.
 */
export function respostaDoDono(q) {
  const { item: f, m, sug } = q, k = ruleKey(f.n), g = GRUPO[k] || 'outros', ym = mkey(f.d);
  if (m === 'mudou') return { tipo: 'atualizar' };
  if (m === 'sumiu') return { tipo: 'apagar' };
  if (m === 'dup') return f.n.startsWith('POSTO') ? { tipo: 'outro' } : { tipo: 'mesmo', entry: sug.entries[0] }; // o posto de R$ 50 não é o almoço de R$ 50
  if (m === 'meu') return { tipo: 'nao', k: 'tr' };
  if (m === 'fatura') return { tipo: 'nao', k: 'fa' };
  if (m === 'fixa_valor' || m === 'fixa_fechada') return { tipo: 'fixa', id: sug.id, ym: sug.ym };
  if (m === 'fixa_qual') return GRUPO[k] ? { tipo: 'grupo', g } : { tipo: 'fixa', id: sug.fixas[0].id, ym: sug.fixas[0].ym }; // a corrida de R$ 23,40 não é a Música de R$ 22 (RAFA-11)
  if (m === 'plano_valor') return { tipo: 'plano', plan: sug.plan, g: sug.g };
  if (m === 'plano_qual') return { tipo: 'plano', plan: sug.planos[0], g: sug.g };
  if (m === 'estorno') return sug.entries?.length ? { tipo: 'estorno', entry: sug.entries[0] } : { tipo: 'renda', modo: 'ignorar' };
  if (m === 'renda_valor') return { tipo: 'renda', inc: sug.inc, modo: 'extra' };
  if (m === 'entrada') return /SALARIO/.test(f.n) && !sug.repetida ? { tipo: 'renda', inc: 'i1', modo: 'confirmar' } : { tipo: 'renda', modo: 'extra' };
  if (f.t === 'in') return { tipo: 'renda', modo: 'extra' };
  if (k === 'deb aut enel distribuicao exemplo') return { tipo: 'fixa', id: 'f2', ym }; // "é a Luz": ensina o apelido
  if (m === 'grupo' && sug.plan) return { tipo: 'plano', plan: sug.plan, g }; // o app sugeriu o planejado da semana com esse valor
  return { tipo: 'grupo', g };
}

/** Os dias em que o app busca o banco no roteiro: todo dia, de 02/01 a 01/03/2027 (o app abre uma vez por dia). */
export function diasDeBusca() {
  const out = [];
  for (let d = '2027-01-02'; d <= '2027-03-01'; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Onde uma transação está agora: 'entrou', 'plano', 'casou', 'fixa', 'renda', 'nao' (não é gasto), 'estorno', 'fila', 'espera' ou ''. */
export function ondeEsta(e, id) {
  const x = (e.entries || []).find((y) => y.of === id);
  if (x) return x.ofm ? 'casou' : x.plan ? 'plano' : 'entrou';
  const v = e.of.visto[id];
  if (v) return v.k === 'fx' ? 'fixa' : v.k === 'sal' ? 'renda' : v.k === 'es' || v.k === 'ec' ? 'estorno' : 'nao';
  if (e.of.fila.some((f) => f.id === id)) return 'fila';
  return Object.hasOwn(e.of.esp, id) ? 'espera' : '';
}

/**
 * Roda os dois meses: a cada dia o app recebe o que o banco tem, lança o que é certo e o dono responde a fila
 * pelo roteiro (respostaDoDono). O que cada resposta ensina vale dali em diante: é por isso que fevereiro pergunta menos.
 * A semana de 01 a 07/02 é fechada em 08/02 ("levar para a próxima"), para o caso da compra que chega atrasada.
 * Devolve { estado, meses: { 'AAAA-MM': { recebidos, sozinho, perguntas, respostas, resolvidosPorOutraResposta,
 * porDestino, porMotivo, centavos } }, recusados }. O mês de uma transação é o da data dela.
 */
export function simular() {
  let e = estadoInicial(), de = '2026-12-31', recusados = 0;
  const meses = {}, primeiro = new Map(), mes = (ym) => (meses[ym] ||= { recebidos: 0, sozinho: 0, perguntas: 0, respostas: 0, resolvidosPorOutraResposta: 0, porDestino: {}, porMotivo: {}, centavos: { recebido: 0, sozinho: 0, fila: 0 } });
  const txs = new Map(transacoes().map((t) => [t.id, t]));
  for (const dia of diasDeBusca()) {
    const ped = pedido(e, { today: dia });
    const conf = conferirResposta(respostaDoBanco(de, dia, ped.rever), { today: dia });
    recusados += conf.fora.length;
    e = receber(e, conf, { today: dia, agora: Date.parse(`${dia}T12:00:00Z`) }).estado;
    for (const c of conf.contas) for (const it of c.itens) {
      if (primeiro.has(it.id)) continue;
      const onde = ondeEsta(e, it.id), m = mes(mkey(it.d)), cent = Math.round(it.v * 100);
      primeiro.set(it.id, onde); m.recebidos++; m.centavos.recebido += cent;
      if (onde === 'fila') { m.perguntas++; m.centavos.fila += cent; const mot = e.of.fila.find((f) => f.id === it.id).m; m.porMotivo[mot] = (m.porMotivo[mot] || 0) + 1; }
      else { m.sozinho++; m.centavos.sozinho += cent; m.porDestino[onde] = (m.porDestino[onde] || 0) + 1; }
    }
    // O dono responde a fila, da pergunta mais antiga para a mais nova. Cada resposta pode resolver outras iguais.
    for (let guarda = 0; e.of.fila.length && guarda < 500; guarda++) {
      const f = [...e.of.fila].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.id < b.id ? -1 : 1))[0], antes = new Set(e.of.fila.map((x) => x.id));
      const r = responder(e, f.id, respostaDoDono(pergunta(e, f.id, { today: dia })), { today: dia, agora: Date.parse(`${dia}T18:00:00Z`) });
      if (!r) throw new Error(`o roteiro não soube responder: ${f.m} ${f.n}`);
      e = r.estado; mes(mkey(f.d)).respostas++;
      const depois = new Set(e.of.fila.map((x) => x.id));
      for (const id of antes) if (id !== f.id && !depois.has(id)) mes(mkey((txs.get(id) || f).d)).resolvidosPorOutraResposta++;
    }
    // Segunda, 08/02: depois de ver o que chegou e responder, o dono fecha a semana anterior ("levar para a próxima").
    if (dia === '2027-02-08') { const c = closeWeek({ cfg: e.cfg, fixed: e.fixed, goals: e.goals, plan: e.plan, entries: e.entries }, '2027-02-01', { to: 'next', today: dia }); if (c) e = { ...e, cfg: { ...e.cfg, closes: c.closes } }; }
    de = dia;
  }
  return { estado: e, meses, recusados };
}
