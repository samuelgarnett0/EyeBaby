// Symptom helper: a step-by-step yes/no questionnaire based on NHS advice for babies and children.
// It is NOT a diagnosis. It points parents to the right level of help and to the NHS page for
// conditions that fit, and always defers to the parent's instinct.
//
// Each question: { id, q, help?, when?(ctx), yes?: effect, no?: effect }
// effect: { u: urgency (or fn(ctx)), c: { condition: points }, why: text (or fn(ctx)) }
// ctx: { m: age in months (null if unknown), a: { [id]: true|false } }

export const LEVELS = ['home', 'pharmacy', 'gp', 'urgent', 'ae', '999'];
export const rank = (u) => LEVELS.indexOf(u);

export const ADVICE = {
  '999': { icon: '🚨', title: 'Call 999 or go to A&E now', text: 'These can be signs of a serious illness that needs help straight away.', tel: '999', cls: 'danger' },
  ae: { icon: '🏥', title: 'Go to A&E now', text: 'This needs to be checked in person today at A&E. If they get worse on the way, call 999.', tel: '999', cls: 'danger' },
  urgent: { icon: '📞', title: 'Get help today: call NHS 111 or your GP now', text: 'Don\'t wait to see if it passes. 111 is free, open 24 hours, and can book you in to be seen. You can also use 111 online.', tel: '111', link: 'https://111.nhs.uk/', cls: 'warn' },
  gp: { icon: '🩺', title: 'Book to see your GP', text: 'Ask for an appointment in the next day or two. If you can\'t get one, or things get worse, call 111.', cls: 'info' },
  pharmacy: { icon: '💊', title: 'Ask a pharmacist', text: 'A pharmacist can look and advise on treatment without an appointment, and will tell you if you need to see a GP.', cls: 'info' },
  home: { icon: '🏡', title: 'Usually OK to look after at home', text: 'Rest, plenty of fluids (keep up milk feeds for babies), and keep an eye on them. Get help if they get worse or you\'re worried.', cls: 'ok' },
};

