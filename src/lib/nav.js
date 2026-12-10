// Tiny navigation bridge so any screen can open another page.
let impl = () => {};
export const setNavigator = (fn) => { impl = fn; };
export const navigate = (id) => impl(id);

// Full-screen layers (story reader, sleep mode, photo viewer) register here so Android's back button closes them first.
const backs = [];
export function onBack(fn) { backs.push(fn); return () => { const i = backs.lastIndexOf(fn); if (i >= 0) backs.splice(i, 1); }; }
export function runBack() { const f = backs[backs.length - 1]; if (!f) return false; f(); return true; }
