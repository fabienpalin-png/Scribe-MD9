import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = fs.readFileSync(path.join(root, 'src/js/app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
let failures = 0;
const check = (name, ok) => { if (!ok) { failures += 1; console.log('FAIL ' + name); } };

function syntaxCheck() {
  const res = spawnSync(process.execPath, ['--check', path.join(root, 'src/js/app.js')], { encoding: 'utf8' });
  check('app.js syntax', res.status === 0);
  if (res.status !== 0) console.log((res.stderr || '').trim());
}

const groups = {
  sync: () => {
    check('workspace builder', app.includes('async function realBuildWorkspace('));
    check('remote workspace apply', app.includes('async function realApplyWorkspaceRemote('));
    check('sync uses pull and push', app.includes('client.pull(cfg.deviceId)') && app.includes('client.push(cfg.deviceId, pulled.revision, merged)'));
    check('sync stores revision', app.includes('cfg.revision = pushed.revision'));
    check('sync status', app.includes("realCloudStatus('Synchronisé"));
    check('error status', app.includes("realCloudStatus('Échec de synchronisation"));
  },
  hooks: () => {
    check('autosave debounce', app.includes('function scheduleRealSave()') && app.includes('function flushRealSave()'));
    check('online offline listeners', app.includes("window.addEventListener('online'") && app.includes("window.addEventListener('offline'"));
    check('review polling interval', app.includes('setInterval(function () {') && app.includes('syncRealReviewComments(state.docId)'));
    check('cloud sync button', html.includes('id="real-cloud-sync"') && app.includes("on('real-cloud-sync', 'click'"));
  }
};

const mode = process.argv[2] || 'all';
syntaxCheck();
if (mode === 'all' || mode === 'sync') groups.sync();
if (mode === 'all' || mode === 'hooks') groups.hooks();
if (failures > 0) {
  console.log('cloud-sync-app: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('cloud-sync-app: OK');
