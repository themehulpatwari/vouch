"""Sending email from a Gmail account over SMTP, with an app password. Routes call these
from BackgroundTasks so the response never waits on Gmail, and a failed email never fails
the request.

Setup, env vars, and the hosting caveat: docs/approvals.md → Email notifications.
"""

import html
import logging
import os
import smtplib
from email.message import EmailMessage

from dotenv import load_dotenv
from supabase import Client

load_dotenv()

log = logging.getLogger(__name__)

SMTP_HOST = "smtp.gmail.com"
# Implicit TLS. Some hosts block outgoing SMTP ports; see the docs before deploying.
SMTP_PORT = 465


def _env(name: str) -> str:
    # Read at send time, not import time, so the server starts without email configured
    return os.environ.get(name, "").strip()


def admin_emails(db: Client) -> list[str]:
    """Everyone who gets admin notifications: every profile with is_admin = true (the same
    flag that opens /admin), plus any extra addresses in ADMIN_EMAIL (optional, comma-separated).
    Lowercased, without duplicates.
    """
    found = []
    try:
        rows = db.table("profiles").select("email").eq("is_admin", True).execute().data
        found += [row["email"] for row in rows if row.get("email")]
    except Exception as error:
        # Runs in a background task: log and fall back to ADMIN_EMAIL instead of crashing
        log.error("Couldn't look up admins in profiles: %s", error)
    found += _env("ADMIN_EMAIL").split(",")

    emails = []
    for email in found:
        email = email.strip().lower()
        if email and email not in emails:
            emails.append(email)
    return emails


def send_email(to: list[str], subject: str, body_html: str) -> bool:
    """Send one email from GMAIL_SENDER. Returns False (and logs why) instead of raising."""
    sender = _env("GMAIL_SENDER")
    # Google shows app passwords as "abcd efgh ijkl mnop"; the spaces aren't part of it
    app_password = _env("GMAIL_APP_PASSWORD").replace(" ", "")
    if not (sender and app_password):
        log.warning("Gmail isn't configured (GMAIL_SENDER, GMAIL_APP_PASSWORD in backend/.env); skipping email: %s", subject)
        return False
    if not to:
        log.warning("No recipients; skipping email: %s", subject)
        return False

    message = EmailMessage()
    message["From"] = f"Vouch <{sender}>"
    message["To"] = ", ".join(to)
    # A newline in a header is rejected (and could inject headers), so flatten it
    message["Subject"] = " ".join(subject.split())
    message.set_content("This email needs an HTML-capable mail app.")
    message.add_alternative(body_html, subtype="html")

    try:
        with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=10) as smtp:
            smtp.login(sender, app_password)
            smtp.send_message(message)
    except smtplib.SMTPAuthenticationError as error:
        log.error("Gmail rejected the login for %s (check GMAIL_APP_PASSWORD): %s", sender, error)
        return False
    except (smtplib.SMTPException, OSError) as error:
        # OSError covers timeouts and refused connections, e.g. a host that blocks SMTP
        log.error("Couldn't send email through Gmail: %s", error)
        return False
    return True


def _app_url() -> str:
    """Where the frontend runs (Next.js, :3000 locally), for links in emails. Not the API on :8000."""
    return (_env("APP_BASE_URL") or "http://localhost:3000").rstrip("/")


def notify_admins_of_request(approval: dict, db: Client) -> bool:
    """Tell the admins someone requested professor access, with a link to /admin."""
    # Every field comes from the public request form, so escape it before putting it in HTML
    field = {key: html.escape(str(approval.get(key, ""))) for key in ("full_name", "email", "title", "department", "reason")}
    body = f"""
        <p><strong>{field["full_name"]}</strong> ({field["email"]}) requested professor access.</p>
        <p>{field["title"]}, {field["department"]}</p>
        <p><em>Reason:</em><br>{field["reason"].replace(chr(10), "<br>")}</p>
        <p><a href="{_app_url()}/admin">Review it on the admin page</a></p>
    """
    return send_email(admin_emails(db), f"New professor access request: {approval.get('full_name', '')}", body)


def notify_professor_of_approval(approval: dict) -> bool:
    """Tell a professor their access request was approved, with a link to sign in."""
    # full_name comes from the public request form, so escape it before putting it in HTML
    name = html.escape(approval.get("full_name", ""))
    body = f"""
        <p>Hi {name},</p>
        <p>Your request for professor access on Vouch was approved.</p>
        <p><a href="{_app_url()}/professor/login">Sign in to your professor dashboard</a></p>
    """
    return send_email([approval["email"]], "Your Vouch professor access was approved", body)


def notify_professor_of_rejection(approval: dict) -> bool:
    """Tell a professor their access request wasn't approved, and that they can ask again.

    Neutral on purpose: no reason (we don't store one) and nothing about which admin reviewed it.
    """
    name = html.escape(approval.get("full_name", ""))
    body = f"""
        <p>Hi {name},</p>
        <p>Your request for professor access on Vouch wasn't approved.</p>
        <p>If you think this was a mistake, you can
        <a href="{_app_url()}/professor/request-approval">send a new request</a>
        with more detail about the courses you teach.</p>
    """
    return send_email([approval["email"]], "Update on your Vouch professor access request", body)


def notify_students_of_vouch(moment: dict) -> bool:
    """Tell the student their moment was approved.

    Pass the moment record returned by routes.moments.get_record, which includes
    the student's email/name as well as the moment title.
    """
    name = html.escape(moment.get("student_name") or "there")
    title = html.escape(moment.get("title") or "your moment")
    body = f"""
        <p>Hi {name},</p>
        <p>Your moment titled {title} has been approved.</p>"""
    return send_email(
        [moment["student_email"]],
        "Your Vouch moment has been approved",
        body,
    )


def notify_professor_of_moment_request(moment: dict) -> bool:
    """Tell a professor a student asked them to vouch for a moment, with a link to their pending list.

    Pass the moment record returned by routes.moments.get_record.
    """
    student = html.escape(moment.get("student_name") or "A student")
    title = html.escape(moment.get("title") or "a moment")
    course = html.escape(moment.get("course_code") or "")
    body = f"""
        <p>{student} asked you to vouch for <strong>{title}</strong>{f" in {course}" if course else ""}.</p>
        <p><a href="{_app_url()}/professor/pending">Review it on your pending list</a></p>"""
    return send_email(
        [moment["professor_email"]],
        f"New vouch request from {moment.get('student_name') or 'a student'}",
        body,
    )
