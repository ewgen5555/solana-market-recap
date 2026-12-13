import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const params = new URLSearchParams({
    vs_currency: "usd",
    category: "solana-ecosystem",
    order: "market_cap_desc",
    per_page: "100",
    page: "1",
    sparkline: "false",
    price_change_percentage: "24h",
  });
  const headers: Record<string, string> = { Accept: "application/json" };
  const apiKey = process.env.COINGECKO_API_KEY;
  if (apiKey) headers["x-cg-demo-api-key"] = apiKey;

  try {
    const response = await fetch(
      `https://api.coingecko.com/api/v3/coins/markets?${params.toString()}`,
      { headers, next: { revalidate: 120 } },
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: `CoinGecko returned HTTP ${response.status}. Please try again later.` },
        { status: response.status },
      );
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      return NextResponse.json(
        { error: "CoinGecko returned an unexpected response. Please try again later." },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { data, fetchedAt: new Date().toISOString(), source: "CoinGecko" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("CoinGecko request failed", error);
    return NextResponse.json(
      { error: "Could not reach CoinGecko. Check your connection and try again." },
      { status: 502 },
    );
  }
}
