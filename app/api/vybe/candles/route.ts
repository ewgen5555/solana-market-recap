import { NextResponse } from "next/server";
import type { Feed } from "../../../../lib/market";
import { parseVybeCandles } from "../../../../lib/vybe";
import { UpstreamTimeoutError, withUpstreamTimeout } from "../../../../lib/upstream";

export const dynamic = "force-dynamic";
export const maxDuration = 15;

const SOL_MINT = "So11111111111111111111111111111111111111112";

export async function GET() {
  const apiKey = process.env.VYBE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Vybe candles are not configured. Add a server-side VYBE_API_KEY to enable this feed." },
      { status: 503 },
    );
  }

  const params = new URLSearchParams({ resolution: "1h", limit: "24" });
  try {
    return await withUpstreamTimeout(async (signal) => {
      const response = await fetch(
        `https://api.vybenetwork.xyz/v4/tokens/${SOL_MINT}/candles?${params.toString()}`,
        {
          headers: { Accept: "application/json", "X-API-KEY": apiKey },
          next: { revalidate: 120 },
          signal,
        },
      );

      if (!response.ok) {
        const status = response.status === 401 || response.status === 403 ? 502 : response.status;
        const message = response.status === 401 || response.status === 403
          ? "Vybe rejected the API key or this endpoint is not available on its plan. Check VYBE_API_KEY and plan access."
          : response.status === 429
            ? "Vybe rate or credit limit reached. Please try again later."
            : `Vybe returned HTTP ${response.status}. Please try again later.`;
        return NextResponse.json({ error: message }, { status });
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        return NextResponse.json(
          { error: "Vybe returned an invalid response. Please try again later." },
          { status: 502 },
        );
      }
      const data = parseVybeCandles(payload);
      if (!data) {
        return NextResponse.json(
          { error: "Vybe returned unexpected candle data. Please try again later." },
          { status: 502 },
        );
      }

      const feed: Feed<typeof data[number]> = {
        data,
        fetchedAt: new Date().toISOString(),
        source: "Vybe",
      };
      return NextResponse.json(feed, { headers: { "Cache-Control": "no-store" } });
    });
  } catch (error) {
    if (error instanceof UpstreamTimeoutError) {
      return NextResponse.json(
        { error: "Vybe did not respond within 12 seconds. Please try again." },
        { status: 504 },
      );
    }
    console.error("Vybe candles request failed", error);
    return NextResponse.json(
      { error: "Could not reach Vybe. Check your connection and try again." },
      { status: 502 },
    );
  }
}
