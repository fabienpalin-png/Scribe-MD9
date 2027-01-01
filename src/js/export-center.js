// ScribeMD 9 - centre d'export et d'import (fenêtres, formats, images, JSON Scribe MD).
import { parseMarkdown, parseTableMarkdown } from './markdown.js?v=9.0.0';
import {
  parseInlineRuns,
  markdownToHtml,
  markdownToDocx,
  markdownToOdt,
  markdownToRtf,
  markdownToPdf,
  markdownToLatex,
  markdownToEpub,
  importDocument
} from './convert.js?v=9.0.0';
import { buildZip, readZip, dataUrlToBytes } from './zip.js?v=9.0.0';
import { storage, newId } from './storage.js?v=9.0.0';

let app = null;

const FORMATS = [
  { id: 'txt',  label: 'Texte brut (.txt)',          ext: 'txt',  mime: 'text/plain;charset=utf-8', images: false },
  { id: 'docx', label: 'Word (.docx)',               ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', images: true },
  { id: 'odt',  label: 'LibreOffice (.odt)',         ext: 'odt',  mime: 'application/vnd.oasis.opendocument.text', images: true },
  { id: 'pdf',  label: 'PDF (.pdf)',                 ext: 'pdf',  mime: 'application/pdf', images: false },
  { id: 'html', label: 'HTML (.html)',               ext: 'html', mime: 'text/html;charset=utf-8', images: true },
  { id: 'rtf',  label: 'RTF (.rtf)',                 ext: 'rtf',  mime: 'application/rtf', images: false },
  { id: 'tex',  label: 'LaTeX (.tex)',               ext: 'tex',  mime: 'application/x-tex', images: false },
  { id: 'epub', label: 'EPUB (.epub)',               ext: 'epub', mime: 'application/epub+zip', images: true },
  { id: 'json', label: 'JSON Scribe MD (.json)',     ext: 'json', mime: 'application/json', images: true, json: true }
];

const MIME_BY_EXT = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp'
};

export function initExportCenter(context) {
  app = context;
}

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function xmlEscape(value) {
  return esc(value).replace(/&#39;/g, '&apos;');
}

function formatInfo(id) {
  const key = String(id || '').toLowerCase();
  return FORMATS.find(function (f) { return f.id === key; }) || FORMATS[0];
}

function textToBytes(value) {
  return new TextEncoder().encode(String(value == null ? '' : value));
}

function bytesToText(bytes) {
  return new TextDecoder('utf-8').decode(bytes || new Uint8Array(0));
}

function safeFileBase(value) {
  return String(value == null ? '' : value).replace(/[\\/:*?"<>|]+/g, '_').replace(/\.+$/g, '').trim() || 'document';
}

function mimeFromDataUrl(dataUrl) {
  const match = /^data:([^;,]+)/i.exec(String(dataUrl || ''));
  return match ? match[1].toLowerCase() : '';
}

function extFromMime(mime) {
  const clean = String(mime || '').toLowerCase().replace(/^image\//, '').replace('svg+xml', 'svg').replace('jpeg', 'jpg');
  return /^[a-z0-9]+$/.test(clean) ? clean : 'png';
}

function bytesToDataUrl(bytes, mime) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return 'data:' + (mime || 'application/octet-stream') + ';base64,' + btoa(binary);
}

function imageDimensions(bytes, mime) {
  const b = bytes || new Uint8Array(0);
  try {
    if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) {
      const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
      return { width: dv.getUint32(16), height: dv.getUint32(20) };
    }
    if (b.length >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) {
      const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
      return { width: dv.getUint16(6, true), height: dv.getUint16(8, true) };
    }
    if (b.length >= 4 && b[0] === 0xFF && b[1] === 0xD8) {
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xFF) { i += 1; continue; }
        const marker = b[i + 1];
        i += 2;
        if (marker === 0xD8 || marker === 0xD9 || (marker >= 0xD0 && marker <= 0xD7)) continue;
        if (i + 1 >= b.length) break;
        const len = (b[i] << 8) | b[i + 1];
        if (marker >= 0xC0 && marker <= 0xC3 && i + 7 < b.length) {
          return { width: (b[i + 5] << 8) | b[i + 6], height: (b[i + 3] << 8) | b[i + 4] };
        }
        if (len < 2) break;
        i += len;
      }
    }
  } catch (e) { /* dimensions par défaut */ }
  return { width: 480, height: 320 };
}

function collectImageIds(markdown) {
  const ids = [];
  const re = /!\[[^\]]*\]\(img:([^)\s]+)\)/g;
  let match;
  while ((match = re.exec(String(markdown || '')))) {
    if (ids.indexOf(match[1]) < 0) ids.push(match[1]);
  }
  return ids;
}

function resolveImagesForMarkdown(markdown) {
  const state = app.getState();
  const items = (state && state.libItems) || [];
  const out = [];
  collectImageIds(markdown).forEach(function (id) {
    const item = items.find(function (x) { return x && x.id === id; });
    if (!item || !item.src) return;
    const mime = mimeFromDataUrl(item.src) || item.mime || 'image/png';
    let bytes = new Uint8Array(0);
    try { bytes = dataUrlToBytes(item.src); } catch (e) { /* image illisible */ }
    out.push({
      id: id,
      name: item.name || id,
      mime: mime,
      ext: extFromMime(mime),
      dataUrl: item.src,
      bytes: bytes
    });
  });
  return out;
}