// NHS pages. A–Z fallback is offered next to every link in case a page moves.
export const NHS_AZ = 'https://www.nhs.uk/conditions/';
const nhs = (path) => `https://www.nhs.uk/conditions/${path}/`;
export const CONDITIONS = {
  fever: { name: 'High temperature (fever) in children', url: nhs('fever-in-children'), blurb: 'Very common and usually caused by an infection the body is fighting off.' },
  sepsis: { name: 'Sepsis', url: nhs('sepsis'), blurb: 'A rare but serious reaction to an infection. Trust your instinct if they seem very unwell.' },
  meningitis: { name: 'Meningitis', url: nhs('meningitis'), blurb: 'Infection of the lining of the brain and spinal cord – an emergency.' },
  cold: { name: 'Common cold', url: nhs('common-cold'), blurb: 'Runny nose, sneezing and a cough – usually better in 1 to 2 weeks.' },
  flu: { name: 'Flu', url: nhs('flu'), blurb: 'Comes on quickly with a high temperature, aches and tiredness.' },
  cough: { name: 'Cough', url: nhs('cough'), blurb: 'Most coughs clear up within 3 weeks.' },
  bronchiolitis: { name: 'Bronchiolitis', url: nhs('bronchiolitis'), blurb: 'A common chest infection in babies under 1, starting like a cold.' },
  croup: { name: 'Croup', url: nhs('croup'), blurb: 'A barking cough and noisy breathing, often worse at night.' },
  pneumonia: { name: 'Pneumonia', url: nhs('pneumonia'), blurb: 'Infection in the lungs – fast breathing, cough and high temperature.' },
  whooping: { name: 'Whooping cough', url: nhs('whooping-cough'), blurb: 'Long coughing fits, sometimes with a "whoop". Serious in young babies.' },
  asthma: { name: 'Asthma', url: nhs('asthma'), blurb: 'Wheezing, coughing and breathlessness that comes and goes.' },
  ear: { name: 'Ear infections', url: nhs('ear-infections'), blurb: 'Common in young children and usually clear up within 3 days.' },
  tonsillitis: { name: 'Tonsillitis', url: nhs('tonsillitis'), blurb: 'Sore throat and swollen tonsils, usually better in a week.' },
  sorethroat: { name: 'Sore throat', url: nhs('sore-throat'), blurb: 'Usually caused by a virus and better within a week.' },
  scarlet: { name: 'Scarlet fever', url: nhs('scarlet-fever'), blurb: 'A sandpapery rash with a sore throat – needs to see a GP for treatment.' },
  hfm: { name: 'Hand, foot and mouth disease', url: nhs('hand-foot-mouth-disease'), blurb: 'Mouth ulcers and spots on the hands and feet – usually mild.' },
  chickenpox: { name: 'Chickenpox', url: nhs('chickenpox'), blurb: 'Itchy spots that blister then scab over.' },
  measles: { name: 'Measles', url: nhs('measles'), blurb: 'Cold-like symptoms then a blotchy rash. Very catching – phone before visiting a GP.' },
  slapped: { name: 'Slapped cheek syndrome', url: nhs('slapped-cheek-syndrome'), blurb: 'Bright red cheeks then a lacy rash – usually mild.' },
  hives: { name: 'Hives', url: nhs('hives'), blurb: 'A raised, itchy rash, often an allergic reaction, that usually settles within days.' },
  nappyrash: { name: 'Nappy rash', url: nhs('nappy-rash'), blurb: 'Sore, red skin in the nappy area – usually clears with care at home.' },
  eczema: { name: 'Atopic eczema', url: nhs('atopic-eczema'), blurb: 'Dry, itchy, cracked skin that comes and goes.' },
  impetigo: { name: 'Impetigo', url: nhs('impetigo'), blurb: 'A skin infection with crusty, golden-brown patches – needs treatment.' },
  cradlecap: { name: 'Cradle cap', url: nhs('cradle-cap'), blurb: 'Greasy, scaly patches on a baby\'s scalp – harmless.' },
  heatrash: { name: 'Heat rash (prickly heat)', url: nhs('heat-rash-prickly-heat'), blurb: 'Tiny spots after getting hot – settles once they cool down.' },
  rashes: { name: 'Rashes in babies and children', url: nhs('rashes-babies-and-children'), blurb: 'A guide to the most common rashes.' },
  cellulitis: { name: 'Cellulitis', url: nhs('cellulitis'), blurb: 'A skin infection – red, hot, swollen and painful skin.' },
  gastro: { name: 'Diarrhoea and vomiting', url: nhs('diarrhoea-and-vomiting'), blurb: 'Usually a tummy bug that settles in a few days.' },
  dehydration: { name: 'Dehydration', url: nhs('dehydration'), blurb: 'Losing more fluid than they\'re taking in – babies can become dehydrated quickly.' },
  pyloric: { name: 'Pyloric stenosis', url: nhs('pyloric-stenosis'), blurb: 'Forceful vomiting after feeds in young babies – needs to be checked.' },
  appendicitis: { name: 'Appendicitis', url: nhs('appendicitis'), blurb: 'Tummy pain that often moves to the lower right and gets worse.' },
  reflux: { name: 'Reflux in babies', url: nhs('reflux-in-babies'), blurb: 'Bringing milk back up – common and usually improves by 1 year.' },
  colic: { name: 'Colic', url: nhs('colic'), blurb: 'Long bouts of crying in an otherwise healthy baby.' },
  constipation: { name: 'Constipation', url: nhs('constipation'), blurb: 'Hard poos or pooing less often than usual.' },
  foodallergy: { name: 'Food allergy', url: nhs('food-allergy'), blurb: 'A reaction soon after eating a particular food.' },
  uti: { name: 'Urinary tract infections (UTIs)', url: nhs('urinary-tract-infections-utis'), blurb: 'Pain when weeing, smelly wee or a high temperature – needs a GP.' },
  conjunctivitis: { name: 'Conjunctivitis', url: nhs('conjunctivitis'), blurb: 'Red, sticky eyes – usually clears up in a couple of weeks.' },
  thrush: { name: 'Oral thrush', url: nhs('oral-thrush-mouth-thrush'), blurb: 'White patches in the mouth – easily treated.' },
  teething: { name: 'Teething', url: 'https://www.nhs.uk/baby/babys-development/teething/baby-teething-symptoms/', blurb: 'Sore gums, dribbling and chewing – can be helped at home.' },
  jaundice: { name: 'Newborn jaundice', url: nhs('jaundice-newborn'), blurb: 'Yellowing of the skin or eyes in new babies – needs checking.' },
  hernia: { name: 'Hernia', url: nhs('hernia'), blurb: 'A lump in the groin or tummy – painful ones need urgent help.' },
  kawasaki: { name: 'Kawasaki disease', url: nhs('kawasaki-disease'), blurb: 'Rare. A high temperature lasting 5 days or more with red eyes, rash or red lips.' },
  headinjury: { name: 'Head injury and concussion', url: nhs('head-injury-and-concussion'), blurb: 'Most bumps are minor, but some signs need A&E.' },
  burns: { name: 'Burns and scalds', url: nhs('burns-and-scalds'), blurb: 'Cool under cool running water for 20 minutes.' },
  poisoning: { name: 'Poisoning', url: nhs('poisoning'), blurb: 'Swallowing medicines, chemicals, batteries or magnets.' },
  sprains: { name: 'Sprains and strains', url: nhs('sprains-and-strains'), blurb: 'Bumps and twisted joints – see A&E if they can\'t use the limb.' },
  bites: { name: 'Insect bites and stings', url: nhs('insect-bites-and-stings'), blurb: 'Usually just red, swollen and itchy for a few days.' },
  febrile: { name: 'Febrile seizures', url: nhs('febrile-seizures'), blurb: 'Fits caused by a high temperature in young children.' },
  anaphylaxis: { name: 'Anaphylaxis', url: nhs('anaphylaxis'), blurb: 'A severe allergic reaction – always an emergency.' },
};

