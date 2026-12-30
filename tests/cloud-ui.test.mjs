import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const app = read('src/js/app.js');
const html = read('src/index.html');
const css = read('src/style.css');

let failures = 0;
const check = (name, ok) => { if (!ok) { failures += 1; console.log('FAIL ' + name); } };

function syntaxCheck() {
  const res = spawnSync(process.execPath, ['--check', path.join(root, 'src/js/app.js')], { encoding: 'utf8' });
  check('app.js syntax', res.status === 0);
  if (res.status !== 0) console.log((res.stderr || '').trim());
}

const groups = {
  constants: () => {
    check('cloud client import', app.includes("import { normalizeServerUrl, createCloudClient } from './cloud.js?v=9.0.0';"));
    check('cloud default url', app.includes("const REAL_CLOUD_DEFAULT = 'https://arts-vivants.fr/MD-Cloud';"));
    check('cloud config storage', app.includes("const REAL_CLOUD_LS = 'scribemd_cloud_cfg_v1';"));
    check('review api used', app.includes('md8_review_api.php?action='));
  },
  render: () => {
    check('cloud status helper', app.includes('function realCloudStatus(') && app.includes('function realCloudRefreshUi('));
    check('cloud sync function', app.includes('async function realCloudSync(') && app.includes('function realBuildWorkspace('));
    check('devices function', app.includes("on('real-cloud-devices', 'click'") && app.includes('listDevices()'));
    check('cloud client factory', app.includes('function realCloudClientFor('));
  },
  auth: () => {
    check('request link button', app.includes("on('real-cloud-request', 'click'") && app.includes('requestLoginLink('));
    check('exchange login link', app.includes("on('real-cloud-connect', 'click'") && app.includes('exchangeLoginLink('));
    check('disconnect', app.includes("on('real-cloud-disconnect', 'click'") && app.includes('logout()'));
    check('no legacy password login', !html.includes('cloud-password'));
  },
  data: () => {
    check('review link public', app.includes('function openRealReviewLinkDialog(') && app.includes('function syncRealReviewComments('));
    check('review link stored per document', app.includes("localStorage.getItem('scribemd_review_links_v1')"));
    check('comments persisted', app.includes("'doc_comments_'") && app.includes('function saveRealComments('));
    check('share link removed', !app.includes('share.php') && !app.includes('Lien de partage'));
  },
  html: () => {
    check('cloud url input', html.includes('id="real-cloud-url"'));
    check('cloud email input', html.includes('id="real-cloud-email"'));
    check('cloud link input', html.includes('id="real-cloud-link"'));
    check('cloud buttons', html.includes('id="real-cloud-request"') && html.includes('id="real-cloud-connect"') && html.includes('id="real-cloud-sync"') && html.includes('id="real-cloud-disconnect"'));
    check('export json buttons', html.includes('id="real-export-all"') && html.includes('id="real-import-all"'));
    check('real modal styles', css.includes('.real-modal-card') && css.includes('.real-cloud-actions'));
  }
};

const order = ['constants', 'render', 'auth', 'data', 'html'];
const mode = process.argv[2] || 'all';
if (mode === 'all') {
  syntaxCheck();
  for (const key of order) groups[key]();
} else {
  const idx = order.indexOf(mode);
  if (idx < 0) { console.log('unknown mode: ' + mode); process.exit(2); }
  syntaxCheck();
  for (let i = 0; i <= idx; i++) groups[order[i]]();
}
if (failures > 0) {
  console.log('cloud-ui: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('cloud-ui: OK');
