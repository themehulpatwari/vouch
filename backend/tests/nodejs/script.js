import { OAuth2Client } from "google-auth-library";

const CLIENT_ID = "578763247810-9a1l4rnq1ger78rvio3jnnso5u6f1vie.apps.googleusercontent.com";
const client = new OAuth2Client(CLIENT_ID);

app.post("/auth/google", express.json(), async (req, res) => {
  try {
    const ticket = await client.verifyIdToken({
      idToken: req.body.credential,
      audience: CLIENT_ID,
    });
    const { sub, email, name, picture } = ticket.getPayload();
    // Find or create the user by `sub` (the stable Google user ID), then set a session cookie
    res.json({ ok: true });
  } catch {
    res.status(401).json({ ok: false });
  }
});