// "Swap by file": send your updates to your partner's phone with Quick Share / WhatsApp / email,
// and open theirs to merge. No server, no accounts.
import { useState } from 'preact/hooks';
import { registerPlugin } from '@capacitor/core';
import { makeSwapFile, readSwapFile, applySwap, swapInfo, swapDupes } from '../lib/swap.js';
import { describe } from '../ui/double.jsx';
import { WhoPill } from '../ui/who.jsx';
import { shareOrDownload, haptic, isNative } from '../lib/native.js';
import { getState } from '../lib/store.js';
import { fmtDay, fmtTime } from '../lib/format.js';
import { Btn, Segmented, openSheet, closeAllSheets, toast } from '../ui/kit.jsx';

const Inbox = isNative ? registerPlugin('FileInbox') : null;
const when = (t) => (t ? `${fmtDay(t).toLowerCase()} ${fmtTime(t)}` : '');

export async function sendUpdates() {
  haptic('light');
  try {
    const f = await makeSwapFile();
    const ok = await shareOrDownload(f.name, f.blob, 'Send EveryCoo update');
    if (ok !== false) toast('📲 Update ready – your partner taps the file to merge it');
  } catch (e) { toast(e.message || 'Could not make the file', 'warn'); }
}

export function pickUpdateFile() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '*/*';
  inp.onchange = async () => {
    const f = inp.files?.[0];
    if (f) openIncoming(new Uint8Array(await f.arrayBuffer()));
  };
  inp.click();
}

const b64 = (s) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };

/** Listen for .everycoo files opened from other apps (call once at start-up). */
export function initSwapInbox() {
  if (!Inbox) return;
  const collect = async () => {
    try {
      const r = await Inbox.take();
      if (r?.data) openIncoming(b64(r.data));
    } catch { /* nothing waiting */ }
  };
  Inbox.addListener('fileReceived', collect);
  setTimeout(collect, 900);
}

export async function openIncoming(bytes) {
  if (!getState().onboarded) { toast('Finish setting up first, then open the file again', 'warn'); return; }
  // a friend's referral thank-you token (plain JSON)
  try {
    const p = JSON.parse(new TextDecoder().decode(bytes));
    if (p?.app === 'everycoo' && p.kind === 'referral') { const m = await import('./Invite.jsx'); m.openThanksToken(p); return; }
  } catch { /* not plain JSON – an update file */ }
  let info;
  try { info = await readSwapFile(bytes); } catch (e) { toast(e.message, 'warn'); return; }
  closeAllSheets();
  setTimeout(() => openSheet(({ close }) => <Incoming info={info} close={close} />, { title: 'Update from your partner' }), 250);
}

/** Merge an already-read file or backup (see readBackup). */
export function openIncomingInfo(info, title = 'Merge backup') {
  closeAllSheets();
  setTimeout(() => openSheet(({ close }) => <Incoming info={info} close={close} />, { title }), 250);
}

const COLL_ICO = { feeds: '🍼', sleeps: '💤', nappies: '🧷', doses: '💊', sick: '🤮', baths: '🛁' };
const dayTime = (x) => { const t = x.t || x.start; return fmtDay(t) === 'Today' ? '' : `${fmtDay(t)} · `; };

