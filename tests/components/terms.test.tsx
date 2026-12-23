import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import TermsPage from "../../app/terms/page";

describe("Terms of service", () => {
  it("has a title, an effective date and says using the site means agreeing", () => {
    render(<TermsPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Terms of service" })).toBeInTheDocument();
    expect(screen.getByText(/^Effective \d{1,2} \w+ \d{4}$/)).toBeInTheDocument();
    expect(screen.getByText(/by using the site or creating an account, you agree/i)).toBeInTheDocument();
  });

  it("links to the privacy agreement and the places it mentions", () => {
    render(<TermsPage />);
    const privacy = screen.getAllByRole("link", { name: "privacy and data agreement" });
    expect(privacy.length).toBeGreaterThan(0);
    for (const link of privacy) expect(link).toHaveAttribute("href", "/privacy");
    expect(screen.getByRole("link", { name: "About page" })).toHaveAttribute("href", "/about");
    expect(screen.getByRole("link", { name: "Account settings" })).toHaveAttribute(
      "href",
      "/account/settings",
    );
  });

  it("covers medical advice, fair play and liability, and gives a contact address", () => {
    render(<TermsPage />);
    for (const heading of [/not medical advice/i, /fair play/i, /limits on our liability/i]) {
      expect(screen.getByRole("heading", { level: 2, name: heading })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: /@/ }).getAttribute("href")).toMatch(/^mailto:/);
  });
});
