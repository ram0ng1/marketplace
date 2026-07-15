// Gate de escala do design system do Marketplace.
// Falha o CI se aparecer font-size ou border-radius com px cru fora do
// common/tokens.less. Todo tamanho de fonte e raio deve sair de um token
// --mp-fs-* / --mp-radius-* (fonte única em less/common/tokens.less).
//
// Roda via `npm run lint:less` (parte do `npm run verify`).
// Para valores legítimos fora da escala, adicione um token novo em
// tokens.less em vez de reintroduzir o literal.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const LESS_DIR = fileURLToPath(new URL('../../less', import.meta.url));
const ALLOW = new Set(['common/tokens.less']); // fonte da verdade

// font-size com px cru; border-radius single-value com px cru (multivalor
// de cantos e `50%` de círculos ficam de fora — não são alvo da escala).
const RULES = [
  { name: 'font-size', re: /font-size:\s*[\d.]+px(?=\s*(!important)?\s*[;}])/g },
  { name: 'border-radius', re: /border-radius:\s*[\d.]+px(?=\s*(!important)?\s*[;}])/g },
];

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.less')) out.push(p);
  }
  return out;
}

const violations = [];
for (const file of walk(LESS_DIR)) {
  const rel = relative(LESS_DIR, file).replace(/\\/g, '/');
  if (ALLOW.has(rel)) continue;
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    for (const rule of RULES) {
      rule.re.lastIndex = 0;
      const m = rule.re.exec(line);
      if (m) violations.push(`  less/${rel}:${i + 1}  ${m[0].trim()}`);
    }
  });
}

if (violations.length) {
  console.error(`\n✖ ${violations.length} tamanho(s) em px cru fora de tokens.less:\n`);
  console.error(violations.join('\n'));
  console.error('\nUse os tokens --mp-fs-* / --mp-radius-* (less/common/tokens.less).');
  console.error('Se o valor for legítimo, adicione um degrau novo lá — não reintroduza o literal.\n');
  process.exit(1);
}
console.log('✓ escala do DS: nenhum font-size/border-radius em px cru fora de tokens.less');
