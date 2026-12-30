import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const readOpt = (rel) => { const p = path.join(root, rel); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''; };
const app = read('src/js/app.js');
const html = read('src/index.html');
const css = read('src/style.css');
const pkg = JSON.parse(read('package.json'));
const conf = JSON.parse(read('src-tauri/tauri.conf.json'));
const cargo = read('src-tauri/Cargo.toml');
const version = read('src/js/version.js');
const updatePhp = read('server/update.php');
const lib = read('src-tauri/src/lib.rs');
const updater = readOpt('src-tauri/src/update_commands.rs');

let failures = 0;
const check = (name, ok) => { if (!ok) { failures += 1; console.log('FAIL ' + name); } };

function syntaxCheck() {
  const res = spawnSync(process.execPath, ['--check', path.join(root, 'src/js/app.js')], { encoding: 'utf8' });
  check('app.js syntax', res.status === 0);
  if (res.status !== 0) console.log((res.stderr || '').trim());
}

const groups = {
  versions: () => {
    check('package version', pkg.version === '9.0.0');
    check('tauri version', conf.version === '9.0.0');
    check('cargo version', /version\s*=\s*"9\.0\.0"/.test(cargo));
    check('app version', version.includes("APP_VERSION = '9.0.0'") && version.includes("APP_BUILD = '20261230-0430'"));
    check('update fallback build', updatePhp.includes("'build' => '',"));
  },
  rust: () => {
    check('rust module declared', lib.includes('mod update_commands;'));
    check('rust command exposed', lib.includes('update_commands::md_update_install'));
    check('rust installer command', updater.includes('pub fn md_update_install') && updater.includes('curl') && updater.includes('ScribeMD-setup.exe'));
    check('rust auto restart', updater.includes('spawn_restart_helper') && updater.includes('WaitForExit') && updater.includes('Start-Process'));
  },
  ui: () => {
    check('update check in settings', html.includes('id="real-update-check"') && html.includes('id="real-update-status"'));
    check('version in about', html.includes('ScribeMD 9') && html.includes('Version 9.0.0'));
    check('maquette css loaded', html.includes('style.css?v=9.0.0') && css.includes('.settings-card'));
  },
  logic: () => {
    check('real update check handler', app.includes("on('real-update-check', 'click'") && app.includes('/update.php'));
    check('version imported', app.includes("import { APP_VERSION, APP_BUILD } from './version.js?v=9.0.0';"));
    check('update card displays download', app.includes('Version publiée :'));
    check('maquette bridge present', app.includes('function initRealApp(') && app.includes('function flushRealSave('));
  },
  check: () => {
    check('update endpoint checked', app.includes('REAL_CLOUD_DEFAULT + \'/update.php\''));
    check('settings modal markup', html.includes('id="settingsLayer"') && html.includes('data-spanel="apropos"'));
  },
  events: () => {
    check('update button bound', app.includes('real-update-check') && app.includes('real-update-status'));
    check('cloud endpoint default', app.includes("const REAL_CLOUD_DEFAULT = 'https://arts-vivants.fr/MD-Cloud'"));
  }
};

const order = ['versions', 'rust', 'ui', 'logic', 'check', 'events'];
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
  console.log('update: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('update: OK');
