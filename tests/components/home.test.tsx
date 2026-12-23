import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Home from "../../app/page";
import { categories, exercises } from "../../app/exercises";

// The menu reads the router; tests only care about its own state.
const pathname = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
}));

const { ExercisesMenu } = await import("../../app/components/ExercisesMenu");

describe("Home page", () => {
  it("renders a section and a card for every category", () => {
    render(<Home />);
    for (const category of categories) {
      expect(screen.getByRole("heading", { name: category.name, level: 2 })).toBeInTheDocument();
      const count = exercises.filter((e) => e.category === category.id).length;
      expect(
        within(screen.getByRole("navigation", { name: "Categories" })).getByRole("link", {
          name: new RegExp(`${category.name}\\s+${count}`),
        }),
      ).toBeInTheDocument();
    }
  });

  it("links every exercise to its page", () => {
    render(<Home />);
    for (const exercise of exercises) {
      expect(screen.getByRole("link", { name: new RegExp(exercise.name) })).toHaveAttribute(
        "href",
        exercise.href,
      );
    }
  });

  it("marks the newest games as new on their cards", () => {
    render(<Home />);
    const fresh = exercises.filter((e) => e.isNew);
    expect(fresh).toHaveLength(10);
    for (const exercise of exercises) {
      const card = screen.getByRole("link", { name: new RegExp(exercise.name) });
      if (exercise.isNew) expect(within(card).getByText("New")).toBeInTheDocument();
      else expect(within(card).queryByText("New")).not.toBeInTheDocument();
    }
  });
});

describe("Home page favourites", () => {
  const favourites = () => screen.queryByRole("heading", { name: "Favourites", level: 2 });
  const pinnedLinks = () =>
    within(favourites()!.closest("section")!)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));

  it("has no Favourites section until a game is starred", () => {
    render(<Home />);
    expect(favourites()).not.toBeInTheDocument();
    for (const exercise of exercises) {
      expect(screen.getByRole("button", { name: `Favourite ${exercise.name}` })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    }
  });

  it("pins starred games at the top, in the order they were starred", async () => {
    const user = userEvent.setup();
    render(<Home />);

    await user.click(screen.getByRole("button", { name: "Favourite Schulte Table" }));
    await user.click(screen.getByRole("button", { name: "Favourite N-Back" }));

    const section = favourites()!.closest("section")!;
    expect(pinnedLinks()).toEqual(["/schulte", "/n-back"]);
    // Above every category.
    const memory = screen.getByRole("heading", { name: "Memory", level: 2 });
    expect(section.compareDocumentPosition(memory) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Both copies of the star show it's pinned.
    for (const star of screen.getAllByRole("button", { name: "Favourite N-Back" })) {
      expect(star).toHaveAttribute("aria-pressed", "true");
    }
  });

  it("unpins a game from either copy of its star", async () => {
    const user = userEvent.setup();
    render(<Home />);
    await user.click(screen.getByRole("button", { name: "Favourite Corsi Blocks" }));
    await user.click(screen.getByRole("button", { name: "Favourite Stroop Clash" }));

    const section = favourites()!.closest("section")!;
    await user.click(within(section).getByRole("button", { name: "Favourite Corsi Blocks" }));
    expect(pinnedLinks()).toEqual(["/stroop"]);

    await user.click(screen.getAllByRole("button", { name: "Favourite Stroop Clash" })[1]);
    expect(favourites()).not.toBeInTheDocument();
  });

  it("shows favourites saved before the page loaded", () => {
    localStorage.setItem("brain-dumbell:favourites", JSON.stringify(["/tower", "/retired-game"]));
    render(<Home />);
    expect(pinnedLinks()).toEqual(["/tower"]);
  });
});

describe("ExercisesMenu", () => {
  it("is closed until the button is pressed", async () => {
    const user = userEvent.setup();
    render(<ExercisesMenu exercises={exercises} />);
    const button = screen.getByRole("button", { name: /exercises/i });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: /n-back/i })).not.toBeInTheDocument();

    await user.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: /n-back/i })).toHaveAttribute("href", "/n-back");
  });

  it("shows every exercise once, grouped by category", async () => {
    const user = userEvent.setup();
    render(<ExercisesMenu exercises={exercises} />);
    await user.click(screen.getByRole("button", { name: /exercises/i }));
    for (const exercise of exercises) {
      expect(screen.getByRole("link", { name: new RegExp(exercise.name) })).toBeInTheDocument();
    }
    for (const category of categories) {
      expect(screen.getByText(category.name)).toBeInTheDocument();
    }
  });

  it("marks the current page and closes on navigation", async () => {
    pathname.current = "/schulte";
    const user = userEvent.setup();
    render(<ExercisesMenu exercises={exercises} />);
    await user.click(screen.getByRole("button", { name: /exercises/i }));

    const current = screen.getByRole("link", { name: /schulte table/i });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /n-back/i })).not.toHaveAttribute("aria-current");

    await user.click(current);
    expect(screen.queryByRole("link", { name: /n-back/i })).not.toBeInTheDocument();
    pathname.current = "/";
  });

  it("closes on Escape and on an outside click", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <ExercisesMenu exercises={exercises} />
        <button type="button">outside</button>
      </div>,
    );
    const toggle = screen.getByRole("button", { name: /exercises/i });

    await user.click(toggle);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("link", { name: /n-back/i })).not.toBeInTheDocument();

    await user.click(toggle);
    await user.click(screen.getByRole("button", { name: "outside" }));
    expect(screen.queryByRole("link", { name: /n-back/i })).not.toBeInTheDocument();
  });
});
