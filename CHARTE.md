# Charte Graphique — « Le mot juste » (ScribeMD)

**Document de spécification visuelle — Périmètre strict : graphisme, typographie, couleurs,
mise en page et styles de composants (aucune logique fonctionnelle).**
Sections 1 à 7 : la charte. Section 8 : le contrat d'adaptation à MD9 (application `src/`
et mini-site `site/`).

---

## 1. Direction Artistique & Principes Visuels

- **Style :** Éditorial littéraire minimaliste, papier fin, haute lisibilité, silence visuel.
- **Principe fondamental :** *« La marge n'est pas du vide »* — usage massif de l'espace négatif,
  composition asymétrique respirante, hiérarchie par la typographie et la couleur plutôt que par
  la boîte ou l'ombre.
- **Textures & effets :** Fond uni papier chaud, aucun dégradé complexe, aucune bordure épaisse,
  ombres portées uniquement sur les surfaces flottantes (modales, menus contextuels), filets
  séparateurs ultra-fins.
- **Ton visuel :** Sobre, intemporel, élégant, sans icônes superflues (privilégier les caractères
  typographiques et symboles minimalistes : `×`, `>`, `/`, `#`, `-`).

---

## 2. Design Tokens (Variables CSS à injecter)

```css
:root {
  /* --- FONDS --- */
  --bg-canvas: #FAF8F5;          /* Fond général papier chaud */
  --bg-surface: #FFFFFF;         /* Fond des cartes, modales, menus */
  --bg-sidebar: #FCFBFA;         /* Fond panneau latéral de réglages */
  --bg-highlight: #F1ECE2;       /* Surlignage texte (sable très clair) */
  --bg-active-item: #F1F3F6;     /* Ligne active dans liste/menu (gris-bleu glacé) */

  /* --- ENCRES & TEXTES --- */
  --ink-primary: #141413;        /* Titres, texte actif, texte principal */
  --ink-body: #1C1B19;           /* Corps de texte courant */
  --ink-secondary: #6E6D68;      /* Texte secondaire, raccourcis, notes italiques */
  --ink-muted: #7B7A75;          /* Paragraphe inactif (mode zen), indications */
  --ink-accent-navy: #223556;    /* Citations, commentaires, actions, liens, curseur */
  --ink-navy-strong: #1F2E4D;    /* Checkbox active, sélecteur, boutons d'action */

  /* --- ACCENTS & FILETS --- */
  --accent-gold: #B9965B;        /* Filet supérieur de menu, soulignement actif */
  --border-hairline: #EAE6DF;    /* Séparateurs horizontaux et verticaux standards */
  --border-highlight: #C5B89E;   /* Filet sous le texte surligné */
  --border-subtle: #EFECE6;      /* Filets internes très discrets */

  /* --- TYPOGRAPHIE --- */
  --font-serif-display: 'Cormorant Garamond', 'EB Garamond', 'Playfair Display', Georgia, serif;
  --font-serif-body: 'Newsreader', 'EB Garamond', 'Lora', Garamond, Georgia, serif;

  /* --- TAILLES TYPO --- */
  --text-h1: 3.25rem;            /* 52px - Titre principal */
  --text-h2: 1.625rem;           /* 26px - Titre de modale / menu */
  --text-h3: 1.375rem;           /* 22px - Mode zen / citations */
  --text-body-lg: 1.1875rem;     /* 19px - Corps éditorial */
  --text-body: 1rem;             /* 16px - Corps UI / menus */
  --text-ui-sm: 0.9375rem;       /* 15px - Éléments de formulaire */
  --text-meta: 0.8125rem;        /* 13px - Notes, raccourcis, légendes */
  --text-xs: 0.75rem;            /* 12px - Indication pied de page */

  /* --- ESPACEMENTS & GRILLE --- */
  --space-xs: 0.25rem;
  --space-sm: 0.5rem;
  --space-md: 1rem;
  --space-lg: 1.75rem;
  --space-xl: 2.75rem;
  --space-2xl: 4rem;
  --space-3xl: 6rem;

  /* --- RAYONS & OMBRES --- */
  --radius-none: 0px;
  --radius-xs: 2px;
  --radius-sm: 4px;
  --radius-md: 6px;
  --shadow-floating: 0 12px 36px rgba(20, 20, 19, 0.06), 0 2px 8px rgba(20, 20, 19, 0.03);
  --shadow-modal: 0 24px 64px rgba(20, 20, 19, 0.08), 0 4px 16px rgba(20, 20, 19, 0.04);
}
```

