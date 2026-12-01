import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { StroopGame } from "../../app/stroop/StroopGame";

const SETTINGS_KEY = "brain-dumbell:stroop-settings";

beforeEach(() => {
  localStorage.clear();
});

describe("StroopGame", () => {
  it("explains the classic rule", () => {
    render(<StroopGame />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(document.body).toHaveTextContent(/the ink, not the word/i);
    expect(screen.queryByText(/cue: ink/i)).not.toBeInTheDocument();
  });

  it("explains the cue in switch mode", () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ mode: "switch" }));
    render(<StroopGame />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));

    // Regression: the example always claimed the answer was the ink, which is
    // wrong when a cue can ask for the word.
    expect(screen.getByText(/cue: ink/i)).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/the cue decides/i);
    expect(document.body).toHaveTextContent(/ink.*blue.*word.*red/i);
  });
});
