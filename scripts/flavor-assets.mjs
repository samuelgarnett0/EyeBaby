// After `npx cap sync android`: give each Android app its own web bundle.
//   personal ← dist        (vite build: live sync, self-updater)
//   store    ← dist-store  (vite build --mode store: no Firebase code at all, Play Billing)
// Capacitor copies dist into src/main/assets/public; we move it into the personal flavour so the
// store APK doesn't carry the personal bundle's files.
import { cpSync, rmSync, existsSync, renameSync, mkdirSync } from 'node:fs';

const app = 'android/app/src';
const main = `${app}/main/assets/public`;
if (!existsSync('dist-store/index.html')) { console.error('dist-store missing: run `npm run build` first'); process.exit(1); }
for (const f of ['personal', 'store']) { rmSync(`${app}/${f}/assets/public`, { recursive: true, force: true }); mkdirSync(`${app}/${f}/assets`, { recursive: true }); }
if (existsSync(main)) renameSync(main, `${app}/personal/assets/public`);
else if (!existsSync(`${app}/personal/assets/public`)) { console.error(`${main} missing: run \`npx cap sync android\` first`); process.exit(1); }
cpSync('dist-store', `${app}/store/assets/public`, { recursive: true });
console.log('web assets: personal ← dist, store ← dist-store');
