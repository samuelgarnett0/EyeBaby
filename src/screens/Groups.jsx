// Group pages: one tile in More holding several pages as tabs (Growing, Family life).
// Each page keeps its own screen; inside a group its title row is tucked away so the group's header leads.
import { useState } from 'preact/hooks';
import { useStore } from '../lib/store.js';
import { navigate } from '../lib/nav.js';
import { haptic } from '../lib/native.js';
import { ChildChip } from './Children.jsx';
import { PAGES, groupMembers, GrowthScreen } from './More.jsx';
import { MilestonesScreen } from './Milestones.jsx';
import { DevelopmentScreen } from './Development.jsx';
import { SchoolScreen } from './School.jsx';
import { OccasionsScreen } from './Occasions.jsx';

const INNER = { milestones: MilestonesScreen, growth: GrowthScreen, progress: DevelopmentScreen, school: SchoolScreen, occasions: OccasionsScreen };
const TAB_LABEL = { school: (s) => (s.baby.school?.type === 'nursery' ? 'Nursery' : 'School') };
const last = {};
/** Open a group page on one of its tabs. */
export function openGroupTab(group, tab) { last[group] = tab; navigate(group); }

function GroupScreen({ id }) {
  const s = useStore();
  const g = PAGES.find((p) => p.id === id);
  const tabs = groupMembers(s, id);
  const [tab, setTab] = useState(() => last[id] || tabs[0]?.id);
  const cur = tabs.some((t) => t.id === tab) ? tab : tabs[0]?.id;
  const Inner = INNER[cur];
  return (
    <div class="screen group-screen">
      <header class="screen-head"><h1>{g.label}</h1><ChildChip /></header>
      {tabs.length > 1 && (
        <div class="scroll-tabs" role="tablist">
          {tabs.map((t) => (
            <button type="button" role="tab" key={t.id} class={`chip ${cur === t.id ? 'on' : ''}`} aria-selected={cur === t.id}
              onClick={(e) => { haptic('light'); last[id] = t.id; setTab(t.id); e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); }}>
              {t.emoji} {TAB_LABEL[t.id]?.(s) || t.label}
            </button>
          ))}
        </div>
      )}
      <div class="group-body" key={cur}>{Inner ? <Inner /> : null}</div>
    </div>
  );
}

export const GrowingScreen = () => <GroupScreen id="growing" />;
export const FamilyLifeScreen = () => <GroupScreen id="family" />;
