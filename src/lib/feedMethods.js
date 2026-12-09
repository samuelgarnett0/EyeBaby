// Which ways of feeding this child uses. Unused ones are hidden everywhere
// (Feed tab, Quick log, widgets) and can be switched back on any time.
import { getState, updateSettings } from './store.js';

export const METHODS = [
  { id: 'breast', icon: '🤱', label: 'Breast', long: 'Breastfeeding' },
  { id: 'bottle', icon: '🍼', label: 'Bottle', long: 'Bottle' },
  { id: 'pump', icon: '💧', label: 'Pump', long: 'Pumping' },
  { id: 'solids', icon: '🥣', label: 'Solids', long: 'Solids' },
];

export function feedMethods(s = getState(), childId = s.baby?.id) {
  const m = s.settings.feedMethods?.[childId] || {};
  return Object.fromEntries(METHODS.map((x) => [x.id, m[x.id] !== false]));
}
export const methodOn = (s, id) => feedMethods(s)[id];

export function setFeedMethod(id, on, s = getState()) {
  const cur = feedMethods(s);
  const next = { ...cur, [id]: on };
  if (!Object.values(next).some(Boolean)) return false;   // keep at least one
  updateSettings({ feedMethods: { ...(s.settings.feedMethods || {}), [s.baby.id]: next } });
  return true;
}
