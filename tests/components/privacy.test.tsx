import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PrivacyPage from "../../app/privacy/page";

describe("Privacy and data agreement", () => {
  it("has a title, an effective date and says signing up means agreeing", () => {
    render(<PrivacyPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Privacy and data agreement" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Effective \d{1,2} \w+ \d{4}$/)).toBeInTheDocument();
    expect(screen.getByText(/by creating an account, you agree to it/i)).toBeInTheDocument();
  });

  it("names every service that handles data, linking their policies in a new tab", () => {
    render(<PrivacyPage />);
    for (const name of ["Vercel", "Neon", "Resend", "Google"]) {
      const link = screen.getByRole("link", { name });
      expect(link.getAttribute("href")).toMatch(/^https:\/\//);
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    expect(screen.getAllByText(/google analytics/i).length).toBeGreaterThan(0);
  });

  it("points to where data can be downloaded or deleted, and how to get in touch", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("link", { name: "Account settings" })).toHaveAttribute(
      "href",
      "/account/settings",
    );
    expect(screen.getByRole("heading", { name: /your choices/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /@/ }).getAttribute("href")).toMatch(/^mailto:/);
  });
});
