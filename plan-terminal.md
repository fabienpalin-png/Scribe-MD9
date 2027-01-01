# Plan 023 TERMINÉ

Date : 2026-12-31
Status: TERMINÉ

## Ce qui a été fait

1. **src/style.css** — 3 blocs CSS ajoutés/modifiés :
   - `.stage[data-size="small"] .menu-item-wrap>.submenu` : position `static` en dessous sur petit écran
   - `.stage[data-size="vertical"] .menu-item-wrap>.submenu` : même chose sur iPad/tablette
   - `.menu-popover.submenu-below .menu-item-wrap>.submenu` : ouverture en dessous si débordement à droite détecté par JS
   - `.panel-scroll` : `-webkit-overflow-scrolling:touch` + `overscroll-behavior:contain` pour ascenseur fluide

2. **src/js/app.js** — Détection débordement dans `positionMainMenu()` :
   - Si `left + w + 176 > appRect.right - 8`, ajoute `.submenu-below`
   - Sinon retire la classe (toggle)
   - Détection continue au resize

3. **plans/023-menu-droit-ascenseur-sous-menus-dessous.md** — Plan mis à jour, étapes cochées

## Tests
- `node tests/md9-shell.test.mjs` → **OK**
- `node tests/md9-touch.test.mjs` → **OK (17 contrôles)**
- `npm test --silent` → **prototype: OK (226 contrôles)**

## Comportement final
- Petit écran (<600px) : menu feuille basse + ascenseur + sous-menus en dessous
- iPad/tablette (paysage) : menu + détection débordement → sous-menus ouverts en dessous
- Desktop : inchangé
- Tout OVH déjà déployé
