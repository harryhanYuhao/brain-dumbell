import { beforeEach, describe, expect, it, vi } from "vitest";
import { readNumber, writeNumber } from "../../app/lib/stored-value";

const signOut = vi.hoisted(() => vi.fn());
vi.mock("../../app/lib/auth-client", () => ({ authClient: { signOut } }));

const { signOutAndForget } = await import("../../app/lib/account");
const { forgetDevice, syncNow, trackLocalChanges } = await import("../../app/lib/sync-client");

const BEST = "brain-dumbell:corsi-best:t";

function serverAnswers(status: number) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ entries: [], cursor: 100 }, { status })),
  );
}

describe("signOutAndForget", () => {
  beforeEach(async () => {
    forgetDevice();
    signOut.mockResolvedValue({ error: null });
    writeNumber(BEST, 5);
    serverAnswers(200);
    await syncNow("u1");
  });

  it("signs out and clears the account's values from the device", async () => {
    expect(await signOutAndForget("u1")).toBe("signed-out");
    expect(readNumber(BEST)).toBeNull();
  });

  it("keeps everything when the server couldn't sign the user out", async () => {
    signOut.mockResolvedValue({ error: { status: 503 } });
    expect(await signOutAndForget("u1")).toBe("failed");
    expect(readNumber(BEST)).toBe(5);
  });

  it("asks before throwing away progress that hasn't been saved", async () => {
    const stop = trackLocalChanges(() => {});
    writeNumber(BEST, 6);
    stop();
    serverAnswers(503);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);

    expect(await signOutAndForget("u1")).toBe("cancelled");
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(signOut).not.toHaveBeenCalled();
    expect(readNumber(BEST)).toBe(6);
  });

  it("doesn't ask when there is nothing unsaved to lose", async () => {
    serverAnswers(503);
    const confirm = vi.spyOn(window, "confirm");
    expect(await signOutAndForget("u1")).toBe("signed-out");
    expect(confirm).not.toHaveBeenCalled();
  });
});
