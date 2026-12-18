import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Vybe candle route", () => {
  it("keeps the optional feed disabled when no API key is configured", async () => {
    vi.stubEnv("VYBE_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET();

    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain("VYBE_API_KEY");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns normalized candle data from Vybe", async () => {
    vi.stubEnv("VYBE_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: [{ time: 1_765_000_000, open: "100", high: "105", low: "98", close: "102", volumeUsd: "2000", count: 25 }],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET();
    const feed = await response.json();

    expect(response.status).toBe(200);
    expect(feed.source).toBe("Vybe");
    expect(feed.data[0].close).toBe(102);
    expect(fetchMock.mock.calls[0][0]).toContain("resolution=1h&limit=24");
    expect(fetchMock.mock.calls[0][1].headers["X-API-KEY"]).toBe("test-key");
  });

  it("surfaces Vybe rate-limit errors without replacing them with sample data", async () => {
    vi.stubEnv("VYBE_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 429 })));

    const response = await GET();

    expect(response.status).toBe(429);
    expect((await response.json()).error).toContain("credit limit");
  });
});
