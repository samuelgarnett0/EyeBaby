// Any card from any page on the Today screen. Each page's cards live in a <Board>; here the page's own
// component is rendered out of sight and its Board hands over just the chosen card (see PickCtx), so a card
// on Today is the real thing – same data, same buttons – and needs no copy kept in step.
import { useState, useEffect, useMemo } from 'preact/hooks';
import { useStore, getState, updateSettings } from '../lib/store.js';
import { navigate } from '../lib/nav.js';
import { haptic } from '../lib/native.js';
import { openSheet } from '../ui/kit.jsx';
import { PickCtx } from '../ui/Board.jsx';
import { featureOn } from './Activities.jsx';
import { Overview, Pumping } from './Feed.jsx';
import { SolidsPanel } from './Solids.jsx';
import { SleepScreen } from './Sleep.jsx';
import { Insights as NappyInsights } from './Nappy.jsx';
import { Meds } from './Meds.jsx';
import { SickPanel } from './Sick.jsx';
import { AllergyPanel } from './Allergy.jsx';
import { AppointmentsPanel } from './Appointments.jsx';
import { GrowthPanel } from './Growth.jsx';
import { MilestonesScreen } from './Milestones.jsx';
import { DevelopmentScreen } from './Development.jsx';
import { TvPanel, PlayPanel, BooksPanel, BathPanel } from './Activities.jsx';
import { SchoolScreen } from './School.jsx';

export const CATS = [
  { id: 'feeding', label: 'Feeding', icon: '🍼' },
  { id: 'sleep', label: 'Sleep', icon: '💤' },
  { id: 'nappies', label: 'Nappies', icon: '🧷' },
  { id: 'health', label: 'Health', icon: '💊' },
  { id: 'growing', label: 'Growing', icon: '🌱' },
  { id: 'everyday', label: 'Everyday', icon: '🌈' },
  { id: 'family', label: 'Family life', icon: '🏡' },
];

const FeedHost = () => <Overview feeds={useStore((s) => s.feeds)} onSeeAll={() => navigate('feed')} />;
const PumpHost = () => <Pumping feeds={useStore((s) => s.feeds)} />;
const NappyHost = () => <NappyInsights nappies={useStore((s) => s.nappies)} />;

/** Every page board that can lend cards: which category it sits in, the page it opens, and what renders it. */
export const HOSTS = [
  { board: 'feed-insights', cat: 'feeding', page: 'feed', label: 'Feeding', icon: '🍼', Host: FeedHost },
  { board: 'feed-pump', cat: 'feeding', page: 'feed', label: 'Pumping', icon: '🧴', Host: PumpHost, when: (s) => s.feeds.some((f) => f.type === 'pump') },
  { board: 'solids', cat: 'feeding', page: 'feed', label: 'Solids', icon: '🥕', Host: () => <SolidsPanel /> },
  { board: 'sleep-insights', cat: 'sleep', page: 'sleep', label: 'Sleep', icon: '💤', Host: SleepScreen },
  { board: 'nappy-insights', cat: 'nappies', page: 'nappy', label: 'Nappies', icon: '🧷', Host: NappyHost },
  { board: 'health-meds', cat: 'health', page: 'health', label: 'Medicine', icon: '💊', Host: Meds },
  { board: 'health-sick', cat: 'health', page: 'health', label: 'Sick', icon: '🤢', Host: SickPanel },
  { board: 'allergy', cat: 'health', page: 'allergy', label: 'Allergies', icon: '🛡️', Host: AllergyPanel },
  { board: 'health-appts', cat: 'health', page: 'health', label: 'Appointments', icon: '🩺', Host: AppointmentsPanel },
  { board: 'growth', cat: 'growing', page: 'growth', label: 'Growth', icon: '📏', Host: GrowthPanel },
  { board: 'milestones', cat: 'growing', page: 'milestones', label: 'Moments', icon: '⭐', Host: MilestonesScreen },
  { board: 'progress', cat: 'growing', page: 'progress', label: 'Progress', icon: '📈', Host: DevelopmentScreen },
  { board: 'act-play', cat: 'everyday', page: 'play', label: 'Play', icon: '🧸', Host: PlayPanel, when: (s) => featureOn(s, 'play') },
  { board: 'act-books', cat: 'everyday', page: 'books', label: 'Books', icon: '📚', Host: BooksPanel, when: (s) => featureOn(s, 'books') },
  { board: 'act-tv', cat: 'everyday', page: 'tv', label: 'Screens', icon: '📺', Host: TvPanel, when: (s) => featureOn(s, 'tv') },
  { board: 'act-baths', cat: 'everyday', page: 'baths', label: 'Baths', icon: '🛁', Host: BathPanel, when: (s) => featureOn(s, 'baths') },
  { board: 'school', cat: 'family', page: 'school', label: 'School', icon: '🎒', Host: SchoolScreen, when: (s) => featureOn(s, 'school') },
];
const HOST = Object.fromEntries(HOSTS.map((h) => [h.board, h]));

