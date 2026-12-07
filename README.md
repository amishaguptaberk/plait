# Plait

Plait helps members build a strength routine that fits their week.

**[Try the live Diane demo](https://plait-diane-demo.vercel.app/)**

## Demo walkthrough

The demo runs in a phone frame. Diane, her coach Elena, and every record, conversation, price
and outcome are fictional. The demo clock is scripted, so time jumps forward when you use the
presenter controls.

1. Open the demo and tap **Explore with Diane**. You land on Diane's Home on Wed, Oct 21. Tap
   **Skip tour** or **Take a quick tour**.
2. **Talk to Plait, then call.** Tap **Talk to Plait**, then **Call**. Diane says she can't make
   Thursday, and Plait offers Friday at 2:30 or 3:30. The call is scripted with synthesized
   voices: open **Presenter controls** (left of the phone) and use the buttons under
   **Diane's turn** to give her replies, for example **"Two-thirty."** then **"Yes, please."**
   Plait moves the session to Friday. Tap **Hang up**; the call stays in the thread.
3. **Check-in and coach confirmation.** In Presenter controls, tap **Jump to after Friday's
   session**. Switch **View** to **Weaver** (Elena's view) and tap **Show check-in code**. Switch
   **View** back to **Diane**, open **Book**, tap **Check in** on Strength with Elena, enter the
   code and tap **Confirm attendance**. **Open Elena's coach view** then shows the attendance
   confirmed with her code.
4. **Profile → Open memo.** Open **Profile** and tap **Open memo** for a four-card recap of
   Diane's week. Use **Next** and **Back** to move through it. **Time jump: eight weeks** in
   Presenter controls turns it into an eight-week recap.

Presenter controls also include **Reset demo**, more time jumps, and switches that simulate
failures such as a taken slot or an unavailable scheduler. The panel describes the next step at
each point. After Friday, the Plait thread suggests a question about Diane's records. That one
step can use a live model (one try per visitor per day) and otherwise falls back to a scripted
answer.

## Run locally

The live site runs a newer build of Diane's demo than this branch, so use the link above for the
full walkthrough. Locally, `web/` runs the member app prototype on sample data.

### Frontend

Needs Node 20 or later.

```sh
cd web
npm install
npm run dev       # Vite dev server
npm run build     # static build in web/dist
npm run preview   # serve the build
```

The prototype runs on sample data and does not need the backend. The dev server proxies `/api`
to `PLAIT_API_PROXY_TARGET` (default `http://localhost:8000`) for when the API below is running.

### Backend (optional)

Needs Python 3.12+, [uv](https://docs.astral.sh/uv/) and a local Postgres.

```sh
cp .env.example .env.local     # set PLAIT_DEV_TOKEN_SECRET and DATABASE_URL
createdb plait_dev
cd api
uv sync
uv run python -m plait.migrate     # apply migrations (safe to repeat)
uv run python -m plait.demo_data   # seed members plus Diane's synthetic records
uv run uvicorn plait.app:app --port 8000
curl localhost:8000/api/health     # {"status":"ok","database":"reachable"}
```

Settings come from the environment, or from `.env.local` at the repo root. `.env.example` lists
every variable. The ones you need locally:

- `DATABASE_URL`: Postgres connection string.
- `PLAIT_DEV_TOKEN_SECRET`: any long random string; enables the demo sign-in.
- `PLAIT_LLM_AUTH_TOKEN`, `PLAIT_LLM_BASE_URL`, `PLAIT_MODEL`: optional. Without a token the API
  uses labeled fallbacks: fixture extraction for the synthetic files and no model calls.
- `PLAIT_TEST_ADMIN_DATABASE_URL`: admin connection the tests use to create a throwaway database.

`plait.seed` adds only the three accounts (Diane, Amisha and coach Jordan). `plait.demo_data` runs
the seed, then uploads Diane's synthetic lab panels and body composition report, extracts them,
and adds a note from Jordan. It refuses to run when `PLAIT_ENV=production`.

Documents uploaded after that are extracted by a separate worker:

```sh
uv run python -m plait.worker          # poll for uploaded documents
uv run python -m plait.worker --once   # drain the queue once and exit
```

Tests: `cd api && uv run pytest -q`. They create and drop their own `plait_test_*` database and
never call the model.

## Project layout

- `web/`: the member app prototype, a Vite app without a UI framework; screens live in
  `web/src/screens/` and every API call goes through `web/src/api/client.js`.
- `api/`: a FastAPI and Postgres backend for members, coach assignments, document upload and
  record extraction, with migrations, synthetic fixtures and tests.