function serializeImages(images) {
  return (images || []).map(function (img) {
    return {
      id: img.id,
      name: img.name,
      mime: img.mime,
      size: img.bytes ? img.bytes.length : 0,
      data: img.dataUrl || ''
    };
  });
}

function replaceImageRefsWithDataUrls(markdown, images) {
  const map = {};
  (images || []).forEach(function (img) { map[img.id] = img.dataUrl; });
  return String(markdown || '').replace(/!\[([^\]]*)\]\(img:([^)\s]+)\)(\{[^}]*\})?/g, function (match, alt, id, attrs) {
    return map[id] ? '![' + alt + '](' + map[id] + ')' + (attrs || '') : match;
  });
}

function uniqueEntryName(base, ext, used) {
  let name = base + '.' + ext;
  let n = 2;
  while (used[name.toLowerCase()]) name = base + '-' + (n++) + '.' + ext;
  used[name.toLowerCase()] = true;
  return name;
}

function buildImageFolderEntries(images, usedNames) {
  const used = usedNames || {};
  const out = [];
  (images || []).forEach(function (img) {
    if (!img.bytes || !img.bytes.length) return;
    const base = safeFileBase(String(img.name || img.id || 'image').replace(/\.[^.]+$/, ''));
    let name = base + '.' + img.ext;
    let n = 2;
    while (used[name.toLowerCase()]) name = base + '-' + (n++) + '.' + img.ext;
    used[name.toLowerCase()] = true;
    out.push({ name: 'images/' + name, data: img.bytes });
  });
  return out;
}

function markdownToPlainText(title, markdown) {
  const blocks = parseMarkdown(markdown);
  const clean = function (value) {
    return parseInlineRuns(value || '').map(function (run) { return run.text; }).join('');
  };
  const lines = [];
  let ordered = 0;
  blocks.forEach(function (block) {
    const type = block.type || 'p';
    if (type === 'h1' || type === 'h2' || type === 'h3' || type === 'h4') {
      ordered = 0; lines.push(clean(block.text)); lines.push('');
    } else if (type === 'li') {
      ordered = 0; lines.push('- ' + clean(block.text));
    } else if (type === 'oli') {
      ordered += 1; lines.push(ordered + '. ' + clean(block.text));
    } else if (type === 'quote') {
      ordered = 0; lines.push('> ' + clean(block.text));
    } else if (type === 'hr') {
      ordered = 0; lines.push('---');
    } else if (type === 'image') {
      ordered = 0; lines.push('[Image : ' + (block.alt || block.src || '') + ']');
    } else if (type === 'table') {
      ordered = 0;
      const table = parseTableMarkdown(block.text) || { rows: [] };
      (table.rows || []).forEach(function (row) { lines.push(row.join(' | ')); });
    } else {
      ordered = 0; lines.push(clean(block.text)); lines.push('');
    }
  });
  let body = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const cleanTitle = String(title || '').trim();
  if (cleanTitle && !(blocks[0] && blocks[0].type === 'h1')) body = cleanTitle + (body ? '\n\n' + body : '');
  return body + '\n';
}

