# Plan 022b - attachLongPress : mode maintien avec glissement (rattrapage plan 022)

Status: TODO

## Goal
Le plan 022 a branche `hold: true` et les aides `docBodyHoldStart/Drag/Move/End` sur l'appui long de `docBody`, mais `attachLongPress` n'a pas ete remplace : le minuteur appelle encore `handler` immediatement et ignore `hold`, `onHold`, `onHoldDrag`, `onHoldMove`, `onHoldEnd`. Remplacer `attachLongPress` par la version a etats (minuteur -> maintien `armed` -> glissement `dragging`) pour que l'appui long immobile ouvre le menu au relachement et que l'appui long glisse selectionne. Ajouter un test comportemental vm a 6 cas qui extrait la fonction de `src/js/app.js` et simule pointeur + minuteur.

## Context
- Projet MD9/v1. `src/js/app.js` est un module navigateur, non importable sous Node ; `attachLongPress` va de `function attachLongPress(el, handler, opts = {}) {` a la ligne vide avant `function openWordContext(target, x, y) {` (vers la ligne 3715).
- Le call site `docBody` (vers la ligne 3910) passe deja `{ anyTouch: true, hold: true, onHold: docBodyHoldStart, onHoldDrag: docBodyHoldDrag, onHoldMove: docBodyHoldMove, onHoldEnd: docBodyHoldEnd }` ; les autres call sites passent `{ anyTouch: true }` sans `hold` et doivent garder le menu au minuteur.
- `tests/md9-touch.test.mjs` (17 controles) verifie deja la presence de `handler(target, sx, sy);` et `Math.abs(e.clientX - sx) > 12` ; la nouvelle version doit garder ces deux chaines.
- `ghostClick` passe a `true` quand le menu est ouvert (`fire`), `lastLongPressAt` est mis a jour au meme moment.

## Files allowed
- modify: `src/js/app.js`
- create: `tests/md9-longpress.test.mjs`

## Out of scope
- `src/style.css`, `src/index.html`, `tests/md9-touch.test.mjs`, les aides `docBodyHold*`, les autres call sites, le serveur, la version.

## Steps

### [ ] Step 1 - Remplacer attachLongPress par la version a etats (app.js)

- File: `src/js/app.js` (modify)
- Change: Replace exactly:

```js
function attachLongPress(el, handler, opts = {}) {
  let timer = null, sx = 0, sy = 0, target = null;
  const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
  el.addEventListener('pointerdown', (e) => {
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (e.button !== 0) return;
    if (state.size !== 'small' && !(opts.anyTouch && touch)) return;
    cancel();
    sx = e.clientX; sy = e.clientY; target = e.target;
    timer = setTimeout(() => {
      timer = null;
      lastLongPressAt = Date.now();
      ghostClick = true;
      handler(target, sx, sy);
    }, touch ? 450 : 800);
  });
  el.addEventListener('pointermove', (e) => {
    if (timer && (Math.abs(e.clientX - sx) > 12 || Math.abs(e.clientY - sy) > 12)) cancel();
  });
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointercancel', cancel);
}
```

with:

```js
function attachLongPress(el, handler, opts = {}) {
  let timer = null, sx = 0, sy = 0, target = null, lx = 0, ly = 0;
  let armed = false, dragging = false;
  const cancelTimer = () => { if (timer) { clearTimeout(timer); timer = null; } };
  const reset = () => { cancelTimer(); armed = false; dragging = false; };
  const fire = () => { lastLongPressAt = Date.now(); ghostClick = true; handler(target, sx, sy); };
  el.addEventListener('pointerdown', (e) => {
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (e.button !== 0) return;
    if (state.size !== 'small' && !(opts.anyTouch && touch)) return;
    reset();
    sx = e.clientX; sy = e.clientY; lx = sx; ly = sy; target = e.target;
    timer = setTimeout(() => {
      timer = null;
      if (!opts.hold) { fire(); return; }
      lastLongPressAt = Date.now();
      if (opts.onHold) opts.onHold(target, sx, sy);
      armed = true;
    }, touch ? 450 : 800);
  });
  el.addEventListener('pointermove', (e) => {
    lx = e.clientX; ly = e.clientY;
    if (timer) {
      if (Math.abs(e.clientX - sx) > 12 || Math.abs(e.clientY - sy) > 12) cancelTimer();
      return;
    }
    if (!armed) return;
    if (!dragging) {
      if (Math.abs(e.clientX - sx) <= 8 && Math.abs(e.clientY - sy) <= 8) return;
      if (opts.onHoldDrag && opts.onHoldDrag(sx, sy) === false) { armed = false; return; }
      dragging = true;
    }
    if (opts.onHoldMove) opts.onHoldMove(lx, ly);
  });
  el.addEventListener('pointerup', () => {
    cancelTimer();
    if (dragging) { dragging = false; armed = false; if (opts.onHoldEnd) opts.onHoldEnd(lx, ly); return; }
    if (armed) { armed = false; fire(); }
  });
  el.addEventListener('pointercancel', () => {
    cancelTimer();
    if (dragging) { dragging = false; armed = false; if (opts.onHoldEnd) opts.onHoldEnd(lx, ly); return; }
    if (armed) { armed = false; fire(); }
  });
}
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'opts.onHoldDrag') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'const fire = () => { lastLongPressAt = Date.now(); ghostClick = true; handler(target, sx, sy); };') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'if (armed) { armed = false; fire(); }')) { 'lp-hold=ok' } else { Write-Output 'lp-hold=KO'; exit 1 }` -> expected: `lp-hold=ok`

