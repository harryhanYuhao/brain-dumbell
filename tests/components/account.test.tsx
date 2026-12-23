import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({
  current: null as null | { user: Record<string, unknown> },
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/account",
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("../../app/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: session.current, isPending: false }) },
}));

const { AccountShell, RequireSession } = await import("../../app/account/AccountShell");
const { GamesPanel } = await import("../../app/account/GamesPanel");
const { summariseGames } = await import("../../app/account/best-scores");

// Exercises that keep a best score, so adding one doesn't break these tests.
const trackedGames = summariseGames([]).filter((g) => g.metric).length;

function renderAccount() {
  return render(
    <AccountShell>
      <RequireSession>
        <GamesPanel />
      </RequireSession>
    </AccountShell>,
  );
}

describe("account pages", () => {
  it("asks signed-out visitors to sign in", () => {
    session.current = null;
    renderAccount();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
    expect(screen.queryByRole("navigation", { name: "Account" })).toBeNull();
  });

  it("shows the nav and every game with its best score", () => {
    session.current = { user: { id: "u1", name: "Ada", email: "ada@example.test" } };
    const now = Date.now();
    localStorage.setItem("brain-dumbell:nback-best:2|single|2500", "85");
    localStorage.setItem("brain-dumbell:nback-best:3|dual|2000", "62");
    localStorage.setItem(
      "brain-dumbell-sync:times",
      JSON.stringify({
        "brain-dumbell:nback-best:2|single|2500": now - 2 * 86_400_000,
        "brain-dumbell:nback-best:3|dual|2000": now - 60_000,
      }),
    );
    renderAccount();

    const nav = screen.getByRole("navigation", { name: "Account" });
    expect(within(nav).getByRole("link", { name: /games/i })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: /settings/i })).toHaveAttribute("href", "/account/settings");

    expect(screen.getByText(`1 / ${trackedGames}`)).toBeInTheDocument(); // games played
    const nback = screen.getByText("N-Back").closest("li")!;
    expect(within(nback).getAllByText("62%")[0]).toBeInTheDocument(); // most recent setup first
    expect(within(nback).getByText("85%")).toBeInTheDocument();
    expect(within(nback).getByText(/2 setups/)).toBeInTheDocument();

    const corsi = screen.getByText("Corsi Blocks").closest("li")!;
    expect(within(corsi).getByText("Not played yet")).toBeInTheDocument();
    expect(within(corsi).getByRole("link", { name: "Play Corsi Blocks" })).toHaveAttribute("href", "/corsi");
  });

  it("gives every game one Play button, outside the expandable details", () => {
    session.current = { user: { id: "u1", name: "Ada", email: "ada@example.test" } };
    localStorage.setItem("brain-dumbell:nback-best:2|single|2500", "85");
    renderAccount();

    const nback = screen.getByText("N-Back").closest("details")!.closest("li")!;
    const links = within(nback).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName("Play N-Back");
    expect(links[0]).toHaveAttribute("href", "/n-back");
    expect(links[0].closest("details")).toBeNull();

    const games = summariseGames([]);
    expect(screen.getAllByRole("link", { name: /^Play / })).toHaveLength(games.length);
  });

  it("labels bests by difficulty, levels first", () => {
    session.current = { user: { id: "u1", name: "Ada", email: "ada@example.test" } };
    const now = Date.now();
    const keys = {
      custom: "brain-dumbell:nback-best:2|dual|2000",
      hard: "brain-dumbell:nback-best:3|single|2000",
      standard: "brain-dumbell:nback-best:2|single|2000",
    };
    localStorage.setItem(keys.custom, "48");
    localStorage.setItem(keys.hard, "55");
    localStorage.setItem(keys.standard, "71");
    localStorage.setItem(
      "brain-dumbell-sync:times",
      JSON.stringify({
        [keys.custom]: now - 60_000,
        [keys.hard]: now - 86_400_000,
        [keys.standard]: now - 2 * 86_400_000,
      }),
    );
    renderAccount();

    const nback = screen.getByText("N-Back").closest("li")!;
    // The row shows the latest best, and which level it was on.
    expect(within(nback).getByText(/Best set 1 minute ago · Custom/)).toBeInTheDocument();
    const rows = within(nback).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^Standard71%/),
      expect.stringMatching(/^Hard55%/),
      // Custom setups keep their settings beside the badge.
      expect.stringMatching(/^Custom2dual200048%/),
    ]);
  });
});
