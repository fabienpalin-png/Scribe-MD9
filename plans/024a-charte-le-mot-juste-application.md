# Plan 024a - Apply Le mot juste charter to the app (src/charte.css, src/index.html)
Status: DONE

## Goal
Apply the "Le mot juste" charter (ScribeMD) to the MD9 application: new `src/charte.css` (fonts, token remapping, light-theme component overrides) loaded by `src/index.html`. Full spec: `CHARTE.md` sections 8.3, 8.4 and 8.7. The mini-site rewrite is plan 024b.

## Context
- No build step; the 4 woff2 fonts are already in `src/fonts/` and `site/fonts/`.
- `src/style.css` (1569 lines) is NOT modified; dark theme keeps its tokens via `:root[data-theme="dark"]` (higher specificity).
- VERIFY: PowerShell `Select-String -Quiet` per step (prints `True`).
- Slice 1 of 2: slice 2 (plan 024b) re-tokenizes `site/style.css`, updates the mini-site HTML + service worker and runs `plans/024-verify.mjs` (26 checks).

## Files allowed
- create: `src/charte.css`
- modify: `src/index.html`

## Out of scope
- `site/` (slice 2 = plan 024b), `src/review.html`, `server/`, `maquette/`, `src/style.css`, JS logic, dark theme palette, PNG/SVG app icons.

## Steps
### [x] Step 1 - Create src/charte.css with @font-face and :root token remapping
- File: `src/charte.css` (create)
- Change: Write the complete file with 4 @font-face rules and a :root block remapping all tokens from table 8.3. No component overrides yet.
```css
/* ============================================================
   ScribeMD 9 — Charte graphique « Le mot juste »
   Injection après style.css ; thème clair seulement via :root:not([data-theme="dark"])
   ============================================================ */

/* --- @font-face (non scopé) --- */
@font-face {
  font-family: 'Cormorant Garamond';
  src: url('fonts/cormorant-garamond-400.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC;
}
@font-face {
  font-family: 'Cormorant Garamond';
  src: url('fonts/cormorant-garamond-italic.woff2') format('woff2');
  font-weight: 400;
  font-style: italic;
  font-display: swap;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC;
}
@font-face {
  font-family: 'Newsreader';
  src: url('fonts/newsreader-400.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC;
}
@font-face {
  font-family: 'Newsreader';
  src: url('fonts/newsreader-italic.woff2') format('woff2');
  font-weight: 400;
  font-style: italic;
  font-display: swap;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC;
}

/* --- :root token remapping (non scopé) — table 8.3 --- */
:root {
  --bg: #FAF8F5;
  --paper: #FFFFFF;
  --ink: #141413;
  --text: #1C1B19;
  --soft: #6E6D68;
  --muted: #7B7A75;
  --faint: #94938D;
  --line: #EAE6DF;
  --line-strong: #DDD8CE;
  --hover: #F1F3F6;
  --active: #EBEEF2;
  --highlight: #F1ECE2;
  --warm: #F1ECE2;
  --green: #3B9A5E;
  --blue: #223556;
  --orange: #B9965B;
  --red: #D34A43;
  --font: 'Newsreader', 'EB Garamond', 'Lora', Garamond, Georgia, serif;
  --editor-font: var(--font);
  --editor-size: 19px;
  --page-width: 560px;
  --shadow-menu: 0 12px 36px rgba(20,20,19,.06), 0 2px 8px rgba(20,20,19,.03);
  --shadow-soft: 0 2px 8px rgba(20,20,19,.03);
}
```
- VERIFY: `Select-String -Path .\src\charte.css -Pattern "FAF8F5" -Quiet` -> expected: `True`

