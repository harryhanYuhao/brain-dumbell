import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  Card,
  ExitButton,
  Field,
  PrimaryButton,
  ProgressBar,
  ResultHeadline,
  SecondaryButton,
  Segmented,
  Stat,
  Stepper,
  Switch,
} from "../../app/components/ui";

const noop = () => {};

describe("Card and Stat", () => {
  it("renders children", () => {
    render(
      <Card>
        <p>inside</p>
      </Card>,
    );
    expect(screen.getByText("inside")).toBeInTheDocument();
  });

  it("renders a term and its value", () => {
    render(
      <dl>
        <Stat label="Accuracy" value="87%" />
      </dl>,
    );
    expect(screen.getByText("Accuracy")).toBeInTheDocument();
    expect(screen.getByText("87%")).toBeInTheDocument();
  });
});

describe("buttons", () => {
  it("calls PrimaryButton and SecondaryButton handlers", async () => {
    const user = userEvent.setup();
    const primary = vi.fn();
    const secondary = vi.fn();
    render(
      <>
        <PrimaryButton onClick={primary}>Start</PrimaryButton>
        <SecondaryButton onClick={secondary}>Change</SecondaryButton>
        <ExitButton onClick={noop} />
      </>,
    );

    const start = screen.getByRole("button", { name: "Start" });
    // Regression: without type="button" a PrimaryButton inside a form submits it.
    expect(start).toHaveAttribute("type", "button");
    await user.click(start);
    await user.click(screen.getByRole("button", { name: "Change" }));
    expect(primary).toHaveBeenCalledOnce();
    expect(secondary).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Exit" })).toHaveAttribute("type", "button");
  });
});

describe("Stepper", () => {
  it("shows the value and steps up and down", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<Stepper value={4} range={[3, 9]} onChange={onChange} label="digits" />);

    expect(screen.getByText("4")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "More digits" }));
    expect(onChange).toHaveBeenCalledWith(5);
    await user.click(screen.getByRole("button", { name: "Fewer digits" }));
    expect(onChange).toHaveBeenLastCalledWith(3);

    rerender(<Stepper value={3} range={[3, 9]} onChange={onChange} label="digits" />);
    expect(screen.getByRole("button", { name: "Fewer digits" })).toBeDisabled();

    rerender(<Stepper value={9} range={[3, 9]} onChange={onChange} label="digits" />);
    expect(screen.getByRole("button", { name: "More digits" })).toBeDisabled();
  });
});

describe("Segmented", () => {
  it("marks the selected option and reports changes", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Segmented
        options={[
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
        ]}
        value="light"
        onChange={onChange}
      />,
    );

    expect(screen.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "false");

    await user.click(screen.getByRole("button", { name: "Dark" }));
    expect(onChange).toHaveBeenCalledWith("dark");
  });
});

describe("Switch", () => {
  it("toggles through the label and reports the new value", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <Switch checked={false} onChange={onChange}>
        Off
      </Switch>,
    );

    const checkbox = screen.getByRole("checkbox");
    expect(checkbox).not.toBeChecked();
    await user.click(screen.getByText("Off"));
    expect(onChange).toHaveBeenCalledWith(true);

    rerender(
      <Switch checked onChange={onChange}>
        On
      </Switch>,
    );
    expect(screen.getByRole("checkbox")).toBeChecked();
    await user.click(screen.getByRole("checkbox"));
    expect(onChange).toHaveBeenLastCalledWith(false);
  });
});

describe("ProgressBar", () => {
  it("clamps the fill between 0% and 100%", () => {
    const { container, rerender } = render(<ProgressBar value={0.5} />);
    const fill = () => container.firstElementChild?.firstElementChild as HTMLElement;
    expect(fill().style.width).toBe("50%");

    rerender(<ProgressBar value={2} />);
    expect(fill().style.width).toBe("100%");

    rerender(<ProgressBar value={-1} />);
    expect(fill().style.width).toBe("0%");
  });
});

describe("Field", () => {
  it("shows a label, hint and children", () => {
    render(
      <Field label="Digits" hint="10–99">
        <span>control</span>
      </Field>,
    );
    expect(screen.getByText("Digits")).toBeInTheDocument();
    expect(screen.getByText("10–99")).toBeInTheDocument();
    expect(screen.getByText("control")).toBeInTheDocument();
  });
});

describe("ResultHeadline", () => {
  it("celebrates a new best", () => {
    render(<ResultHeadline label="Correct" value={12} best={{ value: 12, isNew: true }} />);
    expect(screen.getByText("Correct")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText(/new personal best/i)).toBeInTheDocument();
  });

  it("shows the previous best otherwise", () => {
    render(
      <ResultHeadline
        label="Correct"
        value={8}
        best={{ value: 15, isNew: false }}
        meta="medium"
      />,
    );
    expect(screen.getByText("Personal best: 15")).toBeInTheDocument();
    expect(screen.getByText("medium")).toBeInTheDocument();
  });

  it("omits the best line when there is none", () => {
    render(<ResultHeadline label="Correct" value={0} best={null} />);
    expect(screen.queryByText(/personal best/i)).not.toBeInTheDocument();
  });
});
