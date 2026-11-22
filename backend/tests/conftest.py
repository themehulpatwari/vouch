import os
import sys
from pathlib import Path

import pytest

# Make backend/ importable so tests can do `from main import app`
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

# routes/auth.py reads these at import time. Set them before load_dotenv runs (it never
# overrides), so tests use these fake values instead of the real keys in backend/.env
os.environ["SUPABASE_URL"] = "https://test.supabase.co"
os.environ["SUPABASE_KEY"] = "test-key"
os.environ["SUPABASE_SECRET_KEY"] = "test-secret-key"
os.environ["UNIVERSITY_EMAIL_DOMAIN"] = "umass.edu"
# Blank, so tests never send real email even if backend/.env has Gmail keys.
# Blank, so a developer's DUAL_ROLE_EMAILS in backend/.env never changes test results.
os.environ["DUAL_ROLE_EMAILS"] = ""
for name in ("GMAIL_SENDER", "GMAIL_APP_PASSWORD", "ADMIN_EMAIL"):
    os.environ[name] = ""

from main import app


@pytest.fixture(autouse=True)
def clear_overrides():
    yield
    app.dependency_overrides.clear()
