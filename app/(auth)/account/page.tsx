import type { Metadata } from "next";
import { AccountPanel } from "./AccountPanel";

export const metadata: Metadata = { title: "Your account" };

export default function Page() {
  return <AccountPanel />;
}
