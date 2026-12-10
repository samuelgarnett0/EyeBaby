import { useState, useEffect } from 'preact/hooks';
import { useStore, getState, updateSettings, upsert, uid } from '../lib/store.js';
import { ageMonths } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Card, SectionTitle, openSheet, Btn } from '../ui/kit.jsx';
import { STORIES, AGE_BANDS, storiesFor, bandStories, ageText } from '../lib/stories.js';

function Cover({ story, big }) {
  return (
    <span class={`story-cover ${big ? 'big' : ''}`} style={{ background: `linear-gradient(135deg, ${story.tint[0]}, ${story.tint[1]})` }}>
      <span class="sc-emoji">{story.cover}</span>
      {story.interactive && <span class="sc-tap">👆 Tap</span>}
    </span>
  );
}

function StoryTile({ story, big }) {
  const read = (getState().settings.storiesRead || {})[story.id];
  return (
    <button type="button" class={`story-tile ${big ? 'big' : ''}`} onClick={() => openStory(story)}>
      <Cover story={story} big={big} />
      <span class="st-text">
        <b>{story.title}</b>
        <small>{ageText(story)}{story.interactive ? ' · interactive' : ''}{read ? ` · read ${read}×` : ''}</small>
        {big && <span class="st-blurb">{story.blurb}</span>}
      </span>
    </button>
  );
}

/** EveryCoo's built-in picture books – lives in the Books tracker, for a quick story in a pinch. */
export function StoriesPanel() {
  const s = useStore();
  const months = ageMonths(s.baby.birth);
  const picks = storiesFor(months).slice(0, 3);
  const name = s.baby.name || 'your little one';
  return (
    <>
      <Card class="stories-hero">
        <span class="sh-coo">🕊️</span>
        <div>
          <b>Stories with EveryCoo</b>
          <p class="muted">No book to hand? Read one of these short picture books starring Coo the little dove. The ones marked 👆 are interactive: let them tap the pictures. Each one you finish goes in the reading log.</p>
        </div>
      </Card>
      {picks.length > 0 && (
        <>
          <SectionTitle>Picked for {name}</SectionTitle>
          <div class="story-picks">{picks.map((st) => <StoryTile key={st.id} story={st} big />)}</div>
        </>
      )}
      {AGE_BANDS.map((band) => (
        <div key={band.id}>
          <SectionTitle>{band.label} <span class="muted">· {band.sub}</span></SectionTitle>
          <div class="story-row">{bandStories(band).map((st) => <StoryTile key={st.id} story={st} />)}</div>
        </div>
      ))}
      <p class="muted center small-note">More stories are on the way.</p>
    </>
  );
}

export function openStory(story) {
  haptic('light');
  openSheet(({ close }) => <Reader story={story} close={close} />, { title: story.title });
}

const Scene = ({ bg, children, onClick }) => <div class="story-scene" style={{ background: bg }} onClick={onClick}>{children}</div>;
const Item = ({ e, x, y, s, anim, onClick, class: cls = '' }) => (
  <span class={`story-item ${anim ? `a-${anim}` : ''} ${cls}`} style={{ left: `${x}%`, top: `${y}%`, fontSize: `${s}cqw` }} onClick={onClick}>{e}</span>
);

function FindPage({ page, onDone }) {
  const [open, setOpen] = useState({});
  const [msg, setMsg] = useState(page.prompt);
  const look = (i, sp) => {
    if (open[i]) return;
    haptic(sp.win ? 'success' : 'light');
    setOpen({ ...open, [i]: true });
    setMsg(sp.say);
    if (sp.win || Object.keys(open).length + 1 === page.spots.length) onDone();
  };
  return (
    <>
      <Scene bg={page.bg}>
        {page.spots.map((sp, i) => (
          <span key={i}>
            {open[i] && <Item e={sp.hide} x={sp.x + sp.s * 0.35} y={sp.y - 4} s={sp.s * 0.55} anim="peek" />}
            <Item e={sp.e} x={sp.x} y={sp.y} s={sp.s} class={`tappable ${open[i] ? 'moved' : 'wiggle'}`} onClick={() => look(i, sp)} />
          </span>
        ))}
      </Scene>
      <p class="story-text" aria-live="polite">{msg}</p>
    </>
  );
}