### [ ] Step 2 - Test comportemental de l'appui long (tests/md9-longpress.test.mjs)

- File: `tests/md9-longpress.test.mjs` (create)
- Change: Create the file with exactly this content:

```js
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const appSrc = read('src/js/app.js');
const start = appSrc.indexOf('function attachLongPress(');
const stop = appSrc.indexOf('\nfunction openWordContext(', start);
if (start < 0 || stop < 0) { console.log('md9-longpress: attachLongPress introuvable'); process.exit(1); }
const fnSrc = appSrc.slice(start, stop).trim();

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

function setup() {
  let now = 0, seq = 0;
  const timers = new Map();
  const ctx = {
    state: { size: 'small' },
    lastLongPressAt: 0,
    ghostClick: false,
    setTimeout: (fn, ms) => { const id = ++seq; timers.set(id, { fn, at: now + ms }); return id; },
    clearTimeout: (id) => { timers.delete(id); }
  };
  const attachLongPress = vm.runInNewContext(fnSrc + '\n;attachLongPress', ctx);
  const advance = (ms) => {
    now += ms;
    for (const [id, t] of [...timers]) { if (t.at <= now) { timers.delete(id); t.fn(); } }
  };
  const makeEl = () => {
    const ls = {};
    return {
      addEventListener(type, fn) { (ls[type] || (ls[type] = [])).push(fn); },
      fire(type, e) { (ls[type] || []).forEach((f) => f(e)); }
    };
  };
  return { ctx, attachLongPress, advance, makeEl };
}
const ev = (x, y, extra = {}) => Object.assign({ button: 0, pointerType: 'touch', clientX: x, clientY: y, target: { id: 't' } }, extra);

// 1. maintien immobile : menu au relachement seulement
{
  const { attachLongPress, advance, makeEl, ctx } = setup();
  const el = makeEl(); const log = [];
  attachLongPress(el, (t, x, y) => log.push('menu:' + x + ',' + y), {
    anyTouch: true, hold: true,
    onHold: () => log.push('hold'),
    onHoldDrag: () => { log.push('drag'); return true; },
    onHoldMove: (x, y) => log.push('move:' + x + ',' + y),
    onHoldEnd: (x, y) => log.push('end:' + x + ',' + y)
  });
  el.fire('pointerdown', ev(10, 10));
  advance(449);
  const before = log.join('|');
  advance(1);
  const armed = log.join('|');
  el.fire('pointerup', ev(10, 10));
  check('maintien immobile : menu au relachement', before === '' && armed === 'hold' && log.join('|') === 'hold|menu:10,10' && ctx.ghostClick === true);
}

// 2. maintien puis glissement : selection etendue, menu a la fin seulement
{
  const { attachLongPress, advance, makeEl } = setup();
  const el = makeEl(); const log = [];
  attachLongPress(el, (t, x, y) => log.push('menu'), {
    anyTouch: true, hold: true,
    onHold: () => log.push('hold'),
    onHoldDrag: () => { log.push('drag'); return true; },
    onHoldMove: (x, y) => log.push('move:' + x + ',' + y),
    onHoldEnd: (x, y) => log.push('end:' + x + ',' + y)
  });
  el.fire('pointerdown', ev(10, 10));
  advance(450);
  el.fire('pointermove', ev(14, 12));
  const small = log.join('|');
  el.fire('pointermove', ev(40, 12));
  el.fire('pointermove', ev(55, 14));
  el.fire('pointerup', ev(55, 14));
  check('glissement : selection etendue, pas de menu', small === 'hold' && log.join('|') === 'hold|drag|move:40,12|move:55,14|end:55,14');
}

// 3. glissement refuse (pas de mot sous le doigt) : rien, le scroll reste possible
{
  const { attachLongPress, advance, makeEl } = setup();
  const el = makeEl(); const log = [];
  attachLongPress(el, () => log.push('menu'), {
    anyTouch: true, hold: true,
    onHold: () => log.push('hold'),
    onHoldDrag: () => false,
    onHoldMove: () => log.push('move'),
    onHoldEnd: () => log.push('end')
  });
  el.fire('pointerdown', ev(10, 10));
  advance(450);
  el.fire('pointermove', ev(40, 10));
  el.fire('pointerup', ev(40, 10));
  check('glissement refuse : aucun menu ni selection', log.join('|') === 'hold');
}

// 4. sans hold (sidebar, historique...) : menu au minuteur, comportement inchange
{
  const { attachLongPress, advance, makeEl } = setup();
  const el = makeEl(); const log = [];
  attachLongPress(el, (t, x, y) => log.push('menu:' + x + ',' + y), { anyTouch: true });
  el.fire('pointerdown', ev(20, 30));
  advance(450);
  check('sans hold : menu au minuteur', log.join('|') === 'menu:20,30');
}

// 5. mouvement avant 450 ms : annulation (scroll)
{
  const { attachLongPress, advance, makeEl } = setup();
  const el = makeEl(); const log = [];
  attachLongPress(el, () => log.push('menu'), { anyTouch: true, hold: true, onHold: () => log.push('hold') });
  el.fire('pointerdown', ev(10, 10));
  el.fire('pointermove', ev(30, 10));
  advance(450);
  el.fire('pointerup', ev(30, 10));
  check('mouvement avant 450 ms : annule', log.join('|') === '');
}

// 6. pointercancel : menu si simple maintien, fin de selection si glissement
{
  const a = setup(); const ela = a.makeEl(); const la = [];
  a.attachLongPress(ela, () => la.push('menu'), { anyTouch: true, hold: true, onHold: () => la.push('hold'), onHoldEnd: () => la.push('end') });
  ela.fire('pointerdown', ev(10, 10));
  a.advance(450);
  ela.fire('pointercancel', ev(10, 10));
  const b = setup(); const elb = b.makeEl(); const lb = [];
  b.attachLongPress(elb, () => lb.push('menu'), { anyTouch: true, hold: true, onHold: () => lb.push('hold'), onHoldDrag: () => true, onHoldEnd: () => lb.push('end') });
  elb.fire('pointerdown', ev(10, 10));
  b.advance(450);
  elb.fire('pointermove', ev(50, 10));
  elb.fire('pointercancel', ev(50, 10));
  check('pointercancel : maintien = menu, glissement = fin', la.join('|') === 'hold|menu' && lb.join('|') === 'hold|end');
}

if (failures > 0) {
  console.log('md9-longpress: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-longpress: OK (' + total + ' controles)');
```

