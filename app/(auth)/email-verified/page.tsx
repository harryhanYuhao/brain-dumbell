import type { Metadata } from "next";
import { Suspense } from "react";
import { EmailVerified } from "../forms";

export const metadata: Metadata = { title: "Email Verified" };

export default function Page() {
  return (
    <Suspense>
      <EmailVerified />
    </Suspense>
  );
}
