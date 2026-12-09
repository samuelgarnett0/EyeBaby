import { useState } from 'preact/hooks';
import { useStore, getState, setState, childList, exportJSON, importJSON, addChild, switchChild, uid } from '../lib/store.js';
import { buildMedical, buildCarer, buildFull, buildCsv, toPdf, childData } from '../lib/reports.js';
import { mapHuckleberry } from '../lib/huckleberry.js';
import { allFoods, findFood, newFoodId } from '../lib/foods.js';
import { shareOrDownload, haptic } from '../lib/native.js';
import { todayIso } from '../lib/format.js';
import { Card, Btn, Chips, Field, openSheet, toast } from '../ui/kit.jsx';
import { Avatar } from './Children.jsx';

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
  const pdf = (key, build, file, title) => run(key, async () => {
    const blob = await toPdf(await build(), baby);
    await shareOrDownload(`${file}-${name}-${todayIso()}.pdf`, blob, title);
  });

  return (
    <div class="form export-sheet">
      <ChildPick value={kid} onChange={setKid} />

      <Card class="export-card">
        <div class="export-head"><span class="export-ico">🩺</span><div><b>For a health professional</b><div class="muted small">GP, health visitor, midwife or hospital. Growth centiles & charts, feeding, sleep, nappies, medicines given, temperatures, symptoms, sickness, allergens.</div></div></div>
        <Field label="Covering the last">
          <Chips options={[{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 90, label: '3 months' }, { value: 3650, label: 'Everything' }]} value={days} onChange={(v) => v && setDays(v)} />
        </Field>
        <Btn class="full" onClick={() => pdf('med', () => buildMedical(kid, { days }), 'health-summary', 'Health summary')} disabled={!!busy}>{busy === 'med' ? 'Making PDF…' : 'Create health summary PDF'}</Btn>
      </Card>

      <Card class="export-card">
        <div class="export-head"><span class="export-ico">🎒</span><div><b>For nursery, childminder or school</b><div class="muted small">"All about me": usual wake, nap, feed and meal times, milk, foods loved and disliked, allergies & reactions, current medicines, words and milestones.</div></div></div>
        <Field label="Anything else carers should know? (optional)">
          <textarea class="input" rows="3" placeholder="Comforters, how they like to be settled, words for things…" value={extra} onInput={(e) => setExtra(e.currentTarget.value)} />
        </Field>
        <Btn class="full" onClick={() => pdf('carer', () => buildCarer(kid, { extra }), 'all-about-me', 'All about me')} disabled={!!busy}>{busy === 'carer' ? 'Making PDF…' : 'Create carer handover PDF'}</Btn>
      </Card>

      <Card class="export-card">
        <div class="export-head"><span class="export-ico">📚</span><div><b>Everything</b><div class="muted small">A full record of every entry, or a spreadsheet you can open in Excel / Google Sheets.</div></div></div>
        <div class="grid2">
          <Btn kind="secondary" onClick={() => pdf('full', () => buildFull(kid), 'full-record', 'Full record')} disabled={!!busy}>{busy === 'full' ? 'Making…' : 'Full record PDF'}</Btn>
          <Btn kind="secondary" onClick={() => run('csv', () => shareOrDownload(`eyebaby-${name}-${todayIso()}.csv`, buildCsv(kid), 'Spreadsheet'))} disabled={!!busy}>Spreadsheet (CSV)</Btn>
        </div>
      </Card>

      <Card class="export-card">
        <div class="export-head"><span class="export-ico">💾</span><div><b>Backup & restore</b><div class="muted small">A complete copy of all children, medicines and settings. Use it to move to a new phone.</div></div></div>
        <div class="grid2">
          <Btn kind="secondary" onClick={() => run('bak', () => shareOrDownload(`eyebaby-backup-${todayIso()}.json`, exportJSON(), 'EyeBaby backup'))}>Export backup</Btn>
          <Btn kind="secondary" onClick={() => pickFile('application/json,.json', (text) => { importJSON(text); toast('Backup restored'); close(); })}>Restore backup</Btn>
        </div>
      </Card>

      <Card class="export-card">
        <div class="export-head"><span class="export-ico">🫐</span><div><b>Moving from Huckleberry?</b><div class="muted small">In Huckleberry, export your data as a CSV (Settings → Export data), then pick the file here. Feeds, sleep, nappies, pumping, solids, growth, temperatures and medicine are brought across.</div></div></div>
        <Btn class="full" kind="secondary" onClick={() => pickFile('.csv,text/csv,text/plain', (text) => openHuckPreview(text))}>Import Huckleberry CSV</Btn>
      </Card>
    </div>
  );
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