---

## 3. Typographie

### 3.1 Polices
- **Titres & éléments éditoriaux :** Serif classique à fort contraste
  (`Cormorant Garamond` ou `EB Garamond`).
- **Corps de texte & interface :** Serif lisible de labeur (`Newsreader` ou `EB Garamond`).
- **Aucune police sans-serif autorisée** pour le texte visible (exception tolérée : micro-symbole
  technique ou fallback système uniquement).

### 3.2 Règles de graisse et de style
- **Graisse unique :** `400` (Regular) partout. **Interdiction d'utiliser `600`/`700` (Bold)**
  pour les titres ou les libellés : la hiérarchie se fait par la taille, l'italique,
  l'interlettrage et la couleur.
- **Italique (`font-style: italic`) :** Réservé aux :
  - Titres de colonnes de menus (`Fichier`, `Écrire`, `Réglages`),
  - Titres de modales (`Fichiers`),
  - Onglet actif dans une barre latérale (`Fichiers`),
  - Métadonnées d'auteur/commentaire (`Une lectrice, hier`),
  - Raccourcis clavier (`Ctrl N`, `Ctrl S`),
  - Valeurs de chemins/options (`...\Documents\ScribeMD 9`, `.docx`),
  - Notes explicatives (`Chaque document est un fichier .md ; ...`),
  - Indications de pied de page (`Échap pour revenir`).
- **Interlettrage :**
  - Grand titre `h1` : `letter-spacing: -0.015em;`
  - Corps de texte : `letter-spacing: 0.005em;`
- **Hauteur de ligne :**
  - Titres : `line-height: 1.15;`
  - Corps éditorial : `line-height: 1.65;`
  - Menus / listes : `line-height: 1.4;`

---

## 4. Palette & Rôles Chromatiques

| Rôle | Couleur | Code Hex | Usage strict |
|---|---|---|---|
| Fond principal | Papier chaud | `#FAF8F5` | Canvas plein écran de l'éditeur et des vues lecture |
| Surface flottante | Blanc pur | `#FFFFFF` | Menus, modales, panneaux de réglages, popovers |
| Encre primaire | Noir encre | `#141413` | Titre `h1`, texte actif, libellés principaux |
| Encre secondaire | Gris pierre | `#6E6D68` | Raccourcis, métadonnées, notes en italique, valeurs secondaires |
| Encre désactivée | Gris brume | `#7B7A75` | Phrase précédente en mode zen, texte d'aide |
| Encre éditoriale | Bleu nuit | `#223556` | Texte des commentaires en marge, actions textuelles (`Répondre`, `Résoudre`), boutons (`Exporter (JSON)`), curseur `/` |
| Accent cuivre/or | Or mat | `#B9965B` | Filet supérieur (2px) des menus, soulignement du champ actif ou du déclencheur `/` |
| Surlignage | Sable doux | `#F1ECE2` | Fond du texte sélectionné/surligné, avec bordure basse `#C5B89E` |
| Ligne active | Bleu-gris voilé | `#F1F3F6` | Surbrillance de l'élément survolé/sélectionné dans les menus déroulants |
| Filet standard | Lin | `#EAE6DF` | Bordures de séparation (1px) dans les modales et menus |

---

## 5. Grille, Marges & Composition