### [x] Step 2 - Add topbar, sidebar, and editor overrides to src/charte.css
- File: `src/charte.css` (modify)
- Change: append scoped light-theme overrides: `.topbar`, `.brand-name`, `.sidebar`, selected rows, `.doc-title`, `.doc-body`, mark/highlight/`::selection`, blockquote.
```css
/* --- Component overrides (light theme only) --- */

/* Topbar */
:root:not([data-theme="dark"]) .topbar { border-bottom: 1px solid #EAE6DF; }
:root:not([data-theme="dark"]) .brand-name { font-size: 12px; font-weight: 400; color: #6E6D68; }

/* Sidebar */
:root:not([data-theme="dark"]) .sidebar { background: #FAF8F5; border-right: 1px solid #EAE6DF; }
:root:not([data-theme="dark"]) .doc-row.selected,
:root:not([data-theme="dark"]) .folder-row.selected { background: #F1F3F6; border-radius: 4px; }
:root:not([data-theme="dark"]) .side-heading,
:root:not([data-theme="dark"]) .folder-row { color: #141413; font-weight: 400; }

/* Editor — title */
:root:not([data-theme="dark"]) .doc-title {
  font-family: 'Cormorant Garamond', 'EB Garamond', 'Playfair Display', Georgia, serif;
  font-weight: 400; font-size: 52px; line-height: 1.15; letter-spacing: -0.015em; color: #141413; margin-bottom: 36px;
}

/* Editor — body */
:root:not([data-theme="dark"]) .doc-body {
  font-family: var(--font); font-size: 19px; line-height: 1.65; color: #1C1B19; letter-spacing: 0.005em;
}
:root:not([data-theme="dark"]) .doc-body p { margin: 0 0 28px; }

/* Highlight / selection / mark */
:root:not([data-theme="dark"]) mark,
:root:not([data-theme="dark"]) .hl-repeat,
:root:not([data-theme="dark"]) .hl-sentence {
  background-color: #F1ECE2; border-bottom: 1px solid #C5B89E; padding: 2px 4px; border-radius: 2px; color: inherit;
}
:root:not([data-theme="dark"]) ::selection { background: #F1ECE2; }

/* Blockquotes */
:root:not([data-theme="dark"]) .doc-body blockquote {
  color: #223556; border-left: 2px solid #EAE6DF; padding-left: 16px; margin: 0 0 21px;
}
```
- VERIFY: `Select-String -Path .\src\charte.css -Pattern "Cormorant Garamond" -Quiet` -> expected: `True`

