# Backend

Python + FastAPI. Supabase is the database and handles Google auth.

## Run the server

From `backend/`:

```bash
python -m venv ../.venv                # first time only
source ../.venv/bin/activate
pip install -r requirements.txt
python main.py
```

The server runs at http://localhost:8000 and restarts when you save a file. Interactive API docs are at http://localhost:8000/docs.

Supabase keys go in `backend/.env` (never commit it). Copy `backend/.env.example`:

```
SUPABASE_URL=...
SUPABASE_KEY=...
UNIVERSITY_EMAIL_DOMAIN=umass.edu
SUPABASE_SECRET_KEY=...
```

`SUPABASE_KEY` is the publishable key, which `routes/auth.py` uses to check sign-ins. `SUPABASE_SECRET_KEY` is the secret key, which `db.py` uses to read and write tables (see Database schema below).

Run `python scripts/check_supabase_connection.py` to check that the keys work.

## How it works

```
main.py        creates the app, sets CORS, registers routers, starts the server on :8000
db.py          the shared Supabase client; routers get it with Depends(get_db)
emails.py      sends email from Gmail over SMTP; routes call it from BackgroundTasks (docs/approvals.md)
routes/        one file per feature; each file is a router with its own endpoints
tests/         pytest tests (test_*.py) plus manual browser test pages
docs/          one .md per routes file, for the frontend-backend integration team
scripts/       one-off dev scripts you run by hand (e.g. the Supabase connection check)
```

A request to `/api/example/ping` goes to `main.py`, which hands it to the router in `routes/example.py`.

## Database schema

The tables, RLS policies, and auth functions live in the Supabase project. `supabase/migrations/` keeps a copy in git: `20261025000000_initial_schema.sql` is the schema as of 2026-10-25. When you change the schema in Supabase, add a new `<timestamp>_<what>.sql` file with the same change so the repo stays in sync.

The tables are closed to the browser: there are no RLS policies, and `anon`/`authenticated` have no table access. Only the secret key (`SUPABASE_SECRET_KEY`) can read or write them, so every endpoint that touches a table must use it and check permissions itself (for example, that the signed-in user owns the moment, or is the professor asked to confirm it). Never send the secret key to the frontend.

## Add an endpoint

1. Copy `routes/example.py` to `routes/<feature>.py` and set `prefix="/api/<feature>"`.
2. Write the endpoints. Use a Pydantic model for any request body.
3. Register the router in `main.py`:
   ```python
   from routes import example, <feature>
   app.include_router(<feature>.router)
   ```

## Add tests

Every endpoint needs tests in the same PR. At minimum, test the success case and each error case.

1. Create `tests/test_<feature>.py` (copy `tests/test_example.py`).
2. Run all tests from `backend/`:
   ```bash
   pytest
   ```

`tests/index.html` is a manual browser test page. `tests/nodejs/` holds old Node.js code that is kept for reference only and is not part of the backend.

## Documentation

Every routes file gets a matching doc: `routes/<feature>.py` → `docs/<feature>.md`. For each endpoint, explain what it does, what it requires, and what it can return, using the template in `docs/README.md`. Add it in the same PR.

## PR checklist

- [ ] Endpoint in `routes/<feature>.py`, router registered in `main.py`
- [ ] Tests in `tests/test_<feature>.py`, and `pytest` passes
- [ ] Docs in `docs/<feature>.md`
