// Family sharing: link phones so both parents see and log the same children.
import { useEffect, useState } from 'preact/hooks';
import { getState } from '../lib/store.js';
import { syncAvailable, onSyncStatus, startSync, stopSync, newFamilyCode, normaliseCode } from '../lib/sync.js';
import { shareText, haptic } from '../lib/native.js';
import { fmtTime } from '../lib/format.js';
import { Btn, Field, Segmented, SectionTitle, openSheet, toast, confirmDelete } from '../ui/kit.jsx';
import { SwapSection } from './Swap.jsx';
import { DriveSection } from './DriveShare.jsx';

export function openFamily() {
  openSheet(({ close }) => <Family close={close} />, { title: 'Family sharing' });
}

function useSync() {
  const [st, setSt] = useState(null);
  useEffect(() => onSyncStatus(setSt), []);
  return st || { state: 'off' };
}

const LABEL = { connecting: 'Connecting…', syncing: 'Syncing…', synced: 'Up to date', offline: 'Offline – changes will sync when you are back online', error: 'Having trouble syncing' };

function Family({ close }) {
  const st = useSync();
  const [mode, setMode] = useState('home');
  const [code, setCode] = useState('');
  const [joinAs, setJoinAs] = useState('fresh');
  const [busy, setBusy] = useState(false);

  if (!syncAvailable()) {
    return (
      <div class="form">
        <div class="family-hero glass"><span>👨‍👩‍👧</span><div><b>Share with your partner</b><div class="muted small">Keep both phones showing the same children, logs and medicines – live through your own Google Drive, or by swapping a file. Nothing goes through an EveryCoo server.</div></div></div>
        <SectionTitle>Live sharing <span class="muted small">through your Google Drive</span></SectionTitle>
        <DriveSection />
        <SectionTitle>Swap by file <span class="muted small">no account needed</span></SectionTitle>
        <SwapSection />
      </div>
    );
  }

  const create = async () => {
    setBusy(true);
    try { await startSync(newFamilyCode(), 'create'); haptic('success'); toast('Family created – share the code with your partner'); }
    catch (e) { toast(e.message || 'Could not connect', 'warn'); }
    setBusy(false);
  };
  const join = async () => {
    const c = normaliseCode(code);
    if (!c) { toast('That doesn\'t look like a family code', 'warn'); return; }
    setBusy(true);
    try { await startSync(c, joinAs); haptic('success'); toast('Joined – your family\'s data is coming in ✨'); setMode('home'); }
    catch (e) { toast(e.message || 'Could not join', 'warn'); }
    setBusy(false);
  };
  const share = async () => {
    const r = await shareText(`Join our baby tracker on EveryCoo 🕊️\nOpen More → Family sharing → "I have a family code", and enter:\n${st.code}`, 'EveryCoo family code');
    if (r === 'copied') toast('Code copied');
  };

  if (st.code) {
    return (
      <div class="form">
        <div class={`family-status ${st.state}`}>
          <span class="dot" />
          <div><b>{LABEL[st.state] || 'Connected'}</b>{st.last && st.state === 'synced' && <div class="muted small">Last synced {fmtTime(st.last)}</div>}{st.error && <div class="muted small">{st.error}</div>}</div>
        </div>
        <Field label="Your family code" hint="Anyone with this code can see and add to your family's logs, so only share it with people you trust.">
          <div class="family-code">{st.code}</div>
        </Field>
        <Btn class="full" onClick={share}>Send the code to your partner</Btn>
        <p class="muted small">Shared: children, every log, medicines and your lists. Kept on each phone: look & feel, your name and check-ins, home buttons and the bottom bar.</p>
        <SwapSection />
        <Btn kind="ghost" class="full" onClick={() => confirmDelete('Stop sharing on this phone? Everything logged so far stays here, it just stops syncing.', () => { stopSync(); toast('Stopped sharing on this phone'); }, 'Stop sharing')}>Stop sharing on this phone</Btn>
      </div>
    );
  }

  if (mode === 'join') {
    return (
      <div class="form">
        <Field label="Family code" hint="Your partner finds it on their phone under More → Family sharing.">
          <input class="input family-input" value={code} onInput={(e) => setCode(e.currentTarget.value.toUpperCase())} placeholder="COO-XXXX-XXXX-XXXX" autocapitalize="characters" autocomplete="off" />
        </Field>
        <Field label="What about what's already on this phone?">
          <Segmented small options={[{ value: 'fresh', label: 'Use the family\'s' }, { value: 'merge', label: 'Add mine too' }]} value={joinAs} onChange={setJoinAs} />
        </Field>
        <p class="muted small">{joinAs === 'fresh'
          ? 'Best if your partner has been doing the logging: this phone switches to the family\'s children and logs.'
          : 'Keeps this phone\'s children and logs and adds them to the family. If you both added the same baby separately, you\'ll see them twice.'}</p>
        <Btn class="full" disabled={busy} onClick={join}>{busy ? 'Joining…' : 'Join family'}</Btn>
        <Btn kind="ghost" class="full" onClick={() => setMode('home')}>Back</Btn>
      </div>
    );
  }

  return (
    <div class="form">
      <div class="family-hero glass"><span>👨‍👩‍👧</span><div><b>Share with your partner</b><div class="muted small">Ways to keep both phones showing the same children, logs and medicines.</div></div></div>
      <SectionTitle>Google Drive <span class="muted small">live, kept in your own Drive</span></SectionTitle>
      <DriveSection />
      <SwapSection />
      <SectionTitle>Live sharing <span class="muted small">online, automatic</span></SectionTitle>
      <Btn class="full" disabled={busy} onClick={create}>{busy ? 'Setting up…' : `Start sharing ${getState().baby.name ? `${getState().baby.name}'s` : 'your'} logs`}</Btn>
      <p class="muted small center">Do this on the phone that has the logs so far.</p>
      <Btn kind="secondary" class="full" onClick={() => setMode('join')}>I have a family code</Btn>
    </div>
  );
}
