# everycoo 🕊️ (alpha)

> Formerly EyeBaby. See [CHANGELOG.md](CHANGELOG.md) for every release so far – also in the app under More → What's new.

A baby tracker for Android with a liquid-glass UI, ambient glows and bouncy spring animations.
It tracks feeds, sleep, medicine, illness and milestones, and estimates what comes next from your own last 7 days of logs.

## Features

**Home screen**
- Hold any card to edit: cards wobble, drag to reorder (the page scrolls when you drag to the edge), the 👁 in the top-right hides a card (hidden cards stay greyed out while editing), and the S / M / L switch in the bottom-right picks a compact, normal or big version
- Two columns on tablets and unfolded foldables (longer cards on the right); Feed, Sleep and Nappies show history beside the main content
- The header hides while scrolling down and comes back as soon as you scroll up

**Feeding**
- Breastfeeding with a live left/right timer (it reminds you which side to start on), or enter the times by hand
- Bottles of formula, breast milk or mixed, with quick-amount chips you can customise
- Pumping, logged as left/right amounts and duration
- Solids: a food list you can edit, amount, and reaction (loved / disliked / possible allergy)
- Milk colour picker (white, creamy, yellow, bluish, green, orange, pink, brown, plus your own colours), with a note on what each colour usually means and a free-text description
- Night feeds tagged automatically from your night hours
- Hide the ways of feeding you don't use (hold a Feed button or use Settings); with only one, it becomes a single wide button
- **Day at a glance**: the Feed tab lists each day's feeds with totals right under the next-feed card; arrows step back through days
- **7-day averages**: feeds/day, bottle ml/day split by milk type, average gap, night feeds per night, breastfeeding minutes, left/right balance
- **Smart estimates**: next feed time, amount and a ± window, plus a full next-24h schedule (see the maths below)
- **Pumping insights**: ml/day, sessions/day, per-side averages, best time of day to pump, a pump plan with expected output, and a projected weekly stash

**Nappies**
- One tap for a wet nappy, or log dirty/both/dry with poo colour (with guidance; pale, red and black are flagged), consistency and amount, and how wet
- **Bypassed nappy** flag for leaks past the nappy onto clothes or bedding. Choosing "Blowout" turns it on automatically. You can also mark nappy rash and cream
- 7-day averages (changes, wet and dirty per day, time between changes, bypasses per week), a colour breakdown, a next-change estimate and gentle hydration/constipation hints

**Sharing with a partner**
- **Swap by file** (no server): "Send my updates" shares one small compressed `.everycoo` file through Quick Share, WhatsApp, email etc. Opening it on the other phone merges entry by entry (newest edit wins, deletes carried over)
- **Live sharing** (Firebase): link phones with a family code for automatic syncing. See `docs/FAMILY_SYNC_SETUP.md`

**Multiple children**
- Add as many children as you like, each with a name, birthday, avatar and colour. Switch between them from the Today header or the chip on any screen
- Each child has their own logs. Medicines are shared, like a real medicine cabinet, but the double-dose checks are per child

**Sleep**
- One-tap nap or bedtime timer, plus manual entry and editing
- 7-day averages: total sleep, naps per day, nap length, night length, average bedtime and wake time, wake window
- Next-nap "sweet spot" and typical bedtime predictions. Until there's enough data it uses age-based wake windows
- A week view that shows sleep blocks and night feeds on a 24h ribbon for each day
- **Sleep sounds**: white, pink and brown noise, rain, waves, shush, heartbeat, womb and fan, generated on the phone, with volume and a fade-out timer

**Appointments**
- GP, health visitor, jabs, hospital and more, with reminders, a questions-to-ask list and notes afterwards; the next week's appointments show on Today

**Medicine (double-dose protection)**
- Each medicine has its own rules: minimum hours between doses, maximum doses in 24h, and its active ingredient
- Countdown rings show when the next dose window opens
- Before a dose is saved you get a warning if:
  - it's too soon after the last dose
  - it's logged twice within 15 minutes ("did someone else already give it?")
  - it would go over the 24h maximum
  - another medicine with the **same ingredient** was given within the gap
- To log a dose anyway you have to press and hold the button; the dose is then marked as an override
- Optional notification when the next dose window opens
- The time between doses can be set to any hours and minutes (with presets), plus optional **scheduled times** that get a daily reminder
- Take or choose a **photo** of each medicine. It appears on its card and when giving a dose, so you can check it's the right bottle
- **Bottle tracking**: bottle size and amount left. Each dose counts down; giving a dose offers *Same bottle*, *New bottle* (starts a fresh bottle) or *Last dose* (marks it finished)
- **Running-low reminders**: you set the threshold in doses left or days left. Days left are worked out from how often you've actually given it this week. The app also schedules a heads-up for when it's *predicted* to run low, and can track a "use within X days of opening" expiry

**Illness**
- Illness episodes with start date and recovery
- Checks with temperature (°C/°F, measuring method), severity 1–5 and symptoms (the list is customisable)
- Temperature chart with fever bands, latest and peak temperature, and how often each symptom appeared
- Age-aware temperature advice (e.g. under 3 months and 38 °C or higher)

