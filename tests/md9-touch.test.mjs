import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const html = read('src/index.html');
const css = read('src/style.css');
const app = read('src/js/app.js');

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('bouton nouveau dossier', html.includes('id="newFolderBtn"') && app.includes('newFolderBtn.addEventListener'));
check('bouton actions dossier', app.includes('data-folder-more=') && css.includes('.folder-more{') && css.includes('.folder-line{'));
check('appui long tactile', app.includes('opts.anyTouch') && app.includes('{ anyTouch: true }'));
check('menu contextuel pres du doigt', app.includes("openContextMenu('empty', x, y, {}, { touch: true })") && app.includes('handler(target, sx, sy);') && app.includes('Math.abs(e.clientX - sx) > 12'));
check('toutes les commandes du clic droit', app.includes('const items = ctxItems(kind, payload);') && !app.includes("if (state.size === 'small' && !opts.floating)") && !app.includes("openSheet(sheetForContext('selection'))"));
check('menu tactile et sous-menus en ligne', app.includes("ctx-menu${touch ? ' touch' : ''}") && css.includes('.ctx-menu.touch .menu-item-wrap.open>.submenu{display:block}') && css.includes('.ctx-menu{position:absolute;z-index:106;max-height:calc(100% - 16px)'));
check('appui long toutes zones', app.includes('openHistoryVersionMenu(item.dataset.history, x, y, true)') && app.includes('openTrashItemMenu(item.dataset.trashId, x, y, true)') && app.includes("openContextMenu('libItem', x, y, { itemId: card.dataset.libId }") && app.includes("openContextMenu('word', x, y, { word }, { touch: true })"));
check('pas de clic fantome ni menu natif', app.includes('let ghostClick = false;') && app.includes('if (Date.now() - lastLongPressAt < 1200)') && css.includes('.doc-body *') && css.includes('-webkit-touch-callout:none'));
check('glisser souris seulement', app.includes("if (e.pointerType === 'touch' || e.pointerType === 'pen') return;"));
check('renommage persiste', app.includes('renameDoc(id, newName)') && app.includes('renameFolder(id, newName)') && app.includes('async function renameDoc(docId, newTitle)') && app.includes('async function renameFolder(folderId, newTitle)'));
check('css tactile', css.includes('-webkit-touch-callout:none') && css.includes('touch-action:manipulation') && css.includes('(pointer: coarse)'));
check('menu slash sur tout bloc iOS', app.includes('function slashBlockAtSelection()') && app.includes("'p,div,h1,h2,h3,h4,h5,h6,li,blockquote,pre,td,th,figcaption,dd,dt'") && app.includes("c.tagName === 'BR'") && app.includes('slashBlockAtSelection()'));
check('curseur rendu à l éditeur après slash', /p\.replaceWith\(el\);[\s\S]*?docBody\.focus\(\{ preventScroll: true \}\);\s*setCaretAtEnd\(el\);/.test(app));
check('appui très long = glisser-déposer', app.includes('function startTouchDrag(') && app.includes('function moveTouchDrag(') && app.includes('function endTouchDrag(') && app.includes('}, 950);') && app.includes("kind: isFolder ? 'folder' : 'doc'"));
check('déplacement de dossier', app.includes('async function moveFolder(folderId, targetParent)') && app.includes("case 'move-folder': moveFolder(payload.folderId, payload.target); break;") && app.includes("parent.indexOf(path + '/') === 0"));
check('dépôt tactile sur dossier', app.includes('function findTouchDropTarget(') && app.includes('moveDoc(d.id, target.folder || null)') && app.includes('moveFolder(d.id, target.folder || null)') && app.includes('passive: false') && css.includes('.folder-row.drag-ghost{') && css.includes('.side-heading.drop-target{'));

check('appui long glisse = selection', app.includes('function docBodyHoldStart(') && app.includes('function docBodyHoldMove(') && app.includes('function docBodyHoldEnd(') && app.includes('onHoldDrag: docBodyHoldDrag') && app.includes('if (editorHoldDragging && e.cancelable) e.preventDefault();') && app.includes('sel.setBaseAndExtent('));
if (failures > 0) {
  console.log('md9-touch: ' + failures + ' FAILURE(S)');
  process.exit(1);
}

console.log('md9-touch: OK (' + total + ' controles)');
