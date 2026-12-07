import * as api from '../api/client.js';
import { seedMember } from './demo.js';
import { go, rerender, esc } from './core.js';
import { S } from './state.js';
import { resetWeaver } from '../screens/weaver.js';
import { resetMyNotes } from '../screens/profile.js';

/* ---------- Live demo sign-in ---------- */
export const ACCOUNTS = [['diane', 'Diane'], ['amisha', 'Amisha'], ['jordan', 'Jordan']];

// me: {id, role, display_name} | null. devTokens: false once the API says the route is absent.
export const live = { me: null, account: null, devTokens: true, message: '' };

api.onApiState(() => {
  const on = api.isSyntheticData();
  const badge = document.getElementById('synth-badge');
  if (badge) badge.hidden = !on;
});

function clearLiveData() {
  resetWeaver();
  resetMyNotes();
}

export function signOutLive(message = '') {
  api.setToken(null);
  live.me = null;
  live.account = null;
  live.message = message;
  clearLiveData();
  renderSignin();
}

/** Called by screens when a request fails with signed_out. */
export function handleAuthError(err) {
  if (err?.kind === 'signed_out') {
    signOutLive('Signed out. Choose an account to sign in again.');
    if (S.screen === 'weaver') rerender();
    return true;
  }
  return false;
}

/** Sign in without leaving the current screen (the app's own login flow uses the demo member). */
export async function signInQuietly(account = 'diane') {
  const { token } = await api.post('/dev/token', { account }).then(r => r.data);
  api.setToken(token);
  live.me = await api.get('/me');
  live.account = account;
  live.message = '';
  renderSignin();
  return live.me;
}

export async function signInAs(account) {
  live.message = 'Signing in…';
  renderSignin();
  clearLiveData();
  try {
    const { token } = await api.post('/dev/token', { account }).then(r => r.data);
    api.setToken(token);
    live.me = await api.get('/me');
    live.account = account;
    live.message = '';
    if (S.assessMsg) { S.assessMsg = ''; rerender(); }
  } catch (err) {
    api.setToken(null);
    live.me = null;
    live.account = null;
    if (err.kind === 'not_found' && err.status === 404) {
      live.devTokens = false; // production API: no demo sign-in
      live.message = '';
    } else if (err.kind === 'unreachable') {
      live.message = 'Live demo data needs the API running';
    } else {
      live.message = 'Could not sign in. Try again.';
    }
    renderSignin();
    return;
  }
  renderSignin();
  if (live.me.role === 'weaver') {
    go('weaver');
  } else {
    seedMember();
    // The signed-in member's name replaces the sample persona's.
    S.user.first = live.me.display_name;
    S.user.last = '';
    go('profile');
  }
}

/** Restore a session after a page reload. Silent when the API is down. */
export async function restoreLive() {
  if (!api.getToken()) { renderSignin(); return; }
  try {
    live.me = await api.get('/me');
    live.account = ACCOUNTS.find(([, name]) => name === live.me.display_name)?.[0] || null;
  } catch {
    api.setToken(null);
  }
  renderSignin();
  // The first render ran before the session was restored; draw live screens again.
  if (live.me && (S.screen === 'weaver' || S.screen === 'profile')) rerender();
}

export function renderSignin() {
  const html = !live.devTokens ? '' : `<div class="grp">Signed in as</div>
    <div class="live-accounts" role="group" aria-label="Demo account">${ACCOUNTS.map(([id, name]) =>
      `<button type="button" class="live-acct${live.account === id ? ' on' : ''}" aria-pressed="${live.account === id}" onclick="signInAs('${id}')">${name}</button>`).join('')}</div>
    <div class="live-msg" role="status">${live.me ? `${esc(live.me.display_name)} · ${live.me.role === 'weaver' ? 'Weaver' : 'Member'}` : esc(live.message)}${live.me && live.message ? ' ' + esc(live.message) : ''}</div>`;
  document.querySelectorAll('.live-signin').forEach(el => { el.innerHTML = html; });
}
