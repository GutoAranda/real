import test from 'node:test';
import assert from 'node:assert/strict';
import { IRMAOS, irmaos, caminhoIrmao } from './irmaos.js';

test('atalho entre os apps: só caminho absoluto no mesmo endereço vira link', () => {
  for (const ok of ['/treinos/', '/manga/', '/a/b/', '/app-1/', '/app_2/v1.0/']) assert.equal(caminhoIrmao(ok), ok);
  for (const ruim of ['./', '', '/', 'manga/', '/manga', '../manga/', '/../manga/', '//outro.exemplo/', 'https://outro.exemplo/manga/', 'javascript:alert(1)', '/manga/?x=1', '/man ga/', '/./', null, undefined, 3]) assert.equal(caminhoIrmao(ruim), '', String(ruim));
});

test('atalho entre os apps: a pasta vem da configuração de build (VITE_ARANDA e VITE_MANGA) e é vazia por padrão', () => {
  assert.deepEqual(irmaos({}).map((a) => [a.id, a.nome, a.href]), [['aranda', 'Aranda', ''], ['manga', 'Manga', '']]);
  assert.deepEqual(irmaos(undefined).map((a) => a.href), ['', '']);
  assert.deepEqual(irmaos({ VITE_ARANDA: '/pasta-a/', VITE_MANGA: '/pasta-b/' }).map((a) => a.href), ['/pasta-a/', '/pasta-b/']);
  assert.deepEqual(irmaos({ VITE_ARANDA: './', VITE_MANGA: 'https://outro.exemplo/' }).map((a) => a.href), ['', '']);
  // fora do build (aqui, no teste) não há configuração: nenhum atalho
  assert.deepEqual(IRMAOS.map((a) => a.href), ['', '']);
});

test('atalho entre os apps: o caminho não está escrito no código, só na configuração', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const dir = new URL('.', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.endsWith('.test.js'))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    assert.ok(!/['"`]\/(treinos|manga|real)\/['"`#]/.test(src), `${f} traz a pasta de um app escrita no código`);
  }
});
