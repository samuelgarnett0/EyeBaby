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
function ExtraCard({ x }) {
  const [el, setEl] = useState(null);
  const h = HOST[x.board];
  const ctx = useMemo(() => ({ board: x.board, card: x.card, el }), [x.board, x.card, el]);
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
  return homeExtras(s).map((x) => ({ id: extraId(x.board, x.card), label: `${x.label} · ${HOST[x.board].label}`, icon: HOST[x.board].icon, sizes: false, render: () => <ExtraCard x={x} />,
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

function AddCard({ homeCards }) {
  const s = useStore();
  const [q, setQ] = useState('');
  const { node, hosts, map } = useCatalog();
  const layout = s.settings.homeLayout || {};
  const hidden = new Set(layout.hidden || []);
  const extras = homeExtras(s);
  const on = (b, c) => extras.some((x) => x.board === b && x.card === c) && !hidden.has(extraId(b, c));
  const match = (t) => !q || t.toLowerCase().includes(q.toLowerCase());
  const removed = new Set(layout.removed || []);
  const toggleHome = (c) => {
    haptic('light');
    const shown = !hidden.has(c.id) && !removed.has(c.id);
    const h = new Set(layout.hidden || []);
    const r = new Set(layout.removed || []);
    if (shown) r.add(c.id); else { h.delete(c.id); r.delete(c.id); }
    updateSettings({ homeLayout: { ...layout, hidden: [...h], removed: [...r] } });
  };
  const toggle = (h, c) => {
    haptic('light');
    if (on(h.board, c.id)) removeExtra(h.board, c.id); else addExtra(h.board, c.id, c.label);
  };
  const today = homeCards.filter((c) => c.hideable !== false && match(c.label));
  return (
    <div class="form add-card">
      {node}
      <input class="input" type="search" placeholder="🔍 Search cards" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
      <p class="muted small">Put any card from any page on Today, so you can stay on one screen. New cards go to the bottom – hold one to move it. Tap ✓ to take it off again.</p>
      {today.length > 0 && (
        <div class="ac-cat">
          <div class="ac-head">🏠 Today</div>
          <div class="ac-grid">
            {today.map((c) => { const yes = !hidden.has(c.id) && !removed.has(c.id); return (
              <button type="button" key={c.id} class={`ac-item ${yes ? 'on' : ''}`} onClick={() => toggleHome(c)}>
                <span class="ac-ico">{c.icon}</span><span class="grow">{c.label}</span><span class="ac-pl">{yes ? '✓' : '＋'}</span>
              </button>
            ); })}
          </div>
        </div>
      )}
      {CATS.map((cat) => {
        const groups = hosts.filter((h) => h.cat === cat.id).map((h) => ({ h, cards: (map.get(h.board)?.cards || []).filter((c) => match(c.label) || match(h.label)) })).filter((g) => g.cards.length);
        if (!groups.length) return null;
        return (
          <div class="ac-cat" key={cat.id}>
            <div class="ac-head">{cat.icon} {cat.label}</div>
            {groups.map(({ h, cards }) => (
              <div key={h.board}>
                {groups.length > 1 && <div class="ac-sub">{h.icon} {h.label}</div>}
                <div class="ac-grid">
                  {cards.map((c) => { const yes = on(h.board, c.id); return (
                    <button type="button" key={c.id} class={`ac-item ${yes ? 'on' : ''}`} onClick={() => toggle(h, c)}>
                      <span class="grow">{c.label}</span><span class="ac-pl">{yes ? '✓' : '＋'}</span>
                    </button>
                  ); })}
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
