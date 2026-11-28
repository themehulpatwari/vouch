import os

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes import example, auth, approvals, profiles, courses, moments, attachments, comments, notifications

load_dotenv()

app = FastAPI()

# The Next.js dev server, plus any deployed frontends listed in CORS_ORIGINS
# (comma-separated, e.g. https://vouch.vercel.app, no trailing slash)
LOCAL_ORIGINS = ["http://localhost:3000", "http://localhost:3001", "http://127.0.0.1:3000"]
EXTRA_ORIGINS = [origin.strip().rstrip("/") for origin in os.getenv("CORS_ORIGINS", "").split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=LOCAL_ORIGINS + EXTRA_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register every router
app.include_router(example.router)
app.include_router(approvals.router)
app.include_router(auth.router)  # Added authentication routes
app.include_router(profiles.router)
app.include_router(courses.router)
app.include_router(moments.router)
app.include_router(attachments.router)
app.include_router(comments.router)
app.include_router(notifications.router)


@app.get("/")
def root():
    return {"status": "ok"}


if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
