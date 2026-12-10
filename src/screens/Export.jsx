import { useState } from 'preact/hooks';
import { useStore, getState, setState, childList, exportJSON, importJSON, parseBackup, addChild, switchChild, uid } from '../lib/store.js';
import { buildMedical, buildCarer, buildFull, buildCsv, toPdf, childData } from '../lib/reports.js';
import { mapHuckleberry, knownMed } from '../lib/huckleberry.js';
import { allFoods, findFood, newFoodId } from '../lib/foods.js';
import { shareOrDownload, shareText, haptic, scheduleReminder, cancelReminder } from '../lib/native.js';
import { isPro } from '../lib/pro.js';
import { ProPill, openPro } from '../ui/pro.jsx';
import { todayIso, fmtTime, fmtVol, fmtDur } from '../lib/format.js';
import { Card, Btn, Chips, Field, Toggle, openSheet, toast } from '../ui/kit.jsx';
import { Avatar } from './Children.jsx';
import { scheduleMedTimes } from './Meds.jsx';

const MED_COLORS = ['#7dd3fc', '#f9a8d4', '#fcd34d', '#86efac', '#c4b5fd', '#fda4af', '#5eead4', '#fdba74'];

export function openExport() {
  openSheet(({ close }) => <ExportSheet close={close} />, { title: 'Export & share' });
}

const slug = (s) => (s || 'baby').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'baby';

function ChildPick({ value, onChange }) {
  const kids = childList(useStore());
  if (kids.length < 2) return null;
  return (
    <Field label="Which child?">
      <div class="chips">
        {kids.map((k) => (
          <button type="button" key={k.id} class={`chip ${value === k.id ? 'on' : ''}`} onClick={() => onChange(k.id)}>
            <Avatar child={k} size={20} /> {k.name || 'Baby'}
          </button>
        ))}
      </div>
    </Field>
  );
}

/** Plain-text summary of the last 24 hours – free, for a quick message to a partner or childminder. */
function summaryText(kid) {
  const d = childData(kid);
  const now = Date.now(), from = now - 864e5;
  const hm = (t) => fmtTime(t);
  const lines = [`${d.baby.name || 'Baby'} – last 24 hours (to ${hm(now)})`];
  const feeds = (d.feeds || []).filter((f) => f.start >= from).sort((a, b) => a.start - b.start);
  const milk = feeds.filter((f) => f.type === 'bottle' || f.type === 'breast');
  if (milk.length) {
    const ml = milk.reduce((a, f) => a + (f.type === 'bottle' ? +f.amount || 0 : 0), 0);
    lines.push('', `🍼 Feeds: ${milk.length}${ml ? ` · ${fmtVol(ml)} from bottles` : ''} · last at ${hm(milk[milk.length - 1].start)}`);
    lines.push(...milk.map((f) => `  ${hm(f.start)} ${f.type === 'bottle' ? `bottle ${f.amount ? fmtVol(f.amount) : ''}` : `breast ${fmtDur(((f.durL || 0) + (f.durR || 0)) * 1000)}`}`));
  }
  const solids = feeds.filter((f) => f.type === 'solids');
  if (solids.length) lines.push('', `🥄 Solids: ${solids.length}`);
  const nap = (d.nappies || []).filter((n) => n.t >= from);
  if (nap.length) lines.push('', `🧷 Nappies: ${nap.length} (${nap.filter((n) => n.kind !== 'dirty').length} wet, ${nap.filter((n) => n.kind !== 'wet').length} dirty) · last at ${hm(Math.max(...nap.map((n) => n.t)))}`);
  const sl = (d.sleeps || []).filter((x) => (x.end || now) > from);
  if (sl.length) {
    const ms = sl.reduce((a, x) => a + Math.min(x.end || now, now) - Math.max(x.start, from), 0);
    lines.push('', `💤 Sleep: ${fmtDur(ms)} over ${sl.length} sleep${sl.length === 1 ? '' : 's'}${sl.some((x) => !x.end) ? ' (asleep now)' : ''}`);
  }
  const doses = (d.doses || []).filter((x) => x.t >= from).sort((a, b) => a.t - b.t);
  if (doses.length) { lines.push('', '💊 Medicines:'); lines.push(...doses.map((x) => `  ${hm(x.t)} ${x.medName || 'Medicine'}${x.dose ? ` ${x.dose}${x.unit ? ` ${x.unit}` : ''}` : ''}`)); }
  if (lines.length === 1) lines.push('', 'Nothing logged yet.');
  lines.push('', 'Sent from EveryCoo');
  return lines.join('\n');
}

