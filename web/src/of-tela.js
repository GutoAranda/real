// Open Finance na tela: o que a tela mostra e é conta, ordem ou escolha de texto, em função pura (testado em
// of-tela.test.js). A regra de "entra sozinho x fila" continua em of.js; aqui só se lê o resultado dela.
// Também mora aqui o banco FICTÍCIO da demonstração (?demo&banco): nomes, lojas, valores e ids inventados.
import { soltaDaConta } from './of.js';
import { r2, mkey, addDays, addMonths, dayDiff, isDate, weekStart, weekDays, weekAllow, payFixed, paidFrom, pad, normalIn, fixedIn, dueDate, installmentNo, mergeDoc, umPorRef, fechadoFica, idDoBanco } from './logic.js';

const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);

/* ---------- a semana ---------- */

/**
 * O livre da semana com a fila do banco (decisão D6 do plano): só o gasto certo que espera o grupo é descontado
 * (`conferir`); o que ainda pode não ser gasto fica numa linha à parte (`fora`) e não mexe no livre.
 * w: resultado de weekInfo; fq: resultado de filaNaSemana. Devolve { free, perDay, conferir, fora, n }.
 */
export function livreComFila(w, fq) {
  const conferir = r2(fq?.conferir || 0), fora = r2(fq?.fora || 0), free = r2(w.free - conferir);
  return { free, conferir, fora, n: fq?.n || 0, perDay: w.daysLeft ? r2(free / w.daysLeft) : 0 };
}

/**
 * O aviso de antes de fechar a semana (decisão 7 da Claudia, ordem OF-R6): o que veio do banco com data dentro da
 * semana e ainda espera o dono. O valor do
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
 * `banco`: falso quando só espera o que o dono lançou à mão (KK-1), para a frase não dizer que veio do banco.
 */
