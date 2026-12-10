import { useEffect, useRef, useState } from 'preact/hooks';
import { Board } from '../ui/Board.jsx';
import { useStore, getState, updateCustom } from '../lib/store.js';
import { allFoods, findFood, nutritionOf, FOOD_CATS, ALLERGENS, NUTRIENTS, newFoodId, searchFoodIcons, iconToDataUrl } from '../lib/foods.js';
import { foodCapacity, mealFullness, fullnessLabel } from '../lib/hunger.js';
import { activeAllergies, ladderStepOf, LADDER } from './Allergy.jsx';
import { fmtDay, fmtTime, DAY } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Card, Segmented, Chips, Field, Btn, Stepper, SectionTitle, Stat, Empty, openSheet, toast, confirmDelete } from '../ui/kit.jsx';
import { FoodIcon } from '../ui/FoodIcon.jsx';
import { Icon } from '../ui/icons.jsx';
import { RowTime } from '../ui/who.jsx';

export const useFoods = () => allFoods(useStore((s) => s.custom.customFoods));

/** Solids entries from v1 stored food names; newer ones store items [{food, qty}]. */
export function solidsItems(f, foods) {
  if (Array.isArray(f.items)) return f.items;
  return (f.food || []).map((name) => ({ food: findFood(foods, name)?.id || newFoodId(name), qty: 1 }));
}

export function FullnessBar({ ratio, label, small }) {
  if (ratio == null) return null;
  const w = Math.min(1.5, ratio) / 1.5;
  const over = ratio > 1;
  return (
    <div class={`fullness ${small ? 'small' : ''}`}>
      <div class="full-track">
        <span class={`full-fill ${over ? 'over' : ''}`} style={{ width: `${w * 100}%` }} />
        <i class="full-mark" style={{ left: `${(1 / 1.5) * 100}%` }} />
      </div>
      {!small && <div class="full-label"><span>{label ?? fullnessLabel(ratio)}</span><b>{Math.round(ratio * 100)}%</b></div>}
    </div>
  );
}

// Foods introduced before a given time, to spot "first time" foods & allergens.
function seenBefore(feeds, foods, before) {
  const seenFoods = new Set(), seenAllergens = new Set();
  feeds.filter((f) => f.type === 'solids' && f.start < before).forEach((f) => solidsItems(f, foods).forEach((it) => {
    seenFoods.add(it.food);
    (findFood(foods, it.food)?.allergens || []).forEach((a) => seenAllergens.add(a));
  }));
  return { seenFoods, seenAllergens };
}

