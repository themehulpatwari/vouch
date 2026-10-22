"""Sample router. Copy this file as the starting point for a new set of endpoints."""

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(prefix="/api/example", tags=["example"])


class EchoRequest(BaseModel):
    message: str


@router.get("/ping")
def ping():
    return {"message": "pong"}


@router.post("/echo")
def echo(body: EchoRequest):
    return {"message": body.message}
