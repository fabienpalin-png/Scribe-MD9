# Plan 024b - Apply Le mot juste charter to the mini-site and verify
Status: DONE

## Goal
Apply the "Le mot juste" charter (ScribeMD) to the MD9 mini-site: re-tokenize `site/style.css` per section 8.5, add cache-busters + navy/gold favicon and brand to `site/index.html` and `site/fonctions.html`, update the service-worker precache, and verify all 26 checks of CHARTE 8.7 with `plans/024-verify.mjs`.

## Context
- Slice 2 of 2: plan 024a already created `src/charte.css` and loads it in `src/index.html`; the verification script checks both `src/` and `site/`.
- No build step; the 4 woff2 fonts are already in `site/fonts/`.
- VERIFY: PowerShell `Select-String -Quiet` per step + Node script `plans/024-verify.mjs` at the end.

## Files allowed
- create: `plans/024-verify.mjs`
- modify: `site/style.css`, `site/index.html`, `site/fonctions.html`, `site/service-worker.js`

## Out of scope
- `src/`, `plans/024a*`, `server/`, `maquette/`, JS logic, PNG/SVG app icons.

## Steps
### [x] Step 1 - Create plans/024-verify.mjs verification script
- File: `plans/024-verify.mjs` (create)
- Change: Create `plans/024-verify.mjs` with the complete Node script below. It checks all CHARTE 8.7 conditions for the application (`src/`) and the mini-site (`site/`): 26 checks in total.
```js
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
```
- VERIFY: `Select-String -Path .\plans\024-verify.mjs -Pattern "CHARTE 8.7" -Quiet` -> expected: `True`