export function SolidsFields({ f, set, editingId }) {
  const s = useStore();
  const foods = allFoods(s.custom.customFoods);
  const hungerOn = s.settings.hunger;
  const [cat, setCat] = useState('recent');
  const [q, setQ] = useState('');
  const items = f.items || [];
  const feedsBefore = s.feeds.filter((x) => x.id !== editingId);
  const { seenFoods, seenAllergens } = seenBefore(feedsBefore, foods, f.start);

  const recentIds = [];
  feedsBefore.filter((x) => x.type === 'solids').forEach((x) => solidsItems(x, foods).forEach((it) => { if (!recentIds.includes(it.food)) recentIds.push(it.food); }));
  const qn = q.trim().toLowerCase().replace(/s$/, '');
  let list = qn ? foods.filter((x) => x.name.toLowerCase().includes(qn)) :
    cat === 'recent' ? recentIds.map((id) => findFood(foods, id)).filter(Boolean).slice(0, 24) :
      cat === 'custom' ? foods.filter((x) => !x.builtin) : foods.filter((x) => x.cat === cat);
  if (!qn && cat === 'recent' && !list.length) list = foods.filter((x) => ['banana', 'avocado', 'sweet-potato', 'broccoli', 'porridge', 'carrot', 'apple-puree', 'toast-fingers'].includes(x.id));

  const qtyOf = (id) => items.find((i) => i.food === id)?.qty || 0;
  const toggle = (food) => {
    haptic('light');
    if (qtyOf(food.id)) set({ items: items.filter((i) => i.food !== food.id) });
    else {
      const cap = foodCapacity(feedsBefore, food.id, f.start);
      set({ items: [...items, { food: food.id, qty: cap ? Math.max(1, Math.round(cap)) : 1 }] });
    }
  };
  const setQty = (id, qty) => set({ items: items.map((i) => (i.food === id ? { ...i, qty: Math.max(0, +qty || 0) } : i)) });
  const meal = hungerOn && items.length ? mealFullness(feedsBefore, foods, items, f.start) : null;
  const nut = nutritionOf(items, foods);
  const mealAllergens = [...new Set(items.flatMap((i) => findFood(foods, i.food)?.allergens || []))];
  const known = activeAllergies(s).filter((a) => mealAllergens.includes(a.allergen));
  const onLadder = s.ladder?.active;
  const newAllergens = mealAllergens.filter((a) => !seenAllergens.has(a) && !known.some((k) => k.allergen === a));

  return (
    <div class="form">
      <div class="food-search">
        <Icon name="sparkle" size={16} />
        <input class="input" placeholder="Search 150+ foods…" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
      </div>
      {!q && (
        <div class="cat-scroll">
          {[{ id: 'recent', label: 'Recent', icon: '🕘' }, ...FOOD_CATS].map((c) => (
            <button type="button" key={c.id} class={`cat-pill ${cat === c.id ? 'on' : ''}`} style={{ '--c': 'var(--accent)' }} onClick={() => { haptic('light'); setCat(c.id); }}>
              <span>{c.icon}</span>{c.label}
            </button>
          ))}
        </div>
      )}
      <div class="food-grid" key={cat + qn}>
        {list.map((food, i) => (
          <button type="button" key={food.id} class={`food-tile pop-in ${qtyOf(food.id) ? 'on' : ''}`} style={{ '--d': `${Math.min(i, 16) * 18}ms` }} onClick={() => toggle(food)}>
            <FoodIcon food={food} size={34} />
            <span>{food.name}</span>
            {qtyOf(food.id) > 0 && <b class="food-count bounce-in">{qtyOf(food.id)}</b>}
            {!seenFoods.has(food.id) && <i class="food-new">new</i>}
          </button>
        ))}
        <button type="button" class="food-tile add" onClick={() => openAddFood(q)}>
          <span class="food-emoji">＋</span><span>{q ? `Add “${q}”` : 'New food'}</span>
        </button>
      </div>

      {items.length > 0 && (
        <Card class="sub-card meal-card pop-in">
          <SectionTitle>This meal</SectionTitle>
          {items.map((it) => {
            const food = findFood(foods, it.food) || { id: it.food, name: it.food, icon: '🍽️', unit: 'portion' };
            const cap = foodCapacity(feedsBefore, it.food, f.start);
            return (
              <div class="meal-item" key={it.food}>
                <FoodIcon food={food} size={30} />
                <div class="grow">
                  <div class="meal-name">{food.name}</div>
                  {hungerOn && cap ? <FullnessBar ratio={it.qty / cap} small /> : null}
                  <div class="muted small">{cap ? `Usually ${+cap.toFixed(1)} ${food.unit}${cap >= 1.5 ? 's' : ''}` : seenFoods.has(it.food) ? '' : 'First time! 🎉'}</div>
                </div>
                <div class="mini-stepper">
                  <button type="button" onClick={() => setQty(it.food, (it.qty || 0) - (it.qty > 1 ? 1 : 0.5))}>−</button>
                  <span><b>{it.qty}</b><small>{food.unit}{it.qty > 1 ? 's' : ''}</small></span>
                  <button type="button" onClick={() => setQty(it.food, (it.qty || 0) + (it.qty < 1 ? 0.5 : 1))}>+</button>
                </div>
              </div>
            );
          })}
          {meal && (
            <div class="meal-full">
              <div class="muted small">Tummy bar · compared with {s.baby.name || 'baby'}'s usual meal</div>
              <FullnessBar ratio={meal.ratio} />
            </div>
          )}
          {nut.known > 0 && (
            <div class="nutri-row">
              {NUTRIENTS.map((n) => <span key={n.k}><b>{nut[n.k].toFixed(n.dp)}</b>{n.unit} <small>{n.label.toLowerCase()}</small></span>)}
            </div>
          )}
        </Card>
      )}
      {known.map((a) => {
        if (!(a.allergen === 'milk' && onLadder)) return null;
        const milky = items.map((i) => findFood(foods, i.food)).filter((fd) => (fd?.allergens || []).includes('milk'));
        const above = milky.filter((fd) => ladderStepOf(fd) > s.ladder.step);
        return above.length ? (
          <div key={a.id} class="alert danger shake"><span class="big-emoji">🪜</span><div><b>Too high up the milk ladder</b>
            <p>{above.map((fd) => `${fd.name} is about step ${ladderStepOf(fd)} (${LADDER[ladderStepOf(fd) - 1].title.toLowerCase()})`).join('; ')} – {s.baby.name || 'baby'} is on step {s.ladder.step}. Stick to step {s.ladder.step} foods or below.</p></div></div>
        ) : (
          <div key={a.id} class="alert info pop-in"><span class="big-emoji">🪜</span><div><b>Contains milk – fits milk ladder step {s.ladder.step}</b>
            <p>{milky.map((fd) => fd.name).join(', ')} {milky.length === 1 ? 'is' : 'are'} at or below their current step. Watch for any reaction over the next day or two.</p></div></div>
        );
      })}
      {known.filter((a) => !(a.allergen === 'milk' && onLadder)).map((a) => (
        <div key={a.id} class="alert danger shake"><Icon name="alert" size={22} /><div><b>{s.baby.name || 'Baby'} is allergic to {ALLERGENS[a.allergen]?.toLowerCase() || a.allergen}!</b>
          <p>{items.filter((i) => (findFood(foods, i.food)?.allergens || []).includes(a.allergen)).map((i) => findFood(foods, i.food)?.name).join(', ')} {items.filter((i) => (findFood(foods, i.food)?.allergens || []).includes(a.allergen)).length === 1 ? 'usually contains' : 'usually contain'} it. Check the label before giving.{a.plan ? ` If they react: ${a.plan}` : ''}</p></div></div>
      ))}
      {newAllergens.length > 0 && (
        <div class="alert info pop-in"><Icon name="alert" size={20} /><div><b>First time with {newAllergens.map((a) => ALLERGENS[a]).join(', ')}</b>
          <p>The NHS suggests introducing allergens one at a time, in small amounts, and watching for a reaction (rash, swelling, vomiting) before trying another. Call 999 for swelling of the lips/face or breathing problems.</p></div></div>
      )}
      <Field label="Reaction"><Chips options={[{ value: 'loved', label: '😍 Loved' }, { value: 'ok', label: '🙂 OK' }, { value: 'disliked', label: '😖 Disliked' }, { value: 'reaction', label: '⚠️ Possible allergy' }]} value={f.reaction} onChange={(v) => set({ reaction: v })} /></Field>
    </div>
  );
}

