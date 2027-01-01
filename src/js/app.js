import { storage, newId } from './storage.js?v=9.0.0';
import { markdownToHtml, markdownToDocx, markdownToOdt, markdownToRtf, markdownToPdf, markdownToLatex, markdownToEpub, importDocument } from './convert.js?v=9.0.0';
import { normalizeServerUrl, createCloudClient } from './cloud.js?v=9.0.0';
import { APP_VERSION, APP_BUILD } from './version.js?v=9.0.0';
import { normalizeWord, cleanWordToken, wordAtTextOffset, findDictionaryEntry, dictionarySynonyms, nearbyDictionaryWords } from './lexique-tools.js?v=9.0.5';
import { normalizeComment, applyProposalToText, sortCommentsForReview } from './review-tools.js?v=9.0.5';
import { computeStatistics } from './stats.js?v=9.0.5';
import { initExportCenter, openExportDialog, openImportDialog, exportSelection } from './export-center.js?v=9.0.5';
/* ============================================================
   ScribeMD 8 — maquette interactive (HTML/CSS/JS autonome)
   Priorité aux maquettes ; le texte sert de guide quand il ne
   contredit pas les images.
   ============================================================ */
(() => {
'use strict';

/* ---------- Raccourcis DOM ---------- */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clone = (o) => JSON.parse(JSON.stringify(o));

const stage = $('#stage');
const app = $('#app');
const titleEl = $('#docTitle');
const docBody = $('#docBody');
const textView = $('#textView');
const codeView = $('#codeView');
const editorPane = $('#editorPane');
const editorScroll = $('#editorScroll');
const sidebarList = $('#sidebarList');
const rightPanel = $('#rightPanel');
const workspace = $('.workspace');
const panelResizer = $('#panelResizer');
const panelReveal = $('#panelReveal');
const panelTabs = $('.panel-tabs');
const panelSearchTitle = $('#panelSearchTitle');
const sidebarEl = $('#sidebar');
const sidebarReveal = $('#sidebarReveal');
const sidebarResizer = $('#sidebarResizer');
const sidebarListView = $('#sidebarListView');
const sidebarHistoryView = $('#sidebarHistoryView');
const historyContent = $('#historyContent');
const historyDocTitle = $('#historyDocTitle');
const historyCenter = $('#historyCenter');
const searchInput = $('#searchQuery');
const replaceInput = $('#replaceQuery');
const searchCountEl = $('#searchCount');
const searchPrev = $('#searchPrev');
const searchNext = $('#searchNext');
const searchCase = $('#searchCase');
const searchWhole = $('#searchWhole');
const searchClear = $('#searchClear');
const replaceOne = $('#replaceOne');
const replaceAll = $('#replaceAll');
const searchResults = $('#searchResults');
const searchResultsHead = $('#searchResultsHead');
const planList = $('#planList');
const repeatList = $('#repeatList');
const reviewList = $('#reviewList');
const reviewHead = $('#reviewHead');
const menuPopover = $('#menuPopover');
const logoMenu = $('#logoMenu');
const ctxLayer = $('#ctxLayer');
const sheetLayer = $('#sheetLayer');
const paletteLayer = $('#paletteLayer');
const paletteInput = $('#paletteInput');
const paletteResults = $('#paletteResults');
const settingsLayer = $('#settingsLayer');
const settingsTitle = $('#settingsTitle');
const helpLayer = $('#helpLayer');
const statusLeft = $('#statusLeft');
const statusWords = $('#statusWords');
const syncWrap = $('#syncWrap');
const trashLink = $('#trashLink');
const newFolderBtn = $('#newFolderBtn');
const sidebarTrashView = $('#sidebarTrashView');
const trashSidebarContent = $('#trashSidebarContent');
const trashCenter = $('#trashCenter');
const slashMenu = $('#slashMenu');
const toastEl = $('#toast');
const mobileActionBar = $('#mobileActionBar');
const sidebarScrim = $('#sidebarScrim');
const panelScrim = $('#panelScrim');
const connLabel = $('#connLabel');
const connRetry = $('#connRetry');
const codeBtn = $('#codeBtn');
const reviewBtn = $('#reviewBtn');
const menuBtn = $('#menuBtn');
const sidebarToggle = $('#sidebarToggle');
const demoToggle = $('#demoToggle');
const demoPanel = $('#demoPanel');
const demoScenarios = $('#demoScenarios');
const demoSizes = $('#demoSizes');
const demoConn = $('#demoConn');
const rightsGallery = $('#rightsGallery');
const rightsGrid = $('#rightsGrid');
const tactileGallery = $('#tactileGallery');
const tactileCards = $('#tactileCards');
const figureInspector = $('#figureInspector');
const fiName = $('#fiName'), fiCaption = $('#fiCaption'), fiSize = $('#fiSize');
const libraryLayer = $('#libraryLayer');
const libTitle = $('#libTitle'), libSubtitle = $('#libSubtitle');
const libNav = $('#libNav'), libGrid = $('#libGrid'), libSearch = $('#libSearch');
const libCount = $('#libCount'), libDrop = $('#libDrop'), libFile = $('#libFile');
const libInsert = $('#libInsert');
const linkLayer = $('#linkLayer');
const linkUrl = $('#linkUrl'), linkDoc = $('#linkDoc'), linkAnchor = $('#linkAnchor'), linkText = $('#linkText');
const linkNote = $('#linkNote');
const helpGrid = $('#helpGrid');
const scList = $('#scList');
const scStatus = $('#scStatus');

/* ---------- Icônes ---------- */
const ARROW = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.8l6.2 4.2L3 10.2z"/></svg>';
const TWISTY = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.4 3.4L6 9.4l3.6-6z"/></svg>';
const CHECK = '✓';

/* ---------- Données ---------- */
const CODE_MD = `# Le vieux loup

Le loup s’était arrêté à la **lisière du bois**.

## La meute

> Il pensait à sa meute.

- la neige
- les maisons allumées`;

const INITIAL_FOLDERS = {
  recits:  { name: 'Récits',  docs: ['vieux-loup', 'notes', 'expedition'] },
  projets: { name: 'Projets', docs: ['projet'] }
};

const INITIAL_DOCS = {
  'vieux-loup': {
    id: 'vieux-loup', title: 'Le vieux loup', folder: 'recits', favorite: false, hidden: false,
    toc: ['La lisière', 'La meute', 'Le retour'],
    html: '<p>Le loup s’était arrêté à la lisière du bois. Le loup regardait les maisons allumées sans oser approcher.</p><p>Il pensait à sa meute, à tout ce qu’il avait laissé derrière lui.</p>'
  },
  'notes': {
    id: 'notes', title: 'Notes d’atelier', folder: 'recits', favorite: false, hidden: false, toc: [],
    html: '<p>Notes d’atelier : relire les chapitres, vérifier la cohérence des saisons.</p><p>La neige revient à la fin du récit.</p>'
  },
  'expedition': {
    id: 'expedition', title: 'Expédition du vieux loup', folder: 'recits', favorite: false, hidden: true, toc: [],
    html: '<p>Expédition du vieux loup : le convoi quitta la lisière avant l’aube.</p><p>Personne ne parla jusqu’à la rivière.</p>'
  },
  'projet': {
    id: 'projet', title: 'Carnet de bord', folder: 'projets', favorite: false, hidden: false, toc: [],
    html: '<p>Carnet de bord du projet.</p><p>Lister les chapitres, puis revenir au vieux loup.</p>'
  },
  'mon-chien': {
    id: 'mon-chien', title: 'Mon chien', folder: null, favorite: true, hidden: false, toc: [],
    html: '<p>Mon chien dort au soleil, le museau posé sur ses pattes.</p><p>Il rêve probablement de longues promenades.</p>'
  },
  'premier': {
    id: 'premier', title: 'Mon premier document', folder: null, favorite: false, hidden: false, toc: [],
    html: '<p>Bienvenue dans votre carnet d’écriture. Commencez à écrire ici.</p><h2>Mise en forme</h2><p>Vous pouvez écrire en <em>italique</em>, en <strong>gras</strong>, ou ajouter une citation.</p>'
  }
};

/* ---------- Historique (versions par document) et corbeille ---------- */
const INITIAL_HISTORY = {
  'vieux-loup': [
    { id: 'v-loup-1', ts: 'Aujourd’hui, 09:12', label: 'Version manuelle', auto: false, html: '<p>Le loup s’était arrêté à la lisière du bois.</p>' },
    { id: 'v-loup-2', ts: 'Hier, 18:40', label: 'Automatique', auto: true, html: '<p>Le loup s’était arrêté à la lisière du bois. Il regardait les maisons allumées.</p>' },
    { id: 'v-loup-3', ts: 'Hier, 17:05', label: 'Automatique', auto: true, html: '<p>Le loup s’était arrêté à la lisière du bois. Il regardait les maisons.</p>' }
  ],
  'premier': [
    { id: 'v-prem-1', ts: 'Hier, 16:20', label: 'Automatique', auto: true, html: '<p>Bienvenue dans votre carnet d’écriture. Commencez à écrire ici.</p>' }
  ]
};
Object.keys(INITIAL_DOCS).forEach((id) => { INITIAL_DOCS[id].history = clone(INITIAL_HISTORY[id] || []); });

const INITIAL_TRASH = [
  { id: 'trash-1', title: 'Brouillon ancien', folder: null, deletedAt: 'Aujourd’hui, 08:15', toc: [], html: '<p>Brouillon ancien mis de côté.</p>' },
  { id: 'trash-2', title: 'Notes de septembre', folder: 'recits', deletedAt: 'Hier, 21:04', toc: [], html: '<p>Notes prises en septembre.</p>' },
  { id: 'trash-3', title: 'Idée de roman', folder: null, deletedAt: 'Hier, 15:30', toc: [], html: '<p>Une idée à reprendre plus tard.</p>' },
  { id: 'trash-4', title: 'Chapitre supprimé', folder: 'recits', deletedAt: '27/12/2026', toc: [], html: '<p>Chapitre retiré du récit.</p>' },
  { id: 'trash-5', title: 'Essai sur la neige', folder: 'projets', deletedAt: '26/12/2026', toc: [], html: '<p>Essai abandonné.</p>' },
  { id: 'trash-6', title: 'Sans titre', folder: null, deletedAt: '24/12/2026', toc: [], html: '<p></p>' }
];

/* ---------- Bibliothèque : illustrations et fichiers d'exemple ---------- */
const svgUri = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(/\s{2,}/g, ' ').trim());

function illustration(kind) {
  const base = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">';
  if (kind === 'lisiere') {
    return svgUri(base +
      '<rect width="800" height="500" fill="#ece4d5"/><circle cx="608" cy="118" r="62" fill="#f7f1e5"/>' +
      '<path d="M0 356 Q150 300 300 340 T590 326 T800 348 V500 H0Z" fill="#c9bda5"/>' +
      '<path d="M0 418 Q210 372 430 406 T800 386 V500 H0Z" fill="#a99d85"/>' +
      '<g fill="#55584d"><path d="M110 170l46 108h-92z"/><path d="M110 212l62 138h-124z"/><path d="M180 200l38 88h-76z"/><path d="M734 180l52 120h-104z"/><path d="M734 232l68 150h-136z"/></g>' +
      '<g fill="#3f4239"><rect x="104" y="360" width="12" height="80"/><rect x="174" y="340" width="10" height="70"/><rect x="728" y="372" width="12" height="86"/></g>' +
      '<path d="M300 436 Q400 410 500 432 T680 430" fill="none" stroke="#8e846f" stroke-width="7" stroke-linecap="round"/>' +
      '</svg>');
  }
  if (kind === 'maisons') {
    return svgUri(base +
      '<rect width="800" height="500" fill="#303b45"/><g fill="#d8d2c2" opacity=".7"><circle cx="90" cy="70" r="2"/><circle cx="170" cy="130" r="1.6"/><circle cx="280" cy="60" r="2"/><circle cx="430" cy="100" r="1.5"/><circle cx="520" cy="50" r="2"/><circle cx="690" cy="86" r="1.8"/><circle cx="740" cy="150" r="1.4"/></g>' +
      '<path d="M0 360 Q170 310 360 348 T800 334 V500 H0Z" fill="#242c34"/>' +
      '<g><rect x="118" y="282" width="150" height="128" fill="#48535a"/><path d="M98 288l95-78 95 78z" fill="#1d252c"/><rect x="378" y="256" width="190" height="154" fill="#414c54"/><path d="M354 264l119-92 119 92z" fill="#1d252c"/><rect x="628" y="300" width="120" height="110" fill="#4a555c"/><path d="M610 306l78-64 78 64z" fill="#1d252c"/></g>' +
      '<g fill="#f2c46b"><rect x="156" y="314" width="30" height="38"/><rect x="214" y="314" width="30" height="38"/><rect x="156" y="372" width="30" height="38"/><rect x="432" y="292" width="34" height="42"/><rect x="492" y="292" width="34" height="42"/><rect x="432" y="356" width="34" height="42"/><rect x="664" y="334" width="28" height="34"/><rect x="704" y="334" width="28" height="34"/></g>' +
      '<g fill="#fff" opacity=".55"><circle cx="70" cy="210" r="3"/><circle cx="250" cy="180" r="2.5"/><circle cx="330" cy="260" r="3"/><circle cx="590" cy="220" r="2.5"/><circle cx="690" cy="240" r="3"/><circle cx="120" cy="420" r="2.5"/><circle cx="360" cy="440" r="3"/><circle cx="610" cy="430" r="2.5"/></g>' +
      '</svg>');
  }
  if (kind === 'meute') {
    const wolf = '<path d="M0 78 L46 44 L38 66 L84 66 L104 78 L86 86 L84 108 L74 108 L72 92 L26 92 L18 108 L8 108 L6 88 Z"/>';
    return svgUri(base +
      '<rect width="800" height="500" fill="#e7e0d2"/><circle cx="624" cy="112" r="58" fill="#dbc6a4"/>' +
      '<path d="M0 332 Q180 280 370 322 T800 312 V500 H0Z" fill="#c4b8a1"/>' +
      '<path d="M0 394 Q230 348 470 386 T800 372 V500 H0Z" fill="#8d8575"/>' +
      `<g fill="#4f5149"><g transform="translate(180 286) scale(1.25)">${wolf}</g><g transform="translate(340 264) scale(1.5)">${wolf}</g><g transform="translate(540 294) scale(1.05)">${wolf}</g></g>` +
      '<g fill="#4f5149" opacity=".6"><path d="M92 208l24 56H68z"/><path d="M92 232l30 68H62z"/><path d="M730 196l28 64h-56z"/><path d="M730 224l34 76h-68z"/></g>' +
      '</svg>');
  }
  if (kind === 'neige') {
    return svgUri(base +
      '<rect width="800" height="500" fill="#e8ebea"/><circle cx="150" cy="100" r="48" fill="#f8f8f6"/>' +
      '<path d="M0 348 Q190 292 390 334 T800 320 V500 H0Z" fill="#d0d7d5"/>' +
      '<path d="M0 410 Q230 368 450 402 T800 386 V500 H0Z" fill="#b3bfbc"/>' +
      '<g fill="#5c6c68"><path d="M470 224l42 104h-84z"/><path d="M470 262l56 122h-112z"/><path d="M592 266l34 86h-68z"/><path d="M592 296l46 104h-92z"/><path d="M708 306l30 78h-60z"/></g>' +
      '<g fill="#fff" opacity=".9"><circle cx="80" cy="70" r="4"/><circle cx="210" cy="150" r="3.5"/><circle cx="300" cy="80" r="4"/><circle cx="380" cy="200" r="3"/><circle cx="120" cy="250" r="4"/><circle cx="680" cy="100" r="4"/><circle cx="740" cy="210" r="3"/><circle cx="610" cy="180" r="3.5"/><circle cx="540" cy="90" r="3"/><circle cx="250" cy="430" r="4"/><circle cx="90" cy="400" r="3"/><circle cx="420" cy="450" r="3.5"/></g>' +
      '</svg>');
  }
  // atelier
  return svgUri(base +
    '<rect width="800" height="500" fill="#e6decf"/>' +
    '<g transform="rotate(-3 400 250)"><rect x="178" y="78" width="444" height="344" rx="8" fill="#faf7f0"/><g stroke="#c9c0ae" stroke-width="5" stroke-linecap="round"><path d="M238 150h190"/><path d="M238 190h310"/><path d="M238 230h280"/><path d="M238 270h300"/><path d="M238 310h170"/></g><circle cx="548" cy="342" r="30" fill="#c77a55"/></g>' +
    '<g transform="rotate(24 610 300)"><rect x="596" y="170" width="24" height="190" rx="4" fill="#d5a64c"/><path d="M596 360l12 36 12-36z" fill="#e7d5b3"/><path d="M605 388l3 8 3-8z" fill="#3d3d38"/><rect x="596" y="160" width="24" height="20" rx="3" fill="#b9806b"/></g>' +
    '</svg>');
}

function fmtBytes(n) {
  if (!Number.isFinite(n) || n <= 0) return '—';
  if (n < 1024) return n + ' o';
  if (n < 1024 * 1024) return Math.round(n / 1024) + ' Ko';
  return (n / 1048576).toFixed(1).replace('.', ',') + ' Mo';
}

const INITIAL_LIB_FOLDERS = {
  recits: { name: 'Récits' },
  atelier: { name: 'Atelier' }
};

const INITIAL_LIB_ITEMS = [
  { id: 'img-lisiere', type: 'image', name: 'Lisière du bois', folder: 'recits', bytes: 184320, w: 1600, h: 1000, src: illustration('lisiere') },
  { id: 'img-maisons', type: 'image', name: 'Maisons allumées', folder: 'recits', bytes: 215040, w: 1600, h: 1000, src: illustration('maisons') },
  { id: 'img-meute', type: 'image', name: 'La meute', folder: 'recits', bytes: 172032, w: 1600, h: 1000, src: illustration('meute') },
  { id: 'img-neige', type: 'image', name: 'Première neige', folder: 'atelier', bytes: 159744, w: 1600, h: 1000, src: illustration('neige') },
  { id: 'img-atelier', type: 'image', name: 'Carnet d’atelier', folder: 'atelier', bytes: 143360, w: 1600, h: 1000, src: illustration('atelier') },
  { id: 'file-notes', type: 'file', name: 'Notes de terrain', ext: 'PDF', folder: 'recits', bytes: 245760, date: '28/12/2026' },
  { id: 'file-plan', type: 'file', name: 'Plan des chapitres', ext: 'DOCX', folder: 'atelier', bytes: 38912, date: '27/12/2026' },
  { id: 'file-atelier', type: 'file', name: 'Notes d’atelier', ext: 'MD', folder: null, bytes: 4096, date: '26/12/2026' }
];

const COMMANDS = [
  { id: 'new-doc',       label: 'Nouveau document',                       meta: 'Ctrl N',       action: 'new-doc' },
  { id: 'save',          label: 'Enregistrer',                            meta: 'Ctrl S',       action: 'save' },
  { id: 'export',        label: 'Exporter…',                                                    action: 'export' },
  { id: 'import',        label: 'Importer…',                                                    action: 'import' },
  { id: 'search-replace',label: 'Rechercher et remplacer',                meta: 'Ctrl F',       action: 'search-replace' },
  { id: 'analyse',       label: 'Analyse — statistiques et répétitions',  meta: 'Ctrl Maj A',   action: 'panel-analyse' },
  { id: 'relecture',     label: 'Relecture',                              meta: 'Ctrl Maj R',   action: 'panel-relecture' },
  { id: 'code',          label: 'Vue du code Markdown',                   meta: 'Ctrl E',       action: 'toggle-code' },
  { id: 'insert-image',  label: 'Insérer une image ou un fichier…',                             action: 'open-library' },
  { id: 'insert-link',   label: 'Insérer un lien…',                       meta: 'Ctrl L',       action: 'open-link' },
  { id: 'zen',           label: 'Mode zen',                               meta: 'F11',          action: 'zen' },
  { id: 'settings',      label: 'Écriture et apparence',                  meta: 'Ctrl ,',       action: 'settings' },
  { id: 'help',          label: 'Aide — raccourcis clavier',              meta: 'F1',           action: 'help' },
  { id: 'corbeille',     label: 'Corbeille (6)',                                                action: 'trash' },
  { id: 'historique',    label: 'Historique',                                                   action: 'history' },
  { id: 'sync',          label: 'Connexion et synchronisation',                                 action: 'sync' },
  { id: 'devices',       label: 'Mes appareils',                                                action: 'devices' },
  { id: 'new-folder',    label: 'Nouveau dossier',                        meta: 'Ctrl Maj N',   action: 'new-folder' }
];

const TEXT_SNIPPETS = [
  { text: '« … sans oser explorer … »', meta: 'ligne 4', hay: 'sans oser explorer expédition vieux loup' },
  { text: '« Le loup s’était arrêté à la lisière du bois. »', meta: 'ligne 1', hay: 'loup arrêté lisière bois' },
  { text: '« Il pensait à sa meute, à tout ce qu’il avait laissé derrière lui. »', meta: 'ligne 2', hay: 'pensait meute laissé derrière' }
];

const SLASH_ITEMS = [
  { id: 'h1',      label: 'Titre 1',        mark: '#' },
  { id: 'h2',      label: 'Titre 2',        mark: '##' },
  { id: 'list',    label: 'Liste',          mark: '-' },
  { id: 'check',   label: 'Liste à cocher', mark: '- [ ]' },
  { id: 'quote',   label: 'Citation',       mark: '>' },
  { id: 'code',    label: 'Bloc de code',   mark: '```' },
  { id: 'table',   label: 'Tableau',        mark: '' },
  { id: 'image',   label: 'Image',          mark: '' },
  { id: 'file',    label: 'Fichier',        mark: '' },
  { id: 'link',    label: 'Lien',           mark: 'Ctrl L' }
];

const SCENARIOS = [
  { id: 'base',             label: 'Écran principal' },
  { id: 'sombre',           label: 'Thème sombre' },
  { id: 'menu',             label: 'Menu principal' },
  { id: 'analyse',          label: 'Analyse' },
  { id: 'relecture',        label: 'Relecture + correction' },
  { id: 'code',             label: 'Vue du code Markdown' },
  { id: 'slash',            label: 'Menu « / »' },
  { id: 'palette',          label: 'Palette Ctrl K' },
  { id: 'reglages',         label: 'Réglages' },
  { id: 'raccourcis',       label: 'Raccourcis — modifier / ajouter' },
  { id: 'recherche',        label: 'Rechercher / remplacer' },
  { id: 'historique',       label: 'Historique du document' },
  { id: 'corbeille',        label: 'Corbeille' },
  { id: 'aide',             label: 'Aide — raccourcis' },
  { id: 'medias',           label: 'Bibliothèque — image / fichier' },
  { id: 'image',            label: 'Image — nom, légende, taille, centré' },
  { id: 'lien',             label: 'Lien — document / ancre' },
  { id: 'format-txt',       label: 'Texte — Mettre en forme (Titre 1/2/3)' },
  { id: 'contexte-doc',     label: 'Clic droit sur un document' },
  { id: 'clic-droits',      label: 'Tous les clics droits' },
  { id: 'tactile',          label: 'Tactile — 3 composants' },
  { id: 'mobile',           label: 'Mobile — appui long texte' },
  { id: 'mobile-selection', label: 'Mobile — sélection' },
  { id: 'vertical',         label: 'Vertical 780 px' }
];

const CONN = {
  sync:    { label: 'Synchronisé' },
  send:    { label: 'Envoi en cours' },
  offline: { label: 'Hors ligne, gardé en local' },
  error:   { label: 'Échec' }
};

const THEME_KEY = 'scribemd-theme';

function applyTheme(theme, opts = {}) {
  const next = theme === 'dark' ? 'dark' : 'light';
  state.theme = next;
  document.documentElement.dataset.theme = next;
  const sel = $('#setTheme');
  if (sel) sel.value = next;
  const brand = document.querySelector('.brand-mark');
  if (brand) brand.src = next === 'dark' ? 'assets/logo-dark.png' : 'assets/logo.png';
  try { localStorage.setItem(THEME_KEY, next); } catch (_) {}
  if (!opts.silent) showToast(next === 'dark' ? 'Thème sombre' : 'Thème clair');
}

/* ---------- Raccourcis : catalogue unique, modifiable ---------- */
const SHORTCUT_GROUPS = ['Documents', 'Se déplacer', 'Écrire', 'Relire et régler'];
const LOCAL_SHORTCUTS = new Set(['elem-prec', 'elem-suiv', 'replier', 'deplier', 'fermer']);
const MODIFIER_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta', 'CapsLock', 'OS', 'AltGraph', 'Dead', 'Process', 'Unidentified']);

const DEFAULT_SHORTCUTS = [
  { id: 'new-doc',       group: 'Documents',        label: 'Nouveau',                    keys: ['Ctrl N'] },
  { id: 'new-folder',    group: 'Documents',        label: 'Nouveau dossier',            keys: ['Ctrl Maj N'] },
  { id: 'open',          group: 'Documents',        label: 'Ouvrir',                     keys: ['Ctrl O'] },
  { id: 'save',          group: 'Documents',        label: 'Enregistrer',                keys: ['Ctrl S'] },
  { id: 'export',        group: 'Documents',        label: 'Exporter',                   keys: ['Ctrl Maj E'] },
  { id: 'rename',        group: 'Documents',        label: 'Renommer',                   keys: ['F2'] },
  { id: 'trash',         group: 'Documents',        label: 'Corbeille',                  keys: ['Suppr'] },

  { id: 'palette',       group: 'Se déplacer',      label: 'Toutes les commandes',       keys: ['Ctrl K'] },
  { id: 'zone-liste',    group: 'Se déplacer',      label: 'Liste',                      keys: ['Ctrl 1'] },
  { id: 'zone-texte',    group: 'Se déplacer',      label: 'Texte',                      keys: ['Ctrl 2'] },
  { id: 'zone-panneau',  group: 'Se déplacer',      label: 'Panneau',                    keys: ['Ctrl 3'] },
  { id: 'zone-suivante', group: 'Se déplacer',      label: 'Zone suivante',              keys: ['F6'] },
  { id: 'titre-prec',    group: 'Se déplacer',      label: 'Titre précédent',            keys: ['Alt ↑'] },
  { id: 'titre-suiv',    group: 'Se déplacer',      label: 'Titre suivant',              keys: ['Alt ↓'] },
  { id: 'doc-suivant',   group: 'Se déplacer',      label: 'Document suivant',           keys: ['Ctrl Tab'] },
  { id: 'doc-precedent', group: 'Se déplacer',      label: 'Document précédent',         keys: ['Ctrl Maj Tab'] },
  { id: 'menu-ctx',      group: 'Se déplacer',      label: 'Menu contextuel',            keys: ['Maj F10'] },
  { id: 'elem-prec',     group: 'Se déplacer',      label: 'Élément précédent',          keys: ['↑'] },
  { id: 'elem-suiv',     group: 'Se déplacer',      label: 'Élément suivant',            keys: ['↓'] },
  { id: 'replier',       group: 'Se déplacer',      label: 'Replier',                    keys: ['←'] },
  { id: 'deplier',       group: 'Se déplacer',      label: 'Déplier',                    keys: ['→'] },
  { id: 'fermer',        group: 'Se déplacer',      label: 'Fermer',                     keys: ['Échap'] },

  { id: 'bold',          group: 'Écrire',           label: 'Gras',                       keys: ['Ctrl B'] },
  { id: 'italic',        group: 'Écrire',           label: 'Italique',                   keys: ['Ctrl I'] },
  { id: 'link',          group: 'Écrire',           label: 'Lien',                       keys: ['Ctrl L'] },
  { id: 'find',          group: 'Écrire',           label: 'Chercher',                   keys: ['Ctrl F'] },
  { id: 'replace',       group: 'Écrire',           label: 'Remplacer',                  keys: ['Ctrl H'] },
  { id: 'undo',          group: 'Écrire',           label: 'Annuler',                    keys: ['Ctrl Z'] },
  { id: 'redo',          group: 'Écrire',           label: 'Rétablir',                   keys: ['Ctrl Y'] },
  { id: 'zen',           group: 'Écrire',           label: 'Mode zen',                   keys: ['F11'] },
  { id: 'code-view',     group: 'Écrire',           label: 'Vue du code Markdown',       keys: ['Ctrl E'] },

  { id: 'next-miss',     group: 'Relire et régler', label: 'Faute suivante',             keys: ['F7'] },
  { id: 'prev-miss',     group: 'Relire et régler', label: 'Faute précédente',           keys: ['Maj F7'] },
  { id: 'corrections',   group: 'Relire et régler', label: 'Corrections proposées',      keys: ['Ctrl .'] },
  { id: 'comment',       group: 'Relire et régler', label: 'Commenter',                  keys: ['Ctrl Maj M'] },
  { id: 'analyse',       group: 'Relire et régler', label: 'Analyse',                    keys: ['Ctrl Maj A'] },
  { id: 'relecture',     group: 'Relire et régler', label: 'Relecture',                  keys: ['Ctrl Maj R'] },
  { id: 'settings',      group: 'Relire et régler', label: 'Réglages',                   keys: ['Ctrl ,'] },
  { id: 'help',          group: 'Relire et régler', label: 'Cette aide',                 keys: ['F1'] }
];

/* ---------- Panneau droit : largeurs ---------- */
const PANEL_DEFAULT_WIDTH = 304;
const PANEL_MIN_WIDTH = 240;
const PANEL_CLOSE_WIDTH = 200; // en dessous : le panneau se replie
const PANEL_MAX_WIDTH = 460;
const SIDEBAR_DEFAULT_WIDTH = 304;
const SIDEBAR_MIN_WIDTH = 240;
const SIDEBAR_CLOSE_WIDTH = 200; // en dessous : la liste se replie
const SIDEBAR_MAX_WIDTH = 460;

/* ---------- État ---------- */
const state = {
  scenario: 'base',
  docId: 'vieux-loup',
  docs: clone(INITIAL_DOCS),
  folders: clone(INITIAL_FOLDERS),
  folderOpen: { recits: true, projets: false },
  view: 'text',
  size: 'large',
  sizeOverride: null,
  sidebarHidden: false,
  drawerOpen: false,
  historyMode: false,
  sidebarWidth: SIDEBAR_DEFAULT_WIDTH,
  sidebarDrag: null,
  sidebarBeforeDrag: null,
  sidebarAutoHidden: false,
  autoRetract: true,
  panel: null,
  panelWidth: PANEL_DEFAULT_WIDTH,
  panelLastTab: 'analyse',
  panelDrag: null,
  panelWidthBeforeDrag: null,
  search: { query: '', replace: '', caseSensitive: false, wholeWord: false, matches: [], index: 0 },
  historySelected: null,
  trash: clone(INITIAL_TRASH),
  trashMode: false,
  trashSelected: null,
  conn: 'sync',
  zen: false,
  mainMenuOpen: false,
  logoMenuOpen: false,
  logoLinks: [],
  realSidecarImages: true,
  ctx: null,
  slash: { open: false, query: '', index: 0, items: [] },
  palette: { open: false, query: '', index: 0, items: [] },
  settings: { open: false, tab: 'ecriture' },
  helpOpen: false,
  gallery: null,
  sheet: null,
  sheetStack: [],
  actionBar: false,
  forceActionBar: false,
  demoOpen: false,
  activeRepeat: 'loup',
  highlightTerm: '',
  markLoup: false,
  reviewMarks: false,
  reviewFixed: false,
  review: { c1: false, c2: false },
  autosave: true,
  typewriter: false,
  spell: true,
  theme: 'light',
  codeDraft: null,
  codePreset: false,
  beforeCode: null,
  newDocN: 0,
  toastTimer: null,
  // Bibliothèque, image, lien
  libFolders: clone(INITIAL_LIB_FOLDERS),
  libItems: clone(INITIAL_LIB_ITEMS),
  library: { open: false, mode: 'insert', replaceFig: null, type: 'image', folder: 'all', query: '', selectedId: null },
  link: { open: false, type: 'web', textAuto: true },
  insertTarget: null,
  savedRange: null,
  selectedFigure: null,
  inspectorOpen: false,
  newLibN: 0,
  // Raccourcis modifiables
  shortcuts: clone(DEFAULT_SHORTCUTS),
  scCapture: null,
  scMsg: '',
  scMsgError: false
};

/* ============================================================
   Utilitaires contenu
   ============================================================ */
function wrapLoups(html) {
  return html.replace(/\bloup\b/gi, (m) => `<mark class="hl-repeat">${m}</mark>`);
}

function reviewHtml(fixed) {
  const word = fixed ? 'allumées' : '<span class="spell-mark" data-word="allumées">allumées</span>';
  return '<p>Le loup s’était arrêté à la lisière du bois. Il regardait les maisons ' +
    word + ' sans oser approcher.</p>' +
    '<p><mark class="hl-sentence">Il pensait à sa meute, à tout ce qu’il avait laissé derrière lui.</mark></p>';
}

function slashHtml() {
  return '<p>Le loup s’était arrêté à la lisière du bois.</p><p class="slash-line">/</p>';
}

function inlineMd(node) {
  let out = '';
  node.childNodes.forEach((n) => {
    if (n.nodeType === 3) { out += n.textContent; return; }
    if (n.nodeType !== 1) return;
    const el = n, tag = el.tagName;
    if (tag === 'BR') out += '\n';
    else if (tag === 'STRONG' || tag === 'B') out += '**' + inlineMd(el) + '**';
    else if (tag === 'EM' || tag === 'I') out += '*' + inlineMd(el) + '*';
    else if (tag === 'CODE') out += '`' + el.textContent + '`';
    else if (tag === 'A') out += '[' + inlineMd(el) + '](' + (el.getAttribute('href') || '') + ')';
    else out += inlineMd(el);
  });
  return out;
}

function htmlToMarkdown(title, bodyEl) {
  const blocks = [];
  bodyEl.childNodes.forEach((n) => {
    if (n.nodeType === 3) { const t = n.textContent.trim(); if (t) blocks.push(t); return; }
    if (n.nodeType !== 1) return;
    const el = n, tag = el.tagName;
    if (tag === 'P' || tag === 'DIV') { const t = inlineMd(el).trim(); if (t) blocks.push(t); }
    else if (tag === 'H1') blocks.push('# ' + inlineMd(el).trim());
    else if (tag === 'H2') blocks.push('## ' + inlineMd(el).trim());
    else if (tag === 'H3') blocks.push('### ' + inlineMd(el).trim());
    else if (tag === 'BLOCKQUOTE') blocks.push('> ' + inlineMd(el).trim());
    else if (tag === 'UL' || tag === 'OL') {
      el.querySelectorAll(':scope > li').forEach((li) => blocks.push('- ' + inlineMd(li).trim()));
    }
    else if (tag === 'PRE') blocks.push('```\n' + el.textContent.replace(/\n$/, '') + '\n```');
    else if (tag === 'TABLE') {
      const rows = $$('tr', el).map((tr) => $$('th,td', tr).map((c) => c.textContent.trim()).join(' | '));
      blocks.push(rows.map((r) => '| ' + r + ' |').join('\n'));
    }
    else if (tag === 'FIGURE') {
      const cap = el.querySelector('figcaption');
      blocks.push('![' + ((cap && cap.textContent.trim()) || el.dataset.name || '') + '](media:' + (el.dataset.mediaId || 'image') + ')');
    }
    else if (el.classList && el.classList.contains('doc-attachment')) {
      const nm = el.querySelector('.att-info strong');
      blocks.push('[fichier:' + (el.dataset.mediaId || '') + '] ' + ((nm && nm.textContent.trim()) || ''));
    }
    else { const t = inlineMd(el).trim(); if (t) blocks.push(t); }
  });
  return '# ' + title.trim() + '\n\n' + blocks.join('\n\n') + (blocks.length ? '\n' : '');
}

function inlineHtml(s) {
  let t = esc(s);
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[\s(])\*([^*]+)\*/g, '$1<em>$2</em>');
  t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  return t;
}

function parseMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  let title = null;
  const blocks = [];
  let para = [], list = null, quote = [], code = null;
  const flushPara = () => { if (para.length) { blocks.push('<p>' + para.map(inlineHtml).join('<br>') + '</p>'); para = []; } };
  const flushList = () => { if (list) { blocks.push('<ul>' + list.map((li) => '<li>' + inlineHtml(li) + '</li>').join('') + '</ul>'); list = null; } };
  const flushQuote = () => { if (quote.length) { blocks.push('<blockquote>' + quote.map(inlineHtml).join('<br>') + '</blockquote>'); quote = []; } };
  for (const line of lines) {
    if (code !== null) {
      if (line.trim().startsWith('```')) { blocks.push('<pre>' + esc(code.join('\n')) + '</pre>'); code = null; }
      else code.push(line);
      continue;
    }
    if (line.trim().startsWith('```')) { flushPara(); flushList(); flushQuote(); code = []; continue; }
    if (!line.trim()) { flushPara(); flushList(); flushQuote(); continue; }
    let m;
    if (title === null && (m = line.match(/^#\s+(.*)$/))) { flushPara(); flushList(); flushQuote(); title = m[1].trim(); continue; }
    if ((m = line.match(/^#\s+(.*)$/))) { flushPara(); flushList(); flushQuote(); blocks.push('<h1>' + inlineHtml(m[1]) + '</h1>'); continue; }
    if ((m = line.match(/^###\s+(.*)$/))) { flushPara(); flushList(); flushQuote(); blocks.push('<h3>' + inlineHtml(m[1]) + '</h3>'); continue; }
    if ((m = line.match(/^##\s+(.*)$/))) { flushPara(); flushList(); flushQuote(); blocks.push('<h2>' + inlineHtml(m[1]) + '</h2>'); continue; }
    if ((m = line.match(/^>\s?(.*)$/))) { flushPara(); flushList(); quote.push(m[1]); continue; }
    if ((m = line.match(/^[-*]\s+(.*)$/))) { flushPara(); flushQuote(); if (!list) list = []; list.push(m[1]); continue; }
    flushList(); flushQuote(); para.push(line.trim());
  }
  if (code !== null) blocks.push('<pre>' + esc(code.join('\n')) + '</pre>');
  flushPara(); flushList(); flushQuote();
  return { title: title || 'Sans titre', html: blocks.join('') || '<p><br></p>' };
}

/* ============================================================
   Pastilles, toast, état de synchronisation
   ============================================================ */
function showToast(msg) {
  if (!msg) return;
  clearTimeout(state.toastTimer);
  toastEl.textContent = msg;
  toastEl.hidden = false;
  state.toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2200);
}

function setConn(next) {
  state.conn = next in CONN ? next : 'sync';
  app.dataset.conn = state.conn;
  connLabel.textContent = CONN[state.conn].label;
  connRetry.hidden = state.conn !== 'error';
  renderDemo();
}

function retryConn() {
  if (state.conn !== 'error') return;
  setConn('send');
  showToast('Nouvel essai d’envoi…');
  setTimeout(() => { if (state.conn === 'send') setConn('sync'); }, 1100);
}

/* ============================================================
   Tailles
   ============================================================ */
function autoSize() {
  const w = window.innerWidth;
  return w < 600 ? 'small' : (w <= 1000 ? 'vertical' : 'large');
}

function applySize() {
  const size = state.sizeOverride || autoSize();
  state.size = size;
  stage.dataset.size = size;
  const preview = !!state.sizeOverride && state.sizeOverride !== 'large';
  document.body.classList.toggle('preview-mode', preview);
  if (size !== 'small') { state.drawerOpen = false; state.actionBar = false; }
  applyChrome();
  updateActionBar();
}

/* ============================================================
   Barre du haut / panneau / chrome
   ============================================================ */
function applyChrome() {
  app.classList.toggle('sidebar-hidden', !!state.sidebarHidden && state.size !== 'small');
  app.classList.toggle('drawer-open', !!state.drawerOpen && state.size === 'small');
  app.classList.toggle('panel-open', !!state.panel);
  if (state.panel) hidePanelReveal();
  app.classList.toggle('zen', state.zen);
  app.classList.toggle('typewriter', state.typewriter);
  app.classList.toggle('no-spell', !state.spell);
  app.dataset.view = state.view;
  rightPanel.hidden = !state.panel;
  const searchOn = state.panel === 'search';
  if (panelTabs) panelTabs.hidden = searchOn;
  if (panelSearchTitle) panelSearchTitle.hidden = !searchOn;
  if (!searchOn) clearSearchHighlights();
  if (!state.sidebarHidden) hideSidebarReveal();
  $$('.panel-tab').forEach((b) => {
    const on = b.dataset.tab === state.panel;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  $$('.panel-view').forEach((v) => { v.hidden = v.dataset.view !== state.panel; });
  const histOn = !!state.historyMode;
  const trashOn = !!state.trashMode;
  if (historyCenter) historyCenter.hidden = !histOn;
  if (trashCenter) trashCenter.hidden = !trashOn;
  textView.hidden = histOn || trashOn || state.view !== 'text';
  codeView.hidden = histOn || trashOn || state.view !== 'code';
  codeBtn.classList.toggle('active', state.view === 'code');
  codeBtn.setAttribute('aria-pressed', state.view === 'code' ? 'true' : 'false');
  const reviewOn = state.panel === 'relecture';
  if (reviewBtn) {
    reviewBtn.classList.toggle('active', reviewOn);
    reviewBtn.setAttribute('aria-pressed', reviewOn ? 'true' : 'false');
    reviewBtn.title = reviewOn ? 'Quitter la relecture (Ctrl Maj R)' : 'Relecture (Ctrl Maj R)';
  }
  if (sidebarToggle) sidebarToggle.title = state.size === 'small' ? 'Ouvrir la liste' : (state.sidebarHidden ? 'Afficher la liste' : 'Masquer la liste');
}

function updateStatus() {
  if (state.view === 'code') {
    statusLeft.textContent = 'Code Markdown. Ctrl E pour revenir au texte.';
    statusWords.hidden = true;
    return;
  }
  statusLeft.textContent = state.autosave ? 'Enregistré en local' : 'Enregistrement manuel';
  const text = ((titleEl.textContent || '') + ' ' + (docBody.innerText || '')).trim();
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  statusWords.hidden = false;
  statusWords.textContent = words + ' mot' + (words > 1 ? 's' : '');
}

/* ============================================================
   Liste gauche
   ============================================================ */
function visibleDocsInFolder(fid) {
  const f = state.folders[fid];
  if (!f) return [];
  return f.docs.map((id) => state.docs[id]).filter((d) => d && !d.hidden);
}

function docRowHtml(d, depth = 0) {
  const pad = depth ? ` style="padding-left:${12 + depth * 14}px"` : '';
  return `<button type="button" class="doc-row${d.id === state.docId ? ' selected' : ''}" data-doc="${esc(d.id)}" title="${esc(d.title)}"${pad}><span class="doc-label">${esc(d.title)}</span></button>`;
}

function folderLeaf(fid) {
  const parts = String(fid == null ? '' : fid).split('/').filter(Boolean);
  return parts.length ? parts[parts.length - 1] : String(fid || '');
}

function tocEntry(t) {
  if (t && typeof t === 'object') {
    const text = String(t.text || '');
    return { text: text, anchor: String(t.anchor || slugify(text) || 'titre') };
  }
  const text = String(t == null ? '' : t);
  return { text: text, anchor: slugify(text) || 'titre' };
}

function tocHtml(toc) {
  return '<div class="toc-sub">' + toc.map((t) => { const e = tocEntry(t); return `<button type="button" data-heading="${esc(e.text)}" data-anchor="${esc(e.anchor)}">${esc(e.text)}</button>`; }).join('') + '</div>';
}

function renderSidebar() {
  const all = Object.values(state.docs).filter((d) => !d.hidden);
  let html = '';

  // Les documents sans dossier sont en tête, sans intitulé de section.
  const unfiled = all.filter((d) => !d.folder);
  unfiled.forEach((d) => {
    html += docRowHtml(d);
    if (d.id === state.docId && d.toc && d.toc.length) html += tocHtml(d.toc);
  });

  const folderKeys = Object.keys(state.folders);
  const folderChildren = {};
  const folderRoots = [];
  folderKeys.forEach((fid) => {
    const parent = folderParentPath(fid);
    if (parent && state.folders[parent]) {
      (folderChildren[parent] = folderChildren[parent] || []).push(fid);
    } else {
      folderRoots.push(fid);
    }
  });
  const byLeaf = (a, b) => folderLeaf(a).localeCompare(folderLeaf(b), 'fr');
  folderRoots.sort(byLeaf);
  Object.keys(folderChildren).forEach((k) => folderChildren[k].sort(byLeaf));
  const renderFolderBranch = (fid, depth) => {
    const f = state.folders[fid];
    if (!f) return '';
    const docs = visibleDocsInFolder(fid);
    const kids = folderChildren[fid] || [];
    const open = !!state.folderOpen[fid];
    const pad = depth ? ` style="padding-left:${12 + depth * 14}px"` : '';
    const emptyPad = depth ? ` style="padding-left:${38 + depth * 14}px"` : '';
    let out = `<div class="folder-line${depth ? ' sub' : ''}" data-depth="${depth}"><button type="button" class="folder-row${open ? '' : ' closed'}" data-folder="${esc(fid)}"${pad}><span class="twisty">${TWISTY}</span><span class="folder-name">${esc(folderLeaf(fid))}</span><span class="count">${docs.length}</span></button><button type="button" class="folder-more" data-folder-more="${esc(fid)}" aria-label="Actions du dossier" title="Actions du dossier">&#8943;</button></div>`;
    if (open) {
      if (!docs.length && !kids.length) out += `<div class="folder-empty"${emptyPad}>Aucun document</div>`;
      docs.forEach((d) => {
        out += docRowHtml(d, depth);
        if (d.id === state.docId && d.toc && d.toc.length) out += tocHtml(d.toc);
      });
      kids.forEach((kid) => { out += renderFolderBranch(kid, depth + 1); });
    }
    return out;
  };
  let foldersHtml = '';
  folderRoots.forEach((fid) => { foldersHtml += renderFolderBranch(fid, 0); });
  if (foldersHtml) html += '<div class="side-heading">Dossiers</div>' + foldersHtml;

  sidebarList.innerHTML = html || '<div class="empty-search">Aucun document.</div>';
  if (trashLink) trashLink.textContent = state.trash.length ? state.trash.length + ' dans la corbeille' : 'Corbeille vide';
}

function toggleSidebar() {
  if (state.size === 'small') {
    state.drawerOpen = !state.drawerOpen;
    if (state.drawerOpen) { closeMainMenu(); }
    applyChrome();
  } else {
    state.sidebarHidden = !state.sidebarHidden;
    if (!state.sidebarHidden) state.sidebarAutoHidden = false;
    applyChrome();
  }
}

/* Repli automatique de la colonne gauche à l'ouverture de la colonne de droite.
   L'utilisateur peut la réafficher à tout moment (poignée au bord gauche ou Ctrl 1) ;
   dans ce cas elle reste visible quand la colonne de droite se referme. */
function autoHideSidebarForPanel() {
  if (state.autoRetract === false) { state.sidebarAutoHidden = false; return; }
  if (state.size === 'small') { state.sidebarAutoHidden = false; return; }
  if (!state.sidebarHidden) {
    state.sidebarHidden = true;
    state.sidebarAutoHidden = true;
  } else {
    state.sidebarAutoHidden = false;
  }
}

function openSidebarForSearch() {
  closeMainMenu();
  openPalette('');
}

sidebarList.addEventListener('click', (e) => {
  const moreBtn = e.target.closest('[data-folder-more]');
  if (moreBtn) {
    const fid = moreBtn.dataset.folderMore;
    const rect = moreBtn.getBoundingClientRect();
    openContextMenu('folder', rect.left, rect.bottom + 4, { folderId: fid });
    return;
  }
  const docBtn = e.target.closest('[data-doc]');
  if (docBtn) { openDoc(docBtn.dataset.doc); return; }
  const folderBtn = e.target.closest('[data-folder]');
  if (folderBtn) { const fid = folderBtn.dataset.folder; state.folderOpen[fid] = !state.folderOpen[fid]; renderSidebar(); return; }
  const tocBtn = e.target.closest('[data-heading]');
  if (tocBtn) { gotoHeading(tocBtn.dataset.heading, tocBtn.dataset.anchor || ''); return; }
});

sidebarList.addEventListener('contextmenu', (e) => {
  const docBtn = e.target.closest('[data-doc]');
  const folderBtn = e.target.closest('[data-folder]');
  const tocBtn = e.target.closest('[data-heading]');
  e.preventDefault();
  if (docBtn) return openContextMenu('document', e.clientX, e.clientY, { docId: docBtn.dataset.doc });
  if (folderBtn) return openContextMenu('folder', e.clientX, e.clientY, { folderId: folderBtn.dataset.folder });
  if (tocBtn) return openContextMenu('toc', e.clientX, e.clientY, { heading: tocBtn.dataset.heading, anchor: tocBtn.dataset.anchor || '' });
  const rect = sidebarList.getBoundingClientRect();
  return openContextMenu('empty', Math.max(e.clientX, rect.left + 24), Math.max(e.clientY, rect.top + 40), {});
});

/* Renommage en ligne par double-clic */
sidebarList.addEventListener('dblclick', (e) => {
  const src = e.target.closest('.doc-row, .folder-row');
  if (!src) return;
  const isDoc = src.classList.contains('doc-row');
  const id = isDoc ? src.dataset.doc : src.dataset.folder;
  if (!id) return;
  const row = sidebarList.querySelector(isDoc ? '.doc-row[data-doc="' + id + '"]' : '.folder-row[data-folder="' + id + '"]') || src;
  if (row.querySelector('.rename-input')) return;
  const label = row.querySelector('.doc-label') || row.querySelector('.folder-name');
  if (!label) return;
  e.preventDefault();
  e.stopPropagation();
  const oldName = label.textContent;
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'rename-input';
  input.value = oldName;
  input.setAttribute('aria-label', 'Nouveau nom');
  label.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = (save) => {
    if (done) return;
    done = true;
    const newName = input.value.trim();
    if (save && newName && newName !== oldName) {
      if (isDoc) renameDoc(id, newName);
      else renameFolder(id, newName);
      renderSidebar();
      if (isDoc && id === state.docId) { titleEl.textContent = newName; renderPanelContent(); updateStatus(); }
      showToast(isDoc ? 'Document renomme' : 'Dossier renomme');
    } else {
      input.replaceWith(label);
    }
  };
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); finish(true); }
    else if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
    else ev.stopPropagation();
  });
  input.addEventListener('blur', () => finish(false));
  input.addEventListener('click', (ev) => ev.stopPropagation());
  input.addEventListener('dblclick', (ev) => ev.stopPropagation());
});

/* Glisser-deposer par appui long (bureau) */
let sidePressTimer = null;
let sidePressRow = null;
let sidePressStart = { x: 0, y: 0 };
let sideDrag = null;

function cancelSidePress() {
  if (sidePressTimer) { clearTimeout(sidePressTimer); sidePressTimer = null; }
  sidePressRow = null;
}

function startSideDrag(row, x, y) {
  const rect = row.getBoundingClientRect();
  sideDrag = { id: row.dataset.doc, row: row, offsetX: x - rect.left, offsetY: y - rect.top };
  row.classList.add('drag-ghost');
  row.style.position = 'fixed';
  row.style.left = rect.left + 'px';
  row.style.top = rect.top + 'px';
  row.style.width = rect.width + 'px';
  row.style.zIndex = '1000';
  row.style.pointerEvents = 'none';
}

function moveSideDrag(e) {
  if (!sideDrag) return;
  sideDrag.row.style.left = (e.clientX - sideDrag.offsetX) + 'px';
  sideDrag.row.style.top = (e.clientY - sideDrag.offsetY) + 'px';
  const under = document.elementFromPoint(e.clientX, e.clientY);
  const folder = under && under.closest ? under.closest('.folder-row') : null;
  const heading = under && under.closest ? under.closest('.side-heading') : null;
  sidebarList.querySelectorAll('.folder-row.drop-target, .side-heading.drop-target').forEach((f) => f.classList.remove('drop-target'));
  if (folder) folder.classList.add('drop-target');
  else if (heading) heading.classList.add('drop-target');
}

function endSideDrag(e, cancelled) {
  if (!sideDrag) return;
  const d = sideDrag;
  sideDrag = null;
  d.row.classList.remove('drag-ghost');
  d.row.style.position = '';
  d.row.style.left = '';
  d.row.style.top = '';
  d.row.style.width = '';
  d.row.style.zIndex = '';
  d.row.style.pointerEvents = '';
  sidebarList.querySelectorAll('.folder-row.drop-target, .side-heading.drop-target').forEach((f) => f.classList.remove('drop-target'));
  if (cancelled) return;
  const under = document.elementFromPoint(e.clientX, e.clientY);
  const folder = under && under.closest ? under.closest('.folder-row') : null;
  const heading = under && under.closest ? under.closest('.side-heading') : null;
  const doc = state.docs[d.id];
  if (!doc) return;
  if (heading && doc.folder) {
    moveDoc(d.id, null);
  } else if (folder && doc.folder !== folder.dataset.folder) {
    moveDoc(d.id, folder.dataset.folder);
  }
}

sidebarList.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' || e.pointerType === 'pen') return;
  if (e.button !== 0 || state.size !== 'large' || sideDrag) return;
  if (e.target.closest('.rename-input')) return;
  const row = e.target.closest('.doc-row');
  if (!row) return;
  cancelSidePress();
  sidePressRow = row;
  sidePressStart = { x: e.clientX, y: e.clientY };
  sidePressTimer = setTimeout(() => {
    sidePressTimer = null;
    if (sidePressRow === row && !sideDrag) startSideDrag(row, sidePressStart.x, sidePressStart.y);
  }, 500);
});
sidebarList.addEventListener('pointermove', (e) => {
  if (sideDrag) { moveSideDrag(e); return; }
  if (sidePressTimer && sidePressRow) {
    if (Math.abs(e.clientX - sidePressStart.x) > 8 || Math.abs(e.clientY - sidePressStart.y) > 8) cancelSidePress();
  }
});
document.addEventListener('pointerup', (e) => {
  cancelSidePress();
  if (sideDrag) endSideDrag(e, false);
});
document.addEventListener('pointercancel', (e) => {
  cancelSidePress();
  if (sideDrag) endSideDrag(e, true);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sideDrag) { cancelSidePress(); endSideDrag(null, true); }
});

/* Glisser-deposer tactile par appui tres long (documents et dossiers) */
let touchPressTimer = null;
let touchPressRow = null;
let touchPressStart = { x: 0, y: 0 };
let touchDrag = null;

function clearTouchPress() {
  if (touchPressTimer) { clearTimeout(touchPressTimer); touchPressTimer = null; }
  touchPressRow = null;
}

function findTouchDropTarget(x, y) {
  if (!touchDrag) return null;
  const under = document.elementFromPoint(x, y);
  if (!under) return null;
  const folderRow = under.closest('.folder-row');
  if (folderRow) {
    const fid = folderRow.dataset.folder;
    if (!fid) return null;
    if (touchDrag.kind === 'folder') {
      if (fid === touchDrag.id || fid.indexOf(touchDrag.id + '/') === 0) return null;
    } else {
      const doc = state.docs[touchDrag.id];
      if (doc && (doc.folder || null) === fid) return null;
    }
    return { el: folderRow, folder: fid };
  }
  const heading = under.closest('.side-heading');
  if (heading) {
    if (touchDrag.kind === 'folder') {
      if (touchDrag.id.indexOf('/') < 0) return null;
    } else {
      const doc = state.docs[touchDrag.id];
      if (!doc || !doc.folder) return null;
    }
    return { el: heading, folder: null };
  }
  return null;
}

function highlightTouchDrop(target) {
  if (!touchDrag) return;
  if (touchDrag.targetEl && touchDrag.targetEl !== (target && target.el)) touchDrag.targetEl.classList.remove('drop-target');
  touchDrag.target = target ? target.folder : undefined;
  touchDrag.targetEl = target ? target.el : null;
  if (target && target.el) target.el.classList.add('drop-target');
}

function startTouchDrag(row, x, y) {
  if (!row || !row.isConnected) return;
  closeContextMenu();
  const isFolder = row.classList.contains('folder-row');
  const rect = row.getBoundingClientRect();
  const ghost = row.cloneNode(true);
  ghost.classList.add('drag-ghost');
  ghost.style.position = 'fixed';
  ghost.style.left = rect.left + 'px';
  ghost.style.top = rect.top + 'px';
  ghost.style.width = rect.width + 'px';
  ghost.style.pointerEvents = 'none';
  ghost.style.zIndex = '1000';
  document.body.appendChild(ghost);
  touchDrag = {
    kind: isFolder ? 'folder' : 'doc',
    id: isFolder ? row.dataset.folder : row.dataset.doc,
    row, ghost,
    offsetX: x - rect.left, offsetY: y - rect.top,
    startX: x, startY: y, target: undefined, targetEl: null
  };
  row.classList.add('drag-source');
  if (navigator.vibrate) { try { navigator.vibrate(20); } catch (_) {} }
  showToast(isFolder ? 'Déposer le dossier sur un dossier' : 'Déposer le document sur un dossier');
}

function moveTouchDrag(x, y) {
  if (!touchDrag) return;
  touchDrag.ghost.style.left = (x - touchDrag.offsetX) + 'px';
  touchDrag.ghost.style.top = (y - touchDrag.offsetY) + 'px';
  const listRect = sidebarList.getBoundingClientRect();
  if (y < listRect.top + 36) sidebarList.scrollTop -= 16;
  else if (y > listRect.bottom - 36) sidebarList.scrollTop += 16;
  highlightTouchDrop(findTouchDropTarget(x, y));
}

function endTouchDrag(x, y, cancelled) {
  if (!touchDrag) return;
  const d = touchDrag;
  const target = cancelled ? null : findTouchDropTarget(x, y);
  touchDrag = null;
  clearTouchPress();
  if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
  if (d.row) d.row.classList.remove('drag-source');
  if (d.targetEl) d.targetEl.classList.remove('drop-target');
  if (!target) return;
  if (d.kind === 'doc') moveDoc(d.id, target.folder || null);
  else moveFolder(d.id, target.folder || null);
}

sidebarList.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
  if (e.button !== 0) return;
  if (e.target.closest('.folder-more, .rename-input')) return;
  const row = e.target.closest('.doc-row, .folder-row');
  if (!row) return;
  clearTouchPress();
  touchPressRow = row;
  touchPressStart = { x: e.clientX, y: e.clientY };
  touchPressTimer = setTimeout(() => {
    touchPressTimer = null;
    if (touchPressRow === row && !touchDrag) startTouchDrag(row, touchPressStart.x, touchPressStart.y);
  }, 950);
});
sidebarList.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
  if (touchDrag) { e.preventDefault(); moveTouchDrag(e.clientX, e.clientY); return; }
  if (touchPressTimer && (Math.abs(e.clientX - touchPressStart.x) > 12 || Math.abs(e.clientY - touchPressStart.y) > 12)) clearTouchPress();
});
document.addEventListener('pointerup', (e) => {
  if (touchDrag) { endTouchDrag(e.clientX, e.clientY, false); return; }
  clearTouchPress();
});
document.addEventListener('pointercancel', () => {
  if (touchDrag) endTouchDrag(0, 0, true);
  clearTouchPress();
});
document.addEventListener('touchmove', (e) => {
  if (touchDrag) e.preventDefault();
}, { passive: false });

sidebarScrim.addEventListener('click', () => { state.drawerOpen = false; applyChrome(); });

// Appui long (tactile) sur la liste : même menu que le clic droit, près du doigt
attachLongPress(sidebarList, (target, x, y) => {
  const docBtn = target.closest('[data-doc]');
  const folderBtn = target.closest('[data-folder]');
  const tocBtn = target.closest('[data-heading]');
  if (docBtn) openContextMenu('document', x, y, { docId: docBtn.dataset.doc }, { touch: true });
  else if (folderBtn) openContextMenu('folder', x, y, { folderId: folderBtn.dataset.folder }, { touch: true });
  else if (tocBtn) openContextMenu('toc', x, y, { heading: tocBtn.dataset.heading, anchor: tocBtn.dataset.anchor || '' }, { touch: true });
  else openContextMenu('empty', x, y, {}, { touch: true });
}, { anyTouch: true });

/* ============================================================
   Document : rendu, ouverture, vues
   ============================================================ */
function canPersist() {
  return state.view === 'text' && !state.markLoup && !state.reviewMarks &&
         (state.scenario === 'base' || state.scenario === 'menu' || state.scenario === 'vertical' || state.scenario === 'mobile');
}

function renderDoc() {
  const d = state.docs[state.docId] || Object.values(state.docs)[0];
  if (!d) return;
  let title = d.title;
  let html = d.html || '<p><br></p>';
  const vieux = state.docId === 'vieux-loup';

  if (state.scenario === 'slash') {
    title = 'Le vieux loup';
    html = slashHtml();
  } else if (vieux && state.view === 'text' && (state.scenario === 'analyse' || state.markLoup)) {
    html = wrapLoups(d.html);
  } else if (vieux && state.view === 'text' && (state.scenario === 'relecture' || state.reviewMarks)) {
    html = reviewHtml(state.reviewFixed);
  }

  titleEl.textContent = title;
  docBody.innerHTML = html;

  if (state.view === 'code') {
    if (state.scenario === 'code' && state.codePreset) codeView.value = CODE_MD;
    else codeView.value = state.codeDraft ?? htmlToMarkdown(title, docBody);
    resizeCode();
  }
  updateStatus();
}

function openDoc(id) {
  if (!state.docs[id]) return;
  if (state.historyMode) leaveHistoryModeForOther();
  if (state.trashMode) leaveTrashModeForOther();
  closeAllTransient();
  closeLibrary(); closeLinkDialog(); closeFigureInspector();
  if (state.sidebarAutoHidden) { state.sidebarHidden = false; state.sidebarAutoHidden = false; }
  state.insertTarget = null; state.savedRange = null;
  state.docId = id;
  state.view = 'text';
  state.panel = null;
  state.drawerOpen = false;
  state.markLoup = false;
  state.reviewMarks = false;
  state.reviewFixed = false;
  state.review = { c1: false, c2: false };
  state.activeRepeat = 'loup';
  state.scenario = 'base';
  state.codeDraft = null;
  state.codePreset = false;
  state.beforeCode = null;
  state.conn = 'sync';
  state.zen = false;
  renderAll();
  setHash('base');
}

function renderAll() {
  applySize();
  applyPanelWidth();
  applySidebarWidth();
  setConn(state.conn);
  renderDoc();
  applyChrome();
  renderSidebar();
  renderPanelContent();
  updateActionBar();
  renderDemo();
}

function resizeCode() {
  if (state.view !== 'code') return;
  codeView.style.height = 'auto';
  codeView.style.height = Math.max(520, codeView.scrollHeight + 4) + 'px';
}

function toggleCode(force) {
  const toCode = typeof force === 'boolean' ? force : state.view !== 'code';
  if (state.historyMode) leaveHistoryModeForOther();
  if (state.trashMode) leaveTrashModeForOther();
  closeFigureInspector(); closeLibrary(); closeLinkDialog();
  state.insertTarget = null; state.savedRange = null;
  if (toCode) {
    if (state.view === 'code') return;
    state.beforeCode = { sidebarHidden: state.sidebarHidden, panel: state.panel, conn: state.conn };
    state.codeDraft = htmlToMarkdown(titleEl.textContent || 'Sans titre', docBody);
    state.codePreset = false;
    state.view = 'code';
    state.scenario = 'code';
    state.sidebarHidden = true;
    state.panel = null;
    state.drawerOpen = false;
    state.markLoup = false;
    state.reviewMarks = false;
    state.conn = state.conn === 'error' ? 'error' : 'send';
  } else {
    state.codeDraft = codeView.value;
    const parsed = parseMarkdown(state.codeDraft);
    const d = state.docs[state.docId];
    if (d) { d.title = parsed.title; d.html = parsed.html; }
    state.view = 'text';
    state.scenario = 'base';
    state.codePreset = false;
    state.codeDraft = null;
    const back = state.beforeCode || {};
    state.sidebarHidden = state.size === 'small' ? false : !!back.sidebarHidden;
    state.panel = back.panel || null;
    state.conn = state.conn === 'error' ? 'error' : 'sync';
    state.beforeCode = null;
    state.reviewMarks = false;
    state.markLoup = false;
  }
  closeAllTransient();
  renderAll();
  if (toCode) setHash('code'); else setHash('base');
}

/* ---------- Édition du titre et du corps ---------- */
titleEl.addEventListener('input', () => {
  const t = (titleEl.textContent || '').trim() || 'Sans titre';
  if (state.scenario !== 'slash' && state.scenario !== 'code') {
    const d = state.docs[state.docId];
    if (d) d.title = t;
    renderSidebar();
    renderPanelContent();
  }
  updateStatus();
});

docBody.addEventListener('input', () => {
  if (state.slash.open) {
    const p = docBody.querySelector('.slash-line');
    if (p) {
      const txt = (p.textContent || '').replace(/\u00a0/g, ' ');
      if (txt.startsWith('/') && !txt.includes('\n') && txt.length <= 40) {
        state.slash.query = txt.slice(1);
        state.slash.index = 0;
        renderSlash();
        positionSlash(p);
      } else closeSlash();
    } else closeSlash();
  } else {
    const block = slashBlockAtSelection();
    if (block) {
      $$('.slash-line', docBody).forEach((x) => x.classList.remove('slash-line'));
      block.classList.add('slash-line');
      openSlash('', block);
    }
  }
  const d = state.docs[state.docId];
  ensureHeadingAnchors(docBody);
  if (d && canPersist()) d.html = docBody.innerHTML;
  updateStatus();
  if (state.panel === 'search' && state.search.query) runSearch({ preserveIndex: true, scroll: false });
});

codeView.addEventListener('input', () => {
  state.codeDraft = codeView.value;
  state.codePreset = false;
  resizeCode();
});

/* ============================================================
   Menu « / »
   ============================================================ */
// Bloc contenant le curseur quand il ne contient que « / » (iOS crée des <div>, <li>, <h1>…).
function slashBlockAtSelection() {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !sel.isCollapsed) return null;
  const node = sel.anchorNode;
  const el = node && node.nodeType === 3 ? node.parentElement : node;
  if (!el || !docBody.contains(el)) return null;
  const block = el.closest('p,div,h1,h2,h3,h4,h5,h6,li,blockquote,pre,td,th,figcaption,dd,dt');
  if (!block || block === docBody || !docBody.contains(block)) return null;
  if (block.closest('.doc-figure,.doc-attachment')) return null;
  const txt = (block.textContent || '').replace(/\u00a0/g, ' ');
  const onlyBr = Array.prototype.every.call(block.children, (c) => c.tagName === 'BR');
  return txt === '/' && onlyBr ? block : null;
}

function openSlash(query, p) {
  closeMainMenu(); closeContextMenu(); closeSheet();
  state.slash.open = true;
  state.slash.query = query || '';
  state.slash.index = 0;
  renderSlash();
  if (p) positionSlash(p);
  updateActionBar();
}

function closeSlash() {
  state.slash.open = false;
  state.slash.query = '';
  state.slash.index = 0;
  state.slash.items = [];
  slashMenu.hidden = true;
  slashMenu.innerHTML = '';
  $$('.slash-line', docBody).forEach((x) => x.classList.remove('slash-line'));
}

function renderSlash() {
  const q = state.slash.query.trim().toLowerCase();
  state.slash.items = SLASH_ITEMS.filter((it) => !q || it.label.toLowerCase().includes(q));
  if (state.slash.index >= state.slash.items.length) state.slash.index = Math.max(0, state.slash.items.length - 1);
  if (!state.slash.items.length) {
    slashMenu.innerHTML = '<div class="slash-empty">Aucun bloc ne correspond à « ' + esc(state.slash.query.trim()) + ' ».</div>';
  } else {
    slashMenu.innerHTML = state.slash.items.map((it, i) =>
      `<button type="button" class="menu-item slash-item${i === state.slash.index ? ' selected' : ''}" data-sidx="${i}" role="menuitem"><span class="mi-text">${esc(it.label)}</span>${it.mark ? `<span class="mi-shortcut">${esc(it.mark)}</span>` : ''}</button>`
    ).join('');
  }
  slashMenu.hidden = false;
}

function positionSlash(p) {
  if (!p) return;
  const paneRect = editorPane.getBoundingClientRect();
  const pRect = p.getBoundingClientRect();
  slashMenu.hidden = false;
  const w = slashMenu.offsetWidth || 312;
  const left = clamp(pRect.left - paneRect.left, 12, Math.max(12, editorPane.clientWidth - w - 12));
  const top = pRect.bottom - paneRect.top + 10;
  slashMenu.style.left = left + 'px';
  slashMenu.style.top = Math.max(8, top) + 'px';
}

slashMenu.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-sidx]');
  if (!btn) return;
  e.stopPropagation();
  insertSlash(Number(btn.dataset.sidx));
});

function insertSlash(idx) {
  const item = state.slash.items[idx];
  const p = docBody.querySelector('.slash-line');
  if (!item || !p) { closeSlash(); return; }

  // Image, fichier et lien passent par une fenêtre dédiée ; le paragraphe « / » devient le point d'insertion.
  if (item.id === 'image' || item.id === 'file' || item.id === 'link') {
    p.textContent = '';
    state.insertTarget = p;
    state.savedRange = null;
    closeSlash();
    syncBaseIfScenario(['slash']);
    if (item.id === 'image') openLibrary({ mode: 'insert', type: 'image' });
    else if (item.id === 'file') openLibrary({ mode: 'insert', type: 'file' });
    else openLinkDialog({ textAuto: true });
    return;
  }

  const tmp = document.createElement('div');
  switch (item.id) {
    case 'h1': tmp.innerHTML = '<h1>Titre 1</h1>'; break;
    case 'h2': tmp.innerHTML = '<h2>Titre 2</h2>'; break;
    case 'list': tmp.innerHTML = '<ul><li>Premier élément</li><li>Deuxième élément</li></ul>'; break;
    case 'check': tmp.innerHTML = '<ul class="checklist"><li>☐ À faire</li><li>☐ À faire</li></ul>'; break;
    case 'quote': tmp.innerHTML = '<blockquote>Citation</blockquote>'; break;
    case 'code': tmp.innerHTML = '<pre>Code</pre>'; break;
    case 'table': tmp.innerHTML = '<table class="md-table"><thead><tr><th>Colonne 1</th><th>Colonne 2</th></tr></thead><tbody><tr><td>…</td><td>…</td></tr></tbody></table>'; break;
    case 'image': tmp.innerHTML = '<p class="md-image">Image — déposer un fichier ou coller une URL</p>'; break;
    case 'link': tmp.innerHTML = '<p><a href="https://exemple.fr">texte du lien</a></p>'; break;
    default: tmp.innerHTML = '<p></p>';
  }
  const el = tmp.firstElementChild;
  p.replaceWith(el);
  closeSlash();
  const d = state.docs[state.docId];
  if (d && (state.scenario === 'slash' || canPersist())) { d.html = docBody.innerHTML; }
  syncBaseIfScenario(['slash']);
  docBody.focus({ preventScroll: true });
  setCaretAtEnd(el);
  updateStatus();
}

/* ============================================================
   Panneau droit
   ============================================================ */
function setEditorCaretForSlash() {
  const p = docBody.querySelector('.slash-line');
  if (!p) return;
  docBody.focus({ preventScroll: true });
  setCaretAtEnd(p);
}

function maxPanelWidth() {
  const base = workspace.clientWidth || 800;
  return Math.min(PANEL_MAX_WIDTH, Math.max(PANEL_MIN_WIDTH, Math.floor(base * 0.4)));
}

function setPanelWidthRaw(w) {
  const px = Math.max(120, Math.round(w));
  app.style.setProperty('--panel-width', px + 'px');
  if (panelResizer) panelResizer.setAttribute('aria-valuenow', String(px));
}

function applyPanelWidth() {
  if (state.size !== 'large') { setPanelWidthRaw(state.panelWidth); return; }
  if (state.panelDrag) return; // largeur pilotée en direct par le glissement
  state.panelWidth = clamp(state.panelWidth, PANEL_MIN_WIDTH, maxPanelWidth());
  setPanelWidthRaw(state.panelWidth);
}

function hidePanelReveal() {
  if (panelReveal) panelReveal.classList.remove('visible');
}

function collapsePanelByResize() {
  const last = state.panel || state.panelLastTab || 'analyse';
  const restore = clamp(state.panelWidthBeforeDrag || PANEL_DEFAULT_WIDTH, PANEL_MIN_WIDTH, maxPanelWidth());
  state.panelWidthBeforeDrag = null;
  state.panelLastTab = last;
  state.panelWidth = restore;
  applyPanelWidth();
  closePanel();
  state.panelLastTab = last;
  showToast('Panneau replié — survoler le bord droit pour le rouvrir');
  setTimeout(() => { if (!state.panel && state.size === 'large') panelReveal.classList.add('visible'); }, 70);
}

function resetPanelDragClasses() {
  panelResizer.classList.remove('dragging');
  app.classList.remove('resizing-panel');
}

panelResizer.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || state.size !== 'large' || !state.panel) return;
  e.preventDefault(); e.stopPropagation();
  const startWidth = rightPanel.getBoundingClientRect().width || state.panelWidth;
  state.panelDrag = { pointerId: e.pointerId, startX: e.clientX, startWidth, lastWidth: startWidth };
  state.panelWidthBeforeDrag = startWidth;
  panelResizer.classList.add('dragging');
  app.classList.add('resizing-panel');
  try { panelResizer.setPointerCapture(e.pointerId); } catch (_) {}
});

panelResizer.addEventListener('pointermove', (e) => {
  const d = state.panelDrag;
  if (!d) return;
  e.preventDefault();
  const raw = clamp(d.startWidth - (e.clientX - d.startX), 140, maxPanelWidth());
  d.lastWidth = raw;
  state.panelWidth = raw;
  setPanelWidthRaw(raw);
});

function endPanelDrag(cancelled) {
  const d = state.panelDrag;
  if (!d) return;
  state.panelDrag = null;
  resetPanelDragClasses();
  try { if (panelResizer.hasPointerCapture(d.pointerId)) panelResizer.releasePointerCapture(d.pointerId); } catch (_) {}
  if (cancelled) {
    state.panelWidth = d.startWidth;
    state.panelWidthBeforeDrag = null;
    applyPanelWidth();
    return;
  }
  if (d.lastWidth < PANEL_CLOSE_WIDTH) { collapsePanelByResize(); return; }
  state.panelWidth = clamp(d.lastWidth, PANEL_MIN_WIDTH, maxPanelWidth());
  state.panelWidthBeforeDrag = null;
  applyPanelWidth();
}
panelResizer.addEventListener('pointerup', () => endPanelDrag(false));
panelResizer.addEventListener('pointercancel', () => endPanelDrag(true));
panelResizer.addEventListener('dblclick', (e) => {
  if (state.size !== 'large' || !state.panel) return;
  e.preventDefault();
  state.panelWidth = PANEL_DEFAULT_WIDTH;
  applyPanelWidth();
});
panelResizer.addEventListener('keydown', (e) => {
  if (state.size !== 'large' || !state.panel) return;
  if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return;
  e.preventDefault(); e.stopPropagation();
  if (e.key === 'Home') { state.panelWidth = PANEL_DEFAULT_WIDTH; applyPanelWidth(); return; }
  const maxW = maxPanelWidth();
  const next = state.panelWidth + (e.key === 'ArrowLeft' ? -24 : 24);
  if (e.key === 'ArrowLeft' && (state.panelWidth <= PANEL_MIN_WIDTH || next < PANEL_CLOSE_WIDTH)) {
    state.panelWidthBeforeDrag = state.panelWidth;
    collapsePanelByResize();
    return;
  }
  state.panelWidth = clamp(next, PANEL_MIN_WIDTH, maxW);
  applyPanelWidth();
});

panelReveal.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.panel || state.size !== 'large') return;
  hidePanelReveal();
  openPanel(state.panelLastTab || 'analyse');
});
panelReveal.addEventListener('pointerdown', (e) => e.stopPropagation());
sidebarReveal.addEventListener('pointerdown', (e) => e.stopPropagation());
sidebarReveal.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.size !== 'large' || !state.sidebarHidden) return;
  state.sidebarHidden = false;
  state.sidebarAutoHidden = false;
  hideSidebarReveal();
  applyChrome();
});

workspace.addEventListener('pointermove', (e) => {
  if (state.size !== 'large') { hidePanelReveal(); hideSidebarReveal(); return; }
  const blocked = state.gallery || state.mainMenuOpen || state.ctx || state.palette.open || state.settings.open ||
    state.helpOpen || state.library.open || state.link.open || state.sheet || state.panelDrag || state.sidebarDrag;
  const r = workspace.getBoundingClientRect();
  const inY = e.clientY >= r.top && e.clientY <= r.bottom;
  if (!state.panel && !blocked) {
    const nearRight = (r.right - e.clientX) <= 12 && e.clientX >= r.left && inY;
    if (nearRight) panelReveal.classList.add('visible');
    else if (!panelReveal.matches(':hover')) hidePanelReveal();
  } else hidePanelReveal();
  if (state.sidebarHidden && !blocked) {
    const nearLeft = (e.clientX - r.left) <= 12 && e.clientX >= r.left && inY;
    if (nearLeft) sidebarReveal.classList.add('visible');
    else if (!sidebarReveal.matches(':hover')) hideSidebarReveal();
  } else hideSidebarReveal();
});
workspace.addEventListener('pointerleave', () => { hidePanelReveal(); hideSidebarReveal(); });

/* ============================================================
   Colonne gauche : largeur réglable, repli, réouverture au survol
   ============================================================ */
function hideSidebarReveal() {
  if (sidebarReveal) sidebarReveal.classList.remove('visible');
}

function maxSidebarWidth() {
  const base = workspace.clientWidth || 1200;
  return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, Math.floor(base * 0.4)));
}

function setSidebarWidthRaw(w) {
  const px = Math.max(120, Math.round(w));
  app.style.setProperty('--sidebar-width', px + 'px');
  if (sidebarResizer) sidebarResizer.setAttribute('aria-valuenow', String(px));
}

function applySidebarWidth() {
  if (state.size !== 'large') { setSidebarWidthRaw(state.sidebarWidth); return; }
  if (state.sidebarDrag) return;
  state.sidebarWidth = clamp(state.sidebarWidth, SIDEBAR_MIN_WIDTH, maxSidebarWidth());
  setSidebarWidthRaw(state.sidebarWidth);
}

function resetSidebarDragClasses() {
  if (sidebarResizer) sidebarResizer.classList.remove('dragging');
  app.classList.remove('resizing-sidebar');
}

function collapseSidebarByResize() {
  const restore = clamp(state.sidebarBeforeDrag || SIDEBAR_DEFAULT_WIDTH, SIDEBAR_MIN_WIDTH, maxSidebarWidth());
  state.sidebarBeforeDrag = null;
  state.sidebarWidth = restore;
  applySidebarWidth();
  state.sidebarHidden = true;
  state.sidebarAutoHidden = false;
  applyChrome();
  showToast('Liste repliée — survoler le bord gauche pour la rouvrir');
  setTimeout(() => { if (state.sidebarHidden && !state.panel && state.size === 'large') sidebarReveal.classList.add('visible'); }, 70);
}

sidebarResizer.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || state.size !== 'large' || state.panel) return;
  e.preventDefault(); e.stopPropagation();
  const startWidth = sidebarEl.getBoundingClientRect().width || state.sidebarWidth;
  state.sidebarDrag = { pointerId: e.pointerId, startX: e.clientX, startWidth, lastWidth: startWidth };
  state.sidebarBeforeDrag = startWidth;
  sidebarResizer.classList.add('dragging');
  app.classList.add('resizing-sidebar');
  try { sidebarResizer.setPointerCapture(e.pointerId); } catch (_) {}
});
sidebarResizer.addEventListener('pointermove', (e) => {
  const d = state.sidebarDrag;
  if (!d) return;
  e.preventDefault();
  const raw = clamp(d.startWidth + (e.clientX - d.startX), 140, maxSidebarWidth());
  d.lastWidth = raw;
  state.sidebarWidth = raw;
  setSidebarWidthRaw(raw);
});
function endSidebarDrag(cancelled) {
  const d = state.sidebarDrag;
  if (!d) return;
  state.sidebarDrag = null;
  resetSidebarDragClasses();
  try { if (sidebarResizer.hasPointerCapture(d.pointerId)) sidebarResizer.releasePointerCapture(d.pointerId); } catch (_) {}
  if (cancelled) {
    state.sidebarWidth = d.startWidth;
    state.sidebarBeforeDrag = null;
    applySidebarWidth();
    return;
  }
  if (d.lastWidth < SIDEBAR_CLOSE_WIDTH) { collapseSidebarByResize(); return; }
  state.sidebarWidth = clamp(d.lastWidth, SIDEBAR_MIN_WIDTH, maxSidebarWidth());
  state.sidebarBeforeDrag = null;
  applySidebarWidth();
}
sidebarResizer.addEventListener('pointerup', () => endSidebarDrag(false));
sidebarResizer.addEventListener('pointercancel', () => endSidebarDrag(true));
sidebarResizer.addEventListener('dblclick', (e) => {
  if (state.size !== 'large' || state.panel) return;
  e.preventDefault();
  state.sidebarWidth = SIDEBAR_DEFAULT_WIDTH;
  applySidebarWidth();
});
sidebarResizer.addEventListener('keydown', (e) => {
  if (state.size !== 'large' || state.panel) return;
  if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return;
  e.preventDefault(); e.stopPropagation();
  if (e.key === 'Home') { state.sidebarWidth = SIDEBAR_DEFAULT_WIDTH; applySidebarWidth(); return; }
  const maxW = maxSidebarWidth();
  const next = state.sidebarWidth + (e.key === 'ArrowRight' ? 24 : -24);
  if (e.key === 'ArrowLeft' && (state.sidebarWidth <= SIDEBAR_MIN_WIDTH || next < SIDEBAR_CLOSE_WIDTH)) {
    state.sidebarBeforeDrag = state.sidebarWidth;
    collapseSidebarByResize();
    return;
  }
  state.sidebarWidth = clamp(next, SIDEBAR_MIN_WIDTH, maxW);
  applySidebarWidth();
});

/* ============================================================
   Rechercher / Remplacer dans le document (panneau droit)
   ============================================================ */
function getSearchTextMap() {
  const nodes = [];
  let text = '';
  const walker = document.createTreeWalker(docBody, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const parent = n.parentElement;
    if (!parent || parent.closest('.doc-figure, .doc-attachment')) continue;
    const val = n.nodeValue || '';
    if (!val) continue;
    nodes.push({ node: n, start: text.length, end: text.length + val.length });
    text += val;
  }
  return { nodes, text };
}

function findSearchMatches(text, query, caseSensitive, wholeWord) {
  const matches = [];
  if (!query) return matches;
  const hay = caseSensitive ? text : text.toLowerCase();
  const needle = caseSensitive ? query : query.toLowerCase();
  if (!needle) return matches;
  const isWordChar = (ch) => !!ch && /[\p{L}\p{N}_]/u.test(ch);
  let pos = 0;
  while (pos <= hay.length - needle.length) {
    const idx = hay.indexOf(needle, pos);
    if (idx === -1) break;
    const end = idx + needle.length;
    if (wholeWord && (isWordChar(text[idx - 1]) || isWordChar(text[end]))) { pos = idx + 1; continue; }
    matches.push({ start: idx, end });
    pos = end;
  }
  return matches;
}

function locateSearchOffset(map, offset, isEnd) {
  for (const seg of map.nodes) {
    const inside = isEnd ? (offset > seg.start && offset <= seg.end) : (offset >= seg.start && offset < seg.end);
    if (inside) return { node: seg.node, offset: offset - seg.start };
  }
  const last = map.nodes[map.nodes.length - 1];
  return last ? { node: last.node, offset: last.node.nodeValue.length } : null;
}

function rangeForSearchMatch(map, m) {
  const a = locateSearchOffset(map, m.start, false);
  const b = locateSearchOffset(map, m.end, true);
  if (!a || !b) return null;
  try {
    const r = document.createRange();
    r.setStart(a.node, a.offset);
    r.setEnd(b.node, b.offset);
    return r;
  } catch (_) { return null; }
}

function clearSearchHighlights() {
  try {
    if (typeof CSS !== 'undefined' && CSS.highlights) {
      CSS.highlights.delete('search-hit');
      CSS.highlights.delete('search-current');
    }
  } catch (_) {}
}

function updateSearchHighlights(map) {
  const supported = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined';
  if (!supported) return;
  clearSearchHighlights();
  const s = state.search;
  if (!s.matches.length) return;
  const hits = [], current = [];
  s.matches.forEach((m, i) => {
    const r = rangeForSearchMatch(map, m);
    if (!r) return;
    if (i === s.index) current.push(r); else hits.push(r);
  });
  try {
    if (hits.length) CSS.highlights.set('search-hit', new Highlight(...hits));
    if (current.length) CSS.highlights.set('search-current', new Highlight(...current));
  } catch (_) {}
}

function scrollToSearchMatch(map) {
  const s = state.search;
  const m = s.matches[s.index];
  if (!m) return;
  const r = rangeForSearchMatch(map, m);
  if (!r) return;
  const supported = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined';
  if (!supported) {
    const sel = window.getSelection();
    if (sel) { sel.removeAllRanges(); sel.addRange(r); }
  }
  const node = r.startContainer;
  const el = node && node.nodeType === 1 ? node : (node ? node.parentElement : null);
  const block = el && el.closest ? (el.closest('p, h1, h2, h3, h4, li, blockquote, pre, div') || el) : el;
  if (block && block.scrollIntoView) block.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function searchExcerptHtml(text, m) {
  const radius = 36;
  const from = Math.max(0, m.start - radius);
  const to = Math.min(text.length, m.end + radius);
  const pre = (from > 0 ? '… ' : '') + text.slice(from, m.start);
  const mid = text.slice(m.start, m.end);
  const post = text.slice(m.end, to) + (to < text.length ? ' …' : '');
  return esc(pre) + '<mark>' + esc(mid) + '</mark>' + esc(post);
}

function renderSearchResults(map) {
  const s = state.search;
  if (!searchResults) return;
  searchCase.classList.toggle('active', s.caseSensitive);
  searchCase.setAttribute('aria-pressed', s.caseSensitive ? 'true' : 'false');
  searchWhole.classList.toggle('active', s.wholeWord);
  searchWhole.setAttribute('aria-pressed', s.wholeWord ? 'true' : 'false');
  const has = s.matches.length > 0;
  searchCountEl.textContent = !s.query ? '' : (has ? (s.index + 1) + ' sur ' + s.matches.length : 'Aucun résultat');
  searchPrev.disabled = !has;
  searchNext.disabled = !has;
  replaceOne.disabled = !has;
  replaceAll.disabled = !has;
  searchResultsHead.hidden = !has;
  if (!s.query) {
    searchResults.innerHTML = '<div class="search-empty">Rechercher dans le texte du document, avec remplacement et options.</div>';
    return;
  }
  if (!has) {
    searchResults.innerHTML = '<div class="search-empty">Aucun résultat dans ce document.</div>';
    return;
  }
  const m = map || getSearchTextMap();
  searchResults.innerHTML = s.matches.map((match, i) =>
    `<button type="button" class="search-result${i === s.index ? ' current' : ''}" data-sresult="${i}">${searchExcerptHtml(m.text, match)}</button>`
  ).join('');
  const cur = searchResults.querySelector('.search-result.current');
  if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
}

function runSearch(opts = {}) {
  const { preserveIndex = false, scroll = true } = opts;
  const s = state.search;
  if (!s.query) {
    s.matches = [];
    s.index = 0;
    clearSearchHighlights();
    renderSearchResults();
    return;
  }
  const map = getSearchTextMap();
  const matches = findSearchMatches(map.text, s.query, s.caseSensitive, s.wholeWord);
  s.matches = matches;
  if (!matches.length) s.index = 0;
  else if (!preserveIndex) s.index = 0;
  else if (s.index >= matches.length) s.index = 0;
  updateSearchHighlights(map);
  renderSearchResults(map);
  if (scroll && matches.length) scrollToSearchMatch(map);
}

function moveSearch(delta) {
  const s = state.search;
  if (!s.matches.length) return;
  const n = s.matches.length;
  s.index = (s.index + delta + n) % n;
  const map = getSearchTextMap();
  updateSearchHighlights(map);
  renderSearchResults(map);
  scrollToSearchMatch(map);
}

function replaceCurrentMatch() {
  const s = state.search;
  if (!s.query || !s.matches.length) return;
  const map = getSearchTextMap();
  const matches = findSearchMatches(map.text, s.query, s.caseSensitive, s.wholeWord);
  if (!matches.length) { runSearch(); return; }
  const idx = clamp(s.index, 0, matches.length - 1);
  const range = rangeForSearchMatch(map, matches[idx]);
  if (!range) return;
  range.deleteContents();
  if (s.replace) range.insertNode(document.createTextNode(s.replace));
  docBody.normalize();
  persistDoc();
  updateStatus();
  s.index = idx;
  runSearch({ preserveIndex: true, scroll: true });
}

function replaceAllMatches() {
  const s = state.search;
  if (!s.query || !s.matches.length) return;
  const map = getSearchTextMap();
  const matches = findSearchMatches(map.text, s.query, s.caseSensitive, s.wholeWord);
  const ranges = matches.map((m) => rangeForSearchMatch(map, m)).filter(Boolean);
  if (!ranges.length) return;
  captureVersion(true, 'Avant remplacement');
  let count = 0;
  for (let i = ranges.length - 1; i >= 0; i--) {
    const r = ranges[i];
    r.deleteContents();
    if (s.replace) r.insertNode(document.createTextNode(s.replace));
    count++;
  }
  docBody.normalize();
  persistDoc();
  updateStatus();
  runSearch({ preserveIndex: false, scroll: false });
  showToast(count + ' remplacement' + (count > 1 ? 's' : '') + ' effectué' + (count > 1 ? 's' : ''));
}

function openSearchPanel(target) {
  target = target === 'replace' ? 'replace' : 'find';
  if (state.panel === 'search') {
    runSearch({ preserveIndex: true, scroll: false });
    const el = target === 'replace' ? replaceInput : searchInput;
    el.focus();
    el.select();
    return;
  }
  if (state.historyMode) leaveHistoryModeForOther();
  if (state.trashMode) leaveTrashModeForOther();
  const hadPanel = !!state.panel;
  closeFigureInspector();
  closeMainMenu(); closeContextMenu(); closeSlash(); closePalette(); closeSettings(); closeHelp(); closeSheet();
  if (state.scenario === 'analyse' || state.scenario === 'relecture') syncBaseIfScenario(['analyse', 'relecture']);
  if (!hadPanel) autoHideSidebarForPanel();
  state.markLoup = false;
  state.reviewMarks = false;
  state.panel = 'search';
  state.panelLastTab = 'search';
  state.drawerOpen = false;
  hidePanelReveal();
  applyPanelWidth();
  searchInput.value = state.search.query;
  replaceInput.value = state.search.replace;
  renderDoc();
  applyChrome();
  runSearch({ preserveIndex: true, scroll: true });
  requestAnimationFrame(() => {
    if (state.panel !== 'search') return;
    const el = target === 'replace' ? replaceInput : searchInput;
    el.focus();
    el.select();
  });
}

searchInput.addEventListener('input', () => { state.search.query = searchInput.value; runSearch(); });
replaceInput.addEventListener('input', () => { state.search.replace = replaceInput.value; });
searchCase.addEventListener('click', () => { state.search.caseSensitive = !state.search.caseSensitive; runSearch(); });
searchWhole.addEventListener('click', () => { state.search.wholeWord = !state.search.wholeWord; runSearch(); });
searchPrev.addEventListener('click', () => moveSearch(-1));
searchNext.addEventListener('click', () => moveSearch(1));
searchClear.addEventListener('click', () => {
  state.search.query = '';
  searchInput.value = '';
  searchInput.focus();
  runSearch({ scroll: false });
});
replaceOne.addEventListener('click', replaceCurrentMatch);
replaceAll.addEventListener('click', replaceAllMatches);
searchResults.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sresult]');
  if (!b) return;
  state.search.index = Number(b.dataset.sresult);
  const map = getSearchTextMap();
  updateSearchHighlights(map);
  renderSearchResults(map);
  scrollToSearchMatch(map);
});
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault(); e.stopPropagation();
    moveSearch(e.shiftKey ? -1 : 1);
  }
});
replaceInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault(); e.stopPropagation();
    replaceCurrentMatch();
  }
});

/* ============================================================
   Historique du document
   ============================================================ */
function countWordsInText(text) {
  const t = String(text || '').trim();
  return t ? t.split(/\s+/).filter(Boolean).length : 0;
}

function versionPlainText(html) {
  let h = String(html || '');
  h = h.replace(/<figure[\s\S]*?<\/figure>/gi, '').replace(/<div class="doc-attachment"[\s\S]*?<\/div>/gi, '');
  h = h.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|h[1-4]|li|blockquote|pre)>/gi, '\n');
  const tmp = document.createElement('div');
  tmp.innerHTML = h;
  return (tmp.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}

function captureVersion(auto, label) {
  const d = state.docs[state.docId];
  if (!d) return null;
  if (!Array.isArray(d.history)) d.history = [];
  const html = docBody.innerHTML;
  const latest = d.history[0];
  if (auto && latest && latest.html === html) return null;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const v = {
    id: 'v-' + Date.now() + '-' + (++state.newDocN),
    ts: auto ? 'Aujourd’hui, ' + hh + ':' + mm : 'À l’instant',
    label: label || (auto ? 'Automatique' : 'Version manuelle'),
    auto: !!auto,
    html
  };
  d.history.unshift(v);
  if (d.history.length > 30) d.history.length = 30;
  state.historySelected = v.id;
  return v;
}

function splitSentences(text) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const parts = cleaned.match(/[^.!?…]+[.!?…]+(?=\s|$)|[^.!?…]+$/g);
  return (parts || [cleaned]).map((s) => s.trim()).filter(Boolean);
}

function diffSentences(oldText, newText) {
  const a = splitSentences(oldText);
  const b = splitSentences(newText);
  const n = a.length, m = b.length;
  if (n * m > 250000) {
    return a.map((t) => ({ type: 'del', text: t })).concat(b.map((t) => ({ type: 'add', text: t })));
  }
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { ops.push({ type: 'same', text: a[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ type: 'del', text: a[i] }); i++; }
    else { ops.push({ type: 'add', text: b[j] }); j++; }
  }
  while (i < n) ops.push({ type: 'del', text: a[i++] });
  while (j < m) ops.push({ type: 'add', text: b[j++] });
  return ops;
}

function renderVersionDiffHtml(oldText, newText) {
  const ops = diffSentences(oldText, newText);
  if (!ops.length || ops.every((o) => o.type === 'same')) {
    return '<div class="diff-none">Aucune différence avec la version précédente.</div>';
  }
  return ops.map((o) => {
    if (o.type === 'same') return `<div class="diff-line diff-same"><span class="diff-mark"></span><span>${esc(o.text)}</span></div>`;
    if (o.type === 'add') return `<div class="diff-line diff-add"><span class="diff-mark">+</span><span>${esc(o.text)}</span></div>`;
    return `<div class="diff-line diff-del"><span class="diff-mark">−</span><span>${esc(o.text)}</span></div>`;
  }).join('');
}

function renderHistorySidebar() {
  if (!historyContent) return;
  const d = state.docs[state.docId];
  if (historyDocTitle) historyDocTitle.textContent = d ? d.title : '';
  const hist = d && Array.isArray(d.history) ? d.history : [];
  if (!hist.length) {
    state.historySelected = null;
    historyContent.innerHTML = '<div class="history-top"><button type="button" class="history-new" id="historyNew">Créer une version</button><span class="history-count">0 version</span></div>' +
      '<div class="history-empty">Aucune version pour ce document. Pendant l’écriture, une version automatique est ajoutée toutes les 60 s si le texte a changé ; « Créer une version » en ajoute une immédiatement.</div>';
    renderHistoryCenter();
    return;
  }
  if (!state.historySelected || !hist.some((v) => v.id === state.historySelected)) state.historySelected = hist[0].id;
  const selected = hist.find((v) => v.id === state.historySelected) || hist[0];
  const rows = hist.map((v) => {
    const words = countWordsInText(versionPlainText(v.html));
    return `<button type="button" class="history-item${v.id === selected.id ? ' current' : ''}" data-history="${esc(v.id)}">` +
      `<span class="history-when">${esc(v.ts)}</span><span class="history-words">${words} mot${words > 1 ? 's' : ''}</span><span class="history-kind">${esc(v.label)}${v.note ? ' — ' + esc(v.note) : ''}</span></button>`;
  }).join('');
  historyContent.innerHTML =
    `<div class="history-top"><button type="button" class="history-new" id="historyNew">Créer une version</button><span class="history-count">${hist.length} version${hist.length > 1 ? 's' : ''}</span></div>` +
    `<div class="history-list">${rows}</div>` +
    '<div class="history-hint">Clic droit sur une version : restaurer, annoter, supprimer.</div>';
  renderHistoryCenter();
}

function renderHistoryCenter() {
  if (!historyCenter) return;
  const d = state.docs[state.docId];
  const hist = d && Array.isArray(d.history) ? d.history : [];
  if (!state.historyMode) { historyCenter.innerHTML = ''; return; }
  if (!hist.length) {
    historyCenter.innerHTML = `<h1 class="hc-title">${esc(d ? d.title : '')}</h1>` +
      '<p class="hc-note">Aucune version enregistrée pour ce document.</p>';
    return;
  }
  if (!state.historySelected || !hist.some((v) => v.id === state.historySelected)) state.historySelected = hist[0].id;
  const selectedIndex = Math.max(0, hist.findIndex((v) => v.id === state.historySelected));
  const selected = hist[selectedIndex];
  const previous = hist[selectedIndex + 1] || null;
  const oldText = previous ? versionPlainText(previous.html) : '';
  const newText = versionPlainText(selected.html);
  const diffHtml = renderVersionDiffHtml(oldText, newText);
  const words = countWordsInText(newText);
  historyCenter.innerHTML =
    `<h1 class="hc-title">${esc(d ? d.title : '')}</h1>` +
    `<div class="hc-meta${selected.note ? ' has-note' : ''}">${esc(selected.ts)} · ${esc(selected.label)} · ${words} mot${words > 1 ? 's' : ''}</div>` +
    (selected.note ? `<div class="hc-annotation">${esc(selected.note)}</div>` : '') +
    `<div class="hc-diff">${diffHtml}</div>` +
    '<p class="hc-note">Les lignes <strong>+</strong> ont été ajoutées dans cette version, les lignes <strong>−</strong> barrées ont été supprimées ; les phrases sans marque sont inchangées.</p>';
}

function deleteHistoryVersion(id) {
  const d = state.docs[state.docId];
  if (!d || !Array.isArray(d.history)) return;
  const idx = d.history.findIndex((v) => v.id === id);
  if (idx < 0) return;
  const removed = d.history.splice(idx, 1)[0];
  if (d.history.length) {
    const next = d.history[Math.min(idx, d.history.length - 1)];
    state.historySelected = next.id;
  } else {
    state.historySelected = null;
  }
  renderHistorySidebar();
  showToast('Version supprimée de l’historique' + (removed && removed.label ? ' (' + removed.label + ')' : ''));
}

function annotateHistoryVersion(id) {
  const d = state.docs[state.docId];
  if (!d || !Array.isArray(d.history)) return;
  const v = d.history.find((x) => x.id === id);
  if (!v) return;
  const next = window.prompt('Annoter cette version', v.note || '');
  if (next === null) return;
  const clean = next.trim();
  if (clean) v.note = clean; else delete v.note;
  state.historySelected = id;
  renderHistorySidebar();
  showToast(clean ? 'Annotation enregistrée' : 'Annotation retirée');
}

function leaveHistoryModeForOther() {
  if (!state.historyMode) return;
  state.historyMode = false;
  sidebarEl.classList.remove('history-mode');
  sidebarListView.hidden = false;
  sidebarHistoryView.hidden = true;
  sidebarTrashView.hidden = true;
  if (historyCenter) historyCenter.innerHTML = '';
  syncBaseIfScenario(['historique']);
}

function openHistorySidebar() {
  closeFigureInspector();
  closeMainMenu(); closeContextMenu(); closeSlash(); closePalette(); closeSettings(); closeHelp(); closeSheet(); closeLibrary(); closeLinkDialog();
  if (state.panel) closePanel();
  if (state.trashMode) leaveTrashModeForOther();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  state.sidebarHidden = false;
  state.sidebarAutoHidden = false;
  state.historyMode = true;
  if (state.size === 'small') state.drawerOpen = true;
  sidebarEl.classList.add('history-mode');
  sidebarListView.hidden = true;
  sidebarHistoryView.hidden = false;
  sidebarTrashView.hidden = true;
  hideSidebarReveal();
  applyChrome();
  renderHistorySidebar();
}

function closeHistorySidebar() {
  if (!state.historyMode) return;
  leaveHistoryModeForOther();
  applyChrome();
}

function restoreHistoryVersion(id) {
  const d = state.docs[state.docId];
  if (!d || !Array.isArray(d.history)) return;
  const v = d.history.find((x) => x.id === id);
  if (!v) return;
  const currentHtml = docBody.innerHTML;
  if (currentHtml !== v.html && !(d.history[0] && d.history[0].label === 'Avant restauration' && d.history[0].html === currentHtml)) {
    d.history.unshift({ id: 'v-' + Date.now() + '-' + (++state.newDocN), ts: 'À l’instant', label: 'Avant restauration', auto: false, html: currentHtml });
    if (d.history.length > 30) d.history.length = 30;
  }
  d.html = v.html || '<p><br></p>';
  closeFigureInspector();
  state.markLoup = false;
  state.reviewMarks = false;
  // On quitte l'historique pour afficher le document restauré dans le corps central.
  if (state.historyMode) leaveHistoryModeForOther();
  if (state.trashMode) leaveTrashModeForOther();
  renderDoc();
  updateStatus();
  applyChrome();
  showToast('Version restaurée — l’état précédent est conservé');
}

historyContent.addEventListener('click', (e) => {
  const item = e.target.closest('[data-history]');
  if (item) { state.historySelected = item.dataset.history; renderHistorySidebar(); return; }
  if (e.target.closest('#historyNew')) {
    const v = captureVersion(false);
    renderHistorySidebar();
    if (v) showToast('Version manuelle créée');
  }
});

function openHistoryVersionMenu(versionId, x, y, touch) {
  if (!versionId) return;
  state.historySelected = versionId;
  renderHistorySidebar();
  openContextMenu('history-version', x, y, { versionId }, { touch });
}
historyContent.addEventListener('contextmenu', (e) => {
  const item = e.target.closest('[data-history]');
  if (!item) return;
  e.preventDefault();
  openHistoryVersionMenu(item.dataset.history, e.clientX, e.clientY);
});
historyCenter.addEventListener('contextmenu', (e) => {
  if (!state.historyMode || !state.historySelected) return;
  e.preventDefault();
  openHistoryVersionMenu(state.historySelected, e.clientX, e.clientY);
});
attachLongPress(historyContent, (target, x, y) => {
  const item = target.closest('[data-history]');
  if (item) openHistoryVersionMenu(item.dataset.history, x, y, true);
}, { anyTouch: true });
attachLongPress(historyCenter, (target, x, y) => {
  if (state.historyMode && state.historySelected) openHistoryVersionMenu(state.historySelected, x, y, true);
}, { anyTouch: true });
$('#historyBack').addEventListener('click', closeHistorySidebar);


/* ============================================================
   Corbeille
   ============================================================ */
function openTrash() {
  closeFigureInspector();
  closeMainMenu(); closeContextMenu(); closeSlash(); closePalette(); closeSettings(); closeHelp(); closeSheet(); closeLibrary(); closeLinkDialog();
  if (state.panel) closePanel();
  if (state.historyMode) leaveHistoryModeForOther();
  if (state.trashMode) leaveTrashModeForOther();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  state.sidebarHidden = false;
  state.sidebarAutoHidden = false;
  state.trashMode = true;
  if (state.size === 'small') state.drawerOpen = true;
  sidebarEl.classList.add('trash-mode');
  sidebarEl.classList.remove('history-mode');
  sidebarListView.hidden = true;
  sidebarHistoryView.hidden = true;
  sidebarTrashView.hidden = false;
  hideSidebarReveal();
  applyChrome();
  renderTrashView();
}

function leaveTrashModeForOther() {
  if (!state.trashMode) return;
  state.trashMode = false;
  sidebarEl.classList.remove('trash-mode');
  sidebarListView.hidden = false;
  sidebarHistoryView.hidden = true;
  sidebarTrashView.hidden = true;
  if (trashCenter) trashCenter.innerHTML = '';
  syncBaseIfScenario(['corbeille']);
}

function closeTrash() {
  if (!state.trashMode) return;
  leaveTrashModeForOther();
  applyChrome();
}

function selectedTrashItem() {
  if (!state.trash.length) { state.trashSelected = null; return null; }
  let t = state.trash.find((x) => x.id === state.trashSelected);
  if (!t) { t = state.trash[0]; state.trashSelected = t.id; }
  return t;
}

function renderTrashView() {
  renderTrashSidebar();
  renderTrashCenter();
}

function renderTrashSidebar() {
  if (!trashSidebarContent) return;
  const n = state.trash.length;
  if (!n) {
    state.trashSelected = null;
    trashSidebarContent.innerHTML = '<div class="history-top"><button type="button" class="history-new" id="trashEmptyAll" disabled>Vider la corbeille</button><span class="history-count">0 document</span></div>' +
      '<div class="history-empty">La corbeille est vide.</div>';
    return;
  }
  const sel = selectedTrashItem();
  const rows = state.trash.map((t) => {
    const folder = t.folder && state.folders[t.folder] ? folderLabel(t.folder) : '';
    return `<button type="button" class="history-item${t.id === sel.id ? ' current' : ''}" data-trash-id="${esc(t.id)}">` +
      `<span class="history-when">${esc(t.title)}</span><span class="history-words">${esc(t.deletedAt || '')}</span><span class="history-kind">${esc(folder || 'Document supprimé')}</span></button>`;
  }).join('');
  trashSidebarContent.innerHTML =
    `<div class="history-top"><button type="button" class="history-new" id="trashEmptyAll">Vider la corbeille</button><span class="history-count">${n} document${n > 1 ? 's' : ''}</span></div>` +
    `<div class="history-list">${rows}</div>` +
    '<div class="history-hint">Clic droit sur un document : restaurer, supprimer.</div>';
}

function renderTrashCenter() {
  if (!trashCenter) return;
  const t = state.trash.length ? selectedTrashItem() : null;
  if (!t) {
    trashCenter.innerHTML = '<h1 class="hc-title">Corbeille</h1><p class="hc-note">La corbeille est vide.</p>';
    return;
  }
  const folder = t.folder && state.folders[t.folder] ? folderLabel(t.folder) : '';
  const text = versionPlainText(t.html || '');
  const words = countWordsInText(text);
  trashCenter.innerHTML =
    `<h1 class="hc-title">${esc(t.title)}</h1>` +
    `<div class="hc-meta">Supprimé ${esc(t.deletedAt || '')}${folder ? ' · dossier ' + esc(folder) : ''} · ${words} mot${words > 1 ? 's' : ''}</div>` +
    `<div class="trash-preview" aria-readonly="true" tabindex="-1">${esc(text || 'Document vide')}</div>` +
    '<p class="hc-note">Restaurer ce document le replace dans la liste des documents ; le supprimer définitivement l’efface de la corbeille.</p>';
}

function restoreTrashItem(id) {
  const idx = state.trash.findIndex((t) => t.id === id);
  if (idx < 0) return;
  const t = state.trash.splice(idx, 1)[0];
  let newId = t.id;
  while (state.docs[newId]) newId = 'doc-' + Date.now() + '-' + (++state.newDocN);
  const folder = t.folder && state.folders[t.folder] ? t.folder : null;
  state.docs[newId] = {
    id: newId, title: t.title, folder, favorite: false, hidden: false,
    toc: clone(t.toc || []), html: t.html || '<p><br></p>', history: clone(t.history || [])
  };
  if (folder && state.folders[folder] && !state.folders[folder].docs.includes(newId)) state.folders[folder].docs.push(newId);
  state.trashSelected = state.trash.length ? state.trash[0].id : null;
  renderSidebar();
  renderTrashView();
  showToast('« ' + t.title + ' » restauré');
}

function purgeTrashItem(id) {
  const idx = state.trash.findIndex((t) => t.id === id);
  if (idx < 0) return;
  const t = state.trash.splice(idx, 1)[0];
  state.trashSelected = state.trash.length ? state.trash[0].id : null;
  renderSidebar();
  renderTrashView();
  showToast('« ' + t.title + ' » supprimé définitivement');
}

function emptyTrash() {
  if (!state.trash.length) return;
  const n = state.trash.length;
  state.trash = [];
  state.trashSelected = null;
  renderSidebar();
  renderTrashView();
  showToast(n + ' document' + (n > 1 ? 's' : '') + ' supprimé' + (n > 1 ? 's' : '') + ' définitivement');
}

trashSidebarContent.addEventListener('click', (e) => {
  const item = e.target.closest('[data-trash-id]');
  if (item) { state.trashSelected = item.dataset.trashId; renderTrashView(); return; }
  if (e.target.closest('#trashEmptyAll')) emptyTrash();
});
function openTrashItemMenu(trashId, x, y, touch) {
  if (!trashId) return;
  state.trashSelected = trashId;
  renderTrashView();
  openContextMenu('trash-item', x, y, { trashId }, { touch });
}
trashSidebarContent.addEventListener('contextmenu', (e) => {
  const item = e.target.closest('[data-trash-id]');
  if (!item) return;
  e.preventDefault();
  openTrashItemMenu(item.dataset.trashId, e.clientX, e.clientY);
});
trashCenter.addEventListener('contextmenu', (e) => {
  if (!state.trashMode || !state.trashSelected) return;
  e.preventDefault();
  openTrashItemMenu(state.trashSelected, e.clientX, e.clientY);
});
attachLongPress(trashSidebarContent, (target, x, y) => {
  const item = target.closest('[data-trash-id]');
  if (item) openTrashItemMenu(item.dataset.trashId, x, y, true);
}, { anyTouch: true });
attachLongPress(trashCenter, (target, x, y) => {
  if (state.trashMode && state.trashSelected) openTrashItemMenu(state.trashSelected, x, y, true);
}, { anyTouch: true });
$('#trashBack').addEventListener('click', closeTrash);

function openPanel(tab) {
  if (!tab) return;
  if (state.historyMode) leaveHistoryModeForOther();
  if (state.trashMode) leaveTrashModeForOther();
  if (tab === 'search') { openSearchPanel('find'); return; }
  const hadPanel = !!state.panel;
  closeFigureInspector();
  closeMainMenu(); closeContextMenu(); closeSlash(); closePalette(); closeSettings(); closeHelp(); closeSheet();
  if (!hadPanel) autoHideSidebarForPanel();
  state.panel = tab;
  state.panelLastTab = tab;
  hidePanelReveal();
  applyPanelWidth();
  state.drawerOpen = false;
  if (tab === 'analyse') {
    state.markLoup = state.docId === 'vieux-loup';
    state.activeRepeat = 'loup';
    if (state.scenario === 'relecture') state.reviewMarks = true;
  } else if (tab === 'relecture') {
    state.reviewMarks = state.docId === 'vieux-loup';
    state.reviewFixed = false;
  } else if (tab === 'plan') {
    if (state.scenario !== 'analyse' && state.scenario !== 'relecture') {
      state.markLoup = false; state.reviewMarks = false;
    }
  }
  if (tab !== 'analyse') clearAnalyseHighlight();
  if (tab !== 'analyse' && state.scenario !== 'analyse') state.markLoup = false;
  if (tab !== 'relecture' && state.scenario !== 'relecture') state.reviewMarks = false;
  renderDoc();
  applyChrome();
  renderPanelContent();
  if (tab === 'dictionnaire') { ensureDictionaryData(); renderDictionaryEntry(state.dictWord || ''); }
  setHashIfIdle();
}

function closePanel() {
  clearSearchHighlights();
  clearAnalyseHighlight();
  const restoreSidebar = state.sidebarAutoHidden && state.size !== 'small';
  state.sidebarAutoHidden = false;
  state.panel = null;
  state.markLoup = false;
  state.reviewMarks = false;
  syncBaseIfScenario(['analyse', 'relecture']);
  if (restoreSidebar) state.sidebarHidden = false;
  renderDoc();
  applyChrome();
  renderPanelContent();
  hidePanelReveal();
}

function renderPanelContent() {
  const d = state.docs[state.docId];
  const toc = d && d.toc ? d.toc : [];
  planList.innerHTML = toc.length
    ? toc.map((t, i) => { const e = tocEntry(t); return `<li class="${i === 1 ? 'plan-sub' : ''}"><button type="button" data-heading="${esc(e.text)}" data-anchor="${esc(e.anchor)}"><span class="plan-dot"></span>${esc(e.text)}</button></li>`; }).join('')
    : '<li class="panel-note">Aucun titre dans ce document.</li>';

  $$('.repeat-row', repeatList).forEach((b) => b.classList.toggle('selected', b.dataset.repeat === state.activeRepeat));

  $$('.review-card', reviewList).forEach((card) => {
    const id = card.dataset.comment;
    const resolved = !!state.review[id];
    card.classList.toggle('resolved', resolved);
    const rb = card.querySelector('[data-act="resolve"]');
    if (rb) rb.textContent = resolved ? 'Rouvrir' : 'Résoudre';
  });
  const unresolved = ['c1', 'c2'].filter((id) => !state.review[id]).length;
  const corr = state.reviewFixed ? 0 : 1;
  reviewHead.textContent = 'Relecture : ' + corr + ' correction' + (corr > 1 ? 's' : '') + ', ' + unresolved + ' commentaire' + (unresolved > 1 ? 's' : '');
}

$$('.panel-tab').forEach((b) => b.addEventListener('click', () => openPanel(b.dataset.tab)));
$('#panelClose').addEventListener('click', closePanel);
panelScrim.addEventListener('click', closePanel);

repeatList.addEventListener('click', (e) => {
  const row = e.target.closest('[data-repeat]');
  if (!row) return;
  state.activeRepeat = row.dataset.repeat;
  highlightInDocument(row.dataset.repeat, true, 'word');
  renderPanelContent();
});
const phraseList = document.getElementById('phraseList');
if (phraseList) phraseList.addEventListener('click', (e) => {
  const row = e.target.closest('[data-phrase]');
  if (!row) return;
  highlightInDocument(row.dataset.phrase, false, 'phrase');
  renderPanelContent();
});
$('#repeatAll').addEventListener('click', () => showToast('Toutes les répétitions — vue détaillée à venir'));

planList.addEventListener('click', (e) => {
  const b = e.target.closest('[data-heading]');
  if (b) gotoHeading(b.dataset.heading, b.dataset.anchor || '');
});

reviewList.addEventListener('click', (e) => {
  const card = e.target.closest('.review-card');
  if (!card) return;
  const id = card.dataset.comment;
  $$('.review-card', reviewList).forEach((c) => c.classList.toggle('active', c === card));
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  if (btn.dataset.act === 'reply') {
    const box = card.querySelector('.review-reply');
    if (box) { box.hidden = !box.hidden; if (!box.hidden) box.querySelector('input')?.focus(); }
  } else if (btn.dataset.act === 'resolve') {
    state.review[id] = !state.review[id];
    renderPanelContent();
  }
});
reviewList.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('.review-reply input')) {
    e.preventDefault();
    const box = e.target.closest('.review-reply');
    if (box) box.hidden = true;
    showToast('Réponse enregistrée');
    if (state.reviewFixed === false) { /* rien */ }
  }
});

function ensureHeadingAnchors(root) {
  if (!root) return;
  const used = {};
  root.querySelectorAll('h1,h2,h3,h4').forEach(function (h) {
    const base = slugify(h.textContent || '') || 'titre';
    let slugName = base, n = 2;
    while (used[slugName]) slugName = base + '-' + (n++);
    used[slugName] = true;
    h.dataset.anchor = slugName;
    h.id = 'ancre-' + slugName;
  });
}

function gotoHeading(name, anchor) {
  state.drawerOpen = false;
  applyChrome();
  showToast('Aller au titre : « ' + name + ' »');
  const wanted = slugify(name || '');
  const heads = Array.from(docBody.querySelectorAll('h1,h2,h3,h4'));
  const el = (anchor && heads.find(function (h) { return (h.dataset.anchor || '') === anchor; }))
    || heads.find(function (h) { return (h.dataset.anchor || '') === wanted; })
    || heads.find(function (h) { return (h.textContent || '').trim() === String(name || '').trim(); });
  if (!el) { editorScroll.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (!el.dataset.anchor) el.dataset.anchor = wanted || slugify(el.textContent || '');
  if (!el.id) el.id = 'ancre-' + el.dataset.anchor;
  el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  if (state.view !== 'text') return;
  docBody.focus({ preventScroll: true });
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  const sel = window.getSelection();
  if (sel) { sel.removeAllRanges(); sel.addRange(range); }
}

function gotoHeadingByAnchor(anchor) {
  const a = String(anchor || '');
  if (!a) return false;
  const heads = Array.from(docBody.querySelectorAll('h1,h2,h3,h4'));
  const el = heads.find(function (h) { return h.dataset.anchor === a || h.id === 'ancre-' + a; });
  if (!el) return false;
  el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  if (state.view === 'text') {
    docBody.focus({ preventScroll: true });
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    if (sel) { sel.removeAllRanges(); sel.addRange(range); }
  }
  return true;
}

/* ============================================================
   Menus (construction et actions)
   ============================================================ */
function parsePayload(raw) {
  if (!raw) return {};
  try { return JSON.parse(raw); } catch (_) { return {}; }
}

function payloadAttr(payload) {
  return payload ? ` data-payload="${esc(JSON.stringify(payload))}"` : '';
}

function menuItemsHtml(items) {
  let html = '';
  for (const it of items) {
    if (!it) continue;
    if (it.sep) { html += '<div class="menu-sep" role="separator"></div>'; continue; }
    if (it.header) { html += `<div class="menu-header">${esc(it.header)}</div>`; continue; }
    if (it.note) { html += `<div class="menu-note">${esc(it.note)}</div>`; continue; }
    if (it.submenu) {
      html += `<div class="menu-item-wrap" data-sub="${esc(it.key || '')}">` +
        `<button type="button" class="menu-item" role="menuitem" aria-haspopup="true"><span class="mi-text${it.strong ? ' mi-strong' : ''}">${esc(it.label)}</span><span class="mi-arrow">${ARROW}</span></button>` +
        `<div class="menu submenu" role="menu">${menuItemsHtml(it.submenu)}</div></div>`;
    } else {
      const meta = it.checked ? `<span class="mi-check">${CHECK}</span>` : (it.shortcut ? `<span class="mi-shortcut">${esc(it.shortcut)}</span>` : '');
      html += `<button type="button" class="menu-item" role="menuitem"${it.action ? ` data-action="${esc(it.action)}"` : ''}${payloadAttr(it.payload)}><span class="mi-text${it.strong ? ' mi-strong' : ''}">${esc(it.label)}</span>${meta}</button>`;
    }
  }
  return html;
}

function folderLabel(fid) {
  if (!fid) return 'Sans dossier';
  return state.folders[fid] ? state.folders[fid].name : 'Sans dossier';
}

function moveSubmenu(docId, currentFolder) {
  const items = Object.keys(state.folders).map((fid) => ({
    label: state.folders[fid].name,
    action: 'move-doc',
    payload: { docId, folder: fid },
    checked: currentFolder === fid
  }));
  items.push({ label: 'Sans dossier', action: 'move-doc', payload: { docId, folder: null }, checked: currentFolder === null || currentFolder === undefined });
  items.push({ sep: true });
  items.push({ label: 'Nouveau dossier…', action: 'new-folder' });
  return items;
}

function exportSubmenu(docId) {
  return [{ label: 'Exporter…', action: 'export', payload: docId ? { docId } : {} }];
}

function formatSubmenu() {
  return [
    { label: 'Gras', shortcut: scLabel('bold'), action: 'format-bold' },
    { label: 'Italique', shortcut: scLabel('italic'), action: 'format-italic' },
    { label: 'Lien', shortcut: scLabel('link'), action: 'format-link' },
    { sep: true },
    { label: 'Titre 1', shortcut: '#', action: 'format-h1' },
    { label: 'Titre 2', shortcut: '##', action: 'format-h2' },
    { label: 'Titre 3', shortcut: '###', action: 'format-h3' }
  ];
}

function ctxItems(kind, payload = {}) {
  switch (kind) {
    case 'document': {
      const docId = payload.docId || state.docId;
      const d = state.docs[docId];
      if (!d) return [];
      return [
        { label: 'Ouvrir', shortcut: 'Entrée', action: 'open-doc', payload: { docId } },
        { label: 'Renommer', shortcut: scLabel('rename'), action: 'rename-doc', payload: { docId } },
        { label: 'Dupliquer', action: 'duplicate-doc', payload: { docId } },
        { label: 'Déplacer vers', key: 'move', submenu: moveSubmenu(docId, d.folder) },
        { label: 'Nouveau dossier', action: 'new-folder' },
        { label: 'Exporter…', action: 'export', payload: { docId } },
        { label: 'Lien de relecture public', action: 'review-link', payload: { docId } },
        { label: 'Historique', action: 'open-history-doc', payload: { docId } },
        { sep: true },
        { label: 'Mettre à la corbeille', shortcut: scLabel('trash'), action: 'trash-doc', payload: { docId } }
      ];
    }
    case 'folder': {
      const folderId = payload.folderId || 'recits';
      const moveFolders = Object.keys(state.folders).filter((id) => id !== folderId).map((fid) => ({
        label: state.folders[fid].name, action: 'move-folder', payload: { folderId, target: fid }
      }));
      moveFolders.push({ label: 'Sans dossier', action: 'move-folder', payload: { folderId, target: null } });
      return [
        { label: 'Nouveau document ici', action: 'new-doc-in-folder', payload: { folderId } },
        { label: 'Nouveau sous-dossier', action: 'new-subfolder', payload: { folderId } },
        { label: 'Renommer', shortcut: scLabel('rename'), action: 'rename-folder', payload: { folderId } },
        { label: 'Déplacer vers', key: 'move', submenu: moveFolders },
        { label: 'Tout replier', action: 'collapse-all' },
        { label: 'Exporter…', action: 'export', payload: { folderId } },
        { label: 'Supprimer', shortcut: scLabel('trash'), action: 'delete-folder', payload: { folderId } }
      ];
    }
    case 'empty':
      return [
        { label: 'Nouveau document', shortcut: scLabel('new-doc'), action: 'new-doc' },
        { label: 'Nouveau dossier', shortcut: scLabel('new-folder'), action: 'new-folder' },
        { label: 'Importer', action: 'import' },
        { label: 'Trier par', key: 'sort', submenu: [
          { label: 'Nom (A → Z)', action: 'sort-title' },
          { label: 'Dernière modification', action: 'sort-date' },
          { label: 'Dernière ouverture', action: 'sort-open' }
        ] },
        { label: 'Ouvrir la corbeille', action: 'open-trash' }
      ];
    case 'toc': {
      const heading = payload.heading || 'La meute';
      const anchor = payload.anchor || '';
      return [
        { label: 'Aller au titre', shortcut: 'Entrée', action: 'toc-goto', payload: { heading, anchor } },
        { label: 'Monter la section', action: 'toc-up', payload: { heading, anchor } },
        { label: 'Descendre la section', action: 'toc-down', payload: { heading, anchor } },
        { label: 'Changer le niveau', key: 'level', submenu: [
          { label: 'Titre 1', action: 'toc-level', payload: { heading, anchor, level: 1 } },
          { label: 'Titre 2', action: 'toc-level', payload: { heading, anchor, level: 2 } },
          { label: 'Titre 3', action: 'toc-level', payload: { heading, anchor, level: 3 } }
        ] },
        { label: 'Copier le lien', action: 'copy-link', payload: { heading, anchor } }
      ];
    }

    case 'wordPlain':
      return [
        { label: 'Définition', action: 'dictionary-word', payload: { word: payload.word || '' } },
        { label: 'Synonymes', key: 'syn', submenu: synonymsSubmenu(payload.word || '') },
        { sep: true },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' },
        { label: 'Suggérer une modification', action: 'suggest' },
        { label: 'Surligner à revoir', action: 'review-flag' },
        { sep: true },
        { label: 'Couper', shortcut: 'Ctrl X', action: 'cut' },
        { label: 'Copier', shortcut: 'Ctrl C', action: 'copy' },
        { label: 'Coller', shortcut: 'Ctrl V', action: 'paste' }
      ];
    case 'word':
      return [
        { label: 'Corriger', shortcut: 'Entrée', action: 'correct' },
        { label: 'Ignorer', action: 'ignore-word' },
        { label: 'Ajouter au dictionnaire', action: 'dictionary' },
        { sep: true },
        { label: 'Définition', action: 'dictionary-word', payload: { word: payload.word || '' } },
        { label: 'Synonymes', key: 'syn', submenu: synonymsSubmenu(payload.word || '') },
        { sep: true },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' },
        { label: 'Suggérer une modification', action: 'suggest' },
        { label: 'Surligner à revoir', action: 'review-flag' }
      ];
    case 'wordReview':
      return [
        { header: 'Accord au pluriel' },
        { label: 'allumées', shortcut: 'Entrée', action: 'correct', strong: true },
        { label: 'Ignorer', action: 'ignore-word' },
        { label: 'Ajouter au dictionnaire', action: 'dictionary' },
        { label: 'Définition', action: 'dictionary-word', payload: { word: payload.word || '' } },
        { label: 'Synonymes', key: 'syn', submenu: synonymsSubmenu(payload.word || '') },
        { sep: true },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' },
        { label: 'Suggérer une modification', action: 'suggest' },
        { label: 'Surligner à revoir', action: 'review-flag' },
        { sep: true },
        { label: 'Couper, copier, coller', key: 'clip', submenu: [
          { label: 'Couper', shortcut: 'Ctrl X', action: 'cut' },
          { label: 'Copier', shortcut: 'Ctrl C', action: 'copy' },
          { label: 'Coller', shortcut: 'Ctrl V', action: 'paste' }
        ] }
      ];
    case 'selection':
      return [
        { label: 'Couper', shortcut: 'Ctrl X', action: 'cut' },
        { label: 'Copier', shortcut: 'Ctrl C', action: 'copy' },
        { label: 'Coller', shortcut: 'Ctrl V', action: 'paste' },
        { label: 'Mettre en forme', key: 'format', submenu: formatSubmenu() },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' },
        { label: 'Suggérer une modification', action: 'suggest' },
        { label: 'Surligner à revoir', action: 'review-flag' }
      ];
    case 'libItem': {
      const item = libItem(payload.itemId || state.library.selectedId);
      if (!item) return [];
      return [
        { label: 'Insérer', shortcut: 'Entrée', action: 'lib-insert', payload: { itemId: item.id } },
        { label: 'Renommer', shortcut: 'F2', action: 'lib-rename-item', payload: { itemId: item.id } },
        { label: 'Déplacer vers', key: 'move', submenu: libMoveSubmenu(item) },
        { label: 'Dupliquer', action: 'lib-duplicate-item', payload: { itemId: item.id } },
        { sep: true },
        { label: 'Supprimer', shortcut: 'Suppr', action: 'lib-delete-item', payload: { itemId: item.id } }
      ];
    }
    case 'libFolder': {
      const fid = payload.folderId || null;
      const items = [];
      if (fid) items.push({ label: 'Renommer', shortcut: 'F2', action: 'lib-rename-folder', payload: { folderId: fid } });
      items.push({ label: 'Nouveau dossier', action: 'lib-new-folder' });
      if (fid) {
        items.push({ label: 'Nouveau dossier ici', action: 'lib-new-folder', payload: { folderId: fid } });
        items.push({ sep: true });
        items.push({ label: 'Supprimer le dossier', shortcut: 'Suppr', action: 'lib-delete-folder', payload: { folderId: fid } });
      }
      return items;
    }
    case 'libEmpty':
      return [
        { label: 'Importer un fichier…', action: 'lib-import' },
        { label: 'Nouveau dossier', action: 'lib-new-folder' }
      ];
    case 'history-version': {
      const vid = payload.versionId;
      return [
        { label: 'Restaurer cette version', action: 'history-restore', payload: { versionId: vid } },
        { label: 'Annoter cette version', action: 'history-annotate', payload: { versionId: vid } },
        { sep: true },
        { label: 'Supprimer cette version', action: 'history-delete', payload: { versionId: vid } }
      ];
    }
    case 'trash-item': {
      const tid = payload.trashId;
      return [
        { label: 'Restaurer ce document', action: 'trash-restore', payload: { trashId: tid } },
        { sep: true },
        { label: 'Supprimer définitivement', action: 'trash-purge', payload: { trashId: tid } }
      ];
    }
    default:
      return [];
  }
}

function mainMenuGroups() {
  const sidecar = !!state.realSidecar;
  const sidecarImages = state.realSidecarImages !== false;
  const left = [
    { label: 'Fichier', items: [
      { label: 'Nouveau document', shortcut: scLabel('new-doc'), action: 'new-doc' },
      { label: 'Nouveau dossier', action: 'new-folder' },
      { label: 'Enregistrer', shortcut: scLabel('save'), action: 'save' },
      { label: 'Importer', key: 'import', submenu: [
        { label: 'Importer un fichier…', action: 'import' }, { sep: true },
        { label: 'Commentaires à côté du .md', action: 'toggle-sidecar-comments', checked: sidecar },
        { label: 'Images à côté du .md', action: 'toggle-sidecar-images', checked: sidecarImages }
      ] },
      { label: 'Exporter .md ou .docx', key: 'export', submenu: [
        { label: 'Markdown (.md)', action: 'export-md' }, { label: 'Word (.docx)', action: 'export-docx' }, { sep: true },
        { label: 'Commentaires à côté du .md', action: 'toggle-sidecar-comments', checked: sidecar },
        { label: 'Images à côté du .md', action: 'toggle-sidecar-images', checked: sidecarImages }, { sep: true },
        { label: 'Exporter… (tous formats)', action: 'export' }
      ] },
      { label: 'Corbeille (' + state.trash.length + ')', action: 'trash' },
      { label: 'Historique', action: 'history' }
    ] },
    { sep: true },
    { label: 'Écrire', items: [
      { label: 'Analyse & Rechercher et remplacer', action: 'panel-analyse' },
      { label: 'Relecture', action: 'panel-relecture' },
      { label: 'Lien de relecture', action: 'review-link' },
      { label: 'Dictionnaire & Correction orthographique', action: 'panel-dictionnaire' }
    ] }
  ];
  const right = [
    { label: 'Apparence', key: 'appearance', submenu: [
      { header: 'Affichage' },
      { label: 'Interligne', action: 'pref-interligne' }, { label: 'Police', action: 'pref-police' },
      { label: 'Taille du texte', action: 'pref-taille' }, { label: 'Largeur de la page', action: 'pref-largeur' },
      { label: 'Largeur de colonne par défaut', action: 'pref-colonne' }, { sep: true },
      { header: 'Interface' },
      { label: 'Mode machine à écrire', action: 'toggle-typewriter', checked: !!state.typewriter },
      { label: 'Mode zen', action: 'zen', checked: !!state.zen },
      { label: 'Mode clair', action: 'theme-light', checked: state.theme !== 'dark' },
      { label: 'Mode sombre', action: 'theme-dark', checked: state.theme === 'dark' },
      { label: 'Thème… (choix à import)', action: 'pref-theme' }
    ] },
    { sep: true },
    { label: 'Paramètre', key: 'settings', submenu: [
      { header: 'Sauvegarde' },
      { label: 'Enregistrement automatique', action: 'toggle-autosave', checked: state.autosave !== false },
      { label: 'Dossier local — \\Documents\\ScribeMD 9', action: 'pref-fichiers' },
      { label: "Données de l'application — Exporter (JSON)", action: 'data-export' },
      { label: 'Restaurer un export', action: 'data-restore' }, { sep: true },
      { header: 'Paramètre' },
      { label: 'Raccourcis clavier', action: 'pref-raccourcis' },
      { label: 'Raccourcis header', action: 'pref-raccourcis-header' },
      { label: 'Lien logo (10 emplacements)', action: 'pref-logo-links' }, { sep: true },
      { header: 'Connexion et synchronisation' },
      { label: 'Gestion', action: 'pref-sync' }, { label: 'État', action: 'pref-sync' },
      { label: 'Serveur cloud', action: 'pref-sync' }, { label: 'E-mail', action: 'pref-sync' },
      { label: 'Lien reçu (ou code)', action: 'pref-sync' }, { label: 'Administration', action: 'pref-sync' },
      { label: 'Recevoir un lien', action: 'conn-recevoir' }, { label: 'Se connecter', action: 'conn-connect' },
      { label: 'Déconnecter', action: 'conn-disconnect' }, { label: 'Synchroniser', action: 'conn-sync' },
      { label: 'Mes appareils', action: 'conn-devices' }
    ] },
    { sep: true },
    { label: 'Aide', action: 'help' },
    { sep: true },
    { label: 'À propos', key: 'about', submenu: [
      { label: 'Mini-site', action: 'link-mini-site' }, { label: 'Mise à jour', action: 'pref-apropos' }
    ] }
  ];
  return { left: left, right: right };
}

function renderMainMenu() {
  const groups = mainMenuGroups();
  const colHtml = (list) => list.map((g) => {
    if (g.sep) return '<div class="menu-sep"></div>';
    if (g.submenu) return menuItemsHtml([g]);
    if (g.action && !g.items) return menuItemsHtml([g]);
    return '<div class="menu-group-label">' + esc(g.label) + '</div>' + menuItemsHtml(g.items || []);
  }).join('');
  menuPopover.innerHTML = '<div class="menu main-menu" role="menu" aria-label="Menu principal">' +
    '<div class="menu-col menu-col-left">' + colHtml(groups.left) + '</div>' +
    '<div class="menu-col menu-col-right">' + colHtml(groups.right) + '</div>' +
    '</div>';
}

function openMainMenu() {
  closeContextMenu(); closeSlash(); closeSheet(); closePalette();
  state.mainMenuOpen = true;
  renderMainMenu();
  menuPopover.hidden = false;
  positionMainMenu();
  // petit format : le menu principal est une feuille basse (pas de sous-menus)
  // Pas de focus automatique : la maquette ne met aucun élément en surbrillance à l'ouverture.
}

function positionMainMenu() {
  const pop = menuPopover;
  const menu = pop.querySelector('.main-menu');
  if (!menu) return;
  if (state.size === 'small') { pop.style.left = ''; pop.style.right = ''; pop.style.top = ''; pop.style.bottom = ''; menu.style.maxHeight = ''; return; }
  const appRect = app.getBoundingClientRect();
  const btnRect = menuBtn.getBoundingClientRect();
  const w = menu.offsetWidth || 680;
  const h = menu.offsetHeight || 520;
  const left = clamp(btnRect.right - appRect.left - w - 4, 8, appRect.width - w - 8);
  const top = clamp(btnRect.bottom - appRect.top + 6, 8, Math.max(8, appRect.height - h - 8));
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
  // Limiter la hauteur du menu à l'espace disponible pour qu'il défile
  // (quand un sous-menu s'ouvre en dessous sur iPad/tablette notamment).
  menu.style.maxHeight = Math.max(140, Math.floor(appRect.height - top - 8)) + 'px';

  // Si un sous-menu ouvert à droite dépasserait le bord de l'écran
  // (tablette iPad paysage inclus), on l'ouvre en dessous à la place.
  const submenuWidth = 240;
  const submenuRight = left + w + submenuWidth;
  pop.classList.toggle('submenu-below', submenuRight > appRect.right - 8);
}

function positionLogoMenu() {
  const pop = logoMenu;
  const menu = pop.querySelector('.logo-menu');
  if (!menu) return;
  const appRect = app.getBoundingClientRect();
  const brandEl = document.querySelector('.brand');
  if (!brandEl) return;
  const brandRect = brandEl.getBoundingClientRect();
  const w = menu.offsetWidth || 260;
  const h = menu.offsetHeight || 400;
  const left = clamp(brandRect.left - appRect.left, 8, Math.max(8, appRect.width - w - 8));
  const top = clamp(brandRect.bottom - appRect.top + 6, 8, Math.max(8, appRect.height - h - 8));
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
  menu.style.maxHeight = Math.max(140, Math.floor(appRect.height - top - 8)) + 'px';
}

function closeMainMenu() {
  const wasOpen = state.mainMenuOpen;
  state.mainMenuOpen = false;
  menuPopover.hidden = true;
  menuPopover.innerHTML = '';
  if (wasOpen && state.scenario === 'menu') syncBaseIfScenario(['menu']);
}

function defaultLogoLinks() {
  const arr = [
    { label: 'Mini-site', url: 'https://arts-vivants.fr/jeux/MD9/' },
    { label: 'Code source (GitHub)', url: 'https://github.com/fabienpalin-png/Scribe-MD9' }
  ];
  for (let i = 2; i < 10; i++) arr.push({ label: 'Emplacement libre', url: '' });
  return arr;
}

function renderLogoMenu() {
  const links = Array.isArray(state.logoLinks) && state.logoLinks.length === 10 ? state.logoLinks : defaultLogoLinks();
  state.logoLinks = links;
  const html = links.map((lk, i) => {
    const hint = lk.url ? 'ouvrir' : 'libre';
    return '<button type="button" class="menu-item logo-link" data-logo-index="' + i + '"><span class="mi-text">' + esc(lk.label) + '</span><span class="mi-shortcut">' + hint + '</span></button>';
  }).join('');
  logoMenu.innerHTML = '<div class="menu logo-menu" role="menu" aria-label="Menu du logo">' + html + '</div>';
}

function openLogoMenu() {
  closeMainMenu(); closeContextMenu(); closeSlash(); closeSheet(); closePalette();
  state.logoMenuOpen = true;
  renderLogoMenu();
  logoMenu.hidden = false;
  positionLogoMenu();
}

function closeLogoMenu() {
  state.logoMenuOpen = false;
  logoMenu.hidden = true;
  logoMenu.innerHTML = '';
}

function toggleLogoMenu() {
  if (state.logoMenuOpen) closeLogoMenu(); else openLogoMenu();
}

function logoMenuClick(e) {
  const btn = e.target.closest('[data-logo-index]');
  if (!btn) return;
  e.preventDefault(); e.stopPropagation();
  const idx = parseInt(btn.dataset.logoIndex, 10) || 0;
  const lk = (state.logoLinks || [])[idx];
  if (lk && lk.url) {
    window.open(lk.url, '_blank', 'noopener');
  } else {
    showToast('Emplacement libre — à configurer dans Réglages > Raccourcis > Lien logo');
  }
  closeLogoMenu();
}

logoMenu.addEventListener('click', logoMenuClick);

function syncBaseIfScenario(ids) {
  if (!ids.includes(state.scenario)) return;
  state.scenario = 'base';
  try { history.replaceState(null, '', '#base'); } catch (_) {}
  renderDemo();
}

function toggleMainMenu() {
  if (state.mainMenuOpen) closeMainMenu(); else openMainMenu();
}

function onMenuClick(e) {
  const parentBtn = e.target.closest('.menu-item-wrap > .menu-item');
  const wrap = e.target.closest('.menu-item-wrap');
  if (parentBtn && wrap && wrap.querySelector(':scope > .submenu')) {
    e.preventDefault(); e.stopPropagation();
    const menu = wrap.parentElement;
    $$('.menu-item-wrap.open', menu).forEach((w) => { if (w !== wrap) w.classList.remove('open'); });
    wrap.classList.toggle('open');
    return;
  }
  const act = e.target.closest('[data-action]');
  if (act) {
    e.preventDefault(); e.stopPropagation();
    const action = act.dataset.action;
    const payload = parsePayload(act.dataset.payload);
    closeMainMenu(); closeContextMenu(); closeSheet();
    runAction(action, payload);
  }
}
menuPopover.addEventListener('click', onMenuClick);
ctxLayer.addEventListener('click', (e) => {
  if (e.target === ctxLayer) { closeContextMenu(); return; }
  onMenuClick(e);
});

function openContextMenu(kind, x, y, payload = {}, opts = {}) {
  closeMainMenu(); closeSlash(); closeSheet();
  const items = ctxItems(kind, payload);
  if (!items.length) return;
  if (state.panel === 'relecture' && ['selection','word','wordPlain'].includes(kind)) {
    const commentItems = items.filter(function (it) { return it && it.action === 'comment'; });
    const otherItems = items.filter(function (it) { return !it || it.action !== 'comment'; });
    items.length = 0;
    commentItems.forEach(function (it) { items.push(it); });
    otherItems.forEach(function (it) { items.push(it); });
  }
  state.ctx = { kind, payload };
  const touch = !!opts.touch || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  ctxLayer.hidden = false;
  ctxLayer.innerHTML = `<div class="menu ctx-menu${touch ? ' touch' : ''}" role="menu" style="left:0;top:0">${menuItemsHtml(items)}</div>`;
  const menu = ctxLayer.querySelector('.ctx-menu');
  const appRect = app.getBoundingClientRect();
  const w = menu.offsetWidth || 270;
  const h = menu.offsetHeight || 360;
  const left = clamp(x - appRect.left, 8, Math.max(8, appRect.width - w - 8));
  const top = clamp(y - appRect.top, 8, Math.max(8, appRect.height - h - 8));
  menu.style.left = left + 'px';
  menu.style.top = top + 'px';
  if (opts.openSub) {
    const sub = menu.querySelector('[data-sub="' + opts.openSub + '"]');
    if (sub) sub.classList.add('open');
  }
}

function closeContextMenu() {
  state.ctx = null;
  ctxLayer.hidden = true;
  ctxLayer.innerHTML = '';
  syncBaseIfScenario(['contexte-doc', 'format-txt']);
}

/* ============================================================
   Feuilles tactiles
   ============================================================ */
function sheetItemsHtml(items) {
  let h = '';
  items.forEach((it, idx) => {
    if (!it) return;
    if (it.sep) { h += '<div class="menu-sep"></div>'; return; }
    if (it.submenu) {
      h += `<button type="button" class="sheet-item" data-sheet-sub="${idx}"><span>${esc(it.label)}</span><span class="mi-arrow">${ARROW}</span></button>`;
      return;
    }
    const meta = it.shortcut ? `<span class="mi-shortcut">${esc(it.shortcut)}</span>` : '';
    h += `<button type="button" class="sheet-item${it.strong ? ' mi-strong' : ''}"${it.action ? ` data-action="${esc(it.action)}"` : ''}${payloadAttr(it.payload)}><span>${esc(it.label)}</span>${meta}</button>`;
  });
  return h;
}

function sheetForContext(kind, payload = {}) {
  if (kind === 'document') {
    const docId = payload.docId || state.docId;
    const d = state.docs[docId];
    if (!d) return { label: 'Appui long sur un document', items: [] };
    return {
      label: 'Appui long sur un document',
      items: [
        { label: 'Ouvrir', action: 'open-doc', payload: { docId } },
        { label: 'Renommer', action: 'rename-doc', payload: { docId } },
        { label: 'Déplacer vers', submenu: moveSubmenu(docId, d.folder) },
        { label: 'Plus', submenu: [
          { label: 'Dupliquer', action: 'duplicate-doc', payload: { docId } },
          { label: 'Historique', action: 'open-history-doc', payload: { docId } },
          { label: 'Exporter…', action: 'export', payload: { docId } },
          { label: 'Nouveau dossier', action: 'new-folder' }
        ] },
        { label: 'Mettre à la corbeille', action: 'trash-doc', payload: { docId } }
      ]
    };
  }
  if (kind === 'folder') return { label: 'Sur un dossier', items: ctxItems('folder', payload) };
  if (kind === 'empty') return { label: 'Dans la liste', items: ctxItems('empty', payload) };
  if (kind === 'toc') return { label: 'Sur un titre du sommaire', items: ctxItems('toc', payload) };
  if (kind === 'wordReview') {
    return {
      label: 'Mot souligné', header: 'allumées',
      items: [
        { label: 'allumées', action: 'correct', strong: true },
        { label: 'Ignorer', action: 'ignore-word' },
        { label: 'Ajouter au dictionnaire', action: 'dictionary' },
        { label: 'Commenter', action: 'comment' }
      ]
    };
  }
  if (kind === 'word') {
    return {
      label: 'Toucher un mot souligné', header: payload.word || 'allumées',
      items: [
        { label: 'Ignorer', action: 'ignore-word' },
        { label: 'Ajouter au dictionnaire', action: 'dictionary' },
        { label: 'Commenter', action: 'comment' }
      ]
    };
  }
  if (kind === 'selection') {
    return {
      label: 'Sur une sélection',
      items: [
        { label: 'Couper', action: 'cut' },
        { label: 'Copier', action: 'copy' },
        { label: 'Coller', action: 'paste' },
        { label: 'Commenter', action: 'comment' },
        { label: 'Suggérer une modification', action: 'suggest' },
        { label: 'Plus', submenu: [
          { label: 'Mettre en forme', submenu: [
            { label: 'Gras', action: 'format-bold' },
            { label: 'Italique', action: 'format-italic' },
            { label: 'Lien', action: 'format-link' }
          ] },
          { label: 'Surligner à revoir', action: 'review-flag' }
        ] }
      ]
    };
  }
  if (kind === 'history-version') {
    return { label: 'Version', items: ctxItems('history-version', payload) };
  }
  if (kind === 'trash-item') {
    return { label: 'Document supprimé', items: ctxItems('trash-item', payload) };
  }
  if (kind === 'selectionPlus') {
    return {
      label: 'Sélection',
      items: [
        { label: 'Couper', action: 'cut' },
        { label: 'Copier', action: 'copy' },
        { label: 'Coller', action: 'paste' },
        { label: 'Mettre en forme', submenu: formatSubmenu() },
        { label: 'Commenter', action: 'comment' },
        { label: 'Suggérer une modification', action: 'suggest' },
        { label: 'Surligner à revoir', action: 'review-flag' }
      ]
    };
  }
  // kind === 'textLong'
  return {
    label: 'Appui long sur le texte',
    items: [
      { label: 'Commenter', action: 'comment' },
      { label: 'Suggérer une modification', action: 'suggest' },
      { label: 'Copier', action: 'copy' }
    ]
  };
}

function openSheet(sheet, opts = {}) {
  closeMainMenu(); closeContextMenu(); closeSlash();
  if (opts.push) { if (state.sheet) state.sheetStack.push(state.sheet); }
  else state.sheetStack = [];
  state.sheet = sheet;
  sheetLayer.hidden = false;
  renderSheet();
}

function renderSheet() {
  const s = state.sheet;
  if (!s) { closeSheet(); return; }
  let html = '<button type="button" class="sheet-backdrop" data-sheet-close="1" aria-label="Fermer"></button><div class="sheet" role="dialog" aria-modal="true">';
  if (state.sheetStack.length) {
    const prev = state.sheetStack[state.sheetStack.length - 1];
    html += `<button type="button" class="sheet-item" data-sheet-back="1"><span>‹ Retour</span><span class="mi-shortcut">${esc(prev.label || '')}</span></button>`;
  }
  if (s.label) html += `<div class="sheet-label">${esc(s.label)}</div>`;
  if (s.header) html += `<div class="sheet-header">${esc(s.header)}</div>`;
  html += sheetItemsHtml(s.items || []) + '</div>';
  sheetLayer.innerHTML = html;
}

function closeSheet() {
  state.sheet = null;
  state.sheetStack = [];
  sheetLayer.hidden = true;
  sheetLayer.innerHTML = '';
}

sheetLayer.addEventListener('click', (e) => {
  if (e.target.closest('[data-sheet-close]')) { e.stopPropagation(); closeSheet(); return; }
  const back = e.target.closest('[data-sheet-back]');
  if (back) { e.stopPropagation(); state.sheet = state.sheetStack.pop() || null; if (state.sheet) renderSheet(); else closeSheet(); return; }
  const sub = e.target.closest('[data-sheet-sub]');
  if (sub) {
    e.stopPropagation();
    const idx = Number(sub.dataset.sheetSub);
    const it = state.sheet && state.sheet.items ? state.sheet.items[idx] : null;
    if (it && it.submenu) openSheet({ label: it.label, items: it.submenu }, { push: true });
    return;
  }
  const act = e.target.closest('[data-action]');
  if (act) {
    e.stopPropagation();
    const action = act.dataset.action, payload = parsePayload(act.dataset.payload);
    closeSheet();
    runAction(action, payload);
  }
});

/* ============================================================
   Palette Ctrl K
   ============================================================ */
function paletteItems(query) {
  const q = query.trim().toLowerCase();
  const norm = (s) => s.toLowerCase();
  const flat = [];
  const sections = [];

  const PALETTE_SC = {
    'new-doc': 'new-doc', 'save': 'save', 'new-folder': 'new-folder', 'search-replace': 'find',
    'analyse': 'analyse', 'relecture': 'relecture', 'code': 'code-view', 'zen': 'zen',
    'settings': 'settings', 'help': 'help', 'insert-link': 'link'
  };
  const cmds = COMMANDS.filter((c) => !q || norm(c.label).includes(q) || norm(c.id).includes(q));
  if (cmds.length) {
    sections.push({ title: 'Commandes', items: cmds.map((c) => ({
      kind: 'command',
      label: c.id === 'corbeille' ? 'Corbeille (' + state.trash.length + ')' : c.label,
      meta: PALETTE_SC[c.id] ? scLabel(PALETTE_SC[c.id]) : (c.meta || ''),
      action: c.action, id: c.id
    })) });
  }
  const docs = Object.values(state.docs).filter((d) => !q || norm(d.title).includes(q));
  if (docs.length) {
    sections.push({ title: 'Documents', items: docs.map((d) => ({ kind: 'doc', label: d.title, meta: d.folder ? folderLabel(d.folder) : '', docId: d.id })) });
  }
  const snips = TEXT_SNIPPETS.filter((s) => q && (norm(s.text).includes(q) || norm(s.hay).includes(q)));
  if (snips.length) {
    sections.push({ title: 'Dans le texte', items: snips.map((s) => ({ kind: 'text', label: s.text, meta: s.meta, hay: s.hay })) });
  }
  sections.forEach((sec) => sec.items.forEach((it) => flat.push(it)));
  return { sections, flat };
}

function renderPalette() {
  const { sections, flat } = paletteItems(state.palette.query);
  state.palette.items = flat;
  if (state.palette.index >= flat.length) state.palette.index = Math.max(0, flat.length - 1);
  if (!flat.length) {
    paletteResults.innerHTML = '<div class="palette-empty">Aucun résultat pour « ' + esc(state.palette.query.trim()) + ' ».</div>';
    return;
  }
  let idx = 0;
  let html = '';
  sections.forEach((sec) => {
    html += `<div class="palette-group">${esc(sec.title)}</div>`;
    sec.items.forEach((it) => {
      const i = idx++;
      const selected = i === state.palette.index;
      const meta = it.meta ? it.meta : (selected ? 'Entrée' : '');
      const main = it.kind === 'text' ? elide(it.label, 58) : it.label;
      html += `<button type="button" class="palette-row${selected ? ' selected' : ''}" role="option" aria-selected="${selected}" data-pidx="${i}"><span class="pal-main">${esc(main)}</span>${meta ? `<span class="pal-meta">${esc(meta)}</span>` : ''}</button>`;
    });
  });
  paletteResults.innerHTML = html;
  const sel = paletteResults.querySelector('.palette-row.selected');
  if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest' });
}

function elide(s, n) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function openPalette(query) {
  closeFigureInspector();
  closeMainMenu(); closeContextMenu(); closeSlash(); closeSheet(); closeSettings(); closeHelp();
  if (state.gallery) closeGallery();
  state.palette.open = true;
  state.palette.query = query || '';
  state.palette.index = 0;
  paletteLayer.hidden = false;
  paletteInput.value = state.palette.query;
  renderPalette();
  requestAnimationFrame(() => {
    paletteInput.focus();
    paletteInput.setSelectionRange(paletteInput.value.length, paletteInput.value.length);
  });
}

function closePalette() {
  state.palette.open = false;
  paletteLayer.hidden = true;
  syncBaseIfScenario(['palette']);
}

function runPaletteItem(it) {
  if (!it) return;
  closePalette();
  if (it.kind === 'command') { runAction(it.action); return; }
  if (it.kind === 'doc') { openDoc(it.docId); return; }
  if (it.kind === 'text') {
    closeAllTransient();
    showToast('Passage trouvé : ' + it.label + ' (' + it.meta + ')');
  }
}

paletteInput.addEventListener('input', () => {
  state.palette.query = paletteInput.value;
  state.palette.index = 0;
  renderPalette();
});
paletteInput.addEventListener('keydown', (e) => {
  if (!state.palette.open) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); e.stopPropagation();
    const n = state.palette.items.length;
    if (!n) return;
    state.palette.index = (state.palette.index + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
    renderPalette();
  } else if (e.key === 'Enter') {
    e.preventDefault(); e.stopPropagation();
    runPaletteItem(state.palette.items[state.palette.index]);
  } else if (e.key === 'Escape') {
    e.preventDefault(); e.stopPropagation(); closePalette();
  }
});
paletteResults.addEventListener('click', (e) => {
  const row = e.target.closest('[data-pidx]');
  if (!row) return;
  e.stopPropagation();
  runPaletteItem(state.palette.items[Number(row.dataset.pidx)]);
});
paletteLayer.addEventListener('mousedown', (e) => { if (e.target === paletteLayer) { e.preventDefault(); closePalette(); } });

/* ============================================================
   Réglages
   ============================================================ */
const SETTINGS_TITLES = {
  ecriture: 'Écriture', apparence: 'Apparence', fichiers: 'Sauvegarde',
  synchronisation: 'Connexion et synchronisation', raccourcis: 'Raccourcis', apropos: 'À propos'
};

function showSettingsTab(tab) {
  if (!SETTINGS_TITLES[tab]) tab = 'ecriture';
  if (state.scCapture) { state.scCapture = null; state.scMsg = ''; state.scMsgError = false; }
  state.settings.tab = tab;
  settingsTitle.textContent = SETTINGS_TITLES[tab];
  $$('.settings-tab').forEach((b) => b.classList.toggle('active', b.dataset.stab === tab));
  $$('.settings-pane').forEach((p) => { p.hidden = p.dataset.spanel !== tab; });
  if (tab === 'raccourcis') renderShortcutsList();
}

function openSettings(tab) {
  closeFigureInspector();
  closeMainMenu(); closeContextMenu(); closeSlash(); closeSheet(); closePalette(); closeHelp();
  if (state.gallery) closeGallery();
  state.settings.open = true;
  settingsLayer.hidden = false;
  showSettingsTab(tab || 'ecriture');
}

function closeSettings() {
  state.settings.open = false;
  state.scCapture = null;
  settingsLayer.hidden = true;
  syncBaseIfScenario(['reglages']);
}

$$('.settings-tab').forEach((b) => b.addEventListener('click', () => showSettingsTab(b.dataset.stab)));
$('#settingsClose').addEventListener('click', closeSettings);
settingsLayer.addEventListener('mousedown', (e) => { if (e.target === settingsLayer) { e.preventDefault(); closeSettings(); } });

$('#setFont').addEventListener('change', (e) => { app.style.setProperty('--editor-font', e.target.value); showToast('Police : ' + e.target.options[e.target.selectedIndex].text); });
$('#setSize').addEventListener('change', (e) => { app.style.setProperty('--editor-size', e.target.value + 'px'); showToast('Taille du texte : ' + e.target.value + ' px'); });
$('#setWidth').addEventListener('change', (e) => { app.style.setProperty('--page-width', e.target.value + 'px'); showToast('Largeur de la page : ' + e.target.options[e.target.selectedIndex].text); });
$('#setSpell').addEventListener('change', (e) => { state.spell = e.target.checked; applyChrome(); });
$('#setTypewriter').addEventListener('change', (e) => { state.typewriter = e.target.checked; applyChrome(); });
$('#setAutosave').addEventListener('change', (e) => { state.autosave = e.target.checked; updateStatus(); showToast(e.target.checked ? 'Enregistrement automatique activé' : 'Enregistrement manuel'); });
$('#setTheme').addEventListener('change', (e) => { applyTheme(e.target.value === 'dark' ? 'dark' : 'light'); });
$('#setAccent').addEventListener('change', (e) => showToast('Accent : ' + e.target.value));
$('#setDensity').addEventListener('change', (e) => showToast('Densité : ' + e.target.value));
$('#setSidecar').addEventListener('change', (e) => showToast(e.target.checked ? 'Commentaires dans le fichier .comments.json voisin' : 'Commentaires désactivés'));
$('#setExport').addEventListener('change', (e) => showToast('Export proposé : ' + e.target.value));

/* ============================================================
   Aide
   ============================================================ */
function openHelp() {
  closeFigureInspector();
  closeMainMenu(); closeContextMenu(); closeSlash(); closeSheet(); closePalette(); closeSettings();
  if (state.gallery) closeGallery();
  renderHelp();
  state.helpOpen = true;
  helpLayer.hidden = false;
  helpLayer.scrollTop = 0;
}
function closeHelp() {
  state.helpOpen = false;
  helpLayer.hidden = true;
  syncBaseIfScenario(['aide']);
}
$('#helpClose').addEventListener('click', closeHelp);

$('#real-cloud-admin').addEventListener('click', function () {
  const urlInput = document.getElementById('real-cloud-url');
  const val = urlInput ? urlInput.value : '';
  const base = String(val || 'https://arts-vivants.fr/MD-Cloud').replace(/\/+$/, '');
  window.open(base + '/admin.php', '_blank', 'noopener');
  showToast('Ouverture de la console Administration');
});

$('#about-site').addEventListener('click', function () {
  window.open('https://arts-vivants.fr/jeux/MD9/', '_blank', 'noopener');
  showToast('Ouverture du mini-site');
});

/* ============================================================
   Actions
   ============================================================ */
function setHash(scenario) {
  state.scenario = scenario;
  try { history.replaceState(null, '', '#' + scenario); } catch (_) { location.hash = scenario; }
  renderDemo();
}
function setHashIfIdle() { /* réservé : les interactions fines ne changent pas l'URL */ }

function addDoc(title, folder, html, opts = {}) {
  const id = 'doc-' + Date.now() + '-' + (++state.newDocN);
  state.docs[id] = {
    id, title, folder: folder || null, favorite: false, hidden: false, toc: [], html: html || '<p><br></p>'
  };
  if (folder && state.folders[folder]) { state.folders[folder].docs.push(id); state.folderOpen[folder] = true; }
  return id;
}

function newDoc(folder) {
  if (state.historyMode) leaveHistoryModeForOther();
  if (state.trashMode) leaveTrashModeForOther();
  const id = addDoc('Sans titre', folder || null, '<p><br></p>');
  state.docId = id;
  state.scenario = 'base';
  state.view = 'text';
  state.panel = null;
  state.markLoup = false; state.reviewMarks = false;
  state.drawerOpen = false;
  state.sidebarAutoHidden = false;
  state.sidebarHidden = state.size === 'small';
  state.conn = 'sync';
  closeAllTransient();
  renderAll();
  setHash('base');
  setTimeout(() => {
    docBody.focus({ preventScroll: true });
    const p = docBody.querySelector('p') || docBody;
    setCaretAtEnd(p);
  }, 30);
  showToast(folder ? 'Nouveau document dans « ' + folderLabel(folder) + ' »' : 'Nouveau document');
}

function newFolder() {
  const base = 'Nouveau dossier';
  let name = base, n = 2;
  while (Object.values(state.folders).some((f) => f.name === name)) name = base + ' ' + (n++);
  const id = 'folder-' + Date.now() + '-' + (++state.newDocN);
  state.folders[id] = { name, docs: [] };
  state.folderOpen[id] = true;
  renderSidebar();
  showToast('Dossier créé : ' + name);
}

function renameDoc(docId) {
  const d = state.docs[docId];
  if (!d) return;
  const next = window.prompt('Renommer le document', d.title);
  if (next === null) return;
  const t = next.trim();
  if (!t) return;
  d.title = t;
  if (docId === state.docId) { titleEl.textContent = t; }
  renderSidebar(); renderPanelContent(); updateStatus();
  showToast('Document renommé');
}

function renameFolder(folderId) {
  const f = state.folders[folderId];
  if (!f) return;
  const next = window.prompt('Renommer le dossier', f.name);
  if (next === null) return;
  const t = next.trim();
  if (!t) return;
  f.name = t;
  renderSidebar();
  showToast('Dossier renommé');
}

function duplicateDoc(docId) {
  const d = state.docs[docId];
  if (!d) return;
  const id = addDoc(d.title + ' (copie)', d.folder, d.html);
  state.docs[id].toc = clone(d.toc || []);
  renderSidebar();
  showToast('Document dupliqué');
}

function moveDoc(docId, targetFolder) {
  const d = state.docs[docId];
  if (!d) return;
  const old = d.folder;
  if (old && state.folders[old]) state.folders[old].docs = state.folders[old].docs.filter((id) => id !== docId);
  d.folder = targetFolder || null;
  d.hidden = false;
  if (d.folder && state.folders[d.folder]) {
    if (!state.folders[d.folder].docs.includes(docId)) state.folders[d.folder].docs.push(docId);
    state.folderOpen[d.folder] = true;
  }
  renderSidebar();
  showToast('Déplacé vers « ' + folderLabel(d.folder) + ' »');
}

function favoriteDoc(docId) {
  const d = state.docs[docId];
  if (!d) return;
  d.favorite = !d.favorite;
  renderSidebar();
  showToast(d.favorite ? 'Ajouté aux favoris' : 'Retiré des favoris');
}

function trashDoc(docId) {
  const d = state.docs[docId];
  if (!d) return;
  state.trash.unshift({
    id: d.id, title: d.title, folder: d.folder || null, deletedAt: 'à l’instant',
    toc: clone(d.toc || []), html: d.html || '<p><br></p>', history: clone(d.history || [])
  });
  if (d.folder && state.folders[d.folder]) state.folders[d.folder].docs = state.folders[d.folder].docs.filter((id) => id !== docId);
  delete state.docs[docId];
  if (state.docId === docId) {
    const next = Object.values(state.docs).find((x) => !x.hidden) || Object.values(state.docs)[0];
    if (next) { state.docId = next.id; state.view = 'text'; state.panel = null; state.markLoup = false; state.reviewMarks = false; state.scenario = 'base'; }
  }
  renderAll();
  showToast('« ' + d.title + ' » mise à la corbeille');
}

function deleteFolder(folderId) {
  const f = state.folders[folderId];
  if (!f) return;
  f.docs.forEach((id) => { if (state.docs[id]) { state.docs[id].folder = null; state.docs[id].hidden = false; } });
  delete state.folders[folderId];
  delete state.folderOpen[folderId];
  renderSidebar();
  showToast('Dossier « ' + f.name + ' » supprimé — documents déplacés dans « Sans dossier »');
}

function tocMove(heading, dir, anchor) {
  const d = state.docs[state.docId];
  if (!d || !d.toc) return;
  const i = d.toc.findIndex(function (t) { const e = tocEntry(t); return anchor ? e.anchor === anchor : e.text === heading; });
  const j = i + (dir === 'up' ? -1 : 1);
  if (i < 0 || j < 0 || j >= d.toc.length) return;
  [d.toc[i], d.toc[j]] = [d.toc[j], d.toc[i]];
  renderSidebar(); renderPanelContent();
  showToast('Section ' + (dir === 'up' ? 'montée' : 'descendue'));
}

function correctReview() {
  state.reviewFixed = true;
  closeContextMenu(); closeSheet();
  renderDoc(); renderPanelContent(); updateStatus();
  showToast('Correction appliquée : « allumées »');
}

function downloadMd(docId) {
  const d = state.docs[docId || state.docId];
  const title = (d && d.title) || titleEl.textContent || 'document';
  const md = (docId || docId === '' ? null : null) || htmlToMarkdown(title, docBody);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = title.replace(/[\\/:*?"<>|]+/g, '_') + '.md';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast('Export Markdown : ' + a.download);
}

function importFile() {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.md,.markdown,.txt,text/markdown,text/plain';
  input.addEventListener('change', () => {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseMarkdown(String(reader.result || ''));
      const id = addDoc(parsed.title, null, parsed.html);
      state.docId = id; state.view = 'text'; state.panel = null; state.scenario = 'base';
      renderAll(); setHash('base');
      showToast('Importé : ' + file.name);
    };
    reader.readAsText(file, 'utf-8');
  });
  input.click();
}

function copySelection() {
  const txt = window.getSelection ? window.getSelection().toString() : '';
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt || 'Le vieux loup').then(() => showToast(txt ? 'Sélection copiée' : 'Texte copié')).catch(() => showToast('Copie simulée'));
  } else showToast(txt ? 'Sélection copiée' : 'Copie simulée');
}

function replaceCurrentWord(replacement) {
  const value = String(replacement || '').trim();
  if (!value) return;
  const range = state.savedRange;
  if (range && docBody.contains(range.commonAncestorContainer)) {
    try {
      range.deleteContents();
      const node = document.createTextNode(value);
      range.insertNode(node);
      if (node.parentNode && node.parentNode.normalize) node.parentNode.normalize();
      state.savedRange = null;
      persistDoc();
      updateStatus();
      showToast('Synonyme applique : ' + value);
      return;
    } catch (e) { /* repli */ }
  }
  showToast('Selectionnez d’abord un mot');
}
function runAction(action, payload = {}) {
  if (action === 'review-flag') { closeContextMenu(); closeSheet(); addReviewFlagFromSelection(); return; }
  switch (action) {
    case 'new-doc': newDoc(null); break;
    case 'new-doc-in-folder': newDoc(payload.folderId || null); break;
    case 'new-folder': newFolder(); break;
    case 'new-subfolder': newFolder(payload.folderId || null); break;
    case 'open-doc': openDoc(payload.docId || state.docId); break;
    case 'rename-doc': renameDoc(payload.docId || state.docId); break;
    case 'duplicate-doc': duplicateDoc(payload.docId || state.docId); break;
    case 'move-doc': moveDoc(payload.docId, payload.folder); break;
    case 'favorite-doc': favoriteDoc(payload.docId || state.docId); break;
    case 'trash-doc': trashDoc(payload.docId || state.docId); break;
    case 'rename-folder': renameFolder(payload.folderId); break;
    case 'delete-folder': deleteFolder(payload.folderId); break;
    case 'move-folder': moveFolder(payload.folderId, payload.target); break;
    case 'collapse-all': Object.keys(state.folderOpen).forEach((k) => { state.folderOpen[k] = false; }); renderSidebar(); showToast('Dossiers repliés'); break;
    case 'sort-title':
      Object.keys(state.folders).forEach((fid) => {
        state.folders[fid].docs.sort((a, b) => ((state.docs[a] && state.docs[a].title || '').localeCompare(state.docs[b] && state.docs[b].title || '', 'fr')));
      });
      renderSidebar(); showToast('Trié par nom'); break;
    case 'sort-date': case 'sort-open': showToast('Tri ' + (action === 'sort-date' ? 'par date' : 'par dernière ouverture') + ' — maquette'); break;
    case 'open-trash': case 'trash': openTrash(); break;
    case 'history': openHistorySidebar(); break;
    case 'history-restore':
      if (payload.versionId) { state.historySelected = payload.versionId; restoreHistoryVersion(payload.versionId); }
      break;
    case 'history-annotate':
      if (payload.versionId) annotateHistoryVersion(payload.versionId);
      break;
    case 'history-delete':
      if (payload.versionId) deleteHistoryVersion(payload.versionId);
      break;
    case 'trash-restore':
      if (payload.trashId) restoreTrashItem(payload.trashId);
      break;
    case 'trash-purge':
      if (payload.trashId) purgeTrashItem(payload.trashId);
      break;
    case 'open-history-doc': {
      const id = payload.docId || state.docId;
      if (state.docs[id] && id !== state.docId) openDoc(id);
      openHistorySidebar();
      break;
    }
    case 'save': flushRealSave().then(function(){ showToast('Enregistré en local'); }).catch(function(){}); break;
    case 'import': openImportDialog(); break;
    case 'export': closeAllTransient(); openExportDialog(payload || {}); break;
    case 'export-txt': exportSelection({ docId: payload.docId, folderId: payload.folderId, format: 'txt', includeImages: false }); break;
    case 'export-json': exportSelection({ docId: payload.docId, folderId: payload.folderId, format: 'json', includeImages: true }); break;
    case 'export-md': exportRealDoc(payload.docId, payload.folderId, 'md'); break;
    case 'export-docx': exportRealDoc(payload.docId, payload.folderId, 'docx'); break;
    case 'export-html': exportRealDoc(payload.docId, payload.folderId, 'html'); break;
    case 'export-odt': exportRealDoc(payload.docId, payload.folderId, 'odt'); break;
    case 'export-rtf': exportRealDoc(payload.docId, payload.folderId, 'rtf'); break;
    case 'export-pdf': exportRealDoc(payload.docId, payload.folderId, 'pdf'); break;
    case 'export-tex': exportRealDoc(payload.docId, payload.folderId, 'tex'); break;
    case 'export-epub': exportRealDoc(payload.docId, payload.folderId, 'epub'); break;
    case 'search-replace': openSearchPanel('replace'); break;
    case 'panel-analyse': openPanel('analyse'); setHashIfIdle(); break;
    case 'panel-relecture': openPanel('relecture'); break;
    case 'zen': toggleZen(); break;
    case 'settings': openSettings('ecriture'); break;
    case 'theme-light':
      state.realTheme = 'light';
      storage.setSetting('ui_theme', 'light').catch(function () {});
      applyTheme('light', { silent: true });
      showToast('Mode clair'); break;
    case 'theme-dark':
      state.realTheme = 'dark';
      storage.setSetting('ui_theme', 'dark').catch(function () {});
      applyTheme('dark', { silent: true });
      showToast('Mode sombre'); break;
    case 'toggle-auto-retract':
      state.autoRetract = state.autoRetract === false;
      storage.setSetting('ui_auto_retract', String(state.autoRetract)).catch(function () {});
      showToast(state.autoRetract ? 'Rétractation automatique activée' : 'Rétractation automatique désactivée'); break;
    case 'sync': openSettings('synchronisation'); break;
    case 'devices': openSettings('synchronisation'); break;
    case 'help': openHelp(); break;
    case 'panel-dictionnaire': openPanel('dictionnaire'); break;
    case 'toggle-sidecar-comments':
      state.realSidecar = !state.realSidecar;
      { const el = document.getElementById('setSidecar'); if (el) el.checked = state.realSidecar; }
      storage.setSetting('sidecarComments', String(state.realSidecar)).catch(function () {});
      showToast(state.realSidecar ? 'Commentaires à côté du .md activés' : 'Commentaires à côté du .md désactivés');
      break;
    case 'toggle-sidecar-images':
      state.realSidecarImages = state.realSidecarImages === false;
      { const el = document.getElementById('setSidecarImages'); if (el) el.checked = state.realSidecarImages; }
      storage.setSetting('sidecarImages', String(state.realSidecarImages)).catch(function () {});
      showToast(state.realSidecarImages ? 'Images à côté du .md activées' : 'Images à côté du .md désactivées');
      break;
    case 'toggle-typewriter':
      state.typewriter = !state.typewriter;
      applyChrome();
      { const el = document.getElementById('setTypewriter'); if (el) el.checked = state.typewriter; }
      storage.setSetting('ui_recenterCursor', String(state.typewriter)).catch(function () {});
      showToast(state.typewriter ? 'Mode machine à écrire activé' : 'Mode machine à écrire désactivé');
      break;
    case 'toggle-autosave':
      state.autosave = !state.autosave;
      { const el = document.getElementById('setAutosave'); if (el) el.checked = state.autosave; }
      storage.setSetting('ui_autosave', String(state.autosave)).catch(function () {});
      updateStatus();
      showToast(state.autosave ? 'Enregistrement automatique activé' : 'Enregistrement automatique désactivé');
      break;
    case 'pref-interligne': case 'pref-police': case 'pref-taille': case 'pref-largeur': case 'pref-colonne':
      openSettings('ecriture'); break;
    case 'pref-theme': openSettings('apparence'); break;
    case 'pref-fichiers': openSettings('fichiers'); break;
    case 'data-export': { const b = document.getElementById('real-export-all'); if (b) b.click(); break; }
    case 'data-restore': { const b = document.getElementById('real-import-all'); if (b) b.click(); break; }
    case 'pref-raccourcis': case 'pref-raccourcis-header': case 'pref-logo-links':
      openSettings('raccourcis'); break;
    case 'pref-sync': openSettings('synchronisation'); break;
    case 'conn-recevoir': { const b = document.getElementById('real-cloud-request'); if (b) b.click(); showToast('Recevoir un lien'); break; }
    case 'conn-connect': { const b = document.getElementById('real-cloud-connect'); if (b) b.click(); break; }
    case 'conn-disconnect': { const b = document.getElementById('real-cloud-disconnect'); if (b) b.click(); break; }
    case 'conn-sync': { const b = document.getElementById('real-cloud-sync'); if (b) b.click(); break; }
    case 'conn-devices': { const b = document.getElementById('real-cloud-devices'); if (b) b.click(); break; }
    case 'link-mini-site': window.open('https://arts-vivants.fr/jeux/MD9/', '_blank', 'noopener'); break;
    case 'pref-apropos': openSettings('apropos'); break;
    case 'toc-goto': gotoHeading(payload.heading || '', payload.anchor || ''); break;
    case 'toc-up': tocMove(payload.heading, 'up', payload.anchor || ''); break;
    case 'toc-down': tocMove(payload.heading, 'down', payload.anchor || ''); break;
    case 'toc-level': showToast('« ' + (payload.heading || '') + ' » passé en titre ' + (payload.level || 2)); break;
    case 'copy-link': {
      const h = payload.heading || '';
      const target = payload.anchor ? '#ancre-' + payload.anchor : '# ' + h;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(target).catch(() => {});
      showToast('Lien du titre copié : « ' + h + ' »'); break;
    }
    case 'correct': correctReview(); break;
    case 'ignore-word': closeContextMenu(); closeSheet(); showToast('Signalement ignoré'); break;
    case 'dictionary': closeContextMenu(); closeSheet(); showToast('« allumées » ajouté au dictionnaire'); break;
     case 'dictionary-word': closeContextMenu(); closeSheet(); openDictionaryWord(payload.word || ''); break;
     case 'replace-word': closeContextMenu(); closeSheet(); replaceCurrentWord(payload.replacement || ''); break;
    case 'comment':
      closeContextMenu(); closeSheet();
      promptRealComment('comment'); break;
    case 'review-link': openRealReviewLinkDialog(payload.docId || state.docId); break;
    case 'suggest': closeContextMenu(); closeSheet(); promptRealComment('suggest'); break;
    case 'review-flag': closeContextMenu(); closeSheet(); showToast('Passage surligné à revoir'); break;
    case 'cut': closeContextMenu(); closeSheet(); showToast('Couper — utiliser Ctrl X dans le texte'); break;
    case 'copy': closeContextMenu(); closeSheet(); copySelection(); break;
    case 'paste': closeContextMenu(); closeSheet(); showToast('Coller — utiliser Ctrl V dans le texte'); break;
    case 'format-bold': closeContextMenu(); closeSheet(); try { document.execCommand('bold'); } catch (_) {} updateStatus(); break;
    case 'format-italic': closeContextMenu(); closeSheet(); try { document.execCommand('italic'); } catch (_) {} updateStatus(); break;
    case 'format-link':
      openLinkDialog({});
      break;
    case 'format-h1': closeContextMenu(); closeSheet(); formatBlock('h1', 'Titre 1'); break;
    case 'format-h2': closeContextMenu(); closeSheet(); formatBlock('h2', 'Titre 2'); break;
    case 'format-h3': closeContextMenu(); closeSheet(); formatBlock('h3', 'Titre 3'); break;
    case 'open-library':
      closeAllTransient();
      state.insertTarget = null; state.savedRange = null;
      openLibrary({ mode: 'insert', type: 'image' });
      break;
    case 'open-link':
      closeAllTransient();
      state.insertTarget = null; state.savedRange = null;
      openLinkDialog({});
      break;
    case 'lib-insert':
      state.library.selectedId = payload.itemId || state.library.selectedId;
      confirmLibrary();
      break;
    case 'lib-rename-item': renameLibItem(payload.itemId); break;
    case 'lib-delete-item': {
      const it = libItem(payload.itemId);
      if (!it) break;
      state.libItems = state.libItems.filter((x) => x.id !== it.id);
      if (state.library.selectedId === it.id) state.library.selectedId = null;
      renderLibrary();
      showToast('« ' + it.name + ' » supprimé de la bibliothèque');
      break;
    }
    case 'lib-duplicate-item': {
      const it = libItem(payload.itemId);
      if (!it) break;
      const copy = clone(it);
      copy.id = 'lib-' + Date.now() + '-' + (++state.newLibN);
      copy.name = it.name + ' (copie)';
      state.libItems.push(copy);
      state.library.selectedId = copy.id;
      renderLibrary();
      showToast('Média dupliqué');
      break;
    }
    case 'lib-move-item': {
      const it = libItem(payload.itemId);
      if (!it) break;
      const target = payload.folder || null;
      it.folder = target && state.libFolders[target] ? target : null;
      if (state.library.folder !== 'all' && state.library.folder !== 'none' && state.library.folder !== it.folder) state.library.selectedId = null;
      renderLibrary();
      showToast('Déplacé vers « ' + libFolderName(it.folder) + ' »');
      break;
    }
    case 'lib-new-folder': newLibFolder(payload.folderId || null); break;
    case 'lib-rename-folder': renameLibFolder(payload.folderId); break;
    case 'lib-delete-folder': {
      const fid = payload.folderId;
      const f = state.libFolders[fid];
      if (!f) break;
      state.libItems.forEach((it) => { if (it.folder === fid) it.folder = null; });
      delete state.libFolders[fid];
      if (state.library.folder === fid) state.library.folder = 'all';
      state.library.selectedId = null;
      renderLibrary();
      showToast('Dossier « ' + f.name + ' » supprimé — médias déplacés dans « Sans dossier »');
      break;
    }
    case 'lib-import': libFile.click(); break;
    default: showToast('Action : ' + action);
  }
}

/* ============================================================
   Éditeur : sélection, menu contextuel, appui long
   ============================================================ */
function focusEditor() {
  const target = state.view === 'code' ? codeView : docBody;
  target.focus({ preventScroll: true });
}

function setCaretAtEnd(el) {
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

let lastLongPressAt = 0;
let ghostClick = false;
document.addEventListener('pointerdown', () => { ghostClick = false; }, true);
document.addEventListener('click', (e) => {
  if (!ghostClick) return;
  ghostClick = false;
  e.preventDefault();
  e.stopPropagation();
}, true);
document.addEventListener('contextmenu', (e) => {
  if (Date.now() - lastLongPressAt < 1200) { e.preventDefault(); e.stopPropagation(); }
}, true);

function wordInfoAtPoint(clientX, clientY) {
  let range = null;
  if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(clientX, clientY);
  else if (document.caretPositionFromPoint) { const pos = document.caretPositionFromPoint(clientX, clientY); if (pos && pos.offsetNode) { range = document.createRange(); range.setStart(pos.offsetNode, pos.offset); } }
  if (!range) return null;
  const node = range.startContainer;
  if (!node || node.nodeType !== 3 || !docBody.contains(node)) return null;
  if (node.parentElement && node.parentElement.closest('.doc-figure,.doc-attachment')) return null;
  const info = wordAtTextOffset(node.nodeValue || '', range.startOffset);
  if (!info) return null;
  const r = document.createRange();
  r.setStart(node, info.start);
  r.setEnd(node, info.end);
  return { word: info.word, range: r };
}
function synonymsSubmenu(word) {
  if (!synonymsData) { ensureSynonyms(); return [{ note: 'Chargement des synonymes…' }]; }
  const syns = dictionarySynonyms(synonymsData, word);
  if (!syns.length) return [{ note: 'Aucun synonyme connu' }];
  return syns.map(function (s) { return { label: s, action: 'replace-word', payload: { replacement: s } }; });
}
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

function openWordContext(target, x, y) {
  const word = target.dataset.word || target.textContent || 'allumées';
  if (state.size === 'small') { openSheet(sheetForContext('word', { word })); return; }
  openContextMenu('word', x, y, { word });
}

docBody.addEventListener('contextmenu', async (e) => {
  e.preventDefault();
  const fig = e.target.closest('.doc-figure');
  if (fig) { selectFigure(fig, true); return; }
  const att = e.target.closest('.doc-attachment');
  if (att) {
    const nm = att.querySelector('.att-info strong');
    showToast('Fichier : ' + (nm ? nm.textContent : ''));
    return;
  }
  const sm = e.target.closest('.spell-mark');
  if (sm) {
    state.savedRange = null;
    const review = state.scenario === 'relecture' || state.reviewMarks;
    const rect = sm.getBoundingClientRect();
    if (review) openContextMenu('wordReview', rect.left - 40, rect.bottom + 22, { word: sm.dataset.word || sm.textContent });
    else openContextMenu('word', e.clientX, e.clientY, { word: sm.dataset.word || sm.textContent });
    return;
  }
  // Mémorise la sélection ou la position du curseur pour les commandes « Mettre en forme »
  state.savedRange = null;
  const sel = window.getSelection();
  if (sel && sel.rangeCount) {
    const r = sel.getRangeAt(0);
    if (docBody.contains(r.commonAncestorContainer)) state.savedRange = r.cloneRange();
  }
  const hasSel = sel && !sel.isCollapsed && sel.toString().trim().length > 0;
     if (!hasSel) {
     const wi = wordInfoAtPoint(e.clientX, e.clientY);
     if (wi && wi.word) {
       state.savedRange = wi.range.cloneRange();
       await ensureSynonyms();
       if (state.size === 'small') { openSheet(sheetForContext('word', { word: wi.word })); return; }
       openContextMenu('wordPlain', e.clientX, e.clientY, { word: wi.word });
       return;
     }
   }
   openContextMenu('selection', e.clientX, e.clientY, { text: hasSel ? sel.toString().trim() : '' });
});

docBody.addEventListener('dblclick', (e) => {
  if (e.target.closest('.doc-figure,.doc-attachment,a')) return;
  const wi = wordInfoAtPoint(e.clientX, e.clientY);
  if (!wi || !wi.word) return;
  openDictionaryWord(wi.word);
});
docBody.addEventListener('click', (e) => {
  const fig = e.target.closest('.doc-figure');
  if (fig) { e.preventDefault(); selectFigure(fig, true); return; }
  const att = e.target.closest('.doc-attachment');
  if (att) {
    const nm = att.querySelector('.att-info strong');
    e.preventDefault();
    showToast('Fichier : ' + (nm ? nm.textContent : '') + ' — ouverture simulée');
    return;
  }
  const link = e.target.closest('a');
  if (link) {
    const href = link.getAttribute('href') || '';
    if (href.indexOf('#ancre-') === 0) {
      e.preventDefault();
      if (gotoHeadingByAnchor(href.slice(7))) return;
    }
    e.preventDefault();
    showToast('Lien : ' + link.textContent + ' → ' + href);
    return;
  }
  const sm = e.target.closest('.spell-mark');
  if (!sm) return;
  const sel = window.getSelection();
  if (sel && !sel.isCollapsed) return;
  const review = state.scenario === 'relecture' || state.reviewMarks;
  if (state.size === 'small') openSheet(sheetForContext(review ? 'wordReview' : 'word', { word: sm.dataset.word || sm.textContent }));
  else if (review) {
    const rect = sm.getBoundingClientRect();
    openContextMenu('wordReview', rect.left - 40, rect.bottom + 22, { word: sm.dataset.word || sm.textContent });
  }
});

let editorHoldSel = null;
let editorHoldDragging = false;
function touchCaretAt(x, y) {
  if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y);
  if (document.caretPositionFromPoint) {
    const p = document.caretPositionFromPoint(x, y);
    if (p && p.offsetNode) { const r = document.createRange(); r.setStart(p.offsetNode, p.offset); r.collapse(true); return r; }
  }
  return null;
}
function docBodyHoldStart(target, x, y) {
  editorHoldSel = null;
  editorHoldDragging = false;
  if (target.closest('.spell-mark,.doc-figure,.doc-attachment,a')) return;
  const wi = wordInfoAtPoint(x, y);
  if (!wi || !wi.word) return;
  const sel = window.getSelection();
  if (!sel) return;
  try { sel.setBaseAndExtent(wi.range.startContainer, wi.range.startOffset, wi.range.endContainer, wi.range.endOffset); } catch (e) { return; }
  state.savedRange = wi.range.cloneRange();
  editorHoldSel = wi.range.cloneRange();
}
function docBodyHoldDrag() {
  if (!editorHoldSel) return false;
  editorHoldDragging = true;
  return true;
}
function docBodyHoldMove(x, y) {
  if (!editorHoldSel) return;
  const cr = touchCaretAt(x, y);
  if (!cr) return;
  const node = cr.startContainer;
  const host = node && node.nodeType === 3 ? node.parentElement : node;
  if (!host || !docBody.contains(host)) return;
  const sel = window.getSelection();
  if (!sel) return;
  try {
    if (editorHoldSel.comparePoint(node, cr.startOffset) >= 0) {
      sel.setBaseAndExtent(editorHoldSel.startContainer, editorHoldSel.startOffset, node, cr.startOffset);
    } else {
      sel.setBaseAndExtent(editorHoldSel.endContainer, editorHoldSel.endOffset, node, cr.startOffset);
    }
  } catch (e) { /* ignore */ }
}
function docBodyHoldEnd(x, y) {
  editorHoldDragging = false;
  editorHoldSel = null;
  lastLongPressAt = Date.now();
  ghostClick = true;
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return;
  const r = sel.getRangeAt(0);
  if (!docBody.contains(r.commonAncestorContainer)) return;
  state.savedRange = r.cloneRange();
  openContextMenu('selection', x, y, { text: sel.toString().trim() }, { touch: true });
}
docBody.addEventListener('touchmove', (e) => {
  if (editorHoldDragging && e.cancelable) e.preventDefault();
}, { passive: false });

// Appui long = clic droit : même menu complet, affiché près du doigt
attachLongPress(docBody, (target, x, y) => {
  const sm = target.closest('.spell-mark');
  if (sm) {
    state.savedRange = null;
    const word = sm.dataset.word || sm.textContent;
    const review = state.scenario === 'relecture' || state.reviewMarks;
    if (review) {
      const rect = sm.getBoundingClientRect();
      openContextMenu('wordReview', rect.left - 40, rect.bottom + 22, { word }, { touch: true });
    } else openContextMenu('word', x, y, { word }, { touch: true });
    return;
  }
  const fig = target.closest('.doc-figure');
  if (fig) { selectFigure(fig, true); return; }
  const att = target.closest('.doc-attachment');
  if (att) {
    const nm = att.querySelector('.att-info strong');
    showToast('Fichier : ' + (nm ? nm.textContent : ''));
    return;
  }
  state.savedRange = null;
  const sel = window.getSelection();
  if (sel && sel.rangeCount) {
    const r = sel.getRangeAt(0);
    if (docBody.contains(r.commonAncestorContainer)) state.savedRange = r.cloneRange();
  }
  const hasSel = sel && !sel.isCollapsed && sel.toString().trim().length > 0;
  openContextMenu('selection', x, y, { text: hasSel ? sel.toString().trim() : '' }, { touch: true });
}, {
  anyTouch: true,
  hold: true,
  onHold: docBodyHoldStart,
  onHoldDrag: docBodyHoldDrag,
  onHoldMove: docBodyHoldMove,
  onHoldEnd: docBodyHoldEnd
});

attachLongPress(titleEl, (target, x, y) => openContextMenu('selection', x, y, { text: titleEl.textContent || '' }, { touch: true }), { anyTouch: true });

/* ---------- Barre d'actions mobile ---------- */
function updateActionBar() {
  const show = state.size === 'small' && (state.forceActionBar || state.actionBar);
  mobileActionBar.hidden = !show;
  app.classList.toggle('has-actionbar', show);
}

function hideActionBar(clear) {
  state.forceActionBar = false;
  state.actionBar = false;
  if (clear) { const s = window.getSelection(); if (s) s.removeAllRanges(); }
  updateActionBar();
}

mobileActionBar.addEventListener('click', (e) => {
  const b = e.target.closest('[data-mact]');
  if (!b) return;
  const act = b.dataset.mact;
  if (act === 'cancel') { hideActionBar(true); showToast('Sélection annulée'); }
  else if (act === 'comment') { hideActionBar(false); openPanel('relecture'); }
  else if (act === 'more') { openSheet(sheetForContext('selectionPlus')); }
});

document.addEventListener('selectionchange', () => {
  if (state.size !== 'small') return;
  if (state.forceActionBar) return;
  const sel = window.getSelection();
  let inBody = false;
  if (sel && sel.rangeCount && !sel.isCollapsed) {
    let n = sel.anchorNode;
    const el = n && n.nodeType === 3 ? n.parentElement : n;
    inBody = !!(el && docBody.contains(el) && String(sel.toString()).trim().length > 0);
  }
  if (inBody !== state.actionBar) { state.actionBar = inBody; updateActionBar(); }
});

/* ============================================================
   Zen
   ============================================================ */
function toggleZen() {
  state.zen = !state.zen;
  if (state.zen) { closeMainMenu(); closeContextMenu(); closeSlash(); closeSheet(); state.panel = null; state.drawerOpen = false; }
  applyChrome();
  renderDoc();
  showToast(state.zen ? 'Mode zen — Échap pour quitter' : 'Mode zen quitté');
}

/* ============================================================
   Galeries (hors application)
   ============================================================ */
function openGallery(kind) {
  closeAllTransient();
  state.gallery = kind;
  rightsGallery.hidden = kind !== 'rights';
  tactileGallery.hidden = kind !== 'tactile';
  document.body.classList.remove('preview-mode');
  if (kind === 'rights') renderRightsGallery();
  if (kind === 'tactile') renderTactileGallery();
}

function closeGallery() {
  state.gallery = null;
  rightsGallery.hidden = true;
  tactileGallery.hidden = true;
  if (state.scenario === 'clic-droits' || state.scenario === 'tactile') {
    state.scenario = 'base';
    applySize(); renderAll(); setHash('base');
  }
}

function renderRightsGallery() {
  const cells = [
    ['Sur un document', 'document', { docId: 'vieux-loup' }],
    ['Sur un dossier', 'folder', { folderId: 'recits' }],
    ['Dans le vide de la liste', 'empty', {}],
    ['Sur un titre du sommaire', 'toc', { heading: 'La meute' }],
    ['Sur un mot souligné', 'word', { word: 'allumée' }],
    ['Sur une sélection', 'selection', {}]
  ];
  rightsGrid.innerHTML = cells.map(([label, kind, payload]) =>
    `<div class="rights-cell"><div class="cell-label">${esc(label)}</div><div class="menu" role="menu">${menuItemsHtml(ctxItems(kind, payload))}</div></div>`
  ).join('');
}

function renderTactileGallery() {
  const card = (kicker, quote, sheetHtml) =>
    `<div class="touch-card"><div class="touch-top"><div class="touch-kicker">${esc(kicker)}</div><div><span class="touch-quote">${esc(quote)}</span></div></div><div class="touch-items">${sheetHtml}</div></div>`;
  const item = (label, arrow) => `<button type="button" class="sheet-item" data-gallery="${esc(label)}"><span>${esc(label)}</span>${arrow ? `<span class="mi-arrow">${ARROW}</span>` : ''}</button>`;
  const c1 = card('Appui long sur un document', 'Le vieux loup',
    item('Ouvrir', false) + item('Renommer', false) + item('Déplacer vers', true) + item('Plus', true) + item('Mettre à la corbeille', false));
  const c2 = card('Toucher un mot souligné', 'allumée',
    `<div class="sheet-header">allumées</div>` + item('Ignorer', false) + item('Ajouter au dictionnaire', false) + item('Commenter', false));
  const c3 = card('Appui long sur le texte', 'Il pensait à sa meute.',
    item('Couper', false) + item('Copier', false) + item('Coller', false) + item('Commenter', false) + item('Suggérer une modification', false) + item('Plus', true));
  tactileCards.innerHTML = c1 + c2 + c3;
}

$$('[data-close-gallery]').forEach((b) => b.addEventListener('click', closeGallery));
[rightsGallery, tactileGallery].forEach((g) => g.addEventListener('click', (e) => {
  const leaf = e.target.closest('[data-action]');
  if (leaf) {
    e.preventDefault(); e.stopPropagation();
    const label = leaf.querySelector('.mi-text') ? leaf.querySelector('.mi-text').textContent : '';
    showToast('« ' + label + ' » — action de la maquette');
    return;
  }
  const parent = e.target.closest('.menu-item-wrap > .menu-item');
  if (parent) { e.preventDefault(); e.stopPropagation(); return; }
  const gb = e.target.closest('[data-gallery]');
  if (gb) { e.stopPropagation(); showToast('« ' + gb.dataset.gallery + ' » — action de la maquette'); }
}));

/* ============================================================
   Bibliothèque : images, fichiers, dossiers
   ============================================================ */
const LIB_ICO = {
  image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.4"/><path d="M4 16.5l4.5-4 3.5 3 2.8-2.4L20 17"/></svg>',
  file: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h7l4 4V20a1 1 0 01-1 1H7a1 1 0 01-1-1V4.5a1 1 0 011-1z"/><path d="M14 3.5V8h4M9 12h6M9 15.5h6"/></svg>',
  all: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.4"/><rect x="13" y="4" width="7" height="7" rx="1.4"/><rect x="4" y="13" width="7" height="7" rx="1.4"/><rect x="13" y="13" width="7" height="7" rx="1.4"/></svg>',
  folder: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7a1.5 1.5 0 011.5-1.5h4.2l2 2.2H19A1.5 1.5 0 0120.5 9v8.5A1.5 1.5 0 0119 19H5a1.5 1.5 0 01-1.5-1.5z"/></svg>'
};

function libFolderName(fid) {
  return fid && state.libFolders[fid] ? state.libFolders[fid].name : 'Sans dossier';
}

function libItem(id) {
  return state.libItems.find((i) => i.id === id) || null;
}

function libMeta(it) {
  if (it.type === 'image') {
    return (it.w && it.h ? it.w + ' × ' + it.h + ' · ' : '') + fmtBytes(it.bytes);
  }
  return (it.ext || 'FICHIER') + ' · ' + fmtBytes(it.bytes);
}

function libFilteredItems() {
  const { type, folder, query } = state.library;
  const q = (query || '').trim().toLowerCase();
  return state.libItems.filter((it) => {
    if (type !== 'all' && it.type !== type) return false;
    if (folder === 'none') { if (it.folder) return false; }
    else if (folder !== 'all' && it.folder !== folder) return false;
    if (q && !it.name.toLowerCase().includes(q)) return false;
    return true;
  });
}

function libCardHtml(it) {
  const selected = state.library.selectedId === it.id;
  const thumb = it.type === 'image'
    ? `<div class="lib-thumb"><img src="${esc(it.src || '')}" alt=""></div>`
    : `<div class="lib-thumb"><span class="lib-file-ico" data-ext="${esc(it.ext || '')}">${esc(it.ext || 'FICHIER')}</span></div>`;
  return `<button type="button" class="lib-card-item${selected ? ' selected' : ''}" data-lib-id="${esc(it.id)}" title="${esc(it.name)}">${thumb}<span class="lib-card-name">${esc(it.name)}</span><span class="lib-card-meta">${esc(libMeta(it))}</span></button>`;
}

function renderLibNav() {
  const lib = state.library;
  const imgCount = state.libItems.filter((i) => i.type === 'image').length;
  const fileCount = state.libItems.filter((i) => i.type === 'file').length;
  const noneCount = state.libItems.filter((i) => !i.folder).length;
  let h = '<div class="lib-nav-label">Type</div>';
  h += `<button type="button" class="lib-nav-row${lib.type === 'image' && lib.folder === 'all' ? ' active' : ''}" data-lib-type="image">${LIB_ICO.image}Images<span class="count">${imgCount}</span></button>`;
  h += `<button type="button" class="lib-nav-row${lib.type === 'file' && lib.folder === 'all' ? ' active' : ''}" data-lib-type="file">${LIB_ICO.file}Fichiers<span class="count">${fileCount}</span></button>`;
  h += '<div class="lib-nav-label">Dossiers</div>';
  h += `<button type="button" class="lib-nav-row${lib.type === 'all' && lib.folder === 'all' ? ' active' : ''}" data-lib-folder="all">${LIB_ICO.all}Tous les médias<span class="count">${state.libItems.length}</span></button>`;
  Object.keys(state.libFolders).forEach((fid) => {
    const count = state.libItems.filter((i) => i.folder === fid).length;
    h += `<button type="button" class="lib-nav-row${lib.folder === fid ? ' active' : ''}" data-lib-folder="${esc(fid)}">${LIB_ICO.folder}${esc(state.libFolders[fid].name)}<span class="count">${count}</span></button>`;
  });
  h += `<button type="button" class="lib-nav-row${lib.folder === 'none' ? ' active' : ''}" data-lib-folder="none">${LIB_ICO.folder}Sans dossier<span class="count">${noneCount}</span></button>`;
  h += '<button type="button" class="lib-new-folder" id="libNewFolder"><span>+</span>Nouveau dossier</button>';
  libNav.innerHTML = h;
}

function renderLibrary() {
  const lib = state.library;
  if (!lib.open) return;
  libTitle.textContent = lib.mode === 'replace' ? 'Remplacer l’image' : 'Bibliothèque';
  libSubtitle.textContent = lib.mode === 'replace'
    ? 'Choisir une nouvelle image dans la bibliothèque'
    : (lib.type === 'file' ? 'Insérer un fichier' : 'Insérer une image ou un fichier');
  renderLibNav();
  const items = libFilteredItems();
  if (lib.selectedId && !items.some((i) => i.id === lib.selectedId)) lib.selectedId = null;
  libGrid.innerHTML = items.length
    ? items.map(libCardHtml).join('')
    : '<div class="lib-empty">Aucun média ici.<br><span>Déposez un fichier ci-dessus ou créez un dossier.</span></div>';
  libCount.textContent = items.length + (items.length > 1 ? ' éléments' : ' élément');
  libInsert.disabled = !lib.selectedId;
  libInsert.textContent = lib.mode === 'replace' ? 'Remplacer' : 'Insérer';
}

function openLibrary(opts = {}) {
  closeMainMenu(); closeContextMenu(); closeSlash(); closeSheet(); closePalette(); closeSettings(); closeHelp(); closeLinkDialog();
  const replaceFig = opts.replaceFig || null;
  closeFigureInspector();
  const lib = state.library;
  lib.open = true;
  lib.mode = opts.mode || 'insert';
  lib.replaceFig = replaceFig;
  lib.type = opts.type || 'image';
  lib.folder = opts.folder || 'all';
  lib.query = '';
  lib.selectedId = opts.selectedId || null;
  libSearch.value = '';
  libraryLayer.hidden = false;
  renderLibrary();
}

function closeLibrary() {
  state.library.open = false;
  state.library.replaceFig = null;
  libraryLayer.hidden = true;
}

function cancelLibrary() {
  closeLibrary();
  state.insertTarget = null;
  state.savedRange = null;
  syncBaseIfScenario(['medias']);
}

function libMoveSubmenu(item) {
  const items = Object.keys(state.libFolders).map((fid) => ({
    label: state.libFolders[fid].name,
    action: 'lib-move-item',
    payload: { itemId: item.id, folder: fid },
    checked: item.folder === fid
  }));
  items.push({ label: 'Sans dossier', action: 'lib-move-item', payload: { itemId: item.id, folder: null }, checked: !item.folder });
  items.push({ sep: true });
  items.push({ label: 'Nouveau dossier…', action: 'lib-new-folder' });
  return items;
}

function figureHtml(it, props = {}) {
  const size = props.size || 'm';
  const align = props.align || 'center';
  const caption = props.caption || '';
  return `<figure class="doc-figure" contenteditable="false" data-media-id="${esc(it.id)}" data-name="${esc(it.name)}" data-size="${esc(size)}" data-align="${esc(align)}">` +
    `<img src="${esc(it.src || '')}" alt="${esc(it.name)}" draggable="false"><figcaption>${esc(caption)}</figcaption></figure>`;
}

function attachmentHtml(it) {
  const ext = it.ext || 'FICHIER';
  const fullName = it.name + (it.ext ? '.' + it.ext.toLowerCase() : '');
  return `<div class="doc-attachment" contenteditable="false" data-media-id="${esc(it.id)}" data-ext="${esc(ext)}">` +
    `<span class="att-ico" data-ext="${esc(ext)}">${esc(ext)}</span>` +
    `<span class="att-info"><strong>${esc(fullName)}</strong><small>${esc(libMeta(it))}</small></span>` +
    `<span class="att-open">Ouvrir</span></div>`;
}

function persistDoc() {
  const d = state.docs[state.docId];
  if (!d) return;
  if (state.view === 'text' && !state.markLoup && !state.reviewMarks &&
      !['analyse', 'relecture', 'code'].includes(state.scenario)) {
    d.html = docBody.innerHTML;
  }
}

function insertBlockAtTarget(html) {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  const node = tmp.firstElementChild;
  if (!node) return null;
  if (state.insertTarget && state.insertTarget.isConnected) {
    const target = state.insertTarget;
    state.insertTarget = null;
    state.savedRange = null;
    target.replaceWith(node);
    return node;
  }
  const saved = state.savedRange;
  if (saved && docBody.contains(saved.commonAncestorContainer)) {
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(saved);
    const r = sel.getRangeAt(0);
    r.deleteContents();
    r.insertNode(node);
    r.setStartAfter(node);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    state.savedRange = null;
    return node;
  }
  docBody.appendChild(node);
  state.savedRange = null;
  return node;
}

function replaceFigureMedia(fig, it) {
  const img = fig.querySelector('img');
  if (img) { img.src = it.src || ''; img.alt = it.name; }
  fig.dataset.mediaId = it.id;
  fig.dataset.name = it.name;
  persistDoc();
  updateStatus();
  showToast('Image remplacée : ' + it.name);
}

function insertMediaItem(it) {
  if (it.type === 'image') {
    const node = insertBlockAtTarget(figureHtml(it, { caption: '', size: 'm', align: 'center' }));
    syncBaseIfScenario(['slash', 'medias']);
    persistDoc();
    updateStatus();
    if (node) selectFigure(node, true);
    showToast('Image insérée : ' + it.name);
  } else {
    insertBlockAtTarget(attachmentHtml(it));
    syncBaseIfScenario(['slash', 'medias']);
    persistDoc();
    updateStatus();
    showToast('Fichier inséré : ' + it.name);
  }
}

function confirmLibrary() {
  const lib = state.library;
  const it = libItem(lib.selectedId);
  if (!it) return;
  if (lib.mode === 'replace') {
    if (it.type !== 'image') { showToast('Choisissez une image pour remplacer l’image'); return; }
    const fig = lib.replaceFig;
    closeLibrary();
    state.insertTarget = null;
    state.savedRange = null;
    if (fig && fig.isConnected) replaceFigureMedia(fig, it);
    return;
  }
  closeLibrary();
  state.insertTarget = state.insertTarget && state.insertTarget.isConnected ? state.insertTarget : null;
  insertMediaItem(it);
  state.insertTarget = null;
  state.savedRange = null;
}

function addFilesToLibrary(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const lib = state.library;
  const targetFolder = (lib.folder && lib.folder !== 'all' && lib.folder !== 'none' && state.libFolders[lib.folder]) ? lib.folder : null;
  let lastId = null;
  let added = 0;
  files.forEach((file) => {
    const id = 'lib-' + Date.now() + '-' + (++state.newLibN);
    const extRaw = (file.name || '').includes('.') ? file.name.split('.').pop() : '';
    const ext = (extRaw || '').toUpperCase() || ((file.type || '').startsWith('image/') ? 'IMG' : 'FICHIER');
    const dot = (file.name || '').lastIndexOf('.');
    const baseName = dot > 0 ? file.name.slice(0, dot) : (file.name || 'Fichier');
    const isImage = (file.type || '').startsWith('image/');
    const item = {
      id, type: isImage ? 'image' : 'file', name: baseName, ext,
      folder: targetFolder, bytes: file.size || 0, date: 'à l’instant',
      src: isImage ? URL.createObjectURL(file) : null
    };
    state.libItems.push(item);
    lastId = id; added++;
  });
  lib.type = 'all';
  lib.folder = targetFolder || 'all';
  lib.query = '';
  libSearch.value = '';
  lib.selectedId = lastId;
  renderLibrary();
  showToast(added > 1 ? added + ' fichiers ajoutés à la bibliothèque' : 'Fichier ajouté à la bibliothèque');
}

function newLibFolder(presetFolderId) {
  const name = window.prompt('Nom du dossier', 'Nouveau dossier');
  if (name === null) return;
  const clean = name.trim();
  if (!clean) return;
  const id = 'lf-' + Date.now() + '-' + (++state.newLibN);
  state.libFolders[id] = { name: clean };
  if (presetFolderId) { /* un seul niveau : le dossier est créé à la racine */ }
  renderLibrary();
  showToast('Dossier créé : ' + clean);
}

function renameLibItem(itemId) {
  const it = libItem(itemId);
  if (!it) return;
  const name = window.prompt('Renommer', it.name);
  if (name === null) return;
  const clean = name.trim();
  if (!clean) return;
  it.name = clean;
  renderLibrary();
  showToast('Média renommé');
}

function renameLibFolder(folderId) {
  const f = state.libFolders[folderId];
  if (!f) return;
  const name = window.prompt('Renommer le dossier', f.name);
  if (name === null) return;
  const clean = name.trim();
  if (!clean) return;
  f.name = clean;
  renderLibrary();
  showToast('Dossier renommé');
}

libNav.addEventListener('click', (e) => {
  const nf = e.target.closest('#libNewFolder');
  if (nf) { newLibFolder(); return; }
  const t = e.target.closest('[data-lib-type]');
  if (t) { state.library.type = t.dataset.libType; state.library.folder = 'all'; state.library.selectedId = null; renderLibrary(); return; }
  const f = e.target.closest('[data-lib-folder]');
  if (f) { state.library.type = 'all'; state.library.folder = f.dataset.libFolder; state.library.selectedId = null; renderLibrary(); }
});
libNav.addEventListener('contextmenu', (e) => {
  const f = e.target.closest('[data-lib-folder]');
  if (!f) return;
  e.preventDefault();
  const fid = f.dataset.libFolder;
  if (fid === 'all') return;
  openContextMenu('libFolder', e.clientX, e.clientY, { folderId: fid === 'none' ? null : fid }, { floating: true });
});

libGrid.addEventListener('click', (e) => {
  const card = e.target.closest('[data-lib-id]');
  if (!card) return;
  state.library.selectedId = card.dataset.libId;
  $$('.lib-card-item', libGrid).forEach((c) => c.classList.toggle('selected', c.dataset.libId === state.library.selectedId));
  libInsert.disabled = !state.library.selectedId;
});
libGrid.addEventListener('dblclick', (e) => {
  const card = e.target.closest('[data-lib-id]');
  if (!card) return;
  state.library.selectedId = card.dataset.libId;
  confirmLibrary();
});
libGrid.addEventListener('contextmenu', (e) => {
  const card = e.target.closest('[data-lib-id]');
  e.preventDefault();
  if (card) {
    state.library.selectedId = card.dataset.libId;
    renderLibrary();
    openContextMenu('libItem', e.clientX, e.clientY, { itemId: card.dataset.libId }, { floating: true });
  } else {
    openContextMenu('libEmpty', e.clientX, e.clientY, {}, { floating: true });
  }
});

attachLongPress(libNav, (target, x, y) => {
  const f = target.closest('[data-lib-folder]');
  if (!f) return;
  const fid = f.dataset.libFolder;
  if (fid === 'all') return;
  openContextMenu('libFolder', x, y, { folderId: fid === 'none' ? null : fid }, { floating: true, touch: true });
}, { anyTouch: true });
attachLongPress(libGrid, (target, x, y) => {
  const card = target.closest('[data-lib-id]');
  if (card) {
    state.library.selectedId = card.dataset.libId;
    renderLibrary();
    openContextMenu('libItem', x, y, { itemId: card.dataset.libId }, { floating: true, touch: true });
  } else {
    openContextMenu('libEmpty', x, y, {}, { floating: true, touch: true });
  }
}, { anyTouch: true });

libSearch.addEventListener('input', () => { state.library.query = libSearch.value || ''; renderLibrary(); });

libDrop.addEventListener('click', () => libFile.click());
libDrop.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); libFile.click(); }
});
['dragenter', 'dragover'].forEach((ev) => libDrop.addEventListener(ev, (e) => {
  e.preventDefault(); e.stopPropagation(); libDrop.classList.add('dragover');
}));
['dragleave', 'dragend'].forEach((ev) => libDrop.addEventListener(ev, (e) => {
  e.preventDefault(); libDrop.classList.remove('dragover');
}));
libDrop.addEventListener('drop', (e) => {
  e.preventDefault(); e.stopPropagation();
  libDrop.classList.remove('dragover');
  addFilesToLibrary(e.dataTransfer && e.dataTransfer.files);
});
window.addEventListener('dragover', (e) => { if (state.library.open) e.preventDefault(); });
window.addEventListener('drop', (e) => {
  if (!state.library.open) return;
  e.preventDefault();
  if (!libDrop.contains(e.target)) addFilesToLibrary(e.dataTransfer && e.dataTransfer.files);
});
libFile.addEventListener('change', () => {
  addFilesToLibrary(libFile.files);
  libFile.value = '';
});

libInsert.addEventListener('click', (e) => { e.stopPropagation(); confirmLibrary(); });
$('#libCancel').addEventListener('click', cancelLibrary);
$('#libClose').addEventListener('click', cancelLibrary);
libraryLayer.addEventListener('mousedown', (e) => { if (e.target === libraryLayer) { e.preventDefault(); cancelLibrary(); } });

/* ============================================================
   Image sélectionnée : nom, légende, taille, alignement
   ============================================================ */
function selectFigure(fig, openInspector) {
  if (!fig) return;
  if (state.selectedFigure && state.selectedFigure !== fig) state.selectedFigure.classList.remove('selected');
  state.selectedFigure = fig;
  fig.classList.add('selected');
  if (openInspector) {
    state.inspectorOpen = true;
    fiName.value = fig.dataset.name || '';
    const cap = fig.querySelector('figcaption');
    fiCaption.value = cap ? (cap.textContent || '') : '';
    fiSize.value = fig.dataset.size || 'm';
    $$('.fi-align button', figureInspector).forEach((b) => b.classList.toggle('active', b.dataset.align === (fig.dataset.align || 'center')));
    figureInspector.hidden = false;
    positionInspector();
  }
}

function positionInspector() {
  const fig = state.selectedFigure;
  if (!fig || !state.inspectorOpen || !fig.isConnected) return;
  const pane = editorPane.getBoundingClientRect();
  const r = fig.getBoundingClientRect();
  const w = figureInspector.offsetWidth || 336;
  const h = figureInspector.offsetHeight || 250;
  const sideLeft = r.right - pane.left + 14;
  let left, top;
  if (sideLeft + w <= editorPane.clientWidth - 12 && r.width < editorPane.clientWidth - w - 60) {
    // À droite de l'image quand la place le permet (grand écran)
    left = sideLeft;
    top = clamp(r.top - pane.top, 10, Math.max(10, editorPane.clientHeight - h - 10));
  } else {
    left = clamp(r.left + r.width / 2 - w / 2 - pane.left, 12, Math.max(12, editorPane.clientWidth - w - 12));
    top = r.bottom - pane.top + 12;
    if (top + h > editorPane.clientHeight - 12) {
      const above = r.top - pane.top - h - 12;
      top = above >= 10 ? above : Math.max(10, editorPane.clientHeight - h - 16);
    }
    top = clamp(top, 10, Math.max(10, editorPane.clientHeight - h - 10));
  }
  figureInspector.style.left = left + 'px';
  figureInspector.style.top = top + 'px';
}

function closeFigureInspector() {
  if (state.selectedFigure) state.selectedFigure.classList.remove('selected');
  state.selectedFigure = null;
  state.inspectorOpen = false;
  figureInspector.hidden = true;
  syncBaseIfScenario(['image']);
}

function setFigureField(kind, value) {
  const fig = state.selectedFigure;
  if (!fig) return;
  if (kind === 'name') {
    const name = value.trim() || 'Image';
    fig.dataset.name = name;
    const img = fig.querySelector('img'); if (img) img.alt = name;
    const it = libItem(fig.dataset.mediaId);
    if (it) it.name = name;
  } else if (kind === 'caption') {
    const cap = fig.querySelector('figcaption');
    if (cap) cap.textContent = value;
  } else if (kind === 'size') {
    fig.dataset.size = value === 's' || value === 'm' || value === 'l' || value === 'full' ? value : 'm';
    positionInspector();
  } else if (kind === 'align') {
    fig.dataset.align = value;
    $$('.fi-align button', figureInspector).forEach((b) => b.classList.toggle('active', b.dataset.align === value));
    positionInspector();
  }
  persistDoc();
  updateStatus();
}

fiName.addEventListener('input', () => setFigureField('name', fiName.value));
fiCaption.addEventListener('input', () => setFigureField('caption', fiCaption.value));
fiSize.addEventListener('change', () => setFigureField('size', fiSize.value));
$$('.fi-align button', figureInspector).forEach((b) => b.addEventListener('click', () => setFigureField('align', b.dataset.align)));
$('#fiClose').addEventListener('click', closeFigureInspector);
$('#fiDelete').addEventListener('click', () => {
  const fig = state.selectedFigure;
  if (!fig) return;
  fig.remove();
  closeFigureInspector();
  persistDoc();
  updateStatus();
  showToast('Image supprimée du document');
});
$('#fiReplace').addEventListener('click', () => {
  const fig = state.selectedFigure;
  if (!fig) return;
  openLibrary({ mode: 'replace', type: 'image', replaceFig: fig });
});
editorScroll.addEventListener('scroll', () => { if (state.inspectorOpen) positionInspector(); }, { passive: true });

/* ============================================================
   Lien : adresse web, document ou ancre
   ============================================================ */
function slugify(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function currentAnchors() {
  const counts = {};
  const items = Array.from(docBody.querySelectorAll('h1,h2,h3,h4')).map(function (h) {
    const text = (h.textContent || '').trim();
    const anchor = h.dataset.anchor || slugify(text) || 'titre';
    const n = (counts[text] = (counts[text] || 0) + 1);
    return { anchor: anchor, text: text, label: n > 1 ? text + ' (' + n + ')' : text };
  }).filter(function (item) { return item.text; });
  return items.length ? items : [{ anchor: 'haut-du-document', text: 'Haut du document', label: 'Haut du document' }];
}

function populateLinkTargets() {
  const docs = Object.values(state.docs);
  linkDoc.innerHTML = docs.map((d) => `<option value="${esc(d.id)}">${esc(d.title)}${d.folder ? ' — ' + esc(folderLabel(d.folder)) : ''}</option>`).join('');
  const anchors = currentAnchors();
  linkAnchor.innerHTML = anchors.map((a) => `<option value="${esc(a.anchor)}">${esc(a.label)}</option>`).join('');
}

function getLinkTarget() {
  const t = state.link.type;
  if (t === 'web') {
    const raw = linkUrl.value.trim();
    const href = !raw ? '' : (/^(https?:|mailto:|tel:)/i.test(raw) ? raw : 'https://' + raw);
    return { href, label: raw.replace(/^https?:\/\//i, '') };
  }
  if (t === 'doc') {
    const id = linkDoc.value;
    const d = state.docs[id];
    return { href: id ? 'doc:' + id : '', label: d ? d.title : '' };
  }
  const a = linkAnchor.value || '';
  const item = currentAnchors().find((x) => x.anchor === a);
  return { href: a ? '#ancre-' + a : '', label: item ? item.text : a };
}

function updateLinkNote() {
  const t = getLinkTarget();
  const txt = (linkText.value || '').trim();
  if (!t.href && !txt) {
    linkNote.textContent = 'Le texte affiché sera cliquable dans le document.';
    return;
  }
  linkNote.textContent = 'Aperçu : « ' + (txt || t.label || '…') + ' » → ' + (t.href || '…');
}

function syncLinkTextFromTarget(force) {
  if (!state.link.open) return;
  if (!state.link.textAuto && !force) { updateLinkNote(); return; }
  const t = getLinkTarget();
  if (t.label) linkText.value = t.label;
  updateLinkNote();
}

function setLinkTypeUI() {
  const t = state.link.type;
  $$('.link-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.ltype === t));
  $('#linkWebRow').hidden = t !== 'web';
  $('#linkDocRow').hidden = t !== 'doc';
  $('#linkAnchorRow').hidden = t !== 'anchor';
}

function openLinkDialog(opts = {}) {
  closeMainMenu(); closeContextMenu(); closeSlash(); closeSheet(); closePalette(); closeSettings(); closeHelp(); closeLibrary(); closeFigureInspector();
  state.link.open = true;
  state.link.type = ['web', 'doc', 'anchor'].includes(opts.type) ? opts.type : 'web';
  const selFromRange = state.savedRange && !state.savedRange.collapsed ? (state.savedRange.toString() || '').trim() : '';
  let initialText = opts.text !== undefined ? opts.text : '';
  state.link.textAuto = opts.textAuto !== undefined ? !!opts.textAuto : !initialText;
  if (!initialText && state.link.textAuto && selFromRange) { initialText = selFromRange; state.link.textAuto = false; }
  linkLayer.hidden = false;
  populateLinkTargets();
  if (opts.docId && state.docs[opts.docId]) linkDoc.value = opts.docId;
  else if (state.docs[state.docId]) linkDoc.value = state.docId;
  const anchors = currentAnchors();
  linkAnchor.value = opts.anchor && anchors.some((a) => a.anchor === opts.anchor) ? opts.anchor : anchors[0].anchor;
  linkUrl.value = opts.url || '';
  linkText.value = initialText;
  setLinkTypeUI();
  if (!linkText.value && state.link.textAuto) {
    const tg = getLinkTarget();
    if (tg.label) linkText.value = tg.label;
  }
  updateLinkNote();
  if (!opts.noFocus) {
    setTimeout(() => {
      if (!state.link.open) return;
      const el = state.link.type === 'web' ? linkUrl : (state.link.type === 'doc' ? linkDoc : linkAnchor);
      el.focus({ preventScroll: true });
    }, 20);
  }
}

function closeLinkDialog() {
  state.link.open = false;
  linkLayer.hidden = true;
}

function cancelLinkDialog() {
  closeLinkDialog();
  state.insertTarget = null;
  state.savedRange = null;
  syncBaseIfScenario(['lien']);
}

function insertLinkFromDialog() {
  const type = state.link.type;
  let href = '';
  let text = (linkText.value || '').trim();
  if (type === 'web') {
    const raw = (linkUrl.value || '').trim();
    if (!raw) { showToast('Renseignez le lien'); linkUrl.focus(); return; }
    href = /^(https?:|mailto:|tel:)/i.test(raw) ? raw : 'https://' + raw;
    if (!text) text = raw.replace(/^https?:\/\//i, '');
  } else if (type === 'doc') {
    const id = linkDoc.value;
    const d = state.docs[id];
    if (!d) { showToast('Choisissez un document'); return; }
    href = 'doc:' + id;
    if (!text) text = d.title;
  } else {
    const a = linkAnchor.value;
    if (!a) { showToast('Choisissez une ancre'); return; }
    href = '#ancre-' + a;
    const item = currentAnchors().find((x) => x.anchor === a);
    if (!text) text = item ? item.text : a;
  }
  const ahtml = `<a href="${esc(href)}" data-link-kind="${type}">${esc(text)}</a>`;
  const target = state.insertTarget && state.insertTarget.isConnected ? state.insertTarget : null;
  const saved = state.savedRange;
  closeLinkDialog();

  if (target) {
    const tmp = document.createElement('div');
    tmp.innerHTML = '<p>' + ahtml + '</p>';
    target.replaceWith(...Array.from(tmp.childNodes));
  } else if (saved && docBody.contains(saved.commonAncestorContainer)) {
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(saved);
    try { document.execCommand('insertHTML', false, ahtml); }
    catch (_) { docBody.insertAdjacentHTML('beforeend', '<p>' + ahtml + '</p>'); }
  } else {
    docBody.insertAdjacentHTML('beforeend', '<p>' + ahtml + '</p>');
  }
  state.insertTarget = null;
  state.savedRange = null;
  syncBaseIfScenario(['lien', 'slash']);
  persistDoc();
  updateStatus();
  showToast('Lien inséré : ' + text);
  focusEditor();
}

$$('.link-tabs button').forEach((b) => b.addEventListener('click', () => {
  state.link.type = b.dataset.ltype;
  setLinkTypeUI();
  syncLinkTextFromTarget(false);
  updateLinkNote();
}));
linkUrl.addEventListener('input', () => { syncLinkTextFromTarget(false); updateLinkNote(); });
linkDoc.addEventListener('change', () => { syncLinkTextFromTarget(false); updateLinkNote(); });
linkAnchor.addEventListener('change', () => { syncLinkTextFromTarget(false); updateLinkNote(); });
linkText.addEventListener('input', () => { state.link.textAuto = false; updateLinkNote(); });
linkLayer.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') { e.preventDefault(); insertLinkFromDialog(); }
});
$('#linkInsert').addEventListener('click', insertLinkFromDialog);
$('#linkCancel').addEventListener('click', cancelLinkDialog);
$('#linkClose').addEventListener('click', cancelLinkDialog);
linkLayer.addEventListener('mousedown', (e) => { if (e.target === linkLayer) { e.preventDefault(); cancelLinkDialog(); } });

/* Capture de la sélection avant l'ouverture d'une fenêtre de lien */
function captureEditorSelection() {
  state.insertTarget = null;
  const sel = window.getSelection();
  if (sel && sel.rangeCount) {
    const r = sel.getRangeAt(0);
    if (docBody.contains(r.commonAncestorContainer)) { state.savedRange = r.cloneRange(); return; }
  }
  state.savedRange = null;
}

function formatBlock(tag, label) {
  const saved = state.savedRange;
  if (saved && docBody.contains(saved.commonAncestorContainer)) {
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(saved);
  }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  let node = sel.getRangeAt(0).startContainer;
  const el = node && node.nodeType === 3 ? node.parentElement : node;
  const block = el && el.closest ? el.closest('p,h1,h2,h3,blockquote,li,div') : null;
  const target = block && docBody.contains(block) ? block : null;
  const newEl = document.createElement(tag);
  if (target) {
    newEl.innerHTML = target.innerHTML || (tag.toUpperCase() + ' ' + label);
    if (!newEl.textContent.trim()) newEl.textContent = label;
    target.replaceWith(newEl);
  } else {
    newEl.textContent = label;
    docBody.appendChild(newEl);
  }
  state.savedRange = null;
  docBody.focus({ preventScroll: true });
  setCaretAtEnd(newEl);
  persistDoc();
  updateStatus();
  showToast(label + ' appliqué (' + ({ h1: '#', h2: '##', h3: '###' }[tag] || '') + ')');
}

/* ============================================================
   Raccourcis : édition, capture, aide, exécution
   ============================================================ */
function scLabel(id) {
  const sc = state.shortcuts.find((s) => s.id === id);
  return sc && sc.keys.length ? sc.keys.join(' / ') : '';
}

function comboFromEvent(e) {
  const code = e.code || '';
  let keyLabel = '';
  let layoutShift = false;
  let m;
  if ((m = code.match(/^Digit([0-9])$/))) { keyLabel = m[1]; layoutShift = true; }
  else if ((m = code.match(/^Numpad([0-9])$/))) { keyLabel = m[1]; layoutShift = true; }
  else {
    const punct = { Period: '.', Comma: ',', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=' };
    if (punct[code]) { keyLabel = punct[code]; layoutShift = true; }
  }
  if (!keyLabel) {
    const k = e.key || '';
    if (!k || MODIFIER_KEYS.has(k)) return '';
    const maps = {
      ' ': 'Espace', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Échap',
      Enter: 'Entrée', Delete: 'Suppr', Tab: 'Tab', Backspace: 'Retour', Home: 'Origine', End: 'Fin',
      PageUp: 'Page préc.', PageDown: 'Page suiv.'
    };
    if (maps[k]) keyLabel = maps[k];
    else if (k.length === 1) keyLabel = k.toUpperCase();
    else keyLabel = k;
  }
  const mods = [];
  if (e.ctrlKey || e.metaKey) mods.push('Ctrl');
  if (e.shiftKey && !layoutShift) mods.push('Maj');
  if (e.altKey) mods.push('Alt');
  return mods.concat([keyLabel]).join(' ');
}

function validateShortcutCombo(combo, cmdId, index) {
  const tokens = combo.split(' ');
  const hasCtrl = tokens.includes('Ctrl');
  const hasAlt = tokens.includes('Alt');
  const keyLabel = tokens[tokens.length - 1];
  if (hasCtrl && hasAlt) return 'Ctrl+Alt (AltGr) est réservé : choisissez Ctrl ou Alt, pas les deux.';
  const bareAllowed = /^F\d{1,2}$/.test(keyLabel) || ['↑', '↓', '←', '→', 'Suppr', 'Origine', 'Fin', 'Page préc.', 'Page suiv.'].includes(keyLabel);
  if (!hasCtrl && !hasAlt && !bareAllowed) {
    return 'Une lettre ou un chiffre seul est réservé à la saisie : ajoutez Ctrl, Maj ou Alt (ou utilisez une touche F).';
  }
  for (const sc of state.shortcuts) {
    for (let i = 0; i < sc.keys.length; i++) {
      if (sc.id === cmdId && i === index) continue;
      if (sc.keys[i] === combo) return '« ' + combo + ' » est déjà utilisé par « ' + sc.label + ' ».';
    }
  }
  return '';
}

function updateScStatus() {
  if (!scStatus) return;
  if (state.scCapture) {
    if (state.scMsgError && state.scMsg) {
      scStatus.textContent = state.scMsg;
      scStatus.classList.add('error');
    } else {
      scStatus.textContent = 'Appuyez sur la nouvelle combinaison… (Échap pour annuler)';
      scStatus.classList.remove('error');
    }
  } else {
    scStatus.textContent = state.scMsg || '';
    scStatus.classList.toggle('error', !!state.scMsgError);
  }
}

function renderShortcutsList() {
  if (!scList) return;
  let html = '';
  SHORTCUT_GROUPS.forEach((group) => {
    html += `<div class="sc-group-title">${esc(group)}</div>`;
    state.shortcuts.filter((s) => s.group === group).forEach((sc) => {
      let chips = '';
      sc.keys.forEach((k, i) => {
        const capturing = state.scCapture && state.scCapture.cmdId === sc.id && state.scCapture.index === i;
        if (capturing) {
          chips += '<span class="sc-chip capturing">Appuyez sur une combinaison…</span>';
        } else {
          chips += `<span class="sc-chip"><button type="button" class="sc-key" data-sc-edit="${esc(sc.id)}" data-sc-index="${i}" title="Modifier ${esc(k)}">${esc(k)}</button><button type="button" class="sc-x" data-sc-remove="${esc(sc.id)}" data-sc-index="${i}" aria-label="Retirer ${esc(k)} de ${esc(sc.label)}">×</button></span>`;
        }
      });
      const adding = state.scCapture && state.scCapture.cmdId === sc.id && state.scCapture.index === null;
      if (adding) chips += '<span class="sc-chip capturing">Appuyez sur une combinaison…</span>';
      else chips += `<button type="button" class="sc-add" data-sc-add="${esc(sc.id)}" title="Ajouter un raccourci à « ${esc(sc.label)} »" aria-label="Ajouter un raccourci à ${esc(sc.label)}">+</button>`;
      html += `<div class="sc-row" data-sc-row="${esc(sc.id)}"><span class="sc-label">${esc(sc.label)}</span><span class="sc-bindings">${chips}</span></div>`;
    });
  });
  scList.innerHTML = html;
  updateScStatus();
}

function startShortcutCapture(cmdId, index) {
  const sc = state.shortcuts.find((s) => s.id === cmdId);
  if (!sc) return;
  state.scCapture = { cmdId, index };
  state.scMsg = '';
  state.scMsgError = false;
  renderShortcutsList();
  const row = scList.querySelector('[data-sc-row="' + cmdId + '"]');
  if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
}

function cancelShortcutCapture(message) {
  if (!state.scCapture) return;
  state.scCapture = null;
  state.scMsg = message || '';
  state.scMsgError = false;
  renderShortcutsList();
}

function handleShortcutCaptureKey(e) {
  if (e.key === 'Escape') {
    e.preventDefault(); e.stopPropagation();
    cancelShortcutCapture('Modification annulée.');
    return;
  }
  if (MODIFIER_KEYS.has(e.key)) { e.preventDefault(); e.stopPropagation(); return; }
  e.preventDefault(); e.stopPropagation();
  const combo = comboFromEvent(e);
  if (!combo) return;
  const cap = state.scCapture;
  const err = validateShortcutCombo(combo, cap.cmdId, cap.index);
  if (err) {
    state.scMsg = err;
    state.scMsgError = true;
    updateScStatus();
    return;
  }
  const sc = state.shortcuts.find((s) => s.id === cap.cmdId);
  if (!sc) { state.scCapture = null; return; }
  if (cap.index === null) sc.keys.push(combo);
  else sc.keys[cap.index] = combo;
  state.scCapture = null;
  state.scMsg = '« ' + sc.label + ' » : ' + combo + ' enregistré.';
  state.scMsgError = false;
  renderShortcutsList();
  showToast('Raccourci enregistré : ' + combo);
}

scList.addEventListener('click', (e) => {
  const edit = e.target.closest('[data-sc-edit]');
  if (edit) { startShortcutCapture(edit.dataset.scEdit, Number(edit.dataset.scIndex)); return; }
  const add = e.target.closest('[data-sc-add]');
  if (add) { startShortcutCapture(add.dataset.scAdd, null); return; }
  const rm = e.target.closest('[data-sc-remove]');
  if (rm) {
    const sc = state.shortcuts.find((s) => s.id === rm.dataset.scRemove);
    if (!sc) return;
    sc.keys.splice(Number(rm.dataset.scIndex), 1);
    state.scCapture = null;
    state.scMsg = 'Raccourci retiré de « ' + sc.label + ' ».';
    state.scMsgError = false;
    renderShortcutsList();
  }
});
const scToc = document.querySelector('.sc-toc');
scToc.addEventListener('click', (e) => {
  const t = e.target.closest('[data-sc-toc]');
  if (!t) return;
  const group = t.dataset.scToc;
  let target = null;
  for (const r of scList.querySelectorAll('.sc-row')) {
    const sc = state.shortcuts.find((s) => s.id === r.dataset.scRow);
    if (sc && sc.group === group) { target = r; break; }
  }
  if (target && target.scrollIntoView) target.scrollIntoView({ block: 'nearest' });
});

function setHeaderVisible(id, checked) {
  const el = document.getElementById(id);
  if (el) el.hidden = !checked;
  state.uiHeaderVisible[id] = !!checked;
  storage.setSetting('ui_header_' + id, String(!!checked)).catch(function () {});
  const menu = document.getElementById('menuBtn');
  if (menu) menu.hidden = false;
}
function applyHeaderVisibility() {
  const ids = ['searchBtn', 'newBtn', 'reviewBtn', 'codeBtn', 'menuBtn'];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) el.hidden = state.uiHeaderVisible[id] === false;
  }
  const menu = document.getElementById('menuBtn');
  if (menu) menu.hidden = false;
}

function renderLogoLinksGrid() {
  for (let i = 1; i <= 10; i++) {
    const lbl = document.getElementById('logo-link-label-' + i);
    const url = document.getElementById('logo-link-url-' + i);
    if (!lbl || !url) continue;
    const lk = (state.logoLinks && state.logoLinks[i - 1]) || { label: 'Emplacement libre', url: '' };
    lbl.value = lk.label || '';
    url.value = lk.url || '';
  }
}
function saveLogoLinks() {
  const links = [];
  for (let i = 1; i <= 10; i++) {
    const lbl = document.getElementById('logo-link-label-' + i);
    const url = document.getElementById('logo-link-url-' + i);
    links.push({ label: lbl ? lbl.value : '', url: url ? url.value : '' });
  }
  state.logoLinks = links;
  storage.setSetting('ui_logo_links', JSON.stringify(links)).catch(function () {});
  showToast('Liens logo enregistrés');
}
renderLogoLinksGrid();

$('#scReset').addEventListener('click', () => {
  state.shortcuts = clone(DEFAULT_SHORTCUTS);
  state.scCapture = null;
  state.scMsg = 'Raccourcis réinitialisés.';
  state.scMsgError = false;
  renderShortcutsList();
  showToast('Raccourcis réinitialisés');
});

function renderHelp() {
  if (!helpGrid) return;
  helpGrid.innerHTML = SHORTCUT_GROUPS.map((group) => {
    const rows = state.shortcuts.filter((s) => s.group === group).map((sc) =>
      `<div class="help-row"><span>${esc(sc.label)}</span><span>${sc.keys.length ? esc(sc.keys.join(' / ')) : 'Aucun'}</span></div>`
    ).join('');
    return `<section><h2>${esc(group)}</h2>${rows}</section>`;
  }).join('');
}

function isFormFieldTarget(t) {
  return !!(t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
}

function isEditingSafeCombo(combo) {
  if (combo === 'Ctrl Z' || combo === 'Ctrl Y') return true;
  if (combo.includes(' ')) return false;
  return ['Suppr', 'Retour', 'Entrée', 'Tab', 'Espace', 'Échap', '↑', '↓', '←', '→'].includes(combo);
}

function findDynamicShortcut(combo) {
  for (const sc of state.shortcuts) {
    if (!sc.keys.includes(combo)) continue;
    if (LOCAL_SHORTCUTS.has(sc.id)) {
      const def = DEFAULT_SHORTCUTS.find((d) => d.id === sc.id);
      if (def && def.keys.includes(combo)) continue; // comportement local conservé (flèches, Échap)
    }
    return sc;
  }
  return null;
}

function isStaleConfiguredCombo(combo) {
  if (isEditingSafeCombo(combo)) return false;
  for (const def of DEFAULT_SHORTCUTS) {
    if (LOCAL_SHORTCUTS.has(def.id) || !def.keys.includes(combo)) continue;
    const cur = state.shortcuts.find((s) => s.id === def.id);
    if (cur && !cur.keys.includes(combo)) return true;
  }
  return false;
}

function handleConfiguredShortcut(id, e) {
  const formField = isFormFieldTarget(e.target);
  switch (id) {
    case 'new-doc': runAction('new-doc'); return true;
    case 'new-folder': runAction('new-folder'); return true;
    case 'open': openPalette(''); return true;
    case 'save': runAction('save'); return true;
    case 'export': closeAllTransient(); openExportDialog({}); return true;
    case 'rename': {
      if (formField) return false;
      if (state.ctx && state.ctx.kind === 'document') { const docId = state.ctx.payload.docId; closeContextMenu(); renameDoc(docId); return true; }
      if (state.ctx && state.ctx.kind === 'folder') { const fid = state.ctx.payload.folderId; closeContextMenu(); renameFolder(fid); return true; }
      if (state.ctx && state.ctx.kind === 'libItem') { const id2 = state.ctx.payload.itemId; closeContextMenu(); renameLibItem(id2); return true; }
      if (state.ctx && state.ctx.kind === 'libFolder') { const fid = state.ctx.payload.folderId; closeContextMenu(); renameLibFolder(fid); return true; }
      renameDoc(state.docId);
      return true;
    }
    case 'trash': {
      if (!state.ctx) return false;
      if (state.ctx.kind === 'document') { const docId = state.ctx.payload.docId; closeContextMenu(); trashDoc(docId); return true; }
      if (state.ctx.kind === 'folder') { const fid = state.ctx.payload.folderId; closeContextMenu(); deleteFolder(fid); return true; }
      if (state.ctx.kind === 'libItem') { const it = state.ctx.payload.itemId; closeContextMenu(); runAction('lib-delete-item', { itemId: it }); return true; }
      if (state.ctx.kind === 'libFolder') { const fid = state.ctx.payload.folderId; closeContextMenu(); runAction('lib-delete-folder', { folderId: fid }); return true; }
      return false;
    }
    case 'palette':
      if (state.palette.open) closePalette(); else openPalette('');
      return true;
    case 'zone-liste': toggleSidebar(); return true;
    case 'zone-texte': closeAllTransient(); focusEditor(); return true;
    case 'zone-panneau': if (state.panel) closePanel(); else openPanel('analyse'); return true;
    case 'zone-suivante': focusEditor(); return true;
    case 'titre-prec': showToast('Titre précédent'); return true;
    case 'titre-suiv': showToast('Titre suivant'); return true;
    case 'doc-suivant': toggleDoc(1); return true;
    case 'doc-precedent': toggleDoc(-1); return true;
    case 'menu-ctx': {
      const row = sidebarList.querySelector('.doc-row.selected');
      const r = row ? row.getBoundingClientRect() : { right: 310, top: 240 };
      openContextMenu('document', r.right + 6, r.top, { docId: state.docId }, { openSub: 'move' });
      return true;
    }
    case 'elem-prec': showToast('Élément précédent'); return true;
    case 'elem-suiv': showToast('Élément suivant'); return true;
    case 'replier': showToast('Replier'); return true;
    case 'deplier': showToast('Déplier'); return true;
    case 'fermer': handleEscape(); return true;
    case 'bold':
    case 'italic':
      if (state.view === 'text' && (docBody.contains(document.activeElement) || titleEl.contains(document.activeElement))) {
        try { document.execCommand(id === 'bold' ? 'bold' : 'italic'); } catch (_) {}
        updateStatus();
        return true;
      }
      return formField ? 'pass' : false;
    case 'link': captureEditorSelection(); openLinkDialog({}); return true;
    case 'find': openSearchPanel('find'); return true;
    case 'replace': openSearchPanel('replace'); return true;
    case 'undo':
    case 'redo':
      if (state.view === 'text' && (titleEl.contains(document.activeElement) || docBody.contains(document.activeElement))) {
        try { document.execCommand(id === 'undo' ? 'undo' : 'redo'); } catch (_) {}
        updateStatus();
        return true;
      }
      return 'pass';
    case 'zen': toggleZen(); return true;
    case 'code-view': toggleCode(); return true;
    case 'next-miss': showToast('Faute suivante'); return true;
    case 'prev-miss': showToast('Faute précédente'); return true;
    case 'corrections':
      if (state.scenario === 'relecture' || state.reviewMarks) correctReview();
      else openPanel('relecture');
      return true;
    case 'comment': runAction('comment'); return true;
    case 'analyse': openPanel('analyse'); return true;
    case 'relecture': openPanel('relecture'); return true;
    case 'settings': openSettings('ecriture'); return true;
    case 'help':
      if (state.helpOpen) closeHelp(); else openHelp();
      return true;
    default:
      return false;
  }
}

/* ============================================================
   Pilotage (dock)
   ============================================================ */
function initDemo() {
  demoScenarios.innerHTML = SCENARIOS.map((s) => `<button type="button" data-scenario="${esc(s.id)}">${esc(s.label)}</button>`).join('');
  demoToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    state.demoOpen = !state.demoOpen;
    demoPanel.hidden = !state.demoOpen;
    demoToggle.setAttribute('aria-expanded', state.demoOpen ? 'true' : 'false');
  });
  demoPanel.addEventListener('click', (e) => {
    e.stopPropagation();
    const sc = e.target.closest('[data-scenario]');
    if (sc) {
      state.demoOpen = false; demoPanel.hidden = true; demoToggle.setAttribute('aria-expanded', 'false');
      applyScenario(sc.dataset.scenario);
      return;
    }
    const sz = e.target.closest('[data-size-opt]');
    if (sz) {
      closeAllTransient();
      state.sizeOverride = sz.dataset.sizeOpt;
      applySize(); renderDoc(); renderSidebar(); renderPanelContent(); updateActionBar();
      if (state.size === 'small' && state.scenario === 'mobile') openSheet(sheetForContext('textLong'));
      renderDemo();
      return;
    }
    const cn = e.target.closest('[data-conn-opt]');
    if (cn) { setConn(cn.dataset.connOpt); }
  });
}

function renderDemo() {
  if (!demoScenarios) return;
  if (!demoScenarios.children.length) return;
  $$('[data-scenario]', demoScenarios).forEach((b) => b.classList.toggle('active', b.dataset.scenario === state.scenario));
  const activeSize = state.sizeOverride || state.size;
  $$('[data-size-opt]', demoSizes).forEach((b) => b.classList.toggle('active', b.dataset.sizeOpt === activeSize));
  $$('[data-conn-opt]', demoConn).forEach((b) => b.classList.toggle('active', b.dataset.connOpt === state.conn));
}

/* ============================================================
   Scénarios
   ============================================================ */
function setupImageScenario() {
  const it = libItem('img-lisiere') || state.libItems[0];
  docBody.innerHTML =
    '<p>Le loup s’était arrêté à la lisière du bois. Le loup regardait les maisons allumées sans oser approcher.</p>' +
    figureHtml(it, { caption: 'La lisière du bois', size: 'm', align: 'center' }) +
    '<p>Il pensait à sa meute, à tout ce qu’il avait laissé derrière lui.</p>';
  updateStatus();
  const f = docBody.querySelector('.doc-figure');
  if (f) selectFigure(f, true);
}

function resetForScenario() {
  closeMainMenu(); closeContextMenu(); closeSlash(); closePalette(); closeSettings(); closeHelp(); closeSheet();
  closeLibrary(); closeLinkDialog(); closeFigureInspector(); closeTrash();
  rightsGallery.hidden = true; tactileGallery.hidden = true;
  state.gallery = null;
  state.docs = clone(INITIAL_DOCS);
  state.folders = clone(INITIAL_FOLDERS);
  state.folderOpen = { recits: true, projets: false };
  state.docId = 'vieux-loup';
  state.view = 'text';
  state.sizeOverride = null;
  state.sidebarHidden = false;
  state.sidebarAutoHidden = false;
  state.drawerOpen = false;
  state.panel = null;
  state.panelWidth = PANEL_DEFAULT_WIDTH;
  state.panelLastTab = 'analyse';
  state.panelDrag = null;
  state.panelWidthBeforeDrag = null;
  resetPanelDragClasses();
  hidePanelReveal();
  state.search = { query: '', replace: '', caseSensitive: false, wholeWord: false, matches: [], index: 0 };
  clearSearchHighlights();
  if (searchInput) { searchInput.value = ''; replaceInput.value = ''; }
  state.historySelected = null;
  state.historyMode = false;
  state.sidebarWidth = SIDEBAR_DEFAULT_WIDTH;
  state.sidebarDrag = null;
  state.sidebarBeforeDrag = null;
  resetSidebarDragClasses();
  hideSidebarReveal();
  if (sidebarEl) sidebarEl.classList.remove('history-mode', 'trash-mode');
  if (sidebarListView) sidebarListView.hidden = false;
  if (sidebarHistoryView) sidebarHistoryView.hidden = true;
  if (sidebarTrashView) sidebarTrashView.hidden = true;
  if (historyCenter) historyCenter.innerHTML = '';
  if (trashCenter) { trashCenter.innerHTML = ''; trashCenter.hidden = true; }
  state.trash = clone(INITIAL_TRASH);
  state.trashMode = false;
  state.trashSelected = null;
  state.conn = 'sync';
  state.zen = false;
  state.markLoup = false;
  state.reviewMarks = false;
  state.reviewFixed = false;
  state.review = { c1: false, c2: false };
  state.activeRepeat = 'loup';
  state.actionBar = false;
  state.forceActionBar = false;
  state.codeDraft = null;
  state.codePreset = false;
  state.beforeCode = null;
  state.libFolders = clone(INITIAL_LIB_FOLDERS);
  state.libItems = clone(INITIAL_LIB_ITEMS);
  state.library = { open: false, mode: 'insert', replaceFig: null, type: 'image', folder: 'all', query: '', selectedId: null };
  state.link = { open: false, type: 'web', textAuto: true };
  state.insertTarget = null;
  state.savedRange = null;
  state.selectedFigure = null;
  state.inspectorOpen = false;
  state.shortcuts = clone(DEFAULT_SHORTCUTS);
  state.scCapture = null;
  state.scMsg = '';
  state.scMsgError = false;
  libraryLayer.hidden = true;
  linkLayer.hidden = true;
  figureInspector.hidden = true;
  app.classList.remove('zen');
  const sel = window.getSelection();
  if (sel) sel.removeAllRanges();
}

function applyScenario(name, opts = {}) {
  if (!SCENARIOS.some((s) => s.id === name)) name = 'base';
  resetForScenario();
  state.scenario = name;
  let after = null;

  switch (name) {
    case 'base':
      break;
    case 'sombre':
      applyTheme('dark', { silent: true });
      break;
    case 'menu':
      state.docId = 'premier';
      after = () => { openMainMenu(); };
      break;
    case 'analyse':
      state.sidebarHidden = true;
      state.sidebarAutoHidden = true;
      state.panel = 'analyse';
      state.markLoup = true;
      break;
    case 'relecture':
      state.sidebarHidden = true;
      state.sidebarAutoHidden = true;
      state.panel = 'relecture';
      state.reviewMarks = true;
      after = () => {
        const sm = docBody.querySelector('.spell-mark');
        if (!sm) return;
        const rect = sm.getBoundingClientRect();
        openContextMenu('wordReview', rect.left - 40, rect.bottom + 22, { word: 'allumées' }, { noFocus: true });
      };
      break;
    case 'code':
      state.sidebarHidden = true;
      state.view = 'code';
      state.conn = 'send';
      state.codePreset = true;
      state.codeDraft = CODE_MD;
      break;
    case 'slash':
      state.sidebarHidden = true;
      after = () => { setEditorCaretForSlash(); const p = docBody.querySelector('.slash-line'); if (p) openSlash('', p); };
      break;
    case 'palette':
      after = () => { openPalette('exp'); };
      break;
    case 'reglages':
      after = () => { openSettings('ecriture'); };
      break;
    case 'raccourcis':
      after = () => { openSettings('raccourcis'); };
      break;
    case 'recherche':
      state.sidebarHidden = true;
      state.sidebarAutoHidden = true;
      after = () => {
        openSearchPanel('find');
        state.search.query = 'loup';
        state.search.replace = 'renard';
        searchInput.value = 'loup';
        replaceInput.value = 'renard';
        runSearch();
      };
      break;
    case 'historique':
      after = () => {
        openHistorySidebar();
        const d = state.docs[state.docId];
        if (d && Array.isArray(d.history) && d.history[1]) {
          state.historySelected = d.history[1].id;
          renderHistorySidebar();
        }
      };
      break;
    case 'corbeille':
      after = () => { openTrash(); };
      break;
    case 'aide':
      after = () => { openHelp(); };
      break;
    case 'medias':
      state.sidebarHidden = true;
      after = () => { openLibrary({ mode: 'insert', type: 'image', selectedId: 'img-lisiere' }); };
      break;
    case 'image':
      state.sidebarHidden = true;
      after = () => { setupImageScenario(); };
      break;
    case 'lien':
      state.sidebarHidden = true;
      after = () => { openLinkDialog({ type: 'doc', docId: 'vieux-loup', text: 'Relire Le vieux loup', textAuto: false, noFocus: true }); };
      break;
    case 'format-txt':
      after = () => {
        const p = docBody.querySelector('p');
        if (!p) return;
        const range = document.createRange();
        range.selectNodeContents(p);
        range.collapse(true);
        state.savedRange = range.cloneRange();
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        const r = p.getBoundingClientRect();
        openContextMenu('selection', r.left + 130, r.top + 18, { text: '' }, { noFocus: true });
        const sub = ctxLayer.querySelector('.menu-item-wrap[data-sub="format"]');
        if (sub) sub.classList.add('open');
      };
      break;
    case 'contexte-doc':
      after = () => {
        const row = sidebarList.querySelector('.doc-row[data-doc="vieux-loup"]');
        if (!row) return;
        const r = row.getBoundingClientRect();
        openContextMenu('document', r.right + 6, r.top - 2, { docId: 'vieux-loup' }, { openSub: 'move', noFocus: true });
      };
      break;
    case 'clic-droits':
      after = () => { openGallery('rights'); };
      break;
    case 'tactile':
      after = () => { openGallery('tactile'); };
      break;
    case 'mobile':
      state.sizeOverride = 'small';
      state.docId = 'vieux-loup';
      after = () => { openSheet(sheetForContext('textLong')); };
      break;
    case 'mobile-selection':
      state.sizeOverride = 'small';
      state.forceActionBar = true;
      break;
    case 'vertical':
      state.sizeOverride = 'vertical';
      break;
    default:
      break;
  }

  renderAll();
  if (!opts.fromHash) { try { history.replaceState(null, '', '#' + name); } catch (_) {} }
  setHash(name);
  if (after) setTimeout(after, 0);
}

/* ============================================================
   Fermetures, Échap, raccourcis clavier
   ============================================================ */
function closeAllTransient() {
  closeMainMenu(); closeContextMenu(); closeSlash(); closePalette(); closeSettings(); closeHelp(); closeSheet(); closeTrash(); closeLogoMenu();
}

function handleEscape() {
  if (state.sheet) { closeSheet(); return; }
  if (state.ctx) { closeContextMenu(); return; }
  if (state.logoMenuOpen) { closeLogoMenu(); return; }
  if (state.mainMenuOpen) { closeMainMenu(); return; }
  if (state.slash.open) { closeSlash(); return; }
  if (state.palette.open) { closePalette(); return; }
  if (state.library.open) { cancelLibrary(); return; }
  if (state.link.open) { cancelLinkDialog(); return; }
  if (state.settings.open) { closeSettings(); return; }
  if (state.helpOpen) { closeHelp(); return; }
  if (state.gallery) { closeGallery(); return; }
  if (state.demoOpen) { state.demoOpen = false; demoPanel.hidden = true; demoToggle.setAttribute('aria-expanded', 'false'); return; }
  if (state.inspectorOpen) { closeFigureInspector(); return; }
  if (state.forceActionBar || state.actionBar) { hideActionBar(true); return; }
  if (state.historyMode) { closeHistorySidebar(); focusEditor(); return; }
  if (state.trashMode) { closeTrash(); focusEditor(); return; }
  if (state.panel) { closePanel(); focusEditor(); return; }
  if (state.drawerOpen) { state.drawerOpen = false; applyChrome(); return; }
  if (state.zen) { state.zen = false; applyChrome(); renderDoc(); return; }
  focusEditor();
}

function toggleDoc(direction) {
  const list = Object.values(state.docs).filter((d) => !d.hidden);
  if (!list.length) return;
  let i = list.findIndex((d) => d.id === state.docId);
  i = (i + direction + list.length) % list.length;
  openDoc(list[i].id);
}

document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented) return;

  // 1. Capture d'un nouveau raccourci (Réglages > Raccourcis)
  if (state.scCapture) { handleShortcutCaptureKey(e); return; }

  const key = e.key;
  const target = e.target;
  const inField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

  if (key === 'Escape') {
    e.preventDefault();
    handleEscape();
    return;
  }

  // 2. Navigation locale du menu « / » (les flèches restent au menu tant qu'il est ouvert)
  if (state.slash.open && !inField && !state.palette.open) {
    const n = state.slash.items.length;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      e.preventDefault();
      if (!n) return;
      state.slash.index = (state.slash.index + (key === 'ArrowDown' ? 1 : -1) + n) % n;
      renderSlash();
      return;
    }
    if (key === 'Enter') {
      e.preventDefault();
      if (n) insertSlash(state.slash.index);
      return;
    }
    if (key === 'Tab') { e.preventDefault(); return; }
  }

  if (state.gallery) return;
  if (state.library.open || state.link.open) return;

  // 3. Raccourcis configurables : catalogue unique (Réglages > Raccourcis)
  const combo = comboFromEvent(e);
  if (!combo) return;
  const hit = findDynamicShortcut(combo);
  if (hit) {
    const res = handleConfiguredShortcut(hit.id, e);
    if (res === true) { e.preventDefault(); return; }
    if (res === 'pass') return; // laisse le champ (saisie, zone de code…) gérer nativement
    if (!isEditingSafeCombo(combo)) { e.preventDefault(); return; }
    return; // touche d'édition (Suppr, etc.) non consommée quand aucune cible n'est concernée
  }
  if (isStaleConfiguredCombo(combo)) { e.preventDefault(); return; }
});

/* Fermeture des menus au clic extérieur */
document.addEventListener('click', (e) => {
  if (!e.target.closest('#syncWrap')) syncWrap.classList.remove('tip-open');
  if (state.inspectorOpen && !e.target.closest('#figureInspector') && !e.target.closest('.doc-figure')) closeFigureInspector();
  if (state.mainMenuOpen && !e.target.closest('#menuPopover') && !e.target.closest('#menuBtn')) closeMainMenu();
  if (state.logoMenuOpen && !e.target.closest('#logoMenu') && !e.target.closest('.brand')) closeLogoMenu();
  if (state.slash.open && !e.target.closest('#slashMenu') && !e.target.closest('#docBody') && !e.target.closest('#docTitle')) closeSlash();
  if (state.demoOpen && !e.target.closest('#demoDock')) {
    state.demoOpen = false; demoPanel.hidden = true; demoToggle.setAttribute('aria-expanded', 'false');
  }
});

/* ============================================================
   Branchements généraux
   ============================================================ */
if (sidebarToggle) sidebarToggle.addEventListener('click', (e) => { e.stopPropagation(); toggleSidebar(); });
trashLink.addEventListener('click', (e) => { e.stopPropagation(); openTrash(); });
newFolderBtn.addEventListener('click', (e) => { e.stopPropagation(); newFolder(); });
statusWords.addEventListener('click', (e) => { e.stopPropagation(); openPanel('analyse'); });
$('#searchBtn').addEventListener('click', (e) => { e.stopPropagation(); openSidebarForSearch(); });
$('#newBtn').addEventListener('click', (e) => { e.stopPropagation(); closeAllTransient(); runAction('new-doc'); });
codeBtn.addEventListener('click', (e) => { e.stopPropagation(); closeAllTransient(); toggleCode(); });
reviewBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.panel === 'relecture') { closePanel(); focusEditor(); } else { openPanel('relecture'); }
});
menuBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleMainMenu(); });
document.querySelector('.brand').addEventListener('click', (e) => {
  if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); toggleLogoMenu(); }
});
connRetry.addEventListener('click', (e) => { e.stopPropagation(); retryConn(); });
// Le point est visible ; le texte s'affiche au survol, au focus clavier ou au toucher.
syncWrap.addEventListener('click', (e) => {
  if (e.target.closest('#connRetry')) return;
  e.stopPropagation();
  syncWrap.classList.toggle('tip-open');
});
syncWrap.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); syncWrap.classList.toggle('tip-open'); }
  else if (e.key === 'Escape') { syncWrap.classList.remove('tip-open'); e.stopPropagation(); }
});;

window.addEventListener('resize', () => {
  if (state.sizeOverride) return;
  const old = state.size;
  const next = autoSize();
  if (next !== old) {
    if (next === 'small' && state.size !== 'small') { state.drawerOpen = false; }
    closeContextMenu(); closeMainMenu(); closeSlash();
    state.size = next;
    // applySize recalcule aussi state.size
    applySize();
    if (state.scenario === 'mobile' || state.scenario === 'mobile-selection') { /* aperçu forcé, ne devrait pas arriver */ }
    renderAll();
  }
  if (state.ctx) closeContextMenu();
  if (state.size === 'large') { applyPanelWidth(); applySidebarWidth(); } else { hidePanelReveal(); hideSidebarReveal(); }
  if (state.inspectorOpen) positionInspector();
});

/* ============================================================
   ScribeMD 9 — pont « maquette réelle » : stockage, export,
   relecture publique, réglages persistants.
   Les déclarations de fonctions ci-dessous remplacent celles de
   la maquette (même portée) sans toucher à son interface.
   ============================================================ */

const REAL_FOLDER_KEY = 'doc_folders_v1';
const REAL_CUSTOM_FOLDER_KEY = 'custom_folders_v1';
const REAL_MEDIA_FOLDER_KEY = 'media_folders_v1';
const REAL_REVIEW_LINK_KEY = 'doc_review_links_v1';
let realSaveTimer = null;
let realComments = [];
let lexiqueData = null, lexiquePromise = null, synonymsData = null, synonymsPromise = null;
function ensureLexique() {
  if (lexiqueData) return Promise.resolve(lexiqueData);
  if (!lexiquePromise) {
    lexiquePromise = import('./lexique.js?v=9.0.5').then(function (mod) {
      try { lexiqueData = JSON.parse(mod.LEXIQUE_TEXT || '{}'); } catch (e) { lexiqueData = {}; }
      return lexiqueData;
    }).catch(function () { lexiquePromise = null; lexiqueData = {}; return lexiqueData; });
  }
  return lexiquePromise;
}
function ensureSynonyms() {
  if (synonymsData) return Promise.resolve(synonymsData);
  if (!synonymsPromise) {
    synonymsPromise = import('./synonyms.js?v=9.0.5').then(function (mod) {
      try { synonymsData = JSON.parse(mod.SYNONYMS_TEXT || '{}'); } catch (e) { synonymsData = {}; }
      return synonymsData;
    }).catch(function () { synonymsPromise = null; synonymsData = {}; return synonymsData; });
  }
  return synonymsPromise;
}
function ensureDictionaryData() { return Promise.all([ensureLexique(), ensureSynonyms()]); }
let realReviewEntryCache = null;
let realReviewFlags = [];

function normPath(v) {
  return String(v == null ? '' : v).split('/').map(function (s) { return s.trim(); }).filter(Boolean).join('/');
}
function folderLabel(path) {
  const p = normPath(path);
  return p || 'Sans dossier';
}
function folderParentPath(path) {
  const parts = normPath(path).split('/').filter(Boolean);
  parts.pop();
  return parts.join('/');
}
function fmtDate(ts) {
  try { return new Date(Number(ts)).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  catch (e) { return ''; }
}
function stripTitleLine(md) {
  return String(md == null ? '' : md).replace(/^#\s+[^\n]*\r?\n(?:[ \t]*\r?\n)?/, '').trim();
}
function tocFromHtml(html) {
  try {
    const div = document.createElement('div');
    div.innerHTML = html || '';
    ensureHeadingAnchors(div);
    return Array.from(div.querySelectorAll('h1,h2,h3')).map(function (h) {
      const text = (h.textContent || '').trim();
      return text ? { text: text, anchor: h.dataset.anchor || slugify(text) || 'titre' } : null;
    }).filter(Boolean);
  } catch (e) { return []; }
}
function realParseMarkdown(md) {
  const source = String(md == null ? '' : md).replace(/\r\n/g, '\n');
  const lines = source.split('\n');
  let title = null;
  const blocks = [];
  let para = [], list = null, quote = [], code = null;
  const inlineHtml = function (s) {
    let t = esc(s);
    t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
    t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    t = t.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    t = t.replace(/(^|[\s(])\*([^*]+)\*/g, '$1<em>$2</em>');
    t = t.replace(/~~([^~]+)~~/g, '<s>$1</s>');
    t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
    return t;
  };
  const flushPara = function () { if (para.length) { blocks.push('<p>' + para.map(inlineHtml).join('<br>') + '</p>'); para = []; } };
  const flushList = function () { if (list) { blocks.push('<ul>' + list.map(function (li) { return '<li>' + inlineHtml(li) + '</li>'; }).join('') + '</ul>'); list = null; } };
  const flushQuote = function () { if (quote.length) { blocks.push('<blockquote>' + quote.map(inlineHtml).join('<br>') + '</blockquote>'); quote = []; } };
  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    if (code !== null) {
      if (line.trim().startsWith('```')) { blocks.push('<pre>' + esc(code.join('\n')) + '</pre>'); code = null; }
      else code.push(line);
      continue;
    }
    if (line.trim().startsWith('```')) { flushPara(); flushList(); flushQuote(); code = []; continue; }
    if (!line.trim()) { flushPara(); flushList(); flushQuote(); continue; }
    let m;
    if (title === null && (m = line.match(/^#\s+(.*)$/))) { flushPara(); flushList(); flushQuote(); title = m[1].trim(); continue; }
    if ((m = line.match(/^#\s+(.*)$/))) { flushPara(); flushList(); flushQuote(); blocks.push('<h1>' + inlineHtml(m[1]) + '</h1>'); continue; }
    if ((m = line.match(/^###\s+(.*)$/))) { flushPara(); flushList(); flushQuote(); blocks.push('<h3>' + inlineHtml(m[1]) + '</h3>'); continue; }
    if ((m = line.match(/^##\s+(.*)$/))) { flushPara(); flushList(); flushQuote(); blocks.push('<h2>' + inlineHtml(m[1]) + '</h2>'); continue; }
    if ((m = line.match(/^!\[([^\]]*)\]\((img:[^)\s]+)\)(?:\{([^}]*)\})?$/))) {
      flushPara(); flushList(); flushQuote();
      const id = m[2].slice(4);
      const attrs = m[3] || '';
      const sizeM = attrs.match(/size=(s|m|l|full)/);
      const alignM = attrs.match(/align=(left|center|right)/);
      const cap = m[1] || '';
      blocks.push('<figure class="doc-figure" contenteditable="false" data-media-id="' + esc(id) + '" data-name="' + esc(cap) + '" data-size="' + esc(sizeM ? sizeM[1] : 'm') + '" data-align="' + esc(alignM ? alignM[1] : 'center') + '"><img src="" alt="' + esc(cap) + '" draggable="false"><figcaption>' + esc(cap) + '</figcaption></figure>');
      continue;
    }
    if ((m = line.match(/^\[file:([^\]]+)\]\s*(.*)$/))) {
      flushPara(); flushList(); flushQuote();
      const id = m[1];
      const label = (m[2] || id).trim();
      blocks.push('<div class="doc-attachment" contenteditable="false" data-media-id="' + esc(id) + '"><span class="att-ico" data-ext="FICHIER">FICHIER</span><span class="att-info"><strong>' + esc(label) + '</strong><small>Fichier joint</small></span><span class="att-open">Ouvrir</span></div>');
      continue;
    }
    if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) { flushPara(); flushList(); flushQuote(); blocks.push('<hr>'); continue; }
    if ((m = line.match(/^>\s?(.*)$/))) { flushPara(); flushList(); quote.push(m[1]); continue; }
    if ((m = line.match(/^\s*[-*]\s+(.*)$/))) { flushPara(); flushQuote(); if (!list) list = []; list.push(m[1]); continue; }
    flushList(); flushQuote(); para.push(line.trim());
  }
  if (code !== null) blocks.push('<pre>' + esc(code.join('\n')) + '</pre>');
  flushPara(); flushList(); flushQuote();
  return { title: title || 'Sans titre', html: blocks.join('') || '<p><br></p>' };
}
function parseMarkdown(md) { return realParseMarkdown(md); }
function htmlToMarkdown(title, bodyEl) {
  const blocks = [];
  const inlineMd = function (node) {
    let out = '';
    node.childNodes.forEach(function (n) {
      if (n.nodeType === 3) { out += n.textContent; return; }
      if (n.nodeType !== 1) return;
      const el = n, tag = el.tagName;
      if (tag === 'BR') out += '\n';
      else if (tag === 'STRONG' || tag === 'B') out += '**' + inlineMd(el) + '**';
      else if (tag === 'EM' || tag === 'I') out += '*' + inlineMd(el) + '*';
      else if (tag === 'S' || tag === 'DEL') out += '~~' + inlineMd(el) + '~~';
      else if (tag === 'CODE') out += '`' + el.textContent + '`';
      else if (tag === 'A') out += '[' + inlineMd(el) + '](' + (el.getAttribute('href') || '') + ')';
      else out += inlineMd(el);
    });
    return out;
  };
  bodyEl.childNodes.forEach(function (n) {
    if (n.nodeType === 3) { const t = n.textContent.trim(); if (t) blocks.push(t); return; }
    if (n.nodeType !== 1) return;
    const el = n, tag = el.tagName;
    if (tag === 'P' || tag === 'DIV') {
      if (el.classList && el.classList.contains('doc-attachment')) {
        const nm = el.querySelector('.att-info strong');
        blocks.push('[file:' + (el.dataset.mediaId || '') + '] ' + ((nm && nm.textContent.trim()) || ''));
      } else { const t = inlineMd(el).trim(); if (t) blocks.push(t); }
    }
    else if (tag === 'H1') blocks.push('# ' + inlineMd(el).trim());
    else if (tag === 'H2') blocks.push('## ' + inlineMd(el).trim());
    else if (tag === 'H3') blocks.push('### ' + inlineMd(el).trim());
    else if (tag === 'BLOCKQUOTE') blocks.push('> ' + inlineMd(el).trim());
    else if (tag === 'UL' || tag === 'OL') el.querySelectorAll(':scope > li').forEach(function (li) { blocks.push('- ' + inlineMd(li).trim()); });
    else if (tag === 'PRE') blocks.push('```\n' + el.textContent.replace(/\n$/, '') + '\n```');
    else if (tag === 'HR') blocks.push('---');
    else if (tag === 'TABLE') {
      const rows = Array.from(el.querySelectorAll('tr')).map(function (tr) { return Array.from(tr.querySelectorAll('th,td')).map(function (c) { return c.textContent.trim(); }).join(' | '); });
      blocks.push(rows.map(function (r) { return '| ' + r + ' |'; }).join('\n'));
    }
    else if (tag === 'FIGURE') {
      const cap = el.querySelector('figcaption');
      const size = el.dataset.size || 'm';
      const align = el.dataset.align || 'center';
      blocks.push('![' + ((cap && cap.textContent.trim()) || el.dataset.name || '') + '](img:' + (el.dataset.mediaId || 'image') + '){size=' + size + ', align=' + align + '}');
    }
    else { const t = inlineMd(el).trim(); if (t) blocks.push(t); }
  });
  return '# ' + (String(title || '').trim() || 'Sans titre') + '\n\n' + blocks.join('\n\n') + (blocks.length ? '\n' : '');
}
function hydrateRealMedia(root) {
  if (!root) return;
  root.querySelectorAll('figure.doc-figure[data-media-id]').forEach(function (fig) {
    const id = fig.dataset.mediaId;
    const it = state.libItems.find(function (x) { return x.id === id; });
    const img = fig.querySelector('img');
    if (img && it && it.src) img.src = it.src;
    if (!fig.getAttribute('data-size')) fig.setAttribute('data-size', 'm');
    if (!fig.getAttribute('data-align')) fig.setAttribute('data-align', 'center');
  });
  root.querySelectorAll('img[data-media-id]').forEach(function (img) {
    const it = state.libItems.find(function (x) { return x.id === img.dataset.mediaId; });
    if (it && it.src) img.src = it.src;
  });
}
function realDocFromRecord(rec, folder) {
  const parsed = realParseMarkdown(rec.markdown || '');
  return {
    id: rec.id,
    title: rec.title || parsed.title || 'Sans titre',
    folder: folder || null,
    favorite: Boolean(rec.pinned),
    hidden: false,
    toc: tocFromHtml(parsed.html),
    html: parsed.html || '<p><br></p>',
    markdown: rec.markdown || '',
    createdAt: rec.createdAt || Date.now(),
    updatedAt: rec.updatedAt || Date.now(),
    history: []
  };
}
async function loadRealHistory(id) {
  try {
    const raw = JSON.parse(await storage.getSetting('doc_history_' + id, '[]'));
    return Array.isArray(raw) ? raw : [];
  } catch (e) { return []; }
}
function rebuildRealFolders() {
  const paths = new Set();
  Object.values(state.docs).forEach(function (d) {
    if (!d.folder) return;
    const parts = normPath(d.folder).split('/');
    let acc = '';
    parts.forEach(function (p) { acc = acc ? acc + '/' + p : p; paths.add(acc); });
  });
  // Conserver les dossiers vides créés explicitement (customFolders)
  (state.customFolders || []).forEach(function (p) { paths.add(normPath(p)); });
  const openState = state.folderOpen || {};
  state.folders = {};
  Array.from(paths).sort(function (a, b) { return a.localeCompare(b, 'fr'); }).forEach(function (path) {
    state.folders[path] = { name: path, docs: Object.values(state.docs).filter(function (d) { return d.folder === path; }).map(function (d) { return d.id; }) };
    if (!(path in openState)) openState[path] = true;
  });
  state.folderOpen = openState;
  state.customFolders = Array.from(paths);
}
async function saveRealFolders() {
  const map = {};
  Object.values(state.docs).forEach(function (d) { if (d.folder) map[d.id] = d.folder; });
  state.trash.forEach(function (t) { if (t.folder && !map[t.id]) map[t.id] = t.folder; });
  const keys = Object.keys(state.folders || {});
  state.customFolders = keys;
  await storage.setSetting(REAL_FOLDER_KEY, JSON.stringify(map));
  await storage.setSetting(REAL_CUSTOM_FOLDER_KEY, JSON.stringify(keys));
}
async function saveHistoryForDoc(id) {
  const d = state.docs[id];
  if (!d) return;
  try { await storage.setSetting('doc_history_' + id, JSON.stringify(d.history || [])); } catch (e) { /* ignore */ }
}
async function reloadRealState(keepDocId) {
  const summaries = await storage.listDocs(true);
  const all = [];
  for (const sum of summaries) {
    const full = await storage.loadDoc(sum.id);
    all.push(full || sum);
  }
  let docFolders = {};
  let customFolders = [];
  try { docFolders = JSON.parse(await storage.getSetting(REAL_FOLDER_KEY, '{}')) || {}; } catch (e) { docFolders = {}; }
  try { customFolders = JSON.parse(await storage.getSetting(REAL_CUSTOM_FOLDER_KEY, '[]')) || []; } catch (e) { customFolders = []; }
  state.docs = {};
  state.trash = [];
  for (const rec of all) {
    if (rec.deletedAt != null) {
      const parsed = realParseMarkdown(rec.markdown || '');
      state.trash.push({ id: rec.id, title: rec.title || 'Sans titre', folder: docFolders[rec.id] || null, deletedAt: fmtDate(rec.deletedAt), deletedAtTs: rec.deletedAt, toc: tocFromHtml(parsed.html), html: parsed.html, history: [] });
    } else {
      const doc = realDocFromRecord(rec, docFolders[rec.id] || null);
      doc.history = await loadRealHistory(rec.id);
      state.docs[rec.id] = doc;
    }
  }
  // dossiers personnalisés vides
  for (const c of customFolders) {
    const p = normPath(c);
    if (!p) continue;
    const parts = p.split('/'); let acc = '';
    parts.forEach(function (part) { acc = acc ? acc + '/' + part : part; if (!state.folders) state.folders = {}; });
  }
  rebuildRealFolders();
  for (const c of customFolders) {
    const p = normPath(c);
    if (p && !state.folders[p]) { state.folders[p] = { name: p, docs: [] }; state.folderOpen[p] = true; }
  }
  // Bibliothèque réelle
  const libFolders = {};
  try {
    const mf = JSON.parse(await storage.getSetting(REAL_MEDIA_FOLDER_KEY, '[]'));
    (Array.isArray(mf) ? mf : []).forEach(function (p) { const q = normPath(p); if (q) libFolders[q] = { name: q }; });
  } catch (e) { /* ignore */ }
  state.libFolders = libFolders;
  const libItems = [];
  try {
    const imgs = await storage.listImages();
    for (const meta of imgs) {
      const full = await storage.getImage(meta.id);
      if (!full || !full.data) continue;
      libItems.push({ id: meta.id, type: 'image', name: meta.name || 'Image', ext: 'IMG', folder: meta.folder || null, bytes: meta.size || 0, date: fmtDate(meta.createdAt || Date.now()), src: full.data });
    }
    const files = await storage.listAttachments();
    for (const meta of files) {
      const full = await storage.getAttachment(meta.id);
      if (!full) continue;
      const nm = String(meta.name || 'Fichier');
      const dot = nm.lastIndexOf('.');
      libItems.push({ id: meta.id, type: 'file', name: dot > 0 ? nm.slice(0, dot) : nm, ext: (dot > 0 ? nm.slice(dot + 1) : 'FICHIER').toUpperCase(), folder: meta.folder || null, bytes: meta.size || 0, date: fmtDate(meta.createdAt || Date.now()), src: full.data || null });
    }
  } catch (e) { console.error('Bibliothèque', e); }
  state.libItems = libItems;
  if (keepDocId && state.docs[keepDocId]) state.docId = keepDocId;
}
async function ensureRealWelcome() {
  if (Object.keys(state.docs).length) return;
  const text = '# Mon premier document\n\nBienvenue dans ScribeMD 9. Commencez à écrire ici.\n\n## Mise en forme\n\nVous pouvez écrire en *italique*, en **gras**, ou ajouter une citation.\n';
  const now = Date.now();
  const rec = { id: newId('doc'), title: 'Mon premier document', markdown: stripTitleLine(text), createdAt: now, updatedAt: now };
  await storage.saveDoc(rec);
  await reloadRealState(rec.id);
}
let realSaveQueue = Promise.resolve();
function scheduleRealSave() {
  clearTimeout(realSaveTimer);
  realSaveTimer = setTimeout(function () { flushRealSave().catch(function (e) { console.error(e); }); }, 500);
}
async function flushRealSave() {
  clearTimeout(realSaveTimer);
  realSaveTimer = null;
  const d = state.docs[state.docId];
  if (!d) return;
  if (state.view === 'text' && !state.historyMode && !state.trashMode) {
    ensureHeadingAnchors(docBody);
    d.html = docBody.innerHTML;
    d.title = (titleEl.textContent || '').replace(/\s+/g, ' ').trim() || 'Sans titre';
    const tmp = document.createElement('div');
    tmp.innerHTML = d.html;
    d.markdown = stripTitleLine(htmlToMarkdown(d.title, tmp));
  } else if (state.view === 'code') {
    d.markdown = stripTitleLine(String(codeView.value || ''));
  }
  d.toc = tocFromHtml(d.html || '');
  d.updatedAt = Date.now();
  realSaveQueue = realSaveQueue.then(async function () {
    await storage.saveDoc({ id: d.id, title: d.title, markdown: d.markdown || '', createdAt: d.createdAt || d.updatedAt, updatedAt: d.updatedAt, pinned: !!d.favorite });
    await storage.setSetting('last_doc_id', d.id);
    await saveRealFolders();
  }).catch(function (e) { console.error('sauvegarde', e); });
  await realSaveQueue;
  statusLeft.textContent = state.autosave ? 'Enregistré en local' : 'Enregistrement manuel';
}
function persistDoc() {
  const d = state.docs[state.docId];
  if (!d) return;
  if (state.view === 'text' && !state.historyMode && !state.trashMode) { ensureHeadingAnchors(docBody); d.html = docBody.innerHTML; }
  scheduleRealSave();
}
function renderDoc() {
  const d = state.docs[state.docId] || Object.values(state.docs)[0];
  if (!d) return;
  if (!state.docs[state.docId]) state.docId = d.id;
  titleEl.textContent = d.title || 'Sans titre';
  if (state.historyMode || state.trashMode) { updateStatus(); return; }
  docBody.innerHTML = d.html || '<p><br></p>';
  ensureHeadingAnchors(docBody);
  hydrateRealMedia(docBody);
  if (state.panel === 'relecture') applyDocReviewHighlights();
  if (state.view === 'code') {
    codeView.value = state.codeDraft != null ? state.codeDraft : htmlToMarkdown(d.title || 'Sans titre', docBody);
    resizeCode();
  }
  updateStatus();
  document.title = (d.title || 'Sans titre') + ' — ScribeMD 9';
}
function openDoc(id) {
  if (!state.docs[id]) return;
  flushRealSave().catch(function () {});
  if (state.historyMode) leaveHistoryModeForOther();
  if (state.trashMode) leaveTrashModeForOther();
  closeAllTransient(); closeLibrary(); closeLinkDialog(); closeFigureInspector();
  if (state.sidebarAutoHidden) { state.sidebarHidden = false; state.sidebarAutoHidden = false; }
  state.insertTarget = null; state.savedRange = null;
  state.docId = id; state.view = 'text'; state.panel = null; state.drawerOpen = false;
  state.markLoup = false; state.reviewMarks = false; state.reviewFixed = false; state.zen = false;
  state.codeDraft = null; state.beforeCode = null;
  renderAll();
  storage.setSetting('last_doc_id', id).catch(function () {});
  loadRealComments().then(renderPanelContent).catch(function () {});
  syncRealReviewComments(id).catch(function () {});
}
function addDoc(title, folder, html, opts) {
  const id = newId('doc');
  const now = Date.now();
  const contentHtml = html || '<p><br></p>';
  const tmp = document.createElement('div'); tmp.innerHTML = contentHtml;
  const md = stripTitleLine(htmlToMarkdown(title || 'Sans titre', tmp));
  const doc = { id, title: title || 'Sans titre', folder: normPath(folder) || null, favorite: false, hidden: false, toc: tocFromHtml(contentHtml), html: contentHtml, markdown: md, createdAt: now, updatedAt: now, history: [] };
  state.docs[id] = doc;
  if (doc.folder) rebuildRealFolders();
  storage.saveDoc({ id, title: doc.title, markdown: md, createdAt: now, updatedAt: now }).catch(function () {});
  scheduleRealSave();
  return id;
}
function newDoc(folder) {
  if (state.historyMode) leaveHistoryModeForOther();
  if (state.trashMode) leaveTrashModeForOther();
  flushRealSave().catch(function () {});
  const f = normPath(folder) || null;
  const id = addDoc('Sans titre', f, '<p><br></p>');
  if (f) { rebuildRealFolders(); state.folderOpen[f] = true; }
  state.docId = id; state.scenario = 'base'; state.view = 'text'; state.panel = null;
  state.markLoup = false; state.reviewMarks = false; state.drawerOpen = false;
  state.sidebarAutoHidden = false; state.sidebarHidden = state.size === 'small';
  closeAllTransient();
  renderAll();
  flushRealSave().catch(function () {});
  setTimeout(function () { docBody.focus({ preventScroll: true }); const p = docBody.querySelector('p') || docBody; setCaretAtEnd(p); }, 30);
  showToast(f ? 'Nouveau document dans « ' + folderLabel(f) + ' »' : 'Nouveau document');
  loadRealComments().catch(function () {});
}
async function realPrompt(title, message, value, okLabel) {
  return new Promise(function (resolve) {
    closeAllTransient();
    const layer = document.createElement('div');
    layer.className = 'overlay warm-overlay real-modal-overlay';
    layer.innerHTML = '<div class="real-modal-card" role="dialog" aria-modal="true"><h2>' + esc(title || '') + '</h2>' +
      (message ? '<p class="real-modal-msg">' + esc(message) + '</p>' : '') +
      '<input class="real-modal-input" type="text" value="' + esc(value == null ? '' : value) + '" aria-label="' + esc(title || '') + '">' +
      '<div class="real-modal-actions"><button type="button" class="btn-ghost" data-real-cancel>Annuler</button><button type="button" class="btn-primary" data-real-ok>' + esc(okLabel || 'Valider') + '</button></div></div>';
    document.body.appendChild(layer);
    const input = layer.querySelector('.real-modal-input');
    const finish = function (val) { layer.remove(); resolve(val); };
    layer.querySelector('[data-real-cancel]').addEventListener('click', function () { finish(null); });
    layer.querySelector('[data-real-ok]').addEventListener('click', function () { finish(input.value); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); finish(input.value); } else if (e.key === 'Escape') { e.preventDefault(); finish(null); } });
    layer.addEventListener('mousedown', function (e) { if (e.target === layer) finish(null); });
    setTimeout(function () { input.focus(); input.select(); }, 20);
  });
}
function realConfirm(title, message, okLabel) {
  return new Promise(function (resolve) {
    closeAllTransient();
    const layer = document.createElement('div');
    layer.className = 'overlay warm-overlay real-modal-overlay';
    layer.innerHTML = '<div class="real-modal-card" role="dialog" aria-modal="true"><h2>' + esc(title || '') + '</h2><p class="real-modal-msg">' + esc(message || '') + '</p>' +
      '<div class="real-modal-actions"><button type="button" class="btn-ghost" data-real-cancel>Annuler</button><button type="button" class="btn-primary" data-real-ok>' + esc(okLabel || 'Confirmer') + '</button></div></div>';
    document.body.appendChild(layer);
    const finish = function (val) { layer.remove(); resolve(val); };
    layer.querySelector('[data-real-cancel]').addEventListener('click', function () { finish(false); });
    layer.querySelector('[data-real-ok]').addEventListener('click', function () { finish(true); });
    layer.addEventListener('mousedown', function (e) { if (e.target === layer) finish(false); });
  });
}
async function renameDoc(docId, newTitle) {
  const d = state.docs[docId];
  if (!d) return;
  let t;
  if (newTitle !== undefined) {
    t = String(newTitle).trim();
  } else {
    const next = await realPrompt('Renommer le document', '', d.title || 'Sans titre', 'Renommer');
    if (next === null) return;
    t = String(next).trim();
  }
  if (!t) return;
  d.title = t;
  d.updatedAt = Date.now();
  if (docId === state.docId) { titleEl.textContent = t; document.title = t + ' — ScribeMD 9'; }
  await storage.saveDoc({ id: d.id, title: t, markdown: d.markdown || '', createdAt: d.createdAt, updatedAt: d.updatedAt, pinned: !!d.favorite });
  renderSidebar(); renderPanelContent(); updateStatus();
  showToast('Document renommé');
}
async function newFolder(parentFolder) {
  const parent = normPath(parentFolder);
  rebuildRealFolders();
  let defaultName = 'Nouveau dossier';
  let n = 2;
  while (state.folders[parent ? parent + '/' + defaultName : defaultName]) defaultName = 'Nouveau dossier ' + (n++);
  const answer = await realPrompt('Nouveau dossier', parent ? 'Sous-dossier dans « ' + parent + ' »' : 'Nom du dossier', defaultName, 'Créer');
  if (answer === null) return;
  const name = normPath(answer).replace(/\//g, ' ');
  if (!name) return;
  const path = parent ? parent + '/' + name : name;
  rebuildRealFolders();
  if (state.folders[path]) { showToast('Ce dossier existe déjà : ' + path); return; }
  state.folders[path] = { name: path, docs: [] };
  state.folderOpen[path] = true;
  if (parent) state.folderOpen[parent] = true;
  state.customFolders = Object.keys(state.folders);
  await saveRealFolders();
  renderSidebar();
  showToast(parent ? 'Sous-dossier créé : ' + path : 'Dossier créé : ' + path);
}
async function renameFolder(folderId, newTitle) {
  const oldPath = normPath(folderId);
  const f = state.folders[oldPath];
  if (!f) return;
  let answer;
  if (newTitle !== undefined) {
    answer = newTitle;
  } else {
    answer = await realPrompt('Renommer le dossier', '', oldPath, 'Renommer');
    if (answer === null) return;
  }
  const name = normPath(answer).replace(/\//g, ' ');
  if (!name) return;
  const parent = folderParentPath(oldPath);
  const newPath = parent ? parent + '/' + name : name;
  if (newPath === oldPath) return;
  if (state.folders[newPath] && newPath !== oldPath) { showToast('Un dossier « ' + name + ' » existe déjà ici'); return; }
  Object.values(state.docs).forEach(function (d) {
    if (!d.folder) return;
    if (d.folder === oldPath) d.folder = newPath;
    else if (d.folder.indexOf(oldPath + '/') === 0) d.folder = newPath + d.folder.slice(oldPath.length);
  });
  (state.trash || []).forEach(function (t) {
    if (!t.folder) return;
    if (t.folder === oldPath) t.folder = newPath;
    else if (t.folder.indexOf(oldPath + '/') === 0) t.folder = newPath + t.folder.slice(oldPath.length);
  });
  state.customFolders = (state.customFolders || []).map(function (p) {
    const q = normPath(p);
    if (q === oldPath) return newPath;
    if (q.indexOf(oldPath + '/') === 0) return newPath + q.slice(oldPath.length);
    return q;
  });
  const open = {};
  Object.keys(state.folderOpen || {}).forEach(function (k) {
    if (k === oldPath || k.indexOf(oldPath + '/') === 0) open[newPath + k.slice(oldPath.length)] = state.folderOpen[k];
    else open[k] = state.folderOpen[k];
  });
  state.folderOpen = open;
  rebuildRealFolders();
  await saveRealFolders();
  await Promise.all(Object.values(state.docs).map(function (d) { return storage.saveDoc({ id: d.id, title: d.title, markdown: d.markdown || '', createdAt: d.createdAt, updatedAt: d.updatedAt, pinned: !!d.favorite }); }));
  renderSidebar(); showToast('Dossier renommé');
}
async function duplicateDoc(docId) {
  const d = state.docs[docId];
  if (!d) return;
  const id = addDoc(d.title + ' (copie)', d.folder, d.html);
  const copy = state.docs[id];
  copy.markdown = d.markdown || '';
  await storage.saveDoc({ id, title: copy.title, markdown: copy.markdown, createdAt: copy.createdAt, updatedAt: copy.updatedAt });
  renderSidebar();
  showToast('Document dupliqué');
}
async function moveDoc(docId, targetFolder) {
  const d = state.docs[docId];
  if (!d) return;
  d.folder = normPath(targetFolder) || null;
  d.hidden = false;
  rebuildRealFolders();
  await saveRealFolders();
  renderSidebar();
  showToast('Déplacé vers « ' + folderLabel(d.folder) + ' »');
}
async function moveFolder(folderId, targetParent) {
  const path = normPath(folderId);
  if (!path) return;
  const parent = normPath(targetParent) || '';
  if (parent === path || parent.indexOf(path + '/') === 0) { showToast('Impossible de déplacer un dossier dans lui-même'); return; }
  if (parent === folderParentPath(path)) return;
  const leaf = path.split('/').pop();
  const next = parent ? parent + '/' + leaf : leaf;
  if (state.folders && state.folders[next] && next !== path) { showToast('Un dossier « ' + leaf + ' » existe déjà à cet endroit'); return; }
  Object.values(state.docs || {}).forEach(function (d) {
    if (!d.folder) return;
    if (d.folder === path) d.folder = next;
    else if (d.folder.indexOf(path + '/') === 0) d.folder = next + d.folder.slice(path.length);
  });
  (state.trash || []).forEach(function (t) {
    if (!t.folder) return;
    if (t.folder === path) t.folder = next;
    else if (t.folder.indexOf(path + '/') === 0) t.folder = next + t.folder.slice(path.length);
  });
  state.customFolders = (state.customFolders || []).map(function (p) {
    const q = normPath(p);
    if (q === path) return next;
    if (q.indexOf(path + '/') === 0) return next + q.slice(path.length);
    return q;
  });
  const open = {};
  Object.keys(state.folderOpen || {}).forEach(function (k) {
    if (k === path || k.indexOf(path + '/') === 0) open[next + k.slice(path.length)] = state.folderOpen[k];
    else open[k] = state.folderOpen[k];
  });
  state.folderOpen = open;
  rebuildRealFolders();
  await saveRealFolders();
  renderSidebar();
  showToast('Dossier déplacé vers « ' + folderLabel(parent || null) + ' »');
}
async function favoriteDoc(docId) {
  const d = state.docs[docId];
  if (!d) return;
  d.favorite = !d.favorite;
  try { await storage.setPinned(docId, d.favorite); } catch (e) { /* ignore */ }
  renderSidebar();
  showToast(d.favorite ? 'Épinglé à la racine' : 'Retiré des favoris');
}
async function trashDoc(docId) {
  const d = state.docs[docId];
  if (!d) return;
  await flushRealSave().catch(function () {});
  await storage.saveDoc({ id: d.id, title: d.title, markdown: d.markdown || '', createdAt: d.createdAt, updatedAt: d.updatedAt, pinned: !!d.favorite });
  await storage.trashDoc(docId);
  const wasCurrent = state.docId === docId;
  await reloadRealState(wasCurrent ? null : state.docId);
  if (wasCurrent) {
    const next = Object.values(state.docs)[0];
    if (next) { state.docId = next.id; state.view = 'text'; state.panel = null; }
  }
  renderAll();
  showToast('« ' + d.title + ' » mise à la corbeille');
}
async function deleteFolder(folderId) {
  const path = normPath(folderId);
  if (!path) return;
  const parent = folderParentPath(path);
  const lift = function (p) { return parent ? parent + '/' + p.slice(path.length + 1) : p.slice(path.length + 1); };
  Object.values(state.docs).forEach(function (d) {
    if (!d.folder) return;
    if (d.folder === path) d.folder = parent || null;
    else if (d.folder.indexOf(path + '/') === 0) d.folder = lift(d.folder);
  });
  state.customFolders = (state.customFolders || []).map(function (p) { return normPath(p); }).filter(function (p) { return p && p !== path; }).map(function (p) { return p.indexOf(path + '/') === 0 ? lift(p) : p; });
  const open = {};
  Object.keys(state.folderOpen || {}).forEach(function (k) {
    if (k === path) return;
    if (k.indexOf(path + '/') === 0) open[lift(k)] = state.folderOpen[k];
    else open[k] = state.folderOpen[k];
  });
  state.folderOpen = open;
  rebuildRealFolders();
  await saveRealFolders();
  await Promise.all(Object.values(state.docs).map(function (d) { return storage.saveDoc({ id: d.id, title: d.title, markdown: d.markdown || '', createdAt: d.createdAt, updatedAt: d.updatedAt, pinned: !!d.favorite }); }));
  renderSidebar();
  showToast('Dossier « ' + path + ' » supprimé — documents déplacés vers le parent');
}
async function restoreTrashItem(id) {
  const t = state.trash.find(function (x) { return x.id === id; });
  if (!t) return;
  await storage.restoreDoc(id);
  await reloadRealState(state.docId);
  if (state.trashMode) { state.trashSelected = state.trash.length ? state.trash[0].id : null; renderSidebar(); renderTrashView(); }
  else renderAll();
  showToast('« ' + t.title + ' » restauré');
}
async function purgeTrashItem(id) {
  const t = state.trash.find(function (x) { return x.id === id; });
  if (!t) return;
  await storage.deleteDoc(id);
  await reloadRealState(state.docId);
  state.trashSelected = state.trash.length ? state.trash[0].id : null;
  renderSidebar(); renderTrashView();
  showToast('« ' + t.title + ' » supprimé définitivement');
}
async function emptyTrash() {
  if (!state.trash.length) return;
  const ok = await realConfirm('Vider la corbeille', 'Tous les documents de la corbeille seront supprimés définitivement.', 'Vider la corbeille');
  if (!ok) return;
  const ids = state.trash.map(function (t) { return t.id; });
  for (const id of ids) await storage.deleteDoc(id);
  await reloadRealState(state.docId);
  state.trashSelected = null;
  renderSidebar(); renderTrashView();
  showToast(ids.length + ' document' + (ids.length > 1 ? 's' : '') + ' supprimé' + (ids.length > 1 ? 's' : '') + ' définitivement');
}
function captureVersion(auto, label) {
  const d = state.docs[state.docId];
  if (!d) return null;
  if (!Array.isArray(d.history)) d.history = [];
  const html = docBody.innerHTML;
  const latest = d.history[0];
  if (auto && latest && latest.html === html) return null;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const v = { id: 'v-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), ts: auto ? 'Aujourd’hui, ' + hh + ':' + mm : 'À l’instant', label: label || (auto ? 'Automatique' : 'Version manuelle'), auto: !!auto, html };
  d.history.unshift(v);
  if (d.history.length > 30) d.history.length = 30;
  state.historySelected = v.id;
  saveHistoryForDoc(d.id).catch(function () {});
  return v;
}
function restoreHistoryVersion(id) {
  const d = state.docs[state.docId];
  if (!d || !Array.isArray(d.history)) return;
  const v = d.history.find(function (x) { return x.id === id; });
  if (!v) return;
  const currentHtml = docBody.innerHTML;
  if (currentHtml !== v.html && !(d.history[0] && d.history[0].label === 'Avant restauration' && d.history[0].html === currentHtml)) {
    d.history.unshift({ id: 'v-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), ts: 'À l’instant', label: 'Avant restauration', auto: false, html: currentHtml });
    if (d.history.length > 30) d.history.length = 30;
  }
  d.html = v.html || '<p><br></p>';
  closeFigureInspector();
  state.markLoup = false; state.reviewMarks = false;
  if (state.historyMode) leaveHistoryModeForOther();
  if (state.trashMode) leaveTrashModeForOther();
  renderDoc(); updateStatus(); applyChrome();
  saveHistoryForDoc(d.id).catch(function () {});
  scheduleRealSave();
  showToast('Version restaurée — l’état précédent est conservé');
}
function deleteHistoryVersion(id) {
  const d = state.docs[state.docId];
  if (!d || !Array.isArray(d.history)) return;
  d.history = d.history.filter(function (x) { return x.id !== id; });
  if (state.historySelected === id) state.historySelected = d.history[0] ? d.history[0].id : null;
  saveHistoryForDoc(d.id).catch(function () {});
  renderHistorySidebar();
}
async function annotateHistoryVersion(id) {
  const d = state.docs[state.docId];
  if (!d || !Array.isArray(d.history)) return;
  const v = d.history.find(function (x) { return x.id === id; });
  if (!v) return;
  const note = await realPrompt('Annoter cette version', '', v.note || '', 'Enregistrer');
  if (note === null) return;
  v.note = String(note).trim();
  saveHistoryForDoc(d.id).catch(function () {});
  renderHistorySidebar();
}
async function importFile() {
  openImportDialog();
}
function currentRealMarkdown() {
  const d = state.docs[state.docId];
  if (!d) return '';
  if (state.view === 'code') return stripTitleLine(String(codeView.value || ''));
  const tmp = document.createElement('div'); tmp.innerHTML = docBody.innerHTML;
  return stripTitleLine(htmlToMarkdown(d.title || 'Sans titre', tmp));
}
function realDownloadBlob(filename, content, mime) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
}
function safeRealName(s) { return String(s || 'document').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'document'; }
async function exportRealDoc(docId, folderId, format) {
  const fmt = String(format || 'md').toLowerCase();
  let docs = [];
  let baseName = 'document';
  if (folderId) {
    await flushRealSave().catch(function () {});
    const f = normPath(folderId);
    docs = Object.values(state.docs).filter(function (d) { return d.folder === f || (d.folder && d.folder.indexOf(f + '/') === 0); });
    baseName = safeRealName('dossier-' + (f || 'racine').replace(/\//g, '-'));
    if (!docs.length) { showToast('Aucun document dans ce dossier'); return; }
  } else {
    const d = state.docs[docId || state.docId];
    if (!d) return;
    if (!docId && !folderId) await flushRealSave().catch(function () {});
    docs = [d];
    baseName = safeRealName(d.title || 'document');
  }
  let content = '';
  if (docs.length === 1) {
    const d = docs[0];
    const md = (docId && docId !== state.docId) || folderId ? (d.markdown || '') : currentRealMarkdown();
    if (fmt === 'md') { realDownloadBlob(safeRealName(d.title || 'document') + '.md', '# ' + (d.title || 'Sans titre') + '\n\n' + md + '\n', 'text/markdown;charset=utf-8'); }
    else if (fmt === 'html') realDownloadBlob(safeRealName(d.title || 'document') + '.html', markdownToHtml(d.title, md), 'text/html;charset=utf-8');
    else if (fmt === 'docx') realDownloadBlob(safeRealName(d.title || 'document') + '.docx', await markdownToDocx(d.title, md), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    else if (fmt === 'odt') realDownloadBlob(safeRealName(d.title || 'document') + '.odt', await markdownToOdt(d.title, md), 'application/vnd.oasis.opendocument.text');
    else if (fmt === 'rtf') realDownloadBlob(safeRealName(d.title || 'document') + '.rtf', markdownToRtf(d.title, md), 'application/rtf');
    else if (fmt === 'pdf') realDownloadBlob(safeRealName(d.title || 'document') + '.pdf', await markdownToPdf(d.title, md), 'application/pdf');
    else if (fmt === 'tex') realDownloadBlob(safeRealName(d.title || 'document') + '.tex', markdownToLatex(d.title, md), 'application/x-tex');
    else if (fmt === 'epub') realDownloadBlob(safeRealName(d.title || 'document') + '.epub', await markdownToEpub(d.title, md), 'application/epub+zip');
    showToast('Export ' + fmt.toUpperCase() + ' : ' + safeRealName(d.title || 'document'));
    return;
  }
  if (fmt !== 'md') { showToast('Export de dossier : Markdown uniquement pour le moment'); return; }
  content = docs.map(function (d) { return '# ' + (d.title || 'Sans titre') + '\n\n' + (d.markdown || '') + '\n'; }).join('\n\n---\n\n');
  realDownloadBlob(baseName + '.md', content, 'text/markdown;charset=utf-8');
  showToast('Export Markdown du dossier : ' + docs.length + ' document(s)');
}
async function downloadMd(docId) { await exportRealDoc(docId, null, 'md'); }
function exportSubmenu(docId) {
  return [{ label: 'Exporter…', action: 'export', payload: docId ? { docId } : {} }];
}

/* ---------- Réglages réels ---------- */
async function loadRealSettings() {
  const s = state.settings || (state.settings = {});
  s.open = false; s.tab = 'ecriture';
    state.uiHeaderVisible = {};
    for (const id of ['searchBtn', 'newBtn', 'reviewBtn', 'codeBtn', 'menuBtn']) {
      state.uiHeaderVisible[id] = (await storage.getSetting('ui_header_' + id, 'true')) !== 'false';
    }
  try {
    state.autosave = (await storage.getSetting('ui_autosave', 'true')) !== 'false';
    state.typewriter = (await storage.getSetting('ui_recenterCursor', 'false')) === 'true';
    state.spell = (await storage.getSetting('ui_spell', 'true')) !== 'false';
    state.realFont = await storage.getSetting('ui_font', "'Segoe UI', system-ui, sans-serif");
    state.realSize = parseInt(await storage.getSetting('ui_size', '17'), 10) || 17;
    state.realWidth = parseInt(await storage.getSetting('ui_width', '680'), 10) || 680;
    state.realLeading = (await storage.getSetting('ui_leading', '1.65')) || '1.65';
    state.sidebarWidth = parseInt(await storage.getSetting('ui_sidebar_width', '304'), 10) || 304;
    state.realAccent = await storage.getSetting('ui_accent', 'Encre');
    state.realDensity = await storage.getSetting('ui_density', 'Confortable');
    state.realSidecar = (await storage.getSetting('sidecarComments', 'true')) !== 'false';
    state.realSidecarImages = (await storage.getSetting('sidecarImages', 'true')) !== 'false';
    try {
      const rawLogo = await storage.getSetting('ui_logo_links', '');
      const parsed = rawLogo ? JSON.parse(rawLogo) : null;
      state.logoLinks = Array.isArray(parsed) && parsed.length === 10 ? parsed : defaultLogoLinks();
      renderLogoLinksGrid();
    } catch (e) { state.logoLinks = defaultLogoLinks(); }
    state.realExport = await storage.getSetting('exportFormat', '.docx');
    state.realTheme = await storage.getSetting('ui_theme', localStorage.getItem(THEME_KEY) || 'light');
    state.autoRetract = (await storage.getSetting('ui_auto_retract', 'true')) !== 'false';
    state.autosave = state.autosave !== false;
  } catch (e) { /* valeurs par defaut */ }
}
function applyRealSettings() {
  app.style.setProperty('--editor-font', state.realFont || "'Segoe UI', system-ui, sans-serif");
  app.style.setProperty('--editor-size', (state.realSize || 17) + 'px');
  app.style.setProperty('--page-width', (state.realWidth || 680) + 'px');
  app.style.setProperty('--editor-leading', state.realLeading || '1.65');
  app.dataset.accent = String(state.realAccent || 'Encre').toLowerCase();
  app.classList.toggle('density-compact', String(state.realDensity || '').toLowerCase() === 'compacte');
  const setVal = function (id, val) { const el = document.getElementById(id); if (el) el.value = String(val); };
  const setChk = function (id, val) { const el = document.getElementById(id); if (el) el.checked = Boolean(val); };
  setVal('setSize', state.realSize || 17);
  setVal('setWidth', state.realWidth || 680);
  setVal('setAccent', state.realAccent || 'Encre');
  setVal('setDensity', state.realDensity || 'Confortable');
  const expValue = state.realExport && state.realExport.indexOf('.md') < 0 ? state.realExport : '.docx';
  state.realExport = expValue;
  setVal('setExport', expValue);
  setChk('setSpell', state.spell !== false);
  setChk('setTypewriter', !!state.typewriter);
  setChk('setAutosave', state.autosave !== false);
  setChk('setSidecar', state.realSidecar !== false);
  setChk('setSidecarImages', state.realSidecarImages !== false);
  setVal('setLineHeight', state.realLeading || '1.65');
  const colVal = ['240', '304', '380', '460'].indexOf(String(state.sidebarWidth)) >= 0 ? String(state.sidebarWidth) : '304';
  setVal('setColWidth', colVal);
  applySidebarWidth();
  setVal('setTheme', state.realTheme === 'dark' ? 'dark' : 'light');
  applyTheme(state.realTheme === 'dark' ? 'dark' : 'light', { silent: true });
  const fontSel = document.getElementById('setFont');
  if (fontSel && state.realFont) {
    let found = false;
    for (const opt of Array.from(fontSel.options)) { if (opt.value === state.realFont) { found = true; break; } }
    if (!found) { const opt = document.createElement('option'); opt.value = state.realFont; opt.textContent = state.realFont.split(',')[0].replace(/['"]/g, ''); fontSel.appendChild(opt); }
    fontSel.value = state.realFont;
  }
  for (const id of ['searchBtn', 'newBtn', 'reviewBtn', 'codeBtn', 'menuBtn']) {
    const cb = document.getElementById('hdr-toggle-' + id);
    if (cb) cb.checked = state.uiHeaderVisible[id] !== false;
  }
  applyHeaderVisibility();
  updateStatus();
}
function bindRealSettings() {
  const on = function (id, ev, fn) { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };
  on('setFont', 'change', function (e) { state.realFont = e.target.value; storage.setSetting('ui_font', state.realFont).catch(function () {}); applyRealSettings(); showToast('Police : ' + e.target.options[e.target.selectedIndex].text); });
  on('setSize', 'change', function (e) { state.realSize = parseInt(e.target.value, 10) || 17; storage.setSetting('ui_size', String(state.realSize)).catch(function () {}); applyRealSettings(); });
  on('setWidth', 'change', function (e) { state.realWidth = parseInt(e.target.value, 10) || 680; storage.setSetting('ui_width', String(state.realWidth)).catch(function () {}); applyRealSettings(); });
  on('setSpell', 'change', function (e) { state.spell = e.target.checked; storage.setSetting('ui_spell', String(state.spell)).catch(function () {}); });
  on('setTypewriter', 'change', function (e) { state.typewriter = e.target.checked; storage.setSetting('ui_recenterCursor', String(state.typewriter)).catch(function () {}); });
  on('setAutosave', 'change', function (e) { state.autosave = e.target.checked; storage.setSetting('ui_autosave', String(state.autosave)).catch(function () {}); updateStatus(); });
  on('setTheme', 'change', function (e) { state.realTheme = e.target.value === 'dark' ? 'dark' : 'light'; storage.setSetting('ui_theme', state.realTheme).catch(function () {}); applyTheme(state.realTheme, { silent: true }); });
  on('setAccent', 'change', function (e) { state.realAccent = e.target.value; storage.setSetting('ui_accent', state.realAccent).catch(function () {}); applyRealSettings(); showToast('Accent : ' + state.realAccent); });
  on('setDensity', 'change', function (e) { state.realDensity = e.target.value; storage.setSetting('ui_density', state.realDensity).catch(function () {}); applyRealSettings(); showToast('Densité : ' + state.realDensity); });
  on('setSidecar', 'change', function (e) { state.realSidecar = e.target.checked; storage.setSetting('sidecarComments', String(state.realSidecar)).catch(function () {}); });
  on('setSidecarImages', 'change', function (e) { state.realSidecarImages = e.target.checked; storage.setSetting('sidecarImages', String(state.realSidecarImages)).catch(function () {}); });
  on('setLineHeight', 'change', function (e) { state.realLeading = e.target.value; app.style.setProperty('--editor-leading', state.realLeading); storage.setSetting('ui_leading', state.realLeading).catch(function () {}); showToast('Interligne : ' + state.realLeading); });
  on('setColWidth', 'change', function (e) { state.sidebarWidth = parseInt(e.target.value, 10) || 304; applySidebarWidth(); storage.setSetting('ui_sidebar_width', String(state.sidebarWidth)).catch(function () {}); showToast('Largeur de colonne : ' + state.sidebarWidth + ' px'); });
  for (const id of ['searchBtn', 'newBtn', 'reviewBtn', 'codeBtn', 'menuBtn']) {
    on('hdr-toggle-' + id, 'change', function (e) { setHeaderVisible(id, e.target.checked); });
  }
  on('setExport', 'change', function (e) { state.realExport = e.target.value; storage.setSetting('exportFormat', state.realExport).catch(function () {}); });
  // Sauvegarde des saisies titre / corps (débounce)
  titleEl.addEventListener('input', scheduleRealSave);
  docBody.addEventListener('input', scheduleRealSave);
  codeView.addEventListener('input', scheduleRealSave);
}
/* ---------- Dictionnaire (panneau droit) ---------- */
function renderDictionaryEntry(word) {
  const host = document.getElementById('dictContent');
  if (!host) return;
  const key = normalizeWord(cleanWordToken(word));
  if (!key) { host.innerHTML = '<p class="panel-note">Double-cliquez sur un mot du texte ou saisissez un mot pour afficher sa définition complète, son étymologie, ses synonymes, sa famille et des mots proches.</p>'; return; }
  if (!lexiqueData || !synonymsData) {
    host.innerHTML = '<p class="panel-note">Chargement du dictionnaire…</p>';
    ensureDictionaryData().then(function () { const input = document.getElementById('dictQuery'); if (normalizeWord(cleanWordToken((input && input.value) || word)) === key) renderDictionaryEntry(word); });
    return;
  }
  const found = findDictionaryEntry(lexiqueData, word);
  const displayWord = found ? found.key : cleanWordToken(word).toLocaleLowerCase('fr');
  const entry = found ? found.entry : null;
  const syns = dictionarySynonyms(synonymsData, displayWord);
  const chips = function (list) { return list.map(function (w) { return '<button type="button" class="dict-chip" data-dict-word="' + esc(w) + '">' + esc(w) + '</button>'; }).join(''); };
  const section = function (title, body) { return '<div class="dict-section"><div class="dict-section-title">' + title + '</div>' + body + '</div>'; };
  let html = '<div class="dict-word">' + esc(displayWord) + '</div>';
  if (entry) {
    html += section('Définition <span>(Littré)</span>', entry.d ? '<p class="dict-def">' + esc(entry.d) + '</p>' : '<p class="panel-note">Aucune définition disponible.</p>');
    if (entry.e) html += section('Étymologie <span>(Littré)</span>', '<p class="dict-etymology">' + esc(entry.e) + '</p>');
    html += section('Synonymes', syns.length ? '<div class="dict-chips">' + chips(syns) + '</div>' : '<p class="panel-note">Aucun synonyme connu.</p>');
    if (Array.isArray(entry.f) && entry.f.length) html += section('Famille / dérivés', '<div class="dict-chips">' + chips(entry.f) + '</div>');
    if (Array.isArray(entry.p) && entry.p.length) html += section('Mots proches / paronymes', '<div class="dict-chips">' + chips(entry.p) + '</div>');
  } else {
    html += '<p class="panel-note">Aucune entrée pour « ' + esc(displayWord) + ' » dans le lexique local.</p>';
    if (syns.length) html += section('Synonymes', '<div class="dict-chips">' + chips(syns) + '</div>');
    const nearby = nearbyDictionaryWords(lexiqueData, key, 12);
    if (nearby.length) html += section('Mots proches dans le lexique', '<div class="dict-chips">' + chips(nearby) + '</div>');
  }
  host.innerHTML = html;
}
function openDictionaryWord(word) {
  const val = cleanWordToken(word || '');
  state.dictWord = val;
  const input = document.getElementById('dictQuery');
  if (input) input.value = val;
  if (state.panel !== 'dictionnaire') openPanel('dictionnaire');
  else { renderDictionaryEntry(val); applyChrome(); }
  if (val) ensureDictionaryData().then(function () { renderDictionaryEntry(val); });
}
/* ---------- Commentaires et lien public de relecture ---------- */
async function loadRealComments() {
  if (!state.docId) { realComments = []; realReviewFlags = []; return; }
  try {
    const raw = JSON.parse(await storage.getSetting('doc_comments_' + state.docId, '[]'));
    realComments = Array.isArray(raw) ? raw.filter(function (c) { return c && typeof c.message === 'string'; }).map(normalizeComment) : [];
  } catch (e) { realComments = []; }
  realReviewFlags = [];
  try {
    const rawFlags = JSON.parse(await storage.getSetting('doc_review_flags_' + state.docId, '[]'));
    realReviewFlags = Array.isArray(rawFlags) ? rawFlags.filter(function (f) { return f && f.quote; }) : [];
  } catch (e) { realReviewFlags = []; }
}
async function saveRealComments() {
  if (!state.docId) return;
  await storage.setSetting('doc_comments_' + state.docId, JSON.stringify(realComments));
}
async function saveRealReviewFlags() {
  if (!state.docId) return;
  await storage.setSetting('doc_review_flags_' + state.docId, JSON.stringify(realReviewFlags));
}
function docTextNodes(root) {
  const nodes = []; let full = '';
  if (!root) return { nodes: nodes, full: full };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (!n.nodeValue || !n.nodeValue.length) continue;
    const pe = n.parentElement;
    if (pe && pe.closest && pe.closest('.doc-figure,.doc-attachment')) continue;
    nodes.push({ node: n, start: full.length });
    full += n.nodeValue;
  }
  return { nodes: nodes, full: full };
}
function rangeFromOffsets(nodes, start, end) {
  const locate = function (offset) {
    for (let i = 0; i < nodes.length; i++) {
      const info = nodes[i]; const len = info.node.nodeValue.length;
      if (offset >= info.start && offset <= info.start + len) return { node: info.node, offset: offset - info.start };
    }
    return null;
  };
  const a = locate(start), b = locate(end);
  if (!a || !b) return null;
  try { const r = document.createRange(); r.setStart(a.node, a.offset); r.setEnd(b.node, b.offset); return r; } catch (e) { return null; }
}
function escapeRx(value) {
  const special = '.^$*+?()[]{}|' + String.fromCharCode(92);
  const bs = String.fromCharCode(92);
  let out = '';
  for (const ch of String(value)) out += special.indexOf(ch) >= 0 ? bs + ch : ch;
  return out;
}
function rangesForTerm(root, term, wholeWord) {
  const out = []; const needle = String(term || '');
  if (!root || !needle) return out;
  const data = docTextNodes(root); if (!data.full) return out;
  const rx = escapeRx(needle);
  const bs = String.fromCharCode(92);
  let pattern;
  try { pattern = wholeWord ? new RegExp('(?<![' + bs + 'p{L}' + bs + 'p{N}])' + rx + '(?![' + bs + 'p{L}' + bs + 'p{N}])', 'giu') : new RegExp(rx, 'gi'); }
  catch (e) { pattern = new RegExp(rx, 'gi'); }
  let m;
  while ((m = pattern.exec(data.full))) {
    const r = rangeFromOffsets(data.nodes, m.index, m.index + m[0].length);
    if (r) out.push(r);
    if (m.index === pattern.lastIndex) pattern.lastIndex += 1;
  }
  return out;
}
function findQuoteRange(root, quote) {
  const q = String(quote || '').trim();
  if (!root || !q) return null;
  const data = docTextNodes(root); if (!data.full) return null;
  let idx = data.full.indexOf(q); let len = q.length;
  if (idx === -1) {
    const bs = String.fromCharCode(92);
    const parts = q.replace(String.fromCharCode(9), ' ').replace(String.fromCharCode(10), ' ').replace(String.fromCharCode(13), ' ').split(' ').filter(Boolean).map(escapeRx);
    if (!parts.length) return null;
    const m = new RegExp(parts.join(bs + 's+')).exec(data.full);
    if (!m) return null;
    idx = m.index; len = m[0].length;
  }
  return rangeFromOffsets(data.nodes, idx, idx + len);
}
function clearDocReviewHighlights() {
  if (!window.CSS || !CSS.highlights || typeof CSS.highlights.delete !== 'function') return;
  try { CSS.highlights.delete('md-comment'); CSS.highlights.delete('md-review-flag'); } catch (e) { /* ignore */ }
}
function applyDocReviewHighlights() {
  if (!window.CSS || !CSS.highlights || typeof Highlight === 'undefined') return;
  clearDocReviewHighlights();
  if (state.panel !== 'relecture' || state.view !== 'text' || state.historyMode || state.trashMode) return;
  const comments = new Highlight(); let cn = 0;
  realComments.filter(function (c) { return !c.resolved && c.quote; }).forEach(function (c) {
    rangesForTerm(docBody, c.quote, false).forEach(function (r) { comments.add(r); cn += 1; });
  });
  const flags = new Highlight(); let fn = 0;
  realReviewFlags.forEach(function (f) {
    rangesForTerm(docBody, f.quote, false).forEach(function (r) { flags.add(r); fn += 1; });
  });
  try { if (cn > 0) CSS.highlights.set('md-comment', comments); if (fn > 0) CSS.highlights.set('md-review-flag', flags); } catch (e) { /* ignore */ }
}
function addReviewFlagFromSelection() {
  let quote = '';
  try { const sel = window.getSelection(); if (sel && !sel.isCollapsed) quote = String(sel.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ }
  if (!quote && state.savedRange) { try { quote = String(state.savedRange.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ } }
  if (!quote) { showToast('Sélectionnez d’abord un passage'); return; }
  if (!realReviewFlags.some(function (f) { return f.quote === quote; })) realReviewFlags.push({ id: newId('rf'), quote: quote, createdAt: Date.now() });
  saveRealReviewFlags().then(function () { if (state.panel !== 'relecture') openPanel('relecture'); else renderPanelContent(); applyDocReviewHighlights(); showToast('Passage surligné à revoir'); });
}
function removeReviewFlag(id) {
  realReviewFlags = realReviewFlags.filter(function (f) { return f.id !== id; });
  saveRealReviewFlags().then(function () { renderPanelContent(); applyDocReviewHighlights(); showToast('Surlignage retiré'); });
}
async function applyRealCommentProposal(id) {
  const c = realComments.find(function (x) { return x.id === id; });
  if (!c || !c.proposal) return;
  const range = findQuoteRange(docBody, c.quote);
  if (!range) { showToast('Passage introuvable dans le document'); return; }
  const result = applyProposalToText(String(range.toString()), c.quote, c.proposal);
  if (!result.applied) { showToast('Proposition identique au passage'); return; }
  try {
    range.deleteContents();
    range.insertNode(document.createTextNode(result.text));
    const parent = range.startContainer.nodeType === 3 ? range.startContainer.parentNode : range.startContainer;
    if (parent && parent.normalize) parent.normalize();
  } catch (e) { showToast('Application impossible'); return; }
  c.resolved = true;
  await saveRealComments();
  persistDoc();
  updateStatus();
  renderPanelContent();
  applyDocReviewHighlights();
  showToast('Modification appliquée');
}
function clearAnalyseHighlight() {
  state.highlightTerm = '';
  if (window.CSS && CSS.highlights && typeof CSS.highlights.delete === 'function') {
    try { CSS.highlights.delete('md-repeat'); } catch (e) { /* ignore */ }
  }
}
function highlightInDocument(term, wholeWord, kind) {
  const value = String(term || '');
  if (!value) return;
  const status = document.getElementById('analyseHighlight');
  if (state.highlightTerm === value) {
    clearAnalyseHighlight();
    if (status) status.textContent = 'Surlignage effacé.';
    return;
  }
  clearAnalyseHighlight();
  const ranges = rangesForTerm(docBody, value, wholeWord);
  if (!ranges.length) { if (status) status.textContent = 'Aucune occurrence de « ' + value + ' » dans le document.'; return; }
  if (window.CSS && CSS.highlights && typeof Highlight !== 'undefined') {
    try { const hl = new Highlight(); ranges.forEach(function (r) { hl.add(r); }); CSS.highlights.set('md-repeat', hl); }
    catch (e) { try { const s = window.getSelection(); s.removeAllRanges(); s.addRange(ranges[0]); } catch (_) { /* ignore */ } }
  } else {
    try { const s = window.getSelection(); s.removeAllRanges(); s.addRange(ranges[0]); } catch (_) { /* ignore */ }
  }
  state.highlightTerm = value;
  if (status) status.textContent = ranges.length + ' occurrence' + (ranges.length > 1 ? 's' : '') + ' surlignée' + (ranges.length > 1 ? 's' : '') + ' pour « ' + value + ' » (' + (kind === 'phrase' ? 'phrase' : 'mot') + '). Cliquez à nouveau pour effacer.';
  try { ranges[0].startContainer.parentElement.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* ignore */ }
}
function realComputeStats() {
  const stats = computeStatistics(currentRealMarkdown(), { excludeStopwords: true });
  const repeats = stats.topRepeatedWords.slice(0, 12).map(function (e) { return e[0]; });
  const freq = {};
  stats.repeatedWords.forEach(function (e) { freq[e[0]] = e[1]; });
  return {
    words: stats.totalWords,
    sentences: stats.totalSentences,
    avg: String(stats.averageSentenceLength.toFixed(1)).replace('.', ','),
    unique: stats.uniqueWords,
    diversity: String(stats.lexicalDiversity.toFixed(1)).replace('.', ','),
    repeats: repeats,
    freq: freq,
    phrases: stats.longestSentences.slice(0, 5)
  };
}
function renderPanelContent() {
  const d = state.docs[state.docId];
  const toc = d && d.toc ? d.toc : [];
  if (planList) {
    planList.innerHTML = toc.length
      ? toc.map(function (t, i) { const e = tocEntry(t); return '<li class="' + (i === 1 ? 'plan-sub' : '') + '"><button type="button" data-heading="' + esc(e.text) + '" data-anchor="' + esc(e.anchor) + '"><span class="plan-dot"></span>' + esc(e.text) + '</button></li>'; }).join('')
      : '<li class="panel-note">Aucun titre dans ce document.</li>';
  }
  const st = realComputeStats();
  const wordsEl = document.getElementById('analyseWords');
  if (wordsEl) wordsEl.textContent = String(st.words);
  const sub = document.querySelector('.big-sub');
  if (sub) sub.textContent = 'mots, ' + Math.max(1, Math.round(st.words / 200)) + ' min de lecture';
  const dds = document.querySelectorAll('.stat-list dd');
  if (dds.length >= 4) { dds[0].textContent = String(st.sentences); dds[1].textContent = st.avg + ' mots'; dds[2].textContent = String(st.unique); dds[3].textContent = st.diversity + ' %'; }
  if (repeatList) {
    repeatList.innerHTML = st.repeats.length ? st.repeats.map(function (w) { return '<button class="repeat-row' + (state.highlightTerm === w ? ' selected' : '') + '" type="button" data-repeat="' + esc(w) + '"><span>' + esc(w) + '</span><span class="repeat-count">' + st.freq[w] + '</span></button>'; }).join('') : '<div class="panel-note">Aucune répétition notable.</div>';
  }
  const phraseListEl = document.getElementById('phraseList');
  if (phraseListEl) {
    phraseListEl.innerHTML = (st.phrases && st.phrases.length) ? st.phrases.map(function (p, i) {
      const shortText = p.text.length > 70 ? p.text.slice(0, 70) + '…' : p.text;
      return '<button class="phrase-row' + (state.highlightTerm === p.text ? ' selected' : '') + '" type="button" data-phrase="' + esc(p.text) + '"><span class="repeat-count">' + p.length + ' mots</span><span>' + (i + 1) + '. ' + esc(shortText) + '</span></button>';
    }).join('') : '<div class="panel-note">Aucune phrase.</div>';
  }
  if (reviewList) renderReviewPanelReal();
}
function renderReviewPanelReal() {
  if (!reviewList) return;
  const sorted = sortCommentsForReview(realComments);
  const open = sorted.filter(function (c) { return !c.resolved; }).length;
  if (reviewHead) reviewHead.textContent = 'Relecture : ' + open + ' commentaire' + (open > 1 ? 's' : '') + ' en attente, ' + sorted.length + ' au total, ' + realReviewFlags.length + ' surlignage' + (realReviewFlags.length > 1 ? 's' : '');
  const flagsHtml = realReviewFlags.map(function (f) {
    return '<article class="review-card review-flag-card" data-flag-id="' + esc(f.id) + '">' +
      '<div class="review-meta">Surligné à revoir · ' + esc(fmtDate(f.createdAt)) + '</div>' +
      '<blockquote class="review-quote">« ' + esc(f.quote) + ' »</blockquote>' +
      '<div class="review-actions"><button type="button" class="text-link" data-flag-remove="' + esc(f.id) + '">Retirer le surlignage</button></div></article>';
  }).join('');
  const cardsHtml = sorted.length ? sorted.map(function (c) {
    const replies = Array.isArray(c.replies) ? c.replies : [];
    const hasProposal = c.proposal && c.proposal !== c.quote;
    return '<article class="review-card' + (c.resolved ? ' resolved' : '') + '" data-comment="' + esc(c.id) + '">' +
      '<div class="review-meta">' + esc(c.author || 'Auteur du document') + (c.source === 'review' ? ' · relecteur' : '') + ' · ' + esc(fmtDate(c.createdAt)) + '</div>' +
      (c.quote ? '<blockquote class="review-quote">« ' + esc(c.quote) + ' »</blockquote>' : '') +
      '<p class="review-text">' + esc(c.message || '') + '</p>' +
      (hasProposal ? '<div class="review-proposal"><div class="review-proposal-label">Proposition de modification</div><div class="review-proposal-text">' + esc(c.proposal) + '</div></div>' : '') +
      (replies.length ? '<div class="review-replies">' + replies.map(function (r) { return '<div class="review-reply-item"><strong>' + esc(r.author || 'Auteur') + '</strong> ' + esc(r.text || '') + '</div>'; }).join('') + '</div>' : '') +
      '<div class="review-actions">' +
        (hasProposal && !c.resolved ? '<button type="button" class="text-link" data-real-comment-act="apply" data-id="' + esc(c.id) + '">Accepter la modification</button>' : '') +
        '<button type="button" class="text-link" data-real-comment-act="reply" data-id="' + esc(c.id) + '">Répondre</button>' +
        '<button type="button" class="text-link" data-real-comment-act="resolve" data-id="' + esc(c.id) + '">' + (c.resolved ? 'Rouvrir' : 'Résoudre') + '</button>' +
        '<button type="button" class="text-link" data-real-comment-act="delete" data-id="' + esc(c.id) + '">Supprimer</button>' +
      '</div>' +
      '<div class="review-reply" hidden><input type="text" placeholder="Répondre…" aria-label="Réponse au commentaire" data-reply-input="' + esc(c.id) + '"></div>' +
    '</article>';
  }).join('') : '';
  reviewList.innerHTML = (flagsHtml + cardsHtml) || '<div class="review-card"><div class="review-meta">Aucun commentaire</div><p class="review-text">Sélectionnez un passage puis clic droit → « Commenter », « Suggérer une modification » ou « Surligner à revoir ».</p></div>';
  const foot = document.querySelector('.review-foot');
  if (foot) foot.innerHTML = 'Commentaires enregistrés dans l’application. Lien public de relecture : clic droit sur le document → « Lien de relecture public » (lecture seule, le relecteur ajoute des commentaires).';
  if (reviewHead) {
    reviewHead.innerHTML = '<button type="button" class="text-link" id="reviewShareLinkBtn">Lien de partage relecture</button> · Relecture : ' + open + ' commentaire' + (open > 1 ? 's' : '') + ' en attente, ' + sorted.length + ' au total, ' + realReviewFlags.length + ' surlignage' + (realReviewFlags.length > 1 ? 's' : '');
    const btn = document.getElementById('reviewShareLinkBtn');
    if (btn) btn.addEventListener('click', function () { openRealReviewLinkDialog(state.docId); });
  }
  applyDocReviewHighlights();
}
async function addRealComment(quote, message, author, source, proposal) {
  if (!state.docId) return;
  const q = String(quote || '').slice(0, 300);
  const p = String(proposal || '').trim().slice(0, 2000);
  const c = { id: newId('c'), quote: q, message: String(message || '').trim(), proposal: p && p !== q ? p : '', author: author || 'Auteur du document', resolved: false, createdAt: Date.now(), replies: [], source: source || 'local' };
  if (!c.message) return;
  realComments.push(c);
  await saveRealComments();
  renderPanelContent();
  if (state.panel !== 'relecture') openPanel('relecture');
  showToast(c.proposal ? 'Proposition de modification ajoutée' : 'Commentaire ajouté');
}
function promptRealComment(mode) {
  let quote = '';
  try { const sel = window.getSelection(); if (sel && !sel.isCollapsed) quote = String(sel.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ }
  if (!quote && state.savedRange) { try { quote = String(state.savedRange.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ } }
  if (!quote) { showToast('Sélectionnez d’abord un passage'); openPanel('relecture'); return; }
  closeAllTransient();
  const suggest = mode === 'suggest';
  const layer = document.createElement('div');
  layer.className = 'overlay warm-overlay real-modal-overlay';
  layer.innerHTML = '<div class="real-modal-card" role="dialog" aria-modal="true"><h2>' + (suggest ? 'Suggérer une modification' : 'Commenter la sélection') + '</h2>' +
    '<p class="real-modal-msg">« ' + esc(quote) + ' »</p>' +
    '<textarea class="real-modal-input" id="real-comment-msg" rows="3" placeholder="Votre commentaire…" aria-label="Commentaire"></textarea>' +
    '<p class="real-modal-msg" style="margin-top:10px">Proposition de modification (facultatif)</p>' +
    '<textarea class="real-modal-input" id="real-comment-proposal" rows="3" aria-label="Proposition de modification">' + esc(suggest ? '' : quote) + '</textarea>' +
    '<div class="real-modal-actions"><button type="button" class="btn-ghost" data-real-cancel>Annuler</button><button type="button" class="btn-primary" data-real-ok>' + (suggest ? 'Proposer' : 'Commenter') + '</button></div></div>';
  document.body.appendChild(layer);
  const msgEl = layer.querySelector('#real-comment-msg');
  const propEl = layer.querySelector('#real-comment-proposal');
  const finish = function (ok) {
    if (!ok) { layer.remove(); return; }
    let message = msgEl.value.trim();
    const proposal = propEl.value.trim();
    if (!message && (!proposal || proposal === quote)) { msgEl.focus(); return; }
    if (!message) message = 'Modification proposée';
    layer.remove();
    addRealComment(quote, message, undefined, 'local', proposal !== quote ? proposal : '');
  };
  layer.querySelector('[data-real-cancel]').addEventListener('click', function () { finish(false); });
  layer.querySelector('[data-real-ok]').addEventListener('click', function () { finish(true); });
  layer.addEventListener('mousedown', function (e) { if (e.target === layer) finish(false); });
  setTimeout(function () { if (suggest) propEl.focus(); else msgEl.focus(); }, 20);
}
function realReviewCfg() {
  try { return JSON.parse(localStorage.getItem('scribemd_cloud_cfg_v1') || '{}') || {}; } catch (e) { return {}; }
}
async function realReviewApi(action, payload) {
  const cfg = realReviewCfg();
  if (!cfg.url || !cfg.token) throw new Error('Serveur cloud non connecté.');
  const res = await fetch(normalizeServerUrl(cfg.url) + '/md8_review_api.php?action=' + encodeURIComponent(action), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: 'Bearer ' + cfg.token }, body: JSON.stringify(payload || {})
  });
  const data = await res.json().catch(function () { return null; });
  if (!res.ok || !data || !data.ok) throw new Error((data && (data.error || data.message)) || ('HTTP ' + res.status));
  return data;
}
function realReviewLinks() { try { return JSON.parse(localStorage.getItem('scribemd_review_links_v1') || '{}') || {}; } catch (e) { return {}; } }
let realReviewDialogCtx = null;
function realSaveReviewLink(docId, entry) { const all = realReviewLinks(); if (!all[docId]) all[docId] = []; all[docId].push(entry); try { localStorage.setItem('scribemd_review_links_v1', JSON.stringify(all)); } catch (e) {} }
async function removeLink(url, type) {
  const all = realReviewLinks();
  let target = null;
  for (const docId in all) {
    const entries = all[docId];
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) {
      if (entry.url === url && entry.hosted) { target = entry; break; }
    }
  }
  if (target && target.hosted && target.token) {
    try {
      await realReviewApi('revoke', { token: target.token });
    } catch (e) {
      showToast('Révocation impossible sur le serveur : ' + ((e && e.message) || 'erreur') + '.');
      return;
    }
    target.closed = true;
  } else if (target) {
    target.closed = true;
  }
  try { localStorage.setItem('scribemd_review_links_v1', JSON.stringify(all)); } catch (e) {}
  if (realReviewDialogCtx) realReviewDialogCtx.loadDialog();
  showToast('Lien révoqué.');
}
async function renewLink(url, type) {
  const all = realReviewLinks();
  let target = null;
  for (const docId in all) {
    const entries = all[docId];
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) {
      if (entry.url === url && entry.closed) { target = entry; break; }
    }
  }
  if (target && target.hosted && target.token) {
    try {
      await realReviewApi('renew', { token: target.token });
    } catch (e) {
      showToast('Réouverture impossible sur le serveur : ' + ((e && e.message) || 'erreur') + '.');
      return;
    }
    target.closed = false;
  } else if (target) {
    target.closed = false;
  }
  try { localStorage.setItem('scribemd_review_links_v1', JSON.stringify(all)); } catch (e) {}
  if (realReviewDialogCtx) realReviewDialogCtx.loadDialog();
  showToast('Lien réouvert.');
}
async function openRealReviewLinkDialog(docId) {
  const id = docId || state.docId;
  const d = state.docs[id];
  if (!d) return;
  await flushRealSave().catch(function () {});
  const links = realReviewLinks();
  const entries = Array.isArray(links[id]) ? links[id] : [];
  const layer = document.createElement('div');
  layer.className = 'overlay warm-overlay real-modal-overlay';
  const card = '<div class="real-modal-card real-link-card" role="dialog" aria-modal="true"><h2>Lien de partage de relecture</h2><p class="real-modal-msg">Créez un lien : le relecteur le recevra par e-mail avec un message de votre choix (modifiable avant envoi). Chaque lien peut ensuite être révoqué ou renouvelé.</p>' +
    '<div class="rl-list"></div>' +
    '<div class="rl-email-field"><label for="rl-new-email">Email du nouveau relecteur</label><input type="email" id="rl-new-email" class="rl-new-email" placeholder="relecteur@exemple.com" aria-label="Email du nouveau relecteur"></div>' +
    '<div class="real-modal-actions"><button type="button" class="btn-ghost" data-rl-new>Nouveau lien</button><button type="button" class="btn-ghost" data-rl-close>Fermer</button></div>' +
    '</div>';
  layer.innerHTML = card;
  document.body.appendChild(layer);
  const listEl = layer.querySelector('.rl-list');
  const statusEl = layer.querySelector('.real-modal-msg');
  layer.querySelector('[data-rl-new]').addEventListener('click', async function () {
    const emailInput = layer.querySelector('.rl-new-email');
    const email = emailInput ? String(emailInput.value || '').trim() : '';
    if (!email) {
      statusEl.textContent = 'Indiquez l\u2019e-mail du relecteur.';
      if (emailInput) emailInput.focus();
      return;
    }
    const name = await realPrompt('Lien public de relecture', 'Nom du relecteur (lecture seule, il peut ajouter des commentaires) :', '', 'Créer le lien');
    if (name === null) return;
    const entryName = String(name).trim() || 'Lecteur';
    const message = await realPrompt('Envoi par e-mail', 'Message qui accompagnera le lien (modifiable) :', 'Bonjour, voici un lien pour relire le document « ' + (d.title || 'Sans titre') + ' ».', 'Envoyer le lien');
    if (message === null) return;
    const payload = { app: 'ScribeMD 9', type: 'review', version: 3, docId: id, title: d.title || 'Sans titre', reviewer: entryName, reviewer_email: email, email_message: String(message).trim(), send_email: true, createdAt: Date.now(), markdown: d.markdown || '', images: {}, comments: [] };
    try {
      const data = await realReviewApi('create', payload);
      if (data && data.url) {
        entries.push({ hosted: true, token: data.token || '', url: data.url, reviewer: entryName, reviewerEmail: email, createdAt: Date.now(), closed: false });
        await realSaveReviewLink(id, entries[entries.length - 1]);
        await syncRealReviewComments(id, true);
        await renderReviewPanelReal();
        await loadRealState(null);
        statusEl.textContent = data.email_sent
          ? 'Lien créé et envoyé à ' + email + '.'
          : 'Lien créé, mais l\u2019envoi par e-mail a échoué' + (data.email_error ? ' : ' + data.email_error : '') + '.';
      }
    } catch (e) {
      statusEl.textContent = 'Création impossible : ' + ((e && e.message) || 'erreur') + '. Le lien n\u2019est pas créé.';
    }
    loadDialog();
  });
  layer.querySelector('[data-rl-close]').addEventListener('click', function () { layer.remove(); });
  function loadDialog() {
    listEl.innerHTML = entries.map(function (entry) {
      const isHosted = entry.hosted && entry.token;
      return '<div class="rl-entry' + (entry.closed ? ' is-closed' : '') + '"' +
        '<span class="rl-reviewer">' + esc(entry.reviewer || 'Lecteur') + '</span>' +
        '<span class="rl-email">' + esc(entry.reviewerEmail || '') + '</span>' +
        '<span class="rl-status">' + (isHosted ? 'Hébergé' : 'Autonome') + '</span>' +
        '<div class="rl-actions">' +
          (entry.closed ? '<button type="button" class="btn-ghost rl-renew" data-rl-renew="' + esc(entry.url) + '">Renouveler</button>' : '<button type="button" class="btn-danger rl-revoke" data-rl-revoke="' + esc(entry.url) + '">Révoquer</button>') +
          (entry.hosted && entry.url ? '<button type="button" class="btn-ghost rl-open" data-rl-open="' + esc(entry.url) + '">Ouvrir</button>' : '') +
        '</div>' +
        '</div>';
    });
    listEl.querySelectorAll('[data-rl-open]').forEach(function (btn) {
      btn.addEventListener('click', function () { window.open(btn.dataset.rlOpen || '', '_blank', 'noopener'); });
    });
    listEl.querySelectorAll('[data-rl-revoke]').forEach(function (btn) {
      btn.addEventListener('click', function () { removeLink(btn.dataset.rlRevoke, 'rl-revoke'); });
    });
    listEl.querySelectorAll('[data-rl-renew]').forEach(function (btn) {
      btn.addEventListener('click', function () { renewLink(btn.dataset.rlRenew, 'rl-renew'); });
    });
  }
  if (entries.some(function (e) { return e.hosted; })) {
    await syncRealReviewComments(id, false);
  }
  loadDialog();
  realReviewDialogCtx = { loadDialog: loadDialog };
}
async function syncRealReviewComments(docId, force) {
  const links = realReviewLinks();
  const entries = Array.isArray(links[docId]) ? links[docId] : [];
  const entry = entries.find(function (e) { return e.hosted && e.token; });
  if (!entry || !realReviewCfg().token) return;
  let data;
  try { data = await realReviewApi('comments', { token: entry.token }); } catch (e) { return; }
  if (!data || !Array.isArray(data.comments)) return;
  if (state.docId !== docId) return;
  let changed = false;
  data.comments.forEach(function (rc) {
    const rid = 'r_' + rc.id;
    let local = realComments.find(function (x) { return x && (x.id === rid || x.remoteId === rc.id); });
    if (!local) {
      realComments.push({ id: rid, remoteId: rc.id, quote: rc.quote || '', message: rc.message || '', author: rc.author || 'Relecteur', resolved: !!rc.resolved, createdAt: (Number(rc.createdAt) || Math.floor(Date.now() / 1000)) * 1000, replies: [], source: 'review' });
      changed = true;
    }
  });
  if (changed) { await saveRealComments(); renderPanelContent(); if (force) showToast('Commentaires du relecteur synchronisés'); }
}
/* ---------- Bibliothèque réelle (import / suppression) ---------- */
async function addFilesToLibrary(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const lib = state.library;
  const targetFolder = (lib.folder && lib.folder !== 'all' && lib.folder !== 'none' && state.libFolders[lib.folder]) ? lib.folder : null;
  let lastId = null, added = 0;
  for (const file of files) {
    const extRaw = (file.name || '').includes('.') ? file.name.split('.').pop() : '';
    const ext = (extRaw || '').toUpperCase() || ((file.type || '').startsWith('image/') ? 'IMG' : 'FICHIER');
    const dot = (file.name || '').lastIndexOf('.');
    const baseName = dot > 0 ? file.name.slice(0, dot) : (file.name || 'Fichier');
    const isImage = (file.type || '').startsWith('image/');
    const data = await new Promise(function (resolve) { const fr = new FileReader(); fr.onload = function () { resolve(String(fr.result || '')); }; fr.onerror = function () { resolve(''); }; fr.readAsDataURL(file); });
    const id = newId(isImage ? 'img' : 'file');
    if (isImage) {
      await storage.saveImage({ id, name: baseName, mime: file.type || 'image/png', size: file.size || 0, folder: targetFolder, createdAt: Date.now(), data: data });
      state.libItems.push({ id, type: 'image', name: baseName, ext: 'IMG', folder: targetFolder, bytes: file.size || 0, date: 'à l’instant', src: data });
    } else {
      await storage.saveAttachment({ id, name: file.name || baseName, mime: file.type || 'application/octet-stream', size: file.size || 0, folder: targetFolder, createdAt: Date.now(), data: data });
      state.libItems.push({ id, type: 'file', name: baseName, ext: ext, folder: targetFolder, bytes: file.size || 0, date: 'à l’instant', src: data });
    }
    lastId = id; added++;
  }
  lib.type = 'all'; lib.folder = targetFolder || 'all'; lib.query = ''; libSearch.value = ''; lib.selectedId = lastId;
  renderLibrary();
  hydrateRealMedia(docBody);
  showToast(added > 1 ? added + ' fichiers ajoutés à la bibliothèque' : 'Fichier ajouté à la bibliothèque');
}
async function realDeleteLibItem(itemId) {
  const it = libItem(itemId);
  if (!it) return;
  if (it.type === 'image') await storage.deleteImage(it.id); else await storage.deleteAttachment(it.id);
  state.libItems = state.libItems.filter(function (x) { return x.id !== it.id; });
  if (state.library.selectedId === it.id) state.library.selectedId = null;
  renderLibrary();
  showToast('« ' + it.name + ' » supprimé de la bibliothèque');
}
/* ---------- Initialisation réelle ---------- */
async function initRealApp() {
  await storage.init();
  await loadRealSettings();
  await reloadRealState(null);
  await ensureRealWelcome();
  const saved = await storage.getSetting('last_doc_id', '');
  if (saved && state.docs[saved]) state.docId = saved;
  if (!state.docs[state.docId]) state.docId = Object.keys(state.docs)[0] || null;
  state.view = 'text'; state.scenario = 'base'; state.sidebarHidden = false; state.sidebarAutoHidden = false; state.panel = null;
  state.size = autoSize();
  applyRealSettings();
  state.conn = navigator.onLine ? 'sync' : 'offline';
  renderAll();
  bindRealSettings();
  await loadRealComments();
  renderPanelContent();
  const dictInput = document.getElementById('dictQuery');
  if (dictInput) dictInput.addEventListener('input', function () { state.dictWord = dictInput.value; renderDictionaryEntry(dictInput.value); });
  const dictContent = document.getElementById('dictContent');
  if (dictContent) dictContent.addEventListener('click', function (e) {
    const chip = e.target.closest('[data-dict-word]');
    if (!chip) return;
    const w = chip.getAttribute('data-dict-word') || '';
    if (dictInput) dictInput.value = w;
    state.dictWord = w;
    renderDictionaryEntry(w);
  });
  // Actions réelles (délégation)
  document.addEventListener('click', function (e) {
    const ca = e.target.closest('[data-real-comment-act]');
    if (ca) {
      const id = ca.getAttribute('data-id');
      const act = ca.getAttribute('data-real-comment-act');
      const c = realComments.find(function (x) { return x.id === id; });
      if (!c) return;
      if (act === 'resolve') { c.resolved = !c.resolved; saveRealComments().then(function () { renderPanelContent(); applyDocReviewHighlights(); }); }
      else if (act === 'delete') { realComments = realComments.filter(function (x) { return x.id !== id; }); saveRealComments().then(function () { renderPanelContent(); applyDocReviewHighlights(); }); }
      else if (act === 'apply') { applyRealCommentProposal(id); }
      else if (act === 'reply') { const box = ca.closest('.review-card').querySelector('.review-reply'); if (box) { box.hidden = !box.hidden; if (!box.hidden) box.querySelector('input').focus(); } }
    }
    const flagBtn = e.target.closest('[data-flag-remove]');
    if (flagBtn) removeReviewFlag(flagBtn.getAttribute('data-flag-remove'));
  });
  reviewList && reviewList.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.matches('[data-reply-input]')) {
      e.preventDefault();
      const id = e.target.getAttribute('data-reply-input');
      const c = realComments.find(function (x) { return x.id === id; });
      const text = e.target.value.trim();
      if (!c || !text) return;
      if (!Array.isArray(c.replies)) c.replies = [];
      c.replies.push({ author: 'Auteur du document', text: text, ts: Date.now() });
      e.target.value = '';
      saveRealComments().then(function () { renderPanelContent(); showToast('Réponse enregistrée'); });
    }
  });
  // Téléchargement des pièces jointes au clic
  docBody.addEventListener('click', function (e) {
    const att = e.target.closest('.doc-attachment');
    if (!att) return;
    const id = att.getAttribute('data-media-id');
    const it = state.libItems.find(function (x) { return x.id === id; });
    if (it && it.src) {
      e.preventDefault();
      const a = document.createElement('a'); a.href = it.src; a.download = (it.name || 'fichier') + (it.ext && it.ext !== 'FICHIER' ? '.' + it.ext.toLowerCase() : ''); a.target = '_blank';
      document.body.appendChild(a); a.click(); a.remove();
    }
  }, true);
  // Version automatique toutes les 60 s
  setInterval(function () {
    if (!state.auto) return;
    if (state.view !== 'text' || state.panel === 'search' || state.historyMode || state.trashMode) return;
    const d = state.docs[state.docId];
    if (!d) return;
    if (!(docBody.innerText || '').trim()) return;
    const html = docBody.innerHTML;
    if (Array.isArray(d.history) && d.history[0] && d.history[0].html === html) return;
    const v = captureVersion(true);
    if (v && state.historyMode) renderHistorySidebar();
  }, 60000);
  syncRealReviewComments(state.docId).catch(function () {});
}
initRealApp().catch(function (err) {
  console.error('Erreur au démarrage ScribeMD 9', err);
  const el = document.getElementById('toast');
  if (el) { el.textContent = 'Erreur au démarrage'; el.hidden = false; }
});

/* ============================================================
   Cloud réel, données JSON, mises à jour
   ============================================================ */
const REAL_CLOUD_LS = 'scribemd_cloud_cfg_v1';
const REAL_CLOUD_DEFAULT = 'https://arts-vivants.fr/MD-Cloud';
function realCloudGet() {
  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem(REAL_CLOUD_LS) || '{}') || {}; } catch (e) { cfg = {}; }
  if (!cfg.url) cfg.url = REAL_CLOUD_DEFAULT;
  if (!cfg.deviceId) { cfg.deviceId = newId('device'); }
  return cfg;
}
function realCloudSet(cfg) { try { localStorage.setItem(REAL_CLOUD_LS, JSON.stringify(cfg)); } catch (e) {} }
function realCloudStatus(text) { const el = document.getElementById('real-cloud-status'); if (el) el.textContent = text; }
function realCloudRefreshUi() {
  const cfg = realCloudGet();
  const urlEl = document.getElementById('real-cloud-url');
  const mailEl = document.getElementById('real-cloud-email');
  if (urlEl && !urlEl.value) urlEl.value = cfg.url || REAL_CLOUD_DEFAULT;
  if (mailEl && !mailEl.value) mailEl.value = cfg.email || '';
  const st = document.getElementById('real-cloud-state');
  if (st) st.innerHTML = '<span class="conn-dot" style="display:inline-block;margin-right:8px"></span>' + (cfg.token ? 'Connecté' + (cfg.email ? ' — ' + esc(cfg.email) : '') : 'Mode local');
  if (!document.getElementById('real-cloud-status').textContent || document.getElementById('real-cloud-status').textContent === 'Mode local — aucune connexion requise.') {
    realCloudStatus(cfg.token ? 'Connecté au serveur ' + cfg.url + '.' : 'Mode local — aucune connexion requise.');
  }
}
function realCloudClientFor(cfg) { return createCloudClient({ url: normalizeServerUrl(cfg.url), token: cfg.token || '', deviceId: cfg.deviceId || '' }); }
async function realBuildWorkspace() {
  const summaries = await storage.listDocs(true);
  const folders = JSON.parse(await storage.getSetting(REAL_FOLDER_KEY, '{}')) || {};
  const docs = [];
  for (const s of summaries) {
    const d = await storage.loadDoc(s.id);
    if (!d) continue;
    docs.push({ id: d.id, title: d.title || 'Sans titre', markdown: d.markdown || '', folder: folders[d.id] || '', pinned: !!d.pinned, createdAt: d.createdAt || 0, updatedAt: d.updatedAt || 0, deletedAt: d.deletedAt != null ? d.deletedAt : null });
  }
  const images = [];
  for (const m of await storage.listImages()) { const f = await storage.getImage(m.id); if (f) images.push(f); }
  const files = [];
  for (const m of await storage.listAttachments()) { const f = await storage.getAttachment(m.id); if (f) files.push(f); }
  let mediaFolders = [];
  try { mediaFolders = JSON.parse(await storage.getSetting(REAL_MEDIA_FOLDER_KEY, '[]')) || []; } catch (e) { mediaFolders = []; }
  return { docs: docs, images: images, files: files, customFolders: Object.keys(state.folders || {}), mediaFolders: mediaFolders };
}
async function realApplyWorkspaceRemote(remote) {
  const ws = remote || {};
  const folders = JSON.parse(await storage.getSetting(REAL_FOLDER_KEY, '{}')) || {};
  const localSummaries = await storage.listDocs(true);
  const localDocs = {};
  for (const s of localSummaries) { const d = await storage.loadDoc(s.id); if (d) localDocs[d.id] = d; }
  const mergedDocs = {};
  (ws.docs || []).forEach(function (d) { if (d && d.id) mergedDocs[d.id] = Object.assign({}, d, { folder: '' }); });
  Object.keys(localDocs).forEach(function (id) {
    const loc = localDocs[id]; const rem = mergedDocs[id];
    if (!rem || (loc.updatedAt || 0) >= (rem.updatedAt || 0)) mergedDocs[id] = Object.assign({}, loc, { folder: '' });
  });
  for (const id of Object.keys(mergedDocs)) {
    const d = mergedDocs[id];
    const rec = { id: d.id, title: d.title || 'Sans titre', markdown: d.markdown || '', createdAt: Number(d.createdAt) || Date.now(), updatedAt: Number(d.updatedAt) || Date.now() };
    await storage.saveDoc(rec);
    if (d.pinned) { try { await storage.setPinned(id, true); } catch (e) {} }
    if (d.deletedAt != null) { try { await storage.trashDoc(id); } catch (e) {} }
    const f = String(d.folder || '').replace(/^\/+|\/+$/g, '');
    if (f) folders[id] = f; else delete folders[id];
  }
  await storage.setSetting(REAL_FOLDER_KEY, JSON.stringify(folders));
  const custom = Array.from(new Set([].concat(ws.customFolders || []))).filter(Boolean);
  await storage.setSetting(REAL_CUSTOM_FOLDER_KEY, JSON.stringify(custom));
  for (const img of (ws.images || [])) { if (img && img.id) await storage.saveImage(img); }
  for (const fl of (ws.files || [])) { if (fl && fl.id) await storage.saveAttachment(fl); }
  await storage.setSetting(REAL_MEDIA_FOLDER_KEY, JSON.stringify(Array.from(new Set(ws.mediaFolders || []))));
}
async function realCloudSync() {
  const cfg = realCloudGet();
  if (!cfg.token) { realCloudStatus('Connectez-vous d’abord (recevoir un lien puis se connecter).'); return; }
  realCloudStatus('Synchronisation en cours…');
  try {
    const client = realCloudClientFor(cfg);
    const local = await realBuildWorkspace();
    let pulled;
    try { pulled = await client.pull(cfg.deviceId); } catch (e) { pulled = { revision: 0, data: { docs: [], images: [], files: [], customFolders: [], mediaFolders: [] } }; }
    // Fusion simple : compléter le workspace local avec les éléments distants absents.
    const merged = {
      docs: local.docs.slice(), images: local.images.slice(), files: local.files.slice(),
      customFolders: local.customFolders.slice(), mediaFolders: local.mediaFolders.slice()
    };
    const now = Date.now();
    (pulled.data.docs || []).forEach(function (rd) {
      const idx = merged.docs.findIndex(function (x) { return x.id === rd.id; });
      if (idx === -1) merged.docs.push(Object.assign({ folder: '' }, rd));
      else if ((rd.updatedAt || 0) > (merged.docs[idx].updatedAt || 0)) merged.docs[idx] = Object.assign({ folder: '' }, rd);
    });
    (pulled.data.images || []).forEach(function (ri) { if (!merged.images.some(function (x) { return x.id === ri.id; })) merged.images.push(ri); });
    (pulled.data.files || []).forEach(function (rf) { if (!merged.files.some(function (x) { return x.id === rf.id; })) merged.files.push(rf); });
    Array.from(new Set(pulled.data.customFolders || [])).forEach(function (f) { if (!merged.customFolders.includes(f)) merged.customFolders.push(f); });
    Array.from(new Set(pulled.data.mediaFolders || [])).forEach(function (f) { if (!merged.mediaFolders.includes(f)) merged.mediaFolders.push(f); });
    const pushed = await client.push(cfg.deviceId, pulled.revision, merged);
    cfg.revision = pushed.revision || pulled.revision || 0;
    cfg.lastSyncAt = now;
    realCloudSet(cfg);
    await realApplyWorkspaceRemote(merged);
    await reloadRealState(state.docId);
    renderAll();
    setConn('sync');
    realCloudStatus('Synchronisé — ' + new Date(now).toLocaleTimeString('fr-FR') + ' · ' + merged.docs.length + ' document(s).');
    showToast('Synchronisation terminée');
  } catch (e) {
    realCloudStatus('Échec de synchronisation : ' + (e && e.message ? e.message : e));
    setConn('error');
  }
}
function initRealCloudUi() {
  const on = function (id, ev, fn) { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };
  realCloudRefreshUi();
  on('real-cloud-request', 'click', async function () {
    const url = document.getElementById('real-cloud-url').value.trim() || REAL_CLOUD_DEFAULT;
    const email = document.getElementById('real-cloud-email').value.trim();
    if (!email) { realCloudStatus('Indiquez votre adresse e-mail.'); return; }
    const cfg = realCloudGet(); cfg.url = url; cfg.email = email; realCloudSet(cfg);
    try {
      const client = createCloudClient({ url: normalizeServerUrl(url) });
      const res = await client.requestLoginLink(email, '');
      realCloudStatus((res && res.message) || 'Demande envoyée. Un lien de connexion arrive par e-mail après validation.');
    } catch (e) { realCloudStatus('Demande impossible : ' + (e && e.message ? e.message : e)); }
  });
  on('real-cloud-connect', 'click', async function () {
    const url = document.getElementById('real-cloud-url').value.trim() || REAL_CLOUD_DEFAULT;
    const email = document.getElementById('real-cloud-email').value.trim();
    const value = document.getElementById('real-cloud-link').value.trim();
    if (!value) { realCloudStatus('Collez le lien reçu (ou le code à 8 caractères).'); return; }
    const cfg = realCloudGet(); cfg.url = url; if (email) cfg.email = email; realCloudSet(cfg);
    try {
      const client = createCloudClient({ url: normalizeServerUrl(url) });
      const res = await client.exchangeLoginLink(value, cfg.deviceId, String(navigator.userAgent || 'Navigateur').slice(0, 100));
      cfg.token = res.token || '';
      cfg.email = (res.user && res.user.email) || email;
      realCloudSet(cfg);
      document.getElementById('real-cloud-link').value = '';
      realCloudStatus('Connecté' + (cfg.email ? ' — ' + cfg.email : '') + '.');
      realCloudRefreshUi();
      setConn('sync');
      showToast('Connexion cloud réussie');
    } catch (e) { realCloudStatus('Connexion impossible : ' + (e && e.message ? e.message : e)); }
  });
  on('real-cloud-sync', 'click', function () { realCloudSync(); });
  on('real-cloud-disconnect', 'click', async function () {
    const cfg = realCloudGet();
    try { if (cfg.token) await realCloudClientFor(cfg).logout(); } catch (e) {}
    cfg.token = ''; cfg.revision = 0; realCloudSet(cfg);
    realCloudStatus('Déconnecté — mode local.');
    realCloudRefreshUi();
    setConn(navigator.onLine ? 'sync' : 'offline');
    showToast('Cloud déconnecté');
  });
  on('real-cloud-devices', 'click', async function () {
    const cfg = realCloudGet();
    const list = document.getElementById('real-cloud-device-list');
    if (!cfg.token) { realCloudStatus('Connectez-vous pour voir les appareils.'); return; }
    try {
      const res = await realCloudClientFor(cfg).listDevices();
      const devices = (res && (res.devices || res.items)) || [];
      if (list) list.innerHTML = devices.length ? devices.map(function (d) { return '<li>' + esc(d.label || d.name || ('Appareil ' + (d.id || ''))) + (d.current ? ' · cet appareil' : '') + '</li>'; }).join('') : '<li>Aucun appareil enregistré.</li>';
      realCloudStatus(devices.length + ' appareil(s) connecté(s).');
    } catch (e) { realCloudStatus('Appareils indisponibles : ' + (e && e.message ? e.message : e)); }
  });
  on('real-export-all', 'click', function () {
    const payload = { format: 'scribemd9-export', version: 9, exportedAt: Date.now(), keys: {} };
    ['scribemd8_docs_v1','scribemd8_settings_v1','scribemd8_images_v1','scribemd8_files_v1','scribemd8_fonts_v1'].forEach(function (k) {
      try { payload.keys[k] = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) {}
    });
    realDownloadBlob('scribemd9-export-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(payload, null, 2), 'application/json');
    const st = document.getElementById('real-data-status'); if (st) st.textContent = 'Export JSON téléchargé.';
  });
  on('real-import-all', 'click', function () {
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json';
    input.addEventListener('change', function () {
      const file = input.files && input.files[0]; if (!file) return;
      const fr = new FileReader();
      fr.onload = function () {
        try {
          const data = JSON.parse(String(fr.result || '{}'));
          if (!data || !data.keys) throw new Error('Format non reconnu');
          Object.keys(data.keys).forEach(function (k) { if (data.keys[k] != null) localStorage.setItem(k, JSON.stringify(data.keys[k])); });
          const st = document.getElementById('real-data-status'); if (st) st.textContent = 'Export restauré — rechargement…';
          setTimeout(function () { location.reload(); }, 500);
        } catch (e) { const st = document.getElementById('real-data-status'); if (st) st.textContent = 'Restauration impossible : ' + (e && e.message ? e.message : e); }
      };
      fr.readAsText(file, 'utf-8');
    });
    input.click();
  });
  on('real-update-check', 'click', async function () {
    const st = document.getElementById('real-update-status');
    if (st) st.textContent = 'Vérification…';
    try {
      const res = await fetch(REAL_CLOUD_DEFAULT + '/update.php', { headers: { Accept: 'application/json' }, cache: 'no-store' });
      const data = await res.json();
      if (!data || !data.version) throw new Error('Réponse invalide');
      if (st) st.textContent = 'Version publiée : ' + data.version + (data.build ? ' (' + data.build + ')' : '') + ' — ' + (data.notes || '') + (data.download_url ? ' — Télécharger : ' + data.download_url : '');
      if (data.download_url) { const a = document.createElement('a'); a.href = data.download_url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Télécharger'; a.className = 'real-mini-btn'; if (st) { st.appendChild(document.createTextNode(' ')); st.appendChild(a); } }
    } catch (e) { if (st) st.textContent = 'Vérification impossible : ' + (e && e.message ? e.message : e); }
  });
  window.addEventListener('online', function () { setConn('sync'); });
  window.addEventListener('offline', function () { setConn('offline'); });
}
initExportCenter({
  getState: function () { return state; },
  showToast: showToast,
  realDownloadBlob: realDownloadBlob,
  currentMarkdown: currentRealMarkdown,
  flushSave: flushRealSave,
  reloadState: reloadRealState,
  renderAll: renderAll,
  parseMarkdown: realParseMarkdown,
  addDoc: addDoc,
  normPath: normPath,
  afterImport: function (id) {
    state.docId = id; state.view = 'text'; state.panel = null; state.scenario = 'base';
    renderAll();
    flushRealSave().catch(function () {});
  }
});
initRealCloudUi();

})();