- **Marges de respiration :** Toujours au moins `12%` à `18%` de largeur vide sur les côtés
  gauche/droit et `10%` en haut.
- **Vue Éditeur + Marge (2 colonnes) :**
  - Colonne principale (texte) : `max-width: 560px`, alignée à gauche à partir de `left: 16%`.
  - Colonne de marge (commentaires) : positionnée à droite de la colonne principale avec un écart
    (`gap: 64px`), largeur `max-width: 240px`, alignée sur la ligne de base du premier paragraphe.
- **Vue Zen (1 colonne centrée verticalement/horizontalement) :**
  - Bloc centré dans une zone de lecture de `max-width: 640px`, décalé légèrement au-dessus du
    centre vertical (`margin-top: 28vh`).
- **Menus & Modales :** Centrés horizontalement, largeur `min(920px, 84vw)` pour le menu principal
  et la modale de réglages.

---

## 6. Spécifications des Composants Graphiques

### 6.1 Titre éditorial (`h1`)
- Police : `--font-serif-display`
- Taille : `52px` (`3.25rem`), poids `400`, couleur `--ink-primary`.
- Marge inférieure : `36px` (`2.25rem`).

### 6.2 Paragraphe éditorial & Surlignage
- Texte : `19px` (`1.1875rem`), couleur `--ink-body`, interligne `1.65`.
- Espacement entre paragraphes : `28px`.
- **Texte surligné (sélection/emphase) :**
  - `background-color: var(--bg-highlight);`
  - `border-bottom: 1px solid var(--border-highlight);`
  - `padding: 2px 4px;`
  - Aucun arrondi marqué (`border-radius: 2px`).

### 6.3 Annotation en marge
- **Métadonnée auteur/date :** `13px`, italique, couleur `--ink-secondary`, marge basse `8px`.
- **Texte du commentaire :** `17px`, serif, couleur `--ink-accent-navy`, interligne `1.5`.
- **Actions textuelles en dessous (`Répondre`, `Résoudre`) :**
  - Disposées horizontalement avec `gap: 20px`, marge haute `16px`.
  - Taille `13px`, couleur `--ink-body`, pas de fond ni de bordure, curseur pointeur.

### 6.4 Vue Zen (Écriture focalisée)
- **Paragraphe précédent :** `22px`, couleur `--ink-muted`, marge basse `32px`.
- **Paragraphe actif :** `23px`, couleur `--ink-primary`, interligne `1.55`.
- **Curseur d'écriture :** barre verticale fine (`width: 1.5px`, `height: 1.2em`), couleur
  `--ink-accent-navy`, alignée sur la ligne de base.
- **Indication pied de page :** centrée en bas (`bottom: 32px`), `12px`, italique, couleur
  `--ink-muted`.

### 6.5 Menu principal flottant (3 colonnes)
- **Conteneur :** fond `#FFFFFF`, bordure supérieure `2px solid var(--accent-gold)`, autres côtés
  `1px solid var(--border-hairline)`, rayon `4px`, ombre `--shadow-floating`, padding `36px 40px`.
- **Structure :** 3 colonnes égales (`grid-template-columns: repeat(3, 1fr)`), séparées par des
  filets verticaux `1px solid var(--border-subtle)` avec padding horizontal interne `28px`.
- **En-tête de colonne :** `26px`, italique, `--ink-primary`, marge basse `22px`.
- **Ligne d'item :** `display: flex; justify-content: space-between; align-items: baseline;
  padding: 9px 0; font-size: 16px; color: var(--ink-body);`
- **Raccourci à droite :** `13px`, italique, `--ink-secondary`.
- **Chevron de sous-menu (`>`) :** `12px`, `--ink-secondary`.

### 6.6 Menu contextuel déclenché par `/` (Slash menu)
- **Déclencheur `/` :** couleur `--ink-accent-navy`, suivi d'un filet horizontal
  `1px solid var(--accent-gold)` sur toute la largeur de la colonne (`max-width: 360px`).
- **Popover :** sous le filet, largeur `260px`, fond `#FFFFFF`, ombre `--shadow-floating`,
  padding vertical `6px 0`.
