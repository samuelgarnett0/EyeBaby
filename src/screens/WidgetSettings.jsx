// Settings card for the Android home-screen widgets: which buttons, and how see-through.
import { useEffect, useState } from 'preact/hooks';
import { useStore, updateSettings } from '../lib/store.js';
import { isNative, haptic } from '../lib/native.js';
import { widgetIds, widgetData, widgetCount } from '../lib/widget.js';
import { Card, SectionTitle, Segmented, Toggle, Field, toast, Btn } from '../ui/kit.jsx';
import { ProPill, openPro } from '../ui/pro.jsx';
import { isPro } from '../lib/pro.js';
import { quickCatalog } from './Today.jsx';

function Preview({ data, large }) {
  const acts = data.actions.slice(0, large ? 8 : 4);
  const bg = `radial-gradient(circle at 8% 5%, ${data.blobs[0]}88, transparent 60%), radial-gradient(circle at 95% 15%, ${data.blobs[1]}88, transparent 60%), radial-gradient(circle at 85% 100%, ${data.blobs[2]}88, transparent 60%), radial-gradient(circle at 10% 95%, ${data.blobs[3]}88, transparent 60%)`;
  const base = data.dark ? '11,7,22' : '244,241,251';
  const a = data.alpha === 'clear' ? 0.32 : data.alpha === 'solid' ? 0.94 : 0.62;
  return (
    <div class={`wpv ${large ? 'large' : 'small'} ${data.dark ? 'dark' : 'light'}`} style={{ background: `${bg}, rgba(${base},${a})` }}>
      {large && <div class="wpv-head"><div><b>{data.title}</b><small>{data.sub}</small></div><span>🕊️</span></div>}
      <div class="wpv-grid">
        {Array.from({ length: large ? 8 : 4 }, (_, i) => acts[i]
          ? <span key={i} class="wpv-cell"><i>{acts[i].emoji}</i><small>{acts[i].label}</small></span>
          : <span key={i} class="wpv-cell empty" />)}
      </div>
    </div>
  );
}

export function WidgetSettings() {
  const s = useStore();
  const st = s.settings;
  const cat = quickCatalog(s);
  const data = widgetData(s, cat);
  const [count, setCount] = useState(null);
  useEffect(() => { widgetCount().then(setCount); }, []);
  const match = st.widgetMatchQuick !== false;
  const own = widgetIds(s, cat);
  const pro = isPro(s);
  const toggle = (k) => {
    haptic('light');
    const cur = own.slice();
    const i = cur.indexOf(k);
    if (i >= 0) cur.splice(i, 1);
    else if (cur.length >= 8) { toast('Up to 8 buttons – remove one first', 'warn'); return; }
    else cur.push(k);
    updateSettings({ widgetActions: cur });
  };
  return (
    <Card>
      <SectionTitle>Home-screen widgets</SectionTitle>
      <p class="muted small">
        A small widget with 4 buttons and a big one with 8. They use your glow, light/dark theme and glow strength.
        {isNative ? ' To add one: press and hold your home screen → Widgets → EveryCoo.' : ' Available in the Android app.'}
        {count ? ` You have ${count} on your home screen.` : ''}
      </p>
      <div class="wpv-row">
        <Preview data={data} />
        <Preview data={data} large />
      </div>
      {!pro ? <>
        <p class="small">✅ The small widget is free: it shows your first 4 Quick log buttons.</p>
        <Btn class="full" onClick={() => openPro('The big widget and widget styles')}>Big widget, your own buttons and styles <ProPill /></Btn>
      </> : <>
      <Field label="See-through">
        <Segmented options={[{ value: 'clear', label: 'Clear' }, { value: 'glass', label: 'Glassy' }, { value: 'solid', label: 'Solid' }]} value={st.widgetAlpha || 'glass'} onChange={(v) => updateSettings({ widgetAlpha: v })} />
      </Field>
      <Toggle label="Same buttons as Quick log" sub="Small widget shows your first 4, big widget your first 8" value={match}
        onChange={(v) => updateSettings(v ? { widgetMatchQuick: true } : { widgetMatchQuick: false, widgetActions: st.widgetActions?.length ? st.widgetActions : s.quick.filter((k) => cat[k]).slice(0, 8) })} />
      {!match && (
        <Field label="Widget buttons, in order" hint="Tap to add or remove. The first 4 go on the small widget.">
          <div class="chips">
            {own.map((k, i) => <button type="button" key={k} class="chip on" onClick={() => toggle(k)}>{i + 1}. {typeof cat[k].icon === 'string' ? cat[k].icon : cat[k].emoji || '💊'} {cat[k].label}</button>)}
          </div>
          <div class="chips" style={{ marginTop: '8px' }}>
            {Object.keys(cat).filter((k) => !own.includes(k)).map((k) => <button type="button" key={k} class="chip" onClick={() => toggle(k)}>{typeof cat[k].icon === 'string' ? cat[k].icon : cat[k].emoji || '💊'} {cat[k].label} ＋</button>)}
          </div>
        </Field>
      )}
      </>}
    </Card>
  );
}
