# EyeBaby 👁️👶

A baby tracker for Android with a liquid-glass UI, ambient glows and bouncy spring animations.
It tracks feeds, sleep, medicine, illness and milestones, and estimates what comes next from your own last 7 days of logs.

## Features

**Feeding**
- Breastfeeding with a live left/right timer (it reminds you which side to start on), or enter the times by hand
- Bottles of formula, breast milk or mixed, with quick-amount chips you can customise
- Pumping, logged as left/right amounts and duration
- Solids: a food list you can edit, amount, and reaction (loved / disliked / possible allergy)
- Milk colour picker (white, creamy, yellow, bluish, green, orange, pink, brown, plus your own colours), with a note on what each colour usually means and a free-text description
- Night feeds tagged automatically from your night hours
- **7-day averages**: feeds/day, bottle ml/day split by milk type, average gap, night feeds per night, breastfeeding minutes, left/right balance
- **Smart estimates**: next feed time, amount and a ± window, plus a full next-24h schedule (see the maths below)
- **Pumping insights**: ml/day, sessions/day, per-side averages, best time of day to pump, a pump plan with expected output, and a projected weekly stash

**Sleep**
- One-tap nap or bedtime timer, plus manual entry and editing
- 7-day averages: total sleep, naps per day, nap length, night length, average bedtime and wake time, wake window
- Next-nap "sweet spot" and typical bedtime predictions. Until there's enough data it uses age-based wake windows
- A week view that shows sleep blocks and night feeds on a 24h ribbon for each day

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

**Illness**
- Illness episodes with start date and recovery
- Checks with temperature (°C/°F, measuring method), severity 1–5 and symptoms (the list is customisable)
- Temperature chart with fever bands, latest and peak temperature, and how often each symptom appeared
- Age-aware temperature advice (e.g. under 3 months and 38 °C or higher)

**Milestones** (separate tab)
- Movement, social, talking, feeding, teeth and "firsts" categories, with suggested milestones (crawling, first steps, …)
- A timeline that shows baby's age at each milestone, with confetti when you add one 🎉
- **Words**: log each word and what it means; it shows the vocabulary count, the first word and a growth chart

**Look & feel**
- Liquid-glass cards and sheets: frosted backdrop blur, specular highlights, glass tab bar with a sliding indicator
- 10 ambient glow themes (Aurora, Sunset, Ocean, Lavender, Mint, Rose gold, Peach, Midnight, Candy, Ember), with adjustable intensity
- Dark and light themes, and a "Lite glass" mode for older phones
- Spring physics animations in three styles: Bouncy, Smooth or Calm. Sheets can be dragged down to dismiss, and buttons give haptic feedback
- Units: ml/oz, °C/°F, 12h/24h clock

Data stays on the phone. You can export and import a JSON backup, and load a demo week to explore the app.

## How the estimates work

All estimates come from the **last 7 days** of logs. Averages are divided by the number of days you've actually been logging, so two days of use isn't diluted across a week.

- **Feed intervals**: every gap between two milk feeds is stored together with the time of day it started. The expected gap at any time of day comes from a Gaussian kernel-weighted average (σ ≈ 100 min on a circular 24h clock), and recent days count more (×0.85 per day back). Starting from the last feed, the app adds the expected gap again and again to build the next 24h.
- **Amounts and durations**: the same time-of-day kernel is applied to bottle amounts and breastfeeding durations. The ± value is the weighted standard deviation.
- **Bedtime and wake time** use a circular mean, so 23:30 and 00:30 average to midnight rather than midday.
- **Pump plan**: a circular k-means finds your usual pumping times, and the kernel estimates the output at each time.
- **Wake windows**: the median of your baby's own wake windows, with the age-based table as a fallback.

## Build

```bash
npm install
npm run dev            # browser preview
npm run build && npx cap sync android   # needs Node 24+
cd android && ./gradlew assembleDebug   # needs Android SDK (platform 37) + JDK 21
```

Every push runs GitHub Actions (`.github/workflows/android.yml`), which builds `EyeBaby.apk`. The APK is attached to a `latest-*` release so you can download it straight onto a phone.

> EyeBaby is a tracker, not medical advice. Always follow medicine labels and professional guidance.