function SoundsPage({ page, onDone }) {
  const [said, setSaid] = useState(null);
  const [heard, setHeard] = useState({});
  const tap = (i, a) => {
    haptic('medium');
    setSaid({ i, n: Date.now() });
    const h = { ...heard, [i]: true };
    setHeard(h);
    if (Object.keys(h).length === page.animals.length) onDone();
  };
  return (
    <>
      <Scene bg={page.bg}>
        {page.animals.map((a, i) => (
          <span key={i}>
            <Item e={a.e} x={a.x} y={a.y} s={a.s} class={`tappable ${said?.i === i ? 'boing' : 'wiggle'}`} key={said?.i === i ? said.n : 'a'} onClick={() => tap(i, a)} />
            {said?.i === i && <span class="story-bubble" key={said.n} style={{ left: `${a.x}%`, top: `${a.y - a.s * 0.9}%` }}>{a.say}</span>}
          </span>
        ))}
      </Scene>
      <p class="story-text" aria-live="polite">{said ? `${page.animals[said.i].say} ${page.animals[said.i].say}` : page.prompt}</p>
    </>
  );
}

const WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
function CountPage({ page, onDone }) {
  const [order, setOrder] = useState([]);
  const tap = (i) => {
    if (order.includes(i)) return;
    const next = [...order, i];
    setOrder(next);
    haptic(next.length === page.spots.length ? 'success' : 'light');
    if (next.length === page.spots.length) onDone();
  };
  const all = order.length === page.spots.length;
  return (
    <>
      <Scene bg={page.bg}>
        {page.spots.map(([x, y], i) => {
          const n = order.indexOf(i);
          return (
            <span key={i}>
              <Item e={page.item} x={x} y={y} s={14} class={`tappable ${n >= 0 ? 'lit' : 'dim'}`} onClick={() => tap(i)} />
              {n >= 0 && <span class="story-num" style={{ left: `${x}%`, top: `${y + 9}%` }}>{n + 1}</span>}
            </span>
          );
        })}
      </Scene>
      <p class="story-text" aria-live="polite">{all ? page.done : order.length ? `${WORDS[order.length - 1]}…` : page.prompt}</p>
    </>
  );
}

function Reader({ story, close }) {
  const [i, setI] = useState(0);
  const [done, setDone] = useState({});
  const end = i >= story.pages.length;
  const page = story.pages[i];
  const needsTap = page && page.kind && !done[i];
  const go = (d) => {
    const n = Math.max(0, Math.min(story.pages.length, i + d));
    if (n === i) return;
    haptic('light');
    setI(n);
  };
  useEffect(() => {
    if (!end) return;
    const read = { ...(getState().settings.storiesRead || {}) };
    read[story.id] = (read[story.id] || 0) + 1;
    updateSettings({ storiesRead: read });
    upsert('reads', { id: uid(), t: Date.now(), bookId: null, title: story.title, note: 'EveryCoo story' }, 't');
  }, [end]);
  const others = storiesFor(ageMonths(getState().baby.birth)).filter((s) => s.id !== story.id).slice(0, 2);

  return (
    <div class="story-reader">
      {end ? (
        <div class="story-end">
          <Scene bg="linear-gradient(180deg, #fff3e6, #ffe0ec)">
            <Item e="🕊️" x={50} y={40} s={30} anim="float" />
            <Item e="💛" x={72} y={22} s={10} anim="breathe" />
          </Scene>
          <h3>The End</h3>
          <Btn onClick={() => { setDone({}); setI(0); }}>Read again</Btn>
          {others.length > 0 && <p class="muted center">Or try another story</p>}
          {others.map((o) => (
            <button key={o.id} type="button" class="story-tile" onClick={() => { close(); setTimeout(() => openStory(o), 340); }}>
              <Cover story={o} /><span class="st-text"><b>{o.title}</b><small>{ageText(o)}</small></span>
            </button>
          ))}
        </div>
      ) : page.kind === 'find' ? <FindPage key={i} page={page} onDone={() => setDone({ ...done, [i]: true })} />
        : page.kind === 'sounds' ? <SoundsPage key={i} page={page} onDone={() => setDone({ ...done, [i]: true })} />
        : page.kind === 'count' ? <CountPage key={i} page={page} onDone={() => setDone({ ...done, [i]: true })} />
        : (
          <>
            <Scene bg={page.bg} onClick={() => go(1)}>
              {page.items.map(([e, x, y, s, anim], k) => <Item key={`${i}-${k}`} e={e} x={x} y={y} s={s} anim={anim} />)}
            </Scene>
            <p class="story-text">{page.text}</p>
          </>
        )}
      {!end && (
        <div class="story-nav">
          <button type="button" class="icon-btn" disabled={i === 0} onClick={() => go(-1)} aria-label="Back">‹</button>
          <span class="story-dots">{story.pages.map((_, k) => <i key={k} class={k === i ? 'on' : k < i ? 'seen' : ''} />)}</span>
          <button type="button" class={`icon-btn next ${needsTap ? '' : 'ready'}`} onClick={() => go(1)} aria-label="Next">›</button>
        </div>
      )}
    </div>
  );
}
