// Bundles the site into public/ for the ticket server to serve.
import * as esbuild from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';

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

writeFileSync(
    'public/index.html',
    `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#15161a" />
    <title>كورال أم النور — حجز تذاكر حفلة الصليب والقيامة</title>
    <link rel="stylesheet" href="/app.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="/app.js" defer></script>
  </body>
</html>
`,
);
console.log('site built into public/');
