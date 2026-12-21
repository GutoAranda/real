// A política de conteúdo de index.html: os scripts em linha só rodam se o hash deles estiver na política.
// Este teste trava a regra: quem mudar um script em linha precisa regravar os hashes (node scripts/csp-hash.cjs --gravar).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)?.[1] ?? '';
const dir = (name) => (csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${name} `)) ?? '').split(/\s+/).slice(1);

test('política de conteúdo: todo script em linha está na lista, pelo hash', () => {
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(inline.length >= 1);
  for (const code of inline) assert.ok(dir('script-src').includes(`'sha256-${createHash('sha256').update(code, 'utf8').digest('base64')}'`), 'script em linha fora da política: rode node scripts/csp-hash.cjs --gravar');
});

test('política de conteúdo: sem script solto, sem objeto, sem base, rede só para o site e o Supabase', () => {
  const s = dir('script-src');
  assert.ok(s.includes("'self'") && !s.includes("'unsafe-inline'") && !s.includes("'unsafe-eval'") && !s.some((x) => x === '*' || /^https?:/.test(x)));
  assert.deepEqual(dir('object-src'), ["'none'"]);
  assert.deepEqual(dir('base-uri'), ["'none'"]);
  assert.deepEqual(dir('connect-src'), ["'self'", '%VITE_SUPABASE_URL%']);
  assert.deepEqual(dir('default-src'), ["'self'"]);
  assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<script'), 'a política vem antes de qualquer script');
  assert.ok(!/\son[a-z]+\s*=\s*["']/i.test(html.replace(/<script>[\s\S]*?<\/script>/g, '')), 'sem manipulador de evento em atributo');
});
