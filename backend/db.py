"""Shared Supabase client. Routers get it with `db: Client = Depends(get_db)`."""

import os

from dotenv import load_dotenv
from supabase import Client, create_client

load_dotenv()

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_SECRET_KEY = os.environ["SUPABASE_SECRET_KEY"]

# One client for the whole app. The backend uses the secret key, which bypasses
# row level security, so every query must filter by the signed-in user's id.
supabase = create_client(SUPABASE_URL, SUPABASE_SECRET_KEY)


def get_db() -> Client:
    """Return the shared client. Tests can swap it out with app.dependency_overrides."""
    return supabase
