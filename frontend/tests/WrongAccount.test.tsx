import { cleanup, render, screen } from "@testing-library/react";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";

import { WrongAccountPanel } from "@/components/auth/WrongAccountPanel";
import { proxy } from "@/proxy";

afterEach(() => {
  cleanup();
});

const deniedAccess =
  "error=access_denied&error_code=&error_description=Only+umass.edu+accounts+are+allowed";

function getRedirect(pathname: string) {
  const request = new NextRequest(
    `http://localhost:3000${pathname}`,
  );

  return proxy(request).headers.get("location");
}

describe("Wrong account handling", () => {
  it("redirects students using an unauthorized account to the student error page", () => {
    const destination = getRedirect(
      `/student/dashboard?${deniedAccess}`,
    );

    expect(destination).toBe(
      "http://localhost:3000/student/wrong-account",
    );
  });

  it("redirects professors to their corresponding error page", () => {
    const destination = getRedirect(
      `/professor/dashboard?${deniedAccess}`,
    );

    expect(destination).toBe(
      "http://localhost:3000/professor/wrong-account",
    );
  });

  it("returns users to login for errors unrelated to account access", () => {
    const destination = getRedirect(
      "/student/dashboard?error=server_error&error_description=Something+else",
    );

    expect(destination).toBe(
      "http://localhost:3000/student/login",
    );
  });

  it("shows the account restriction message and the correct login link", () => {
    render(<WrongAccountPanel role="professor" />);

    expect(
      screen.getByText("This is not a UMass account"),
    ).toBeTruthy();

    expect(
      screen.getByText(/Sign in with your @umass\.edu email instead/),
    ).toBeTruthy();

    const loginLink = screen.getByRole("link", {
      name: "Sign in with a UMass account",
    });

    expect(loginLink.getAttribute("href")).toBe("/professor/login");
  });

  it("clears the authentication error from the browser URL", () => {
    history.replaceState(
      null,
      "",
      "/student/wrong-account#error=access_denied&sb=",
    );

    render(<WrongAccountPanel role="student" />);

    expect(location.hash).toBe("");
    expect(location.pathname).toBe("/student/wrong-account");
  });
});
