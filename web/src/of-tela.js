// Open Finance na tela: o que a tela mostra e é conta, ordem ou escolha de texto, em função pura (testado em
// of-tela.test.js). A regra de "entra sozinho x fila" continua em of.js; aqui só se lê o resultado dela.
// Também mora aqui o banco FICTÍCIO da demonstração (?demo&banco): nomes, lojas, valores e ids inventados.
import { r2, mkey, addDays, addMonths, dayDiff, isDate, weekStart, weekDays, weekAllow, payFixed, paidFrom, pad, fixedIn, normalIn, holds, dueDate, installmentNo } from './logic.js';
import { ruleKey, personTransfer } from './extrato.js';

const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);

/* ---------- a semana ---------- */

/**
 * O livre da semana com a fila do banco (decisão D6 do plano): só o gasto certo que espera o grupo é descontado
 * (`conferir`); o que ainda pode não ser gasto fica numa linha à parte (`fora`) e não mexe no livre.
 * Em "só observar" nada é descontado: `aprovar` é o que o Real lançaria e espera a aprovação, fora da conta.
 * w: resultado de weekInfo; fq: resultado de filaNaSemana. Devolve { free, perDay, conferir, fora, aprovar, n }.
 */
export function livreComFila(w, fq) {
  const conferir = r2(fq?.conferir || 0), fora = r2(fq?.fora || 0), aprovar = r2(fq?.aprovar || 0), free = r2(w.free - conferir);
  return { free, conferir, fora, aprovar, n: fq?.n || 0, perDay: w.daysLeft ? r2(free / w.daysLeft) : 0 };
}

/**
 * "Ainda vai cair neste mês": fixas e parcelas do mês que não estão pagas, mais os planejados que ainda seguram
 * dinheiro de hoje até o fim do mês. Não usa saldo nem dado do banco. Devolve { v, n }.
 */
export function aindaVaiCair({ fixed = [], plan = [] }, today) {
  if (!isDate(today)) return { v: 0, n: 0 };
  const ym = mkey(today); let v = 0, n = 0;
  for (const f of fixed) { const x = fixedIn(f, ym); if (x > 0 && !f.paid?.[ym]) { v += x; n++; } }
  for (const p of plan) if (holds(p) && isDate(p.d) && p.d >= today && mkey(p.d) === ym) { v += p.v; n++; }
  return { v: r2(v), n };
}

/**
 * O aviso de antes de fechar a semana (decisão 7 da Claudia, ordem OF-R6): o que veio do banco com data dentro da
 * semana e ainda espera o dono (pergunta, ou aprovação do primeiro lote em "só observar"). O valor do
 * fechamento já desconta o que é gasto certo (ctx.conferir); a resposta ainda pode mudá-lo. Devolve { n, nSai, sai, nEntra, entra }: quantos são e quanto somam as saídas e as entradas (em
 * centavos inteiros na soma, para não sobrar meio centavo). Não altera nada.
 */
export function filaAoFechar(of, start, end) {
  let nSai = 0, sai = 0, nEntra = 0, entra = 0;
  for (const f of (isObj(of) && Array.isArray(of.fila) ? of.fila : [])) {
    if (!isObj(f) || !isDate(f.d) || !(f.d >= start && f.d <= end) || !(typeof f.v === 'number' && Number.isFinite(f.v))) continue;
    const c = Math.round(Math.abs(f.v) * 100);
    if (f.t === 'in') { nEntra++; entra += c; } else { nSai++; sai += c; }
  }
  return { n: nSai + nEntra, nSai, sai: sai / 100, nEntra, entra: entra / 100 };
}
/**
 * A frase do aviso: "Há N para conferir desta semana, somando R$ X." `brl` é o formatador de dinheiro da tela.
 * Com entradas, diz as duas somas separadas (entrada não é gasto e não se soma com saída). Vazio se não há nada.
 */
export function fraseAoFechar(a, brl) {
  if (!a?.n) return '';
  const soma = a.nSai && a.nEntra ? `${brl(a.sai)} em saídas e ${brl(a.entra)} em entradas` : a.nEntra ? `${brl(a.entra)} em entradas` : brl(a.sai);
  return a.n === 1 ? `Há 1 lançamento do banco desta semana para conferir, de ${soma}.` : `Há ${a.n} lançamentos do banco desta semana para conferir, somando ${soma}.`;
}

