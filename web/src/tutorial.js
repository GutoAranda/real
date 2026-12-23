// Tutorial de primeiro acesso (DESIGN.md, seção 17; ordem da Claudia, etapa 2): quando ele abre sozinho e as quatro telas.
// Os exemplos são texto fixo daqui: nada deles entra na memória, no aparelho ou na conta. O que fica guardado é só cfg.tut = 1 ("já viu").

import { canon } from './logic.js';

const cheio = (v) => (Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? Object.keys(v).length > 0 : !!v);
const SINC = ['u', 'fu', 'del', 'tut'];
/**
 * A conta não tem nada cadastrado? Na dúvida, a resposta é não: o tutorial nunca abre sozinho para quem já tem dado, nem apagado.
 * docs: { cfg, fixed, goals, plan, of, months }; padrao: a configuração de fábrica; recusado: veio da conta algo que o Real não conseguiu ler.
 * A ida ao mercado que o Manga trouxe sozinho não conta: quem já usa o Manga também tem um primeiro acesso ao Real.
 */
export function contaVazia({ cfg, fixed, goals, plan, of, months }, padrao, recusado = false) {
  if (recusado) return false;
  const semU = (v) => canon(JSON.parse(JSON.stringify(v, (k, x) => (k === 'u' ? undefined : x)))); // canon: a conta devolve os campos em outra ordem
  if (Object.keys(cfg || {}).some((k) => !SINC.includes(k) && (k in padrao ? semU(cfg[k]) !== semU(padrao[k]) : cheio(cfg[k])))) return false;
  if ([cfg, fixed, goals, of, ...Object.values(months || {})].some((d) => cheio(d?.del))) return false; // já teve algo, e apagou
  if (cheio(fixed?.items) || cheio(goals?.items) || Object.values(months || {}).some((m) => cheio(m?.entries))) return false;
  if ((plan?.items || []).some((p) => p.src !== 'manga' || p.entry || p.adj || p.skip)) return false;
  return !Object.keys(of || {}).some((k) => !SINC.includes(k) && cheio(of[k]));
}

const R = (v) => `R$\u00a0${v}`;
const item = (nome, apoio, valor) => `<li class="ln"><span class="nm">${nome}${apoio ? `<span class="s">${apoio}</span>` : ''}</span><span class="num">${valor}</span></li>`;
const lista = (...l) => `<div class="card linhas"><ul class="rows">${l.join('')}</ul></div>`;
export const TELAS = [
  { ex: `<div class="answer"><p class="q">Sobram</p><p class="big num"><small>R$</small>414</p><p class="sub">até domingo</p><p class="hint">Dá uns ${R(82)} por dia.</p></div>`,
    h: 'O Real mostra quanto você pode gastar nesta semana.', p: 'As contas e as metas já foram descontadas.' },
  { ex: lista(item('Mercado Exemplo', 'entrou em Mercado', R('62,40')), item('Loja Exemplo', '<b>espera você</b>', R('38,90'))),
    h: 'O banco traz os gastos. Você confere as dúvidas.', p: 'Sem banco, toque em Lançar.' },
  { ex: lista(item('Responder as dúvidas', 'quando aparecerem', '2 esperam'), item('Fechar a semana', 'uma vez por semana', `sobrou ${R(87)}`), item('Decidir a sobra', 'levar, guardar ou deixar no mês', R(87))),
    h: 'Seu papel: responder as dúvidas, fechar a semana e decidir o que fazer com a sobra.', p: 'Às vezes o Real avisa algo que vale olhar.' },
  { ex: lista(item('Data', '', '22 dez'), item('Valor', '', R('38,90')), item('Descrição', '', 'Loja Exemplo'), item('Código', '', 'exemplo-01')),
    h: 'Seus dados são seus.', p: 'O Real guarda data, valor, descrição e um código de cada lançamento. Dá para desligar o banco em Ajustes.' },
];
/** A moldura das quatro telas e das duas perguntas. */
export const moldura = ({ marca, sair = '', meio, passo = '', pe }) => `<div class="tut"><div class="cima">${marca}${sair}</div><div class="meio">${meio}</div><div class="pe">${passo}${pe}</div></div>`;
/** A tela `n` (1 a 4). `rever`: aberta por Ajustes; só fecha, não leva às perguntas. */
export function telaTutorial(n, { marca, rever = false }) {
  const t = TELAS[n - 1], fim = n === TELAS.length, b = (a, txt, cls = '') => `<button class="btn ${cls}" data-a="${a}">${txt}</button>`;
  return moldura({ marca, sair: b('tutsai', rever ? 'Fechar' : 'Pular', 'sm ghost'), meio: `<div class="ex"><span class="lb">Exemplo, com valores inventados</span>${t.ex}</div><div><h1 tabindex="-1">${t.h}</h1><p>${t.p}</p></div>`,
    passo: `<p class="passo">${n} de ${TELAS.length}</p>`, pe: `<div class="row">${n > 1 ? b('tutvolta', 'Voltar') : ''}${b(fim ? 'tutfim' : 'tutmais', !fim ? 'Continuar' : rever ? 'Fechar' : 'Começar', 'primary')}</div>` });
}
