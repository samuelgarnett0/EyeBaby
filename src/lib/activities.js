// Screen time, play and reading: age-based guidance and ideas.
// Screen time follows the WHO 2019 guidelines for under-5s (none under 2 apart from video calls,
// up to 1 hour a day for 2–4s, less is better). Older children get a gentle 2-hour default.
// Activity targets: WHO – under 1s at least 30 min tummy time spread through the day,
// 1–4s at least 180 min of any physical activity a day.
import { MIN, HOUR, DAY } from './format.js';

export function ageInMonths(birth, at = Date.now()) {
  if (!birth) return null;
  return (at - new Date(birth + 'T12:00:00').getTime()) / (30.4375 * DAY);
}

/** Daily screen-time goal in minutes (0 = none recommended) and the wording behind it. */
export function tvGuidance(birth, override) {
  const m = ageInMonths(birth);
  if (override != null && override !== '') return { goal: +override, why: 'Your own daily goal (change it below).' };
  if (m == null || m < 24) return { goal: 0, why: 'The WHO recommends no screen time for under-2s, apart from video calls with family.' };
  if (m < 60) return { goal: 60, why: 'The WHO recommends no more than 1 hour a day for 2–4 year olds – and less is better.' };
  return { goal: 120, why: 'A gentle 2-hour daily goal. Keep screens out of mealtimes and the hour before bed.' };
}

/** When to nudge: the goal, or 15 minutes when the advice is "none". */
export const nudgeAfter = (goal) => (goal > 0 ? goal : 15);

export function tvMinutesOn(sessions, timer, dayStart, now = Date.now()) {
  const dayEnd = dayStart + DAY;
  const clip = (a, b) => Math.max(0, Math.min(b, dayEnd) - Math.max(a, dayStart));
  let ms = sessions.reduce((t, s) => t + clip(s.start, s.end || s.start), 0);
  if (timer?.start) ms += clip(timer.start, now);
  return ms / MIN;
}

export const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

// ---------- alternatives to the telly, by age ----------
const ALT = {
  baby: [
    ['🧸', 'Floor time', 'Lay them on a mat with a couple of toys just out of reach.'],
    ['🪞', 'Mirror play', 'Babies love faces – pull silly faces together in a mirror.'],
    ['🎶', 'Sing & bounce', 'Nursery rhymes with actions, or dance them round the kitchen.'],
    ['📖', 'Look at a book', 'High-contrast or touch-and-feel books, even for a minute or two.'],
    ['🌳', 'Go outside', 'A walk in the pram or sitting under a tree – leaves and sky are endlessly interesting.'],
    ['🛁', 'Water play', 'A splashy bath or a bowl of water and cups (always supervised).'],
  ],
  toddler: [
    ['🧱', 'Build & knock down', 'Blocks, boxes or cups – knocking towers down is half the fun.'],
    ['🎨', 'Messy play', 'Crayons, playdough, or water painting on the fence or patio.'],
    ['🌳', 'Outside time', 'Park, garden, puddle jumping or a bug hunt.'],
    ['🎶', 'Music & dancing', 'Freeze dance, pots and pans drums, or a sing-song.'],
    ['🧺', 'Little helper', 'Matching socks, washing veg, putting toys "to bed".'],
    ['📚', 'Story time', 'Let them pick the book – read it again (and again).'],
    ['🏕️', 'Den building', 'Blankets over chairs make the best hideout.'],
    ['🧩', 'Puzzles & sorting', 'Shape sorters, chunky puzzles, sorting by colour.'],
  ],
  child: [
    ['🚲', 'Get moving', 'Scooter, bike, football, or a walk to the park.'],
    ['🎨', 'Make something', 'Drawing, junk modelling, Lego or baking together.'],
    ['📚', 'Read together', 'Take turns reading pages, or try an audiobook.'],
    ['🎲', 'Board games', 'Snap, snakes & ladders, dominoes or a jigsaw.'],
    ['🌱', 'Plant or explore', 'Plant seeds, collect leaves, or go on a scavenger hunt.'],
    ['🎭', 'Pretend play', 'Shops, cafés, doctors – let them run the show.'],
  ],
};
export function alternatives(birth) {
  const m = ageInMonths(birth);
  return m == null || m < 12 ? ALT.baby : m < 48 ? ALT.toddler : ALT.child;
}