async function embedDocxImages(docxBytes, images) {
  const entries = await readZip(docxBytes);
  let documentXml = bytesToText(entries.get('word/document.xml'));
  let relsXml = bytesToText(entries.get('word/_rels/document.xml.rels'));
  let typesXml = bytesToText(entries.get('[Content_Types].xml'));
  if (documentXml.indexOf('xmlns:wp=') < 0) {
    documentXml = documentXml.replace('<w:document ', '<w:document xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" ');
  }
  let maxRel = 1;
  relsXml.replace(/Id="rId(\d+)"/g, function (m, n) { maxRel = Math.max(maxRel, parseInt(n, 10) || 0); return m; });
  const mediaEntries = [];
  let imgCount = 0;
  images.forEach(function (img) {
    if (!img.bytes || !img.bytes.length) return;
    imgCount += 1;
    const ext = img.ext || 'png';
    const mime = img.mime || MIME_BY_EXT[ext] || 'image/png';
    const name = 'image' + imgCount + '.' + ext;
    const relId = 'rId' + (++maxRel);
    relsXml = relsXml.replace('</Relationships>', '<Relationship Id="' + relId + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + name + '"/></Relationships>');
    if (!new RegExp('<Default Extension="' + ext + '"', 'i').test(typesXml)) {
      typesXml = typesXml.replace('</Types>', '<Default Extension="' + ext + '" ContentType="' + mime + '"/></Types>');
    }
    mediaEntries.push({ name: 'word/media/' + name, data: img.bytes });
    const dims = imageDimensions(img.bytes, mime);
    const maxW = 5486400;
    let cx = Math.round((dims.width || 480) * 9525);
    let cy = Math.round((dims.height || 320) * 9525);
    if (cx > maxW) { const ratio = maxW / cx; cx = maxW; cy = Math.round(cy * ratio); }
    const drawing = '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + imgCount + '" name="' + xmlEscape(img.name || name) + '"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="' + xmlEscape(img.name || name) + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + relId + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
    const re = /<w:p>(?:(?!<\/w:p>)[\s\S])*?\[Image : [\s\S]*?<\/w:p>/;
    if (re.test(documentXml)) documentXml = documentXml.replace(re, function () { return drawing; });
  });
  const out = [];
  entries.forEach(function (data, name) {
    if (name === 'word/document.xml') out.push({ name: name, data: documentXml });
    else if (name === 'word/_rels/document.xml.rels') out.push({ name: name, data: relsXml });
    else if (name === '[Content_Types].xml') out.push({ name: name, data: typesXml });
    else out.push({ name: name, data: data });
  });
  mediaEntries.forEach(function (entry) { out.push(entry); });
  return buildZip(out);
}

async function embedOdtImages(odtBytes, images) {
  const entries = await readZip(odtBytes);
  let contentXml = bytesToText(entries.get('content.xml'));
  let manifestXml = bytesToText(entries.get('META-INF/manifest.xml'));
  if (contentXml.indexOf('xmlns:draw=') < 0) {
    contentXml = contentXml.replace('xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"', 'xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"');
  }
  const mediaEntries = [];
  let imgCount = 0;
  images.forEach(function (img) {
    if (!img.bytes || !img.bytes.length) return;
    imgCount += 1;
    const ext = img.ext || 'png';
    const mime = img.mime || MIME_BY_EXT[ext] || 'image/png';
    const name = 'image' + imgCount + '.' + ext;
    const href = 'Pictures/' + name;
    const dims = imageDimensions(img.bytes, mime);
    let widthCm = (dims.width || 480) * 2.54 / 96;
    let heightCm = (dims.height || 320) * 2.54 / 96;
    if (widthCm > 16) { const ratio = 16 / widthCm; widthCm = 16; heightCm *= ratio; }
    const frame = '<text:p text:style-name="PImage"><draw:frame draw:name="' + xmlEscape(img.name || name) + '" text:anchor-type="as-char" svg:width="' + widthCm.toFixed(2) + 'cm" svg:height="' + heightCm.toFixed(2) + 'cm"><draw:image xlink:href="' + href + '" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame></text:p>';
    const re = /<text:p text:style-name="PImage">\[Image : [\s\S]*?<\/text:p>/;
    if (re.test(contentXml)) contentXml = contentXml.replace(re, function () { return frame; });
    mediaEntries.push({ name: href, data: img.bytes });
    manifestXml = manifestXml.replace('</manifest:manifest>', '<manifest:file-entry manifest:full-path="' + href + '" manifest:media-type="' + mime + '"/></manifest:manifest>');
  });
  const out = [];
  entries.forEach(function (data, name) {
    if (name === 'content.xml') out.push({ name: name, data: contentXml });
    else if (name === 'META-INF/manifest.xml') out.push({ name: name, data: manifestXml });
    else out.push({ name: name, data: data });
  });
  mediaEntries.forEach(function (entry) { out.push(entry); });
  return buildZip(out);
}

async function convertToBytes(format, title, markdown, images, embed) {
  const withEmbed = Boolean(embed) && images && images.length > 0;
  if (format === 'txt') {
    return { bytes: textToBytes(markdownToPlainText(title, markdown)), ext: 'txt', mime: 'text/plain;charset=utf-8' };
  }
  if (format === 'html') {
    const md = withEmbed ? replaceImageRefsWithDataUrls(markdown, images) : markdown;
    return { bytes: textToBytes(markdownToHtml(title, md)), ext: 'html', mime: 'text/html;charset=utf-8' };
  }
  if (format === 'epub') {
    const md = withEmbed ? replaceImageRefsWithDataUrls(markdown, images) : markdown;
    return { bytes: await markdownToEpub(title, md), ext: 'epub', mime: 'application/epub+zip' };
  }
  if (format === 'docx') {
    const base = await markdownToDocx(title, markdown);
    return { bytes: withEmbed ? await embedDocxImages(base, images) : base, ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
  }
  if (format === 'odt') {
    const base = await markdownToOdt(title, markdown);
    return { bytes: withEmbed ? await embedOdtImages(base, images) : base, ext: 'odt', mime: 'application/vnd.oasis.opendocument.text' };
  }
  if (format === 'rtf') return { bytes: textToBytes(markdownToRtf(title, markdown)), ext: 'rtf', mime: 'application/rtf' };
  if (format === 'pdf') return { bytes: markdownToPdf(title, markdown), ext: 'pdf', mime: 'application/pdf' };
  if (format === 'tex') return { bytes: textToBytes(markdownToLatex(title, markdown)), ext: 'tex', mime: 'application/x-tex' };
  return { bytes: textToBytes(markdownToPlainText(title, markdown)), ext: 'txt', mime: 'text/plain;charset=utf-8' };
}

function docPayload(doc, markdown) {
  return {
    title: doc.title || 'Sans titre',
    folder: doc.folder || null,
    markdown: String(markdown || ''),
    pinned: Boolean(doc.favorite),
    createdAt: doc.createdAt || Date.now(),
    updatedAt: doc.updatedAt || Date.now()
  };
}

function libraryImagePayload(item) {
  const mime = mimeFromDataUrl(item.src) || item.mime || 'image/png';
  let size = item.bytes || 0;
  if (!size) { try { size = dataUrlToBytes(item.src).length; } catch (e) { size = 0; } }
  return {
    id: item.id,
    name: item.name || item.id,
    mime: mime,
    size: size,
    createdAt: item.createdAt || 0,
    folder: item.folder || '',
    data: item.src
  };
}

function buildWorkspacePayload(docs) {
  const state = app.getState();
  const imageMap = {};
  const images = [];
  (docs || []).forEach(function (entry) {
    resolveImagesForMarkdown(entry.markdown).forEach(function (img) {
      if (imageMap[img.id]) return;
      imageMap[img.id] = true;
      images.push({ id: img.id, name: img.name, mime: img.mime, size: img.bytes ? img.bytes.length : 0, data: img.dataUrl });
    });
  });
  if (!docs) {
    (state.libItems || []).forEach(function (item) {
      if (item && item.type === 'image' && item.src) images.push(libraryImagePayload(item));
    });
  }
  const folderList = [];
  (docs || []).forEach(function (entry) { if (entry.folder && folderList.indexOf(entry.folder) < 0) folderList.push(entry.folder); });
  if (!docs) Object.keys(state.folders || {}).forEach(function (f) { if (folderList.indexOf(f) < 0) folderList.push(f); });
  const files = [];
  if (!docs) {
    (state.libItems || []).forEach(function (item) {
      if (item && item.type === 'file' && item.src) {
        files.push({ id: item.id, name: item.name || item.id, mime: item.mime || 'application/octet-stream', size: item.bytes || 0, folder: item.folder || '', data: item.src });
      }
    });
  }
  return {
    format: 'scribemd9-workspace',
    version: 9,
    generator: 'ScribeMD 9',
    readBy: 'Scribe MD uniquement',
    exportedAt: new Date().toISOString(),
    documents: docs || [],
    folders: folderList,
    images: images,
    files: files
  };
}

export async function exportWorkspaceJson(filename) {
  await app.flushSave().catch(function () {});
  const state = app.getState();
  const docs = Object.values(state.docs || {}).map(function (doc) {
    const markdown = doc.id === state.docId ? app.currentMarkdown() : (doc.markdown || '');
    return docPayload(doc, markdown);
  });
  const payload = buildWorkspacePayload(null);
  const finalPayload = Object.assign({}, payload, { documents: docs, images: payload.images });
  const name = filename || ('scribemd9-etat-' + new Date().toISOString().slice(0, 10) + '.json');
  app.realDownloadBlob(name, JSON.stringify(finalPayload, null, 2), 'application/json');
  app.showToast('Export JSON de l’état actuel (lisible uniquement par Scribe MD)');
  return finalPayload;
}

function downloadSingleJson(doc, markdown, baseName) {
  const images = resolveImagesForMarkdown(markdown);
  const payload = {
    format: 'scribemd9-document',
    version: 9,
    generator: 'ScribeMD 9',
    readBy: 'Scribe MD uniquement',
    exportedAt: new Date().toISOString(),
    document: docPayload(doc, markdown),
    images: serializeImages(images)
  };
  app.realDownloadBlob(baseName + '.json', JSON.stringify(payload, null, 2), 'application/json');
  app.showToast('Export JSON (lisible uniquement par Scribe MD) : ' + baseName + '.json');
}

export async function exportSelection(options) {
  const opts = options || {};
  const state = app.getState();
  const format = String(opts.format || 'txt').toLowerCase();
  const info = formatInfo(format);
  let includeImages = Boolean(opts.includeImages);
  if (info.json) includeImages = true;
  await app.flushSave().catch(function () {});

  let docs = [];
  let baseName = 'document';
  let isFolder = false;
  if (opts.folderId) {
    isFolder = true;
    const folder = app.normPath(opts.folderId);
    docs = Object.values(state.docs).filter(function (d) { return d.folder === folder || (d.folder && d.folder.indexOf(folder + '/') === 0); });
    baseName = safeFileBase('dossier-' + (folder || 'racine').replace(/\//g, '-'));
    if (!docs.length) { app.showToast('Aucun document dans ce dossier'); return; }
    docs = docs.map(function (d) { return { doc: d, markdown: d.markdown || '' }; });
  } else {
    const doc = state.docs[opts.docId || state.docId];
    if (!doc) return;
    const isCurrent = !opts.docId || opts.docId === state.docId;
    docs = [{ doc: doc, markdown: isCurrent ? app.currentMarkdown() : (doc.markdown || '') }];
    baseName = safeFileBase(doc.title || 'document');
  }

  if (info.json) {
    if (docs.length > 1) {
      const payload = buildWorkspacePayload(docs.map(function (entry) { return docPayload(entry.doc, entry.markdown); }));
      app.realDownloadBlob(baseName + '.json', JSON.stringify(payload, null, 2), 'application/json');
      app.showToast('Export JSON du dossier (lisible uniquement par Scribe MD) : ' + baseName + '.json');
      return;
    }
    const entry = docs[0];
    const doc = Object.assign({}, entry.doc, { title: entry.doc.title || 'Sans titre' });
    downloadSingleJson(doc, entry.markdown, baseName);
    return;
  }

  if (docs.length > 1) {
    const entries = [];
    const used = {};
    const allImages = [];
    const imageMap = {};
    for (const entry of docs) {
      const images = resolveImagesForMarkdown(entry.markdown);
      const embed = includeImages && info.images;
      const built = await convertToBytes(info.id, entry.doc.title || 'Sans titre', entry.markdown, images, embed);
      const fileName = uniqueEntryName(safeFileBase(entry.doc.title || 'document'), built.ext, used);
      entries.push({ name: fileName, data: built.bytes });
      if (includeImages && !info.images) {
        images.forEach(function (img) {
          if (!imageMap[img.id]) { imageMap[img.id] = true; allImages.push(img); }
        });
      }
    }
    if (includeImages && !info.images && allImages.length) {
      buildImageFolderEntries(allImages).forEach(function (entry) { entries.push(entry); });
    }
    app.realDownloadBlob(baseName + '.zip', buildZip(entries), 'application/zip');
    app.showToast('Export ' + info.id.toUpperCase() + ' du dossier (ZIP) : ' + baseName + '.zip');
    return;
  }

  const entry = docs[0];
  const title = entry.doc.title || 'Sans titre';
  const markdown = entry.markdown;
  const images = resolveImagesForMarkdown(markdown);
  const wantImages = includeImages && images.length > 0;
  if (!wantImages || info.images) {
    const built = await convertToBytes(info.id, title, markdown, images, wantImages);
    app.realDownloadBlob(baseName + '.' + built.ext, built.bytes, built.mime);
    app.showToast('Export ' + info.id.toUpperCase() + (wantImages && info.images ? ' avec images' : '') + ' : ' + baseName + '.' + built.ext);
    return;
  }
  const built = await convertToBytes(info.id, title, markdown, images, false);
  const entries = [{ name: baseName + '.' + built.ext, data: built.bytes }];
  buildImageFolderEntries(images).forEach(function (item) { entries.push(item); });
  app.realDownloadBlob(baseName + '.zip', buildZip(entries), 'application/zip');
  app.showToast('Export ' + info.id.toUpperCase() + ' avec images (ZIP) : ' + baseName + '.zip');
}

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById('export-center-style')) return;
  const style = document.createElement('style');
  style.id = 'export-center-style';
  style.textContent = [
    '.export-modal-card{width:min(560px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto}',
    '.export-modal-card .real-modal-msg{white-space:pre-line}',
    '.export-field{display:flex;flex-direction:column;gap:6px;margin:12px 0 0}',
    '.export-field label{font-size:12.5px;color:var(--soft)}',
    '.export-field select{width:100%;box-sizing:border-box;border:1px solid var(--line-strong);border-radius:8px;background:var(--paper);color:var(--ink);font:inherit;font-size:13px;padding:9px 10px;outline:none}',
    '.export-check{display:flex;align-items:flex-start;gap:8px;margin:12px 0 0;font-size:13px;line-height:1.45;color:var(--text)}',
    '.export-check input{margin-top:2px}',
    '.export-note{font-size:12.5px;line-height:1.55;color:var(--soft);background:var(--hover);border:1px solid var(--line);border-radius:8px;padding:10px 12px;margin:12px 0 0;white-space:pre-line}',
    '.export-note.warn{border-color:#c9a227;background:rgba(201,162,39,.12);color:var(--text)}',
    '.export-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px;flex-wrap:wrap}',
    '.export-actions .btn-ghost,.export-actions .btn-primary{padding:7px 12px;border-radius:8px;font-size:12.5px;cursor:pointer}',
    '.export-actions .btn-ghost{border:1px solid var(--line-strong);background:transparent;color:var(--text)}',
    '.export-actions .btn-primary{border:1px solid var(--ink);background:var(--ink);color:var(--bg)}'
  ].join('\n');
  document.head.appendChild(style);
}

function closeLayer(layer) {
  if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
}

function removeOpenLayers() {
  if (typeof document === 'undefined') return;
  Array.from(document.querySelectorAll('.export-center-layer')).forEach(function (el) {
    if (el && el.parentNode) el.parentNode.removeChild(el);
  });
}

export function openExportDialog(options) {
  if (!app) return;
  ensureStyles();
  const opts = options || {};
  const state = app.getState();
  const folderId = opts.folderId || null;
  const docId = opts.docId || null;
  const layer = document.createElement('div');
  removeOpenLayers();
  layer.className = 'overlay warm-overlay real-modal-overlay export-center-layer';
  const optionsHtml = FORMATS.map(function (f) {
    return '<option value="' + f.id + '">' + esc(f.label) + '</option>';
  }).join('');
  layer.innerHTML = '<div class="real-modal-card export-modal-card" role="dialog" aria-modal="true" aria-label="Exporter">' +
    '<h2>' + (folderId ? 'Exporter le dossier' : 'Exporter le document') + '</h2>' +
    '<p class="real-modal-msg">Choisissez le format de sortie. La case « Inclure les images » ajoute les images référencées.</p>' +
    '<div class="export-field"><label for="exportFormat">Format</label><select id="exportFormat" class="real-modal-input">' + optionsHtml + '</select></div>' +
    '<label class="export-check"><input type="checkbox" id="exportImages"><span>Inclure les images (images intégrées si le format les prend en charge)</span></label>' +
    '<p class="export-note" id="exportNote"></p>' +
    '<div class="export-actions"><button type="button" class="btn-ghost" data-export-cancel>Annuler</button><button type="button" class="btn-primary" data-export-ok>Exporter</button></div>' +
    '</div>';
  document.body.appendChild(layer);
  const select = layer.querySelector('#exportFormat');
  const imagesBox = layer.querySelector('#exportImages');
  const note = layer.querySelector('#exportNote');
  const preferred = String((state && state.realExport) || '').replace(/^\./, '').toLowerCase();
  if (FORMATS.some(function (f) { return f.id === preferred; })) select.value = preferred;
  else select.value = 'docx';
  let preference = false;
  function refreshNote() {
    const info = formatInfo(select.value);
    if (info.json) {
      imagesBox.disabled = true;
      imagesBox.checked = true;
      note.className = 'export-note warn';
      note.textContent = 'Le fichier JSON n’est lisible que par Scribe MD. Il contient l’état actuel du document et ses images.';
      return;
    }
    if (imagesBox.disabled) { imagesBox.disabled = false; imagesBox.checked = preference; }
    if (imagesBox.checked) {
      preference = true;
      if (info.images) {
        note.className = 'export-note';
        note.textContent = 'Les images référencées seront intégrées dans le document.';
      } else {
        note.className = 'export-note warn';
        note.textContent = 'Ce format ne prend pas en charge les images intégrées. L’export produira une archive ZIP contenant le document et un dossier images/ avec les images associées.';
      }
    } else {
      note.className = 'export-note';
      note.textContent = 'Les images ne seront pas incluses dans l’export.';
    }
  }
  select.addEventListener('change', refreshNote);
  imagesBox.addEventListener('change', function () { preference = imagesBox.checked; refreshNote(); });
  refreshNote();
  const finish = function () { closeLayer(layer); };
  layer.querySelector('[data-export-cancel]').addEventListener('click', finish);
  layer.querySelector('[data-export-ok]').addEventListener('click', function () {
    const format = select.value;
    const includeImages = imagesBox.checked;
    finish();
    exportSelection({ docId: docId, folderId: folderId, format: format, includeImages: includeImages }).catch(function (e) {
      app.showToast('Export impossible : ' + (e && e.message ? e.message : e));
    });
  });
  layer.addEventListener('mousedown', function (e) { if (e.target === layer) finish(); });
  layer.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); finish(); } });
  setTimeout(function () { select.focus(); }, 20);
}

