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
import * as memberProfile from './screens/memberProfile.js';
import * as weaver from './screens/weaver.js';
import * as live from './lib/live.js';
import * as demo from './lib/demo.js';
import * as calendar from './lib/calendar.js';
import * as diane from './screens/diane.js';
import * as dianeQr from './screens/diane-qr.js';
import './lib/demo-menu.js';

// Screens render HTML strings with inline handlers (onclick="go('plan')"),
// which run in global scope. Expose every module export on window for them.
for (const mod of [icons, data, state, core, visuals, registry, onboarding, home, plan, book, train, profile, memberProfile, weaver, live, demo, calendar, diane, dianeQr]) {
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

// Diane's stage demo survives a reload; otherwise start as before.
// Diane is the only member in this demo: restore her saved state, or start her fresh on Home.
if (!diane.restoreDiane()) diane.startDiane();
live.renderSignin();
live.restoreLive();
