# Play Store release checklist

The store app (`app.eyebaby.tracker.store`, the `store` flavour) is the one for Google Play.

## Build
- Target SDK: **37** (`android/variables.gradle`). Google Play needs 35+ now and 36+ from August 2026, so 37 is ahead of the requirement.
- `npm run build` makes two web bundles:
  - `dist` → the personal app.
  - `dist-store` (`vite build --mode store`) → the store app, with **no Firebase code in it**.
- `node scripts/flavor-assets.mjs` (after `npx cap sync android`) gives each app its own bundle.
- CI fails if Firebase or analytics code ever shows up in the store APK.
- In a release build the "Preview only: unlock Pro without paying" button is hidden, and any test unlock is cleared.

## Apps and icons
- **EveryCoo**: the Play Store app (`app.eyebaby.tracker.store`), sage icon.
- **EveryCoo OG**: our own sideloaded app (`app.eyebaby.tracker`), golden icon, everything unlocked, self-updates from GitHub.
- Icons are made from `branding/logo-source.jpg` by `python3 scripts/make-icons.py`. The script:
  - lifts the dove off as clean line art;
  - redraws the circle crisply;
  - writes every launcher size, the themed (Android 13+) icon, the splash screen, the web icon and the in-app logo.
- **Play listing icon:** `branding/play-store-icon-512.png` (512 × 512, no transparency).

## Upload key and signed bundle (one-off setup)
This repo is public, so the key never leaves GitHub unencrypted.
1. Add a repository secret **`KEY_EXPORT_PASSWORD`**: any long password you'll remember. Find it under Settings → Secrets and variables → Actions → New repository secret.
2. Go to Actions → **Make Play upload key** → **Run workflow**.
3. Download the **everycoo-upload-key** artifact within a day. Open the `.7z` with `KEY_EXPORT_PASSWORD` using 7-Zip, Keka or The Unarchiver.
4. `SECRETS.txt` inside lists four values. Add each as a repository secret: `UPLOAD_KEYSTORE_B64`, `UPLOAD_KEYSTORE_PASSWORD`, `UPLOAD_KEY_ALIAS`, `UPLOAD_KEY_PASSWORD`.
5. Keep the `.7z` somewhere safe, such as a password manager or a private drive. You can then delete the `KEY_EXPORT_PASSWORD` secret.
6. From then on, every CI build also makes **`everycoo-play.aab`**, signed with the upload key. It's on the `latest-dev` / `latest-main` release. Upload that to Play Console.
7. When you first upload, keep **Play App Signing** on (Google manages the app signing key). If the upload key is ever lost, use Play Console → App signing → Request upload key reset.
8. **Drive sign-in:** add an Android OAuth client with Play's **app signing** SHA-1. See `docs/GOOGLE_DRIVE_SETUP.md`, step 4.

Every upload needs a higher `versionCode` (`android/app/build.gradle`). Each release bumps it.

## EveryCoo Pro (Play Billing 8)
- In Play Console → Monetize → Products → In-app products, create **`pro_lifetime`**: one-time, £9.99, active.
- The app reads the price from Play, so other currencies show correctly.
- When a purchase completes, the app acknowledges it. Unacknowledged purchases are refunded by Play after 3 days.
- Play is the only record of a purchase; there's no server.
- The app asks Play who owns Pro:
  - on launch;
  - whenever it comes back to the front;
  - on **Restore purchase**, which is in the Pro sheet and in Settings → EveryCoo Pro.
- Refunded purchases lose Pro the next time Play answers. Being offline never removes Pro.
- **Promo codes:** create them in Play Console → Monetize → Promo codes, for `pro_lifetime`.
  - Users redeem from the Pro sheet: **Redeem a promo code** opens play.google.com/redeem.
  - They can also redeem inside the Play purchase sheet, or in the Play Store app.
  - Pro unlocks when they come back to EveryCoo.
- **Testing:** add your Google account under Settings → License testing. Install the app from an internal testing track; billing doesn't work in a sideloaded debug APK.

## Data safety, privacy policy and Play Console forms
- Privacy policy: `docs/privacy/index.html`, live at https://samuelgarnett0.github.io/EveryCoo/privacy/ once GitHub Pages is on (Settings → Pages → Deploy from a branch → `main` / `/docs`). It's linked in the app under Settings → Privacy policy.
- Every Play Console answer, ready to paste: `docs/PLAY_CONSOLE_ANSWERS.md`.
- The store app never asks to install other apps: `android/app/src/store/AndroidManifest.xml` removes `REQUEST_INSTALL_PACKAGES`, which only the personal app's self-updater needs.
- `android.permission.DUMP` in the merged manifest is not a request. It's the lock AndroidX's ProfileInstaller puts on its own receiver.
- Versions: the store app is `1.0.0` on Play; inside the app it still says alpha.

What the store app sends off the phone:
- **No** analytics, crash reporting, ads or Firebase. Live family sync is not in the store app.
- **Invite thank-you tokens** are checked on the phone using Android key attestation. Nothing is sent to us.
- **Google Drive sharing** (optional, started by the user) goes to the user's own Drive, with the `drive.file` permission.
- **Partner file swap** and **sharing** happen through Android's share sheet, when the user chooses.
- **Book search** sends the typed search to Open Library; **food picture search** sends the food name to Iconify.
- **Purchases** are handled by Google Play Billing.

## Store listing
- Contact email: EveryCoo.app@gmail.com. This is also the address for Settings → Send feedback.
- In-app disclaimer (Settings): "EveryCoo is a personal tracker only – it isn't medical advice…"
