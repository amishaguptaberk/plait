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

## AI features

- **Texting.** Diane talks to Plait in one thread under **Talk to Plait**. She can type, send a
  voice note, or tap a suggested reply, and answers that rely on a record or booking link to it.
- **Calling.** **Call** opens a voice call with live captions, **Mute** and **Type instead**.
  The call writes into the same thread, so hanging up mid-task finishes it there. In the demo the
  dialogue is scripted and spoken with the browser's built-in speech synthesis; the presenter
  supplies Diane's replies.
- **One assistant, two roles.** Members and coaches each get their own Plait. Diane's sees her
  plan, bookings and health records. Elena's (**Ask Plait** in Weaver view) sees only bookings
  and the messages Diane sends her.
- **Tools, not free text.** For records, the model can only call three tools:
  `find_health_records`, `read_record` and `propose_action`. The key, model and prompt stay on
  the server (`web/api/agent.js`), and the app validates each call before running it.

## Agentic features

Plait's assistant acts on a member's behalf in one consistent loop: it reads the relevant
records, proposes an action, waits for approval, carries it out once, and shows a receipt
backed by the updated record. Approving twice never acts twice.

- **Moving a session on a call.** On **Call**, Plait checks Elena's schedule, offers the open
  times, reads the chosen time back, and moves the booking only after Diane says yes. Home, Plan
  and Book all show the new time. Turn on **Friday 2:30 taken** in Presenter controls to see it
  handle a slot that's gone.
- **Reading health records.** After Friday, the Plait thread suggests *"When should I redo my
  bone scan?"* Plait looks up Diane's records with tools, quotes her (fictional) clinician's
  note, and offers a reminder card with **Set reminder** and **Not now**. Nothing is set until
  she approves. This step can call a live model (one try per visitor per day); with no model, or
  with **Use scripted path, not the live model** switched on, a scripted planner calls the same
  tools in the same order. Only that member's records are reachable, and the app validates
  every tool call before running it.
- **Booking a provider visit.** Later in the call, Plait checks Diane's Monday calendar against
  Dr. Patel's openings, books the visit, and saves a private visit note. The provider scheduler
  is simulated; Presenter controls can make the slot fill up, the scheduler go down, or the
  office respond.
- **Helping the coach.** Switch **View** to **Weaver** and tap **Ask Plait**. Elena can ask for a
  brief before her next session. Once Diane has sent her a request, Plait drafts a reply that
  Elena sends with **Send to Diane**. Elena sees bookings and the messages Diane sends her, not Diane's health
  records.

## Run locally

`web/` is the app deployed at the link above, and it runs the same Diane demo locally.

### Frontend

Needs Node 20 or later.

```sh
cd web
npm install
npm run dev       # Vite dev server
npm run build     # static build in web/dist
npm run preview   # serve the build
```

The demo runs on sample data and does not need the backend. The live model step reads
`PLAIT_LLM_AUTH_TOKEN` and `PLAIT_MODEL` from `.env.local` at the repo root; without them it uses
the scripted path. On Vercel the same step runs as the function in `web/api/agent.js` with those
variables set on the project. Other `/api` requests are proxied to `PLAIT_API_PROXY_TARGET`
(default `http://localhost:8000`) for when the API below is running.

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
