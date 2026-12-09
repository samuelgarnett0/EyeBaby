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
2. Location: pick **europe-west2 (London)** to keep data in the UK (can't be changed later).
3. Start in **production mode** → **Create**.
4. Open the **Rules** tab, replace everything with the contents of [`firestore.rules`](../firestore.rules) from this repo, and **Publish**.

## 4. Get the web config
1. Click the ⚙️ next to *Project Overview* → **Project settings**.
2. Under **Your apps**, click the **</>** (Web) icon → nickname `everycoo` → **Register app** (no hosting needed).
3. Copy the `firebaseConfig = { … }` block it shows (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId).

Send that block over and it goes into `src/lib/firebaseConfig.js`. Those values identify the project
and aren't secret; access is controlled by the rules from step 3.

## Costs
The free Spark plan covers a family easily: 50,000 reads and 20,000 writes a day, and 1 GB of storage.
A busy day of logging is a few hundred writes.
