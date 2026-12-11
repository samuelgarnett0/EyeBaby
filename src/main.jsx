import { render } from 'preact';
import { App } from './app.jsx';
import './styles.css';
import { installGlide } from './ui/glide.js';

installGlide();
// pick up family sharing if this phone is linked (loads Firebase only then)
import('./lib/sync.js').then((m) => m.resumeSync());
// swap-by-file: track edits so a partner's update file can be merged entry by entry
import('./lib/swap.js').then((m) => m.startSwapTracking());
import('./screens/Swap.jsx').then((m) => m.initSwapInbox());

// school & nursery: night-before and morning reminders
import('./lib/school.js').then((m) => m.startSchoolReminders());
import('./lib/drive.js').then((m) => m.startDriveSync());
// medicine reminders follow every dose, including a partner's synced ones
import('./lib/medReminders.js').then((m) => m.startMedReminders());
import('./lib/nappyAlerts.js').then((m) => m.startNappyAlerts());
import('./lib/billing.js').then((m) => m.startBilling());

// installed from a friend's invite link: pick their code up by itself
setTimeout(() => import('./lib/invites.js').then(async (m) => {
  const code = await m.checkInstallReferrer();
  if (code) import('./ui/kit.jsx').then((k) => k.toast("💛 You joined with a friend's invite – the Friendship glow is yours", 'ok', { label: 'Thank them', run: () => import('./screens/Invite.jsx').then((i) => i.openInvite()) }));
}), 4000);

render(<App />, document.getElementById('app'));
