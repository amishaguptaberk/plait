import './styles.css';

import * as icons from './lib/icons.js';
import * as data from './lib/data.js';
import * as state from './lib/state.js';
import * as core from './lib/core.js';
import * as visuals from './lib/visuals.js';
import * as registry from './screens/registry.js';
import * as onboarding from './screens/onboarding.js';
import * as origOnboarding from './screens/orig-onboarding.js';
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
import * as dianeIntake from './screens/diane-intake.js';
import * as dianeOnboard from './screens/diane-onboard.js';
import * as dianeJourney from './screens/diane-journey.js';
import * as dianeMemo from './screens/diane-memo.js';
import * as dianeGuide from './screens/diane-guide.js';
import * as dianeWeaver from './screens/diane-weaver.js';
import * as dianeFind from './screens/diane-find.js';
import * as dianeLeah from './screens/diane-leah.js';
import * as dianeOura from './screens/diane-oura.js';
import * as dianeFilm from './screens/diane-film.js';
import * as dianeRecords from './screens/diane-records.js';
import * as dianeWhy from './screens/diane-why.js';
import * as dianeAgent from './screens/diane-agent.js';
import './lib/demo-menu.js';

// Screens render HTML strings with inline handlers (onclick="go('plan')"),
// which run in global scope. Expose every module export on window for them.
for (const mod of [icons, data, state, core, visuals, registry, onboarding, origOnboarding, home, plan, book, train, profile, memberProfile, weaver, live, demo, calendar, diane, dianeQr, dianeIntake, dianeWeaver, dianeFind, dianeLeah, dianeOura, dianeFilm, dianeRecords, dianeWhy, dianeAgent, dianeOnboard, dianeJourney, dianeMemo, dianeGuide]) {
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
// A fresh browser (or Reset demo) opens the same baseline: the start screen, Mon, Sep 28.
if (!diane.restoreDiane()) diane.startDiane({ entry: true });
live.renderSignin();
live.restoreLive();

// Presenter controls (launcher, clock, reset, failure switches) stay hidden for public visitors.
const presenterOn = new URLSearchParams(location.search).get('presenter') === '1' || localStorage.getItem('plait-presenter') === '1';
document.body.classList.toggle('presenter', presenterOn);
document.querySelector('.presenter-toggle')?.setAttribute('aria-expanded', String(presenterOn));
window.togglePresenter = () => {
  const on = !document.body.classList.contains('presenter');
  document.body.classList.toggle('presenter', on);
  try { localStorage.setItem('plait-presenter', on ? '1' : '0'); } catch { /* ignore */ }
  document.querySelector('.presenter-toggle')?.setAttribute('aria-expanded', String(on));
};