function rewriteZipMarkdownRefs(markdown, nameMap) {
  return String(markdown || '').replace(/!\[([^\]]*)\]\(([^)\s]+)\)(\{[^}]*\})?/g, function (match, alt, target, attrs) {
    const raw = String(target || '');
    if (/^(https?:|data:)/i.test(raw)) return match;
    let candidate = raw;
    if (/^img:/i.test(candidate)) candidate = candidate.slice(4);
    try { candidate = decodeURIComponent(candidate); } catch (e) { /* nom brut */ }
    candidate = candidate.split('?')[0].split('#')[0];
    const base = candidate.split('/').pop();
    const noExt = base.replace(/\.[^.]+$/, '');
    const id = nameMap[raw.toLowerCase()] || nameMap[candidate.toLowerCase()] || nameMap[base.toLowerCase()] || nameMap[noExt.toLowerCase()] || nameMap[raw.replace(/^img:/i, '').toLowerCase()];
    return id ? '![' + alt + '](img:' + id + ')' + (attrs || '') : match;
  });
}

export async function importMarkdownZip(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const entries = await readZip(bytes);
  const names = Array.from(entries.keys());
  const mdName = names.find(function (name) {
    return name.indexOf('__MACOSX') < 0 && !name.endsWith('/') && /\.(md|markdown)$/i.test(name);
  });
  if (!mdName) throw new Error('Aucun fichier Markdown (.md) trouvé dans l’archive ZIP.');
  const markdown = bytesToText(entries.get(mdName));
  const imageNames = names.filter(function (name) {
    return name.indexOf('__MACOSX') < 0 && !name.endsWith('/') && /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(name);
  });
  const nameMap = {};
  const state = app.getState();
  for (const name of imageNames) {
    const base = name.split('/').pop();
    const ext = (base.split('.').pop() || '').toLowerCase();
    const mime = MIME_BY_EXT[ext] || 'image/png';
    const data = entries.get(name);
    const dataUrl = bytesToDataUrl(data, mime);
    const id = newId('img');
    const label = base.replace(/\.[^.]+$/, '');
    const record = { id: id, name: label, mime: mime, size: data.length, width: 0, height: 0, createdAt: Date.now(), folder: '', data: dataUrl };
    await storage.saveImage(record);
    if (state && Array.isArray(state.libItems)) {
      state.libItems.push({ id: id, type: 'image', name: label, ext: 'IMG', folder: null, bytes: data.length, date: '', src: dataUrl });
    }
    nameMap[base.toLowerCase()] = id;
    nameMap[label.toLowerCase()] = id;
    nameMap[name.toLowerCase()] = id;
    try { nameMap[decodeURIComponent(name).toLowerCase()] = id; } catch (e) { /* ignore */ }
  }
  const rewritten = rewriteZipMarkdownRefs(markdown, nameMap);
  const parsed = app.parseMarkdown(rewritten);
  const title = parsed.title === 'Sans titre' ? file.name.replace(/\.[^.]+$/, '') : parsed.title;
  const id = app.addDoc(title, null, parsed.html);
  app.afterImport(id);
  app.showToast('Importé : ' + file.name + (imageNames.length ? ' (' + imageNames.length + ' image(s))' : ''));
}

