# Play Store release checklist

The store app (`app.eyebaby.tracker.store`, the `store` flavour) is the one for Google Play.

## Build
- Target SDK: **37** (`android/variables.gradle`). Google Play needs 35+ now and 36+ from August 2026, so 37 is ahead of the requirement.
- `npm run build` makes two web bundles:
  - `dist` → the personal app.
  - `dist-store` (`vite build --mode store`) → the store app, with **no Firebase code in it**.
- `node scripts/flavor-assets.mjs` (after `npx cap sync android`) gives each app its own bundle.
- CI fails if Firebase or analytics code ever shows up in the store APK.
- For Play you need a signed **release** bundle: `./gradlew bundleStoreRelease`, signed with your upload key. CI only builds debug APKs. In a release build the "Preview only: unlock Pro without paying" button is hidden, and any test unlock is cleared.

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

## Data safety form: "No data collected / No data shared"
What the store app does:
- **No** analytics, crash reporting, ads or Firebase. Live family sync is not in the store app.
- **Invite thank-you tokens** are checked on the phone using Android key attestation. Nothing is sent to us; the store app keeps no online register.
- **Google Drive backup** (optional, started by the user) goes to the user's own Drive. We can't access it.
- **Partner file swap** and **sharing** happen through Android's share sheet, when the user chooses.
- **Book search** sends the typed search to Open Library when the user searches. Nothing is stored.
- **Purchases** are handled by Google Play Billing.

## Store listing
- Contact email: EveryCoo.app@gmail.com. This is also the address for Settings → Send feedback.
- In-app disclaimer (Settings): "EveryCoo is a personal tracker only – it isn't medical advice…"
