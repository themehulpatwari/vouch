# Example

Docs for `routes/example.py`. Sample endpoints, not used by the app.

## GET /api/example/ping

Checks that the server is up.

Response:
```json
{ "message": "pong" }
```

## POST /api/example/echo

Returns the message it was sent.

Request:
```json
{ "message": "hi" }
```

Response:
```json
{ "message": "hi" }
```

Errors: 422 if `message` is missing.