### [x] Step 3 - Add menus, palette, and settings modal overrides to src/charte.css
- File: `src/charte.css` (modify)
- Change: append scoped overrides: main menu (gold top rule), slash menu, context menus, Ctrl K palette, settings modal.
```css
/* Main menu (floating from #menuBtn) */
:root:not([data-theme="dark"]) .menu-popover .main-menu {
  background: #FFFFFF; border-top: 2px solid #B9965B; border-left: 1px solid #EAE6DF;
  border-right: 1px solid #EAE6DF; border-bottom: 1px solid #EAE6DF; border-radius: 4px;
  box-shadow: 0 12px 36px rgba(20,20,19,.06), 0 2px 8px rgba(20,20,19,.03);
}
:root:not([data-theme="dark"]) .main-menu .menu-group-label {
  font-size: 26px; font-style: italic; font-weight: 400; color: #141413; margin-bottom: 22px;
}
:root:not([data-theme="dark"]) .main-menu .menu-item { font-size: 16px; font-weight: 400; color: #1C1B19; padding: 9px 28px; }
:root:not([data-theme="dark"]) .main-menu .menu-item .shortcut,
:root:not([data-theme="dark"]) .main-menu .menu-item kbd { font-size: 13px; font-style: italic; color: #6E6D68; }
:root:not([data-theme="dark"]) .main-menu .menu-item .chevron { font-size: 12px; color: #6E6D68; }

/* Slash menu (/ trigger) */
:root:not([data-theme="dark"]) .slash-menu { background: #FFFFFF; border-radius: 4px; box-shadow: 0 12px 36px rgba(20,20,19,.06), 0 2px 8px rgba(20,20,19,.03); }
:root:not([data-theme="dark"]) .slash-menu .menu-item { font-size: 15px; color: #1C1B19; padding: 10px 16px; }
:root:not([data-theme="dark"]) .slash-menu .menu-item.selected,
:root:not([data-theme="dark"]) .slash-menu .menu-item:hover { background: #F1F3F6; }
:root:not([data-theme="dark"]) .slash-menu .mi-shortcut { font-size: 13px; font-style: italic; color: #6E6D68; }

/* Context menus */
:root:not([data-theme="dark"]) .ctx-menu { background: #FFFFFF; border-radius: 4px; box-shadow: 0 12px 36px rgba(20,20,19,.06), 0 2px 8px rgba(20,20,19,.03); }
:root:not([data-theme="dark"]) .ctx-menu .menu-item:hover,
:root:not([data-theme="dark"]) .ctx-menu .menu-item.selected { background: #F1F3F6; }

/* Palette Ctrl+K */
:root:not([data-theme="dark"]) .palette-card { background: #FFFFFF; border: 1px solid #EAE6DF; border-radius: 4px; box-shadow: 0 12px 36px rgba(20,20,19,.06), 0 2px 8px rgba(20,20,19,.03); }
:root:not([data-theme="dark"]) .palette-row:hover,
:root:not([data-theme="dark"]) .palette-row.selected { background: #F1F3F6; }
:root:not([data-theme="dark"]) .palette-input::placeholder { color: #6E6D68; }

/* Settings modal — two panels */
:root:not([data-theme="dark"]) .settings-card { background: #FFFFFF; border-radius: 4px; box-shadow: 0 24px 64px rgba(20,20,19,.08), 0 4px 16px rgba(20,20,19,.04); border: 1px solid #EAE6DF; }
:root:not([data-theme="dark"]) .settings-nav { background: #FCFBFA; border-right: 1px solid #EFECE6; padding: 36px 28px; }
:root:not([data-theme="dark"]) .settings-tab { font-size: 16px; color: #6E6D68; padding: 0 0 18px; }
:root:not([data-theme="dark"]) .settings-tab.active { font-style: italic; color: #141413; background: transparent; }
:root:not([data-theme="dark"]) .settings-head h2 { font-size: 28px; font-style: italic; font-weight: 400; color: #141413; }
:root:not([data-theme="dark"]) .set-row { border-bottom: 1px solid #EFECE6; font-size: 15px; color: #1C1B19; padding: 18px 0; }
:root:not([data-theme="dark"]) .set-value { font-style: italic; color: #6E6D68; }
:root:not([data-theme="dark"]) .set-row select { color: #1F2E4D; border: none; border-bottom: 1px solid #B9965B; padding-bottom: 3px; background: transparent; border-radius: 0; }
:root:not([data-theme="dark"]) .check { width: 18px; height: 18px; border-radius: 2px; background: #1F2E4D; border: none; }
:root:not([data-theme="dark"]) .check::after { border-color: #FFFFFF; }
:root:not([data-theme="dark"]) .btn-ghost,
:root:not([data-theme="dark"]) .real-mini-btn { color: #223556; background: none; border: none; font-size: 15px; font-weight: 400; text-decoration: none; padding: 0; }
:root:not([data-theme="dark"]) .btn-ghost:hover,
:root:not([data-theme="dark"]) .real-mini-btn:hover { text-decoration: underline; text-decoration-color: #B9965B; }
```
- VERIFY: `Select-String -Path .\src\charte.css -Pattern "2px solid #B9965B" -Quiet` -> expected: `True`