// ---------- adding a new food with a cartoon icon from the web ----------
export function openAddFood(name = '', existing = null) {
  openSheet(({ close }) => <AddFood initialName={name} existing={existing} close={close} />, { title: existing ? 'Edit food' : 'New food' });
}

const EMOJI_PICK = ['🍽️', '🥘', '🍲', '🥗', '🍛', '🥙', '🌯', '🧆', '🥟', '🍱', '🍙', '🍤', '🥮', '🍡', '🥠', '🧁', '🍬', '🥜', '🫘', '🥫'];

function AddFood({ initialName, existing: ex, close }) {
  const [name, setName] = useState(initialName);
  const [cat, setCat] = useState(ex?.cat || 'custom');
  const [unit, setUnit] = useState(ex?.unit || 'portion');
  const [g, setG] = useState(ex?.g ?? 20);
  const [icon, setIcon] = useState(() => (ex ? (/^(data:|https?:)/.test(ex.icon) ? { id: 'cur', data: ex.icon } : { emoji: ex.icon }) : null));
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [n, setN] = useState(() => Object.fromEntries(['kcal', 'protein', 'carbs', 'fat', 'fibre', 'iron', 'calcium'].map((k) => [k, ex?.per100?.[k] != null ? String(ex.per100[k]) : ''])));
  const [allergens, setAllergens] = useState(ex?.allergens || []);
  const timer = useRef();

  useEffect(() => {
    clearTimeout(timer.current);
    if (name.trim().length < 3 || (ex && name === ex.name)) { setResults([]); return; }
    timer.current = setTimeout(async () => {
      setBusy(true);
      const r = await searchFoodIcons(name.trim());
      setResults(r);
      if (r.length && !icon) choose(r[0], true);
      setBusy(false);
    }, 500);
    return () => clearTimeout(timer.current);
  }, [name]);

  const choose = async (r, silent) => {
    try { setIcon({ ...r, data: await iconToDataUrl(r.url) }); if (!silent) haptic('light'); } catch { if (!silent) toast('Could not download that picture', 'warn'); }
  };

  const save = () => {
    const nm = name.trim();
    if (!nm) { toast('Name the food', 'warn'); return; }
    const per100 = Object.fromEntries(Object.entries(n).map(([k, v]) => [k, parseFloat(v) || 0]));
    const hasNut = Object.values(n).some((v) => v !== '');
    const food = { id: ex?.id || newFoodId(nm), name: nm, icon: icon?.data || icon?.emoji || '🍽️', cat, unit, g: +g || 0, per100: hasNut ? per100 : null, allergens };
    const list = getState().custom.customFoods.filter((x) => x.id !== food.id);
    updateCustom({ customFoods: [...list, food] });
    haptic('success'); toast(ex ? 'Food updated' : `${nm} added ✨`);
    close();
  };

  return (
    <div class="form">
      <div class="new-food-head">
        <div class="new-food-icon bounce-in" key={icon?.id || icon?.emoji || 'none'}>
          {icon?.data ? <img src={icon.data} alt="" /> : <span>{icon?.emoji || '🍽️'}</span>}
        </div>
        <Field label="Food name"><input class="input" value={name} onInput={(e) => setName(e.currentTarget.value)} placeholder="e.g. Waffles" /></Field>
      </div>
      <Field label={busy ? 'Finding cartoon pictures…' : results.length ? 'Pick a picture (from open-licence emoji sets)' : 'Picture'}>
        <div class="icon-results">
          {busy && <span class="spinner" />}
          {results.map((r) => (
            <button type="button" key={r.id} class={`icon-opt pop-in ${icon?.id === r.id ? 'on' : ''}`} onClick={() => choose(r)}><img src={r.url} alt="" loading="lazy" /></button>
          ))}
          {EMOJI_PICK.map((e) => <button type="button" key={e} class={`icon-opt ${icon?.emoji === e ? 'on' : ''}`} onClick={() => setIcon({ emoji: e })}>{e}</button>)}
        </div>
        {!busy && name.length >= 3 && !results.length && <span class="field-hint">No online pictures found (or offline) – pick an emoji instead.</span>}
      </Field>
      <Field label="Category"><Chips options={FOOD_CATS.map((c) => ({ value: c.id, label: `${c.icon} ${c.label}` }))} value={cat} onChange={(v) => v && setCat(v)} /></Field>
      <div class="grid2">
        <Field label="Counted in"><Chips options={['portion', 'piece', 'tbsp', 'slice']} value={unit} onChange={(v) => v && setUnit(v)} /></Field>
        <Field label="Grams each"><Stepper value={g} step={5} min={0} max={500} unit="g" onChange={setG} /></Field>
      </div>
      <details class="ill-log">
        <summary>Nutrition per 100 g (optional)</summary>
        <div class="grid2">
          {NUTRIENTS.map((x) => <Field key={x.k} label={`${x.label} (${x.unit})`}><input class="input" inputMode="decimal" value={n[x.k]} onInput={(e) => setN({ ...n, [x.k]: e.currentTarget.value })} /></Field>)}
        </div>
      </details>
      <Field label="Contains allergens"><Chips multi options={Object.entries(ALLERGENS).map(([value, label]) => ({ value, label }))} value={allergens} onChange={setAllergens} /></Field>
      <div class="row gap sticky-actions">
        {ex && <Btn kind="ghost" onClick={() => confirmDelete(`Remove ${ex.name}? Past meals keep their name.`, () => { updateCustom({ customFoods: getState().custom.customFoods.filter((x) => x.id !== ex.id) }); close(); })}><Icon name="trash" size={18} /></Btn>}
        <Btn class="grow" onClick={save}>{ex ? 'Save' : 'Add food'}</Btn>
      </div>
    </div>
  );
}

