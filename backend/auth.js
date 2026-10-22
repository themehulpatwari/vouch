const CLIENT_ID = "578763247810-9a1l4rnq1ger78rvio3jnnso5u6f1vie.apps.googleusercontent.com";
const ALLOWED_DOMAIN = 'umass.edu'

// Decode the JWT payload (display only; NEVER trust this on the client for security)
function parseJwt(token) {
  const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const json = decodeURIComponent(
    atob(base64).split("").map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")
  );
  return JSON.parse(json);
}

function showUser(user) {
  document.getElementById("signed-out").classList.add("hidden");
  document.getElementById("signed-in").classList.remove("hidden");
  document.getElementById("avatar").src = user.picture;
  document.getElementById("name").textContent = user.name;
  document.getElementById("email").textContent = user.email;
}

function showSignedOut() {
  document.getElementById("signed-in").classList.add("hidden");
  document.getElementById("signed-out").classList.remove("hidden");
}

async function handleCredentialResponse(response) {
  try {
    const res = await fetch("/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: response.credential }),
    });

    const data = await res.json();
    console.log("Server response:", res.status, data);

    if (!res.ok || !data.user) {
      alert(data.error || "Sign-in failed (no user returned)");
      return;
    }
    showUser(data.user);
  } catch (err) {
    console.error("Sign-in error:", err);
    alert("Sign-in error: " + err.message);
  }
}

window.onload = () => {
  google.accounts.id.initialize({
    client_id: CLIENT_ID,
    callback: handleCredentialResponse,
    hd: "umass.edu"
  });

  google.accounts.id.renderButton(
    document.getElementById("google-button"),
    { theme: "outline", size: "large" }
  );

  // Optional: One Tap prompt
  // google.accounts.id.prompt();

  document.getElementById("sign-out").addEventListener("click", () => {
    google.accounts.id.disableAutoSelect();
    showSignedOut();
    // Also tell your backend to clear the session, e.g. fetch("/auth/logout", { method: "POST" });
  });
};