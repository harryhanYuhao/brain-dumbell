import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ExerciseIntro, SetupCard } from "../../app/components/SetupCard";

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
