import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const pathname = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));
vi.mock("@vercel/analytics/next", () => ({ Analytics: () => <i>visits</i> }));
vi.mock("@vercel/speed-insights/next", () => ({ SpeedInsights: () => <i>speed</i> }));
vi.mock("@next/third-parties/google", () => ({ GoogleAnalytics: () => <i>google</i> }));

const { SiteAnalytics } = await import("../../app/components/SiteAnalytics");

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("SiteAnalytics", () => {
  it("runs on ordinary pages", () => {
    vi.stubEnv("NODE_ENV", "production");
    pathname.current = "/corsi";
    render(<SiteAnalytics />);
    for (const name of ["visits", "speed", "google"]) expect(screen.getByText(name)).toBeInTheDocument();
  });

  it("doesn't count visits while developing", () => {
    vi.stubEnv("NODE_ENV", "development");
    pathname.current = "/corsi";
    render(<SiteAnalytics />);
    expect(screen.queryByText("google")).not.toBeInTheDocument();
  });

  it("stays off the reset page, whose address holds the reset token", () => {
    vi.stubEnv("NODE_ENV", "production");
    pathname.current = "/reset-password";
    const { container } = render(<SiteAnalytics />);
    expect(container).toBeEmptyDOMElement();
  });
});
