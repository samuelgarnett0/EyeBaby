// "Not sure what's wrong?" – one yes/no question at a time, red flags first, then an NHS-based
// suggestion of where to get help and which NHS pages to read.
import { useState, useEffect } from 'preact/hooks';
import { getState, useStore, upsert, remove, uid } from '../lib/store.js';
import { fmtDateTime, fmtTemp, ageMonths, HOUR } from '../lib/format.js';
import { haptic } from '../lib/native.js';
import { Btn, SectionTitle, openSheet, confirmDelete } from '../ui/kit.jsx';
import {
  RED_FLAGS, CATEGORIES, ADVICE, CONDITIONS, NHS_AZ, WATCH_FOR, DISCLAIMER,
  nextQuestion, questionCount, findQuestion, evaluate,
} from '../lib/symptoms.js';

export function openSymptomHelper() {
  openSheet(({ close }) => <SymptomHelper close={close} />, { title: 'Symptom helper 🩺' });
}

const ext = { target: '_blank', rel: 'noopener noreferrer' };

function Disclaimer({ small }) {
  return <div class={`sh-disclaimer ${small ? 'small' : ''}`}><span>🤍</span><p>{DISCLAIMER}</p></div>;
}

function YesNo({ q, onAnswer, hint }) {
  return (
    <div class="sh-q pop-in" key={q.id}>
      <h2>{q.q}</h2>
      {q.help && <p class="muted">{q.help}</p>}
      {hint && <div class="hint-pill">{hint}</div>}
      <div class="sh-yn">
        <button type="button" class="sh-btn yes glass" onClick={() => { haptic('light'); onAnswer(true); }}>Yes</button>
        <button type="button" class="sh-btn no glass" onClick={() => { haptic('light'); onAnswer(false); }}>No</button>
      </div>
      <button type="button" class="link small" onClick={() => onAnswer(false)}>Not sure – skip</button>
    </div>
  );
}

function SymptomHelper({ close }) {
  const s = useStore();
  const m = ageMonths(s.baby.birth);
  const name = s.baby.name || 'your child';
  const [started, setStarted] = useState(false);
  const [cat, setCat] = useState(null);
  const [a, setA] = useState({});
  const [order, setOrder] = useState([]);
  const [savedId] = useState(uid);
  const ctx = { m, a };
  const isRed = (id) => RED_FLAGS.some((f) => f.id === id);

  // Where we are is worked out from the answers so far, so Back is just "undo the last answer".
  const redNext = RED_FLAGS.find((f) => !(f.id in a));
  const redHit = RED_FLAGS.some((f) => a[f.id]);
  const q = !redHit && !redNext && cat ? nextQuestion(cat, ctx) : null;
  const stage = !started ? 'intro' : redHit ? 'result' : redNext ? 'red' : !cat ? 'cat' : q ? 'q' : 'result';

  const answer = (id, v) => { setA((x) => ({ ...x, [id]: v })); setOrder((o) => [...o, id]); };
  const undo = () => {
    const last = order[order.length - 1];
    if (!last) { setStarted(false); return; }
    setOrder((o) => o.slice(0, -1));
    setA((x) => { const n = { ...x }; delete n[last]; return n; });
  };
  const back = () => {
    const last = order[order.length - 1];
    if (stage === 'q' && cat && (!last || isRed(last))) { setCat(null); return; }
    if (stage === 'cat' && !last) { setStarted(false); return; }
    undo();
  };

  const res = stage === 'result' ? evaluate(redHit ? null : cat, ctx) : null;
  // Save each finished check to the child's health history (re-finishing updates the same entry).
  useEffect(() => {
    if (!res) return;
    const yes = Object.keys(a).filter((k) => a[k]).map((k) => findQuestion(k)?.q).filter(Boolean);
    upsert('checks', { id: savedId, t: Date.now(), cat: redHit ? 'red' : cat, level: res.level, conds: res.conds, yes }, 't');
    haptic(res.level === '999' || res.level === 'ae' ? 'warning' : 'success');
  }, [stage]);

  const restart = () => { setA({}); setOrder([]); setCat(null); setStarted(false); };
  const total = stage === 'red' ? RED_FLAGS.length : stage === 'q' ? questionCount(cat, ctx) : 1;
  const done = stage === 'red' ? RED_FLAGS.filter((f) => f.id in a).length : stage === 'q' ? order.filter((id) => !isRed(id)).length : 0;

  const lastTemp = s.readings.find((r) => r.temp != null && r.t > Date.now() - 6 * HOUR);
  const tempHint = (id) => (['f38', 'f39', 'chot'].includes(id) && lastTemp ? `🌡️ Last logged: ${fmtTemp(lastTemp.temp)} at ${fmtDateTime(lastTemp.t)}` : null);

  if (stage === 'intro') {
    return (
      <div class="form sh">
        <div class="sh-hero">
          <span>🩺</span>
          <p>Not sure what's wrong with {name}? Answer a few yes or no questions and we'll suggest where to get help, with links to the NHS pages that might fit.</p>
        </div>
        <Disclaimer />
        <a class="btn btn-danger call-btn" href="tel:999">📞 Emergency? Call 999 now</a>
        <Btn class="full" onClick={() => setStarted(true)}>Start</Btn>
        <History close={close} />
      </div>
    );
  }

  return (
    <div class="form sh">
      {stage !== 'result' && (
        <div class="sh-top">
          <button type="button" class="mini-btn" onClick={back} aria-label="Back">◀ Back</button>
          <span class="muted small">{stage === 'red' ? 'Urgent signs first' : stage === 'cat' ? 'What\'s the main problem?' : CATEGORIES.find((c) => c.id === cat)?.label}</span>
        </div>
      )}
      {(stage === 'red' || stage === 'q') && <div class="progress sh-prog"><span style={{ width: `${Math.min(100, (done / Math.max(1, total)) * 100)}%` }} /></div>}

      {stage === 'red' && redNext && <YesNo q={redNext} onAnswer={(v) => answer(redNext.id, v)} />}

      {stage === 'cat' && (
        <div class="sh-cats pop-in">
          <p class="muted">Good – none of the emergency signs. What's worrying you most?</p>
          {CATEGORIES.map((c) => (
            <button type="button" key={c.id} class="sh-cat glass" onClick={() => { haptic('light'); setCat(c.id); }}>
              <span class="sh-cat-ico">{c.icon}</span>
              <span class="row-main"><b>{c.label}</b><small class="muted">{c.sub}</small></span>
            </button>
          ))}
        </div>
      )}

      {stage === 'q' && q && <YesNo q={q} hint={tempHint(q.id)} onAnswer={(v) => answer(q.id, v)} />}

      {stage === 'result' && res && <Result res={res} name={name} onRestart={restart} onBack={undo} close={close} />}
    </div>
  );
}