export function fraseAoFechar(a, brl, banco = true) {
  if (!a?.n) return '';
  const soma = a.nSai && a.nEntra ? `${brl(a.sai)} em saídas e ${brl(a.entra)} em entradas` : a.nEntra ? `${brl(a.entra)} em entradas` : brl(a.sai);
  const de = banco ? ' do banco' : '';
  return a.n === 1 ? `Há 1 lançamento${de} desta semana para conferir, de ${soma}.` : `Há ${a.n} lançamentos${de} desta semana para conferir, somando ${soma}.`;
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

/* ---------- a situação dos bancos ---------- */

/** Conexões que pedem ação do dono: [{ con, banco, tipo, desde }], tipo = 'venceu' | 'revogado' | 'reconectar' | 'sumiu' | 'atrasado' | 'semdado'. */
export function problemas(conexoes) {
  const out = [];
  for (const c of conexoes || []) {
    const tipo = c.situacao === 'reconectar' ? (c.motivo === 'venceu' || c.motivo === 'revogado' ? c.motivo : 'reconectar') : ['sumiu', 'atrasado', 'semdado'].includes(c.situacao) ? c.situacao : '';
    if (tipo) out.push({ con: c.con, banco: c.banco, tipo, desde: c.bancoAtualizouEm || null });
  }
  return out;
}
/** O banco parou de enviar e só volta se o dono refizer a ligação: esperar não resolve, e a tela não pode prometer que o dia chega (C5-T1). */
export const bancoParou = (conexoes) => problemas(conexoes).some((p) => ['venceu', 'revogado', 'reconectar', 'sumiu'].includes(p.tipo));
/**
 * O segundo toque de um toque duplo (achado A3): a tela mudou debaixo do dedo (a linha respondida saiu da lista) e o
 * segundo toque cairia no botão que apareceu no mesmo lugar, respondendo o que o dono não leu.
 * g: { t, x, y } de quando a tela mudou por um toque; devolve true se o toque em (x, y) no instante `agora` deve ser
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
  return `${n === 1 ? '1 lançamento do banco veio' : `${n} lançamentos do banco vieram`} com defeito e não ${n === 1 ? 'entrou' : 'entraram'}${quais}. Confira no app do banco e lance à mão.`;
}

const NAO_LIDO = {
  venceu: 'a ligação venceu. Renove no Meu Pluggy e confirme no app do banco',
  revogado: 'a ligação foi cancelada no banco. Refaça no Meu Pluggy',
  reconectar: 'o banco pede que você entre de novo. Refaça a ligação no Meu Pluggy',
  sumiu: 'a ligação não existe mais na Pluggy. Confira o item 3 da tabela do guia de ligar o banco',
};
/**
 * O aviso de "Buscar agora" (achado A1): nunca diz "nada novo" quando o banco não foi lido.
 * r: { recebidos, sozinho, fila (contagens da busca), contas (quantas contas a função listou),
 * lidas (quantas ela leu de verdade), problemas (resultado de `problemas`) }. Devolve o texto (sem nada vindo de fora).
 */
export function avisoBusca(r) {
  const n = (k, um, mais) => `${r[k]} ${r[k] === 1 ? um : mais}`, prob = (r.problemas || [])[0], naoLidas = Math.max(0, (r.contas || 0) - (r.lidas || 0));
  if (!r.lidas) {
    const porque = prob && NAO_LIDO[prob.tipo];
    return porque ? `O banco não foi lido: ${porque}. Até lá, lance os gastos à mão.` : 'O banco não foi lido: não veio nenhuma conta agora. Veja a situação em Bancos.';
  }
  const resto = naoLidas ? ` ${naoLidas === 1 ? '1 conta não foi lida' : `${naoLidas} contas não foram lidas`}: veja em Bancos.` : '';
  if (!r.recebidos) return `${naoLidas ? 'Nada novo nas contas lidas.' : 'Nada novo no banco.'}${resto}`;
  return `${[r.sozinho ? n('sozinho', 'entrou sozinho', 'entraram sozinhos') : '', r.fila ? n('fila', 'espera você', 'esperam você') : ''].filter(Boolean).join('\u00a0· ') || 'Nada novo no banco.'}${resto}`;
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

// A ordem é a do guia (OPEN-FINANCE.md, seção 10, "Itens do guia"): a tela diz só o número, sem o nome técnico (F3).
export const SEGREDOS = ['API_KEY_PLUGGY', 'PLUGGY_CLIENT_ID', 'PLUGGY_ITEM_IDS', 'REAL_DONO_ID', 'REAL_ORIGEM', 'PLUGGY_CHAVE_DESDE'];
export const GUIA = 'O passo a passo está no guia de ligar o banco, que vem com o projeto do Real.';
/** A frase de cada erro do contrato (OPEN-FINANCE.md, seção 3), mais três que são do caminho até a função. Fato, sem adjetivo. */
export const ERROS = {
  sem_sessao: 'A sua entrada venceu. Saia e entre de novo para o Real buscar o banco.',
  nao_e_o_dono: 'Esta conta não tem banco ligado: a ligação é de outra conta.',
  pedido_invalido: 'Algo falhou no Real, e não foi você. Nada foi alterado. Avise a equipe.',
  metodo: 'Algo falhou no Real, e não foi você. Nada foi alterado. Avise a equipe.',
  rota: 'Algo falhou no Real, e não foi você. Nada foi alterado. Avise a equipe.',
  sessao_fora: 'Não deu para confirmar a sua entrada agora. O Real tenta de novo depois.',
  chave_do_projeto: `O Real não conseguiu confirmar a sua entrada para buscar o banco. Sair e entrar de novo não resolve: falta um acerto na ligação. ${GUIA}`,
  nao_configurado: `Falta completar a ligação do banco. ${GUIA}`,
  chave_recusada: `A Pluggy não aceitou as chaves de acesso. Confira os itens 1 e 2 da tabela do guia de ligar o banco. ${GUIA}`,
  chave_vencida: 'A chave de acesso ao banco venceu. Gere outra no Pluggy Passport, o site das chaves, e troque no item 1 da tabela do guia de ligar o banco.',
  acesso_desligado: 'O acesso do Real ao banco está desligado no Pluggy Passport, o site das chaves. Lançar à mão e usar o arquivo do banco seguem funcionando.',
  ip_recusado: 'A Pluggy não aceitou o pedido do Real. No Pluggy Passport, o site das chaves, tire a restrição de endereço.',
  pluggy_fora: 'Não foi possível falar com o banco agora. O Real tenta de novo depois; lançar à mão e usar o arquivo do banco seguem funcionando.',
  devagar: 'Muitas buscas em pouco tempo. O Real tenta de novo depois.',
  sem_funcao: `A ligação com o banco ainda não está pronta nesta conta. ${GUIA}`,
  sem_rede: 'Sem conexão agora. O Real busca o banco quando a internet voltar.',
  formato: 'O que veio do banco chegou com defeito e foi ignorado. Nada foi alterado.',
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
/** "item 2", "itens 1 e 3": o número de cada segredo no guia. O nome técnico não vai para a tela. */
const itens = (l) => { const n = l.map((s) => SEGREDOS.indexOf(s) + 1); return `${n.length === 1 ? 'item' : 'itens'} ${n.length === 1 ? n[0] : `${n.slice(0, -1).join(', ')} e ${n.at(-1)}`}`; };
/** A frase do erro para a tela (texto puro, escrito por nós). */
export function fraseErro(e) {
  if (!e || !Object.hasOwn(ERROS, e.erro)) return '';
  if (e.erro !== 'nao_configurado' || !((e.falta || []).length + (e.formato || []).length)) return ERROS[e.erro];
  return [e.falta?.length ? `Falta completar a ligação do banco. No guia de ligar o banco, preencha na tabela: ${itens(e.falta)}.` : '', e.formato?.length ? `Confira ${e.formato.length === 1 ? 'o' : 'os'} ${itens(e.formato)} da tabela do guia: o valor não serve.` : '', GUIA].filter(Boolean).join(' ');
}

/* ---------- sincronização do documento `of` ---------- */

/** Mapas do documento `of` em que uma chave pode ser APAGADA (desfazer, agendamento que confirmou, "apagar o que veio do banco"). */
export const MAPAS_OF = ['visto', 'esp', 'cur', 'topo', 'cont', 'rend', 'nao', 'plc'];
/**
 * Ajuste da mescla do documento `of`. A mescla comum (mergeDoc) junta as chaves dos mapas dos dois lados, então uma
 * chave apagada num aparelho voltava da conta (o desfazer e o "apagar o que veio do banco" não se sustentavam).
 * Aqui cada mapa vale inteiro o do lado em que ele mudou por último (`fu`); com o mesmo carimbo, fica a união de antes.
 * m: resultado de mergeDoc(a, b). Não altera nada; devolve outro objeto.
 * Se um lado apagou o que veio do banco depois do outro (`apg`), vale o documento inteiro dele: o que o outro tem é de antes de apagar, mesmo que
 * tenha buscado depois, sem saber (F6-L3).
 */
export function mesclaOf(m, a, b) {
  if (!isObj(m) || !isObj(a) || !isObj(b)) return m;
  const [ga, gb] = [a.apg || 0, b.apg || 0], u = Math.max(a.u || 0, b.u || 0);
  if (ga !== gb) return { ...(ga > gb ? a : b), ...(u ? { u } : {}) };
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
 * aprendido com descrições do banco no documento `of`; a busca é desligada (`ini` vazio).
 * Ficam: o que a pessoa lançou à mão (só perde a ligação com o banco), as fixas já marcadas como pagas e os grupos
 * lembrados em cfg.rules (são escolhas dela, apagáveis em "Grupos lembrados"). Não altera o que recebe.
 * `agora` (ms) abre uma vez nova do banco (`apg`): é o que impede outro aparelho, que busque depois sem saber, de trazer tudo de volta.
 */
export function apagarDoBanco(estado, agora = 0) {
  const antes = isObj(estado.of) ? estado.of : {}, apg = agora > 0 ? { apg: Math.max(agora, (antes.apg || 0) + 1) } : {};
  return { ...estado, ...semBanco(estado, () => true, () => true), of: { ...antes, ...apg, ini: '', ate: '', adi: '', fila: [], cur: {}, topo: {}, cont: {}, visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } };
}
/**
 * Tira do estado o que o banco trouxe ANTES de o dono apagar e que voltou por outro aparelho (lançamento com `ofg` menor que `of.apg`). Roda
 * depois de cada mescla. O lançamento feito à mão fica, sem a ligação. Devolve o MESMO estado quando não há nada a tirar.
 */
export function limparApagados(estado) {
  const g = estado.of?.apg || 0, velho = (e) => !!e.of && (e.ofg || 0) < g, off = !!g && !estado.of.ini;
  if (!g || !((estado.entries || []).some(velho) || (off && ((estado.plan || []).some((p) => p.nb) || (estado.entries || []).some((e) => semIds(e, () => true) !== e))))) return estado;
  const ids = new Set(estado.entries.filter(velho).map((e) => e.of));
  return { ...estado, ...semBanco(estado, velho, (tx) => off || ids.has(tx)) };
}
/**
 * A mescla de dois aparelhos, por documento: a comum (mergeDoc, em logic.js) mais o ajuste de cada um. `of`: chave apagada de um mapa não volta
 * (mesclaOf). Plano: tarefa ou ida ao mercado com um item em cada aparelho fica com um só (umPorRef), e o já lançado não reabre (fechadoFica). Mês: semVezAntiga.
 */
export function mesclar(id, a, b) {
  if (id === 'of') return mesclaOf(mergeDoc(a, b), a, b);
  if (id === 'plan') return umPorRef(mergeDoc(fechadoFica(a, b), fechadoFica(b, a)));
  return id.startsWith('m-') ? voltaDoBanco(umPorTx(mergeDoc(semVezAntiga(a, b), semVezAntiga(b, a))), a, b) : mergeDoc(a, b);
}
/**
 * Num aparelho o dono disse que o do banco é o que ele lançou à mão (fica o dele, ligado, e o do banco sai); no outro, sem saber, apagou o dele por ser repetido. Na
 * mescla sairiam os dois, e o gasto sumiria (LEO-8). A transação volta como gasto do banco, com a hora da exclusão. Quem apagou o lançamento já ligado sabia: o carimbo
 * marca também o do banco (stampDoc), e nada volta. `a` e `b`: as versões antes da mescla. Não depende da ordem. Devolve o mesmo documento quando não há o que devolver.
 */
function voltaDoBanco(doc, a, b) {
  const lados = [a, b].flatMap((x) => (Array.isArray(x?.entries) ? x.entries : [])); if (!Array.isArray(doc?.entries)) return doc;
  const tem = new Set(doc.entries.map((e) => e.id)), txs = new Set(doc.entries.map((e) => e.of).filter(Boolean)), del = { ...(doc.del || {}) }, volta = [];
  for (const e of lados.filter((x) => x.of && x.ofm).sort((x, y) => (y.u || 0) - (x.u || 0) || (x.id < y.id ? -1 : 1))) {
    const id = idDoBanco(e.of), fim = del[e.id]; if (tem.has(e.id) || txs.has(e.of) || !(fim > 0) || (del[id] || 0) > (e.u || 0)) continue;
    const { ofm, gem, plan, inst, buy, ...resto } = e, era = lados.find((x) => x.id === id);
    volta.push({ ...resto, ...(era ? { d: era.d, v: era.v, g: era.g, n: era.n } : {}), id, u: Math.max(fim, (del[id] || 0) + 1) }); txs.add(e.of); delete del[id];
  }
  if (!volta.length) return doc;
  const { del: _, ...resto } = doc; return { ...resto, entries: [...doc.entries, ...volta], ...(Object.keys(del).length ? { del } : {}) };
}
/**
 * A mesma transação do banco em mais de um lançamento (num aparelho ela se ligou ao que foi feito à mão, no outro entrou sozinha): fica um só, o
 * feito à mão (BIA-6). Recebe os lançamentos; devolve { sai: os que saem, solta: os que perdem a ligação, fica: Map de id que sai -> id que fica }.
 * Dois feitos à mão ligados à mesma transação, um em cada aparelho: nenhum é apagado. O segundo perde a ligação e leva `gem` (a transação): o app
 * pergunta "É o que já entrou?" e, até a resposta, pesa um só (leitura, em of.js).
 */
function gemeos(entries) {
  const por = new Map(), sai = new Set(), solta = new Set(), fica = new Map();
  for (const e of entries) if (e.of) por.set(e.of, [...(por.get(e.of) || []), e]);
  for (const l of por.values()) {
    if (l.length < 2) continue;
    const [um, ...resto] = l.sort((a, b) => (b.ofm ? 1 : 0) - (a.ofm ? 1 : 0) || (a.ofm ? 0 : (b.u || 0) - (a.u || 0)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.d < b.d ? -1 : 1));
    for (const e of resto) if (e.ofm) solta.add(e); else { sai.add(e); fica.set(e.id, um.id); }
  }
  return { sai, solta, fica };
}
const semLigacao = (e) => { const { of, ofa, ofm, ofp, ofx, ofc, ofd, ofv, ofg, ...resto } = e; return resto; }; // `nb` e `cta` ficam: são respostas do dono sobre o lançamento dele
/** gemeos dentro de um mês, na mescla. O que sai ganha marca em `del`. Devolve o mesmo documento quando não há repetido. */
export function umPorTx(doc) {
  if (!Array.isArray(doc?.entries)) return doc;
  const { sai, solta } = gemeos(doc.entries); if (!sai.size && !solta.size) return doc;
  const del = { ...(doc.del || {}) }; for (const e of sai) del[e.id] = Math.max(del[e.id] || 0, e.u || 1);
  return { ...doc, entries: doc.entries.filter((e) => !sai.has(e)).map((e) => (solta.has(e) ? { ...semLigacao(e), gem: e.of } : e)), ...(sai.size ? { del } : {}) };
}
/**
 * O que a mescla por documento não vê, no estado inteiro, depois de juntar dois aparelhos (roda junto de limparApagados):
 * - os dois lançamentos da mesma transação estão em meses diferentes (o dono corrigiu o dia num deles, ou lançou à mão na véspera da virada);
 * - num aparelho a transação pagou uma conta, e no outro entrou como gasto: vale a conta, que é a resposta mais certa (BIA-1);
 * - o mesmo, mas o lançamento é do dono: ele não sai, fica ligado à conta (`cta`, KK-1), e a anotação do banco sai, para a transação ficar num lugar só;
 * - a transação já é lançamento e ainda espera na fila do outro aparelho: sai da fila (LEO-8);
 * - o plano fechado pelo lançamento que saiu passa para o que ficou; se não ficou nenhum, volta a ficar separado.
 * `today`: o que foi apagado num aparelho e ligado no outro (gasto e plano, gasto e conta) volta a contar, da semana de hoje em diante (soltaDaConta, em of.js).
 * Devolve o MESMO estado quando não há nada a fazer.
 */
export function semGemeos(estado0, today = '') {
  const estado = soltaDaConta(estado0, today);
  const entries = estado.entries || [], visto = isObj(estado.of?.visto) ? estado.of.visto : {}, { sai, solta, fica } = gemeos(entries), ehConta = new Map();
  for (const e of entries) {
    const v = e.of && !sai.has(e) && !solta.has(e) && Object.hasOwn(visto, e.of) ? visto[e.of] : null; if (v?.k !== 'fx' || typeof v.r !== 'string') continue;
    const [fid, ym] = v.r.split('|'); if ((estado.fixed || []).some((f) => f?.id === fid && (!f.x || fixedIn(f, ym) > 0) && isObj(f.paid) && Object.hasOwn(f.paid, ym) && f.paid[ym])) { if (e.ofm) ehConta.set(e, v.r); else sai.add(e); }
  }
  const vivos = new Set(entries.filter((e) => !sai.has(e)).map((e) => e.id)), saiu = new Set([...sai].map((e) => e.id)), orfao = (p) => p.entry && !vivos.has(p.entry) && saiu.has(p.entry);
  // A mescla do mês já tirou o repetido, e o plano ainda aponta para ele: o id do lançamento do banco é sempre o mesmo, e diz a transação.
  const doBanco = new Map(entries.filter((e) => e.ofm && e.of).map((e) => [idDoBanco(e.of), e.id])), novo = (p) => (p.entry && !vivos.has(p.entry) ? (vivos.has(fica.get(p.entry)) ? fica.get(p.entry) : doBanco.get(p.entry)) : undefined);
  // O gasto que fechava o plano foi apagado no outro aparelho, sem saber que era ele: o plano volta a ficar separado, senão somem os dois (mesma causa da LEO-8). Semana que terminou não muda.
  const ws = estado.cfg?.ws ?? 1, sumiu = (p) => p.entry && !vivos.has(p.entry) && estado.apagados?.has(p.entry) && isDate(today) && isDate(p.d) && weekStart(p.d, ws) >= weekStart(today, ws);
  const plan = (estado.plan || []).map((p) => { const n = novo(p); if (n) return { ...p, entry: n }; if (!orfao(p) && !sumiu(p)) return p; const { entry, ...resto } = p; return resto; });
  const mudou = plan.some((p, i) => p !== estado.plan[i]); const comLanc = new Set(entries.map((e) => e.of).filter(Boolean)), fila0 = Array.isArray(estado.of?.fila) ? estado.of.fila : [], fila = fila0.filter((f) => !comLanc.has(f.id) || f.m === 'mudou' || f.m === 'sumiu');
  if (!sai.size && !solta.size && !ehConta.size && !mudou && fila.length === fila0.length) return estado;
  const ligou = new Map(plan.filter((p, i) => p !== estado.plan[i] && p.entry).map((p) => [p.entry, p.src || 'livre']));
  const txs = new Set([...ehConta.keys()].map((e) => e.of)), of = { ...estado.of, ...(txs.size ? { visto: Object.fromEntries(Object.entries(visto).filter(([id]) => !txs.has(id))) } : {}), ...(fila.length !== fila0.length ? { fila } : {}) };
  return { ...estado, ...(txs.size || fila.length !== fila0.length ? { of } : {}), plan, entries: entries.filter((e) => !sai.has(e)).map((e) => (ehConta.has(e) && !e.cta ? { ...e, cta: ehConta.get(e) } : e)).map((e) => (solta.has(e) ? { ...semLigacao(e), gem: e.of } : ligou.has(e.id) && !e.plan ? { ...e, plan: ligou.get(e.id) } : e)) };
}
/** Mescla de um mês: o mesmo lançamento do banco em duas vezes diferentes (apagado e buscado de novo): vale o da vez mais nova, não o carimbo. */
export function semVezAntiga(a, b) {
  if (!Array.isArray(a?.entries) || !Array.isArray(b?.entries)) return a;
  const vez = new Map(b.entries.filter((e) => e.of).map((e) => [e.id, e.ofg || 0])), sai = (e) => e.of && vez.has(e.id) && (e.ofg || 0) < vez.get(e.id);
  return a.entries.some(sai) ? { ...a, entries: a.entries.filter((e) => !sai(e)) } : a;
}
/** O dono trouxe de volta o que tinha apagado (Desfazer, ou cópia restaurada): tudo o que é do banco passa a ser da vez de agora, para a limpeza não o tirar. */
export function retomarBanco(estado, agora) {
  const apg = Math.max(agora, (estado.of?.apg || 0) + 1);
  return { ...estado, of: { ...estado.of, apg }, entries: (estado.entries || []).map((e) => (e.of ? { ...e, ofg: apg } : e)) };
}
/** O lançamento sem os ids de transação que `txSai(id)` manda tirar: `gem`, `pm` e, em `nb`, o lançamento que o banco criou (LEO-12, LEO-14). O mesmo objeto se não há nenhum. */
function semIds(e, txSai) {
  const doBanco = (x) => /^of-[0-9a-f]{32}$/.test(x) && txSai(x.slice(3).replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')); // o id de idDoBanco, de volta ao da transação
  if (!(e.gem && txSai(e.gem)) && !e.pm?.some(txSai) && !e.nb?.some(doBanco)) return e;
  const { gem, pm, nb, ...resto } = e, p = (pm || []).filter((x) => !txSai(x)), n = (nb || []).filter((x) => !doBanco(x));
  return { ...resto, ...(gem && !txSai(gem) ? { gem } : {}), ...(p.length ? { pm: p } : {}), ...(n.length ? { nb: n } : {}) };
}
/** Os lançamentos e os planos sem o que `sai(lançamento)` manda tirar. `txSai(id)`: a transação sai do que o dono anotou, nos planos (`nb`) e nos lançamentos (semIds). */
function semBanco(estado, sai, txSai) {
  const sairam = new Set(), entries = [];
  for (const e of estado.entries || []) {
    if (!e.of || !sai(e)) { entries.push(e); continue; }
    if (!e.ofm) { sairam.add(e.id); continue; }
    entries.push(semLigacao(e));
  }
  const semNb = (p) => { if (!p.nb?.some(txSai)) return p; const { nb, ...resto } = p, l = nb.filter((x) => !txSai(x)); return l.length ? { ...resto, nb: l } : resto; };
  const plan = (estado.plan || []).map(semNb).map((p) => (p.entry && sairam.has(p.entry) ? (({ entry, ...resto }) => resto)(p) : p));
  return { entries: entries.map((e) => semIds(e, txSai)), plan };
}

/* ---------- o banco fictício da demonstração ---------- */

export const DEMO_CONTA = 'aaaaaaaaaaa1', DEMO_POUP = 'aaaaaaaaaaa2', DEMO_CARTAO = 'bbbbbbbbbbb1', DEMO_CON = 'cccccccccccc';
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const tipoDe = (ref) => (ref === DEMO_CARTAO ? 'cartao' : 'conta');
/** O que a demonstração já sabe quando o banco entra "já ensinado" (?demo&banco=ligado): como se o dono já tivesse respondido. */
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
 * `variante`: 'vencido' = a autorização do banco venceu há 9 dias (a conta não é lida e nada chega); 'antes' = o mesmo banco
 * na última vez que atualizou, só com o que ele já tinha; 'espera' = banco são que atualizou pela última vez no domingo passado
 * e por isso está contado até sábado (falta o último dia da semana).
 */
export function respostaDemo(today, ped = {}, opts = {}) {
  const vencido = opts.variante === 'vencido', atualizou = vencido || opts.variante === 'antes' ? addDays(today, -9) : opts.variante === 'espera' ? addDays(weekStart(today, opts.ws ?? 1), -1) : today;
  const txs = demoTransacoes(today, opts).filter((t) => atualizou === today || t.d < atualizou); // o que o banco atualizou num dia vale até a véspera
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
    conexoes: [{ con: DEMO_CON, banco: 'Banco Exemplo', situacao: vencido ? 'reconectar' : 'ok', motivo: vencido ? 'venceu' : '', bancoAtualizouEm: `${atualizou}T09:00:00.000Z`, consentimentoVence: vencido ? `${addDays(today, -9)}T12:00:00.000Z` : null, contas: refs.map((ref) => ({ ref, tipo: tipoDe(ref) })) }],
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
    of: { ini: addDays(today, -30), avi: 1, cur: {}, visto: {}, esp: {}, rend: {}, nao: {}, plc: { [ym]: [12, 3] }, bus: 0,
      fila: [f(1, 84.9, 'MERCADINHO EXEMPLO', 'grupo', { ref: DEMO_CARTAO, tp: 'cartao' }), f(2, 30, 'BANCA EXEMPLO', 'grupo', { ref: DEMO_CARTAO, tp: 'cartao' }), f(3, 500, 'TED CORRETORA EXEMPLO MESMA TITULARIDADE', 'meu', { meu: 1, op: 'TED' })] },
  };
}
