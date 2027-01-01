# Plan 023 - Menu droit : ascenseur petit écran + sous-menus en dessous

Status: DONE

## Goal
1. Ajouter un ascenseur (scrollbar) au menu de droite (menu principal ouvert depuis le bouton en haut à droite) pour pouvoir se déplacer sur petit écran.
2. Faire ouvrir les sous-menus en dessous (vertical) au lieu de à droite (horizontal) sur petit écran, afin de ne pas déborder hors écran.

## Context
- Projet MD9/v1. `src/style.css` et `src/js/app.js` sont modifiés.
- Le menu principal est `menuPopover` (`.menu.main-menu`), ouvert par `menuBtn` en `topbar-right`.
- Actuellement (CSS) : `.menu-item-wrap>.submenu` s'ouvre à droite via `position:absolute; left:calc(100% - 3px); top:-10px`.
- Sur petit écran (`stage[data-size="small"]`), le menu est une feuille basse en bas (`bottom:0`, `max-height:78vh`, `overflow-y:auto`) mais les sous-menus sont forcés à `display:none !important` (ligne 980).
- Le panneau droit `.right-panel` (`.panel-scroll`) a déjà `overflow-y:auto`.

## Files allowed
- modify: `src/style.css`
- modify: `src/js/app.js`

## Out of scope
- app.js, index.html, autres fichiers.

## Steps

### [x] Step 1 - Sous-menus en dessous sur petit écran (style.css)
- File: `src/style.css` (modify)
- Change: ajouter une règle `.stage[data-size="small"] .menu-item-wrap>.submenu` qui positionne le sous-menu en dessous (position:static, gauche alignée, marge en haut, bordure à gauche) et autorise l'affichage quand `.open` ; supprimer/redéfinir `.stage[data-size="small"] .main-menu .submenu{display:none !important}`.
- VERIFY: `if (Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern ".stage[data-size=\"small\"] .menu-item-wrap>.submenu") { 'submenu-dessous=ok' }` -> expected: `submenu-dessous=ok`

### [x] Step 2 - Ascenseur menu principal petit écran (style.css)
- File: `src/style.css` (modify)
- Change: s'assurer que `.stage[data-size="small"] .menu-popover .main-menu` conserve `max-height` + `overflow-y:auto` et ajoute `-webkit-overflow-scrolling:touch` ; ajouter aussi `overscroll-behavior:contain` pour éviter le rebond du scroll de fond.
- VERIFY: `if (Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern "overflow-y:auto") { 'scrollbar=ok' }` -> expected: `scrollbar=ok`

### [x] Step 3 - Étendre aux tablettes / iPad (vertical) et détection de débordement (style.css + app.js)
- File: `src/style.css` (modify)
- Change: ajouter les règles `.stage[data-size="vertical"] ... .submenu` (comme `small`) et la classe `.menu-popover.submenu-below .menu-item-wrap>.submenu` (position:static en dessous).
- File: `src/js/app.js` (modify)
- Change: dans `positionMainMenu()`, si `left + w + 176 > appRect.right - 8`, ajouter `pop.classList.add('submenu-below')` pour que le sous-menu s'ouvre en dessous dès qu'il sortirait de l'écran (iPad paysage inclus).
- VERIFY: `if ((Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '.menu-popover.submenu-below .menu-item-wrap>.submenu') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "classList.add('submenu-below')")) { 'submenu-below=ok' }` -> expected: `submenu-below=ok`

### [x] Step 5 - Ascenseur réel sur iPad / tablette et cache-busting
- File: `src/style.css` (modify)
- Change: donner `overflow-y:auto`, `overscroll-behavior:contain` et `-webkit-overflow-scrolling:touch` à `.main-menu` (pas seulement `.panel-scroll`).
- File: `src/js/app.js` (modify)
- Change: dans `positionMainMenu()`, calculer `menu.style.maxHeight` selon l'espace restant sous le bouton menu (et vider cette valeur en mode `small`). Sans hauteur max, `.main-menu` ne défile jamais.
- File: `src/index.html` (modify)
- Change: `style.css?v=9.0.6` et `js/app.js?v=9.0.6` pour forcer iOS Safari à recharger les fichiers.
- Déploiement OVH: `style.css`, `js/app.js` (correctif minimal sur la version déjà en ligne) et `index.html` (bump de version seulement) envoyés dans `/www/MD-Cloud/`.

### [x] Step 4 - Vérification CSS et tests
- File: (aucun fichier modifié)
- Change: relancer les tests existants et vérifier l'absence d'erreur de syntaxe CSS.
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `node tests/md9-touch.test.mjs` -> expected: `md9-touch: OK`
- VERIFY: `npm test --silent` -> expected: `prototype: OK`

## Definition of done
- Sur petit écran, le sous-menu d'un item du menu principal s'ouvre en dessous (pas à droite).
- Le menu principal reste défilable (ascenseur) sur petit écran.
- `node tests/md9-touch.test.mjs` et `npm test` passent.

## Blockers
(vide)
