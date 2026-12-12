# Play Console answers (copy and paste)

Answers for every form Play Console asks for before the first release of **EveryCoo** (`app.eyebaby.tracker.store`).
Text in a code box is ready to paste.

---

## 1. Create app
| Question | Answer |
|---|---|
| App name | `EveryCoo` |
| Default language | English (United Kingdom) – en-GB |
| App or game | App |
| Free or paid | Free (Pro is an in-app purchase) |
| Declarations | Tick both (Developer Program Policies, US export laws) |

---

## 2. Store listing (Grow → Store presence → Main store listing)

**App name** (max 30)
```
EveryCoo: Baby Tracker
```

**Short description** (max 80)
```
Calm, private baby tracker for feeds, sleep, nappies and meds. No ads.
```

**Full description** (max 4000)
```
EveryCoo is a gentle baby tracker made for tired parents. Log a feed, a nappy or a nap in a tap, with one hand, at 3am, then get back to the important stuff.

PRIVATE BY DESIGN
Everything you log stays on your phone. There's no account to make, no adverts and no analytics. If you want to share with a partner, EveryCoo uses your own Google Drive – we never see your data.

TRACK THE DAY
• Feeds: breast (with side timers), bottle, pumping and solids
• Sleep and naps, with a timer you can start from the home screen
• Nappies: wet, dirty, colours and gentle prompts if something looks unusual
• Medicines: doses, safe-gap timers and reminders
• Temperatures, illness, appointments and vaccinations
• Growth: weight, length and head size
• Milestones and key moments with photos

SEE THE PATTERNS
• Today at a glance: what's happened and what's usual by now
• Charts for the week and month
• A summary you can share with your GP or health visitor

MADE FOR REAL LIFE
• Home-screen widgets for one-tap logging
• Dark mode and a soft night screen
• Sleep sounds that keep playing with the screen off
• Bedtime picture books, and you can record yourself reading them
• Works on foldables and tablets, with books that open like a real book
• Share with a partner through your own Google Drive, or swap updates by file

EVERYCOO PRO (one-time purchase, no subscription)
More than one child, insights and centile charts, PDF reports for your GP, the big widget, every sleep sound and story book, extra trackers and your own look. Pay once, keep it forever.

EveryCoo is a personal tracker, not medical advice. If you're worried about your baby, contact your GP, health visitor or NHS 111. In an emergency, call 999.
```

| Field | Answer |
|---|---|
| App icon | `branding/play-store-icon-512.png` |
| Feature graphic | 1024 × 500 PNG/JPG (ask me to make one) |
| Phone screenshots | 2–8, from the app (ask me to make a set) |
| Tablet / foldable screenshots | Optional, but help on tablets (book spread looks great) |
| Category | **Parenting** |
| Tags | Parenting, Health & fitness, Productivity |
| Contact email | `EveryCoo.app@gmail.com` |
| Website | `https://samuelgarnett0.github.io/EveryCoo/` |

---

## 3. App content (Policy → App content)

### Privacy policy
```
https://samuelgarnett0.github.io/EveryCoo/privacy/
```

### App access
Choose **All functionality is available without any special access**.
(There's no login. Pro features need a purchase, which isn't counted as "restricted access". If a reviewer
asks for Pro, give them a promo code from Monetize → Promo codes.)

### Ads
**No, my app does not contain ads.**

### Content rating (IARC questionnaire)
| Question | Answer |
|---|---|
| Email | `EveryCoo.app@gmail.com` |
| Category | **All other app types** |
| Violence, fear, sexuality, language, drugs, gambling | No to every question |
| Does the app let users interact or exchange content with each other? | **No** (partner sharing goes through the user's own Google Drive or Android's share sheet, not through the app) |
| Does the app share the user's current physical location with other users? | No |
| Does the app allow users to purchase digital goods? | **Yes** |
| Does the app contain unrestricted web access? | No |
| Is it a web browser or search engine? | No |
| Expected rating | PEGI 3 / Everyone |

### Target audience and content
| Question | Answer |
|---|---|
| Target age groups | **18 and over** only |
| Could the app unintentionally appeal to children? | Choose **No**, and if asked to explain: |

```
EveryCoo is a baby tracker for parents and carers. It is used by adults to record their baby's feeds, sleep, nappies and medicines. The picture books and sleep sounds are read and played to a baby by their parent; children do not use the app on their own.
```

