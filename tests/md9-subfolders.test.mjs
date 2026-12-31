import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const css = read('src/style.css');
const app = read('src/js/app.js');

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('arbre des dossiers par parent', app.includes('const folderChildren = {};') && app.includes('if (parent && state.folders[parent]) {') && app.includes('(folderChildren[parent] = folderChildren[parent] || []).push(fid);'));
check('rendu recursif des sous-dossiers', app.includes('const renderFolderBranch = (fid, depth) => {') && app.includes('kids.forEach((kid) => { out += renderFolderBranch(kid, depth + 1); });') && app.includes('folderRoots.forEach((fid) => { foldersHtml += renderFolderBranch(fid, 0); });'));
check('nom court et indentation', app.includes('function folderLeaf(fid)') && app.includes('esc(folderLeaf(fid))') && app.includes('padding-left:${12 + depth * 14}px') && app.includes('function docRowHtml(d, depth = 0)'));
check('sous-dossier vide sans faux message', app.includes('if (!docs.length && !kids.length) out += `<div class="folder-empty"${emptyPad}>Aucun document</div>`;'));
check('creation sous-dossier ouvre le parent', app.includes("case 'new-subfolder': newFolder(payload.folderId || null); break;") && app.includes('if (parent) state.folderOpen[parent] = true;') && app.includes("showToast(parent ? 'Sous-dossier créé : ' + path : 'Dossier créé : ' + path);"));
check('renommage remappe les sous-dossiers', app.includes("if (q.indexOf(oldPath + '/') === 0) return newPath + q.slice(oldPath.length);") && app.includes('open[newPath + k.slice(oldPath.length)] = state.folderOpen[k];'));
check('suppression remonte les sous-dossiers', app.includes('const lift = function (p)') && app.includes('state.customFolders = (state.customFolders || []).map(function (p) { return normPath(p); }).filter(function (p) { return p && p !== path; })'));
check('deplacement de dossier coherent', app.includes('async function moveFolder(folderId, targetParent)') && app.includes("parent.indexOf(path + '/') === 0") && app.includes('next + q.slice(path.length)'));
check('sous-dossiers gardent actions et glisser', app.includes('data-folder="${esc(fid)}"${pad}') && app.includes('data-folder-more="${esc(fid)}"') && css.includes('.folder-row.drag-ghost{'));

if (failures > 0) {
  console.log('md9-subfolders: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-subfolders: OK (' + total + ' controles)');
