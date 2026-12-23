import { describe, expect, it, vi } from "vitest";
import { authClient } from "../../app/lib/auth-client";

describe("authClient without a connection", () => {
  it("reports it as an error the forms can show, rather than throwing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    const results = await Promise.all([
      authClient.signIn.email({ email: "ada@example.test", password: "long-enough" }),
      authClient.updateUser({ name: "Ada" }),
      authClient.signOut(),
    ]);

    for (const { error } of results) {
      expect(error).toMatchObject({ code: "NETWORK_ERROR", status: 503 });
      expect(error?.message).toMatch(/couldn't reach the server/i);
    }
  });

  it("still throws for requests it cancelled itself", async () => {
    const abort = new DOMException("Aborted", "AbortError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abort));
    await expect(authClient.$fetch("/get-session", { signal: AbortSignal.abort() })).rejects.toBe(abort);
  });

  it("passes real answers through", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ code: "INVALID", message: "Wrong password" }, { status: 401 })),
    );
    const { error } = await authClient.signIn.email({ email: "ada@example.test", password: "nope-nope" });
    expect(error).toMatchObject({ message: "Wrong password", status: 401 });
  });
});
