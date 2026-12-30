import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const html = read('src/index.html');
const css = read('src/md9.css');
const app = read('src/js/app.js');

let failures = 0;
const check = (name, ok) => { if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('body class md9', html.includes('<body class="app-mode md9">'));
const idxAppCss = html.indexOf('app.css?v=9.0.0');
const idxMd9Css = html.indexOf('md9.css?v=9.0.0');
check('md9.css loaded after app.css', idxAppCss > 0 && idxMd9Css > idxAppCss);
check('tokens bg/ink/line', css.includes('--bg: #fcfcfb') && css.includes('--ink: #1e1e1c') && css.includes('--line: #ecece8'));
check('editor defaults', css.includes('--editor-size: 17px') && css.includes('--page-width: 680px'));
check('dark overrides', /html\.dark body\.md9[\s\S]*--bg: #171716/.test(css));
check('topbar ids', html.includes('id="m9-sidebar-toggle"') && html.includes('id="m9-sync"') && html.includes('id="m9-new-btn"') && html.includes('id="m9-review-btn"') && html.includes('id="m9-code-btn"') && html.includes('id="m9-menu-btn"'));
check('doc title in page', /<article class="page" id="editor-page">[\s\S]*id="doc-title"/.test(html) && !/editor-top-title editable-title" id="doc-title"/.test(html));
check('statusbar', html.includes('class="editor-foot statusbar"') && html.includes('id="m9-status-words"') && html.includes('id="foot-status"'));
check('menu three groups', html.includes('m9-menu-title">Fichier') && html.includes('m9-menu-title">Écrire') && html.includes('m9-menu-title">Compte'));
check('brand ScribeMD 9', html.includes('<span class="brand-name">ScribeMD 9</span>'));
check('right click add (no add buttons)', css.includes('#side-new-doc-btn') && css.includes('display: none !important') && app.includes('data-list-menu-action="new-doc"'));
check('share link removed', !app.includes('openShareLinkDialog') && !app.includes('Lien de partage') && !html.includes('Lien de partage'));
check('review link per document', app.includes('REVIEW_LINKS_STORAGE_KEY') && app.includes('async function openReviewLinkDialog(') && app.includes('syncHostedReviewComments'));

if (failures > 0) {
  console.log('md9-shell: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-shell: OK');
