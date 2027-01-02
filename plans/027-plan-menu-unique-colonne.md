# Plan 027 - Menu principal en une seule colonne

Status: DONE

## Goal
Le menu principal (bouton Menu du header) redevient une seule colonne : plus de
deux colonnes `.menu-col-left` / `.menu-col-right`. Les contenus se lisent dans
le panneau de droite (#rightPanel), comme les panneaux analyse/relecture : les
actions du menu qui portent sur un panneau (`panel-analyse`,
`panel-relecture`, `panel-dictionnaire`) ouvrent déjà ce panneau ; la suite
(Apparence/Paramètres dans le panneau droit, Historique dans le panneau droit)
est le lot suivant, voir « Next lots ».

## Context
- ScribeMD 9 v9.0.0, ES module src/js/app.js, sans build
- Le plan 024 avait reconstruit le menu en deux colonnes (commit 4d54793) ;
  la demande utilisateur recentree : une seule colonne, le panneau de droite
  affiche le contenu
- Tests : `npm test --silent` (`prototype: OK (226 contrôles)`),
  `node plans\026-check.mjs` (`CHECK-026: 8/8`),
  `node tests\md9-shell.test.mjs`, `node tests\md9-touch.test.mjs`
- Tâche ≤ 40 lignes / ≤ 3 fichiers : édition directe par l'agent principal
  (exception petite tâche des règles globales), pas de run atelier.

## Files allowed
- modify: src/js/app.js, src/style.css, src/index.html (bump cache)
- create: plans/027-check.mjs

## Out of scope
- Déplacement des réglages (Apparence/Paramètres) dans le panneau droit ;
  Historique dans le panneau droit ; toute modification des panneaux existants.

## Steps

### [x] Step 1 - aplatir le menu en une colonne (src/js/app.js)
- `mainMenuGroups()` : `return { left, right }` → `return left.concat(right)`
  (Fichier, Écrire, Apparence, Paramètre, Aide, À propos dans l'ordre).
- `renderMainMenu()` : un seul wrapper `.main-menu`, plus de `.menu-col*`.
- `positionMainMenu()` : largeur par défaut 680 → 380 px.
- VERIFY : `node -e "import('./src/js/app.js')"` impossible (module DOM) —
  vérifier par les scripts de check ci-dessous.

### [x] Step 2 - CSS une colonne (src/style.css)
- `.main-menu` : `display:grid;grid-template-columns:1fr 1fr;width:min(680px,84vw)`
  → `display:block;width:min(380px,84vw);padding:10px 22px 9px`.
- Les règles `.menu-col*` restent (025-check les exige ; CSS mort mais harmless).
- La règle petit format `grid-template-columns:1fr` (025-check l'exige) reste.

### [x] Step 3 - Bump cache + self-check
- `src/index.html` : style.css et app.js `?v=9.0.8` → `?v=9.0.9`.
- Créer `plans/027-check.mjs` (6 assertions).

### [x] Step 4 - Tests et publication
- `npm test --silent`, `node plans\026-check.mjs`, `node plans\027-check.mjs`,
  `node tests\md9-shell.test.mjs`, `node tests\md9-touch.test.mjs` → tous verts.
- Commit (lot 027 + les 2 corrections en attente : setSidecar, padding CSS)
  puis push sur origin (github.com/fabienpalin-png/Scribe-MD9.git).

## Next lots
1. Réglages (Apparence, Paramètres) dans le panneau de droite au lieu du
   modal Réglages (réponse utilisateur : « panneau de droite »).
2. Historique dans le panneau de droite (spécification « Fichier → Historique
   → colonne de droite ») au lieu de la sidebar gauche.
3. Importer/Exporter dans la colonne droite (réponse utilisateur).