function Result({ res, name, onRestart, onBack, close }) {
  const adv = ADVICE[res.level];
  return (
    <div class="sh-result pop-in">
      <div class={`sh-level ${adv.cls}`}>
        <span class="sh-level-ico">{adv.icon}</span>
        <div>
          <b>{adv.title}</b>
          <p>{adv.text}</p>
        </div>
      </div>
      {adv.tel && <a class={`btn ${adv.tel === '999' ? 'btn-danger' : 'btn-primary'} call-btn`} href={`tel:${adv.tel}`}>📞 Call {adv.tel === '111' ? 'NHS 111' : adv.tel}</a>}
      {adv.link && <a class="btn btn-ghost call-btn" href={adv.link} {...ext}>🌐 Use NHS 111 online</a>}
      {res.why.length > 0 && (
        <>
          <SectionTitle>Why we're saying this</SectionTitle>
          <ul class="tip-list">{res.why.map((w) => <li key={w}>{w}</li>)}</ul>
        </>
      )}
      {res.conds.length > 0 && (
        <>
          <SectionTitle>It could be… <span class="muted small">read more on the NHS website</span></SectionTitle>
          <div class="sh-conds">
            {res.conds.map((k) => {
              const c = CONDITIONS[k];
              return (
                <a key={k} class="sh-cond glass" href={c.url} {...ext}>
                  <span class="row-main"><b>{c.name}</b><small class="muted">{c.blurb}</small></span>
                  <span class="sh-nhs">NHS ↗</span>
                </a>
              );
            })}
          </div>
          <p class="muted small">These are possibilities, not a diagnosis. If a link has moved, find it in the <a href={NHS_AZ} {...ext}>NHS conditions A–Z</a>.</p>
        </>
      )}
      <SectionTitle>Call 999 at any point if {name} has</SectionTitle>
      <ul class="tip-list danger">{WATCH_FOR.map((w) => <li key={w}>{w}</li>)}</ul>
      <Disclaimer small />
      <div class="row gap">
        {onBack && <Btn kind="secondary" onClick={onBack}>◀ Change answers</Btn>}
        <Btn kind="secondary" class="grow" onClick={onRestart}>Start again</Btn>
        <Btn class="grow" onClick={close}>Done</Btn>
      </div>
    </div>
  );
}

function History() {
  const checks = useStore((s) => s.checks || []);
  if (!checks.length) return null;
  return (
    <>
      <SectionTitle>Past checks <span class="muted small">handy to show a GP</span></SectionTitle>
      {checks.slice(0, 10).map((c) => {
        const adv = ADVICE[c.level] || ADVICE.home;
        const cat = CATEGORIES.find((x) => x.id === c.cat);
        return (
          <div key={c.id} class="list-row sh-hist">
            <span class="row-ico">{adv.icon}</span>
            <span class="row-main">
              <span class="row-title">{cat ? cat.label : 'Urgent signs'} · {fmtDateTime(c.t)}</span>
              <span class="row-sub">{adv.title}{c.conds?.length ? ` · ${c.conds.map((k) => CONDITIONS[k]?.name).filter(Boolean).join(', ')}` : ''}</span>
              {c.yes?.length > 0 && <span class="row-sub">Yes to: {c.yes.join(' · ')}</span>}
            </span>
            <button type="button" class="mini-btn" aria-label="Delete" onClick={() => confirmDelete('Delete this check?', () => remove('checks', c.id))}>✕</button>
          </div>
        );
      })}
    </>
  );
}

/** Small entry card used on the Health screen. */
export function SymptomHelperCard() {
  return (
    <button type="button" class="sh-entry glass pop-in" onClick={openSymptomHelper}>
      <span class="sh-entry-ico">🩺</span>
      <span class="row-main"><b>Not sure what's wrong?</b><small class="muted">Step-by-step symptom helper with NHS links</small></span>
      <span class="sh-entry-go">Start</span>
    </button>
  );
}