// ---------- red flags: asked first, any "yes" stops and says 999 ----------
export const RED_FLAGS = [
  { id: 'rf_breath', q: 'Are they struggling to breathe?', help: 'Grunting, very fast breathing, the skin sucking in under the ribs or at the neck, or pauses in breathing.', c: { bronchiolitis: 1, pneumonia: 1 } },
  { id: 'rf_colour', q: 'Is their skin, lips or tongue blue, grey, or very pale and blotchy?', help: 'On brown or black skin, check the palms of the hands, soles of the feet and inside the lips.', c: { sepsis: 2 } },
  { id: 'rf_wake', q: 'Are they floppy, unresponsive, or very hard to wake?', help: 'Not responding to you like they normally would, or very difficult to keep awake.', c: { sepsis: 2, meningitis: 1 } },
  { id: 'rf_fit', q: 'Are they having a fit (seizure), or have they just had one for the first time?', help: 'Shaking or jerking, stiffness, or staring and not responding.', c: { febrile: 3 } },
  { id: 'rf_rash', q: 'Is there a rash that does NOT fade when you press a glass against it?', help: 'Press the side of a clear glass firmly on the rash. If you can still see the spots through the glass, it\'s an emergency.', c: { meningitis: 3, sepsis: 3 } },
  { id: 'rf_neck', q: 'Do they have a stiff neck, or does bright light hurt their eyes?', help: 'They may not want to look down at their tummy or toes.', c: { meningitis: 3 } },
  { id: 'rf_allergy', q: 'Has their face, lips, tongue or throat suddenly swollen, or are they wheezy or struggling after eating something or being stung?', help: 'Use their adrenaline auto-injector if they have one.', c: { anaphylaxis: 5 } },
  { id: 'rf_cry', q: 'Are they making a weak, high-pitched or constant cry that\'s not like their normal cry?', help: 'A cry that sounds very different from usual and won\'t stop.', c: { sepsis: 2, meningitis: 1 } },
];

