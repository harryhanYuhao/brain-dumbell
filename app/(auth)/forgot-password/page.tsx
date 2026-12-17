import type { Metadata } from "next";
import { ForgotPasswordForm } from "../forms";

export const metadata: Metadata = { title: "Reset Password" };

export default function Page() {
  return <ForgotPasswordForm />;
}