- **Item :** padding `10px 16px`, `display: flex; justify-content: space-between; font-size: 15px;
  color: var(--ink-body);`
- **Item actif/survolé :** fond `--bg-active-item` (`#F1F3F6`).
- **Raccourci à droite :** `13px`, `--ink-secondary` (italique pour `bibliothèque`).

### 6.7 Modale de réglages (2 panneaux)
- **Conteneur :** fond `#FFFFFF`, ombre `--shadow-modal`, rayon `4px`, largeur `880px`, hauteur
  min `480px`, `display: grid; grid-template-columns: 220px 1fr;`.
- **Panneau latéral gauche :**
  - Fond `--bg-sidebar`, bordure droite `1px solid var(--border-subtle)`, padding `36px 28px`.
  - Liste verticale d'onglets : `16px`, couleur `--ink-secondary`, espacement `18px`.
  - Onglet actif : italique, couleur `--ink-primary`.
- **Panneau principal droit :**
  - Padding `36px 44px`.
  - **En-tête :** titre `28px` italique `--ink-primary` à gauche ; bouton fermeture `×`
    (`20px`, `--ink-secondary`) à droite.
  - **Lignes de formulaire :** `display: flex; justify-content: space-between; align-items: center;
    padding: 18px 0; border-bottom: 1px solid var(--border-subtle); font-size: 15px;
    color: var(--ink-body);`
  - **Valeur/chemin à droite :** italique, `--ink-secondary`.
  - **Case à cocher :** carré `18px × 18px`, fond `--ink-navy-strong`, coche blanche `#FFFFFF`,
    rayon `2px`.
  - **Sélecteur (`.docx v`) :** texte `--ink-navy-strong`, chevron `v` fin, bordure inférieure
    `1px solid var(--accent-gold)`, padding bas `3px`.
  - **Note explicative :** `13px`, italique, `--ink-secondary`, marge `14px 0 22px`.
  - **Boutons d'action texte (`Exporter (JSON)`, `Restaurer un export`) :** `15px`, couleur
    `--ink-accent-navy`, sans fond, espacés de `24px`.

---

## 7. Garde-fous Graphiques (Interdits)

1. **Jamais de couleur de fond grise foncée ou noire** en plein écran : le canvas reste toujours
   `#FAF8F5`.
2. **Jamais de `font-weight: bold`** ni de capitales (`text-transform: uppercase`) : casse normale
   et graisse `400` exclusivement.
3. **Jamais d'icônes SVG complexes ou de bibliothèques d'icônes** : uniquement des glyphes
   typographiques (`×`, `>`, `v`, `/`, `#`, `##`, `-`). Les icônes SVG existantes de l'application
   (barre du haut) sont conservées telles quelles.
4. **Jamais de bordures épaisses** (`> 2px`) ni de coins très arrondis (`border-radius > 6px`).
5. **Jamais saturer les interactions** : les boutons sont des textes colorés
   (`--ink-accent-navy`), sans fond plein ni contour, sauf la case à cocher.

---

## 8. Adaptation MD9 — Contrat d'exécution

### 8.1 Périmètre

| Cible | Fichiers | Déploiement OVH |
|---|---|---|
| Application web | `src/charte.css` (nouveau), `src/index.html`, `src/fonts/` (4 woff2 déjà posés) | `/www/MD-Cloud/` |
| Mini-site vitrine | `site/style.css`, `site/index.html`, `site/fonctions.html`, `site/service-worker.js`, `site/fonts/` (4 woff2 déjà posés) | `/www/jeux/MD9/` |

**Hors périmètre :** `src/review.html`, `server/review-client.css`, `maquette/`, toute la logique
JS, le thème sombre (il conserve sa palette existante), les icônes PNG/SVG de l'application,
`site/site.js`, `site/config.js`.

