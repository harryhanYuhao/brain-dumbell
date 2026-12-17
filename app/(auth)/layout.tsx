import type { ReactNode } from "react";
import { Card } from "../components/ui";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-sm py-10">
      <Card>{children}</Card>
    </div>
  );
}
