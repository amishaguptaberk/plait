import './styles.css';

import * as icons from './lib/icons.js';
import * as data from './lib/data.js';
import * as state from './lib/state.js';
import * as core from './lib/core.js';
import * as visuals from './lib/visuals.js';
import * as registry from './screens/registry.js';
import * as onboarding from './screens/onboarding.js';
import * as home from './screens/home.js';
import * as plan from './screens/plan.js';
import * as book from './screens/book.js';
import * as train from './screens/train.js';
import * as profile from './screens/profile.js';
import * as weaver from './screens/weaver.js';
import * as live from './lib/live.js';
import * as demo from './lib/demo.js';
import * as assessment from './lib/assessment.js';
import * as calendar from './lib/calendar.js';
import * as catalog from './lib/catalog.js';
import * as week from './lib/week.js';
import * as today from './lib/today.js';
import './lib/demo-menu.js';

// Screens render HTML strings with inline handlers (onclick="go('plan')"),
// which run in global scope. Expose every module export on window for them.
for (const mod of [icons, data, state, core, visuals, registry, onboarding, home, plan, book, train, profile, weaver, live, demo, calendar, assessment, catalog, week, today]) {
  for (const [name, value] of Object.entries(mod)) {
    if (name !== 'S') window[name] = value;
  }
}

// `S` is the app state. Handlers both read it and replace it (S=fresh()).
Object.defineProperty(window, 'S', {
  get: () => state.S,
  set: state.setState,
  configurable: true,
});

core.render();
if (state.S.screen === 'welcome') onboarding.playSplash();
live.renderSignin();
live.restoreLive();
