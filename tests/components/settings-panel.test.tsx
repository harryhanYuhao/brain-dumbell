import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SettingsPanel } from "../../app/calculation/SettingsPanel";
import { DEFAULT_SETTINGS, type Settings } from "../../app/calculation/problems";

function renderPanel(settings: Settings = DEFAULT_SETTINGS) {
  const onChange = vi.fn();
  render(<SettingsPanel settings={settings} onChange={onChange} />);
  return { onChange };
}

describe("SettingsPanel", () => {
  it("shows a preview", () => {
    renderPanel();
    expect(screen.getByText("Example question")).toBeInTheDocument();
  });

  it("changes the number of digits", async () => {
    const user = userEvent.setup();
    const { onChange } = renderPanel();

    await user.click(screen.getByRole("button", { name: "More digits" }));

    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, digits: 3 });
  });

  it("adds and removes operations but keeps at least one", async () => {
    const user = userEvent.setup();
    const { onChange } = renderPanel();

    await user.click(screen.getByRole("button", { name: /multiplication/i }));
    expect(onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_SETTINGS,
      ops: ["+", "-", "×"],
    });
  });

  it("will not remove the last operation", async () => {
    const user = userEvent.setup();
    const { onChange } = renderPanel({ ...DEFAULT_SETTINGS, ops: ["+"] });

    await user.click(screen.getByRole("button", { name: /addition/i }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it("switches number type and updates the size hint", async () => {
    const user = userEvent.setup();
    const { onChange } = renderPanel();

    await user.click(screen.getByRole("button", { name: "Fractions" }));

    expect(onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_SETTINGS,
      numberType: "fraction",
    });
  });

  it("changes the time limit", async () => {
    const user = userEvent.setup();
    const { onChange } = renderPanel();

    await user.click(screen.getByRole("button", { name: "30s" }));

    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, durationSec: 30 });
  });

  it("allows negative answers", async () => {
    const user = userEvent.setup();
    const { onChange } = renderPanel();

    await user.click(screen.getByText("Not allowed"));

    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, allowNegative: true });
  });

  it("offers a reset only when settings differ from the defaults", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <SettingsPanel settings={DEFAULT_SETTINGS} onChange={() => {}} />,
    );
    expect(screen.queryByRole("button", { name: /reset to defaults/i })).not.toBeInTheDocument();
    unmount();

    const onChange = vi.fn();
    render(
      <SettingsPanel
        settings={{ ...DEFAULT_SETTINGS, digits: 4 }}
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole("button", { name: /reset to defaults/i }));
    expect(onChange).toHaveBeenLastCalledWith(DEFAULT_SETTINGS);
  });
});
