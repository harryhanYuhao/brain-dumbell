"use client";

import { GoogleAnalytics } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { usePathname } from "next/navigation";

/**
 * Visit counts and page speed. All three report the page's full address, so
 * they stay off the password reset page, whose address holds the reset token.
 */
export function SiteAnalytics() {
  if (usePathname() === "/reset-password") return null;
  return (
    <>
      <Analytics />
      <SpeedInsights />
      {/* In development Vercel's two only log, but Google's would count the visit. */}
      {process.env.NODE_ENV === "production" && <GoogleAnalytics gaId="G-EP1ERTJCNT" />}
    </>
  );
}
