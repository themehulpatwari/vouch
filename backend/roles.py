"""Who counts as a student or a professor.

A profile has one role. DUAL_ROLE_EMAILS in backend/.env (comma-separated) lists accounts
that count as both, e.g. a developer testing the student and professor sides with one
Google account. Leave it blank in production.
"""

import os

from dotenv import load_dotenv

load_dotenv()

DUAL_ROLE_EMAILS = frozenset(
    email.strip().lower() for email in os.getenv("DUAL_ROLE_EMAILS", "").split(",") if email.strip()
)


def is_dual_role(profile: dict) -> bool:
    return (profile.get("email") or "").lower() in DUAL_ROLE_EMAILS


def is_student(profile: dict) -> bool:
    return profile.get("role") == "student" or is_dual_role(profile)


def is_professor(profile: dict) -> bool:
    return profile.get("role") == "professor" or is_dual_role(profile)