/** Quanto a fixa paga neste mês ficou acima (positivo) ou abaixo (negativo) do valor normal dela; 0 se igual ou sem valor pago. */
export function difPago(f, ym) {
  const pv = isObj(f?.pv) && Object.hasOwn(f.pv, ym) ? f.pv[ym] : null;
  return typeof pv === 'number' && Number.isFinite(pv) && f.kind !== 'parcela' && Math.abs(pv - normalIn(f, ym)) >= 0.005 ? r2(pv - normalIn(f, ym)) : 0;
}

/**
 * O efeito, no valor da semana, de marcar a fixa `id` como paga em `ym` com o valor `v` do banco (pagamento do dia `d`),
 * quando o mês já não tem semana aberta e o dono é quem decide (pergunta `fixa_fechada`): { k, de, para }, onde `k` é o
 * começo da primeira semana que muda. A conta é a mesma de `responder` (of.js): a diferença cai da semana do pagamento
 * (ou da última semana do mês, se ele foi pago depois) até o fim do mês. Devolve null se nada muda. Não altera nada.
 */
export function semanaQueMuda(ctx, { id, ym, v, d }, today) {
  const ws = ctx?.cfg?.ws ?? 1, depois = payFixed(ctx.fixed || [], [{ id, ym, d, v, from: d }]), f = depois.find((x) => x.id === id);
  if (!f || !isDate(d)) return null;
  const k = weekStart(`${ym}-${pad(paidFrom(f, ym, ws))}`, ws), dias = weekDays(k, ws), now = isDate(today) ? mkey(today) : undefined;
  const de = weekAllow(ctx, dias, now), para = weekAllow({ ...ctx, fixed: depois }, dias, now);
  return de === para ? null : { k, de, para };
}

/* ---------- a fila ---------- */

// Dúvidas em que a resposta "é do grupo X" vira regra e resolve as outras iguais de uma vez.
const ENSINA = ['grupo', 'parcela', 'parcelar'];
const chaveDe = (f) => (f.t === 'out' && ENSINA.includes(f.m) && !f.fx && !personTransfer(f.n || '') ? ruleKey(f.n || '') : '');

/**
 * A ordem das perguntas: dúvidas iguais (mesma descrição, mesma pergunta de grupo) viram UMA pergunta; primeiro a que
 * resolve mais lançamentos, depois a mais antiga. O que o Real faria sozinho e espera aprovação (`auto`) não é pergunta.
 * Devolve [{ id, iguais, ids }]: `id` é o item que representa o grupo (o mais antigo), `iguais` quantos outros vão junto.
 */
