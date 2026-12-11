// Bouwt de webversie en zet hem in /app/ van de site.
// Gebruik (vanuit de site-map):  node _build/webapp/build-webapp.mjs
// App-bron: C:\Projecten\Matchtracker-build (of MT_APP_DIR). NOOIT het Android-project zelf gebruiken.
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = resolve(here, '..', '..');
const appRoot = resolve(process.env.MT_APP_DIR || 'C:/Projecten/Matchtracker-build');
const outDir = join(appRoot, 'dist-web');
const target = join(siteRoot, 'app');

if (/[\\/]Matchtracker[\\/]?$/i.test(appRoot)) {
  throw new Error('Weigering: dit is het Android-project. Gebruik een kopie (Matchtracker-build).');
}
if (!existsSync(join(appRoot, 'node_modules'))) {
  throw new Error(`Eerst "npm ci" draaien in ${appRoot}`);
}

const vite = join(appRoot, 'node_modules', 'vite', 'bin', 'vite.js');
execFileSync(process.execPath, [vite, 'build', '--config', join(here, 'vite.web.config.mjs')], {
  cwd: appRoot, // Tailwind van de app zoekt ./index.html en ./src vanaf hier
  stdio: 'inherit',
});

// Teller (GoatCounter): vite.web.config.mjs voegt de tag in index.html in, vóór de vingerafdruk van sw.js
// wordt berekend (zo krijgt de service worker bij een wijziging vanzelf een nieuwe cacheversie).
// Hier wordt gecontroleerd dat hij er precies één keer in staat, mét het juiste eindpunt, en dat
// sw.js externe adressen (count.js, het teladres) niet in zijn offline-lijst heeft.
const GOATCOUNTER_SCRIPT = 'https://gc.zgo.at/count.js';
const GOATCOUNTER_ENDPOINT = 'https://match-tracker.goatcounter.com/count';
const builtHtml = readFileSync(join(outDir, 'index.html'), 'utf8');
const builtSw = readFileSync(join(outDir, 'sw.js'), 'utf8');
if ((builtHtml.match(/<script data-mt-goatcounter>/g) || []).length !== 1
  || !builtHtml.includes(`'${GOATCOUNTER_SCRIPT}'`) || !builtHtml.includes(`'${GOATCOUNTER_ENDPOINT}'`)
  || !builtHtml.includes('no_events: true')) {
  throw new Error('Webbuild: de GoatCounter-tag staat niet (precies één keer) in index.html. Zie vite.web.config.mjs.');
}
const precache = /const PRECACHE = (\[[\s\S]*?\]);/.exec(builtSw);
if (!precache || JSON.parse(precache[1]).some((u) => !u.startsWith('/'))) {
  throw new Error('Webbuild: sw.js heeft een extern adres in de offline-lijst (of de lijst is niet gevonden).');
}

rmSync(target, { recursive: true, force: true });
cpSync(outDir, target, { recursive: true });
console.log(`Webapp gekopieerd naar ${target}:`, readdirSync(target).join(', '));
console.log('GoatCounter-tag in app/index.html: aanwezig (alleen paginalading, geen events).');
