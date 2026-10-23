"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Home() {
  const [message, setMessage] = useState("");

  async function signIn() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin,
        queryParams: { hd: "umass.edu" },
      },
    });

    if (error) setMessage(error.message);
  }

  async function testBackend() {
    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session) {
      setMessage("No Supabase session found. Sign in first.");
      return;
    }

    const response = await fetch("http://127.0.0.1:8000/auth/me", {
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
      },
    });

    const result = await response.json();
    setMessage(`HTTP ${response.status}: ${JSON.stringify(result)}`);
  }

  return (
    <main style={{ padding: 32 }}>
      <h1>Authentication Test</h1>
      <button onClick={signIn}>Sign in with Google</button>
      <br /><br />
      <button onClick={testBackend}>Test FastAPI authentication</button>
      <p>{message}</p>
    </main>
  );
}