### 8.2 Architecture — Application (`src/`)

`src/style.css` fait 1 569 lignes et **n'est pas modifié**. La charte est injectée par un nouveau
fichier **`src/charte.css`** chargé après `style.css` dans `src/index.html` :

```html
<link rel="stylesheet" href="style.css?v=9.0.6">
<link rel="stylesheet" href="charte.css?v=9.0.1">
```

Règles de structure de `charte.css` :

1. **`@font-face`** (non scopées) pour les 4 fichiers déjà présents dans `src/fonts/` :
   `cormorant-garamond-400.woff2`, `cormorant-garamond-italic.woff2`
   (family `'Cormorant Garamond'`, styles normal/italic, weight 400) et
   `newsreader-400.woff2`, `newsreader-italic.woff2` (family `'Newsreader'`, idem),
   `font-display: swap`, `unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC;`
   (latin).
2. **Bloc `:root` de jetons** (non scopé) : redéfinit les variables existantes de `style.css`
   selon la table 8.3. Le thème sombre garde la victoire car `style.css` déclare ses jetons
   sombres sous `:root[data-theme="dark"]` (spécificité supérieure à `:root`).
3. **Surcharges de composants** : toutes les règles scopées
   `:root:not([data-theme="dark"]) …` (thème clair uniquement).
4. **Poids 400 et casse** : les surcharges `font-weight: 400` et `text-transform: none` peuvent
   s'appliquer dans les deux thèmes (elles ne dépendent pas de la couleur) — les mettre hors
   scope est toléré, les mettre dans le scope l'est aussi.

### 8.3 Table de correspondance des jetons (application)

| Variable `style.css` | Valeur charte | Rôle charte |
|---|---|---|
| `--bg` | `#FAF8F5` | bg-canvas |
| `--paper` | `#FFFFFF` | bg-surface |
| `--ink` | `#141413` | ink-primary |
| `--text` | `#1C1B19` | ink-body |
| `--soft` | `#6E6D68` | ink-secondary |
| `--muted` | `#7B7A75` | ink-muted |
| `--faint` | `#94938D` | dérivé (entre muted et line) |
| `--line` | `#EAE6DF` | border-hairline |
| `--line-strong` | `#DDD8CE` | dérivé |
| `--hover` | `#F1F3F6` | bg-active-item |
| `--active` | `#EBEEF2` | dérivé (légèrement plus soutenu que hover) |
| `--highlight` | `#F1ECE2` | bg-highlight |
| `--warm` | `#F1ECE2` | bg-highlight |
| `--green` | `#3B9A5E` | conservé (fonctionnel) |
| `--blue` | `#223556` | ink-accent-navy |
| `--orange` | `#B9965B` | accent-gold |
| `--red` | `#D34A43` | conservé (fonctionnel) |
| `--font` | `'Newsreader','EB Garamond','Lora',Garamond,Georgia,serif` | font-serif-body |
| `--mono` | conservé | — |
| `--editor-font` | `var(--font)` | corps éditorial serif |
| `--editor-size` | `19px` | text-body-lg |
| `--page-width` | `560px` | colonne principale charte §5 |
| `--shadow-menu` | `0 12px 36px rgba(20,20,19,.06), 0 2px 8px rgba(20,20,19,.03)` | shadow-floating |
| `--shadow-soft` | `0 2px 8px rgba(20,20,19,.03)` | dérivé |

### 8.4 Mapping des composants (application)

Repérer les sélecteurs réels dans `src/style.css` (grep) et les surcharger dans `charte.css` :

- **Barre du haut `.topbar`** : filet bas `1px solid #EAE6DF` ; `.brand-name` 12px poids 400,
  gris `#6E6D68`.
