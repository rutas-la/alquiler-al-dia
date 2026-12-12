// Builds a single self-contained HTML demo from `npx expo export --platform web` (dist/).
// Inlines the JS bundle and turns every bundled image into a data: URI so the file works anywhere.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'dist';
const out = process.argv[3] ?? 'demo/index.html';
let html = readFileSync(join(dist, 'index.html'), 'utf8');
const jsDir = join(dist, '_expo/static/js/web');
const jsFile = readdirSync(jsDir).find((f) => f.endsWith('.js'));
let js = readFileSync(join(jsDir, jsFile), 'utf8');
js = js.replace(/"(\/assets\/[^"]+?\.(png|jpg|ttf))"/g, (all, p, ext) => {
  const file = join(dist, decodeURIComponent(p));
  if (!existsSync(file)) return all;
  const mime = ext === 'ttf' ? 'font/ttf' : `image/${ext === 'jpg' ? 'jpeg' : ext}`;
  return JSON.stringify(`data:${mime};base64,${readFileSync(file).toString('base64')}`);
});
// an inline script cannot be deferred: run it at the end of <body>, once #root exists
html = html.replace(/<script src="[^"]+" defer><\/script>/, '');
// the router reads the URL path: wherever the file is hosted, start at "/"
html = html.replace('</body>', () => `<script>window.__DEMO_PRO__=/[?&]pro=1/.test(location.search);try{history.replaceState(null,'','/')}catch(e){}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body>`);
html = html.replace(/<link rel="icon"[^>]*>/, '');
html = html.replace('<title>', '<meta name="description" content="Demo de Dulce Cuenta: costos y pedidos para repostería">\n<title>');
html = html.replace('<title>Dulce Cuenta</title>', '<title>Dulce Cuenta</title>\n<meta name="claude:search" content="Demo interactiva de una app móvil en español para reposteras que venden desde casa. Se cargan ingredientes y recetas para ver el costo real y el precio sugerido, y se anotan pedidos con seña, saldo y presupuesto por WhatsApp. Pantalla de teléfono rosa con pestañas de pedidos, recetas, insumos y ganancias; parecida a una calculadora de costos de repostería.">');
writeFileSync(out, html);
console.log(`demo written: ${out} (${(html.length / 1024 / 1024).toFixed(1)} MB)`);