### [x] Step 2 - Rewrite site/style.css with re-tokenization per 8.5
- File: `site/style.css` (modify)
- Change: replace the entire file with the re-tokenized version below (charte 8.5).
```css
/* ============================================================
   ScribeMD 9 Mini-site — Charte « Le mot juste » (re-tokenized)
   ============================================================ */

/* --- @font-face --- */
@font-face { font-family: 'Cormorant Garamond'; src: url('fonts/cormorant-garamond-400.woff2') format('woff2'); font-weight: 400; font-style: normal; font-display: swap; unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC; }
@font-face { font-family: 'Cormorant Garamond'; src: url('fonts/cormorant-garamond-italic.woff2') format('woff2'); font-weight: 400; font-style: italic; font-display: swap; unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC; }
@font-face { font-family: 'Newsreader'; src: url('fonts/newsreader-400.woff2') format('woff2'); font-weight: 400; font-style: normal; font-display: swap; unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC; }
@font-face { font-family: 'Newsreader'; src: url('fonts/newsreader-italic.woff2') format('woff2'); font-weight: 400; font-style: italic; font-display: swap; unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC; }

/* --- Design tokens --- */
:root {
  --paper: #FAF8F5; --paper-soft: #F1ECE2; --paper-deep: #EAE6DF;
  --ink: #141413; --ink-soft: #1C1B19; --muted: #6E6D68; --faint: #94938D;
  --line: #EAE6DF; --accent: #223556; --accent-strong: #1F2E4D; --accent-wash: #F1F3F6;
  --moss: #6E6D68; --moss-wash: #F1F3F6; --gold: #B9965B;
  --serif: 'Cormorant Garamond', 'EB Garamond', 'Playfair Display', Georgia, serif;
  --sans: 'Newsreader', 'EB Garamond', 'Lora', Garamond, Georgia, serif;
  --mono: ui-monospace, 'Cascadia Mono', Consolas, 'SF Mono', monospace;
}

* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0; background: var(--paper); color: var(--ink);
  font-family: var(--sans); font-size: 16px; line-height: 1.65; letter-spacing: 0.005em;
}
a { color: var(--accent); }
.top {
  position: sticky; top: 0; z-index: 20;
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  padding: 10px clamp(16px, 4vw, 48px);
  background: rgba(250, 248, 245, .92); backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--line);
}
.brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: var(--ink); font-family: var(--serif); font-size: 18px; font-weight: 400; }
.brand svg { width: 30px; height: 30px; }
.brand em { font-style: normal; color: var(--accent); }
.top-nav { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.top-nav a { text-decoration: none; color: var(--muted); font-size: 13px; font-weight: 400; }
.top-nav a:hover { color: var(--accent); }
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  min-height: 40px; padding: 0 16px; border-radius: 4px;
  border: none; background: transparent; color: var(--accent);
  font: inherit; font-size: 15px; font-weight: 400; text-decoration: none; cursor: pointer;
}
.btn:hover { border-bottom: 1px solid var(--gold); }
.btn-primary { border-bottom: 2px solid var(--gold); }
.btn-primary:hover { border-bottom: 2px solid var(--gold); }
.btn-small { min-height: 32px; padding: 0 11px; font-size: 12px; }
.btn.is-disabled { opacity: .55; cursor: default; pointer-events: none; }
main { overflow: hidden; }
.hero {
  display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr);
  gap: clamp(22px, 5vw, 64px); align-items: center;
  max-width: 1180px; margin: 0 auto;
  padding: clamp(38px, 7vw, 86px) clamp(18px, 4vw, 44px) clamp(40px, 6vw, 78px);
}
.eyebrow { margin: 0 0 12px; font-size: 13px; font-weight: 400; font-style: italic; color: var(--muted); letter-spacing: 0.005em; text-transform: none; }
.hero h1 { margin: 0 0 18px; font-family: var(--serif); font-size: clamp(32px, 5vw, 52px); line-height: 1.15; letter-spacing: -0.015em; font-weight: 400; }
.hero h1 em { font-style: normal; color: var(--accent); }
.lead { margin: 0 0 24px; max-width: 34rem; font-size: clamp(15px, 1.6vw, 17px); color: var(--ink-soft); }
.hero-actions { display: flex; flex-wrap: wrap; gap: 9px; margin-bottom: 14px; }
.hero-note { margin: 0; font-size: 12px; color: var(--muted); }
.hero-card {
  padding: 20px; border-radius: 4px; border: 1px solid var(--line);
  background: #FFFFFF; box-shadow: 0 12px 36px rgba(20,20,19,.06), 0 2px 8px rgba(20,20,19,.03); transform: none;
}
.mock-top { display: flex; gap: 5px; margin-bottom: 18px; }
.mock-top span { width: 8px; height: 8px; border-radius: 50%; background: var(--paper-deep); }
.mock-title { font-family: var(--serif); font-size: 23px; font-weight: 400; margin-bottom: 14px; }
.mock-lines { display: flex; flex-direction: column; gap: 9px; margin-bottom: 24px; }
.mock-lines i { height: 8px; border-radius: 99px; background: var(--paper-deep); }
.mock-toolbar { display: flex; gap: 7px; flex-wrap: wrap; }
.mock-toolbar span { padding: 5px 9px; border-radius: 4px; background: var(--accent-wash); color: var(--accent-strong); font-size: 11px; font-weight: 400; }
section { padding: 0 clamp(18px, 4vw, 44px); }
.features, .downloads, .access { max-width: 1180px; margin: 0 auto; padding-top: 34px; padding-bottom: 34px; }
h2 { margin: 0 0 8px; font-family: var(--serif); font-size: clamp(23px, 3vw, 31px); letter-spacing: -0.015em; font-weight: 400; }
.section-sub { margin: 0 0 22px; color: var(--muted); max-width: 47rem; }
.grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 20px; }
.card, .download-card, .github-card, .access-card {
  padding: 18px; border: 1px solid var(--line); border-radius: 4px; background: #FFFFFF;
}
.card .ico { color: var(--gold); font-size: 20px; margin-bottom: 10px; display: block; }
.card h3, .download-card h3 { margin: 0 0 5px; font-size: 15px; font-weight: 400; }
.card p, .download-card p { margin: 0; font-size: 13px; color: var(--muted); }
.version-selector { margin: 12px 0 20px; display: flex; align-items: center; gap: 8px; }
.version-selector label { font-size: 11px; font-weight: 400; color: var(--accent); text-transform: none; letter-spacing: 0.005em; }
.version-selector select { min-width: 120px; padding: 6px 10px; border: 1px solid var(--line); border-radius: 4px; font: inherit; font-size: 13px; color: var(--ink); background: #FFFFFF; cursor: pointer; }
.version-selector select:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-wash); }
.version-selector .muted { font-size: 12px; color: var(--muted); }
.download-card .dl-version { font-size: 10px; color: var(--moss); margin-top: 4px; display: block; }
.hidden { display: none !important; }
.platform { font-size: 10.5px; font-weight: 400; letter-spacing: 0.005em; text-transform: none; color: var(--accent); margin-bottom: 6px; }
.pwa-icon { width: 15px; height: 15px; vertical-align: -2px; margin-right: 2px; color: var(--accent-strong); }
.download-card .btn { margin-top: 13px; width: 100%; }
.mirror { margin: 16px 0 0; font-size: 12px; color: var(--muted); }
.access-card {
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 380px);
  gap: clamp(20px, 4vw, 44px); padding: clamp(20px, 4vw, 34px);
  border-radius: 4px; border: 1px solid var(--line); background: var(--paper-soft);
}
.access-card p { color: var(--ink-soft); font-size: 13.5px; }
.check-list { margin: 14px 0 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: var(--ink-soft); }
.check-list li::before { content: '✓'; color: var(--gold); font-weight: 400; margin-right: 7px; }
.access-form { display: flex; flex-direction: column; gap: 6px; background: #FFFFFF; border: 1px solid var(--line); border-radius: 4px; padding: 16px; }
.access-form label { font-size: 11px; font-weight: 400; color: var(--muted); margin-top: 4px; }
.access-form input, .access-form textarea { width: 100%; border: 1px solid var(--line); border-radius: 4px; padding: 8px 10px; font: inherit; font-size: 13px; background: var(--paper); color: var(--ink); }
.access-form textarea { resize: vertical; }
.access-form .btn { margin-top: 10px; }
.honeypot { position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden; }
.form-status { margin: 4px 0 0; min-height: 18px; font-size: 12px; color: var(--muted); }
.form-status.is-ok { color: var(--moss); }
.form-status.is-error { color: var(--accent-strong); }
.foot { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; max-width: 1180px; margin: 24px auto 0; padding: 16px clamp(18px, 4vw, 44px) 28px; border-top: 1px solid var(--line); font-size: 13px; font-style: italic; color: var(--muted); }
.foot a { color: var(--muted); text-decoration: none; }
.page-head { max-width: 1180px; margin: 0 auto; padding: clamp(34px, 6vw, 60px) clamp(18px, 4vw, 44px) 0; }
.page-head h1 { margin: 0 0 14px; font-family: var(--serif); font-size: clamp(26px, 4vw, 36px); letter-spacing: -0.015em; font-weight: 400; }
.doc-section { max-width: 1180px; margin: 0 auto; padding: clamp(30px, 4vw, 44px) clamp(18px, 4vw, 44px) 0; }
.doc-section h2 { margin: 0 0 14px; font-family: var(--serif); font-size: clamp(20px, 2.6vw, 26px); letter-spacing: -0.01em; font-weight: 400; }
.doc-section .section-sub { margin: 0 0 14px; color: var(--muted); }
.doc-grid { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, .95fr); gap: clamp(20px, 4vw, 44px); margin-top: 20px; align-items: start; }
.doc-grid .doc-shot { min-width: 0; }
.doc-text ul { margin: 10px 0 0; padding-left: 18px; color: var(--ink-soft); font-size: 13.5px; }
.doc-text li { margin: 4px 0; }
.doc-text code { font-family: var(--mono); font-size: 12.5px; background: var(--paper-deep); padding: 1px 5px; border-radius: 4px; }
.doc-text .kbd-table td { padding: 2px 0; }
.doc-raccourcis .kbd-table-wrap { overflow-x: auto; border: 1px solid var(--line); border-radius: 4px; background: #FFFFFF; }
.kbd-table { border-collapse: collapse; width: 100%; }
.kbd-table td { padding: 9px 16px; font-size: 13px; color: var(--ink-soft); border-bottom: 1px solid var(--line); }
.kbd-table tr:last-child td { border-bottom: none; }
.kbd-table td:first-child { white-space: nowrap; }
.kbd-table td:last-child { text-align: right; }
kbd { font-family: var(--mono); font-size: 11px; padding: 1px 5px; border: 1px solid var(--line); border-bottom-width: 2px; border-radius: 4px; background: #FFFFFF; color: var(--ink); }
.doc-shot { display: flex; justify-content: center; }
.doc-shot .shot-frame { width: 100%; max-width: 460px; }
.doc-shot .shot-frame-low { max-width: 560px; }
.shot-frame { border: 1px solid var(--line); border-radius: 4px; background: #FFFFFF; box-shadow: 0 12px 36px rgba(20,20,19,.06), 0 2px 8px rgba(20,20,19,.03); overflow: hidden; }
.shot-frame-low { max-width: 640px; margin: 0 auto; }
.shot-bar { display: flex; align-items: center; gap: 6px; padding: 8px 12px; background: var(--paper-soft); border-bottom: 1px solid var(--line); font-size: 11px; color: var(--muted); }
.shot-bar span { width: 7px; height: 7px; border-radius: 50%; background: var(--paper-deep); }
.shot-bar em { font-style: normal; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.shot-body { display: flex; min-height: 150px; }
.shot-body-row { flex-direction: column; }
.shot-side { width: 120px; padding: 12px; border-right: 1px solid var(--line); background: var(--paper); flex-shrink: 0; }
.shot-side b { display: block; font-size: 11px; color: var(--accent); text-transform: none; letter-spacing: 0.005em; margin: 4px 0; }
.shot-item { font-size: 11px; color: var(--muted); padding: 3px 0; }
.shot-item i { display: block; height: 6px; border-radius: 3px; background: var(--paper-deep); margin-bottom: 2px; }
.shot-doc { flex: 1; padding: 12px; }
.shot-h1 { display: block; font-size: 15px; font-weight: 400; font-family: var(--serif); margin-bottom: 8px; }
.shot-h2 { display: block; font-size: 13px; font-weight: 400; font-family: var(--serif); margin-bottom: 8px; color: var(--accent-strong); }
.shot-line { display: block; height: 6px; border-radius: 3px; background: var(--paper-deep); margin-bottom: 6px; }
.shot-quote { display: block; font-family: var(--serif); font-style: italic; font-size: 11.5px; color: var(--ink-soft); margin: 8px 0; }
.shot-wrong { display: inline-block; font-size: 11px; font-weight: 400; color: var(--accent-strong); background: var(--accent-wash); padding: 1px 6px; border-radius: 4px; margin-right: 4px; }
.shot-grammar { display: inline-block; font-size: 11px; font-weight: 400; color: #8a6d1f; background: #f5ecd4; padding: 1px 6px; border-radius: 4px; margin-right: 4px; }
.shot-status { display: flex; justify-content: space-between; padding: 7px 12px; border-top: 1px solid var(--line); font-size: 10.5px; color: var(--muted); background: var(--paper); }
.shot-statusline { padding: 8px 12px; border-top: 1px solid var(--line); font-size: 10.5px; color: var(--muted); background: var(--paper); }
.shot-aside { width: 150px; padding: 12px; border-left: 1px solid var(--line); background: var(--paper); flex-shrink: 0; }
.shot-aside b { display: block; font-size: 10px; text-transform: none; letter-spacing: 0.005em; color: var(--accent); margin: 4px 0; }
.shot-aside i { display: block; height: 5px; border-radius: 2px; background: var(--paper-deep); margin: 4px 0; }
.shot-panel { padding: 14px; background: var(--paper); display: flex; flex-direction: column; gap: 9px; font-size: 12.5px; color: var(--ink-soft); }
.shot-panel b { color: var(--ink); font-size: 12px; text-transform: none; letter-spacing: 0.005em; }
.shot-toggle { display: flex; align-items: center; gap: 7px; }
.shot-toggle .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--paper-deep); }
.shot-toggle .dot.on { background: var(--moss); }
.shot-row { display: flex; align-items: center; gap: 8px; }
.shot-row > span { width: 62px; flex-shrink: 0; }
.shot-row i.shot-slider { flex: 1; height: 7px; border-radius: 4px; background: var(--paper-deep); }
.shot-kbd { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; font-size: 11.5px; color: var(--ink-soft); }
.shot-kbd em { font-style: normal; color: var(--muted); }
.shot-kbd .edit { color: var(--accent); font-size: 10px; text-transform: none; }
.shot-chips { padding: 14px; display: flex; flex-wrap: wrap; gap: 6px; }
.chip { font-size: 10.5px; font-weight: 400; padding: 4px 9px; border-radius: 4px; background: var(--accent-wash); color: var(--accent-strong); }
.chip-accent { background: var(--moss-wash); color: var(--moss); }
.shot-fig { margin: 0; display: block; }
.shot-img { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 4px; box-shadow: 0 12px 36px rgba(20,20,19,.06), 0 2px 8px rgba(20,20,19,.03); background: #FFFFFF; }
.shot-cap { margin: 8px 0 0; font-size: 11.5px; color: var(--muted); text-align: center; }
.shot-cap code { font-family: var(--mono); font-size: 11px; }
@media (max-width: 920px) {
  .hero, .access-card { grid-template-columns: 1fr; }
  .hero-card { max-width: 420px; transform: none; }
  .grid, .download-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .doc-grid { grid-template-columns: 1fr; }
}
@media (max-width: 620px) {
  .top { align-items: flex-start; flex-direction: column; gap: 8px; }
  .top-nav { gap: 10px; }
  .grid, .download-grid { grid-template-columns: 1fr; }
  .doc-grid { grid-template-columns: 1fr; }
}

/* GitHub (MD9) */
.btn-github { color: var(--accent); }
.btn-github:hover { border-bottom: 1px solid var(--gold); }
.github { max-width: 1180px; margin: 0 auto; padding: 8px clamp(18px, 4vw, 44px) 24px; }
.github-card { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(260px, .7fr); gap: 22px; align-items: center; background: #FFFFFF; border: 1px solid var(--line); border-radius: 4px; padding: 24px; }
.github-copy h2 { margin: 0 0 8px; font-family: var(--serif); font-size: 24px; font-weight: 400; }
.github-copy p { color: var(--ink-soft); font-size: 13.5px; margin: 0 0 14px; }
.github-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.github-meta { background: var(--paper); border: 1px solid var(--line); border-radius: 4px; padding: 12px 14px; }
.github-row { display: flex; justify-content: space-between; gap: 10px; padding: 6px 0; border-bottom: 1px solid var(--line); font-size: 12px; color: var(--muted); }
.github-row strong { color: var(--ink); font-weight: 400; text-align: right; word-break: break-word; }
.github-link { display: inline-block; margin-top: 10px; font-size: 12px; color: var(--accent); text-decoration: none; }
.github-link:hover { text-decoration: underline; }
@media (max-width: 760px) { .github-card { grid-template-columns: 1fr; } }
```
- VERIFY: `Select-String -Path .\site\style.css -Pattern "FAF8F5" -Quiet` -> expected: `True`