- **Liste latérale `.sidebar`** : fond `#FAF8F5`, filet droit `#EAE6DF` ; document/dossier actif
  fond `#F1F3F6` rayon 4px ; titres de dossier en `--ink` 400.
- **Éditeur** : `.doc-title` en `'Cormorant Garamond'` poids 400 (titre éditorial) ;
  `.doc-body` Newsreader 19px/1.65, inter-paragraphe 28px ; `mark`/surlignage et
  `::selection` fond `#F1ECE2` + `border-bottom: 1px solid #C5B89E` (padding 2px 4px, rayon 2px) ;
  citations de document (`blockquote`) `#223556`.
- **Menu principal** (menu flottant opened from `#menuBtn`) : fond `#FFFFFF`,
  `border-top: 2px solid #B9965B`, autres filets `1px solid #EAE6DF`, rayon 4px,
  ombre shadow-floating, en-têtes de sections/groupes en italique 400, items 15–16px poids 400,
  raccourcis (`kbd`/`.shortcut`) 13px italique `#6E6D68`, chevrons `>` 12px `#6E6D68`.
- **Menus contextuels & palette Ctrl K & menu `/`** : fond `#FFFFFF`, rayon 4px, ombre
  shadow-floating, item survolé/actif fond `#F1F3F6`, déclencheur/curseur `/` en `#223556`.
- **Modale de réglages** : fond `#FFFFFF`, ombre shadow-modal, rayon 4px ; si elle a un panneau
  latéral d'onglets : fond `#FCFBFA`, filet droit `#EFECE6`, onglet actif italique `#141413` ;
  lignes de formulaire filet bas `1px solid #EFECE6`, libellés 15px `#1C1B19`, valeurs/chemins à
  droite italiques `#6E6D68` ; cases à cocher carrées 18px fond `#1F2E4D` coche blanche rayon 2px ;
  `<select>` bordure basse `1px solid #B9965B` texte `#1F2E4D` ; boutons d'action en texte
  `#223556` sans fond.
- **Mode zen** : paragraphe précédent 22px `#7B7A75` ; paragraphe actif 23px `#141413` lh 1.55 ;
  curseur barre `#223556` ; indication pied de page 12px italique `#7B7A75`.
- **Relecteur (panneau droit)** : commentaires — métadonnée 13px italique `#6E6D68`, texte
  17px `#223556` lh 1.5, actions `Répondre`/`Résoudre` texte `#6E6D68` 13px.
- **Boutons génériques** : boutons texte (`trash-link`, actions de panneaux, `conn-retry`) en
  `#223556` sans fond ni bordure ; boutons à contour éventuels : rayon 4px, filet `#EAE6DF`.
- **Divers** : `::selection` fond `#F1ECE2` ; scrollbars conservées ; `text-transform: uppercase`
  → `none` partout (11 occurrences dans `style.css` et `site/style.css`) ; graisses 500/550/600/650
  des textes visibles → 400.

### 8.5 Mini-site (`site/`)

`site/style.css` (249 lignes) est **re-tokenisé directement** (pas de fichier override) :

- **Jetons** : `--paper: #FAF8F5` ; `--paper-soft: #F1ECE2` ; `--paper-deep: #EAE6DF` ;
  `--ink: #141413` ; `--ink-soft: #1C1B19` ; `--muted: #6E6D68` ; `--faint: #94938D` ;
  `--line: #EAE6DF` ; `--accent: #223556` ; `--accent-strong: #1F2E4D` ;
  `--accent-wash: #F1F3F6` ; `--moss: #6E6D68` ; `--moss-wash: #F1F3F6` ; `--gold: #B9965B` ;
  `--serif: 'Cormorant Garamond','EB Garamond','Playfair Display',Georgia,serif` ;
  `--sans: 'Newsreader','EB Garamond','Lora',Garamond,Georgia,serif` (aucune sans-serif).
