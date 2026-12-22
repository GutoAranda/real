import test from 'node:test';
import assert from 'node:assert/strict';
import { IRMAOS, caminhoIrmao } from './irmaos.js';

test('atalho entre os apps: só caminho absoluto no mesmo endereço vira link', () => {
  for (const ok of ['/treinos/', '/manga/', '/a/b/', '/app-1/', '/app_2/v1.0/']) assert.equal(caminhoIrmao(ok), ok);
  for (const ruim of ['./', '', '/', 'manga/', '/manga', '../manga/', '/../manga/', '//outro.exemplo/', 'https://outro.exemplo/manga/', 'javascript:alert(1)', '/manga/?x=1', '/man ga/', '/./', null, undefined, 3]) assert.equal(caminhoIrmao(ruim), '', String(ruim));
});

test('atalho entre os apps: a constante tem os dois irmãos, com o base como está no vite.config de cada um', () => {
  assert.deepEqual(IRMAOS.map((a) => a.id), ['aranda', 'manga']);
  for (const a of IRMAOS) { assert.equal(typeof a.nome, 'string'); assert.equal(typeof a.base, 'string'); }
});
