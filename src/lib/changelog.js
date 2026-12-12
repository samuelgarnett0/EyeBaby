// Release history, newest first. Shown in the app (More → What's new) and written to CHANGELOG.md.
// Builds before 0.11 were numbered 1.0–1.10 while the app was called EyeBaby; `was` keeps that number.
export const APP_NAME = 'EveryCoo';
export const VERSION = '1.0.1-alpha';

export const CHANGELOG = [
  {
    v: '1.0.1', title: 'Pages that turn, one at a time', was: null,
    items: [
      'Picture books turn like real pages on a phone held upright too: drag a page and it lifts, curls and turns over to the left, with the next page underneath. Drag right to bring the last page back, flick to turn quickly, or tap the right or left side.',
    ],
  },
  {
    v: '1.0.0', title: 'Ready for Google Play', was: null,
    items: [
      'Picture books open like a real book on foldables and tablets: the cover first, then the pages side by side. Hold the corner and drag to turn a page, with a curl and a little physics, or tap the right or left side to go forward or back.',
      'Book view on phones: in a picture book, tap ⛶ and the phone turns sideways, goes full screen and shows the book as a two-page spread. Tap ↙ to go back.',
      'Every kind of log has its own clearly different colour: night sleep, bottle and sick no longer look alike.',
      'Log colours & icons (Customise, Pro): pick the colour and icon for each kind of log (bottle, night sleep, nappies, sick and the rest), the same way you can for medicines.',
      'Settings has a link to the privacy policy. In short: what you log stays on your phone.',
      'The Play Store version no longer asks to install other apps (only the self-updating version needs that).',
    ],
  },
  {
    v: '0.39.2', title: 'Colour at a glance', was: null,
    items: [
      'The day strip on Today has four clearly different colours: blue for feeds, violet for night sleep, teal for naps and amber for nappies, with bright solid pills to match.',
      'History rows everywhere (Recent on Today, feeds, sleep, nappies, sick, growth, readings, appointments, play, screens, books and baths) have a coloured edge in the main colour of their emoji, like the medicine history, so you can spot what\'s what at a glance.',
    ],
  },
  {
    v: '0.39.1', title: 'A clearer Today card', was: null,
    items: [
      'Today\'s day strip now says what its colours are: Feeds, Night, Naps and Nappies pills underneath, and nappy changes show on the strip too.',
      'On the large Today card, each line is a coloured pill matching the strip, then today\'s figure (green or orange when it\'s different from usual) and what\'s usual by this time.',
    ],
  },
  {
    v: '0.39.0', title: 'Small, medium and large', was: null,
    items: [
      'Every card on every page now has its own small, medium and large versions (hold a card, then tap S, M or L), including cards you\'ve put on Today.',
      'Charts: small shows today\'s figure, the usual amount and a tiny sparkline; medium is the 7-day bar chart; large becomes a 4-week tracking graph with a weekly average line, highs and lows, and how this week compares with the last.',
      'Small cards keep just the headline: the key three figures, the latest few entries and one tip. A small medicine card is its status and the Give dose button; a large one adds its latest doses.',
      'Bottle milk per day and Feeds per day are now separate cards, so each can be moved, sized or put on Today on its own.',
      'The What\'s new list no longer shows dates.',
    ],
  },
  {
    v: '0.38.1', title: 'Everyday is back', was: null,
    items: [
      'Fixed Everyday (Play, Books, Screens, Baths) going missing from More if it had been hidden in an older version, with no way to show it again. It\'s back, and Customise categories now has an eye for Growing, Everyday and Family life too.',
    ],
  },
  {
    v: '0.38.0', title: 'Raised and smooth', was: null,
    items: [
      'Raised cards and Smooth animations are the new look for everyone.',
      'The other card styles (Liquid glass, Frosted glass, Soft, Solid) and animation styles (Bouncy, Calm) come with Pro. Pro users keep the style they picked.',
    ],
  },
  {
    v: '0.37.1', title: 'A new Goodnight, Coo', was: null,
    items: [
      'Goodnight, Coo is now a fully painted picture book: Little Coo says goodnight to a lamb, an owl and a frog, then snuggles down in the nest. Still free for everyone.',
    ],
  },
  {
    v: '0.37.0', title: 'Sleep predictions for everyone', was: null,
    items: [
      'Sleep predictions are free: nap sweet spots, likely wake-up and bedtime, on Today and in Sleep.',
      'Everyone can edit Quick log now. Feeds, nappies, made bottle, sleep, medicine and sick buttons are free, up to 8 of them; the others (Temp, Milestone, Sleep sounds and more) and as many buttons as you like come with Pro.',
      'First time in, Quick log asks you to pick your buttons, with a suggestion for your child\'s age to start from.',
    ],
  },
  {
    v: '0.36.0', title: 'Coo, in its own colours', was: null,
    items: [
      'Updated logo (one wing too many in the last one!).',
      'New default colours, Coo: the logo\'s terracotta, sage and taupe. Other colours come with Pro.',
      'The logo inside the app takes on your colours: blue and dark blue lines with a blue ring if you pick Ocean, and so on.',
      'Light mode cards and the launch screen now use the logo\'s warm cream instead of plain white.',
      'Log a sick within 2 hours of a medicine and EveryCoo warns you not to double dose, with when the next dose is allowed.',
    ],
  },
  {
    v: '0.35.1', title: 'A new look', was: null,
    items: [
      'New logo: a line-drawn dove carrying a heart, on the home screen, the launch screen, onboarding and What\'s new. On Android 13 and later it follows your wallpaper colours when themed icons are on.',
      'The Play Store app is now just "EveryCoo". The test build is "EveryCoo OG", with a golden icon so the two are easy to tell apart.',
    ],
  },
  {
    v: '0.35.0', title: 'Ready for Google Play', was: null,
    items: [
      'Play Store app: buy EveryCoo Pro through Google Play, with the price in your own currency. Restore purchase and Redeem a promo code are in the Pro screen and in Settings → EveryCoo Pro, and a code redeemed in the Play Store unlocks Pro as soon as you come back.',
      'Play Store app: no Firebase, analytics or tracking code at all. Nothing about you or your children leaves your phone unless you share it, back it up to your own Google Drive or search for a book.',
      'Made-up bottle card shows what\'s left out of the whole bottle, like 120 ml / 180 ml, with how much has been drunk.',
      'Settings → Send feedback or report a problem opens an email with the app version filled in, next to a clear note that EveryCoo is a personal tracker, not medical advice.',
    ],
  },
  {
    v: '0.34.1', title: 'See the cards before you add them', was: null,
    items: [
      '"＋ Add a card" now opens big category tiles (Today, Feeding, Sleep, Nappies, Health, Growing and more), each showing how many cards it has and how many are already on Today.',
      'Tap a category to see its cards as live previews, with your real numbers, so you can see exactly what you are adding. Tap ＋ Add, or ✓ On Today to take it off again. Search still finds cards across every category.',
      'Adding cards to Today, and moving, hiding and deleting cards on any page, is part of Pro.',
    ],
  },
  {
    v: '0.34.0', title: 'Where it happened, and a photo overview', was: null,
    items: [
      'Milestones have a "Where?" – Home, Nursery, School, Childminder, Grandparents, Out & about, Holiday, or type your own. It shows as a coloured pill on the milestone and under its photo.',
      'Look back is now a picture overview of the milestones: a photo added to a milestone shows its name, place, date and story underneath, always up to date with the milestone.',
      'The words sit under the picture instead of over it, and long stories scroll.',
      'Key moments have a short Header and a separate "The story", so the bold line stays short and nothing gets cut off. Older moments with one long line show it as the story.',
    ],
  },
  {
    v: '0.33.3', title: 'Moving glow back in Pro', was: null,
    items: [
      'The drifting background and tilt-to-move glow are part of Pro again, each with its own switch in Customise.',
    ],
  },
  {
    v: '0.33.2', title: 'Delete cards, a living background', was: null,
    items: [
      'Hold a card to arrange things and there\'s now a 🗑 next to the 👁: delete takes a card off altogether rather than just hiding it, with Undo. On Today, "＋ Add a card" brings deleted cards back; on other pages, Reset does.',
      'The background glow now slowly drifts for everyone (it was Pro only). Turn it off in Customise if you\'d rather a still background.',
      'New: tilt your phone and the glow shifts a little, as if it sits behind the screen. Also in Customise, with its own off switch. It pauses while you scroll so everything stays smooth.',
    ],
  },
  {
    v: '0.33.1', title: 'Calmer top bar', was: null,
    items: [
      'The name pill at the top now simply slides up out of sight when you scroll down or get back to the top – no more squashing into a coloured ball, which could leave a ghostly smudge behind.',
    ],
  },
  {
    v: '0.33.0', title: 'Any card on Today', was: null,
    items: [
      'Put any card from any page on Today, so you can stay on one screen: tap "＋ Add a card" at the bottom of Today (it\'s big while you\'re arranging cards). Cards are sorted into Feeding, Sleep, Nappies, Health, Growing, Everyday and Family life, with a search box.',
      'They\'re the real cards, not copies – they update as you log and their buttons work just like on their own page. A small "from Nappies ›" link above each one takes you to its page.',
      'The picker also lists Today\'s own cards, so a hidden one can be brought back with one tap. Tap ✓ to take any card off again.',
      'Adding cards is free for everyone. Moving and resizing them is still part of Pro.',
    ],
  },
  {
    v: '0.32.6', title: 'What\'s next on the sleep card', was: null,
    items: [
      'The sleep card on Today now shows what to expect next: while awake, the next nap or bedtime (e.g. "Next nap ~14:30 · in 25m"), turning amber once it\'s due; while asleep, when they\'ll probably wake.',
    ],
  },
  {
    v: '0.32.5', title: 'Bottle sizes you can change', was: null,
    items: [
      'Made bottle now starts on the size you usually make – the one you\'ve made most out of your last dozen bottles – marked with a ★.',
      'Change the sizes right on the form: tap ✏️ Edit to remove a size or type a new one. Or step to any amount and tap "＋ Save" to keep it as a size.',
      'Made-up bottle sizes are now their own list, separate from the feed amounts (which can be edited the same way on the Bottle form). Both are also in Settings › Trackers › Feeding.',
      'The "New bottle made?" question uses your bottle sizes and your usual one.',
    ],
  },
  {
    v: '0.32.4', title: 'Last wee, last poo & tummy', was: null,
    items: [
      'The Nappies page opens with two big tiles: time since the last wee and the last poo. They turn amber as it gets close to the limit and red once it\'s gone over, with a short what-to-watch-for note.',
      'Alerts for too long without a wee or a poo, starting from the child\'s age (wee 6h, or 8h from 1 year; poo 1 day under 6 weeks, otherwise 3 days). Tap a tile or 🔔 Alerts to change the limits, turn either off, turn phone notifications on or off, or hold them overnight (10pm–7am). Each child has their own.',
      'When one is over, Today shows a banner with a button to the Nappies page.',
      'New Tummy card: mark Normal, Constipated or Diarrhoea. While an episode is going on it shows how long it\'s been and how many poos since (and how many were watery), with NHS-based tips and a link. Past episodes are listed and can be edited or deleted.',
      'Several hard or watery poos now offer a one-tap "Mark as constipated" or "Mark a diarrhoea episode". The poo alert pauses while marked constipated.',
    ],
  },
  {
    v: '0.32.3', title: 'Formula pills everywhere', was: null,
    items: [
      'Bottles in Recent, Feed history, Last 24 hours and the made-bottle card now show the formula as its small coloured pill (e.g. SMA, Kenda) instead of bold text. Breast milk and other milks get their own pills too.',
      'The low-stock and expiry banner names formulas with their pills as well.',
    ],
  },
  {
    v: '0.32.2', title: 'New bottle made?', was: null,
    items: [
      'When you log a formula bottle and it looks like a fresh one, EveryCoo asks "New bottle made?" with your usual size already picked. It looks fresh when nothing is on the go and there\'s been no bottle in the last hour, or the last one was finished or binned. Saving takes the whole bottle\'s formula from the tub, not just what was drunk, and keeps the rest on Today with its countdown.',
      'Lots of small feeds close together don\'t ask – they come off the bottle that\'s on the go. If one was a new bottle anyway, there\'s a small "This was from a newly made bottle" link on the feed.',
      'Deleting the feed that made a bottle puts the formula back, unless later feeds came out of that bottle.',
      'Turn the question off in Category settings › Feeding.',
    ],
  },
  {
    v: '0.32.1', title: 'Formula pill, colours and history edits', was: null,
    items: [
      'A small coloured pill on the Bottle button (Today and Feed) shows what the next bottle is: your formula in its own colour, or Breast, Mixed and so on. Tap the pill to see the details – what\'s left in the tub, when you last used it – and to switch.',
      'New bottles start with whatever you used last, formula included. Editing an old feed doesn\'t change it.',
      'Each formula has its own colour and a short name for the pill (or show the full name instead). Bottles in your history get a dot in that colour.',
      'Change the formula on past bottles in one go: edit a bottle and choose This week, This month or All, or use Past bottles when editing a formula.',
      'Logging a bottle no longer takes formula from the tub – a 20 ml feed doesn\'t mean a 20 ml bottle was made. The tub goes down when you use Made bottle.',
    ],
  },
  {
    v: '0.32.0', title: 'Milk stock, card styles and tidier categories', was: null,
    items: [
      'Formula brand and type: add the formula you use (Kendamil, Aptamil, SMA…, first infant, hungry baby, comfort, anti-reflux and more) and pick it on each bottle and made-up bottle. Your history shows which one it was.',
      'Formula tracker: like the medicine tracker, each formula can count down its tub. Every bottle takes its scoops (grams worked out from the scoop size on the tub). When the tub runs out the next spare tub is opened. You get a nudge a few days before you run out and when an opened tub has been open too long. Ready-to-feed cartons work too.',
      'Pumped milk stash: every pump session can go into the fridge or freezer. Breast-milk bottles take from it, thawed milk first and then the oldest. Mixed bottles count as half. Each bag shows its use-by time (NHS: 8 days in the fridge, about 6 months frozen, 12 hours once thawed), with a reminder to use it first. Move bags to the freezer, thaw them or throw them away.',
      'New Feed › Milk stock tab with both trackers, and a banner on Today when formula is running low or milk needs using.',
      'Made-up bottles: adding one with an earlier time now takes off any bottle feeds logged since then. Logging a bottle while a made-up bottle is waiting takes it from that bottle. The Fed it and Drinking it buttons are gone; just log the feed, and Bin is there when it\'s done.',
      'Card styles: choose Liquid glass, Frosted glass, Soft, Raised (solid with a 3D shadow) or Solid in Customise.',
      'Tidier More page: Moments, Growth and Progress are now one Growing page. School and Occasions are now Family life. Allergies is a tab in Health. Play, Books, Screens and Baths stay together in Everyday. Any of them can still go in the bottom bar on its own.',
      'Quick log: Weight / height is now Measurements, and every button is the same size.',
      'Clearer tabs: the selected tab along the top of Health, Growing, Everyday and Family life is now a bright pill, with the others dimmer, like the switches elsewhere in the app.',
    ],
  },
  {
    v: '0.31.2', title: 'Made bottle: set the time', was: null,
    items: [
      'Forgot to log a bottle when you made it? Made bottle now has a 🕐 Set time button next to the "min ago" options. Type when it was made and the countdown starts from then. A time later than now counts as last night.',
      'If a bottle made at that time would already be past its time, EveryCoo says so and suggests making a fresh one instead of starting a countdown.',
    ],
  },
  {
    v: '0.31.1', title: 'Smoother two-column scrolling', was: null,
    items: [
      'Two-column scrolling on tablets and unfolded phones: each column now fits the screen exactly. Scrolling to the end stops with the last card sitting just above the bottom bar, with the usual gap. No more extra swipe to pull it clear.',
    ],
  },
  {
    v: '0.31.0', title: 'Each side scrolls on its own', was: null,
    items: [
      'On tablets and unfolded phones, the two columns now scroll separately. Swipe the history on Feed, Sleep or Nappies, or either side of Today, and only that side moves. Once a column reaches its end, the page carries on scrolling.',
      'Prefer the old way? Customise → Two-column scrolling → Classic scrolls the whole page together.',
      'While you\'re moving cards around, the page scrolls as one so you can drag cards anywhere.',
    ],
  },
  {
    v: '0.30.1', title: 'Health tabs in your order', was: null,
    items: [
      'Put the Health tabs in the order you like: tap ⇅ at the end of the tabs, or press and hold any tab, then use ▲ ▼. The first tab is the one Health opens on. Reset puts them back.',
      'The usual order is now Medicine, Sick, Illness, Vaccines, Appointments.',
    ],
  },
  {
    v: '0.30.0', title: 'Live sharing through Google Drive', was: null,
    items: [
      'New: live family sharing through your own Google Drive (More → Family sharing → Google Drive). One parent taps Start sharing and adds their partner\'s Google account. The other taps Join my partner\'s family. Logs, medicines and children then stay in step on both phones, usually within a minute.',
      'Your data stays in your Google Drive, in a folder called "EveryCoo family". EveryCoo can only see the files it made there, nothing else in your Drive, and nothing goes through an EveryCoo server.',
      'Each phone keeps its own file in the folder, so two phones can never overwrite each other. Edits and deletes merge entry by entry, and the newest change wins, just like swapping by file.',
      'It syncs when the app opens, shortly after you log something and every minute while it\'s open. Sync now does it straight away. The parent who started sharing can see who it\'s shared with and remove them.',
      'When you scroll back to the top, the name pill now shrinks into a little ball and pops up out of view.',
    ],
  },
  {
    v: '0.29.1', title: 'Free tasters', was: null,
    items: [
      'The small home-screen widget is now free, with your first 4 Quick log buttons. The big widget (8 buttons plus the latest feed, nappy and sleep), picking the widget\'s own buttons and widget styles come with Pro.',
      'One Coo story is free for everyone: Goodnight, Coo. Without the Books category switched on, Stories has its own tile in More. The other stories, making your own books and recording yourself reading come with Pro.',
      'Invites: a thank-you token can only be sent once the friend has used EveryCoo for real, with 5 things logged on 2 different days, so spare phones can\'t be used to earn rewards.',
      'Clearer wording on the Vaccines page: EveryCoo links to official NHS guidance and is a personal tracker, not medical advice.',
    ],
  },
  {
    v: '0.29.0', title: 'Categories, vaccines & bath time', was: null,
    items: [
      'More is now a grid of categories: every page that isn\'t already on your bottom bar shows as a square tile (Growth, Progress, Allergies, Everyday, Play, Books, Screens, Baths, School…). Below it, "Customise categories" lets you hide any you\'ll never use, switch extras on or off, and open each category\'s settings.',
      'Play, Books, Screens and Baths each have their own page now, so any of them can go on the bottom bar. The Everyday page (formerly Activities) keeps them together, with tabs that scroll sideways when they don\'t all fit.',
      'Vaccines in Health: the NHS schedule for your child, worked out from their birthday (8, 12 and 16 weeks, 1 year, 18 months, pre-school, yearly flu, teenage jabs). Log a whole appointment in one tap, add the date, where and how they took it. A reminder comes two weeks before each one, and there\'s a card on Today when jabs are due.',
      'After the 8 and 12 week jabs, EveryCoo walks you through the NHS advice on 3 doses of infant paracetamol after MenB, with reminders for doses 2 and 3.',
      'Started using EveryCoo later? Mark all the earlier jabs as done in one go. BCG and hepatitis B can be added too.',
      'Books: search by title, author or ISBN when adding a book and pick it from the results, with its real cover.',
      'Baths: a bath timer, the type of bath (bath, baby bath, sink, shower, top & tail, swim), what was in the water (bubbles, special bath gel, oatmeal, emollient, antiseptic like TCP, salts, bath bombs), toys, and how much they enjoyed it. Once there are a few, EveryCoo tells you what they enjoy most.',
      'Import from other apps: Huckleberry, Baby Tracker, Glow Baby, Baby Connect, Nara Baby, Baby Daybook, Hatch Baby, Sprout Baby, or any spreadsheet. Pick several CSV files at once, and the date order (day/month or month/day) is worked out for you.',
      'Backup & restore has its own place in Settings, showing when you last backed up, with an optional monthly reminder.',
      'The header that appears when you scroll back up is now a slim pill in the middle of the top of the screen, and glides back into place when you reach the top.',
    ],
  },
  {
    v: '0.28.0', title: 'School & nursery', was: null,
    items: [
      'New tracker: School & nursery (switch it on in Settings → Trackers). School-age children start with a typical week – Monday to Friday, 08:45 to 15:15. Younger ones start as nursery, where you pick the days they go and the times for each.',
      'A calendar of days in, holidays, days off and events. Tap a day to mark them off sick (or for an appointment or holiday), add an event like a non-uniform day or trip, or mark the school closed. One tap adds the England & Wales bank holidays.',
      'Days off this school year, with attendance and sick days counted for you.',
      'A bag checklist: lunch, uniform or outfit, wellies, PE kit… Each item can be every day or only on certain days. Tick them off on the School page, from the Today card or from the new "School bag" Quick log button.',
      'Reminders: the night before (what to pack, plus any events), and in the morning as a notification or as a real ringing alarm in your Clock app. Notifications skip holidays and days off.',
      'Invites: each phone can only thank one person, even after reinstalling – a quick online check confirms it. Tokens opened offline count once your phone is next online.',
      'Reward descriptions now say where the glow goes (the colour glow behind the whole app). If you already have Pro, the 5-friend reward is just the Golden hour glow.',
    ],
  },
  {
    v: '0.27.0', title: 'Invites that can\'t be faked', was: null,
    items: [
      'Invite friends now works with no internet and no server. When a friend joins with your code, their phone makes a thank-you token – a small file they send you. Open it and they count.',
      'The token is signed by the secure chip in their phone, so it only counts if it comes from the real EveryCoo app on a real, unmodified phone, was made for your code, and that phone hasn\'t been counted before. Your own phone can\'t count itself.',
      'New rewards: the Friendship glow for your first friend, and Pro for life plus the Golden hour glow at 5 friends.',
    ],
  },
  {
    v: '0.26.1', title: 'Quieter updates', was: null,
    items: [
      'Updates now show as a small "Update available" pill in the top corner instead of a big card. Tap it for the details and the Update button; Later folds it back into the pill, and its ✕ hides it until next time.',
      'While downloading, the pill shows the progress, then "Update ready – tap to install".',
      'Your own entries no longer get a "Me" pill – only entries someone else logged show a name.',
    ],
  },
  {
    v: '0.26.0', title: 'Who logged it, safer imports and invite friends', was: null,
    items: [
      'Who logged it: a small pill above the time on every entry – "Me" for yours, your partner\'s name for theirs. It appears by itself once your log is shared (live sharing, a swap file or a backup from another phone) and stays hidden on a phone only you use. Change it in Settings → You: Auto, Always or Never.',
      'Medicine reminders now follow every dose, including ones your partner logs on their phone. If they give it, your "due" and "still not logged" reminders cancel as soon as their dose reaches your phone, and a reminder that already went off is cleared from your notifications.',
      'Scheduled medicines remind you only for times that have not been given yet, instead of every day regardless.',
      'Importing: when a partner\'s update or a backup has entries that might be repeats of ones already here, you get a list to ✓ keep or ✕ skip each one. Clear repeats (same thing, same amount, same time) are skipped for you. If there are no maybes, there\'s no extra step.',
      'Restore backup can now merge into this phone, keeping everything already here, instead of only replacing it.',
      'Invite friends (More → Invite friends): share your code. Friends who join get the Friendship glow; you unlock the Friendship glow at 1 friend, a month of Pro at 3, the Golden hour glow at 5 and Pro for life at 10.',
    ],
  },
  {
    v: '0.25.0', title: 'A bottom bar for each child, and naps that started earlier', was: null,
    items: [
      'Each child now has their own bottom bar. In Customise → Bottom bar, pick a child at the top to set theirs. A child you have not set yet keeps the shared bar.',
      'Adding a sleep: tap Now, 5, 10, 15, 20, 30 or 45 min ago for when they fell asleep. Choose Still asleep and the nap keeps running from that time, with the timer counting from when they actually dropped off.',
      'Or choose Woke up at… to log a finished sleep with both times.',
    ],
  },
  {
    v: '0.24.0', title: 'Sleep mode on both screens of a fold', was: null,
    items: [
      'On a folding phone, Sleep mode → 🪟 Cover screen puts the night clock and four one-tap buttons on the cover screen: Wet, Dirty, Asleep / Woke up, and Sound. The inner screen becomes a soft glow for the room.',
      'Tap Brighter on the inner screen for more light. Colour changes both screens.',
      'Cover screen buttons log straight away and confirm on the cover. If a nappy was logged moments ago, it says so, and a second tap adds it anyway.',
      'This uses Android\'s dual-screen feature. If your phone doesn\'t offer it, Sleep mode says so and Fold split still works.',
    ],
  },
  {
    v: '0.23.0', title: 'Smoother scrolling and bigger large cards', was: null,
    items: [
      'Scrolling is smoother, especially on Today. Cards keep their frosted look without redrawing the blur behind every card on every frame. The bottom bar, sheets and pop-ups keep the real blur.',
      'Large cards now show more, not just bigger text. Tummy lists every feed in the last 24 hours with the gap between them.',
      'Large Up next shows the next few feeds and today\'s scheduled medicine times as well as the next one.',
      'Large Today so far compares today with a usual day by this time (feeds, bottle, sleep and nappies), with ↑ ↓ arrows.',
      'Large Recent shows up to 30 logs grouped by day, with clock times. Large Sleep lists the last 24 hours of sleep with the total and the longest stretch. Large Coming up shows appointments up to three weeks ahead.',
    ],
  },
  {
    v: '0.22.1', title: 'Tidier Quick log buttons', was: null,
    items: [
      'Quick log buttons have more space between the emoji and the name, and sit centred in the button, so the spacing looks even above and below.',
    ],
  },
  {
    v: '0.22.0', title: 'Move cards anywhere', was: null,
    items: [
      'Hold any card to move it on Feeding, Sleep, Nappies, Health (Medicine, Sick and Appointments), Milestones, Growth, Allergies, Solids, TV, Play, Books, Baths and Progress, not just Today. Each page remembers its own layout.',
      'While moving cards, every card has ▲ ▼ buttons in its top-left corner, if you\'d rather not drag.',
      'The back button or back swipe now finishes moving cards. Your changes are already saved.',
      'Holding a card to move it no longer makes the page jump. The card stays under your finger until you move it.',
      'Small cards keep their details: Up next, Recent and Today so far show them to the right instead of hiding them, Sleep shows its wake window beside the clock, and Tummy keeps a one-line summary.',
      'Quick log buttons no longer run off the right edge of the screen, and long names wrap neatly.',
      'What\'s new and Check for updates at the bottom of More are now proper buttons, easy to see in light mode.',
    ],
  },
  {
    v: '0.21.2', title: 'Medicine button fix', was: null,
    items: [
      'The Medicine button in Quick log now opens the Medicine page at the top, so you see every medicine\'s timer before giving anything. Buttons for one medicine still open its dose form.',
      'The double-dose alert is lighter on the phone: no blur or pulsing glow behind it, and the warning behind it no longer shakes, which stops the flicker.',
    ],
  },
  {
    v: '0.21.1', title: 'Safer doses and no double logging', was: null,
    items: [
      'If a medicine looks like a double dose, a big red alert now pops up over everything with a strong vibration. It shows who logged the last dose and when, with a large Don\'t give it button.',
      'Dose warnings now sit at the top of the form, not the bottom.',
      'Logging anyway now takes a 3-second hold (it was 1.4 seconds), with a countdown and a buzz each second.',
      'Two parents logging the same thing: if a feed of the same type, a nappy or a sleep was logged in the last few minutes, the app asks "Already logged?" and says who logged it before adding another.',
    ],
  },
  {
    v: '0.21.0', title: 'Full-screen stories, your own books and narration', was: null,
    items: [
      'Stories now open full screen, with big page arrows. Sideways phones, folds and tablets get a bigger picture with the arrows at the sides.',
      'Tapping is much more forgiving for little fingers. A tap near a star or animal counts, a small slide still counts, and a double tap only counts once.',
      'Make your own books: design one in Canva (or anywhere), download it as a PDF or PNG pictures, then add it in Books → Stories → Your books. Zips of pages and pictures from the gallery work too.',
      'Record yourself reading any story, page by page. Tap Stop · next page and the page turns and the next recording starts. Next time the book opens, choose Read it to me and the pages turn by themselves after each recording.',
      'Medicines have their own look: a bottle, syringe, drops, tablets, capsule, sachet, cream or inhaler drawn in the medicine\'s colour, or any emoji. Picking an emoji sets the colour from it.',
      'More colours for medicines, plus any colour you like. New Calpol and paracetamol medicines start purple, Nurofen and ibuprofen orange, and existing ones change too unless you picked a look.',
      'Dose history is split by day, and each dose has its medicine\'s colour and a soft glow, so you can see what was given when at a glance.',
    ],
  },
  {
    v: '0.20.0', title: 'Sleep mode, key moments and Progress', was: null,
    items: [
      'Sleep sounds keep playing with the screen off. They now play from Android itself, with a "Sleep sounds" notification you can stop them from.',
      'New Sleep mode (Sleep → Sleep sounds, or the 🌙 next to a playing sound): a true-black screen with a dim night clock, the sleep sound and big buttons for feed, nappy, sleep and medicine. Pick the clock colour, and the controls fade after a few seconds.',
      'Sleep mode can show a slow, soft moving glow. On a folding phone stood up like a tent, it splits: the glow on one half and the clock and buttons on the other. Use Fold split, Swap and Flip to set it up.',
      'Key moments: add photos and videos on Milestones. A Look back card lets you swipe through them, with the words you wrote on a frosted pill. Videos play silently on the card. Hold one to see it bigger with sound, or tap for full screen (tap again to show the words).',
      'You can also add a photo or video when logging a milestone, and it shows on that milestone in the timeline.',
      'New Progress page (More → Progress): growth centiles, milk, weaning, sleep, nappies, words and milestones week by week, so you can see how far they\'ve come.',
      'Flick up or down on your child\'s name or picture to switch children, without opening the list.',
      'Each child can have their own background glow (Customise → Ambient glow → pick the child).',
      'Health quick checks now ask for mood with faces (happy, calm, normal, tired, grizzly, sad, angry). Severity is only asked for checks that are part of an illness.',
      'More is tidier. Customise holds everything about how the app looks: colours, glow, glass, animations, bottom bar, widgets and the Today layout. Settings is just reminders, units, your children and your data. What\'s new and Check for updates are at the very bottom of More.',
      'Stories with EveryCoo now live in the Books tracker (Activities → Books → Stories). Every story you finish goes in the reading log.',
    ],
  },
  {
    v: '0.19.1', title: 'One place for trackers', was: null,
    items: [
      'More no longer has a Trackers heading with a long list. There\'s one big Trackers button at the top instead, the same one as in Settings.',
      'Trackers shows every tracker as a card. Tap a card to open that tracker, or tap its Settings button to change how it works. Activities and Occasions show here too when they\'re switched on.',
      '"Customise the bottom bar" has moved to the App section of More.',
    ],
  },
  {
    v: '0.19.0', title: 'Stories with EveryCoo', was: null,
    items: [
      'Fixed: tapping to give a dose now updates the medicine card straight away. Before, it could still say it hadn\'t been given until you left the page and came back.',
      'New: Stories with EveryCoo (More → For little ones). Seven short picture books starring Coo the dove, with the best ones for your child\'s age picked out at the top.',
      'Toddler stories are interactive: find Duckling in hide and seek, tap the farm animals to hear what they say, and count stars, fireflies and owls.',
      'Settings is tidier. Trackers is the big button at the top and shows each tracker as a card with its own settings. Everything else is grouped into a few pages: You & your children, Look & feel, Reminders, Units & time, Widgets, and Data & backup.',
      'New Quick log default: every free action is in it. Yours isn\'t changed. To get the new set, edit Quick log and tap Reset.',
      'Lots more avatars for each child: babies, girls, boys, different hair, happy, sleepy and silly faces, animals, and more.',
      'The name is now written EveryCoo everywhere, and the icon\'s background is a smooth blend without the odd patch of light in the corner.',
    ],
  },
  {
    v: '0.18.0', title: 'Getting ready for Pro', was: null,
    items: [
      'Nothing changes in this app: everything stays unlocked here. The split only shows in the "EveryCoo store" preview app.',
      'In the store preview, Pro features show a small black PRO pill. Tapping one explains Pro: pay once (£9.99), keep it forever, all future Pro updates included at no extra cost.',
      'Pro covers: more than one child; customising (Today board layout, editing Quick log, the bottom bar, colours, moving background); sleep predictions, charts, the week view and centile charts; PDF reports; home-screen widgets; all sleep sounds; and the extra trackers.',
      'Always free: all logging, medicine safety checks and reminders, temperatures and the symptom helper, the feeding guide, partner file swap, backups, spreadsheet export and Huckleberry import.',
      'New and free: Export → Quick summary shares the last 24 hours (feeds, nappies, sleep, medicines given) as a text message.',
      'The store preview has a "Preview only: unlock Pro without paying" link so you can try both sides. Real payments come with the Play Store release.',
    ],
  },
  {
    v: '0.17.2', title: 'Play Store preview build', was: null,
    items: [
      'There\'s now a second app, "EveryCoo store": a preview of how the Play Store version will be. It installs alongside this one with its own separate data, so nothing here is touched.',
      'The store preview has no self-updater (Play Store apps update through the store) and no live sync server. Partner sharing there is by file swap.',
    ],
  },
  {
    v: '0.17.1', title: 'Clearer feeding guide', was: null,
    items: [
      'The feeding guide\'s milk comparison is now a labelled scale: a grey track, a green "usual range" band, and a marker tagged "You · 569 ml". The loose blue dot and floating green bar are gone.',
      'Traffic-light dots: green = in the usual range, amber = a little outside, red = well outside. One sits by your 7-day milk average, and one by Milk feeds with your own number ("you 6.2").',
      'The advice box under it matches: amber when you\'re a little under or over, red only when you\'re well outside.',
      'Feeds a day now counts sittings, not log entries. A bottle finished in two goes, or a top-up within 45 minutes, counts as one feed (the same rule the Tummy card uses). It was counting every entry, which made the number look far too high.',
      'If breastfeeds are included, the scale is hidden: breastfeeds have no measured amount, so comparing the bottle total alone would be misleading.',
    ],
  },
  {
    v: '0.17.0', title: 'Safer required doses, smoother app, tidier More', was: null,
    items: [
      'Required medicines no longer say "due" before any dose is logged. Instead a calm card asks you to log the last dose with the time it was really given, so the next one is worked out properly.',
      'Logging a required dose before it\'s due now shows a clear "Not due yet" warning with the due time and when it was last given. You have to hold the button to log it anyway.',
      'The medicine form shows when that medicine was last logged at the top, and the first-ever log reminds you to use the real time it was given.',
      'If you share by file swap, the dose form reminds you that your partner\'s doses only appear after you swap.',
      'Required-dose reminders are worked out from the dose\'s actual time (so a dose logged after the fact won\'t set the next reminder too late), and say to check nobody else has given it.',
      'Today\'s required-dose alert shows when it was last given, and its button says Log dose instead of Give.',
      'Smoother: the low-stock glow, the moon\'s breathing, live-timer pulses and the overdue-dose glow were redrawing their whole card about 60 times a second. They now run on the graphics chip only, which cut idle redraws from ~70 a second to ~4.',
      'The moving background updates in small steps and freezes the moment your finger touches the screen, so swipes start smoothly. Background bookkeeping for file swaps waits for a quiet moment.',
      'Settings has moved off the top of Today. It lives in More.',
      'More is now a tidy settings-style list: your child at the top, then Trackers (Nappy, Moments and the rest, marked "in bar" if they\'re in the bottom bar), Help & sharing, and App (Settings, What\'s new, Check for updates).',
    ],
  },
  {
    v: '0.16.2', title: 'Tidier top & feed form', was: null,
    items: [
      'Ways of feeding you\'ve hidden no longer show in the Breast / Bottle / Pump / Solids bar when logging a feed. If you only use one, the bar disappears.',
      'The bar that slides in when you scroll back up is taller and glassy, with a soft tinted gradient that matches the rest of the app in light and dark.',
      'Removed the children\'s faces from the top right of Today. Tapping the name already switches children, so they were doubling up.',
    ],
  },
  {
    v: '0.16.1', title: 'Your first in-app update', was: null,
    items: [
      'If you\'re reading this in the update card, in-app updates are working 🎉',
      'The Update button now shows how big the download is.',
    ],
  },
  {
    v: '0.16.0', title: 'Updates inside the app', was: null,
    items: [
      'When a new version is out, EveryCoo says so when it opens, with what\'s new. Tap Update now: it downloads inside the app and Android asks you to confirm the install. No more passing APK files around.',
      'The very first time, Android asks you to allow EveryCoo to install updates. Switch it on and come back, and the update carries on by itself.',
      'It never gets in the way: it only appears when the app opens, has a big ✕, slides away while you\'re logging something, and a download you close carries on and offers to install when it\'s ready.',
      'Settings → Check for updates checks any time.',
    ],
  },
  {
    v: '0.15.1', title: 'Bottles: one hour once started', was: null,
    items: [
      'A made bottle is still good for 2 hours by default, but once your baby has drunk from it, it\'s only good for 1 hour from when they started (or its original time, if that\'s sooner).',
      'Tap "Drinking it" on the bottle card when they start. If you log a feed from the bottle and some is left, the rest stays on the card ("75 ml left") with the shorter countdown and a reminder when the hour is up.',
      'Change the hour in Settings → "Once they\'ve drunk from it" (30 min, 1 h or 1.5 h).',
    ],
  },
  {
    v: '0.15.0', title: 'Swap by file', was: null,
    items: [
      'New way to share with your partner, no server needed: More → Family sharing → Send my updates. It makes one small file (a few kilobytes even with months of logs) and opens the share sheet for Quick Share, WhatsApp, email or anything else.',
      'Tapping the file on your partner\'s phone opens EveryCoo and shows what\'s new. One tap merges it. You can also use "Open a file" to pick it from Downloads.',
      'Merging works entry by entry: new logs come across, edits update, deletes are carried over, and if you both changed the same entry the most recent edit wins. Swap both ways and the phones match. Afterwards there\'s a "Send mine back" button.',
      'On the very first swap, choose to use their logs (best for a phone that\'s just been set up) or keep both.',
      'Optional "Send to partner" button for Quick log. Live family sharing still works alongside this.',
    ],
  },
  {
    v: '0.14.3', title: 'Family sharing is live', was: null,
    items: [
      'Family sharing is switched on. In More → Family sharing, one phone taps Start sharing and sends the family code, and the other taps "I have a family code". Logs, medicines and occasions then appear on both phones within seconds.',
      'Each phone keeps its own settings, home-screen layout and theme.',
    ],
  },
  {
    v: '0.14.2', title: 'Smoother card moving', was: null,
    items: [
      'Rebuilt dragging home-screen cards so it\'s smooth: the card stays glued to your finger, the others glide out of the way, and there\'s no more flickering or cards jumping back and forth.',
      'Drag a card to the top or bottom of the screen and the page scrolls with you, so cards can go anywhere in one move.',
      'Picking a card up is quicker (a shorter hold), and the wobble is lighter on the phone.',
      'The hide button is now a bigger eye in each card\'s top-right corner. Card size is a glass S · M · L switch in the bottom-right corner.',
    ],
  },
  {
    v: '0.14.1', title: 'Signs, languages & every button', was: null,
    items: [
      'The + on Quick log now offers every button, including Play, Story, Bath, Present and TV when those trackers are switched off. They\'re under "Optional extras", and adding one switches its tracker on. Hidden ways of feeding are offered there too.',
      'Words & signs (Milestones): log a sign as well as a word, with Makaton, BSL, baby sign, ASL, ISL, Auslan, Signalong or your own. Words can be in any language, and languages you use come first next time.',
      'The vocabulary counter splits words by language and sign system, and you can filter to see each one. Each word shows its language or signing.',
      'New milestone category, Languages & signing: first sign, signs "milk" / "more" / "all done", understands a second language, first word in another language, mixes languages and more.',
      'New sign button for Quick log, and "New sign" in the Milestone picker.',
      'Fixed the header overlapping cards and jumping while scrolling. It now scrolls away normally, and a solid bar with the child, their age and Settings slides in from the top as soon as you scroll back up. Tap the bar to jump back to the top.',
    ],
  },
  {
    v: '0.14.0', title: 'Your home screen, your way', was: null,
    items: [
      'Hold any card on Today and everything wobbles, like a phone home screen. Drag cards to reorder them, tap 👁 to hide one (hidden cards stay greyed out with a crossed eye so you can bring them back), and pick S, M or L for a compact or bigger version. Reset puts it all back.',
      'Tablets and unfolded foldables use the extra width: Today has two columns (longer cards such as Up next, Today so far and Recent on the right, which you can drag across), and Feed, Sleep and Nappies show the history beside everything else.',
      'The baby\'s age now sits next to their name, freeing up the empty space at the top. The header tucks away as you scroll down and slides back as soon as you scroll up.',
      'Hide ways of feeding you don\'t use. Hold a button on the Feed tab (or go to Settings → Ways of feeding) and tap 👁. Hidden ways leave the Feed tab, its tabs and filters, and Quick log. If you only use one, it becomes a single wide "Log bottle feed" button.',
      'Doctor\'s appointments in Health (Appts): GP, health visitor, jabs, hospital, dentist and more, with reminders the day before and/or an hour before, a list of questions to ask, and notes on what was said afterwards. The next week\'s appointments show on Today, and there\'s an Appointment button for Quick log.',
      'Sleep sounds on the Sleep tab: white, pink and brown noise, rain, waves, shushing, heartbeat, womb and fan, all made on the phone with no downloads. Volume, and a timer that fades out after 15, 30, 45 or 60 minutes (or keeps going). A "now playing" bar on Today stops them, and there\'s a Sleep sounds button for Quick log.',
    ],
  },
  {
    v: '0.13.2', title: 'No longer needed 🙂', was: null,
    items: [
      'Medicines have a third "How is it taken?" option: No longer needed. Its reminders, due alerts, low-stock warnings and Quick log button stop, but the medicine and its dose history are kept.',
      'Stopped medicines sit in a "No longer needed" list under your medicines, with a one-tap "Needed again" to bring everything back. Undo is offered straight after stopping.',
    ],
  },
  {
    v: '0.13.1', title: 'Feed history at a glance', was: null,
    items: [
      'The Feed tab shows the day\'s feeds right under the next-feed card, with totals (feeds, bottle ml, breastfeeding minutes). Use the arrows to step back through earlier days, and tap any feed to edit it.',
      '"See full history" jumps to the complete list, which is still in the History tab.',
    ],
  },
  {
    v: '0.13.0', title: 'Occasions, baths & a symptom helper', was: null,
    items: [
      'New symptom helper (Health, or More → Symptom helper): one yes/no question at a time, emergency signs first, then the main problem. It suggests where to get help (999 or A&E, NHS 111 or your GP today, a GP appointment, a pharmacist, or care at home) and links to the NHS pages for conditions that fit. It follows NHS advice but we\'re not doctors, and your gut instinct always comes first.',
      'Each finished check is saved with the date and your answers, handy to show a GP.',
      'New optional Occasions tracker: children\'s birthdays, Christmas and Easter (worked out each year), plus anyone\'s birthday, Mother\'s Day, Father\'s Day or your own events, with reminders 2 weeks, 1 week, a day before and on the day.',
      'A present list for every occasion: presents to give go from idea to bought, wrapped and given, with prices and an optional budget. Presents received record who they\'re from and whether you\'ve sent a thank-you.',
      'Easter egg counter: log each egg and who it\'s from, and tick them off as they\'re eaten.',
      'Coming up in the next 2 weeks shows on Today, and a Present button sits on Quick log.',
      'New optional Baths tracker: one-tap bath log, hair washes, bubbles and emollients, days since the last bath, and NHS bath-safety tips.',
    ],
  },
  {
    v: '0.12.0', title: 'Widgets, play, books & screen time', was: null,
    items: [
      'Home-screen widgets for Android: a small one with 4 Quick log buttons and a big one with 8, plus the latest feed, nappy and sleep times. They match your glow and light/dark theme, and can be clear, glassy or solid (Settings → Home-screen widgets).',
      'Widgets show your Quick log buttons in the same order, or pick their own set.',
      'New optional trackers, chosen when you first set up and changeable in Settings → Trackers: Play, Books and Screen time. Each adds a Quick log button and a tab on the new Activities page.',
      'Play: log tummy time, outdoor, messy, music and more, with a daily goal based on WHO guidance, ideas for their age, and tips if play doesn\'t come naturally.',
      'Books: a little library of their books with covers, favourites and read counts, plus a reading log and a story streak.',
      'Screen time: a TV timer with a daily goal (WHO: none under 2, up to 1 hour for 2–4s, or set your own to cut down step by step). Going over brings up ideas for what to do instead and tips for switching off, and a notification suggests a change if the telly\'s still on past the goal.',
      'Existing users get a one-time card on Today to switch the new trackers on.',
    ],
  },
  {
    v: '0.11.0', title: 'Hello, EveryCoo', was: null,
    items: [
      'The app is now called EveryCoo, with a new icon. Your data, settings and history carry straight over.',
      "We're officially in alpha. Version numbers now start from 0.x, and this changelog lists everything so far (More → What's new).",
      'Deleting a medicine shows an Undo button, and deleted medicines can be restored from Settings.',
      'Every dose remembers its medicine\'s name, so history never turns into "Deleted medicine".',
      'Doses from an already-deleted medicine can be reassigned (one, all from that medicine, or all at once), or the medicine brought back by name. Dose amounts can be set too. Times never change.',
    ],
  },
  {
    v: '0.10.0', title: 'Energy-bar tummy & made-up bottles', was: '1.9',
    items: [
      'The tummy bar works like an energy bar: each feed tops it up by how big it was compared with usual, and it drains towards the next usual feed time.',
      'Top-ups within 45 minutes count as one feed, shown as a running total.',
      'New Made bottle button: a countdown for bottles you\'ve made up (2 hours ready to use, 24 hours in the fridge, both changeable in Settings), with reminders and one-tap "Fed it".',
    ],
  },
  {
    v: '0.9.0', title: 'Huckleberry import & UK milk tops', was: '1.8',
    items: [
      'Huckleberry import reads nappy sizes, poo colour and consistency, merges misspelt medicine names, and sets up known medicines (e.g. Calpol as paracetamol, omeprazole as a daily required medicine).',
      '0 ml bottles are skipped, and bottle-fed histories can hide the Breast and Pump buttons.',
      'Cows\' milk uses UK bottle tops: gold (creamiest), blue (whole), green (semi-skimmed), orange (1%), red (skimmed). New lactose-free and other milk types.',
      'The milk colour picker is now clearly for breast milk only.',
      'Required medicines given a little early no longer show as still due.',
    ],
  },
  {
    v: '0.8.0', title: 'Smooth & speedy', was: '1.7',
    items: [
      'Much smoother sheets and scrolling. Settings, Export and the bottom-bar editor no longer flicker or lose parts of the page.',
      'The Today sign-off is a clear card with readable buttons.',
      'New words can be saved with "Not sure" for the date, handy when backdating a vocabulary.',
      'Thumb glide: slide along the bottom bar to magnify tabs and let go to open one. Buttons grow under your finger.',
    ],
  },
  {
    v: '0.7.0', title: 'A gentler check-in', was: '1.6',
    items: ['The parent check-in is a small once-a-day pop-up with five faces. Low days get a soft offer to write it down or see who to talk to, never pushy.'],
  },
  {
    v: '0.6.0', title: 'Personal & tidy', was: '1.5',
    items: [
      'Your name on the welcome screen and greeting, plus an optional wellbeing check-in for you.',
      'Each child has their own home buttons, with defaults for their age.',
      'Customisable bottom bar with a new More page, so everything stays one or two taps away.',
      'Ibuprofen and paracetamol names are capitalised.',
      'A slowly moving background, with an off switch.',
    ],
  },
  {
    v: '0.5.0', title: 'Allergies & the milk ladder', was: '1.4',
    items: [
      'Allergy section: allergens, severity and reactions, with warnings when logging foods.',
      'Milk ladder (iMAP, six steps) with step tracking, reactions and suggestions.',
      'Follows your phone\'s light or dark mode by default.',
    ],
  },
  {
    v: '0.4.0', title: 'Shared medicines & tablets', was: '1.3',
    items: [
      'Medicines can be shared between children, with double-dose checks still per child.',
      'Tablet and pack tracking ("I have 24 tablets", dose = how many).',
      'Required vs when-needed medicines, with stronger alerts for required ones.',
    ],
  },
  {
    v: '0.3.0', title: 'Solids, growth & reports', was: '1.2',
    items: [
      'Solids with food pictures and nutrition, a weaning guide and a tummy bar.',
      'Growth with UK-WHO centiles, and a sick tracker.',
      'PDF reports (medical, carer handover, full) and CSV export.',
      'Import from Huckleberry. Cows\' milk tops and hunger hints.',
    ],
  },
  {
    v: '0.2.0', title: 'Families', was: '1.1',
    items: [
      'Multiple children, each with their own logs.',
      'Nappies with colour, consistency, bypasses and rash.',
      'Medicine photos, bottle stock and scheduled times.',
      'Home buttons you can drag to reorder and edit.',
    ],
  },
  {
    v: '0.1.0', title: 'First build', was: '1.0',
    items: [
      'Feeds (breast timer, bottles, pumping, solids), sleep, medicine with double-dose protection, illness and temperatures, milestones and words.',
      'Estimates for the next feed and nap from your own last 7 days.',
      'Liquid-glass design with ambient glows and spring animations.',
    ],
  },
];

export function changelogMarkdown() {
  return [`# ${APP_NAME} changelog`, '', `EveryCoo is in **alpha**. Builds before 0.11 were numbered 1.0–1.10 while the app was called EyeBaby.`, '',
    ...CHANGELOG.flatMap((r) => [`## ${r.v}-alpha · ${r.title}`, ...(r.was ? [`_was v${r.was}_`, ''] : ['']), ...r.items.map((i) => `- ${i}`), ''])].join('\n');
}
