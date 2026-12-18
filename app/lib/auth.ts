import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { Resend } from "resend";
import { db } from "./db";
import * as schema from "./db/schema";

const resend = new Resend(process.env.RESEND_API_KEY);

async function sendEmail(to: string, subject: string, text: string) {
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to,
    subject,
    text,
  });
  if (error) throw new Error(`Email failed: ${error.message}`);
}

// Preview deployments have no BETTER_AUTH_URL; use Vercel's URLs instead.
const vercelUrls = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]
  .filter(Boolean)
  .map((host) => `https://${host}`);

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL ?? vercelUrls[0],
  trustedOrigins: vercelUrls,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail(
        user.email,
        "Reset your Brain Dumbell password",
        `Reset your password: ${url}`,
      );
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail(
        user.email,
        "Verify your Brain Dumbell email",
        `Confirm your email: ${url}`,
      );
    },
  },
  user: { deleteUser: { enabled: true } },
  rateLimit: { storage: "database" },
  hooks: {
    // With verification required, Better Auth answers a sign-up for an existing
    // email with a fake success and sends nothing. Say so instead.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email" || typeof ctx.body?.email !== "string")
        return;
      const existing = await ctx.context.internalAdapter.findUserByEmail(
        ctx.body.email.toLowerCase(),
      );
      if (existing) {
        throw new APIError("UNPROCESSABLE_ENTITY", {
          code: "EMAIL_ALREADY_REGISTERED",
          message: "This email is already registered.",
        });
      }
    }),
  },
  plugins: [nextCookies()], // keep this last
});