export async function importWorkspaceJson(data) {
  if (!data || typeof data !== 'object') throw new Error('Fichier JSON invalide.');
  if (data.keys && !data.documents && !data.document) {
    Object.keys(data.keys).forEach(function (key) {
      if (data.keys[key] != null) localStorage.setItem(key, JSON.stringify(data.keys[key]));
    });
    location.reload();
    return 0;
  }
  const docs = Array.isArray(data.documents) ? data.documents : (data.document ? [data.document] : []);
  if (!docs.length) throw new Error('Aucun document dans ce fichier JSON.');
  const records = docs.map(function (doc) {
    return {
      title: String(doc.title || 'Sans titre'),
      markdown: String(doc.markdown || ''),
      folder: app.normPath(doc.folder || '') || null,
      pinned: Boolean(doc.pinned),
      createdAt: Number(doc.createdAt) || Date.now(),
      updatedAt: Number(doc.updatedAt) || Date.now()
    };
  });
  const summaries = await storage.listDocs(true);
  for (const item of summaries) { try { await storage.deleteDoc(item.id); } catch (e) { /* ignore */ } }
  const oldImages = await storage.listImages();
  for (const item of oldImages) { try { await storage.deleteImage(item.id); } catch (e) { /* ignore */ } }
  const oldFiles = await storage.listAttachments();
  for (const item of oldFiles) { try { await storage.deleteAttachment(item.id); } catch (e) { /* ignore */ } }

  const images = Array.isArray(data.images) ? data.images : [];
  for (const img of images) {
    if (!img || !img.data) continue;
    const mime = img.mime || mimeFromDataUrl(img.data) || 'image/png';
    let size = img.size || 0;
    if (!size) { try { size = dataUrlToBytes(img.data).length; } catch (e) { size = 0; } }
    await storage.saveImage({
      id: img.id || newId('img'),
      name: img.name || 'image',
      mime: mime,
      size: size,
      width: img.width || 0,
      height: img.height || 0,
      createdAt: img.createdAt || Date.now(),
      folder: img.folder || '',
      data: img.data
    });
  }
  const files = Array.isArray(data.files) ? data.files : [];
  for (const file of files) {
    if (!file || !file.data) continue;
    await storage.saveAttachment({
      id: file.id || newId('file'),
      name: file.name || 'fichier',
      mime: file.mime || 'application/octet-stream',
      size: file.size || 0,
      createdAt: file.createdAt || Date.now(),
      folder: file.folder || '',
      data: file.data
    });
  }

  const folders = [];
  const docFolders = {};
  let firstId = null;
  for (const rec of records) {
    const id = newId('doc');
    if (!firstId) firstId = id;
    if (rec.folder) {
      docFolders[id] = rec.folder;
      if (folders.indexOf(rec.folder) < 0) folders.push(rec.folder);
    }
    await storage.saveDoc({ id: id, title: rec.title, markdown: rec.markdown, createdAt: rec.createdAt, updatedAt: rec.updatedAt, pinned: rec.pinned });
  }
  await storage.setSetting('doc_folders_v1', JSON.stringify(docFolders));
  await storage.setSetting('custom_folders_v1', JSON.stringify(folders));
  await app.reloadState(firstId);
  app.renderAll();
  app.showToast('Import JSON effectué : ' + records.length + ' document(s)');
  return records.length;
}

