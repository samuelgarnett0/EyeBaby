// Your own picture books: made in Canva (or anything else), brought in as a PDF, a zip of page
// pictures, or the pictures themselves. Every page becomes a picture stored on this phone.
import { getState, setState, uid } from './store.js';
import { saveBlob, deleteMedia } from './media.js';

const PAGE_W = 1800;   // long edge in pixels – sharp on a big phone or a fold, without filling it up

const naturalSort = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

async function canvasBlob(c) {
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));
}

async function shrinkImage(blob) {
  try {
    const bmp = await createImageBitmap(blob);
    const k = Math.min(1, PAGE_W / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return { blob: (await canvasBlob(c)) || blob, w: c.width, h: c.height };
  } catch {
    return { blob, w: 0, h: 0 };
  }
}

async function pdfPages(file, onProgress) {
  const pdfjs = await import('pdfjs-dist');
  // Vite bundles this as a plain .js worker, which the Android app serves with the right type
  if (!pdfjs.GlobalWorkerOptions.workerPort) pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), { type: 'module' });
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const out = [];
  for (let n = 1; n <= doc.numPages; n++) {
    onProgress?.(n, doc.numPages);
    const page = await doc.getPage(n);
    const v1 = page.getViewport({ scale: 1 });
    const scale = PAGE_W / Math.max(v1.width, v1.height);
    const vp = page.getViewport({ scale });
    const c = document.createElement('canvas');
    c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp, canvas: c }).promise;
    out.push({ blob: await canvasBlob(c), w: c.width, h: c.height });
    page.cleanup?.();
  }
  try { await (task.destroy?.() ?? doc.destroy?.()); } catch { /* already gone */ }
  return out;
}

async function zipPages(file, onProgress) {
  const { unzipSync } = await import('fflate');
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const names = Object.keys(files).filter((n) => /\.(png|jpe?g|webp)$/i.test(n) && !n.startsWith('__MACOSX')).sort(naturalSort);
  const out = [];
  for (let i = 0; i < names.length; i++) {
    onProgress?.(i + 1, names.length);
    const type = /png$/i.test(names[i]) ? 'image/png' : /webp$/i.test(names[i]) ? 'image/webp' : 'image/jpeg';
    out.push(await shrinkImage(new Blob([files[names[i]]], { type })));
  }
  return out;
}

/**
 * Turn picked files into book pages. Accepts one PDF, one zip, or several pictures (sorted by name,
 * which is how Canva numbers its pages).
 */
export async function filesToPages(fileList, onProgress) {
  const files = [...fileList];
  const pdf = files.find((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  if (pdf) return pdfPages(pdf, onProgress);
  const zip = files.find((f) => /zip/.test(f.type) || /\.zip$/i.test(f.name));
  if (zip) return zipPages(zip, onProgress);
  const imgs = files.filter((f) => f.type.startsWith('image/')).sort((a, b) => naturalSort(a.name, b.name));
  const out = [];
  for (let i = 0; i < imgs.length; i++) { onProgress?.(i + 1, imgs.length); out.push(await shrinkImage(imgs[i])); }
  return out;
}

/** Save a new book; returns it. */
export async function createBook({ title, ages, pages }) {
  const ids = [];
  for (const p of pages) ids.push(await saveBlob(p.blob, 'pg'));
  const first = pages[0] || {};
  const book = { id: uid(), title: title.trim() || 'Our story', ages: ages || [0, 72], pages: ids, ratio: first.w && first.h ? first.w / first.h : 4 / 3, added: Date.now() };
  setState((s) => ({ storybooks: [book, ...(s.storybooks || [])] }));
  return book;
}

export function deleteBook(id) {
  const s = getState();
  const book = (s.storybooks || []).find((b) => b.id === id);
  if (!book) return;
  book.pages.forEach(deleteMedia);
  clearNarration(`book:${id}`);
  setState((x) => ({ storybooks: x.storybooks.filter((b) => b.id !== id) }));
}

export function renameBook(id, title) {
  setState((x) => ({ storybooks: x.storybooks.map((b) => (b.id === id ? { ...b, title } : b)) }));
}

/** A custom book in the same shape as a built-in story, so one reader handles both. */
export const bookAsStory = (b) => ({
  id: `book:${b.id}`, bookId: b.id, custom: true, title: b.title, ages: b.ages, ratio: b.ratio,
  cover: b.pages[0], pages: b.pages.map((m) => ({ img: m })),
});

// ---------- narration ----------
export const narrationFor = (storyId, s = getState()) => s.narrations?.[storyId] || null;

export async function saveNarrationPage(storyId, index, blob, by) {
  const id = await saveBlob(blob, 'nr');
  setState((s) => {
    const cur = s.narrations?.[storyId] || { by, pages: {} };
    const old = cur.pages[index];
    if (old) deleteMedia(old);
    return { narrations: { ...s.narrations, [storyId]: { ...cur, by: by || cur.by, at: Date.now(), pages: { ...cur.pages, [index]: id } } } };
  });
}

export function clearNarration(storyId) {
  const n = getState().narrations?.[storyId];
  if (!n) return;
  Object.values(n.pages).forEach(deleteMedia);
  setState((s) => { const next = { ...s.narrations }; delete next[storyId]; return { narrations: next }; });
}

/** Best recording format this phone supports. */
export function recorderType() {
  const opts = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];
  return opts.find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || '';
}
