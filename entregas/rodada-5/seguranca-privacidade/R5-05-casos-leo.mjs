// Uso: node entregas/rodada-5/seguranca-privacidade/R5-05-casos-leo.mjs   (sai com 0 se todos os casos passam, 1 se algum falha)
import { readFileSync } from 'node:fs';
import { maskDocs } from '../../../web/src/extrato.js';
const { casos } = JSON.parse(readFileSync(new URL('./R5-05-casos-leo.json', import.meta.url), 'utf8'));
let falhas = 0;
for (const c of casos) { const veio = maskDocs(c.entrada), ok = veio === c.esperado; if (!ok) falhas++; console.log(`${ok ? 'passa ' : 'FALHA '} ${c.tipo}\n        entrada:  ${c.entrada}\n        gravado:  ${veio}${ok ? '' : `\n        esperado: ${c.esperado}`}`); }
console.log(`\n${casos.length} casos, ${casos.length - falhas} passam, ${falhas} falham`);
process.exit(falhas ? 1 : 0);