**Milestones** (separate tab)
- Movement, social, talking, feeding, teeth, "firsts" and languages & signing categories, with suggested milestones (crawling, first steps, …)
- A timeline that shows baby's age at each milestone, with confetti when you add one 🎉
- **Words & signs**: log each word (in any language) or sign (Makaton, BSL, baby sign and more) and what it means; it shows the vocabulary count split by language and signing, the first word and a growth chart

**Home screen**
- Hold any quick-log button and drag it to reorder, with springy animations
- **Edit** mode (the buttons jiggle) lets you remove buttons or add others: a quick wet nappy, a new word, add a past sleep, or a one-tap button per medicine

**Look & feel**
- Liquid-glass cards and sheets: frosted backdrop blur, specular highlights, glass tab bar with a sliding indicator
- 10 ambient glow themes (Aurora, Sunset, Ocean, Lavender, Mint, Rose gold, Peach, Midnight, Candy, Ember), with adjustable intensity
- Dark and light themes, and a "Lite glass" mode for older phones
- Spring physics animations in three styles: Bouncy, Smooth or Calm. Sheets can be dragged down to dismiss, and buttons give haptic feedback
- Units: ml/oz, °C/°F, 12h/24h clock

**Personal & tidy**
- Bottle milk types: formula, breast milk, mixed, cows' milk, lactose-free and other (oat, soya, goat…). Only cows' milk asks for the UK bottle top – gold (creamiest), blue (whole), green (semi-skimmed), orange (1%), red (skimmed). Only breast milk has the optional colour note. Lactose-free warns if the child has a cows' milk allergy (it's still milk protein)
- Thumb glide: slide across the bottom bar and the tabs magnify under your thumb like a dock – let go to open that page. Segmented switches and the check-in faces scrub the same way, and quick-log buttons, chips and tiles grow as your finger passes over them
- New words can be saved with the date as "Not sure" – handy when backdating a toddler's vocabulary. They still count, and the choice sticks while you add a batch
- Your name on the welcome screen and greeting, and a small once-a-day "how are you doing?" pop-up with five faces. Low faces gently offer to write it down or see who to talk to – nothing pushy. A little sign-off card at the bottom of Today, with clear buttons to change today's answer or add your name. The check-in can be turned off
- Each child has their own home buttons, with sensible defaults for their age (no breastfeeding buttons for a toddler)
- Customisable bottom bar: Today and More are fixed, pick up to 4 pages in between. Everything else lives in More (Nappy, Allergy, Growth, Moments, Children, Export, Settings)
- Health is simpler (Medicine, Sick, Illness) with links to Allergies and Growth
- The background glow slowly drifts; turn it off in Settings → Look & feel. It pauses while you scroll or have a sheet open, and sheets use a solid panel instead of stacked blur, so Settings, Export and the bottom-bar editor scroll smoothly

