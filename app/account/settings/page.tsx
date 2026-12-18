import type { Metadata } from "next";
import { RequireSession } from "../AccountShell";
import { SettingsPanel } from "./SettingsPanel";

export const metadata: Metadata = { title: "Account settings" };

export default function Page() {
  return (
    <RequireSession>
      <SettingsPanel />
    </RequireSession>
  );
}