export const CATEGORIES = [
  { id: 'fever', icon: '🌡️', label: 'High temperature', sub: 'Hot, shivery, feverish' },
  { id: 'breath', icon: '😮‍💨', label: 'Cough, cold or breathing', sub: 'Cough, runny nose, wheeze' },
  { id: 'tummy', icon: '🤢', label: 'Sick, poo or tummy pain', sub: 'Vomiting, diarrhoea, constipation' },
  { id: 'skin', icon: '🔴', label: 'Rash or skin', sub: 'Spots, blotches, sore skin' },
  { id: 'ent', icon: '👂', label: 'Ears, throat, eyes or mouth', sub: 'Earache, sore throat, sticky eye' },
  { id: 'cry', icon: '😭', label: 'Crying, unsettled or not feeding', sub: 'Hard to settle, feeding less' },
  { id: 'injury', icon: '🩹', label: 'Bump, burn or swallowed something', sub: 'Falls, head bumps, burns, batteries' },
];

const QUESTIONS = {
  fever: [
    { id: 'f38', q: 'Is their temperature 38°C or higher?', help: 'Use a digital thermometer under the arm (under-5s). If you don\'t have one, they may feel hotter than usual on the chest, back or tummy.', yes: { c: { fever: 3 } } },
    { id: 'f39', q: 'Is it 39°C or higher?', when: ({ m, a }) => a.f38 && m != null && m >= 3 && m < 6, yes: { u: 'urgent', why: 'Babies aged 3 to 6 months with a temperature of 39°C or higher need to be checked urgently.' } },
    { id: 'f5', q: 'Has the high temperature lasted 5 days or more?', yes: { u: 'urgent', c: { kawasaki: 1 }, why: 'A high temperature lasting 5 days or more needs to be checked.' } },
    { id: 'fmeds', q: 'Is the temperature not coming down with paracetamol or ibuprofen?', help: 'Or they still seem distressed after a dose.', yes: { u: 'urgent', why: 'A temperature that doesn\'t come down with paracetamol or ibuprofen needs advice from 111 or a GP.' } },
    { id: 'fcold', q: 'Do they also have a runny nose, sneezing or a cough?', yes: { c: { cold: 3, flu: 1 } } },
    { id: 'fear', q: 'Are they pulling or rubbing an ear, or saying it hurts?', yes: { c: { ear: 4 } } },
    { id: 'fthroat', q: 'Do they have a sore throat, or not want to swallow?', yes: { c: { tonsillitis: 3, sorethroat: 2, scarlet: 1 } } },
    { id: 'fwee', q: 'Pain or crying when weeing, smelly wee, or wetting again after being dry?', yes: { u: 'gp', c: { uti: 5 }, why: 'Possible urine infection – these need a urine test and often antibiotics.' } },
    { id: 'frash', q: 'Is there a rash too (one that fades under a glass)?', yes: { c: { measles: 1, chickenpox: 1, scarlet: 1, hfm: 1 } } },
    { id: 'faches', q: 'Did it come on suddenly, with aches, tiredness or a headache?', when: ({ m }) => m == null || m >= 24, yes: { c: { flu: 4 } } },
  ],
  breath: [
    { id: 'bfast', q: 'Are they breathing faster than usual, or working harder to breathe (but not struggling)?', yes: { u: 'urgent', c: { bronchiolitis: 2, pneumonia: 2, asthma: 1 }, why: 'Faster or harder breathing needs checking today.' } },
    { id: 'bbark', q: 'A barking, seal-like cough or a hoarse voice?', yes: { c: { croup: 5 } } },
    { id: 'bstridor', q: 'A harsh, high-pitched noise when they breathe in, even when calm?', when: ({ a }) => a.bbark, yes: { u: 'urgent', c: { croup: 2 }, why: 'Noisy breathing in (stridor) while calm can mean the airway is narrowing.' } },
    { id: 'bstart', q: 'Did it start like a cold, then a cough, and now they\'re feeding less?', when: ({ m }) => m != null && m < 12, yes: { c: { bronchiolitis: 4 } } },
    { id: 'bhalf', q: 'Have they taken less than half their usual amount over the last 2 or 3 feeds?', when: ({ m }) => m != null && m < 12, yes: { u: 'urgent', c: { dehydration: 1 }, why: 'Babies who are feeding much less than usual can become dehydrated quickly.' } },
    { id: 'bwhoop', q: 'Long coughing fits, maybe with a "whoop" or being sick afterwards?', yes: { u: ({ m }) => (m != null && m < 6 ? 'urgent' : 'gp'), c: { whooping: 5 }, why: ({ m }) => (m != null && m < 6 ? 'Whooping cough can be serious in babies under 6 months.' : 'Possible whooping cough – this needs a GP.') } },
    { id: 'bwheeze', q: 'A whistling sound when they breathe out (wheezing)?', yes: { u: 'gp', c: { asthma: 3, bronchiolitis: 1 } } },
    { id: 'bfever', q: 'Do they have a high temperature too?', yes: { c: { pneumonia: 1, flu: 2, cold: 1, fever: 1 } } },
    { id: 'blong', q: 'Has the cough lasted 3 weeks or more?', yes: { u: 'gp', c: { cough: 2 }, why: 'A cough that lasts more than 3 weeks should be checked by a GP.' } },
  ],
  tummy: [
    { id: 'tgreen', q: 'Is their sick green or yellow-green?', yes: { u: '999', why: 'Green (bile) vomit can mean a blockage in the gut.' } },
    { id: 'tbloodv', q: 'Is there blood in their sick, or does it look like coffee grounds?', yes: { u: '999', why: 'Blood in vomit needs help straight away.' } },
    { id: 'tbloodp', q: 'Is there blood in their poo?', yes: { u: 'urgent', why: 'Blood in poo needs to be checked today.' } },
    { id: 'tproj', q: 'Forceful (projectile) vomiting after feeds, and hungry again straight away?', when: ({ m }) => m != null && m < 4, yes: { u: 'urgent', c: { pyloric: 5 }, why: 'Projectile vomiting in a young baby needs checking for pyloric stenosis.' } },
    { id: 'tlong', q: 'Have they been sick for more than 2 days, or had diarrhoea for more than 7 days?', yes: { u: 'urgent', why: 'Vomiting for more than 2 days or diarrhoea for more than 7 days needs advice.' } },
    { id: 'tsudden', q: 'Did it start suddenly, or is someone around them poorly with the same?', yes: { c: { gastro: 4 } } },
    { id: 'tpain', q: 'Do they have bad tummy pain that won\'t go away or keeps getting worse?', yes: { u: 'urgent', c: { appendicitis: 2 }, why: 'Tummy pain that keeps getting worse needs checking today.' } },
    { id: 'tright', q: 'Is the pain low down on the right, or worse when they move, cough or walk?', when: ({ a }) => a.tpain, yes: { u: 'urgent', c: { appendicitis: 4 }, why: 'Pain on the lower right can be appendicitis.' } },
    { id: 'treflux', q: 'Small amounts of milk coming back up after feeds, but otherwise happy and growing well?', when: ({ m }) => m != null && m < 12, yes: { c: { reflux: 5 } } },
    { id: 'tfood', q: 'Did it start soon after eating a new food?', yes: { u: 'gp', c: { foodallergy: 4 }, why: 'Symptoms after a new food could be an allergy – talk to your GP before giving it again.' } },
    { id: 'tconst', q: 'Hard poos, straining, or not pooed for longer than usual?', yes: { u: ({ m }) => (m != null && m < 12 ? 'gp' : 'pharmacy'), c: { constipation: 5 } } },
  ],
  skin: [
    { id: 'sblister', q: 'Itchy spots that turn into blisters, then crust over?', yes: { u: 'pharmacy', c: { chickenpox: 6 } } },
    { id: 'ssand', q: 'A rough, sandpapery rash, with a sore throat, flushed cheeks or a red "strawberry" tongue?', yes: { u: 'gp', c: { scarlet: 6 }, why: 'Scarlet fever needs antibiotics from a GP.' } },
    { id: 'shfm', q: 'Sores or blisters in the mouth, and spots on the hands and feet?', yes: { c: { hfm: 6 } } },
    { id: 'sslap', q: 'Bright red cheeks, then a lacy rash on the body?', yes: { c: { slapped: 6 } } },
    { id: 'smeasles', q: 'High temperature, runny nose and red eyes, then a blotchy rash starting on the face or behind the ears?', yes: { u: 'urgent', c: { measles: 6 }, why: 'Possible measles: call your GP or 111 before going in, as it spreads very easily.' } },
    { id: 'shives', q: 'Raised, itchy red welts that come and go?', yes: { u: 'pharmacy', c: { hives: 5 } } },
    { id: 'snappy', q: 'Red, sore skin in the nappy area?', when: ({ m }) => m == null || m < 36, yes: { u: 'pharmacy', c: { nappyrash: 6 } } },
    { id: 'seczema', q: 'Dry, itchy, cracked patches – often on the cheeks or in skin creases?', yes: { u: 'gp', c: { eczema: 5 } } },
    { id: 'simpetigo', q: 'Crusty, golden-brown patches, often around the nose or mouth?', yes: { u: 'gp', c: { impetigo: 6 }, why: 'Impetigo usually needs a cream or antibiotics.' } },
    { id: 'scradle', q: 'Greasy, yellowish, scaly patches on the scalp?', when: ({ m }) => m == null || m < 24, yes: { c: { cradlecap: 6 } } },
    { id: 'sheat', q: 'Tiny red or clear spots after getting hot or sweaty?', yes: { c: { heatrash: 5 } } },
    { id: 'sspread', q: 'Red, hot, swollen skin that\'s spreading or very painful?', yes: { u: 'urgent', c: { cellulitis: 5 }, why: 'Spreading, hot, painful skin can be an infection that needs treatment today.' } },
  ],
  ent: [
    { id: 'eear', q: 'Earache, or pulling or rubbing an ear?', yes: { c: { ear: 5 } } },
    { id: 'edisch', q: 'Fluid or pus coming out of the ear?', yes: { u: 'gp', c: { ear: 2 } } },
    { id: 'ethroat', q: 'A sore throat or trouble swallowing?', yes: { c: { tonsillitis: 3, sorethroat: 3 } } },
    { id: 'edrool', q: 'Drooling and unable to swallow at all?', yes: { u: '999', why: 'Not being able to swallow, with drooling, can mean the throat is badly swollen.' } },
    { id: 'eeye', q: 'Red, sticky or gooey eye(s)?', yes: { u: ({ m }) => (m != null && m < 1 ? 'urgent' : 'pharmacy'), c: { conjunctivitis: 6 }, why: ({ m }) => (m != null && m < 1 ? 'Red or sticky eyes in a baby under 4 weeks old need checking urgently.' : '') } },
    { id: 'eswollen', q: 'Is the skin around the eye red, swollen and painful, or does moving the eye hurt?', yes: { u: 'urgent', c: { cellulitis: 4 }, why: 'Swelling around the eye can be an infection that needs treatment today.' } },
    { id: 'ethrush', q: 'White patches in the mouth that don\'t wipe away easily?', yes: { u: 'gp', c: { thrush: 6 } } },
    { id: 'eteeth', q: 'Red, swollen gums, lots of dribbling, chewing on things, or a flushed cheek?', when: ({ m }) => m == null || (m >= 3 && m < 36), yes: { c: { teething: 6 } } },
  ],
  cry: [
    { id: 'ccolic', q: 'Long bouts of crying (often in the evening) when you can\'t settle them, but otherwise well and feeding?', when: ({ m }) => m == null || m < 6, yes: { c: { colic: 5 } } },
    { id: 'carch', q: 'Arching their back, crying or coughing during or after feeds, or bringing milk back up?', when: ({ m }) => m == null || m < 12, yes: { u: 'gp', c: { reflux: 5 } } },
    { id: 'cfeeds', q: 'Feeding or drinking much less than usual?', yes: { u: 'urgent', c: { dehydration: 2 }, why: 'Feeding much less than usual needs advice today.' } },
    { id: 'cgroin', q: 'A swelling or lump in the groin or scrotum, or pain there?', yes: { u: 'ae', c: { hernia: 4 }, why: 'A painful lump in the groin or scrotum needs to be seen straight away.' } },
    { id: 'cconst', q: 'Straining, hard poos, or not pooed for longer than usual?', yes: { u: 'gp', c: { constipation: 5 } } },
    { id: 'cteeth', q: 'Red gums, dribbling, chewing everything, or a flushed cheek?', when: ({ m }) => m == null || (m >= 3 && m < 36), yes: { c: { teething: 5 } } },
    { id: 'cyellow', q: 'Yellowing of the skin or the whites of the eyes?', when: ({ m }) => m == null || m < 2, yes: { u: 'urgent', c: { jaundice: 6 }, why: 'Jaundice in a new baby needs checking – speak to your midwife, health visitor, GP or 111 today.' } },
    { id: 'chot', q: 'Do they feel hot, or have a temperature of 38°C or more?', yes: { c: { fever: 3 } } },
  ],
  injury: [
    { id: 'iko', q: 'After a bump to the head, were they knocked out, even for a moment?', yes: { u: 'ae', c: { headinjury: 5 }, why: 'Being knocked out after a head injury needs checking at A&E.' } },
    { id: 'ihead', q: 'Since a head injury, have they been sick, very sleepy, confused or acting differently?', yes: { u: 'ae', c: { headinjury: 5 }, why: 'These can be signs of a more serious head injury.' } },
    { id: 'ifluid', q: 'Clear fluid or blood coming from their ears or nose after a bump?', yes: { u: 'ae', c: { headinjury: 4 }, why: 'Fluid from the ears or nose after a head injury needs A&E.' } },
    { id: 'ibaby', q: 'Is this a head injury in a baby under 1 year old?', when: ({ m }) => m == null || m < 12, yes: { u: ({ a }) => (a.ibruise ? 'ae' : 'urgent'), c: { headinjury: 4 }, why: 'Head injuries in babies under 1 should be checked.' } },
    { id: 'ibruise', q: 'Is there a bruise, swelling or cut bigger than 5cm on their head?', when: ({ a }) => a.ibaby, yes: { u: 'ae', why: 'A large bruise, swelling or cut on a baby\'s head needs A&E.' } },
    { id: 'ilimb', q: 'Can\'t move or put weight on an arm or leg, or does it look an odd shape?', yes: { u: 'ae', c: { sprains: 3 }, why: 'This could be a broken bone.' } },
    { id: 'iburn', q: 'Have they burnt or scalded themselves?', help: 'First: cool the burn under cool or lukewarm running water for 20 minutes, then cover with cling film.', yes: { u: ({ m }) => (m == null || m < 60 ? 'ae' : 'gp'), c: { burns: 6 }, why: ({ m }) => (m == null || m < 60 ? 'NHS advice is for children under 5 with a burn or scald to be seen in A&E.' : 'Get any burn bigger than their hand, or on the face, hands, feet or genitals, checked at A&E.') } },
    { id: 'iswallow', q: 'Have they swallowed something they shouldn\'t – a button battery, magnets, medicine, or a cleaning product?', yes: { u: 'ae', c: { poisoning: 6 }, why: 'Button batteries and magnets can cause serious damage within hours. Take the packaging with you.' } },
    { id: 'isting', q: 'Bitten or stung, with redness and swelling just around the area?', yes: { u: 'pharmacy', c: { bites: 5 } } },
  ],
};

