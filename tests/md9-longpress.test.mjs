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