function ExportSheet({ close }) {
  const s = useStore();
  const [kid, setKid] = useState(s.baby.id);
  const [days, setDays] = useState(30);
  const [extra, setExtra] = useState('');
  const [busy, setBusy] = useState(null);
  const baby = childData(kid).baby;
  const name = slug(baby.name);

  const run = async (key, fn) => {
    if (busy) return;
    setBusy(key);
    try { await fn(); haptic('success'); } catch (e) { console.error(e); toast(`Export failed: ${e.message}`, 'warn'); }
    setBusy(null);
  };
  const pro = isPro(s);
  const pdf = (key, build, file, title) => (!pro ? openPro('PDF reports') : run(key, async () => {
    const blob = await toPdf(await build(), baby);
    await shareOrDownload(`${file}-${name}-${todayIso()}.pdf`, blob, title);
  }));

  return (
    <div class="form export-sheet">
      <ChildPick value={kid} onChange={setKid} />

      <Card class="export-card">
        <div class="export-head"><span class="export-ico">💬</span><div><b>Quick summary</b><div class="muted small">The last 24 hours as a text message: feeds, nappies, sleep and medicines given. Handy for your partner or a childminder.</div></div></div>
        <Btn class="full" onClick={() => shareText(summaryText(kid), 'Summary')}>Share as text</Btn>
      </Card>

      <Card class="export-card">
        <div class="export-head"><span class="export-ico">🩺</span><div><b>For a health professional</b><div class="muted small">GP, health visitor, midwife or hospital. Growth centiles & charts, feeding, sleep, nappies, medicines given, temperatures, symptoms, sickness, allergens.</div></div></div>
        <Field label="Covering the last">
          <Chips options={[{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 90, label: '3 months' }, { value: 3650, label: 'Everything' }]} value={days} onChange={(v) => v && setDays(v)} />
        </Field>
        <Btn class="full" onClick={() => pdf('med', () => buildMedical(kid, { days }), 'health-summary', 'Health summary')} disabled={!!busy}>{busy === 'med' ? 'Making PDF…' : <>Create health summary PDF{!pro && <> <ProPill /></>}</>}</Btn>
      </Card>

      <Card class="export-card">
        <div class="export-head"><span class="export-ico">🎒</span><div><b>For nursery, childminder or school</b><div class="muted small">"All about me": usual wake, nap, feed and meal times, milk, foods loved and disliked, allergies & reactions, current medicines, words and milestones.</div></div></div>
        <Field label="Anything else carers should know? (optional)">
          <textarea class="input" rows="3" placeholder="Comforters, how they like to be settled, words for things…" value={extra} onInput={(e) => setExtra(e.currentTarget.value)} />
        </Field>
        <Btn class="full" onClick={() => pdf('carer', () => buildCarer(kid, { extra }), 'all-about-me', 'All about me')} disabled={!!busy}>{busy === 'carer' ? 'Making PDF…' : <>Create carer handover PDF{!pro && <> <ProPill /></>}</>}</Btn>
      </Card>

      <Card class="export-card">
        <div class="export-head"><span class="export-ico">📚</span><div><b>Everything</b><div class="muted small">A full record of every entry, or a spreadsheet you can open in Excel / Google Sheets.</div></div></div>
        <div class="grid2">
          <Btn kind="secondary" onClick={() => pdf('full', () => buildFull(kid), 'full-record', 'Full record')} disabled={!!busy}>{busy === 'full' ? 'Making…' : <>Full record PDF{!pro && <> <ProPill /></>}</>}</Btn>
          <Btn kind="secondary" onClick={() => run('csv', () => shareOrDownload(`everycoo-${name}-${todayIso()}.csv`, buildCsv(kid), 'Spreadsheet'))} disabled={!!busy}>Spreadsheet (CSV)</Btn>
        </div>
      </Card>

      <Card class="export-card">
        <div class="export-head"><span class="export-ico">💾</span><div><b>Backup & restore</b><div class="muted small">Now in Settings → Backup & restore.</div></div></div>
        <Btn kind="secondary" class="full" onClick={() => import('./Settings.jsx').then((m) => m.openBackup())}>Open Backup & restore</Btn>
      </Card>

      <ImportCard />
    </div>
  );
}

