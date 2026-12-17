import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteHeader } from "./components/SiteHeader";
import { SyncProvider } from "./components/SyncProvider";
import { Analytics } from "@vercel/analytics/next"
import { GoogleAnalytics } from "@next/third-parties/google";
import { SpeedInsights } from "@vercel/speed-insights/next"
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Brain Dumbell",
    template: "%s · Brain Dumbell",
  },
  description: "Short, focused exercises to train your brain.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/* Next 16 bails out of static prerendering when the root layout renders no
          <head>. It stays empty now that the light/dark theme script is gone. */}
      <head />
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader />
        <SyncProvider />
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-10 pt-2 sm:px-6">
          {children}
        </main>
        <footer className="border-t border-border py-6 text-center text-xs text-muted">
          Lift a little every day.
        </footer>
      </body>
      <Analytics />
      <GoogleAnalytics gaId="G-EP1ERTJCNT" />
      <SpeedInsights />
    </html>
  );
}
