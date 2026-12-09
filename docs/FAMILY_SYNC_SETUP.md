# Setting up family sharing (about 5 minutes)

everycoo's family sharing uses a free Firebase project (Google) to pass logs between phones.
You create it once; it's yours, and nobody else's data goes in it.

## 1. Create the project
1. Go to <https://console.firebase.google.com> and sign in with a Google account.
2. **Create a project** → name it `everycoo` → you can turn **Google Analytics off** → **Create project**.

## 2. Turn on anonymous sign-in
1. Left menu → **Build → Authentication** → **Get started**.
2. **Sign-in method** tab → **Anonymous** → **Enable** → **Save**.
   (Phones sign in invisibly – nobody needs an account or password.)

## 3. Create the database
1. Left menu → **Build → Firestore Database** → **Create database**.
2. If it asks for an edition, pick **Standard**. Leave the database ID as `(default)`.
3. Location: pick **europe-west2 (London)** to keep data in the UK (can't be changed later).
4. Start in **production mode** → **Create**.
5. Open the **Rules** tab, replace everything with the contents of [`firestore.rules`](../firestore.rules) from this repo, and **Publish**.

## 4. Get the web config
1. Click the ⚙️ next to *Project Overview* → **Project settings**.
2. Under **Your apps**, click the **</>** (Web) icon → nickname `everycoo` → **Register app** (no hosting needed).
3. Copy the `firebaseConfig = { … }` block it shows (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId).

Send that block over and it goes into `src/lib/firebaseConfig.js`. Those values identify the project
and aren't secret; access is controlled by the rules from step 3.

## 5. Link the phones (after the new APK is installed on both)
1. Phone 1: **More → Family sharing → Start sharing**. It makes a family code like `COO-AB3D-7KQ2-XY9P` and offers to send it.
2. Phone 2: **More → Family sharing → I have a family code**, enter the code, then choose:
   - **Use the family's**: this phone switches to the shared logs (best if it's a fresh install).
   - **Add mine too**: anything already logged on this phone is merged in.
3. From then on, logs, medicines and occasions appear on both phones within a second or two. Settings, layout and theme stay per phone.

Treat the code like a key: anyone with it can see and add to your logs. Don't post it publicly.

## Costs
The free Spark plan covers a family easily: 50,000 reads and 20,000 writes a day, and 1 GB of storage.
A busy day of logging is a few hundred writes.
