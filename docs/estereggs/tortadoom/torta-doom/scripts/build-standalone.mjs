// Crea standalone/dist/torta-doom.html (pagina completa, si apre con un doppio clic)
// e standalone/dist/torta-doom.fragment.html (senza <html>/<head>, per pubblicarla come Artifact).
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'standalone', 'dist');
mkdirSync(out, { recursive: true });

const result = await build({
  entryPoints: [join(root, 'standalone', 'entry.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  write: false,
});

// evita che "</script>" dentro il bundle chiuda il tag
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const template = readFileSync(join(root, 'standalone', 'template.html'), 'utf8');
const fragment = template.replace('/*__BUNDLE__*/', () => js);

const full = `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${fragment.split('<main')[0]}</head>
<body>
<main${fragment.split('<main').slice(1).join('<main')}
</body>
</html>
`;

writeFileSync(join(out, 'torta-doom.fragment.html'), fragment);
writeFileSync(join(out, 'torta-doom.html'), full);
console.log(`OK  torta-doom.html  ${(full.length / 1024).toFixed(0)} KB`);