export function ordemFila(of) {
  const grupos = new Map();
  for (const f of of?.fila || []) {
    if (!f || f.m === 'auto') continue;
    const k = chaveDe(f), chave = k ? `g|${k}` : `i|${f.id}`;
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(f);
  }
  const antes = (a, b) => (a.d !== b.d ? (a.d < b.d ? -1 : 1) : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return [...grupos.values()].map((l) => l.sort(antes)).sort((a, b) => b.length - a.length || antes(a[0], b[0])).map((l) => ({ id: l[0].id, iguais: l.length - 1, ids: l.map((f) => f.id) }));
}

/** O que o Real faria sozinho e espera a aprovação do primeiro lote: { n, gasto, por: { entra, casa, fixa, plano, renda, visto, estorno } }. */
export function resumoAuto(of) {
  const por = { entra: 0, casa: 0, fixa: 0, plano: 0, renda: 0, visto: 0, estorno: 0 }; let n = 0, gasto = 0;
  for (const f of of?.fila || []) {
    if (f?.m !== 'auto') continue;
    n++; if (Object.hasOwn(por, f.a)) por[f.a]++;
    if ((f.a === 'entra' || f.a === 'plano') && f.t === 'out') gasto += f.v;
  }
  return { n, gasto: r2(gasto), por };
}

/** Até cinco lançamentos para o dono conferir a data com o app do banco: os mais recentes, de dias diferentes quando der. */
export function cincoDatas(of) {
  const l = [...(of?.fila || [])].filter((f) => f && isDate(f.d)).sort((a, b) => (a.d !== b.d ? (a.d < b.d ? 1 : -1) : a.id < b.id ? -1 : 1));
  const out = [], dias = new Set();
  for (const f of l) { if (out.length < 5 && !dias.has(f.d)) { out.push(f); dias.add(f.d); } }
  for (const f of l) { if (out.length < 5 && !out.includes(f)) out.push(f); }
  return out.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
}

/* ---------- a situação dos bancos ---------- */

/** A hora mais antiga entre as conexões que estão em dia: até quando o banco está "em dia". null se nenhuma informa. */
export function emDiaAte(conexoes) {
  const l = (conexoes || []).filter((c) => (c.situacao === 'ok' || c.situacao === 'atualizando') && c.bancoAtualizouEm).map((c) => c.bancoAtualizouEm).sort();
  return l[0] || null;
}
/** Conexões que pedem ação do dono: [{ con, banco, tipo, desde }], tipo = 'venceu' | 'revogado' | 'reconectar' | 'sumiu' | 'atrasado' | 'semdado'. */
export function problemas(conexoes) {
  const out = [];
  for (const c of conexoes || []) {
    const tipo = c.situacao === 'reconectar' ? (c.motivo === 'venceu' || c.motivo === 'revogado' ? c.motivo : 'reconectar') : ['sumiu', 'atrasado', 'semdado'].includes(c.situacao) ? c.situacao : '';
    if (tipo) out.push({ con: c.con, banco: c.banco, tipo, desde: c.bancoAtualizouEm || null });
  }
  return out;
}
/**
 * O segundo toque de um toque duplo (achado A3): o conteúdo da folha mudou debaixo do dedo (a pergunta seguinte da
 * fila) e o segundo toque cairia no botão que apareceu no mesmo lugar, respondendo o que o dono não leu.
 * g: { t, x, y } de quando a folha mudou por um toque; devolve true se o toque em (x, y) no instante `agora` deve ser
 * ignorado: menos de 500 ms depois e a menos de 30 px (as mesmas medidas da guarda de quando a folha fecha).
 */
export const toqueRepetido = (g, x, y, agora) => !!g && agora - g.t >= 0 && agora - g.t < 500 && Math.hypot(x - g.x, y - g.y) < 30;

/**
 * O aviso de lançamento do banco recusado pelo validador (cosmético 4 do QA): é gasto que não entra, então o dono
 * precisa saber qual. `lista`: os recusados ({ d?, v?, aprox?, dir? }); `fmt`: { dia(AAAA-MM-DD), brl(n) } da tela.
 * Diz a data e o valor dos que têm os dois (até 3) e quantos ficaram sem; nunca a descrição.
 */
export function avisoRecusados(lista, fmt) {
  const n = lista.length; if (!n) return '';
  const com = lista.filter((x) => x.d && x.v), um = (x) => `${fmt.dia(x.d)}, ${x.dir === 'in' ? 'entrada de ' : ''}${x.aprox ? 'cerca de ' : ''}${fmt.brl(x.v)}`;
  const quais = com.length ? `: ${com.slice(0, 3).map(um).join('; ')}${com.length > 3 ? ` e mais ${com.length - 3}` : ''}${n > com.length ? ` (${n - com.length} sem data ou valor legível)` : ''}` : '';
  return `${n === 1 ? '1 lançamento do banco veio' : `${n} lançamentos do banco vieram`} fora do formato e não ${n === 1 ? 'entrou' : 'entraram'}${quais}. Confira no app do banco e lance à mão.`;
}

const NAO_LIDO = {
  venceu: 'a autorização venceu. Renove a conexão no Meu Pluggy; o consentimento é refeito no app do banco',
  revogado: 'o acesso foi revogado no banco. Refaça a conexão no Meu Pluggy',
  reconectar: 'o banco pede uma nova entrada. Refaça a conexão no Meu Pluggy',
  sumiu: 'a conexão não existe mais na Pluggy. Confira o segredo PLUGGY_ITEM_IDS no Supabase',
};
/**
 * O aviso de "Buscar agora" (achado A1): nunca diz "nada novo" quando o banco não foi lido.
 * r: { recebidos, sozinho, fila (contagens da busca), obs (só observando), contas (quantas contas a função listou),
 * lidas (quantas ela leu de verdade), problemas (resultado de `problemas`) }. Devolve o texto (sem nada vindo de fora).
 */
export function avisoBusca(r) {
  const n = (k, um, mais) => `${r[k]} ${r[k] === 1 ? um : mais}`, prob = (r.problemas || [])[0], naoLidas = Math.max(0, (r.contas || 0) - (r.lidas || 0));
  if (!r.lidas) {
    const porque = prob && NAO_LIDO[prob.tipo];
    return porque ? `O banco não foi lido: ${porque}. Enquanto isso, lance à mão ou importe o arquivo.` : 'O banco não foi lido: a Pluggy não entregou nenhuma conta agora. Veja a situação em Bancos.';
  }
  const resto = naoLidas ? ` ${naoLidas === 1 ? '1 conta não foi lida' : `${naoLidas} contas não foram lidas`}: veja em Bancos.` : '';
  if (!r.recebidos) return `${naoLidas ? 'Nada novo nas contas lidas.' : 'Nada novo no banco.'}${resto}`;
  if (r.obs) return `${n('recebidos', 'lançamento chegou', 'lançamentos chegaram')} do banco. Nada entrou: o Real está só observando.${resto}`;
  return `${[r.sozinho ? n('sozinho', 'entrou sozinho', 'entraram sozinhos') : '', r.fila ? `${r.fila} para conferir` : ''].filter(Boolean).join('\u00a0· ') || 'Nada novo no banco.'}${resto}`;
}

/** Prazo da chave da Pluggy pela documentação (180 dias desde a geração; não confirmado para o acesso pessoal). */
export const CHAVE_DIAS = 180;
/** Pela mesma página (lida em 22/12/2026): segredo gerado ANTES de 24/11/2026 vence em 24/11/2027, e não em 180 dias. */
export const CHAVE_CORTE = '2026-11-24', CHAVE_ANTIGA_VENCE = '2027-11-24';
/**
 * Quando a chave vence e quantos dias faltam: { em, dias, avisar, antiga } (avisar: faltam 30 dias ou menos; antiga: vale
 * a regra das chaves geradas antes de 24/11/2026), ou null sem a data.
 */
export function chaveVence(geradaEm, today, opts = {}) {
  if (!isDate(geradaEm) || !isDate(today)) return null;
  // semCorte: só a demonstração usa (as datas dela são fictícias e andam com o dia de hoje).
  const antiga = geradaEm < CHAVE_CORTE && !opts.semCorte, em = antiga ? CHAVE_ANTIGA_VENCE : addDays(geradaEm, CHAVE_DIAS), dias = dayDiff(today, em);
  return { em, dias, avisar: dias <= 30, antiga };
}

/* ---------- erros da função: só código nosso e nome de segredo conhecido chegam à tela ---------- */

export const SEGREDOS = ['API_KEY_PLUGGY', 'PLUGGY_CLIENT_ID', 'PLUGGY_ITEM_IDS', 'REAL_DONO_ID', 'REAL_ORIGEM', 'PLUGGY_CHAVE_DESDE'];
const DOC = 'O passo a passo está no arquivo OPEN-FINANCE.md do projeto, seção 10.';
/** A frase de cada erro do contrato (OPEN-FINANCE.md, seção 3), mais três que são do caminho até a função. Fato, sem adjetivo. */
export const ERROS = {
  sem_sessao: 'A sessão venceu. Saia e entre de novo para o Real buscar o banco.',
  nao_e_o_dono: 'Esta conta não tem banco ligado: o servidor só atende a conta do dono.',
  pedido_invalido: 'O servidor recusou o pedido do Real. É um defeito do app, não seu: avise a equipe. Nada foi alterado.',
  metodo: 'O servidor recusou o pedido do Real. É um defeito do app, não seu: avise a equipe. Nada foi alterado.',
  rota: 'O servidor recusou o pedido do Real. É um defeito do app, não seu: avise a equipe. Nada foi alterado.',
  sessao_fora: 'Não foi possível confirmar a sua sessão agora. O Real tenta de novo depois.',
  chave_do_projeto: `O servidor não conseguiu conferir a sua sessão: o Supabase recusou a chave pública do projeto. Sair e entrar de novo não resolve. ${DOC}`,
  nao_configurado: `Falta configurar o servidor. ${DOC}`,
  chave_recusada: 'A Pluggy recusou a chave. Confira no Supabase se API_KEY_PLUGGY tem o Client Secret e PLUGGY_CLIENT_ID o Client ID, os dois do mesmo acesso.',
  chave_vencida: 'A chave da Pluggy venceu. Gere outra no Pluggy Passport e troque o segredo API_KEY_PLUGGY no Supabase.',
  acesso_desligado: 'O acesso via API está desligado no Pluggy Passport. O Real segue com o lançamento à mão e o arquivo do banco.',
  ip_recusado: 'A Pluggy recusou o endereço do servidor. Tire a restrição de IP no Pluggy Passport.',
  pluggy_fora: 'Não foi possível falar com o banco agora. O Real tenta de novo depois; lançar à mão e importar o arquivo seguem funcionando.',
  devagar: 'Muitas buscas em pouco tempo. O Real tenta de novo depois.',
  sem_funcao: `A função do banco ainda não foi publicada nesta conta. ${DOC}`,
  sem_rede: 'Sem conexão agora. O Real busca o banco quando a internet voltar.',
  formato: 'A resposta do servidor veio fora do formato e foi ignorada. Nada foi alterado.',
};
/** Erros que são "ainda não está ligado", e não defeito: a tela explica o que falta, sem cara de erro. */
export const FALTA_LIGAR = ['nao_configurado', 'sem_funcao'];
/**
 * Lê a resposta de erro da função. `status`: código HTTP (0 = a rede não respondeu). `corpo`: o JSON recebido, ou null.
 * Nada do que veio é copiado para a tela: o código tem de ser um dos nossos e os nomes de segredo, da lista conhecida.
 */
export function lerErro(status, corpo) {
  const veio = isObj(corpo) && typeof corpo.erro === 'string' && Object.hasOwn(ERROS, corpo.erro) ? corpo.erro : '';
  const erro = veio || (status === 0 ? 'sem_rede' : status === 401 ? 'sem_sessao' : status === 403 ? 'nao_e_o_dono' : status === 404 ? 'sem_funcao' : status === 429 ? 'devagar' : 'pluggy_fora');
  const nomes = (l) => (erro === 'nao_configurado' && Array.isArray(l) ? SEGREDOS.filter((s) => l.includes(s)) : []);
  return { erro, falta: nomes(corpo?.falta), formato: nomes(corpo?.formato) };
}
/** A frase do erro para a tela (texto puro, escrito por nós). */
export function fraseErro(e) {
  if (!e || !Object.hasOwn(ERROS, e.erro)) return '';
  if (e.erro !== 'nao_configurado' || !((e.falta || []).length + (e.formato || []).length)) return ERROS[e.erro];
  return [e.falta?.length ? `Falta criar no Supabase: ${e.falta.join(', ')}.` : '', e.formato?.length ? `Confira o valor de: ${e.formato.join(', ')}.` : '', DOC].filter(Boolean).join(' ');
}

/* ---------- sincronização do documento `of` ---------- */

/** Mapas do documento `of` em que uma chave pode ser APAGADA (desfazer, agendamento que confirmou, "apagar o que veio do banco"). */
export const MAPAS_OF = ['visto', 'esp', 'cur', 'topo', 'cont', 'rend', 'nao', 'plc'];
/**
 * Ajuste da mescla do documento `of`. A mescla comum (mergeDoc) junta as chaves dos mapas dos dois lados, então uma
 * chave apagada num aparelho voltava da conta (o desfazer e o "apagar o que veio do banco" não se sustentavam).
 * Aqui cada mapa vale inteiro o do lado em que ele mudou por último (`fu`); com o mesmo carimbo, fica a união de antes.
 * m: resultado de mergeDoc(a, b). Não altera nada; devolve outro objeto.
 */
export function mesclaOf(m, a, b) {
  if (!isObj(m) || !isObj(a) || !isObj(b)) return m;
  const out = { ...m };
  for (const k of MAPAS_OF) {
    const fa = (isObj(a.fu) && a.fu[k]) || 0, fb = (isObj(b.fu) && b.fu[k]) || 0;
    if (fa === fb) continue;
    const v = (fa > fb ? a : b)[k];
    if (isObj(v)) out[k] = v; else delete out[k];
  }
  return out;
}

/**
 * "Apagar o que veio do banco": saem os lançamentos que o banco criou, a fila, as anotações, os carimbos e o que foi
 * aprendido com descrições do banco no documento `of`; a busca é desligada (`ini` vazio) e o modo volta a "só observar".
 * Ficam: o que a pessoa lançou à mão (só perde a ligação com o banco), as fixas já marcadas como pagas e os grupos
 * lembrados em cfg.rules (são escolhas dela, apagáveis em "Grupos lembrados"). Não altera o que recebe.
 */
export function apagarDoBanco(estado) {
  const sairam = new Set(), entries = [];
  for (const e of estado.entries || []) {
    if (!e.of) { entries.push(e); continue; }
    if (!e.ofm) { sairam.add(e.id); continue; }
    const { of, ofa, ofm, ofp, ofx, ofc, ...resto } = e; entries.push(resto);
  }
  const plan = (estado.plan || []).map((p) => (p.entry && sairam.has(p.entry) ? (({ entry, ...resto }) => resto)(p) : p));
  return { ...estado, entries, plan, of: { ...(isObj(estado.of) ? estado.of : {}), ini: '', obs: true, fila: [], cur: {}, topo: {}, cont: {}, visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } };
}

/* ---------- o banco fictício da demonstração ---------- */

export const DEMO_CONTA = 'aaaaaaaaaaa1', DEMO_POUP = 'aaaaaaaaaaa2', DEMO_CARTAO = 'bbbbbbbbbbb1', DEMO_CON = 'cccccccccccc';
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const tipoDe = (ref) => (ref === DEMO_CARTAO ? 'cartao' : 'conta');
/** O que a demonstração já sabe quando o banco entra "com a automação ligada" (?demo&banco=ligado): como se o dono já tivesse respondido. */
export const DEMO_ENSINADO = { rules: { 'mercado exemplo ltda': 'mercado', 'app transporte exemplo': 'transporte', 'restaurante exemplo': 'comida' }, rend: { 'pagto salario empresa exemplo ltda': 'i' } };
/** Regra que a demonstração com banco acrescenta às três de sempre (padaria, posto, farmácia). */
export const DEMO_REGRAS = { 'loja exemplo online': 'compras' };

/**
 * As transações fictícias: cerca de um mês para trás, relativas a `today`, casadas com a demonstração de sempre
 * (buildDemo, em app.js: salário de 6.200, aluguel, academia, música, parcela do notebook, a farmácia e o tênis da
 * semana passada). `lote` 1 é o que o banco já tem; `lote` 2 chega quando a pessoa toca em "Buscar agora".
 * `parcNotebook`: a fixa da parcela (para o número "n de 10" bater com o mês).
 */
export function demoTransacoes(today, { ws = 1, parcela = null } = {}) {
  const ontem = addDays(today, -1), seg = weekStart(today, ws), C = { ref: DEMO_CARTAO }, P = { ref: DEMO_POUP };
  // O dia `dia` mais recente que já passou (o banco entrega com um dia de atraso).
  const ult = (dia) => { let ym = mkey(ontem), d = dueDate({ day: dia }, ym); if (d > ontem) { ym = addMonths(ym, -1); d = dueDate({ day: dia }, ym); } return d; };
  const ha = (n) => addDays(today, -n);
  const dNote = ult(15), nNote = parcela ? installmentNo(parcela, mkey(dNote)) : 0;
  const l = [
    [ult(5), 6200, 'in', 'PAGTO SALARIO EMPRESA EXEMPLO LTDA', { op: 'FOLHA_PAGAMENTO' }],
    [ult(5), 1700, 'out', 'ALUGUEL IMOBILIARIA EXEMPLO', { op: 'BOLETO' }],
    [ult(10), 124.9, 'out', 'ACADEMIA EXEMPLO FIT', C], // R$ 4,90 acima do normal: marca paga e diz a diferença
    [ult(8), 22, 'out', 'MUSICA STREAM EXEMPLO', C],
    ...(nNote ? [[dNote, 310, 'out', 'LOJA NOTEBOOK EXEMPLO', { ...C, parc: { n: nNote, de: parcela.n } }]] : []),
    [ha(6), 800, 'out', 'PIX ENVIADO MESMA TITULARIDADE', { op: 'PIX', meu: true }],
    [ha(6), 800, 'in', 'PIX RECEBIDO MESMA TITULARIDADE', { ...P, op: 'PIX', meu: true }],
    [ha(9), 1830.55, 'out', 'PAGAMENTO FATURA CARTAO EXEMPLO', {}],
    [ha(8), 1830.55, 'in', 'PAGAMENTO RECEBIDO', { ...C, op: 'PAGAMENTO_FATURA' }],
    [ha(3), 3.21, 'in', 'RENDIMENTO POUPANCA', { ...P, op: 'RENDIMENTO_APLIC_FINANCEIRA' }],
    ...[[27, 12.5], [20, 9.8], [13, 15], [6, 11.2]].map(([n, v]) => [ha(n), v, 'out', 'PADARIA EXEMPLO', C]),
    [ha(1), 8.9, 'out', 'PADARIA EXEMPLO', { ...C, st: 'pend' }],
    [ha(22), 180, 'out', 'POSTO EXEMPLO', C], [ha(8), 150, 'out', 'POSTO EXEMPLO', C],
    [ha(17), 34.2, 'out', 'FARMACIA EXEMPLO', C],
    [addDays(seg, -3), 89.5, 'out', 'FARMACIA EXEMPLO', C], // é a "Farmácia" lançada à mão no mesmo dia: casa, não duplica
    [ha(15), 239.9, 'out', 'LOJA EXEMPLO ONLINE', C], [ha(11), 239.9, 'in', 'ESTORNO LOJA EXEMPLO ONLINE', { ...C, op: 'ESTORNO' }],
    ...[[25, 187.3], [18, 212.9], [11, 164.05]].map(([n, v]) => [ha(n), v, 'out', 'MERCADO EXEMPLO LTDA', C]),
    ...[[24, 18.9], [19, 23.4], [12, 15.7], [5, 31.2]].map(([n, v]) => [ha(n), v, 'out', 'APP TRANSPORTE EXEMPLO', C]),
    [ha(21), 72, 'out', 'RESTAURANTE EXEMPLO', C], [ha(7), 54.9, 'out', 'RESTAURANTE EXEMPLO', C],
    [ha(14), 320, 'out', 'SHOW DE BOLA PNEUS', C], // o palpite por palavra diria "Lazer": vai para a fila, não entra sozinho
    [ha(9), 64, 'out', '<b>BAR</b> <img src=x onerror=alert(1)> EXEMPLO', C], // descrição com HTML: é texto, e segue texto até a tela
    [ha(10), 80, 'out', 'PIX ENVIADO FULANO DE TAL', { op: 'PIX' }],
    [ha(4), 500, 'out', 'TED CORRETORA EXEMPLO MESMA TITULARIDADE', { op: 'TED', meu: true }],
    [addDays(seg, -1), 130, 'out', 'LOJA ESPORTE EXEMPLO', C], // um dia depois do "Tênis" de R$ 130 lançado à mão: pergunta, não adivinha
    // lote 2: o que aparece no "Buscar agora"
    [today, 14.3, 'out', 'PADARIA EXEMPLO', { ...C, st: 'pend', lote: 2 }],
    [ha(1), 89.9, 'out', 'LIVRARIA EXEMPLO', { ...C, lote: 2 }],
    [today, 296.4, 'out', 'CONTA LUZ E INTERNET EXEMPLO', { op: 'BOLETO', lote: 2 }], // R$ 56,40 acima da fixa de R$ 240: fila
  ];
  return l.map(([d, v, t, desc, x = {}], i) => ({ id: uuid(i + 1), d, v, t, desc, ref: x.ref || DEMO_CONTA, st: x.st || 'ok', op: x.op || '', parc: x.parc || null, meu: !!x.meu, amb: false, lote: x.lote || 1 }));
}

const carimbo = (today, lote) => `${today}T${lote === 1 ? '06' : '12'}:00:00.000Z`;
/**
 * A resposta que a função `pluggy` daria, no formato do contrato, para o pedido `ped` ({ desde, rever }).
 * Primeira busca (sem carimbo): o lote 1. Com o carimbo do lote 1: o lote 2. Depois disso, nada novo.
 * `variante`: 'vencido' = a autorização do banco venceu (a conta não é lida e nada chega).
 */
export function respostaDemo(today, ped = {}, opts = {}) {
  const txs = demoTransacoes(today, opts), vencido = opts.variante === 'vencido';
  const item = (t) => ({ id: t.id, d: t.d, v: t.v, t: t.t, desc: t.desc, st: t.st, op: t.op, parc: t.parc, meu: t.meu, amb: t.amb });
  const refs = [DEMO_CONTA, DEMO_POUP, DEMO_CARTAO];
  const contas = refs.map((ref) => {
    const tem = isObj(ped.desde) && typeof ped.desde[ref] === 'string' ? ped.desde[ref] : null;
    const lote = vencido ? 0 : !tem ? 1 : tem < carimbo(today, 2) ? 2 : 0;
    return { ref, con: DEMO_CON, tipo: tipoDe(ref), itens: txs.filter((t) => t.ref === ref && t.lote === lote).map(item), fora: 0, mais: false, cont: null, desde: lote ? carimbo(today, lote) : tem, lida: !vencido };
  });
  const rever = Array.isArray(ped.rever) ? ped.rever : [];
  return {
    contas, revistos: vencido ? [] : txs.filter((t) => rever.includes(t.id)).map((t) => ({ ...item(t), ref: t.ref })), sumiram: [], reverCompleto: !vencido, chaveGeradaEm: opts.variante === 'chave' ? addDays(today, -160) : addDays(today, -20),
    conexoes: [{ con: DEMO_CON, banco: 'Banco Exemplo', situacao: vencido ? 'reconectar' : 'ok', motivo: vencido ? 'venceu' : '', bancoAtualizouEm: `${addDays(today, vencido ? -9 : -1)}T21:00:00.000Z`, consentimentoVence: vencido ? `${addDays(today, -9)}T12:00:00.000Z` : null, contas: refs.map((ref) => ({ ref, tipo: tipoDe(ref) })) }],
  };
}

/**
 * O cenário do exemplo D6 do plano, para a demonstração (?demo=d6): valor da semana R$ 700,00 (quando a semana cabe
 * inteira no mês), gasto R$ 310,00, reservado R$ 120,00 e, na fila, dois gastos sem grupo (R$ 84,90 e R$ 30,00) e uma
 * possível transferência sua de R$ 500,00. O livre tem de sair R$ 155,10, com R$ 114,90 a conferir e R$ 500,00 fora da conta.
 */
export function demoD6(today, ws = 1) {
  const seg = weekStart(today, ws), ym = mkey(today), dias = Number(dueDate({ day: 31 }, ym).slice(8));
  const f = (n, v, desc, m, x = {}) => ({ id: uuid(900 + n), d: seg, v, t: 'out', n: desc, m, ref: DEMO_CONTA, tp: 'conta', st: 'ok', ...x });
  return {
    income: [{ id: 'i', name: 'Salário', v: 100 * dias, day: 5 }],
    entries: [{ id: 'd6a', d: seg, v: 310, g: 'mercado', n: 'Compra da semana', t: 'out' }],
    plan: [{ id: 'd6p', src: 'livre', name: 'Jantar de sexta', d: addDays(seg, 4) < today ? today : addDays(seg, 4), v: 120, g: 'comida' }],
    of: { ini: addDays(today, -30), obs: false, cur: {}, visto: {}, esp: {}, rend: {}, nao: {}, plc: { [ym]: [12, 3] }, bus: 0,
      fila: [f(1, 84.9, 'MERCADINHO EXEMPLO', 'grupo', { ref: DEMO_CARTAO, tp: 'cartao' }), f(2, 30, 'BANCA EXEMPLO', 'grupo', { ref: DEMO_CARTAO, tp: 'cartao' }), f(3, 500, 'TED CORRETORA EXEMPLO MESMA TITULARIDADE', 'meu', { meu: 1, op: 'TED' })] },
  };
}