// Asked at the end of every path.
const GENERAL = [
  { id: 'gdry', q: 'Fewer wet nappies or wees than usual (or none in 12 hours), a dry mouth, or no tears when crying?', help: 'In babies, a sunken soft spot on top of the head is also a sign.', yes: { u: 'urgent', c: { dehydration: 5 }, why: 'Signs of dehydration need advice today, especially in babies.' } },
  { id: 'gself', q: 'Are they much sleepier than usual, or just not themselves in a way that worries you?', yes: { u: 'urgent', c: { sepsis: 1 }, why: 'A child who isn\'t their usual self needs to be checked.' } },
  { id: 'ggut', q: 'Is your gut telling you something is seriously wrong?', help: 'You know your child better than anyone. It\'s always OK to get them checked.', yes: { u: 'urgent', why: 'You know your child best – trust that feeling and get them checked.' } },
];

const BASE = { fever: 'fever', breath: 'cough', tummy: 'gastro', skin: 'rashes', ent: null, cry: null, injury: null };

/** The next unanswered question for this path, or null when done. */
export function nextQuestion(cat, ctx) {
  const list = [...(QUESTIONS[cat] || []), ...GENERAL];
  return list.find((q) => !(q.id in ctx.a) && (!q.when || q.when(ctx))) || null;
}
export const questionCount = (cat, ctx) => [...(QUESTIONS[cat] || []), ...GENERAL].filter((q) => q.id in ctx.a || !q.when || q.when(ctx)).length;
export const findQuestion = (id) => [...RED_FLAGS, ...Object.values(QUESTIONS).flat(), ...GENERAL].find((q) => q.id === id);