function openJsonImportWarning(file) {
  ensureStyles();
  const layer = document.createElement('div');
  removeOpenLayers();
  layer.className = 'overlay warm-overlay real-modal-overlay export-center-layer';
  layer.innerHTML = '<div class="real-modal-card export-modal-card" role="dialog" aria-modal="true" aria-label="Importer un fichier JSON">' +
    '<h2>Importer un fichier JSON</h2>' +
    '<p class="real-modal-msg">Attention : l’import du fichier JSON va effacer tout le contenu actuel. Cette opération est irréversible et aucune récupération n’est possible.\n\nVoulez-vous d’abord exporter l’état actuel en JSON ?</p>' +
    '<p class="export-note" id="jsonImportStatus" hidden></p>' +
    '<div class="export-actions"><button type="button" class="btn-ghost" data-json-cancel>Annuler</button><button type="button" class="btn-ghost" data-json-export>Exporter l’état actuel (JSON)</button><button type="button" class="btn-primary" data-json-continue>Continuer l’import</button></div>' +
    '</div>';
  document.body.appendChild(layer);
  const status = layer.querySelector('#jsonImportStatus');
  const finish = function () { closeLayer(layer); };
  layer.querySelector('[data-json-cancel]').addEventListener('click', finish);
  layer.querySelector('[data-json-export]').addEventListener('click', function () {
    exportWorkspaceJson().then(function () {
      status.hidden = false;
      status.className = 'export-note';
      status.textContent = 'L’état actuel a été exporté en JSON. Vous pouvez maintenant continuer l’import.';
    }).catch(function (e) {
      status.hidden = false;
      status.className = 'export-note warn';
      status.textContent = 'Export impossible : ' + (e && e.message ? e.message : e);
    });
  });
  layer.querySelector('[data-json-continue]').addEventListener('click', async function () {
    finish();
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      await importWorkspaceJson(data);
    } catch (e) {
      app.showToast('Import JSON impossible : ' + (e && e.message ? e.message : e));
    }
  });
  layer.addEventListener('mousedown', function (e) { if (e.target === layer) finish(); });
}

