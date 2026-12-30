import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const siteIndex = read('site/index.html');
const siteConfig = read('site/config.js');
const siteJs = read('site/site.js');
const siteCss = read('site/style.css');
const manifest = JSON.parse(read('site/manifest.webmanifest'));

let failures = 0;
const check = (name, ok) => { if (!ok) { failures += 1; console.log('FAIL ' + name); } };

const groups = {
  config: () => {
    check('site cloud url MD-Cloud', siteConfig.includes("cloudUrl: '/MD-Cloud'"));
    check('site app url MD-Cloud', siteConfig.includes("appUrl: '/MD-Cloud/'"));
    check('site github configured', siteConfig.includes('github:') && siteConfig.includes('github.com'));
    check('site installer 9.0.0', siteConfig.includes('ScribeMD_9.0.0_x64-setup.exe'));
  },
  html: () => {
    check('site brand ScribeMD 9', siteIndex.includes('ScribeMD 9') && !siteIndex.includes('ScribeMD 8'));
    check('github section', siteIndex.includes('id="github"') && siteIndex.includes('btn-github'));
    check('github stats placeholders', siteIndex.includes('id="gh-stars"') && siteIndex.includes('id="gh-branch"') && siteIndex.includes('id="gh-updated"'));
    check('site css github styles', siteCss.includes('.github-card') && siteCss.includes('.btn-github'));
  },
  js: () => {
    check('site github api fetch', siteJs.includes('api.github.com/repos/') && siteJs.includes('gh-stars'));
    check('site update fetch', siteJs.includes("cloudUrl + '/update.php'"));
    check('site request form', siteJs.includes("cloudUrl || '') + '/request.php'"));
    check('site version fallback 9', siteJs.includes("'9.0'"));
    check('manifest ScribeMD 9', manifest.name === 'ScribeMD 9');
  }
};

const order = ['config', 'html', 'js'];
const mode = process.argv[2] || 'all';
if (mode === 'all') {
  for (const key of order) groups[key]();
} else {
  const idx = order.indexOf(mode);
  if (idx < 0) { console.log('unknown mode: ' + mode); process.exit(2); }
  for (let i = 0; i <= idx; i++) groups[order[i]]();
}
if (failures > 0) {
  console.log('cloud-web: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('cloud-web: OK');
