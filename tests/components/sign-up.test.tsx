import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const signUp = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../../app/lib/auth-client", () => ({
  authClient: { signUp: { email: signUp }, sendVerificationEmail: vi.fn() },
}));

const { SignUpForm } = await import("../../app/(auth)/forms");

async function submit() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Name"), "Ada");
  await user.type(screen.getByLabelText("Email"), "ada@example.com");
  await user.type(screen.getByLabelText("Password"), "long-enough-password");
  await user.click(screen.getByRole("button", { name: "Create account" }));
  return user;
}

describe("SignUpForm", () => {
  it("says that signing up means agreeing to the terms and data agreement, linked in new tabs", () => {
    render(<SignUpForm />);
    expect(screen.getByText(/by creating an account, you agree to our/i)).toBeInTheDocument();
    for (const [name, href] of [
      ["terms of service", "/terms"],
      ["privacy and data agreement", "/privacy"],
    ]) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveAttribute("href", href);
      expect(link).toHaveAttribute("target", "_blank");
    }
  });

  it("says when the email is already registered, with ways forward", async () => {
    signUp.mockResolvedValue({
      error: { code: "EMAIL_ALREADY_REGISTERED", message: "This email is already registered." },
    });
    render(<SignUpForm />);
    await submit();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/already registered/i);
    expect(within(alert).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
    expect(within(alert).getByRole("link", { name: "reset your password" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });

  it("shows why it failed and lets the user try again", async () => {
    signUp.mockResolvedValue({ error: { code: "NETWORK_ERROR", message: "Couldn't reach the server." } });
    render(<SignUpForm />);
    await submit();

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't reach the server.");
    expect(screen.getByRole("button", { name: "Create account" })).toBeEnabled();
  });

  it("shows the inbox screen after signing up, with a way back to the form", async () => {
    signUp.mockResolvedValue({ error: null });
    render(<SignUpForm />);
    const user = await submit();

    expect(await screen.findByRole("heading", { name: "Check your inbox" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /back to sign up/i }));
    expect(screen.getByRole("heading", { name: "Create an account" })).toBeInTheDocument();
  });
});