- VERIFY: `node tests/md9-longpress.test.mjs` -> expected: `md9-longpress: OK (6 controles)`

### [ ] Step 3 - Regression (aucun fichier modifie)

- File: (no file changed)
- Change: Run the existing suites from the project root.
- VERIFY: `node tests/md9-touch.test.mjs` -> expected: `md9-touch: OK (17 controles)`
- VERIFY: `node tests/md9-sidebar.test.mjs` -> expected: `md9-sidebar: OK (8 controles)`
- VERIFY: `node tests/md9-anchors.test.mjs` -> expected: `md9-anchors: OK (11 controles)`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- `attachLongPress` contient `let armed = false, dragging = false;`, `opts.hold`, `opts.onHold`, `opts.onHoldDrag`, `opts.onHoldMove`, `opts.onHoldEnd`, et garde `handler(target, sx, sy);` et `Math.abs(e.clientX - sx) > 12`.
- Sans `opts.hold`, le comportement est identique a avant (menu au minuteur, annulation sur mouvement > 12 px, annulation sur pointerup/pointercancel avant le minuteur).
- Avec `opts.hold`, le menu n'est appele qu'au relachement (ou pointercancel) sans glissement ; un glissement > 8 px appele `onHoldDrag` puis `onHoldMove` a chaque deplacement et `onHoldEnd` au relachement ; si `onHoldDrag` renvoie `false`, rien n'est appele et le scroll reste possible.
- `node tests/md9-longpress.test.mjs` imprime `md9-longpress: OK (6 controles)` ; `md9-touch` (17 controles), `md9-sidebar`, `md9-anchors` et `prototype` (226 controles) restent verts.

## Blockers
(empty - the executor fills this section)
