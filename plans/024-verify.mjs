import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

const root = process.cwd();
let passed = 0;
let total = 0;

function check(label, condition) {
  total++;
  if (condition) { console.log(`  \u2713 ${label}`); passed++; }
  else { console.log(`  \u2717 ${label}`); }
}

function read(p) {
  try { return readFileSync(join(root, p), 'utf8'); } catch { return ''; }
}

console.log('=== CHARTE 8.7 Verification ===');

const charte = read('src/charte.css');
check('charte.css contains #FAF8F5', charte.includes('#FAF8F5'));
check('charte.css contains Cormorant Garamond', charte.includes('Cormorant Garamond'));
check('charte.css contains Newsreader', charte.includes('Newsreader'));
check('charte.css contains :root:not', charte.includes(':root:not'));
check('charte.css contains 2px solid #B9965B', charte.includes('2px solid #B9965B'));

const srcIndex = read('src/index.html');
check('src/index.html contains charte.css?v=9.0.1', srcIndex.includes('charte.css?v=9.0.1'));

const siteStyle = read('site/style.css');
check('site/style.css contains #FAF8F5', siteStyle.includes('#FAF8F5'));
check('site/style.css contains 223556', siteStyle.includes('223556'));
check('site/style.css contains B9965B', siteStyle.includes('B9965B'));
check('site/style.css contains Newsreader', siteStyle.includes('Newsreader'));
check('site/style.css contains Cormorant Garamond', siteStyle.includes('Cormorant Garamond'));
check('site/style.css does NOT contain #f8f4ec', !siteStyle.includes('#f8f4ec') && !siteStyle.includes('#F8F4EC'));

const siteIndex = read('site/index.html');
const siteFonctions = read('site/fonctions.html');
check('site/index.html contains style.css?v=9.0.1', siteIndex.includes('style.css?v=9.0.1'));
check('site/index.html contains %23223556', siteIndex.includes('%23223556'));
check('site/fonctions.html contains style.css?v=9.0.1', siteFonctions.includes('style.css?v=9.0.1'));
check('site/fonctions.html contains %23223556', siteFonctions.includes('%23223556'));

const sw = read('site/service-worker.js');
check('service-worker.js contains style.css?v=9.0.1', sw.includes('style.css?v=9.0.1'));
check('service-worker.js contains fonts/', sw.includes('fonts/'));

const fonts = ['cormorant-garamond-400.woff2', 'cormorant-garamond-italic.woff2', 'newsreader-400.woff2', 'newsreader-italic.woff2'];
for (const f of fonts) {
  check(`src/fonts/${f} exists`, existsSync(join(root, 'src/fonts', f)));
  check(`site/fonts/${f} exists`, existsSync(join(root, 'site/fonts', f)));
}

console.log(`\nResult: ${passed}/${total} checks passed`);
process.exit(passed === total ? 0 : 1);