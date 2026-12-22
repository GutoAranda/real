/* PROTÓTIPO: dados fictícios e o mínimo de comportamento para o fluxo ser clicável. Nada é salvo.
   Regra de base: o banco chega com um dia de atraso. Hoje é terça, 22 dez; o banco está contado até segunda, 21. */
const Q = new URLSearchParams(location.search);
if (Q.get('tema') === 'dark') document.documentElement.dataset.theme = 'dark';
const sv = (p, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  semana: sv('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14.5h9"/>', 1.6),
  planos: sv('<path d="M4 7l2 2 3-3.5M4 15.5l2 2 3-3.5M13 7.5h7M13 16h7"/>', 1.6),
  fixas: sv('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>', 1.6),
  metas: sv('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>', 1.6),
  mes: sv('<path d="M4 7h8.5M16.5 7H20M4 17h3.5M11.5 17H20"/><circle cx="14.5" cy="7" r="2"/><circle cx="9.5" cy="17" r="2"/>', 1.6),
  prev: sv('<path d="M14.5 6l-6 6 6 6"/>'), next: sv('<path d="M9.5 6l6 6-6 6"/>'), down: sv('<path d="M6 9.5l6 6 6-6"/>', 2.2),
};
const MARK_S = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 1L93 25.5V74.5L50 99L7 74.5V25.5Z" fill="#1F5E39"/><g fill="none" stroke-width="11" transform="rotate(-90 50 50)"><circle cx="50" cy="50" r="26" stroke="#F4EFE2" stroke-dasharray="16.34 7" stroke-dashoffset="-3.5"/><circle cx="50" cy="50" r="26" stroke="#F2C24A" stroke-dasharray="16.34 147.02" stroke-dashoffset="-3.5"/></g><circle cx="50" cy="50" r="9" fill="#F4EFE2"/></svg>';
const MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 1L93 25.5V74.5L50 99L7 74.5V25.5Z" fill="#F4EFE2"/><path d="M50 4L89.84 27V73L50 96L10.16 73V27Z" fill="#1F5E39"/><g fill="none" stroke-width="9" transform="rotate(-90 50 50)"><circle cx="50" cy="50" r="25" stroke="#F4EFE2" stroke-dasharray="17.44 5" stroke-dashoffset="-2.5"/><circle cx="50" cy="50" r="25" stroke="#F2C24A" stroke-dasharray="17.44 139.64" stroke-dashoffset="-2.5"/></g><circle cx="50" cy="50" r="10" fill="#F4EFE2"/></svg>';
const mk = (src, px, cls) => src.replace('<svg ', `<svg class="mark ${cls}" width="${px}" height="${px}" aria-hidden="true" `);
const mark = (px) => mk(MARK_S, px, 'lt') + mk(MARK, px, 'dk');
const keep = (f) => f + (Q.get('tema') ? '?tema=' + Q.get('tema') : '');

function shell() {
  const dest = [['semana', 'Semana'], ['planos', 'Planos'], ['fixas', 'Fixas'], ['metas', 'Metas']];
  const a = (v, l) => `<a href="${keep('semana.html')}" ${v === 'semana' ? 'aria-current="page"' : ''}><span class="pill">${IC[v]}</span>${l}</a>`;
  document.getElementById('nav').innerHTML = `<div class="in">${a('semana', 'Semana')}${a('planos', 'Planos')}<a class="add" href="#"><span class="pill">+</span>Lançar</a>${a('fixas', 'Fixas')}${a('metas', 'Metas')}</div>`;
  document.getElementById('side').innerHTML = `<div class="brand">${mark(32)}Real</div><button class="btn block">+ Lançar</button>
    <nav aria-label="Áreas do app">${dest.map(([v, l]) => `<a class="dest" href="${keep('semana.html')}" ${v === 'semana' ? 'aria-current="page"' : ''}>${IC[v]}${l}</a>`).join('')}</nav>
    <div class="foot"><a class="dest" href="#">${IC.mes}Mês e ajustes</a><p class="sync">Demonstração: nada é salvo</p></div>`;
}

