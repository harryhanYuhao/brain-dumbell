import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  query: "",
  logins: [] as { id: string; providerId: string }[],
  social: vi.fn(),
  linkSocial: vi.fn(),
  unlinkAccount: vi.fn(),
  deleteUser: vi.fn(),
  requestPasswordReset: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(mocks.query),
}));
vi.mock("../../app/lib/auth-client", () => ({
  authClient: {
    signIn: { social: mocks.social },
    linkSocial: mocks.linkSocial,
    unlinkAccount: mocks.unlinkAccount,
    deleteUser: mocks.deleteUser,
    requestPasswordReset: mocks.requestPasswordReset,
    listAccounts: async () => ({ data: mocks.logins, error: null }),
    useSession: () => ({
      data: { user: { id: "u1", name: "Ada", email: "ada@example.test", emailVerified: true } },
      isPending: false,
    }),
  },
}));

const { SignInForm } = await import("../../app/(auth)/forms");
const { SettingsPanel } = await import("../../app/account/settings/SettingsPanel");

const googleButton = { name: "Continue with Google" };
const google = { id: "a2", providerId: "google" };
const password = { id: "a1", providerId: "credential" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.query = "";
  mocks.social.mockResolvedValue({ error: null });
  mocks.linkSocial.mockResolvedValue({ error: null });
});

describe("signing in with Google", () => {
  it("sends the user to Google and back home", async () => {
    render(<SignInForm />);
    await userEvent.click(screen.getByRole("button", googleButton));
    expect(mocks.social).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "google", callbackURL: "/", errorCallbackURL: "/sign-in" }),
    );
  });

  it.each([
    ["account_not_linked", /isn't verified yet/i],
    ["access_denied", /cancelled/i],
    ["anything_else", /something went wrong with google/i],
  ])("explains %s", (code, message) => {
    mocks.query = `error=${code}`;
    render(<SignInForm />);
    expect(screen.getByRole("alert")).toHaveTextContent(message);
  });
});

describe("settings for an account made with Google", () => {
  it("offers to set a password instead of changing one", async () => {
    mocks.logins = [google];
    mocks.requestPasswordReset.mockResolvedValue({ error: null });
    render(<SettingsPanel />);
    await userEvent.click(await screen.findByRole("button", { name: /set a password/i }));
    expect(mocks.requestPasswordReset).toHaveBeenCalledWith({
      email: "ada@example.test",
      redirectTo: "/reset-password",
    });
    expect(screen.queryByLabelText("Current password")).toBeNull();
    expect(screen.queryByRole("button", { name: "Disconnect Google" })).toBeNull();
  });

  it("deletes without a password, and asks for Google again after a day", async () => {
    mocks.logins = [google];
    mocks.deleteUser.mockResolvedValue({ error: { code: "SESSION_EXPIRED" } });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<SettingsPanel />);
    await userEvent.click(await screen.findByRole("button", { name: "Delete my account" }));
    expect(mocks.deleteUser).toHaveBeenCalledWith({});
    expect(await screen.findByText(/sign in with google again/i)).toBeInTheDocument();
    expect(screen.getByRole("button", googleButton)).toBeInTheDocument();
  });
});

describe("connecting Google to an account with a password", () => {
  it("connects", async () => {
    mocks.logins = [password];
    render(<SettingsPanel />);
    await userEvent.click(await screen.findByRole("button", googleButton));
    expect(mocks.linkSocial).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "google", callbackURL: "/account/settings" }),
    );
  });

  it("disconnects by the login's own id", async () => {
    mocks.logins = [password, google];
    mocks.unlinkAccount.mockImplementation(async () => {
      mocks.logins = [password];
      return { error: null };
    });
    render(<SettingsPanel />);
    await userEvent.click(await screen.findByRole("button", { name: "Disconnect Google" }));
    expect(mocks.unlinkAccount).toHaveBeenCalledWith({ accountId: "a2" });
    expect(await screen.findByRole("button", googleButton)).toBeInTheDocument();
  });
});