### [x] Step 3 - Update site/index.html and site/fonctions.html cache-buster, favicon, brand
- File: `site/index.html` (modify), `site/fonctions.html` (modify)
- Change: In both files do three replacements: (1) change `style.css?v=9.0.0` to `style.css?v=9.0.1`; (2) change the favicon data-URI colors; (3) change the inline `.brand` SVG colors.

**site/index.html** — locate line 8 (favicon):
```html
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%2324201a'/%3E%3Cpath d='M9 10.5h14M9 15.5h10M9 20.5h12' stroke='%23f8f4ec' stroke-width='2' stroke-linecap='round'/%3E%3Ccircle cx='23.5' cy='21' r='2.4' fill='%23c9784f'/%3E%3C/svg%3E">
```
Replace with:
```html
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23223556'/%3E%3Cpath d='M9 10.5h14M9 15.5h10M9 20.5h12' stroke='%23FAF8F5' stroke-width='2' stroke-linecap='round'/%3E%3Ccircle cx='23.5' cy='21' r='2.4' fill='%23B9965B'/%3E%3C/svg%3E">
```

**site/index.html** — locate line 16:
```html
<link rel="stylesheet" href="style.css?v=9.0.0">
```
Replace with:
```html
<link rel="stylesheet" href="style.css?v=9.0.1">
```

