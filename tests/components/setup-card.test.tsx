import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExerciseIntro, SetupCard } from "../../app/components/SetupCard";
import { defineSettings } from "../../app/lib/levels";
import { createSettingsStore } from "../../app/lib/settings-store";
import { FAVOURITES_KEY } from "../../app/lib/favourites";

// The card looks up which exercise it is from the path; null is no exercise.
const pathname = vi.hoisted(() => ({ current: null as string | null }));
vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
}));

function renderCard(props: Partial<Parameters<typeof SetupCard>[0]> = {}) {
  const onStart = vi.fn();
  render(
    <ExerciseIntro title="Demo" instructions="Tap the thing.">
      <SetupCard onStart={onStart} summary="3 rounds" settings={<p>Round count</p>} {...props} />
    </ExerciseIntro>,
  );
  return { onStart };
}

describe("SetupCard", () => {
  it("opens on the title, instructions, summary, Start and Settings only", () => {
    renderCard();
    expect(screen.getByRole("heading", { name: "Demo" })).toBeInTheDocument();
    expect(screen.getByText("Tap the thing.")).toBeInTheDocument();
    expect(screen.getByText("3 rounds")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
    expect(screen.queryByText("Round count")).not.toBeInTheDocument();
  });

  it("swaps to settings and back with Done", async () => {
    const user = userEvent.setup();
    renderCard();

    await user.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByText("Round count")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Settings" })).toHaveFocus();
    expect(screen.queryByText("Tap the thing.")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByText("Tap the thing.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Demo" })).toHaveFocus();
  });

  it("starts from either view", async () => {
    const user = userEvent.setup();
    const { onStart } = renderCard({ startLabel: "Start · 60s" });

    await user.click(screen.getByRole("button", { name: "Start · 60s" }));
    await user.click(screen.getByRole("button", { name: "Settings" }));
    await user.click(screen.getByRole("button", { name: "Start · 60s" }));
    expect(onStart).toHaveBeenCalledTimes(2);
  });

  it("hides the Settings button when there is nothing to configure", () => {
    renderCard({ settings: undefined });
    expect(screen.queryByRole("button", { name: "Settings" })).not.toBeInTheDocument();
  });
});

let stores = 0;
/** A one-number game with a fresh storage id, so tests never share saved settings. */
function levelStore({ customizable = true } = {}) {
  const id = `card-${++stores}`;
  return createSettingsStore(
    defineSettings({
      id,
      presets: { easy: 3, standard: 5, hard: 7 },
      sanitize: (raw) => (typeof raw === "number" ? raw : 5),
      bestKey: (n) => `brain-dumbell:${id}-best:${n}`,
      customizable,
    }),
  );
}

function Rounds({ store }: { store: ReturnType<typeof levelStore> }) {
  const rounds = store.useValue();
  return (
    <button type="button" onClick={() => store.save(rounds + 1)}>
      {rounds} rounds
    </button>
  );
}

const pressed = (name: string) =>
  within(screen.getByRole("group", { name: "Difficulty" })).getByRole("button", { name });

describe("SetupCard difficulty", () => {
  it("picks a level on the main card", async () => {
    const user = userEvent.setup();
    const store = levelStore();
    renderCard({ levels: store, summary: <Rounds store={store} /> });

    expect(pressed("Standard")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "5 rounds" })).toBeInTheDocument();

    await user.click(pressed("Hard"));
    expect(pressed("Hard")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "7 rounds" })).toBeInTheDocument();
  });

  it("opens Settings from Custom until there is a custom setup to go back to", async () => {
    const user = userEvent.setup();
    const store = levelStore();
    renderCard({ levels: store, settings: <Rounds store={store} /> });

    await user.click(pressed("Custom"));
    expect(screen.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    // Without anything custom saved yet, the picker in Settings can't pick Custom itself.
    expect(pressed("Custom")).toBeDisabled();
    expect(screen.getByText(/Change anything below to play your own custom setup/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "5 rounds" }));
    expect(pressed("Custom")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/A custom setup keeps its own personal best/)).toBeInTheDocument();

    await user.click(pressed("Easy"));
    expect(screen.getByRole("button", { name: "3 rounds" })).toBeInTheDocument();
    await user.click(pressed("Custom"));
    expect(screen.getByRole("button", { name: "6 rounds" })).toBeInTheDocument();
  });

  it("offers only the levels when a game has nothing else to set", () => {
    renderCard({ levels: levelStore({ customizable: false }), settings: undefined });
    const group = screen.getByRole("group", { name: "Difficulty" });
    expect(within(group).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Easy",
      "Standard",
      "Hard",
    ]);
    // The levels are still explained in Settings.
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
  });
});

describe("SetupCard favourite star", () => {
  afterEach(() => {
    pathname.current = null;
  });

  it("favourites the exercise whose page it is on", async () => {
    pathname.current = "/n-back";
    const user = userEvent.setup();
    renderCard();

    const star = screen.getByRole("button", { name: "Favourite N-Back" });
    expect(star).toHaveAttribute("aria-pressed", "false");
    await user.click(star);
    expect(star).toHaveAttribute("aria-pressed", "true");
    expect(JSON.parse(localStorage.getItem(FAVOURITES_KEY)!)).toEqual(["/n-back"]);

    await user.click(star);
    expect(star).toHaveAttribute("aria-pressed", "false");
    expect(JSON.parse(localStorage.getItem(FAVOURITES_KEY)!)).toEqual([]);
  });

  it("leaves the star out off an exercise page", () => {
    pathname.current = "/about";
    renderCard();
    expect(screen.queryByRole("button", { name: /^Favourite/ })).not.toBeInTheDocument();
  });
});