/** "Could these be the same?" – tick to bring theirs in as well, cross to skip it as a repeat. */
function DupeReview({ items, who, exactCount, onDone }) {
  const [pick, setPick] = useState({});
  const left = items.filter((x) => pick[x.id] === undefined).length;
  const all = (v) => { setPick(Object.fromEntries(items.map((x) => [x.id, v]))); haptic('light'); };
  const set = (id, v) => { setPick((p) => ({ ...p, [id]: v })); haptic('light'); };
  return (
    <div class="form">
      <p class="muted small">{items.length === 1 ? 'This entry looks' : `These ${items.length} entries look`} like {items.length === 1 ? 'one' : 'ones'} already on this phone. <b>✓</b> brings it in as well, <b>✕</b> skips it as a repeat.{exactCount ? ` ${exactCount} exact repeat${exactCount === 1 ? ' was' : 's were'} skipped for you.` : ''}</p>
      <div class="dupe-all"><button type="button" class="foot-pill" onClick={() => all(true)}>✓ Keep all</button><button type="button" class="foot-pill" onClick={() => all(false)}>✕ Skip all</button></div>
      <div class="dupe-list">
        {items.map((x) => (
          <div key={x.id} class={`dupe-item glass ${pick[x.id] === true ? 'keep' : pick[x.id] === false ? 'skip' : ''}`}>
            <span class="dupe-ico">{COLL_ICO[x.coll] || '•'}</span>
            <div class="dupe-txt">
              <div class="dupe-new"><b>{dayTime(x.data)}{cap(describe(x.coll, x.data))}</b> <WhoPill x={x.data} force /></div>
              <div class="muted small">Already here: {describe(x.coll, x.match)} <WhoPill x={x.match} force /></div>
            </div>
            <div class="dupe-btns">
              <button type="button" class={`dupe-yes ${pick[x.id] === true ? 'on' : ''}`} aria-label="Keep both" onClick={() => set(x.id, true)}>✓</button>
              <button type="button" class={`dupe-no ${pick[x.id] === false ? 'on' : ''}`} aria-label="Skip, it's a repeat" onClick={() => set(x.id, false)}>✕</button>
            </div>
          </div>
        ))}
      </div>
      <Btn class="full" disabled={left > 0} onClick={() => onDone(items.filter((x) => pick[x.id] === false).map((x) => x.id))}>{left ? `${left} left to choose` : 'Finish merging'}</Btn>
    </div>
  );
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

function Incoming({ info, close }) {
  const [mode, setMode] = useState(info.firstTime && info.hasLocal ? 'both' : info.firstTime ? 'theirs' : 'merge');
  const [review, setReview] = useState(null);
  const who = info.who || (info.backup ? 'the backup' : 'your partner');
  if (info.own) {
    return (
      <div class="form">
        <p>This is the update <b>this phone</b> made {when(info.at)}. Send it to your partner's phone and open it there instead.</p>
        <Btn class="full" onClick={close}>OK</Btn>
      </div>
    );
  }
  const finish = (skip) => {
    const n = applySwap(info, mode, new Set(skip));
    haptic('success');
    close();
    const sk = skip.length ? ` · ${skip.length} repeat${skip.length === 1 ? '' : 's'} skipped` : '';
    toast(n ? `✨ Merged ${n} ${info.backup ? 'entr' : 'update'}${n === 1 ? (info.backup ? 'y' : '') : (info.backup ? 'ies' : 's')} from ${who}${sk}` : `Already up to date ✨${sk}`, 'ok', info.backup ? undefined : { label: 'Send mine back', run: sendUpdates });
  };
  const merge = () => {
    const d = swapDupes(info, mode);
    if (d.maybe.length) { setReview(d); return; }
    finish(d.exact);
  };
  if (review) return <DupeReview items={review.maybe} who={who} exactCount={review.exact.length} onDone={(skip) => finish([...review.exact, ...skip])} />;
  const names = info.kids.map((k) => k.name || 'Baby').join(' & ');
  return (
    <div class="form">
      <div class="swap-hero glass">
        <span>📥</span>
        <div>
          <b>{info.backup ? 'From a backup file' : `From ${info.who ? `${info.who}'s phone` : 'your partner\'s phone'}`}</b>
          <div class="muted small">Made {when(info.at)} · {names}</div>
        </div>
      </div>
      {info.firstTime ? (
        <>
          <p class="muted small">First swap with this phone. {info.hasLocal ? 'This phone already has its own logs – what should happen to them?' : ''}</p>
          {info.hasLocal && <Segmented small options={[{ value: 'both', label: 'Keep both' }, { value: 'theirs', label: `Use ${info.who ? `${info.who}'s` : 'theirs'}` }]} value={mode} onChange={setMode} />}
          <p class="muted small">{mode === 'theirs'
            ? `This phone switches to ${names}'s logs from ${who}. Anything only on this phone is replaced.`
            : 'Adds their children and logs alongside this phone\'s. If you each added the same baby separately you\'ll see them twice – next time, start one phone with "Use theirs".'}</p>
        </>
      ) : (
        info.newer
          ? <p class="swap-count"><b>{info.newer}</b> new or changed {info.newer === 1 ? 'entry' : 'entries'} to bring in. Where you both changed the same thing, the most recent edit wins.</p>
          : <p class="swap-count">✅ This phone already has everything in this file.</p>
      )}
      <Btn class="full" onClick={merge}>{info.firstTime ? (mode === 'theirs' ? 'Use their logs' : 'Merge') : info.newer ? 'Merge' : 'Done'}</Btn>
    </div>
  );
}

/** The swap section shown in More → Family sharing. */
export function SwapSection() {
  const m = swapInfo();
  const partner = Object.values(m.partners || {}).sort((a, b) => b.at - a.at)[0];
  return (
    <div class="swap-box glass">
      <div class="swap-head"><span>📲</span><div><b>Swap by file</b><div class="muted small">No internet account needed. Send your updates by Quick Share, WhatsApp or email – your partner taps the file and it merges in.</div></div></div>
      <div class="row gap">
        <Btn class="grow" onClick={sendUpdates}>Send my updates</Btn>
        <Btn class="grow" kind="secondary" onClick={pickUpdateFile}>Open a file</Btn>
      </div>
      {(m.sentAt || partner) && (
        <div class="muted small swap-last">
          {m.sentAt && <span>Last sent {when(m.sentAt)}</span>}
          {partner && <span>Last merged from {partner.who || 'partner'} {when(partner.at)}</span>}
        </div>
      )}
    </div>
  );
}
