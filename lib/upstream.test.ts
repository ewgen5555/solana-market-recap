import { afterEach, describe, expect, it, vi } from "vitest";
import { UpstreamTimeoutError, UPSTREAM_TIMEOUT_MS, withUpstreamTimeout } from "./upstream";

afterEach(() => {
  vi.useRealTimers();
});

describe("upstream timeout", () => {
  it("aborts a request at the configured deadline and reports a timeout", async () => {
    vi.useFakeTimers();
    const request = withUpstreamTimeout(
      (signal) =>
        new Promise<never>((_, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason));
        }),
    );
    const assertion = expect(request).rejects.toBeInstanceOf(UpstreamTimeoutError);

    await vi.advanceTimersByTimeAsync(UPSTREAM_TIMEOUT_MS);
    await assertion;
  });

  it("preserves non-timeout upstream errors", async () => {
    const error = new Error("upstream unavailable");

    await expect(withUpstreamTimeout(() => Promise.reject(error))).rejects.toBe(error);
  });
});
