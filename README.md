
## Run the backend

Needs Python 3.12+, [uv](https://docs.astral.sh/uv/) and a local Postgres.

```sh
cp .env.example .env.local        # then set PLAIT_DEV_TOKEN_SECRET and DATABASE_URL
createdb plait_dev
cd api
uv sync
uv run python -m plait.migrate    # apply migrations (safe to repeat)
uv run python -m plait.seed       # Diane, Amisha, Jordan (safe to repeat)
uv run uvicorn plait.app:app --port 8000
curl localhost:8000/api/health    # {"status":"ok","database":"reachable"}
```

Lab PDF extraction runs in a separate worker process:

```sh
uv run python -m plait.worker           # poll for uploaded documents and extract candidates
uv run python -m plait.worker --once    # drain the queue once and exit
uv run python -m plait.synthetic.generate   # regenerate api/fixtures/synthetic (deterministic)
```

Images and PDFs without a text layer are read visually: with a model credential a vision model
reads each page into a validated schema (`vision_llm`); without one a fixture adapter serves
only the known synthetic files, labeled `simulated` (`fixture`), and fails any other image.

Settings come from the environment, and from `.env.local` at the repo root when present.
Tests: `cd api && uv run pytest -q` (creates and drops its own `plait_test_*` database;
never calls the model gateway).

## Demo data

```sh
cd api
uv run python -m plait.demo_data
```

Migrates and seeds, then gives Diane three synthetic documents (two lab panels and a body
composition report) with their clean observations confirmed, and adds one note from Jordan. The lab
panel values are read by the PDF text extractor from synthetic PDFs; only the body composition image
uses the labeled fixture adapter, so those three values are marked simulated. Candidates that need a
value from the member stay pending. Safe to run repeatedly; refuses to run when PLAIT_ENV is production.
