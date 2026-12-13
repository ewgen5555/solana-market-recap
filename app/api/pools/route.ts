import { NextResponse } from "next/server";
import type { DexPool } from "@/lib/market";

export const dynamic = "force-dynamic";

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function GET() {
  try {
    const response = await fetch(
      "https://api.geckoterminal.com/api/v2/networks/solana/pools?page=1",
      { headers: { Accept: "application/json" }, next: { revalidate: 120 } },
    );
    if (!response.ok) {
      return NextResponse.json(
        { error: `GeckoTerminal returned HTTP ${response.status}. Please try again later.` },
        { status: response.status },
      );
    }

    const result = await response.json();
    if (!Array.isArray(result.data)) {
      return NextResponse.json(
        { error: "GeckoTerminal returned an unexpected response. Please try again later." },
        { status: 502 },
      );
    }
    const data: DexPool[] = result.data.map(
      (pool: { id: string; attributes: Record<string, unknown> }) => {
        const volume = pool.attributes.volume_usd as Record<string, unknown> | undefined;
        const change = pool.attributes.price_change_percentage as
          | Record<string, unknown>
          | undefined;
        return {
          id: pool.id,
          name: String(pool.attributes.name ?? "Unknown pool"),
          address: String(pool.attributes.address ?? ""),
          baseTokenPriceUsd: numberOrNull(pool.attributes.base_token_price_usd),
          volume24hUsd: numberOrNull(volume?.h24),
          change24h: numberOrNull(change?.h24),
          reserveUsd: numberOrNull(pool.attributes.reserve_in_usd),
        };
      },
    );

    return NextResponse.json(
      { data, fetchedAt: new Date().toISOString(), source: "GeckoTerminal" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("GeckoTerminal request failed", error);
    return NextResponse.json(
      { error: "Could not reach GeckoTerminal. Check your connection and try again." },
      { status: 502 },
    );
  }
}