export const TV_TIPS = [
  'Give a 5-minute warning before the telly goes off, then follow through calmly.',
  'Use a timer they can see – "when it rings, we turn it off and go to the park".',
  'Have the next thing ready (a snack, a game, going outside) so switching off has something to look forward to.',
  'Keep TV off during meals and in the hour before bed.',
  'Swap some screen time for audiobooks or music – still calm, but more imagination.',
  'Watch together when you can and chat about it. It counts for more.',
  'Cut down gradually – 10 minutes less each week is easier than going cold turkey.',
  'Be kind to yourself: some days the telly is what gets everyone through, and that\'s OK.',
];

// ---------- play ----------
export const PLAY_KINDS = [
  { id: 'tummy', label: 'Tummy time', icon: '🐢', baby: true },
  { id: 'floor', label: 'Floor play', icon: '🧸' },
  { id: 'outdoor', label: 'Outdoors', icon: '🌳' },
  { id: 'active', label: 'Active / running', icon: '🏃' },
  { id: 'build', label: 'Building', icon: '🧱' },
  { id: 'sensory', label: 'Sensory', icon: '🫧' },
  { id: 'messy', label: 'Messy / arts', icon: '🎨' },
  { id: 'music', label: 'Music & dance', icon: '🎶' },
  { id: 'pretend', label: 'Pretend play', icon: '🎭' },
  { id: 'puzzle', label: 'Puzzles & games', icon: '🧩' },
  { id: 'water', label: 'Water / bath', icon: '🛁' },
  { id: 'social', label: 'Playdate / group', icon: '👫' },
];

/** Daily activity target in minutes and what it measures. */
export function playGuidance(birth) {
  const m = ageInMonths(birth);
  if (m == null || m < 12) return { goal: 30, kind: 'tummy', what: 'tummy time', why: 'The WHO suggests at least 30 minutes of tummy time a day for babies who aren\'t crawling yet, spread out in short bursts. Other floor play counts too.' };
  if (m < 60) return { goal: 180, kind: null, what: 'active play', why: 'The WHO suggests at least 3 hours of physical activity a day for 1–4 year olds, spread through the day. Any moving around counts – it all adds up.' };
  return { goal: 60, kind: null, what: 'active play', why: 'At least an hour a day of moving about for school-age children.' };
}

const IDEAS = {
  baby: [
    'Tummy time on your chest counts – lie back and chat to them.',
    'Roll a ball slowly in front of them and let them track it.',
    'Crinkly paper, a wooden spoon or a scarf can be more exciting than any toy.',
    'Play peekaboo with a muslin.',
    'Narrate what you\'re doing – "now we\'re putting the socks on!" It\'s all language.',
    'Blow bubbles and let them watch them float and pop.',
    'Gently cycle their legs and sing a rhyme.',
  ],
  toddler: [
    'Fill a tray with rice or pasta and some cups and spoons.',
    'Make a mini obstacle course from cushions.',
    'Hide a toy and play hot and cold.',
    'Paint with water on the wall outside – no mess!',
    'Sing "row your boat" sitting face to face.',
    'Have a teddy bears\' picnic.',
    'Post things through a slot in a cardboard box.',
    'Go on a colour hunt: "find something red!"',
  ],
  child: [
    'Build a marble run from loo-roll tubes.',
    'Make up a story together, one sentence each.',
    'Bake something simple and let them measure.',
    'Have a mini sports day in the garden.',
    'Do a scavenger hunt round the house.',
    'Build the tallest tower you can from anything.',
  ],
};
export function playIdeas(birth) {
  const m = ageInMonths(birth);
  return m == null || m < 12 ? IDEAS.baby : m < 48 ? IDEAS.toddler : IDEAS.child;
}

export const PLAY_TIPS = [
  'Little and often counts – a few minutes at a time adds up across the day.',
  'Follow their lead: watch what they\'re interested in and join in with that.',
  'You don\'t need special toys. Pans, boxes and scarves are brilliant.',
  'It\'s OK to feel awkward or bored playing – most parents do. Chatting about what they\'re doing is play too.',
  'Everyday jobs can be play: sorting washing, unpacking shopping, splashing at the sink.',
  'If tummy time makes them cross, try a minute or two at a time, or on your chest.',
];

// ---------- books ----------
export const BOOK_COLOURS = ['#f9a8d4', '#7dd3fc', '#fcd34d', '#86efac', '#c4b5fd', '#fdba74', '#fca5a5', '#5eead4'];
export const BOOK_EMOJI = ['📕', '📗', '📘', '📙', '🐛', '🐻', '🦁', '🐰', '🦕', '🚂', '🌙', '🐟', '🦉', '🐘', '🍓', '🚀'];
export const HOUR_MS = HOUR;
