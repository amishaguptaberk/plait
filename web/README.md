# PLAIT member app prototype

A clickable prototype of the PLAIT member app in a phone frame, with a side panel to start a flow or jump to a screen. All data is sample data.

## Run it

```sh
cd web
npm install
npm run dev      # local dev server
npm run build    # static build in dist/
```

## Live demo data (optional)

The Weaver view and the "From your Weaver" notes on the member profile read from the Plait API. The dev server proxies `/api` to the API, so the browser stays on one origin and the API needs no CORS settings.

```sh
# API on its default port: nothing to set
npm run dev
# API somewhere else
PLAIT_API_PROXY_TARGET=http://localhost:8013 npm run dev
```

`PLAIT_API_PROXY_TARGET` defaults to `http://localhost:8000` (it is listed in the repo `.env.example`). The API needs `PLAIT_DEV_TOKEN_SECRET` set to enable the demo sign-in. Use "Signed in as" in the guide panel (or the phone `#screens` dialog) to choose Diane, Amisha or Jordan; Jordan opens the Weaver view and Diane opens her profile. Without the API the rest of the prototype keeps working on sample data. The switcher hides itself when the API has no dev token route. A "Synthetic demo data" pill shows when the API marks its responses as synthetic.

All requests go through `src/api/client.js`; screens never call `fetch` directly.

## Layout

```
index.html              page shell: guide panel, phone frame, dialogs
src/main.js             entry: loads modules, exposes them for inline handlers, first render
src/styles.css          all styles
src/assets/             PLAIT mark, wordmark, braid texture
src/api/client.js       the one module that calls the API (auth header, error mapping)
src/lib/
  icons.js              icon paths, strand icons, pillars (Move / Mend / Mind / Maintain)
  data.js               intake questions, goals, classes, services, schedule, WODs
  state.js              app state `S`, scoring, targets
  core.js               routing (`go`), rendering, tab bar, sheets, toasts, motion
  visuals.js            rings, weave, radar, scorecards, strand meters
  calendar.js           date picker dialog
  live.js               demo sign-in ("Signed in as") and the live session
  demo.js               demo entry points (`demo('member')`, sample member "Maya")
  demo-menu.js          the "Screens" menu on small screens
src/screens/            one file per area; each adds screens to the SCR registry
  onboarding.js         welcome → signup → intake → goals → why → diagnostics → results → plan ready
  home.js  plan.js  book.js  train.js  profile.js  weaver.js
public/member/          the "PLAIT profile" page shown in an iframe on the Progress screen
                        (generated output, vendored as-is with its React/three.js runtime)
```

## How screens work

Each screen is a function returning an HTML string, registered on `SCR`:

```js
SCR.wallet = () => `${tbar('Wallet', "go('profile')")} ...`;
```

`go('wallet')` sets `S.screen` and re-renders. Buttons use inline handlers (`onclick="go('plan')"`), so `main.js` exposes every module export on `window`. To add a screen, add an `SCR.name` function in the relevant file in `src/screens/` and link to it with `go('name')`.
