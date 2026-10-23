"""Quick check that the backend can reach Supabase.

Usage (from backend/):
    python scripts/check_supabase_connection.py            # checks the API is reachable and the key is valid
    python scripts/check_supabase_connection.py <table>    # also reads one row from <table>

Reads SUPABASE_URL and SUPABASE_KEY from backend/.env (or the environment).
"""

import os
import sys

import httpx
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

url = os.environ.get("SUPABASE_URL")
key = os.environ.get("SUPABASE_KEY")
if not url or not key:
    sys.exit("Missing SUPABASE_URL or SUPABASE_KEY in backend/.env")

client = create_client(url, key)

try:
    # The API gateway rejects bad keys, so a 200 here means both URL and key work
    httpx.get(f"{url}/auth/v1/health", headers={"apikey": key}).raise_for_status()
    print(f"Connected to {url}")

    if len(sys.argv) > 1:
        table = sys.argv[1]
        rows = client.table(table).select("*").limit(1).execute().data
        print(f"Read from '{table}': {rows}")
except Exception as e:
    sys.exit(f"Connection failed: {e}")