/* ---------- dados fictícios ---------- */
const GR = [['mercado', 'Mercado', 1], ['fora', 'Comer fora', 2], ['transporte', 'Transporte', 3], ['casa', 'Casa', 4], ['saude', 'Saúde', 5], ['compras', 'Compras', 7], ['lazer', 'Lazer', 6], ['outros', 'Outros', 8]];
const G = Object.fromEntries(GR.map(([k, n, c]) => [k, { n, c }]));
// dia = dia de dezembro de 2026. o: 'cartão' | 'conta'.
// 'ver': o Real pede um olho no dia (compra no cartão na virada da semana). 'conf': você lançou à mão e o banco confirmou depois.
const AUTO = [
  ['a1', 'PADARIA EXEMPLO', 8.9, 21, 'cartão', 'fora', 'conf'], ['a3', 'POSTO EXEMPLO', 120, 21, 'cartão', 'transporte'],
  ['a4', 'APP TRANSPORTE EXEMPLO', 31.2, 21, 'cartão', 'transporte'], ['a2', 'SUPERMERCADO EXEMPLO', 142.37, 20, 'cartão', 'mercado', 'conf'],
  ['a5', 'LOJA ESPORTE EXEMPLO', 130, 20, 'cartão', 'compras', 'ver'], ['a6', 'RENDIMENTO POUPANCA', -3.21, 19, 'conta', 'entrada'],
  ['a7', 'FARMACIA EXEMPLO', 89.5, 18, 'cartão', 'saude'], ['a8', 'RESTAURANTE EXEMPLO', 64, 18, 'cartão', 'fora'],
  ['a9', 'CINEMA EXEMPLO', 44, 17, 'cartão', 'lazer'], ['a10', 'SUPERMERCADO EXEMPLO', 211.08, 16, 'cartão', 'mercado'],
  ['a11', 'APP TRANSPORTE EXEMPLO', 18.4, 16, 'cartão', 'transporte'], ['a12', 'PADARIA EXEMPLO', 12.5, 15, 'cartão', 'fora'],
  ['a13', 'MATERIAL CONSTRUCAO EXEMPLO', 76.9, 14, 'cartão', 'casa'], ['a14', 'LANCHONETE EXEMPLO', 27, 13, 'cartão', 'fora'],
  ['a15', 'FEIRA EXEMPLO', 38, 12, 'conta', 'mercado'], ['a16', 'POSTO EXEMPLO', 100, 11, 'cartão', 'transporte'],
  ['a17', 'LIVRARIA EXEMPLO', 59.9, 10, 'cartão', 'lazer'], ['a18', 'PADARIA EXEMPLO', 9.75, 9, 'cartão', 'fora'],
  ['a19', 'SUPERMERCADO EXEMPLO', 187.6, 9, 'cartão', 'mercado'], ['a20', 'FARMACIA EXEMPLO', 22.3, 8, 'cartão', 'saude'],
  ['a21', 'APP TRANSPORTE EXEMPLO', 24.1, 7, 'cartão', 'transporte'], ['a22', 'LOJA UTILIDADES EXEMPLO', 45, 5, 'cartão', 'casa'],
  ['a23', 'PIZZARIA EXEMPLO', 72, 4, 'cartão', 'fora'],
].map(([id, nm, v, d, o, g, m]) => ({ id, nm, v, d, o, g, ver: m === 'ver', conf: m === 'conf', auto: true }));
const FALTA = [
  ['p1', 'PIX ENVIADO FULANO EXEMPLO', 150, 21, 'conta'], ['p2', 'MERCADINHO EXEMPLO 24H', 23.75, 20, 'cartão'],
  ['p3', 'PAG*LOJAEXEMPLO SP', 47.9, 19, 'cartão'], ['p4', 'TRANSF ENTRE CONTAS', 500, 18, 'conta'], ['p5', 'PNEUS EXEMPLO LTDA', 320, 8, 'cartão'],
].map(([id, nm, v, d, o]) => ({ id, nm, v, d, o, g: null }));
const ALL = [...AUTO, ...FALTA];
const DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const diaLongo = (d) => `${DS[new Date(2026, 11, d).getDay()]}, ${d} dez`;
const dia = (d) => (d === 21 ? 'ontem' : diaLongo(d));
const brl = (v) => (v < 0 ? '+ ' : '') + 'R$ ' + Math.abs(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

let aberto = Q.get('abrir');
let todos = Q.get('mostrar') === 'todos';
let ultimo = null; // para o "Desfazer" da mensagem rápida

function gtag(it) {
  if (it.g === 'entrada') return `<span class="gtag">Entrada${IC.down}</span>`;
  if (it.g === 'nao') return `<span class="gtag nao">Não é gasto${IC.down}</span>`;
  if (!it.g) return `<span class="gtag falta">Escolher grupo${IC.down}</span>`;
  return `<span class="gtag"><i class="dot" style="--c:var(--g${G[it.g].c})"></i>${G[it.g].n}${IC.down}</span>`;
}
function painel(it) {
  return `<div class="pn" id="pn-${it.id}">
    <div class="chips" role="group" aria-label="Grupo de ${it.nm}">
      ${GR.map(([k, n, c]) => `<button class="chip ${it.g === k ? 'on' : ''}" data-g="${k}" data-id="${it.id}" aria-pressed="${it.g === k}"><i class="dot" style="--c:var(--g${c})"></i>${n}</button>`).join('')}
      <button class="chip nao ${it.g === 'nao' ? 'on' : ''}" data-g="nao" data-id="${it.id}" aria-pressed="${it.g === 'nao'}">Não é gasto</button>
    </div>
    <div class="pn-dia"><span class="flabel">Dia da compra</span>
      <span class="stp"><button class="ico" data-d="-1" data-id="${it.id}" aria-label="Dia anterior">${IC.prev}</button><b>${diaLongo(it.d)}</b><button class="ico" data-d="1" data-id="${it.id}" aria-label="Dia seguinte">${IC.next}</button></span></div>
    ${it.auto ? `<div class="pn-foot"><span class="small muted">O Real lembra da troca nas próximas.</span><button class="link" data-tirar="${it.id}">Tirar da semana</button></div>`
      : '<p class="small muted">O Real lembra da escolha nas próximas. “Não é gasto” serve para transferência sua, estorno ou pagamento da fatura.</p>'}
  </div>`;
}
function linha(it) {
  const op = aberto === it.id;
  const feito = !it.auto && it.g;
  return `<li class="bk-item ${op ? 'open' : ''} ${feito ? 'feito' : ''}" id="it-${it.id}">
    <button class="bk-line" data-abrir="${it.id}" aria-expanded="${op}" aria-controls="pn-${it.id}">
      <span class="nm">${feito ? '<span class="ok-mark" aria-hidden="true">✓ </span>' : ''}${it.nm}</span><span class="val ${it.v < 0 ? 'in' : ''}">${brl(it.v)}</span>
      <span class="meta">${gtag(it)}<span>${dia(it.d)} · ${it.o}</span>${it.ver ? '<span class="tag wn">confira o dia</span>' : ''}${it.conf ? '<span class="tag ok">você lançou, o banco confirmou</span>' : ''}</span>
    </button>${op ? painel(it) : ''}</li>`;
}
function render() {
  const auto = ALL.filter((i) => i.auto && !i.fora);
  const falta = ALL.filter((i) => !i.auto);
  const nFalta = falta.filter((i) => !i.g).length;
  const vis = todos ? auto : auto.slice(0, Math.max(6, auto.findIndex((i) => i.id === aberto) + 1));
  document.getElementById('n-auto').textContent = auto.length;
  document.getElementById('n-falta').textContent = nFalta;
  document.getElementById('n-falta').classList.toggle('todo', nFalta > 0);
  document.getElementById('l-auto').innerHTML = vis.map(linha).join('');
  document.getElementById('mais').hidden = vis.length >= auto.length;
  document.getElementById('mais').textContent = `Ver os outros ${auto.length - vis.length}`;
  document.getElementById('l-falta').innerHTML = falta.map(linha).join('');
  document.getElementById('lead-falta').hidden = nFalta === 0;
  document.getElementById('tudo').hidden = nFalta > 0;
}
function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.innerHTML = `<span>${msg}</span><button data-desfazer>Desfazer</button>`;
  t.hidden = false;
}
function escolher(id, g) {
  const it = ALL.find((i) => i.id === id);
  ultimo = { it, g: it.g, d: it.d, fora: it.fora };
  it.g = g; aberto = null; render();
  toast(g === 'nao' ? 'Não é gasto. Ficou fora da semana.' : `${it.auto ? 'Trocado para' : 'Lançado em'} ${G[g].n}.`);
}
function ligar() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.abrir) { aberto = aberto === b.dataset.abrir ? null : b.dataset.abrir; render(); }
    else if (b.dataset.g) escolher(b.dataset.id, b.dataset.g);
    else if (b.dataset.d) { const it = ALL.find((i) => i.id === b.dataset.id); it.d = Math.min(31, Math.max(1, it.d + Number(b.dataset.d))); it.ver = false; render(); }
    else if (b.dataset.tirar) { const it = ALL.find((i) => i.id === b.dataset.tirar); ultimo = { it, g: it.g, d: it.d, fora: false }; it.fora = true; aberto = null; render(); toast('Tirado da semana.'); }
    else if (b.dataset.desfazer !== undefined && ultimo) { Object.assign(ultimo.it, { g: ultimo.g, d: ultimo.d, fora: ultimo.fora }); ultimo = null; document.getElementById('toast').hidden = true; render(); }
    else if (b.id === 'mais') { todos = true; render(); }
    else if (b.id === 'fechar-aviso') document.getElementById('aviso').hidden = true;
  });
  if (Q.get('aviso') === '0') document.getElementById('aviso').hidden = true;
  const f = Q.get('feito'); // ex.: feito=p5:lazer mostra a linha já respondida, com a mensagem de desfazer
  if (f) { const [id, g] = f.split(':'); escolher(id, g); } else render();
  const alvo = Q.get('rolar'); if (alvo) document.getElementById(alvo)?.scrollIntoView({ block: 'start' });
}
