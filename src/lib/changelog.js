// Release history, newest first. Shown in the app (More → What's new) and written to CHANGELOG.md.
// Builds before 0.11 were numbered 1.0–1.10 while the app was called EyeBaby; `was` keeps that number.
export const APP_NAME = 'everycoo';
export const VERSION = '0.11.0-alpha';

export const CHANGELOG = [
  {
    v: '0.11.0', date: '2026-12-09', title: 'Hello, everycoo', was: null,
    items: [
      'The app is now called everycoo, with a new icon. Your data, settings and history carry straight over.',
      "We're officially in alpha. Version numbers now start from 0.x, and this changelog lists everything so far (More → What's new).",
      'Deleting a medicine shows an Undo button, and deleted medicines can be restored from Settings.',
      'Every dose remembers its medicine\'s name, so history never turns into "Deleted medicine".',
      'Doses from an already-deleted medicine can be reassigned (one, all from that medicine, or all at once), or the medicine brought back by name. Dose amounts can be set too. Times never change.',
    ],
  },
  {
    v: '0.10.0', date: '2026-12-09', title: 'Energy-bar tummy & made-up bottles', was: '1.9',
    items: [
      'The tummy bar works like an energy bar: each feed tops it up by how big it was compared with usual, and it drains towards the next usual feed time.',
      'Top-ups within 45 minutes count as one feed, shown as a running total.',
      'New Made bottle button: a countdown for bottles you\'ve made up (2 hours ready to use, 24 hours in the fridge, both changeable in Settings), with reminders and one-tap "Fed it".',
    ],
  },
  {
    v: '0.9.0', date: '2026-12-09', title: 'Huckleberry import & UK milk tops', was: '1.8',
    items: [
      'Huckleberry import reads nappy sizes, poo colour and consistency, merges misspelt medicine names, and sets up known medicines (e.g. Calpol as paracetamol, omeprazole as a daily required medicine).',
      '0 ml bottles are skipped, and bottle-fed histories can hide the Breast and Pump buttons.',
      'Cows\' milk uses UK bottle tops: gold (creamiest), blue (whole), green (semi-skimmed), orange (1%), red (skimmed). New lactose-free and other milk types.',
      'The milk colour picker is now clearly for breast milk only.',
      'Required medicines given a little early no longer show as still due.',
    ],
  },
  {
    v: '0.8.0', date: '2026-12-09', title: 'Smooth & speedy', was: '1.7',
    items: [
      'Much smoother sheets and scrolling. Settings, Export and the bottom-bar editor no longer flicker or lose parts of the page.',
      'The Today sign-off is a clear card with readable buttons.',
      'New words can be saved with "Not sure" for the date, handy when backdating a vocabulary.',
      'Thumb glide: slide along the bottom bar to magnify tabs and let go to open one. Buttons grow under your finger.',
    ],
  },
  {
    v: '0.7.0', date: '2026-12-09', title: 'A gentler check-in', was: '1.6',
    items: ['The parent check-in is a small once-a-day pop-up with five faces. Low days get a soft offer to write it down or see who to talk to, never pushy.'],
  },
  {
    v: '0.6.0', date: '2026-12-09', title: 'Personal & tidy', was: '1.5',
    items: [
      'Your name on the welcome screen and greeting, plus an optional wellbeing check-in for you.',
      'Each child has their own home buttons, with defaults for their age.',
      'Customisable bottom bar with a new More page, so everything stays one or two taps away.',
      'Ibuprofen and paracetamol names are capitalised.',
      'A slowly moving background, with an off switch.',
    ],
  },
  {
    v: '0.5.0', date: '2026-12-09', title: 'Allergies & the milk ladder', was: '1.4',
    items: [
      'Allergy section: allergens, severity and reactions, with warnings when logging foods.',
      'Milk ladder (iMAP, six steps) with step tracking, reactions and suggestions.',
      'Follows your phone\'s light or dark mode by default.',
    ],
  },
  {
    v: '0.4.0', date: '2026-12-09', title: 'Shared medicines & tablets', was: '1.3',
    items: [
      'Medicines can be shared between children, with double-dose checks still per child.',
      'Tablet and pack tracking ("I have 24 tablets", dose = how many).',
      'Required vs when-needed medicines, with stronger alerts for required ones.',
    ],
  },
  {
    v: '0.3.0', date: '2026-12-09', title: 'Solids, growth & reports', was: '1.2',
    items: [
      'Solids with food pictures and nutrition, a weaning guide and a tummy bar.',
      'Growth with UK-WHO centiles, and a sick tracker.',
      'PDF reports (medical, carer handover, full) and CSV export.',
      'Import from Huckleberry. Cows\' milk tops and hunger hints.',
    ],
  },
  {
    v: '0.2.0', date: '2026-12-09', title: 'Families', was: '1.1',
    items: [
      'Multiple children, each with their own logs.',
      'Nappies with colour, consistency, bypasses and rash.',
      'Medicine photos, bottle stock and scheduled times.',
      'Home buttons you can drag to reorder and edit.',
    ],
  },
  {
    v: '0.1.0', date: '2026-12-09', title: 'First build', was: '1.0',
    items: [
      'Feeds (breast timer, bottles, pumping, solids), sleep, medicine with double-dose protection, illness and temperatures, milestones and words.',
      'Estimates for the next feed and nap from your own last 7 days.',
      'Liquid-glass design with ambient glows and spring animations.',
    ],
  },
];

export function changelogMarkdown() {
  return [`# ${APP_NAME} changelog`, '', `everycoo is in **alpha**. Builds before 0.11 were numbered 1.0–1.10 while the app was called EyeBaby.`, '',
    ...CHANGELOG.flatMap((r) => [`## ${r.v}-alpha · ${r.title}`, `_${r.date}${r.was ? ` · was v${r.was}` : ''}_`, '', ...r.items.map((i) => `- ${i}`), ''])].join('\n');
}