/** Backup & restore: its own place under Settings. */
export function BackupPanel() {
  const s = useStore();
  const last = s.settings.lastBackup;
  const days = last ? Math.floor((Date.now() - last) / 864e5) : null;
  const backup = async () => {
    try {
      await shareOrDownload(`everycoo-backup-${todayIso()}.json`, exportJSON(), 'EveryCoo backup');
      setState((st) => ({ settings: { ...st.settings, lastBackup: Date.now() } }));
      haptic('success');
      if (getState().settings.backupNudge) planBackupNudge();
    } catch (e) { toast(`Backup failed: ${e.message}`, 'warn'); }
  };
  const nudge = (on) => {
    setState((st) => ({ settings: { ...st.settings, backupNudge: on } }));
    if (on) planBackupNudge(); else cancelReminder('backup-nudge');
  };
  return (
    <div class="form">
      <Card class={`backup-card ${days == null || days > 30 ? 'stale' : ''}`}>
        <div class="export-head"><span class="export-ico">💾</span><div>
          <b>{last ? `Last backed up ${days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}` : 'Not backed up yet'}</b>
          <div class="muted small">A complete copy of all children, entries, medicines and settings. Save it to Google Drive, email it to yourself, or keep it on a computer – then restore it on a new phone.</div>
        </div></div>
        <Btn class="full" onClick={backup}>💾 Back up now</Btn>
        <Btn kind="secondary" class="full" onClick={() => pickFile('application/json,.json,.everycoo', (text) => openRestore(text))}>Restore from a backup</Btn>
      </Card>
      <Card>
        <Toggle value={!!s.settings.backupNudge} onChange={nudge} label="Remind me to back up" sub="Once a month, if you haven't made a backup since." />
      </Card>
      <p class="muted small center">Partner sync keeps two phones in step, but it isn't a backup – keep a copy somewhere safe.</p>
    </div>
  );
}

function planBackupNudge() {
  const last = getState().settings.lastBackup || Date.now();
  const at = Math.max(Date.now() + 864e5, last + 30 * 864e5);
  const d = new Date(at); d.setHours(19, 0, 0, 0);
  scheduleReminder('backup-nudge', d.getTime(), '💾 Time for a backup?', "It's been a month – a quick backup keeps your baby's records safe if anything happens to this phone.");
}

/** Restoring a backup: merge it in (keeps this phone's entries, asks about possible repeats) or replace. */
function openRestore(text) {
  let st;
  try { st = parseBackup(text); } catch (e) { toast(e.message, 'warn'); return; }
  const kids = childList(st).map((k) => k.name || 'Baby').join(' & ');
  const n = ['feeds', 'sleeps', 'nappies', 'doses'].reduce((a, k) => a + (st[k] || []).length + Object.values(st.profiles || {}).reduce((b, p) => b + (p[k] || []).length, 0), 0);
  openSheet(({ close }) => (
    <div class="form">
      <p>Backup of <b>{kids}</b> · {n} feeds, sleeps, nappies and doses.</p>
      <Btn class="full" onClick={async () => { const { readBackup } = await import('../lib/swap.js'); const { openIncomingInfo } = await import('./Swap.jsx'); close(); openIncomingInfo(readBackup(st)); }}>Merge into this phone</Btn>
      <p class="muted small">Keeps everything already here and adds what's missing. If anything looks like a repeat of an entry you already have, you choose which to keep.</p>
      <Btn kind="danger" class="full" onClick={() => { importJSON(text); toast('Backup restored'); close(); }}>Replace everything on this phone</Btn>
    </div>
  ), { title: 'Restore backup' });
}

