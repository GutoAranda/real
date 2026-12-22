// Protótipo "Real calmo": só monta a barra e o tema. Nada é salvo.
const Q = new URLSearchParams(location.search);
if (Q.get('tema') === 'dark') document.documentElement.dataset.theme = 'dark';
const S = (d, w = 22) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  semana: S('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>'),
  planos: S('<path d="M4 7l1.5 1.5L8 6M4 13l1.5 1.5L8 12M11.5 7.5H20M11.5 13.5H20M11.5 19H17"/>'),
  mais: S('<path d="M12 5v14M5 12h14"/>'),
  contas: S('<path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9.5 9h5M9.5 13h5"/>'),
  metas: S('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6" fill="currentColor"/>'),
  chev: S('<path d="M9 6l6 6-6 6"/>', 20),
  down: S('<path d="M6 9l6 6 6-6"/>', 16),
  gear: S('<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>'),
  ok: S('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 16),
  dots: S('<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>'),
  prev: S('<path d="M14.5 6l-6 6 6 6"/>', 20), next: S('<path d="M9.5 6l6 6-6 6"/>', 20),
  cal: S('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>', 16),
  leaf: S('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>', 24),
};
const keep = (h) => Q.get('tema') && !h.startsWith('#') ? h + (h.includes('?') ? '&' : '?') + 'tema=' + Q.get('tema') : h;
// "R$" nunca se separa do número na quebra de linha.
const NB = (raiz) => { const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (/R\$ /.test(n.data)) n.data = n.data.replace(/R\$ /g, 'R$\u00a0'); };
function shell(on) {
  NB(document.getElementById('app'));
  const items = [['semana', 'Semana', 'semana.html'], ['planos', 'Planos', 'planos.html'], ['mais', 'Lançar', 'lancar.html'], ['contas', 'Contas', 'contas.html'], ['metas', 'Metas', 'metas.html']];
  const nav = document.getElementById('nav');
  if (nav) nav.innerHTML = `<div class="brand">${IC.leaf} Real</div>` + items.map(([k, t, h]) => `<a href="${keep(h)}" class="${k === on ? 'on' : ''} ${k === 'mais' ? 'add' : ''}" ${k === on ? 'aria-current="page"' : ''}><span class="i">${IC[k]}</span>${t}</a>`).join('') + `<a href="${keep('mes.html')}" class="foot ${on === 'mes' ? 'on' : ''}"><span class="i">${IC.gear}</span>Mês e ajustes</a>`;
  document.querySelectorAll('[data-back]').forEach((e) => { e.innerHTML = `<span class="i">${IC.prev}</span>${e.dataset.back}`; e.href = keep(e.getAttribute('href')); });
  document.querySelectorAll('a[data-k]').forEach((e) => { e.href = keep(e.getAttribute('href')); });
  document.querySelectorAll('[data-ic]').forEach((e) => { e.innerHTML = IC[e.dataset.ic]; });
}
// Teclado desenhado (só para a captura de "teclado aberto" no celular)
function teclado() { document.body.classList.add('kb'); const k = document.createElement('div'); k.className = 'kbd'; k.setAttribute('aria-hidden', 'true'); k.innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'].map((x) => `<span>${x}</span>`).join(''); document.body.appendChild(k); }
