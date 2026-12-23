import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SignOutResult } from "../../app/lib/account";

const push = vi.hoisted(() => vi.fn());
const signOutAndForget = vi.hoisted(() => vi.fn());
const updateUser = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../../app/lib/account", () => ({ signOutAndForget }));
vi.mock("../../app/lib/auth-client", () => ({
  authClient: {
    updateUser,
    listAccounts: async () => ({ data: [{ id: "a1", providerId: "credential" }], error: null }),
    useSession: () => ({
      data: { user: { id: "u1", name: "Ada", email: "ada@example.test", emailVerified: true } },
      isPending: false,
    }),
  },
}));

const { SettingsPanel } = await import("../../app/account/settings/SettingsPanel");

beforeEach(() => {
  push.mockClear();
  updateUser.mockClear();
});

describe("signing out", () => {
  it("shows that it's working, then goes home", async () => {
    let finish: (result: SignOutResult) => void = () => { };
    signOutAndForget.mockReturnValue(new Promise<SignOutResult>((resolve) => (finish = resolve)));
    const user = userEvent.setup();
    render(<SettingsPanel />);

    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(screen.getByRole("button", { name: "Signing out…" })).toBeDisabled();
    expect(signOutAndForget).toHaveBeenCalledWith("u1");
    expect(push).not.toHaveBeenCalled();

    finish("signed-out");
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/"));
  });

  it("says so when it didn't work, and can be tried again", async () => {
    signOutAndForget.mockResolvedValue("failed");
    const user = userEvent.setup();
    render(<SettingsPanel />);

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't sign you out/i);
    expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
    expect(push).not.toHaveBeenCalled();
  });

  it("stays put without an error when the user changes their mind", async () => {
    signOutAndForget.mockResolvedValue("cancelled");
    const user = userEvent.setup();
    render(<SettingsPanel />);

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("button", { name: "Sign out" })).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("changing the name", () => {
  it("saves it without the spaces around it", async () => {
    updateUser.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    render(<SettingsPanel />);

    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "  Grace  ");
    await user.click(screen.getByRole("button", { name: "Save name" }));

    expect(updateUser).toHaveBeenCalledWith({ name: "Grace" });
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
  });

  it("doesn't accept a name made of spaces", async () => {
    const user = userEvent.setup();
    render(<SettingsPanel />);

    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "   ");
    await user.click(screen.getByRole("button", { name: "Save name" }));

    expect(name).toBeInvalid();
    expect(updateUser).not.toHaveBeenCalled();
  });
});
