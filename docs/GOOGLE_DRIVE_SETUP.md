# Setting up Google Drive sharing (one-off, about 15 minutes, free)

EveryCoo's live sharing keeps each family's logs in **their own Google Drive**. There's no server of yours and no data passes through you. Google only needs to know the app is allowed to ask for Drive access, so these steps are done once by you, the developer.

Until this is done, tapping "Start sharing" in the app says *"Google sign-in isn't set up for this version of the app yet."*

## 1. Create a Google Cloud project
1. Go to https://console.cloud.google.com and sign in with the Google account you'll publish with.
2. Use the project picker at the top → **New project** → name it `EveryCoo` → **Create**.

## 2. Turn on the Drive API
**APIs & Services → Library** → search **Google Drive API** → **Enable**.

## 3. Consent screen (what users see when they sign in)
Go to **Google Auth Platform**. It may be called **OAuth consent screen**.
- **Branding:**
  - App name: `EveryCoo`
  - Support email: yours
  - Logo: optional
  - Developer contact: yours
- **Audience:** External.
  - While testing, add your Gmail and your partner's Gmail under **Test users**.
  - Testing mode allows up to 100 test users.
- **Data access:** **Add or remove scopes** → tick `.../auth/drive.file` ("See, edit, create and delete only the specific Google Drive files you use with this app").
  - It's a *non-sensitive* scope, so **no security assessment is needed**.

Before the Play Store launch:
1. Go to **Audience → Publish app**.
2. Google does a quick brand check. You need:
   - a home page;
   - a privacy policy URL;
   - the domain verified in Search Console.

## 4. Android OAuth clients (no keys go in the app)
Go to **Clients → Create client → Android**. Create one client for each app:

| Name | Package name | SHA-1 |
|---|---|---|
| EveryCoo OG (personal build) | `app.eyebaby.tracker` | `E7:58:E8:65:8E:2B:EC:75:DD:F2:5D:D9:71:46:F2:9D:8E:FF:73:CC` |
| EveryCoo store preview (sideloaded, debug-signed) | `app.eyebaby.tracker.store` | `E7:58:E8:65:8E:2B:EC:75:DD:F2:5D:D9:71:46:F2:9D:8E:FF:73:CC` |
| EveryCoo (Play Store) | `app.eyebaby.tracker.store` | the **App signing key certificate** SHA-1 (Google re-signs Play downloads with its own key, so this differs from the upload key) from Play Console → your app → **Test and release → Setup → App signing** |

Google matches the app by package name + signing certificate. Nothing has to be copied into the code.

## 5. Try it
1. Phone 1: **More → Family sharing → Google Drive → Start sharing**. Pick your Google account, allow access, then type your partner's Gmail and tap **Share**.
2. Phone 2: **More → Family sharing → Google Drive → Join my partner's family**. Sign in with that Gmail, then tap **Join …'s family**.
3. Log something on one phone. It shows on the other within about a minute, or straight away with **Sync now**.

## Costs and limits
- The Drive API is free. Each family's data uses their own Drive storage: a few hundred KB.
- While the app is open, a phone checks about once a minute. It also syncs shortly after you log something and when the app opens.
- The project's default quota is far above what's needed early on. If EveryCoo gets very big, Google Cloud console → **APIs & Services → Google Drive API → Quotas** lets you request more, at no charge.

## If something doesn't work
- **"isn't set up for this version"** (error 10): the package name or SHA-1 in step 4 doesn't match the installed app.
- **Phone 2 can't find the family:** check phone 1 shared the folder with the exact Google account phone 2 signed in with. Phone 2 can also paste the `EVERYCOO:…` code from the message phone 1 sends.