**site/index.html** — locate line 21 (brand SVG):
```html
<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="8" fill="#24201a"/><path d="M9 10.5h14M9 15.5h10M9 20.5h12" stroke="#f8f4ec" stroke-width="1.9" stroke-linecap="round"/><circle cx="23.5" cy="21" r="2.4" fill="#c9784f"/></svg>
```
Replace with:
```html
<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="8" fill="#223556"/><path d="M9 10.5h14M9 15.5h10M9 20.5h12" stroke="#FAF8F5" stroke-width="1.9" stroke-linecap="round"/><circle cx="23.5" cy="21" r="2.4" fill="#B9965B"/></svg>
```

**site/fonctions.html** — apply the same three replacements: line 8 favicon (identical to site/index.html), line 9 `<link rel="stylesheet" href="style.css?v=9.0.0">` → `style.css?v=9.0.1`, line 15 brand SVG (identical to site/index.html).
- VERIFY: `Select-String -Path .\site\index.html -Pattern "style\.css\?v=9\.0\.1" -Quiet` -> expected: `True`

### [x] Step 4 - Update site/service-worker.js PRECACHED_URLS and run verification
- File: `site/service-worker.js` (modify)
- Change: Update `PRECACHED_URLS` array to include versioned URLs and 4 font files.
```javascript
const PRECACHED_URLS = [
  './',
  './index.html',
  './fonctions.html',
  './style.css?v=9.0.1',
  './config.js?v=9.0.1',
  './site.js?v=9.0.1',
  './fonts/cormorant-garamond-400.woff2',
  './fonts/cormorant-garamond-italic.woff2',
  './fonts/newsreader-400.woff2',
  './fonts/newsreader-italic.woff2'
];
```
- VERIFY: `node .\plans\024-verify.mjs` -> expected: `Result: 26/26 checks passed`

## Definition of done
- `site/style.css` fully re-tokenized with new tokens, @font-face, and updated component rules.
- `site/index.html` and `site/fonctions.html` have cache-buster `v=9.0.1`, new favicon data-URI with `%23223556` and `%23B9965B`, and inline brand SVG with navy/gold.
- `site/service-worker.js` precaches versioned CSS/JS and all 4 font files.
- Verification script passes all 26 checks.

## Blockers
Resolved 01/01/2027: the plan failed `--standalone` verification because Step 3's VERIFY pattern `"style.css?v=9.0.1"` is an invalid regex (`css?` makes `s` optional, then requires literal `v` right after, which never matches the file). The target files were already correct (`site/index.html` line 16 and `site/fonctions.html` line 9 both contain `style.css?v=9.0.1`; Node script 26/26). Fixed the VERIFY pattern to `"style\.css\?v=9\.0\.1"`, re-ran: `True`. No file outside the plan changed.