export const IMPORT_APPS = [
  { id: 'huckleberry', name: 'Huckleberry', ico: '🫐', how: 'In Huckleberry, export your data as a CSV (Settings → Export data), then pick the file here.' },
  { id: 'babytracker', name: 'Baby Tracker', ico: '🍼', how: 'Baby Tracker exports one CSV per kind of entry (nursing, formula, diaper, sleep…). Unzip the export if needed and pick all the CSV files at once.' },
  { id: 'glow', name: 'Glow Baby', ico: '✨', how: 'Export your logs as a CSV from the app\'s settings, then pick the file here.' },
  { id: 'babyconnect', name: 'Baby Connect', ico: '🔗', how: 'Export your entries as a CSV (Baby Connect\'s website can do this too), then pick the file here.' },
  { id: 'nara', name: 'Nara Baby', ico: '🌿', how: 'Export your data as a CSV from the app\'s settings, then pick the file here.' },
  { id: 'daybook', name: 'Baby Daybook', ico: '📘', how: 'Export your data as a CSV spreadsheet, then pick the file here.' },
  { id: 'hatch', name: 'Hatch Baby', ico: '🐣', how: 'Export your logs as a CSV, then pick the file here.' },
  { id: 'sprout', name: 'Sprout Baby', ico: '🌱', how: 'Export your records as a CSV, then pick the file here.' },
  { id: 'csv', name: 'Another app or a spreadsheet', ico: '📄', how: 'Any CSV with a date/time column and a column saying what each row is (feed, bottle, sleep, nappy, pump, solids, weight, temperature, medicine). If each file holds one kind, name it after that (e.g. sleep.csv) and pick them all together.' },
];

/** Bring history across from another baby app. */
export function ImportCard() {
  const [app, setApp] = useState(null);
  const a = IMPORT_APPS.find((x) => x.id === app);
  return (
    <Card class="export-card">
      <div class="export-head"><span class="export-ico">📥</span><div><b>Moving from another app?</b><div class="muted small">Bring your history with you: feeds, sleep, nappies, pumping, solids, growth, temperatures and medicine. Pick the app you used:</div></div></div>
      <div class="chips">{IMPORT_APPS.map((x) => <button type="button" key={x.id} class={`chip ${app === x.id ? 'on' : ''}`} onClick={() => setApp(app === x.id ? null : x.id)}>{x.ico} {x.name}</button>)}</div>
      {a && <p class="muted small">{a.how}</p>}
      {a && <Btn class="full" kind="secondary" onClick={() => pickFiles('.csv,text/csv,text/plain', (files) => openImportPreview(files, a))}>Choose CSV file{a.id === 'babytracker' || a.id === 'csv' ? 's' : ''}</Btn>}
    </Card>
  );
}

function pickFiles(accept, onFiles) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = accept; inp.multiple = true;
  inp.onchange = async () => {
    const fs = [...(inp.files || [])];
    if (!fs.length) return;
    try { onFiles(await Promise.all(fs.map(async (f) => ({ name: f.name, text: await f.text() })))); } catch (e) { toast(e.message, 'warn'); }
  };
  inp.click();
}

function pickFile(accept, onText) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = accept;
  inp.onchange = async () => {
    const f = inp.files?.[0];
    if (!f) return;
    try { onText(await f.text()); } catch (e) { toast(e.message, 'warn'); }
  };
  inp.click();
}

function openImportPreview(files, app) {
  const data = { feeds: [], sleeps: [], nappies: [], growth: [], readings: [], doses: [], medNames: {}, medMeta: {}, skipped: 0, zeroFeeds: 0, app };
  const errors = [];
  files.forEach((f) => {
    try {
      const d = mapHuckleberry(f.text, { source: app.id, hint: files.length > 1 || app.id !== 'huckleberry' ? f.name : '' });
      ['feeds', 'sleeps', 'nappies', 'growth', 'readings', 'doses'].forEach((k) => data[k].push(...d[k]));
      Object.assign(data.medNames, d.medNames);
      Object.entries(d.medMeta).forEach(([k, m]) => {
        const cur = data.medMeta[k];
        if (!cur) { data.medMeta[k] = m; return; }
        m.spellings.forEach((x) => cur.spellings.add(x));
        cur.times.push(...m.times);
        if (m.last > cur.last) { cur.last = m.last; cur.lastDose = m.lastDose; }
      });
      data.skipped += d.skipped; data.zeroFeeds += d.zeroFeeds;
    } catch (e) { errors.push(`${f.name}: ${e.message}`); }
  });
  if (errors.length === files.length) { toast(errors[0], 'warn'); return; }
  if (errors.length) toast(`Skipped ${errors.length} file${errors.length === 1 ? '' : 's'}: ${errors[0]}`, 'warn');
  openSheet(({ close }) => <HuckPreview data={data} close={close} />, { title: `Import from ${app.id === 'csv' ? 'a spreadsheet' : app.name}` });
}

