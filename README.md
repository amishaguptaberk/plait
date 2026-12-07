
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

## Extraction eval

```sh
cd api
uv run python -m plait.eval [--live] [--out DIR]   # default DIR: api/eval-reports/ (git-ignored)
```

Runs each extraction adapter over the synthetic fixtures and scores validated candidates against
their ground truth (per-field exact match, flag precision and recall, hallucinated and
chart-derived counts). Writes `extraction-eval.md` and `extraction-eval.json` with the fixture-set
hash, code revision and timestamp. Fixture-adapter results sit under "Simulated: not OCR accuracy";
`pdf_text` is gated at 100% on the text-layer fixtures by the test suite. The live vision run
happens only with `--live` and a configured credential; otherwise it is skipped with a message.
It exits non-zero if any chart-derived candidate appears.
