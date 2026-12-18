import type { Metadata } from "next";
import { RequireSession } from "./AccountShell";
import { GamesPanel } from "./GamesPanel";

export const metadata: Metadata = { title: "Your games" };

export default function Page() {
  return (
    <RequireSession>
      <GamesPanel />
    </RequireSession>
  );
}
