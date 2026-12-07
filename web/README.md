# PLAIT member app prototype

A clickable prototype of the PLAIT member app in a phone frame, with a side panel to start a flow or jump to a screen. All data is sample data.

## Run it

```sh
cd web
npm install
npm run dev      # local dev server
npm run build    # static build in dist/
```

## Layout

```
index.html              page shell: guide panel, phone frame, dialogs
src/main.js             entry: loads modules, exposes them for inline handlers, first render
src/styles.css          all styles
src/assets/             PLAIT mark, wordmark, braid texture
src/lib/
  icons.js              icon paths, strand icons, pillars (Move / Mend / Mind / Maintain)
  data.js               intake questions, goals, classes, services, schedule, WODs
  state.js              app state `S`, scoring, targets
  core.js               routing (`go`), rendering, tab bar, sheets, toasts, motion
  visuals.js            rings, weave, radar, scorecards, strand meters
  calendar.js           date picker dialog
  demo.js               demo entry points (`demo('member')`, sample member "Maya")
  demo-menu.js          the "Screens" menu on small screens
src/screens/            one file per area; each adds screens to the SCR registry
  onboarding.js         welcome → signup → intake → goals → why → diagnostics → results → plan ready
  home.js  plan.js  book.js  train.js  profile.js
public/member/          the "PLAIT profile" page shown in an iframe on the Progress screen
                        (generated output, vendored as-is with its React/three.js runtime)
```

## How screens work

Each screen is a function returning an HTML string, registered on `SCR`:

```js
SCR.wallet = () => `${tbar('Wallet', "go('profile')")} ...`;
```

`go('wallet')` sets `S.screen` and re-renders. Buttons use inline handlers (`onclick="go('plan')"`), so `main.js` exposes every module export on `window`. To add a screen, add an `SCR.name` function in the relevant file in `src/screens/` and link to it with `go('name')`.
