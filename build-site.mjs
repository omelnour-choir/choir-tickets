// Bundles the site into public/ for the ticket server to serve.
import * as esbuild from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

mkdirSync('public', { recursive: true });

await esbuild.build({
    entryPoints: ['site/src/main.tsx'],
    outdir: 'public',
    entryNames: 'app',
    bundle: true,
    minify: true,
    sourcemap: false,
    format: 'iife',
    target: ['es2020'],
    jsx: 'automatic',
    loader: { '.png': 'file', '.jpg': 'file', '.woff2': 'file', '.svg': 'file' },
    alias: { '@instinct/files': './site/src/files-shim.tsx' },
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'info',
});

/* the bundles keep their names, so the page asks for a new address whenever
   they change; otherwise a phone that already loaded the site keeps the old one */
const stamp = (file) => createHash('sha1').update(readFileSync(`public/${file}`)).digest('hex').slice(0, 8);
const jsVersion = stamp('app.js');
const cssVersion = stamp('app.css');

writeFileSync(
    'public/index.html',
    `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#15161a" />
    <title>كورال أم النور — حجز تذاكر حفلة الصليب والقيامة</title>
    <link rel="stylesheet" href="/app.css?v=${cssVersion}" />
  </head>
  <body>
    <div id="root"></div>
    <script src="/app.js?v=${jsVersion}" defer></script>
  </body>
</html>
`,
);
console.log('site built into public/');
