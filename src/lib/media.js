// Photos and videos for key moments. They live in IndexedDB (localStorage is far too small),
// on this phone only: backups and partner swaps carry the descriptions, not the files.
import { useEffect, useState } from 'preact/hooks';

const DB = 'everycoo-media';
const STORE = 'media';
let dbp = null;

function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}

function tx(mode, fn) {
  return db().then((d) => new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => res(out?.result ?? out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('Storage is full'));
  }));
}

const urls = new Map();

/** Shrink big photos so a year of them doesn't fill the phone (long edge 2048 px). */
async function prepareImage(file) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 1.5e6) return { blob: file, w: bmp.width, h: bmp.height };
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));
    return { blob: blob || file, w: c.width, h: c.height };
  } catch {
    return { blob: file, w: 0, h: 0 };
  }
}

function videoSize(file) {
  return new Promise((res) => {
    const v = document.createElement('video');
    const u = URL.createObjectURL(file);
    v.preload = 'metadata'; v.muted = true; v.src = u;
    v.onloadedmetadata = () => { res({ w: v.videoWidth, h: v.videoHeight, secs: v.duration }); URL.revokeObjectURL(u); };
    v.onerror = () => { res({ w: 0, h: 0, secs: 0 }); URL.revokeObjectURL(u); };
  });
}

/** Save a picked file; returns { mediaId, type, w, h, secs }. */
export async function saveMedia(file) {
  const type = file.type.startsWith('video') ? 'video' : 'image';
  const id = `m_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const info = type === 'image' ? await prepareImage(file) : { blob: file, ...(await videoSize(file)) };
  await tx('readwrite', (s) => s.put(info.blob, id));
  urls.set(id, URL.createObjectURL(info.blob));
  return { mediaId: id, type, w: info.w, h: info.h, secs: info.secs || 0 };
}

/** Store any blob (book pages, narration audio). Returns its id. */
export async function saveBlob(blob, prefix = 'b') {
  const id = `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  await tx('readwrite', (s) => s.put(blob, id));
  urls.set(id, URL.createObjectURL(blob));
  return id;
}

export function deleteMedia(id) {
  if (!id) return Promise.resolve();
  const u = urls.get(id);
  if (u) { URL.revokeObjectURL(u); urls.delete(id); }
  return tx('readwrite', (s) => s.delete(id)).catch(() => {});
}

export async function mediaUrl(id) {
  if (!id) return null;
  if (urls.has(id)) return urls.get(id);
  const blob = await tx('readonly', (s) => s.get(id)).catch(() => null);
  if (!blob) return null;
  const u = URL.createObjectURL(blob);
  urls.set(id, u);
  return u;
}

/** Object URL for a stored photo/video; null while loading, false if it isn't on this phone. */
export function useMediaUrl(id) {
  const [u, setU] = useState(() => urls.get(id) || null);
  useEffect(() => {
    let live = true;
    if (urls.has(id)) { setU(urls.get(id)); return undefined; }
    mediaUrl(id).then((x) => live && setU(x || false));
    return () => { live = false; };
  }, [id]);
  return u;
}