export const extraId = (board, card) => `x:${board}:${card}`;
export const homeExtras = (s = getState()) => (s.settings.homeExtras || []).filter((x) => HOST[x.board]);

/** One borrowed card on Today: a small "from Nappies ›" link, then the card itself. */
function ExtraCard({ x, size = 'normal' }) {
  const [el, setEl] = useState(null);
  const h = HOST[x.board];
  const ctx = useMemo(() => ({ board: x.board, card: x.card, el, size }), [x.board, x.card, el, size]);
  return (
    <div class="xcard">
      <button type="button" class="xcard-from" onClick={() => navigate(h.page)}>{h.icon} {h.label} ›</button>
      <div ref={setEl} class="xcard-slot" />
      {el && <PickCtx.Provider value={ctx}><div class="xcard-host" hidden><h.Host /></div></PickCtx.Provider>}
    </div>
  );
}

/** The borrowed cards as CardBoard cards. */
export function extraCards(s) {
  return homeExtras(s).map((x) => ({ id: extraId(x.board, x.card), label: `${x.label} · ${HOST[x.board].label}`, icon: HOST[x.board].icon, render: (size) => <ExtraCard x={x} size={size} />,
    onDelete: () => removeExtra(x.board, x.card), onUndo: () => addExtra(x.board, x.card, x.label) }));
}

export function addExtra(board, card, label) {
  const s = getState();
  const list = s.settings.homeExtras || [];
  const id = extraId(board, card);
  const layout = s.settings.homeLayout || {};
  updateSettings({
    homeExtras: list.some((x) => x.board === board && x.card === card) ? list : [...list, { board, card, label }],
    homeLayout: { ...layout, hidden: (layout.hidden || []).filter((h) => h !== id) },
  });
}

export function removeExtra(board, card) {
  const s = getState();
  const id = extraId(board, card);
  const layout = s.settings.homeLayout || {};
  updateSettings({
    homeExtras: (s.settings.homeExtras || []).filter((x) => !(x.board === board && x.card === card)),
    homeLayout: { ...layout, hidden: (layout.hidden || []).filter((h) => h !== id), order: (layout.order || []).filter((h) => h !== id) },
  });
}

export function openAddCard(homeCards) {
  openSheet(() => <AddCard homeCards={homeCards} />, { title: 'Add to Today' });
}

/** Renders every page's board out of sight in catalog mode, to list the cards each one has. */
function useCatalog() {
  const s = useStore();
  const map = useMemo(() => new Map(), []);
  const [, tick] = useState(0);
  useEffect(() => { tick((n) => n + 1); }, []);
  const hosts = HOSTS.filter((h) => !h.when || h.when(s));
  const ctx = useMemo(() => ({ catalog: map }), [map]);
  const node = <PickCtx.Provider value={ctx}><div hidden>{hosts.map((h) => <h.Host key={h.board} />)}</div></PickCtx.Provider>;
  return { node, hosts, map };
}

/** A small, live, untouchable copy of a card, so you can see what you're adding. */
function Preview({ children }) {
  // The inner card is scaled to 0.6, which doesn't shrink its layout box: size the frame to fit, up to 170px
  const [h, setH] = useState(170);
  const [inner, setInner] = useState(null);
  useEffect(() => {
    if (!inner) return;
    const fit = () => setH(Math.max(40, Math.min(170, Math.ceil(inner.offsetHeight * 0.6))));
    fit();
    const ro = new ResizeObserver(fit); ro.observe(inner);
    return () => ro.disconnect();
  }, [inner]);
  return <div class={`ac-prev ${h >= 170 ? 'clip' : ''}`} style={{ height: `${h}px` }} aria-hidden="true"><div ref={setInner} class="ac-prev-inner">{children}</div></div>;
}

