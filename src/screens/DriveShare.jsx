// Family sharing → Google Drive: live sharing kept in the family's own Drive.
import { useEffect, useState } from 'preact/hooks';
import { getState } from '../lib/store.js';
import { onDriveStatus, driveInfo, createFamilyDrive, findFamilies, joinFamilyDrive, parseFamilyCode, invitePartner, familyMembers, removeMember, leaveFamilyDrive, syncNow } from '../lib/drive.js';
import { shareText, haptic } from '../lib/native.js';
import { ago } from '../lib/format.js';
import { Btn, Field, Segmented, SectionTitle, toast, confirmDelete } from '../ui/kit.jsx';

const LABEL = { idle: 'Connected', syncing: 'Syncing…', synced: 'Up to date', offline: 'Offline – changes sync when you\'re back online', error: 'Having trouble syncing', signin: 'Sign in to Google again' };

function useDrive() {
  const [st, setSt] = useState(null);
  useEffect(() => onDriveStatus(setSt), []);
  return st || { state: 'off' };
}

export function DriveSection() {
  const st = useDrive();
  const info = driveInfo();
  const [step, setStep] = useState('home');   // home | join
  const [busy, setBusy] = useState('');
  const [found, setFound] = useState(null);
  const [code, setCode] = useState('');
  const [how, setHow] = useState('fresh');
  const [email, setEmail] = useState('');
  const [members, setMembers] = useState(null);
  const run = async (key, fn) => { if (busy) return; setBusy(key); try { await fn(); } catch (e) { toast(e.message || 'Something went wrong', 'warn'); } setBusy(''); };
  const loadMembers = () => familyMembers().then(setMembers);
  useEffect(() => { if (info.folder) loadMembers(); }, [info.folder]);

  if (info.folder) {
    const others = (members || []).filter((m) => m.email && m.email !== info.email);
    const share = async () => {
      const r = await shareText(`I've shared our EveryCoo family with your Google account 🕊️\nIn EveryCoo: More → Family sharing → Google Drive → Join, and sign in with the account I shared it with.\nIf it doesn't appear, paste this code: EVERYCOO:${info.folder}`, 'EveryCoo family');
      if (r === 'copied') toast('Copied');
    };
    return (
      <div class="drive-box glass">
        <div class={`family-status ${st.state === 'synced' || st.state === 'idle' ? 'synced' : st.state}`}>
          <span class="dot" />
          <div><b>{LABEL[st.state] || 'Connected'}</b>
            <div class="muted small">{info.email ? `${info.owner ? 'In' : 'Shared with'} ${info.email}` : 'Google Drive'}{st.last ? ` · synced ${ago(st.last)}` : ''}</div>
            {st.error && st.state !== 'synced' && <div class="muted small">{st.error}</div>}
          </div>
        </div>
        <Btn kind="secondary" class="full" disabled={!!busy} onClick={() => run('sync', async () => { const n = await syncNow({ interactive: true }); toast(n ? `Synced – ${n} update${n === 1 ? '' : 's'} from your partner` : 'Up to date', 'ok'); })}>{busy === 'sync' ? 'Syncing…' : '🔄 Sync now'}</Btn>
        {info.owner && (
          <>
            <SectionTitle>Shared with</SectionTitle>
            {members === null ? <p class="muted small">Checking…</p> : others.length ? others.map((m) => (
              <div class="dock-row" key={m.id}><span class="row-ico">👤</span><span class="grow"><b>{m.name || m.email}</b>{m.name && <div class="muted small">{m.email}</div>}</span>
                <button type="button" class="mini-btn" aria-label="Stop sharing with them" onClick={() => confirmDelete(`Stop sharing with ${m.name || m.email}? Their phone keeps what it has but stops getting updates.`, () => run('rm', async () => { await removeMember(m.id); await loadMembers(); toast('Removed'); }), 'Remove')}>✕</button></div>
            )) : <p class="muted small">Nobody yet. Add your partner's Google account (usually their Gmail address):</p>}
            <div class="row gap">
              <input class="input grow" type="email" value={email} placeholder="partner@gmail.com" onInput={(e) => setEmail(e.currentTarget.value)} />
              <Btn disabled={!!busy || !/.+@.+\..+/.test(email)} onClick={() => run('inv', async () => { await invitePartner(email); haptic('success'); setEmail(''); await loadMembers(); toast('Shared – Google has emailed them too'); share(); })}>{busy === 'inv' ? '…' : 'Share'}</Btn>
            </div>
            {others.length > 0 && <button type="button" class="link small" onClick={share}>Send them the joining steps again</button>}
          </>
        )}
        <p class="muted small">Your logs are kept in {info.owner ? 'your' : 'your family\'s'} Google Drive, in a folder called "EveryCoo family". EveryCoo can only see files it made there – nothing else in your Drive – and no one else ever gets a copy.</p>
        <Btn kind="ghost" class="full" onClick={() => confirmDelete('Stop Google Drive sharing on this phone? Everything logged so far stays here. Your partner keeps their copy.', () => run('leave', async () => { await leaveFamilyDrive(); toast('Stopped Google Drive sharing on this phone'); }), 'Stop sharing')}>Stop sharing on this phone</Btn>
      </div>
    );
  }

  if (step === 'join') {
    const join = (id) => run('join', async () => { const n = await joinFamilyDrive(id, how); haptic('success'); toast(n ? `Joined – ${n} entries came in ✨` : 'Joined ✨', 'ok'); setStep('home'); });
    return (
      <div class="drive-box glass">
        <Field label="What about what's already on this phone?">
          <Segmented small options={[{ value: 'fresh', label: 'Use the family\'s' }, { value: 'merge', label: 'Add mine too' }]} value={how} onChange={setHow} />
        </Field>
        <p class="muted small">{how === 'fresh' ? 'Best if your partner has been doing the logging: this phone switches to the family\'s children and logs.' : 'Keeps this phone\'s children and logs and adds them to the family.'}</p>
        {found === null && <Btn class="full" disabled={!!busy} onClick={() => run('find', async () => setFound(await findFamilies()))}>{busy === 'find' ? 'Looking…' : 'Sign in with Google & find our family'}</Btn>}
        {found && found.map((f) => <Btn key={f.id} class="full" disabled={!!busy} onClick={() => join(f.id)}>{busy === 'join' ? 'Joining…' : `Join ${f.owner}'s family`}</Btn>)}
        {found && !found.length && <p class="small">No shared family found for this Google account yet. Check your partner shared it with this account, or paste the code from their message:</p>}
        {found && (
          <div class="row gap">
            <input class="input grow" value={code} placeholder="EVERYCOO:…" onInput={(e) => setCode(e.currentTarget.value)} />
            <Btn kind="secondary" disabled={!!busy || !parseFamilyCode(code)} onClick={() => join(parseFamilyCode(code))}>Join</Btn>
          </div>
        )}
        <Btn kind="ghost" class="full" onClick={() => { setStep('home'); setFound(null); }}>Back</Btn>
      </div>
    );
  }

  const kid = getState().baby.name;
  return (
    <div class="drive-box glass">
      <div class="drive-head"><span class="drive-ico">☁️</span><div><b>Google Drive</b><div class="muted small">Live sharing kept in your own Google Drive. Changes appear on both phones within about a minute. Your data never touches an EveryCoo server.</div></div></div>
      <Btn class="full" disabled={!!busy} onClick={() => run('make', async () => { await createFamilyDrive(); haptic('success'); toast('Sharing started – now add your partner', 'ok'); })}>{busy === 'make' ? 'Setting up…' : `Start sharing ${kid ? `${kid}'s` : 'your'} logs`}</Btn>
      <p class="muted small center">Do this on the phone with the logs so far.</p>
      <Btn kind="secondary" class="full" onClick={() => setStep('join')}>Join my partner's family</Btn>
    </div>
  );
}
