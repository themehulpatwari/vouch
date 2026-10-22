import express from "express";
import { OAuth2Client } from "google-auth-library";

const GOOGLE_CLIENT_ID = "578763247810-9a1l4rnq1ger78rvio3jnnso5u6f1vie.apps.googleusercontent.com";
const ALLOWED_DOMAIN = "umass.edu";

const client = new OAuth2Client(GOOGLE_CLIENT_ID);

/**
 * Verifies a Google ID Token and asserts the user belongs to the allowed hosted domain.
 * @param {string} token - The raw ID token received from the client-side sign-in.
 * @returns {Promise<object>} The validated user profile.
 */
async function verifyAndRestrictUser(token) {
  try {
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: GOOGLE_CLIENT_ID, // Ensures the token was generated for your app
    });

    const payload = ticket.getPayload();

    // 1. Verify the issuer is Google
    if (payload.iss !== "accounts.google.com" && payload.iss !== "https://accounts.google.com") {
      throw new Error("Invalid token issuer.");
    }

    // 2. Enforce the hosted domain (hd) restriction
    // The 'hd' claim is set by Google for Workspace/organization accounts.
    if (!payload.hd || payload.hd !== ALLOWED_DOMAIN) {
      throw new Error(`Access restricted. You must log in with a @${ALLOWED_DOMAIN} account.`);
    }

    // 3. Additional check: email verified and matches the domain
    if (!payload.email_verified || !payload.email.endsWith(`@${ALLOWED_DOMAIN}`)) {
      throw new Error("Unauthorized email domain.");
    }

    return {
      userId: payload.sub,
      email: payload.email,
      name: payload.name,
      picture: payload.picture,
    };
  } catch (error) {
    console.error("Authentication Error:", error.message);
    throw error;
  }
}

const app = express();
app.use(express.static(".")); // serves index.html and auth.js

app.post("/auth/google", express.json(), async (req, res) => {
  const { credential } = req.body; // field name sent by auth.js

  if (!credential) {
    return res.status(400).json({ ok: false, error: "ID token is required." });
  }

  try {
    const user = await verifyAndRestrictUser(credential);

    // TODO: create a session cookie / JWT for this user here
    return res.json({ ok: true, user });
  } catch (error) {
    return res.status(401).json({ ok: false, error: error.message });
  }
});

app.listen(3000, () => console.log("Running at http://localhost:3000"));