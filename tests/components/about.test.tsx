import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AboutPage from "../../app/about/page";
import { exercises } from "../../app/exercises";

const pathname = vi.hoisted(() => ({ current: "/about" }));
vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
  useRouter: () => ({ push: vi.fn() }),
}));
// The header's account button asks the server for the session; stay signed out.
vi.mock("../../app/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: null, isPending: false }) },
}));

const { SiteHeader } = await import("../../app/components/SiteHeader");

describe("About page", () => {
  it("says what the site is and counts the exercises", () => {
    render(<AboutPage />);
    expect(screen.getByRole("heading", { level: 1, name: /what is brain dumbell/i })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`${exercises.length} short exercises`))).toBeInTheDocument();
  });

  it("summarises the research and links every source in a new tab", () => {
    render(<AboutPage />);
    expect(screen.getByRole("heading", { level: 2, name: /does brain training work/i })).toBeInTheDocument();
    const sources = screen.getAllByRole("listitem").map((li) => li.querySelector("a")!);
    expect(sources.length).toBeGreaterThan(0);
    for (const link of sources) {
      expect(link.getAttribute("href")).toMatch(/^https:\/\//);
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
  });
});

describe("SiteHeader", () => {
  it("links to the About page and marks it current there", () => {
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute("href", "/about");
    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute("aria-current", "page");

    pathname.current = "/";
    render(<SiteHeader />);
    expect(screen.getAllByRole("link", { name: "About" })[1]).not.toHaveAttribute("aria-current");
  });

  it("offers sign-in when signed out", () => {
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  });
});