// ---------- Solids tab on the Feed screen ----------
export function SolidsPanel({ onLog }) {
  const s = useStore();
  const foods = allFoods(s.custom.customFoods);
  const solids = s.feeds.filter((f) => f.type === 'solids');
  if (!solids.length) return <Empty icon="🥣" text="No meals yet. Log what baby eats to see nutrition, new allergens, favourite foods and the tummy bar." action={<Btn onClick={onLog}>Log a meal</Btn>} />;
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const today = solids.filter((f) => f.start >= d.getTime());
  const todayNut = nutritionOf(today.flatMap((f) => solidsItems(f, foods)), foods);
  const week = solids.filter((f) => f.start >= Date.now() - 7 * DAY);
  const weekNut = nutritionOf(week.flatMap((f) => solidsItems(f, foods)), foods);
  const days = Math.max(1, Math.min(7, (Date.now() - Math.min(...week.map((f) => f.start), Date.now())) / DAY));
  const counts = {}, loved = {};
  solids.forEach((f) => solidsItems(f, foods).forEach((it) => { counts[it.food] = (counts[it.food] || 0) + (it.qty || 1); if (f.reaction === 'loved') loved[it.food] = (loved[it.food] || 0) + 1; }));
  const tried = Object.keys(counts).length;
  const fav = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const { seenAllergens } = seenBefore(s.feeds, foods, Infinity);
  const reactions = solids.filter((f) => f.reaction === 'reaction');
  return (
    <Board id="solids" title="Solids">
      <Card key="card" class="glow-card">
        <SectionTitle>Today's nutrition <span class="muted small">{today.length} meal{today.length === 1 ? '' : 's'}</span></SectionTitle>
        <div class="stats-grid">
          {NUTRIENTS.slice(0, 6).map((n) => <Stat key={n.k} label={`${n.label} (${n.unit})`} value={todayNut[n.k].toFixed(n.dp)} sub={`avg ${(weekNut[n.k] / days).toFixed(n.dp)}/day`} />)}
        </div>
        <p class="muted small">Approximate – from typical food values and the portions you log. For 7–12 months the UK reference for iron is about 7.8 mg a day (milk counts too).</p>
      </Card>
      <Card key="card-2" delay={60}>
        <SectionTitle>Foods tried <span class="pill">{tried}</span></SectionTitle>
        <div class="tried-bar"><span style={{ width: `${Math.min(100, tried)}%` }} /></div>
        <div class="muted small">{tried < 100 ? `${100 - tried} to go for "100 foods before 1" 🎯` : '100 foods! Amazing 🎉'}</div>
        <div class="fav-row">
          {fav.map(([id, n], i) => { const food = findFood(foods, id) || { name: id, icon: '🍽️' }; return (
            <div key={id} class="fav pop-in" style={{ '--d': `${i * 40}ms` }}><FoodIcon food={food} size={34} /><span>{food.name}</span><small>{loved[id] ? '😍 ' : ''}×{+n.toFixed(1)}</small></div>
          ); })}
        </div>
      </Card>
      <Card key="card-3" delay={100}>
        <SectionTitle>Allergens introduced</SectionTitle>
        <div class="allergen-grid">
          {Object.entries(ALLERGENS).map(([k, label]) => <span key={k} class={`allergen ${seenAllergens.has(k) ? 'on' : ''}`}>{seenAllergens.has(k) ? '✓' : '○'} {label}</span>)}
        </div>
        {reactions.length > 0 && <div class="alert danger"><Icon name="alert" size={20} /><div><b>Possible reactions logged</b><p>{reactions.slice(0, 3).map((r) => `${fmtDay(r.start)}: ${solidsItems(r, foods).map((i) => findFood(foods, i.food)?.name || i.food).join(', ')}`).join(' · ')}</p></div></div>}
      </Card>
      <Card key="card-4" class="list-card" delay={140}>
        <SectionTitle>Recent meals</SectionTitle>
        {solids.slice(0, 15).map((f) => <MealRow key={f.id} f={f} foods={foods} />)}
      </Card>
    </Board>
  );
}

function MealRow({ f, foods }) {
  const items = solidsItems(f, foods);
  return (
    <div class="meal-row">
      <div class="meal-icons">{items.slice(0, 4).map((it) => <FoodIcon key={it.food} food={findFood(foods, it.food) || { icon: '🍽️' }} size={26} />)}</div>
      <div class="row-main">
        <span class="row-title">{items.map((it) => `${it.qty !== 1 ? `${it.qty}× ` : ''}${findFood(foods, it.food)?.name || it.food}`).join(', ')}</span>
        <span class="row-sub">{Math.round(nutritionOf(items, foods).kcal)} kcal{f.reaction === 'loved' ? ' · 😍' : f.reaction === 'disliked' ? ' · 😖' : f.reaction === 'reaction' ? ' · ⚠️ reaction' : ''}</span>
      </div>
      <RowTime x={f}>{fmtDay(f.start) === 'Today' ? fmtTime(f.start) : fmtDay(f.start)}</RowTime>
    </div>
  );
}
