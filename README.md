<p align="center"><img src="branding/play-store-icon-512.png" width="128" alt="EveryCoo logo"></p>

<h1 align="center">EveryCoo</h1>
<p align="center"><b>A calm, private baby tracker for Android</b><br>Feeds, sleep, nappies, medicines, growth and bedtime stories, all in one gentle app.</p>

<p align="center">
  <a href="https://samuelgarnett0.github.io/EveryCoo/">Website</a> ·
  <a href="https://samuelgarnett0.github.io/EveryCoo/privacy/">Privacy policy</a> ·
  <a href="CHANGELOG.md">What's new</a> ·
  <a href="FEATURES.md">All features</a>
</p>

---

EveryCoo is made for tired parents: log a feed, nappy or nap in one tap, with one hand, at 3am. It learns your baby's own rhythm and shows what's usual and what's likely next.

**Private by design.** Everything you log stays on your phone. No account, no adverts, no analytics and no EveryCoo server. Sharing with a partner goes through your own Google Drive, or a file you send yourself.

## Highlights

- **Feeding**: breastfeeding timer with sides, bottles (formula, breast milk, mixed), pumping and solids, with next-feed estimates
- **Sleep**: night sleep and naps, wake windows, sleep sounds that keep playing with the screen off, and a soft night screen
- **Nappies**: wet, dirty, colours and gentle prompts when something looks unusual
- **Health**: medicines with dose timers and reminders, temperatures, illness, appointments and NHS vaccinations
- **Growth and development**: weight, length, head size, milestones and key moments with photos
- **Today at a glance**: a colour-coded day strip, what's usual by now, and cards you can move and resize
- **Bedtime books**: illustrated picture books that open like a real book on tablets and foldables, and you can record yourself reading them
- **Widgets, dark mode, tablets and foldables**, plus import from other baby-tracker apps (CSV)
- **EveryCoo Pro**: a one-time purchase (no subscription) for extra children, insights, PDF reports for your GP and more

> EveryCoo is a personal tracker, not medical advice. If you're worried about your baby, contact your GP, health visitor or NHS 111. In an emergency, call 999.

## Get it

- **Google Play**: coming soon.
- **Latest test build**: `everycoo.apk` on the [latest-dev release](https://github.com/samuelgarnett0/EveryCoo/releases/tag/latest-dev).

## Docs

- [Play Store release checklist](docs/PLAY_STORE_RELEASE.md) and [Play Console answers](docs/PLAY_CONSOLE_ANSWERS.md)
- [Google Drive setup](docs/GOOGLE_DRIVE_SETUP.md) · [Family sync setup](docs/FAMILY_SYNC_SETUP.md)

## How the estimates work

All estimates come from the **last 7 days** of logs. Averages are divided by the number of days you've actually been logging, so two days of use isn't diluted across a week.

- **Feed intervals**: every gap between two milk feeds is stored together with the time of day it started. The expected gap at any time of day comes from a Gaussian kernel-weighted average (σ ≈ 100 min on a circular 24h clock), and recent days count more (×0.85 per day back). Starting from the last feed, the app adds the expected gap again and again to build the next 24h.
- **Amounts and durations**: the same time-of-day kernel is applied to bottle amounts and breastfeeding durations. The ± value is the weighted standard deviation.
- **Bedtime and wake time** use a circular mean, so 23:30 and 00:30 average to midnight rather than midday.
- **Pump plan**: a circular k-means finds your usual pumping times, and the kernel estimates the output at each time.
- **Wake windows**: the median of your baby's own wake windows, with the age-based table as a fallback.

## Updates

The Android app updates itself. Each CI build publishes `everycoo.apk` and `version.json` (version code, name and recent changelog) to the `latest-dev` release. When the app opens it checks `version.json`. If the version code is higher, it shows what's new and can download the APK and open Android's installer (the `Updater` plugin). Bump `versionCode` in `android/app/build.gradle` for a build to count as an update.

## Build

```bash
npm install
npm run dev            # browser preview
npm run build && npx cap sync android   # needs Node 24+
cd android && ./gradlew assembleDebug   # needs Android SDK (platform 37) + JDK 21
```

The APK is signed with a committed sideload key (`android/app/eyebaby.keystore`), so new builds install over the old one. Every push runs GitHub Actions (`.github/workflows/android.yml`), which builds `everycoo.apk`. The APK is attached to a `latest-*` release so you can download it straight onto a phone.

> EveryCoo is a tracker, not medical advice. Always follow medicine labels and professional guidance.