const near = (a, b) => Math.abs(a - b) < 90e3;

function HuckPreview({ data, close }) {
  const s = useStore();
  const kids = childList(s);
  const [target, setTarget] = useState(s.baby.id);
  const [newName, setNewName] = useState('');
  // a bottle-only history (no breastfeeds or pumping) → offer to drop those home buttons
  const bottleOnly = data.feeds.length > 20 && !data.feeds.some((f) => f.type === 'breast' || f.type === 'pump');
  const [tidyQuick, setTidyQuick] = useState(true);
  const counts = [
    ['🍼', 'Feeds', data.feeds.filter((f) => f.type !== 'pump' && f.type !== 'solids').length],
    ['🥣', 'Solids', data.feeds.filter((f) => f.type === 'solids').length],
    ['🫙', 'Pumping', data.feeds.filter((f) => f.type === 'pump').length],
    ['💤', 'Sleep', data.sleeps.length],
    ['🧷', 'Nappies', data.nappies.length],
    ['📏', 'Growth', data.growth.length],
    ['🌡️', 'Temperatures', data.readings.length],
    ['💊', 'Medicine', data.doses.length],
  ].filter(([, , n]) => n);
  const total = counts.reduce((a, [, , n]) => a + n, 0);

  const go = () => {
    let id = target;
    if (target === '__new') id = addChild({ name: newName.trim() || 'Baby' });
    else if (id !== getState().baby.id) switchChild(id);
    const st = getState();
    // medicines: match by name or create
    const meds = st.meds.slice();
    const live = meds.filter((x) => !x.deleted);
    const medId = {};
    const created = [];
    const BRANDS = { calpol: 'paracetamol', disprol: 'paracetamol', tylenol: 'acetaminophen', nurofen: 'ibuprofen', calprofen: 'ibuprofen', motrin: 'ibuprofen', advil: 'ibuprofen', piriton: 'chlorphenamine' };
    Object.values(data.medNames).forEach((nm) => {
      const low = nm.toLowerCase();
      const meta = data.medMeta?.[low] || {};
      const ing = meta.ingredient || Object.entries(BRANDS).find(([b]) => low.includes(b))?.[1];
      const m = live.find((x) => x.name.toLowerCase() === low || x.name.toLowerCase().includes(low) || knownMed(x.name)?.name.toLowerCase() === low
        || (ing && ((x.ingredient || '').toLowerCase() === ing || (ing === 'acetaminophen' && x.ingredient === 'paracetamol'))));
      if (m) { medId[low] = m.id; return; }
      // usual time of day, for once-a-day medicines like omeprazole
      const t = (meta.times || []).slice().sort((a, b) => a - b);
      const med = t.length ? Math.round(t[Math.floor(t.length / 2)] / 15) * 15 : null;
      const daily = meta.kind === 'required' && meta.max24 === 1 && med != null;
      const nm2 = {
        id: uid(), name: nm, ingredient: ing || low, dose: meta.lastDose || '', unit: 'ml', form: 'liquid', strength: '',
        minGapH: meta.minGapH ?? 4, max24: meta.max24 ?? 4, kind: meta.kind || 'prn',
        schedule: daily ? [`${String(Math.floor(med / 60) % 24).padStart(2, '0')}:${String(med % 60).padStart(2, '0')}`] : [],
        since: meta.kind === 'required' ? Date.now() : null,
        forChildren: meta.mine ? [id] : [],
        color: MED_COLORS[meds.length % MED_COLORS.length], photo: null,
        stock: { track: false, size: 100, remaining: 100, lowAt: 3, lowBy: 'doses', openedAt: null, expiryDays: 0 },
        notes: `Imported from ${data.app?.name || 'another app'}${meta.spellings?.size > 1 ? ` (logged there as ${[...meta.spellings].map((x) => x.trim()).join(' / ')})` : ''} – check the dose and timing rules.`,
      };
      meds.push(nm2); medId[low] = nm2.id; created.push(nm2);
    });
    // foods: match by name or add as custom foods
    const foods = allFoods(st.custom.customFoods);
    const custom = st.custom.customFoods.slice();
    const feeds = data.feeds.map((f) => {
      if (f.type !== 'solids') return f;
      const items = f.food.map((nm) => {
        let fd = findFood([...foods, ...custom], nm);
        if (!fd) { fd = { id: newFoodId(nm), name: nm, icon: '🍽️', cat: 'custom', unit: 'portion', g: 0, per100: null, allergens: [] }; custom.push(fd); }
        return { food: fd.id, qty: 1 };
      });
      const { food, ...rest } = f;
      return { ...rest, items };
    });
    const merge = (list, add, key) => {
      const fresh = add.filter((a) => !list.some((x) => near(x[key], a[key]) && x.type === a.type && x.medId === a.medId));
      return { list: [...list, ...fresh].sort((a, b) => b[key] - a[key]), n: fresh.length };
    };
    let added = 0;
    const patch = {};
    [['feeds', feeds, 'start'], ['sleeps', data.sleeps, 'start'], ['nappies', data.nappies, 't'], ['growth', data.growth, 't'], ['readings', data.readings, 't'],
      ['doses', data.doses.map((d) => ({ ...d, medId: medId[d.medName.toLowerCase()] })), 't']].forEach(([k, arr, key]) => {
      const r = merge(st[k] || [], arr, key);
      patch[k] = r.list; added += r.n;
    });
    if (bottleOnly && tidyQuick && !(st.feeds || []).some((f) => f.type === 'breast' || f.type === 'pump')) {
      const q = st.quick.filter((k) => k !== 'breast' && k !== 'pump');
      if (!q.includes('meds') && data.doses.length) q.push('meds');
      patch.quick = q;
    }
    setState({ ...patch, meds, custom: { ...st.custom, customFoods: custom } });
    created.filter((m) => m.schedule.length).forEach((m) => { try { scheduleMedTimes(m); } catch { /* reminders are best-effort */ } });
    haptic('success');
    toast(`Imported ${added} entries ✨`);
    close();
  };

  return (
    <div class="form">
      {total ? (
        <>
          <p class="muted small">Found {total} entries{data.skipped ? ` (${data.skipped} rows couldn't be read and will be skipped)` : ''}{data.zeroFeeds ? `. ${data.zeroFeeds} bottle${data.zeroFeeds === 1 ? '' : 's'} logged as 0 ml (e.g. water only) won't count as feeds` : ''}. Entries that already exist at the same time are skipped, so it's safe to import twice.</p>
          <div class="import-counts">
            {counts.map(([ico, label, n]) => <div class="glass import-count" key={label}><span>{ico}</span><b>{n}</b><small>{label}</small></div>)}
          </div>
          {Object.keys(data.medNames).length > 0 && (
            <p class="small">💊 Medicines: {Object.values(data.medNames).map((nm) => {
              const sp = data.medMeta?.[nm.toLowerCase()]?.spellings;
              return sp && sp.size > 1 ? `${nm} (${[...sp].map((x) => x.trim()).join(' + ')})` : nm;
            }).join(', ')}</p>
          )}
          <Field label="Add to">
            <div class="chips">
              {kids.map((k) => <button type="button" key={k.id} class={`chip ${target === k.id ? 'on' : ''}`} onClick={() => setTarget(k.id)}><Avatar child={k} size={20} /> {k.name || 'Baby'}</button>)}
              <button type="button" class={`chip ${target === '__new' ? 'on' : ''}`} onClick={() => setTarget('__new')}>＋ New child</button>
            </div>
          </Field>
          {bottleOnly && <Toggle value={tidyQuick} onChange={setTidyQuick} label="Bottle-fed: hide Breastfeed & Pump buttons" sub="Only on this child's home screen. You can add them back any time." />}
          {target === '__new' && <Field label="Name"><input class="input" value={newName} onInput={(e) => setNewName(e.currentTarget.value)} placeholder="Child's name" /></Field>}
          <p class="muted small">Other apps don't publish their export formats, so EveryCoo reads them as best it can. Please give the imported entries a quick check – anything odd can be edited or deleted.</p>
          <Btn class="full" onClick={go}>Import {total} entries</Btn>
        </>
      ) : (
        <p class="muted">Nothing recognisable was found in that file ({data.skipped} rows skipped). Make sure it's the CSV export from {data.app?.name || 'your old app'}.</p>
      )}
    </div>
  );
}
