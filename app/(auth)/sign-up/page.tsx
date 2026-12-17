import type { Metadata } from "next";
import { SignUpForm } from "../forms";

export const metadata: Metadata = { title: "Create an account" };

export default function Page() {
  return <SignUpForm />;
}
