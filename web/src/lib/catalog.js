import * as api from '../api/client.js';
import { rerender } from './core.js';
import { ensureSignedIn } from './assessment.js';
import { handleAuthError } from './live.js';

/* ---------- B3: the activity catalog comes from the API (sample data, no booking) ---------- */
let items = null;
let loading = null;
let message = '';
export const catalogItems = () => items;
export const catalogMessage = () => message;
export const activityById = id => items?.find(a => a.id === id);

export function loadCatalog() {
  if (items) return Promise.resolve(items);
  loading ??= (async () => {
    if (!(await ensureSignedIn())) throw { kind: 'unreachable' };
    const data = await api.get('/catalog');
    items = data.activities;
    message = '';
    return items;
  })().catch(err => {
    if (!handleAuthError(err)) message = err?.kind === 'unreachable' ? 'The club schedule needs the API running.' : 'Could not load the club schedule.';
    throw err;
  }).finally(() => { loading = null; });
  return loading;
}

/** True when the catalog is ready; otherwise starts loading it and renders again when done. */
export function needCatalog() {
  if (items) return true;
  if (!loading) loadCatalog().then(rerender, rerender);
  return false;
}

export const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** "17:15" → "5:15 PM" */
export function clock(t) {
  const [h, m] = t.split(':').map(Number);
  return `${(h + 11) % 12 + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function costLabel(cost) {
  switch (cost.type) {
    case 'included': return 'Included';
    case 'free': return 'Free';
    case 'add_on_daily': return `Mend add-on · ${cost.per_day} a day, else ${cost.credits} credits`;
    case 'add_on_allowance': return `Mend add-on · ${cost.units} unit${cost.units === 1 ? '' : 's'}, else ${cost.credits} credits`;
    case 'credits': return `${cost.credits} credits · $${cost.credits * 10}`;
    case 'usd': return `$${cost.usd}`;
    default: return '';
  }
}

export const WHERE_LABEL = { at_plait: 'At Plait', outdoors: 'Outdoors', on_your_own: 'On your own' };
export const DIFFICULTY_LABEL = { easy: 'Easy', moderate: 'Moderate', hard: 'Hard' };