**Allergies & milk ladder**
- Record allergies (milk, egg, peanut… or anything else): immediate or delayed, severity up to anaphylaxis, symptoms, and what to do if they react. Severe allergies show their plan at the top of the page
- Meals warn you when a food contains something they're allergic to
- **Milk ladder** (iMAP, as used by the NHS for cows' milk allergy): 6 steps from biscuit to fresh milk. Log each day's amount and any reaction. After 3 good full-amount days it suggests the next step; a reaction suggests going back a step; a severe reaction shows a call-999 alert. Meals warn if a milk food is above their current step
- Allergies and the ladder appear in the health and nursery PDFs

**Theme** follows the phone's light/dark setting by default (or pick Dark or Light).

**Medicines that are no longer needed**
- Pick "No longer needed 🙂" under How is it taken? when a course finishes. Reminders, alerts and its Quick log button stop, the history stays, and "Needed again" brings it straight back

**Deleting medicines safely**
- Deleting a medicine shows an Undo button, and it stays under Settings → Customise → "Recently deleted medicines" to restore any time
- Every dose remembers its medicine's name, so history never turns into "Deleted medicine"
- Doses whose medicine was deleted before this version can be fixed: tap one (or the banner above Dose history) and choose which medicine it was – an existing one, or bring it back by name. Fix just that dose, all doses from the same deleted medicine, or all of them at once, and optionally set the dose amount. Times and dates are never changed

**Medicines**
- Share a medicine between several children (or everyone). Stock is shared; double-dose checks are per child, and each card shows when the others last had it
- Tablets and capsules: "I have 24 tablets", the dose is how many (½, 1, 2…), optional strength (e.g. 10 mg each). "New pack" adds to what's left
- **When needed** (e.g. paracetamol): a gentle "can be given again if needed" note when the window opens
- **Required** (e.g. omeprazole): set the times it's due. A due or missed dose shows a prominent alert at the top of Today (and for the other children too), with "due now" and "still not logged" notifications

**Solids & weaning**
- 150+ built-in foods with cartoon pictures and average nutrition per 100 g (energy, protein, carbs, fat, fibre, iron, calcium) and allergen tags
- Add your own food and everycoo searches open-licence emoji sets online (Fluent, Noto, Twemoji, OpenMoji) for a cartoon picture, e.g. "waffles". Falls back to an emoji offline
- Log how many of each food was eaten; see today's nutrition, foods tried (toward 100 before 1), favourites, allergens introduced, and a first-time allergen tip
- **Feeding guide** (NHS / Start for Life): the stage for your baby's age, expected milk a day (150–200 ml/kg under 6 months using their latest weight, then ~600/400/350 ml), meals, snacks and textures. Every stage can be edited to match your health visitor's advice, and reset
- **Cows' milk** with the bottle top colour (blue, gold, green, orange, red) and an age check against NHS advice

**Home-screen widgets** (Android)
- A small widget with 4 Quick log buttons and a big one with 8, plus the latest feed, nappy and sleep times
- Glassy like the app: they follow your glow, light/dark theme and glow strength, and can be clear, glassy or solid
- They use your Quick log order, or their own set of buttons (Settings → Home-screen widgets). Tapping a button opens everycoo straight into that action

**Optional trackers: play, books & screen time** (pick them at setup, change any time in Settings → Trackers)
- **Play**: tummy time, outdoor, messy, music, pretend and more, with a daily goal from WHO guidance (30 min tummy time for babies, 3 hours of activity for 1–4s), ideas for their age and tips for parents who find play hard
- **Books**: a library of their books with emoji/colour covers, favourites and read counts, a reading log and a daily story streak
- **Screen time**: a TV timer and manual entries against a daily goal (WHO: none under 2, up to 1 hour for 2–4s, or your own goal to cut down gradually). Going over shows ideas for what to do instead and tips for switching off; if the telly is still on past the goal, a notification suggests a change

**Occasions & presents** (optional)
- Children's birthdays, Christmas and Easter (Easter, Mother's Day and Father's Day are worked out each year), plus anyone's birthday or your own events
- Reminders before each one (2 weeks, 1 week, the day before and on the day by default)
- A present list per occasion and year: giving (idea → bought → wrapped → given, prices and budget) and received (who from, thank-you sent), plus an Easter egg counter

**Baths** (optional)
- One-tap bath log with hair wash, bubbles and emollient, days since the last bath, a week chart and NHS bath-safety tips

**Symptom helper**
- Step-by-step yes/no questions: emergency signs first, then the main problem (temperature, breathing, tummy, skin, ears/eyes/throat, crying, injuries)
- Suggests the right level of help, from 999 or A&E through 111 or GP to care at home, with links to the NHS pages for conditions that fit
- Follows NHS advice, but it isn't a diagnosis: the app says clearly that we're not doctors and that a parent's instinct comes first. Past checks are saved for showing a GP

**Made-up bottles**
- A "Made bottle" home button starts a countdown for a bottle you've just made: ready to use (default 2 hours) or in the fridge (default 24 hours), both changeable in Settings → Customise
- A card on Today shows how long each bottle has left, turns amber in the last 15 minutes, and red once it's no longer good. Notifications 15 minutes before and when it expires
- "Fed it" logs the bottle feed pre-filled with its milk and amount; "Out of fridge" restarts the room-temperature clock; "Bin" clears it

**Tummy bar** (on by default, turn off in Settings)
- Learns how much your child usually eats, per food and per meal (an exponentially-weighted average, α = 0.35). Two waffles last time, one today = half full; three = over-full; keep eating three and their "full" grows to three
- A live tummy card on Today works like an energy bar: each feed tops it up (judged against their usual feed size), and it drains steadily so it reaches empty around the next usual feed time. Top-ups logged within 45 minutes count as one feed, so 10 ml + 40 ml + 10 ml builds up as one running total instead of resetting

**Growth**
- Weight, length/height and head circumference with WHO / UK-WHO centiles (LMS method), plotted on a centile chart
- Flags crossing two centile lines or being outside the 0.4th–99.6th
- Reminder to measure every 30 days (change the period, or turn it off)

**Sick**
- Amount, colour/shade, projectile, after a feed
- Green (bile) or coffee-ground vomit shows an urgent "call 999" alert; pink/red suggests calling NHS 111 or your GP; repeated projectile vomiting under 3 months is flagged

**Export & import**
- PDF for a health professional (growth with charts, feeding, sleep, nappies, medicines, temperatures, sickness, allergens)
- PDF "All about me" for nursery, childminders or school (routine, foods, allergies, medicines, words, milestones, plus your own notes)
- Full record PDF and CSV spreadsheet
- JSON backup and restore
- Import a Huckleberry CSV export (feeds, sleep, nappies, pumping, solids, growth, temperature, medicine) into any child or a new one. Duplicates are skipped. Reads Huckleberry's nappy sizes ("Both, pee:medium poo:small"), poo colour and consistency; merges misspelt or variant medicine names ("Omperazole" + "Omeprazole MUPS" → Omeprazole) and sets up known medicines with sensible rules (Calpol → paracetamol; omeprazole as a required once-a-day medicine at its usual time); 0 ml bottles aren't counted as feeds; and a bottle-only history offers to hide the Breastfeed and Pump buttons

Data stays on the phone. You can also load a demo week to explore the app.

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

> everycoo is a tracker, not medical advice. Always follow medicine labels and professional guidance.