function openHuckPreview(text) {
  let data;
  try { data = mapHuckleberry(text); } catch (e) { toast(e.message, 'warn'); return; }
  openSheet(({ close }) => <HuckPreview data={data} close={close} />, { title: 'Import from Huckleberry' });
}

const near = (a, b) => Math.abs(a - b) < 90e3;

function HuckPreview({ data, close }) {
  const s = useStore();
  const kids = childList(s);
  const [target, setTarget] = useState(s.baby.id);
  const [newName, setNewName] = useState('');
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
    const medId = {};
    const BRANDS = { calpol: 'paracetamol', disprol: 'paracetamol', tylenol: 'acetaminophen', nurofen: 'ibuprofen', calprofen: 'ibuprofen', motrin: 'ibuprofen', advil: 'ibuprofen', piriton: 'chlorphenamine' };
    Object.values(data.medNames).forEach((nm) => {
      const low = nm.toLowerCase();
      const ing = Object.entries(BRANDS).find(([b]) => low.includes(b))?.[1];
      const m = meds.find((x) => x.name.toLowerCase() === low || x.name.toLowerCase().includes(low) || (ing && ((x.ingredient || '').toLowerCase() === ing || (ing === 'acetaminophen' && x.ingredient === 'paracetamol'))));
      if (m) medId[nm.toLowerCase()] = m.id;
      else { const nm2 = { id: uid(), name: nm, ingredient: nm.toLowerCase(), dose: '', unit: 'ml', minGapH: 4, max24: 4, color: '#a5b4fc', notes: 'Imported from Huckleberry – check the dosing rules.' }; meds.push(nm2); medId[nm.toLowerCase()] = nm2.id; }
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
      const fresh = add.filter((a) => !list.some((x) => near(x[key], a[key]) && x.type === a.type));
      return { list: [...list, ...fresh].sort((a, b) => b[key] - a[key]), n: fresh.length };
    };
    let added = 0;
    const patch = {};
    [['feeds', feeds, 'start'], ['sleeps', data.sleeps, 'start'], ['nappies', data.nappies, 't'], ['growth', data.growth, 't'], ['readings', data.readings, 't'],
      ['doses', data.doses.map(({ medName, ...d }) => ({ ...d, medId: medId[medName.toLowerCase()] })), 't']].forEach(([k, arr, key]) => {
      const r = merge(st[k] || [], arr, key);
      patch[k] = r.list; added += r.n;
    });
    setState({ ...patch, meds, custom: { ...st.custom, customFoods: custom } });
    haptic('success');
    toast(`Imported ${added} entries ✨`);
    close();
  };

  return (
    <div class="form">
      {total ? (
        <>
          <p class="muted small">Found {total} entries{data.skipped ? ` (${data.skipped} rows couldn't be read and will be skipped)` : ''}. Entries that already exist at the same time are skipped, so it's safe to import twice.</p>
          <div class="import-counts">
            {counts.map(([ico, label, n]) => <div class="glass import-count" key={label}><span>{ico}</span><b>{n}</b><small>{label}</small></div>)}
          </div>
          <Field label="Add to">
            <div class="chips">
              {kids.map((k) => <button type="button" key={k.id} class={`chip ${target === k.id ? 'on' : ''}`} onClick={() => setTarget(k.id)}><Avatar child={k} size={20} /> {k.name || 'Baby'}</button>)}
              <button type="button" class={`chip ${target === '__new' ? 'on' : ''}`} onClick={() => setTarget('__new')}>＋ New child</button>
            </div>
          </Field>
          {target === '__new' && <Field label="Name"><input class="input" value={newName} onInput={(e) => setNewName(e.currentTarget.value)} placeholder="Child's name" /></Field>}
          <p class="muted small">Huckleberry's export format isn't published, so EyeBaby reads it as best it can. Please give the imported entries a quick check – anything odd can be edited or deleted.</p>
          <Btn class="full" onClick={go}>Import {total} entries</Btn>
        </>
      ) : (
        <p class="muted">Nothing recognisable was found in that file ({data.skipped} rows skipped). Make sure it's the CSV export from Huckleberry.</p>
      )}
    </div>
  );
}