/** Preview of one card from a page's board (same trick as on Today: the page renders out of sight). */
function BoardPreview({ h, card }) {
  const [el, setEl] = useState(null);
  const ctx = useMemo(() => ({ board: h.board, card, el }), [h.board, card, el]);
  return (
    <Preview>
      <div ref={setEl} />
      {el && <PickCtx.Provider value={ctx}><div hidden><h.Host /></div></PickCtx.Provider>}
    </Preview>
  );
}

function CardTile({ label, sub, on, onToggle, children }) {
  return (
    <button type="button" class={`ac-tile ${on ? 'on' : ''}`} onClick={onToggle}>
      <span class="ac-tile-head"><span class="grow"><b>{label}</b>{sub && <small>{sub}</small>}</span><span class="ac-add">{on ? '✓ On Today' : '＋ Add'}</span></span>
      {children}
    </button>
  );
}

function AddCard({ homeCards }) {
  const s = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(null);
  const { node, hosts, map } = useCatalog();
  const layout = s.settings.homeLayout || {};
  const hidden = new Set(layout.hidden || []);
  const removed = new Set(layout.removed || []);
  const extras = homeExtras(s);
  const onX = (b, c) => extras.some((x) => x.board === b && x.card === c) && !hidden.has(extraId(b, c));
  const onHome = (c) => !hidden.has(c.id) && !removed.has(c.id);
  const match = (t) => !q || t.toLowerCase().includes(q.toLowerCase());
  const toggleHome = (c) => {
    haptic('light');
    const h = new Set(layout.hidden || []);
    const r = new Set(layout.removed || []);
    if (onHome(c)) r.add(c.id); else { h.delete(c.id); r.delete(c.id); }
    updateSettings({ homeLayout: { ...layout, hidden: [...h], removed: [...r] } });
  };
  const toggle = (h, c) => {
    haptic('light');
    if (onX(h.board, c.id)) removeExtra(h.board, c.id); else addExtra(h.board, c.id, c.label);
  };
  // every category with the cards it offers
  const today = homeCards.filter((c) => c.hideable !== false);
  const cats = [
    { id: 'today', label: 'Today', icon: '🏠', items: today.map((c) => ({ key: c.id, label: c.label, sub: null, on: onHome(c), toggle: () => toggleHome(c), prev: <Preview>{c.render('normal')}</Preview> })) },
    ...CATS.map((ct) => ({
      ...ct,
      items: hosts.filter((h) => h.cat === ct.id).flatMap((h) => (map.get(h.board)?.cards || []).map((c) => ({
        key: `${h.board}/${c.id}`, label: c.label, sub: `${h.icon} ${h.label}`, on: onX(h.board, c.id), toggle: () => toggle(h, c), prev: <BoardPreview h={h} card={c.id} />,
      }))),
    })),
  ].filter((c) => c.items.length);
  const open = cats.find((c) => c.id === cat);
  const found = q ? cats.flatMap((c) => c.items.filter((i) => match(i.label) || match(i.sub || '') || match(c.label))) : [];
  const tiles = (items) => <div class="ac-tiles">{items.map((i) => <CardTile key={i.key} label={i.label} sub={i.sub} on={i.on} onToggle={i.toggle}>{i.prev}</CardTile>)}</div>;
  return (
    <div class="form add-card">
      {node}
      <input class="input" type="search" placeholder="🔍 Search all cards" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
      {q ? (found.length ? tiles(found) : <p class="muted small center">No cards match “{q}”.</p>) : open ? (
        <div class="pop-in" key={open.id}>
          <button type="button" class="ac-back" onClick={() => { haptic('light'); setCat(null); }}>‹ All categories</button>
          <div class="ac-cat-title">{open.icon} {open.label}</div>
          {tiles(open.items)}
        </div>
      ) : (
        <>
          <p class="muted small">Put any card from any page on Today, so you can stay on one screen. Pick a category to see its cards.</p>
          <div class="ac-cats">
            {cats.map((c) => {
              const n = c.items.filter((i) => i.on).length;
              return (
                <button type="button" key={c.id} class="ac-catbtn" onClick={() => { haptic('light'); setCat(c.id); }}>
                  <span class="ac-cat-ico">{c.icon}</span>
                  <b>{c.label}</b>
                  <small>{c.items.length} card{c.items.length === 1 ? '' : 's'}{n ? ` · ${n} on Today` : ''}</small>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
