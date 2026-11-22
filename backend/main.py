import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes import example, auth, approvals, profiles, courses, moments, attachments, comments, notifications

app = FastAPI()

# Allow the Next.js dev server to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3000",
    ],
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
