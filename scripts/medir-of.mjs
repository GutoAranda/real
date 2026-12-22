// Mede, em dois meses fictícios seguidos, quantos lançamentos do banco o Real lança sozinho e quantos pedem ação do dono.
// Uso: node scripts/medir-of.mjs [--gravar]   (--gravar: salva o resultado em entregas/open-finance/backend/, com o hash do commit)
// O conjunto e o roteiro de respostas são fixos e fictícios (web/src/of-demo.js). Nenhuma rede, nenhum dado real.
// O número sai como é: não há meta combinada antes. Limites desta medição, ditos no próprio resultado:
// - o Real começa sem nenhuma regra ensinada (pior caso); o app busca uma vez por dia e o banco entrega com um dia de atraso;
// - as respostas são as de um roteiro, não as de uma pessoa; conta e banco de verdade não foram usados.
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { simular, transacoes } from '../web/src/of-demo.js';

const { meses, estado, recusados } = simular();
const hash = (() => { try { return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim(); } catch (e) { return 'sem-git'; } })();
const sujo = (() => { try { return execSync('git status --porcelain -- web/src supabase scripts/medir-of.mjs', { encoding: 'utf8' }).trim() ? ' (com alterações não commitadas)' : ''; } catch (e) { return ''; } })();
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '-');
const lista = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'nenhum';
const linhas = [`Medição do Open Finance em dois meses fictícios (commit ${hash}${sujo}; ${transacoes().length} transações)`, ''];
for (const [ym, m] of Object.entries(meses).sort()) {
  linhas.push(`${ym}: recebidos ${m.recebidos} | entraram sozinhos ${m.sozinho} (${pct(m.sozinho, m.recebidos)}) | foram para a fila ${m.perguntas} (${pct(m.perguntas, m.recebidos)}) | respostas que o dono deu ${m.respostas} | resolvidos pela resposta de outro ${m.resolvidosPorOutraResposta}`);
  linhas.push(`  sozinhos, por destino: ${lista(m.porDestino)}`);
  linhas.push(`  fila, por motivo: ${lista(m.porMotivo)}`);
  linhas.push(`  em reais: recebido ${(m.centavos.recebido / 100).toFixed(2)} = sozinho ${(m.centavos.sozinho / 100).toFixed(2)} + fila ${(m.centavos.fila / 100).toFixed(2)}${m.centavos.recebido === m.centavos.sozinho + m.centavos.fila ? '' : '  << NÃO FECHA'}`);
}
linhas.push('', `No fim: fila ${estado.of.fila.length}, regras de grupo ensinadas ${Object.keys(estado.cfg.rules).filter((k) => !k.startsWith('#')).length}, apelidos de fixa ${Object.keys(estado.cfg.fixAlias).length}, recusados pelo validador ${recusados}`);
linhas.push('Legenda: entrou = gasto com grupo ensinado; plano = fechou um planejado; casou = era o lançamento feito à mão; fixa = marcou fixa ou parcela como paga;', '  renda = salário que confirma a renda; nao = não é gasto (transferência sua, fatura, rendimento); estorno = desfez a compra.');
const texto = linhas.join('\n');
console.log(texto);
if (process.argv.includes('--gravar')) {
  mkdirSync(new URL('../entregas/open-finance/backend/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../entregas/open-finance/backend/medir-of-${hash}.txt`, import.meta.url), `${texto}\n`);
  writeFileSync(new URL(`../entregas/open-finance/backend/medir-of-${hash}.json`, import.meta.url), `${JSON.stringify({ commit: hash, meses }, null, 1)}\n`);
}
const fecha = Object.values(meses).every((m) => m.centavos.recebido === m.centavos.sozinho + m.centavos.fila);
process.exit(fecha && estado.of.fila.length === 0 ? 0 : 1);