### [x] Step 4 - Add zen mode, relecteur, buttons, and global text rules to src/charte.css
- File: `src/charte.css` (modify)
- Change: append scoped overrides: zen mode, relecteur, text buttons (navy), global weight 400 / text-transform none.
```css
/* Zen mode */
:root:not([data-theme="dark"]) .app.zen .doc-body p:not(.active-paragraph) { font-size: 22px; color: #7B7A75; margin-bottom: 32px; }
:root:not([data-theme="dark"]) .app.zen .doc-body p.active-paragraph { font-size: 23px; color: #141413; line-height: 1.55; }
:root:not([data-theme="dark"]) .app.zen .editor-inner::after { content: ""; display: block; width: 1.5px; height: 1.2em; background: #223556; margin-top: -1.2em; }

/* Relecteur (right panel) */
:root:not([data-theme="dark"]) .review-meta { font-size: 13px; font-style: italic; color: #6E6D68; margin-bottom: 8px; }
:root:not([data-theme="dark"]) .review-text { font-size: 17px; line-height: 1.5; color: #223556; font-family: var(--font); font-weight: 400; }
:root:not([data-theme="dark"]) .review-actions { display: flex; gap: 20px; margin-top: 16px; }
:root:not([data-theme="dark"]) .text-link { font-size: 13px; color: #6E6D68; background: none; border: none; text-decoration: none; cursor: pointer; }

/* Generic text buttons — blue navy, no background/border */
:root:not([data-theme="dark"]) .trash-link,
:root:not([data-theme="dark"]) .conn-retry,
:root:not([data-theme="dark"]) .text-link,
:root:not([data-theme="dark"]) .search-action,
:root:not([data-theme="dark"]) .link-btn,
:root:not([data-theme="dark"]) .btn-ghost,
:root:not([data-theme="dark"]) .real-mini-btn { color: #223556 !important; background: none !important; border: none !important; font-weight: 400 !important; text-decoration: none !important; }
:root:not([data-theme="dark"]) .trash-link:hover,
:root:not([data-theme="dark"]) .conn-retry:hover,
:root:not([data-theme="dark"]) .text-link:hover,
:root:not([data-theme="dark"]) .search-action:hover,
:root:not([data-theme="dark"]) .link-btn:hover,
:root:not([data-theme="dark"]) .btn-ghost:hover,
:root:not([data-theme="dark"]) .real-mini-btn:hover { text-decoration: underline !important; text-decoration-color: #B9965B !important; }

/* Global: weight 400 and no uppercase on all visible text */
:root:not([data-theme="dark"]) h1, :root:not([data-theme="dark"]) h2, :root:not([data-theme="dark"]) h3,
:root:not([data-theme="dark"]) h4, :root:not([data-theme="dark"]) .brand-name,
:root:not([data-theme="dark"]) .doc-title, :root:not([data-theme="dark"]) .doc-body,
:root:not([data-theme="dark"]) .menu-group-label, :root:not([data-theme="dark"]) .menu-item,
:root:not([data-theme="dark"]) .settings-tab, :root:not([data-theme="dark"]) .settings-head h2,
:root:not([data-theme="dark"]) .set-row, :root:not([data-theme="dark"]) .review-text,
:root:not([data-theme="dark"]) .review-meta, :root:not([data-theme="dark"]) .text-link,
:root:not([data-theme="dark"]) .palette-row, :root:not([data-theme="dark"]) .ctx-menu .menu-item { font-weight: 400 !important; text-transform: none !important; }

/* Override specific uppercase from style.css */
:root:not([data-theme="dark"]) .eyebrow,
:root:not([data-theme="dark"]) .search-results-head,
:root:not([data-theme="dark"]) .sc-group-title,
:root:not([data-theme="dark"]) .demo-label,
:root:not([data-theme="dark"]) .lib-nav-label,
:root:not([data-theme="dark"]) .version-selector label,
:root:not([data-theme="dark"]) .platform { text-transform: none !important; font-weight: 400 !important; letter-spacing: 0.005em; }
```
- VERIFY: `Select-String -Path .\src\charte.css -Pattern ":root:not" -Quiet` -> expected: `True`

### [x] Step 5 - Update src/index.html to load charte.css
- File: `src/index.html` (modify)
- Change: In `src/index.html`, add `<link rel="stylesheet" href="charte.css?v=9.0.1">` immediately after the existing `style.css` link (line 8).

**src/index.html** — locate line 8:
```html
<link rel="stylesheet" href="style.css?v=9.0.6">
```
Replace with:
```html
<link rel="stylesheet" href="style.css?v=9.0.6">
<link rel="stylesheet" href="charte.css?v=9.0.1">
```
- VERIFY: `Select-String -Path .\src\index.html -Pattern "charte\.css\?v=9\.0\.1" -Quiet` -> expected: `True`

## Definition of done
- `src/charte.css` exists with @font-face, :root tokens, and all scoped component overrides.
- `src/index.html` loads `charte.css?v=9.0.1` after `style.css`.
- (Remainder: plan 024b applies the charter to the mini-site and runs the 26-check verification script.)

## Blockers
- Step 5 VERIFY artifact (RESOLVED): `Select-String -Pattern "charte.css?v=9.0.1"` returned `False` because `?` was an unescaped regex quantifier (`ss?` makes the second `s` optional, so the regex never matches the literal `?`). The file content was correct: line 9 is `<link rel="stylesheet" href="charte.css?v=9.0.1">`. Fix applied: Step 5 VERIFY pattern escaped to `charte\.css\?v=9\.0\.1`; re-run prints `True`.