### News app
**No.**

### COVID-19 contact tracing and status apps
**My app is not a publicly available COVID-19 contact tracing or status app.**

### Data safety

**Recommended (cautious and honest):** declare the optional Google Drive sharing, because the app sends data off the phone
when the user turns it on. It goes to the user's own Drive, not to us, but Play counts anything sent off the device.

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** |
| Which account creation methods does your app support? | **My app does not allow users to create an account** |
| Can users request that their data is deleted? | **Yes** (they delete it from their own Drive and from the app) |
| Independent security review | No |

Data types to tick (and nothing else):

| Data type | Collected | Shared | Processed ephemerally? | Required or optional | Purpose |
|---|---|---|---|---|---|
| Health and fitness → **Health info** | Yes | No | No | **Optional** (users can choose) | App functionality |
| Personal info → **Name** (the child's name) | Yes | No | No | **Optional** | App functionality |
| App activity → **Other user-generated content** (notes) | Yes | No | No | **Optional** | App functionality |

Not collected: location, contacts, financial info (Play handles purchases), messages, photos and videos, audio
(voice recordings stay on the phone), files, calendar, app activity or browsing history, web history, device IDs,
crash logs, diagnostics.

*(If you'd rather declare "No data collected": that's defensible only if you treat backup to the user's own Drive as not
"collection". The cautious answer above can't get the app rejected; under-declaring can.)*

### Government apps
**No.**

### Financial features
**My app doesn't provide any financial features.**

### Health apps
Tick:
- **Medical → Medication and treatment management** (dose timers and reminders)
- **Health & fitness → Sleep management**
- **Health & fitness → Nutrition and weight management** (feeds, solids, growth)

Untick everything else (no clinical decision support, no diagnosis, not a medical device). The in-app disclaimer
and store description both say it's not medical advice.

### Health Connect
**No** (the app doesn't use Health Connect).

### Foreground service permissions
The app uses **Media playback** (sleep sounds keep playing when the screen is off).
- Task type: **Media playback**
- Description:
```
Sleep sounds: parents start white noise or a lullaby to help their baby sleep. The sound must keep playing with the screen off and the app in the background until the parent stops it or the sleep timer ends. A notification with a Stop button shows while it plays.
```
- Video link: record a 20–30 second screen recording: open Sleep → Sleep sounds → play → lock the phone → show the notification. Upload it to YouTube as **Unlisted** and paste the link.

### Exact alarms
No declaration needed: the app uses `SCHEDULE_EXACT_ALARM`, which users grant themselves. It doesn't use `USE_EXACT_ALARM`.

### Photo and video permissions
No declaration needed: the app uses Android's photo picker and doesn't ask for `READ_MEDIA_IMAGES` or `READ_MEDIA_VIDEO`.

### Advertising ID
**No** (the app doesn't use an advertising ID).

---

## 4. In-app product (Monetize → Products → In-app products)
| Field | Answer |
|---|---|
| Product ID | `pro_lifetime` (must match exactly) |
| Name | `EveryCoo Pro` |
| Description | `More than one child, insights, PDF reports, the big widget, all sleep sounds and stories, extra trackers and your own look. Pay once, keep it forever.` |
| Price | £9.99 (let Play convert other currencies) |
| Status | Active |

---

## 5. Releases

1. **Testing → Internal testing → Create new release.** Upload `everycoo-play.aab` from the `latest-dev` release.
   Keep **Play App Signing** on.
2. Release name: `1.0.1 (76)`. Release notes:
```
<en-GB>
The first Play Store release of EveryCoo: a calm, private baby tracker for feeds, sleep, nappies, medicines and more.
</en-GB>
```
3. Add yourself and your partner as internal testers (Testers tab → create an email list).
4. **New personal developer accounts:** before Production, Play needs a **closed test with at least 12 testers who
   stay opted in for 14 days**. Use Testing → Closed testing, same AAB.
5. After the first upload, copy the **App signing key SHA-1** (Setup → App signing) into a Google Cloud Android OAuth
   client for `app.eyebaby.tracker.store`, so Drive sign-in works in the Play version (see `GOOGLE_DRIVE_SETUP.md`).
6. Licence testing (Setup → License testing): add your Google account so you can test buying Pro without paying.
