// Find children's books on the web: Google Books first, Open Library if that fails or finds nothing.
// Both are free, keyless and send CORS headers. Results: [{ title, author, cover, year, isbn, pages, src }]

const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
const https = (u) => (u ? u.replace(/^http:/, 'https:').replace('&edge=curl', '') : '');
const isIsbn = (q) => /^(97[89])?\d{9}[\dX]$/i.test(q.replace(/[-\s]/g, ''));

async function getJson(url, ms = 7000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(timer); }
}

async function google(q) {
  const query = isIsbn(q) ? `isbn:${q.replace(/[-\s]/g, '')}` : q;
  const j = await getJson(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=20&printType=books&langRestrict=en`);
  return (j.items || []).map((it) => {
    const v = it.volumeInfo || {};
    const img = v.imageLinks || {};
    const ids = v.industryIdentifiers || [];
    return {
      title: clean([v.title, v.subtitle && v.subtitle.length < 40 ? v.subtitle : ''].filter(Boolean).join(': ')),
      author: clean((v.authors || []).slice(0, 2).join(', ')),
      cover: https(img.thumbnail || img.smallThumbnail),
      year: (v.publishedDate || '').slice(0, 4),
      isbn: (ids.find((x) => x.type === 'ISBN_13') || ids[0] || {}).identifier || '',
      pages: v.pageCount || 0,
      kids: (v.categories || []).some((c) => /juvenile|children/i.test(c)) || v.maturityRating === 'NOT_MATURE',
      src: 'google',
    };
  });
}

async function openLibrary(q) {
  const param = isIsbn(q) ? `isbn=${q.replace(/[-\s]/g, '')}` : `q=${encodeURIComponent(q)}`;
  const j = await getJson(`https://openlibrary.org/search.json?${param}&limit=20&fields=title,author_name,cover_i,first_publish_year,isbn,number_of_pages_median,subject`);
  return (j.docs || []).map((d) => ({
    title: clean(d.title),
    author: clean((d.author_name || []).slice(0, 2).join(', ')),
    cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '',
    year: d.first_publish_year ? String(d.first_publish_year) : '',
    isbn: (d.isbn || [])[0] || '',
    pages: d.number_of_pages_median || 0,
    kids: (d.subject || []).some((x) => /juvenile|children|picture book/i.test(x)),
    src: 'openlibrary',
  }));
}

/** Children's books first, one entry per title + author, covers preferred. */
export function rank(list) {
  const seen = new Set();
  const out = [];
  for (const b of list) {
    if (!b.title) continue;
    const k = `${b.title.toLowerCase()}|${b.author.toLowerCase().split(',')[0]}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(b);
  }
  const score = (b) => (b.kids ? 2 : 0) + (b.cover ? 1 : 0);
  return out.map((b, i) => [b, i]).sort((x, y) => score(y[0]) - score(x[0]) || x[1] - y[1]).map(([b]) => b).slice(0, 12);
}

export async function searchBooks(q) {
  q = clean(q);
  if (q.length < 2) return [];
  let res = [];
  try { res = await google(q); } catch { /* fall through */ }
  if (res.filter((b) => b.cover).length < 3) {
    try { res = res.concat(await openLibrary(q)); } catch (e) { if (!res.length) throw e; }
  }
  return rank(res);
}
