// Writes version.json next to the APK so installed apps can see there's an update and what's new.
// Usage: node scripts/version-json.mjs <release-tag>
import fs from 'node:fs';
import { CHANGELOG, VERSION } from '../src/lib/changelog.js';

const tag = process.argv[2] || 'latest-dev';
const repo = process.env.GITHUB_REPOSITORY || 'samuelgarnett0/EyeBaby';
const gradle = fs.readFileSync(new URL('../android/app/build.gradle', import.meta.url), 'utf8');
const versionCode = +gradle.match(/versionCode\s+(\d+)/)[1];
const out = {
  versionCode,
  versionName: VERSION,
  built: new Date().toISOString(),
  apk: `https://github.com/${repo}/releases/download/${tag}/everycoo.apk`,
  notes: CHANGELOG.slice(0, 15).map(({ v, date, title, items }) => ({ v, date, title, items })),
};
fs.writeFileSync('version.json', JSON.stringify(out, null, 1));
console.log(`version.json: ${VERSION} (${versionCode})`);