const val = (v, ctx) => (typeof v === 'function' ? v(ctx) : v);

/** Turn the answers into an urgency, reasons and a list of possible conditions. */
export function evaluate(cat, ctx) {
  let level = 'home';
  const why = [];
  const score = {};
  const bump = (u, w) => { if (u && rank(u) > rank(level)) level = u; if (w) why.push(w); };
  const add = (c) => Object.entries(c || {}).forEach(([k, p]) => { score[k] = (score[k] || 0) + p; });

  RED_FLAGS.forEach((f) => { if (ctx.a[f.id]) { bump('999', `You answered yes to: “${f.q}”`); add(f.c); } });
  [...(QUESTIONS[cat] || []), ...GENERAL].forEach((q) => {
    if (!(q.id in ctx.a)) return;
    const e = ctx.a[q.id] ? q.yes : q.no;
    if (!e) return;
    bump(val(e.u, ctx), val(e.why, ctx));
    add(e.c);
  });
  // Age rules from NHS fever advice.
  const feverish = ctx.a.f38 || ctx.a.chot || ctx.a.bfever;
  if (ctx.m != null && ctx.m < 3 && feverish) bump('urgent', 'Babies under 3 months with a temperature of 38°C or higher need to be checked urgently – call your GP or 111 now.');
  if (cat === 'fever' && ctx.m != null && ctx.m < 3 && ctx.a.f38 === false) why.push('Under 3 months: if their temperature reaches 38°C, get urgent advice.');

  if (BASE[cat] && !score[BASE[cat]]) score[BASE[cat]] = 1;
  const conds = Object.entries(score).filter(([k]) => CONDITIONS[k]).sort((a, b) => b[1] - a[1]);
  const strong = conds.filter(([, p]) => p >= 3);
  return { level, why: [...new Set(why)].filter(Boolean), conds: (strong.length ? strong : conds).slice(0, 4).map(([k]) => k) };
}

/** Always shown: when to call 999 even if the result says otherwise. */
export const WATCH_FOR = [
  'Struggling to breathe, or breathing that pauses',
  'Blue, grey, pale or blotchy skin, lips or tongue',
  'Floppy, unresponsive or very hard to wake',
  'A fit (seizure)',
  'A rash that doesn\'t fade under a glass',
  'A weak, high-pitched or constant cry that isn\'t like them',
];

export const DISCLAIMER = 'We\'re not doctors. This helper follows NHS advice to point you in the right direction, but it can\'t examine your child and it isn\'t a diagnosis. You know your child best – if your gut says something is wrong, get help, whatever this says.';