- **`@font-face`** en tête de `site/style.css`, mêmes 4 fichiers dans `site/fonts/`.
- **`body`** : `--sans` (Newsreader), 16px, lh 1.65, `letter-spacing: 0.005em`.
- **Boutons `.btn`** : fond transparent, **sans bordure**, texte `#223556`, 15px, poids 400,
  rayon 4px ; survol : `border-bottom: 1px solid #B9965B` (ou soulignement or) ;
  `.btn-primary` : même traitement avec filet or 2px permanent ; `.btn-github` : idem texte ;
  `.btn.is-disabled` conservé.
- **Cartes `.card`, `.download-card`, `.github-card`, `.access-card`** : fond `#FFFFFF`,
  filet `1px solid #EAE6DF`, rayon 4px ; `.ico` en `#B9965B`.
- **Titres** : `h1`/`.hero h1` en `--serif` 400, `letter-spacing: -0.015em`, lh 1.15 ;
  `h2`/`h3` en `--serif` 400 ; `.eyebrow` 13px italique `#6E6D68` ; `.lead`/paragraphes
  `#1C1B19`.
- **Barre `.top`** : fond `rgba(250,248,245,.92)`, filet bas `#EAE6DF` ; `.brand` en `--serif`
  poids 400 18px ; liens `.top-nav` Newsreader 13px `#6E6D68`, survol `#223556`.
- **Pied `.foot`** : 13px italique `#6E6D68`, filet haut `#EAE6DF`.
- **Liens `a`** : `#223556` ; `.mirror`, `.muted`, `.section-sub` en `#6E6D68`.
- **`site/index.html` et `site/fonctions.html`** :
  - cache-buster : `style.css?v=9.0.0` → `style.css?v=9.0.1` (les deux pages) ;
  - favicon SVG (data-URI) et SVG `.brand` : `rect fill` → `#223556`, `circle fill` → `#B9965B`,
    traits `#FAF8F5` (les deux pages) ;
  - `.mock-top`/carte hero : conservés, re-couleurs via les jetons.
- **`site/service-worker.js`** : `PRECACHED_URLS` — `style.css?v=9.0.1`,
  `config.js?v=9.0.1`, `site.js?v=9.0.1`, ajout des 4 URLs `./fonts/*.woff2`.

### 8.6 Polices (fichiers déjà en place, fournis)

```
src/fonts/cormorant-garamond-400.woff2      (22 876 o)
src/fonts/cormorant-garamond-italic.woff2   (23 660 o)
src/fonts/newsreader-400.woff2              (22 480 o)
src/fonts/newsreader-italic.woff2           (24 340 o)
site/fonts/… (mêmes 4 fichiers, copie identique)
```

### 8.7 Vérification attendue (VERIFY)

Chaque VERIFY est une **chaîne littérale** imprimée par la commande (sortie code 0) :
- `src/charte.css` contient `#FAF8F5`, `Cormorant Garamond`, `Newsreader`,
  `:root:not([data-theme="dark"])`, `2px solid #B9965B`.
- `src/index.html` contient `charte.css?v=9.0.1`.
- `site/style.css` contient `#FAF8F5`, `223556`, `B9965B`, `Newsreader`, `Cormorant Garamond`,
  et ne contient plus `#f8f4ec`.
- `site/index.html` et `site/fonctions.html` contiennent `style.css?v=9.0.1` et `%23223556`.
- `site/service-worker.js` contient `style.css?v=9.0.1` et `fonts/`.
- Les 4 woff2 existent dans `src/fonts/` et `site/fonts/`.

Exemple de commande PowerShell (à adapter par étape) :

```powershell
(Select-String -Path "src\charte.css" -Pattern "FAF8F5" -Quiet) -and
(Select-String -Path "src\charte.css" -Pattern "Cormorant Garamond" -Quiet)
# attendu : True
```

`Select-String -Quiet` renvoie `True`/`False` ; le plan peut aussi utiliser
`node -e` ou `findstr`. Le plus important : la chaîne attendue est littérale et la sortie est 0.