async function importSingleFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  let parsed;
  if (['md', 'markdown', 'txt'].includes(ext)) {
    const text = await file.text();
    const p = app.parseMarkdown(text);
    parsed = {
      title: p.title === 'Sans titre' ? file.name.replace(/\.[^.]+$/, '') : p.title,
      html: p.html
    };
  } else {
    const buf = await file.arrayBuffer();
    const imported = await importDocument(file.name, buf);
    parsed = {
      title: imported.title || file.name.replace(/\.[^.]+$/, '') || 'Document importé',
      html: app.parseMarkdown('# ' + (imported.title || 'Document') + '\n\n' + (imported.markdown || '')).html
    };
  }
  const id = app.addDoc(parsed.title || file.name.replace(/\.[^.]+$/, '') || 'Document importé', null, parsed.html);
  app.afterImport(id);
  app.showToast('Importé : ' + file.name);
}

export function openImportDialog() {
  if (!app) return;
  ensureStyles();
  const layer = document.createElement('div');
  removeOpenLayers();
  layer.className = 'overlay warm-overlay real-modal-overlay export-center-layer';
  layer.innerHTML = '<div class="real-modal-card export-modal-card" role="dialog" aria-modal="true" aria-label="Importer">' +
    '<h2>Importer</h2>' +
    '<p class="real-modal-msg">Choisissez un fichier Markdown, texte, Word, LibreOffice, HTML, EPUB, LaTeX, une archive ZIP ou un fichier JSON Scribe MD.</p>' +
    '<label class="export-check"><input type="checkbox" id="importImages"><span>Le fichier Markdown contient des images</span></label>' +
    '<p class="export-note warn" id="importImagesNote" hidden>Pour un fichier Markdown avec images, présentez le fichier ZIP contenant le document .md et le dossier images/ associé (par exemple : MonDocument.zip → MonDocument.md + images/).</p>' +
    '<p class="export-note">Un fichier JSON Scribe MD remplacera tout le contenu actuel après confirmation ; vous pourrez exporter l’état actuel avant de continuer.</p>' +
    '<input type="file" id="importFileInput" hidden>' +
    '<div class="export-actions"><button type="button" class="btn-ghost" data-import-cancel>Annuler</button><button type="button" class="btn-ghost" data-import-json>Importer un JSON…</button><button type="button" class="btn-primary" data-import-choose>Choisir un fichier</button></div>' +
    '</div>';
  document.body.appendChild(layer);
  const check = layer.querySelector('#importImages');
  const note = layer.querySelector('#importImagesNote');
  const input = layer.querySelector('#importFileInput');
  const chooseBtn = layer.querySelector('[data-import-choose]');
  const zipNote = 'Pour un fichier Markdown avec images, présentez le fichier ZIP contenant le document .md et le dossier images/ associé (par exemple : MonDocument.zip → MonDocument.md + images/).';
  function updateAccept() {
    if (check.checked) {
      note.hidden = false;
      note.textContent = zipNote;
      input.accept = '.zip,application/zip';
      chooseBtn.textContent = 'Choisir le ZIP';
    } else {
      note.hidden = true;
      input.accept = '.md,.markdown,.txt,.docx,.odt,.rtf,.html,.htm,.epub,.tex,.json,.zip,application/json,application/zip,text/markdown,text/plain';
      chooseBtn.textContent = 'Choisir un fichier';
    }
  }
  check.addEventListener('change', updateAccept);
  updateAccept();
  const finish = function () { closeLayer(layer); };
  layer.querySelector('[data-import-cancel]').addEventListener('click', finish);
  chooseBtn.addEventListener('click', function () { updateAccept(); input.value = ''; input.click(); });
  layer.querySelector('[data-import-json]').addEventListener('click', function () {
    input.accept = '.json,application/json';
    input.value = '';
    input.click();
  });
  input.addEventListener('change', async function () {
    const file = input.files && input.files[0];
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (ext === 'json') { finish(); openJsonImportWarning(file); return; }
    if (ext === 'zip') {
      finish();
      try { await importMarkdownZip(file); } catch (e) { app.showToast('Import ZIP impossible : ' + (e && e.message ? e.message : e)); }
      return;
    }
    if (check.checked && (ext === 'md' || ext === 'markdown')) {
      note.hidden = false;
      note.textContent = 'Pour importer un Markdown avec images, sélectionnez l’archive ZIP contenant le document .md et le dossier images/ associé.';
      app.showToast('Sélectionnez le fichier ZIP avec le dossier images/');
      return;
    }
    finish();
    try { await importSingleFile(file); } catch (e) { app.showToast('Import impossible : ' + (e && e.message ? e.message : e)); }
  });
  layer.addEventListener('mousedown', function (e) { if (e.target === layer) finish(); });
  layer.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); finish(); } });
  setTimeout(function () { chooseBtn.focus(); }, 20);
}
