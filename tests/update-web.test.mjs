import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const htaccess = read('server/.htaccess');
const html = read('src/index.html');
const app = read('src/js/app.js');
const cloud = read('src/js/cloud.js');
const convert = read('src/js/convert.js');

let failures = 0;
const check = (name, ok) => { if (!ok) { failures += 1; console.log('FAIL ' + name); } };

const groups = {
  cacheHeaders: () => {
    check('htaccess no-cache', htaccess.includes('Cache-Control') && htaccess.includes('no-cache, no-store, must-revalidate'));
    check('htaccess html/js/css', htaccess.includes('html|js|css'));
  },
  html: () => {
    check('html versioned app.js', /js\/app\.js\?v=9\.0\.\d+/.test(html));
    check('html versioned maquette css', /style\.css\?v=9\.0\.\d+/.test(html));
    check('html no legacy md8 css', !html.includes('app.css') && !html.includes('md9.css'));
    check('html maquette shell', html.includes('id="stage"') && html.includes('id="app"') && html.includes('id="docTitle"'));
  },
  modules: () => {
    check('app storage import', app.includes("import { storage, newId } from './storage.js?v=9.0.0';"));
    check('app convert import', app.includes("from './convert.js?v=9.0.0'"));
    check('app cloud import', app.includes("from './cloud.js?v=9.0.0'"));
    check('app version import', app.includes("from './version.js?v=9.0.0'"));
    check('cloud-auth import', cloud.includes("from './cloud-auth.js?v=9.0.0'"));
    check('convert imports', convert.includes("from './markdown.js?v=9.0.0'") && convert.includes("from './zip.js?v=9.0.0'"));
  },
  desktop: () => {
    check('tauri frontend src', read('src-tauri/tauri.conf.json').includes('"frontendDist": "../src"'));
    check('maquette assets present', fs.existsSync(path.join(root, 'src/assets/logo.png')) && fs.existsSync(path.join(root, 'src/assets/logo-dark.png')));
  }
};

const order = ['cacheHeaders', 'html', 'modules', 'desktop'];
const mode = process.argv[2] || 'all';
if (mode === 'all') {
  for (const key of order) groups[key]();
} else {
  const idx = order.indexOf(mode);
  if (idx < 0) { console.log('unknown mode: ' + mode); process.exit(2); }
  for (let i = 0; i <= idx; i++) groups[order[i]]();
}
if (failures > 0) {
  console.log('update-web: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('update-web: OK');
