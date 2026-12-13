export type MarketCoin = {
  id: string;
  name: string;
  symbol: string;
  image: string;
  current_price: number | null;
  market_cap: number | null;
  total_volume: number | null;
  price_change_percentage_24h: number | null;
  last_updated: string | null;
};

export type DexPool = {
  id: string;
  name: string;
  address: string;
  baseTokenPriceUsd: number | null;
  volume24hUsd: number | null;
  change24h: number | null;
  reserveUsd: number | null;
};

export type Feed<T> = {
  data: T[];
  fetchedAt: string;
  source: string;
};

export function getTopMovers(coins: MarketCoin[], limit = 5) {
  const withChange = coins.filter(
    (coin): coin is MarketCoin & { price_change_percentage_24h: number } =>
      typeof coin.price_change_percentage_24h === "number",
  );

  return {
    gainers: [...withChange]
      .sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h)
      .slice(0, limit),
    losers: [...withChange]
      .sort((a, b) => a.price_change_percentage_24h - b.price_change_percentage_24h)
      .slice(0, limit),
  };
}

export function createDailySummary(coins: MarketCoin[]) {
  if (coins.length === 0) return "Market recap is unavailable until live data loads.";

  const reported = coins.filter(
    (coin): coin is MarketCoin & { price_change_percentage_24h: number } =>
      typeof coin.price_change_percentage_24h === "number",
  );
  if (reported.length === 0) {
    return `Loaded ${coins.length} CoinGecko Solana Ecosystem category assets. 24-hour change data is unavailable.`;
  }

  const average =
    reported.reduce((sum, coin) => sum + coin.price_change_percentage_24h, 0) /
    reported.length;
  const gainersCount = reported.filter(
    (coin) => coin.price_change_percentage_24h > 0,
  ).length;
  const { gainers, losers } = getTopMovers(reported, 1);
  const direction = average > 0.05 ? "higher" : average < -0.05 ? "lower" : "nearly flat";
  const leader = gainers[0];
  const laggard = losers[0];

  return `The category is ${direction} over 24 hours, averaging ${formatPercent(average)}. ${gainersCount} of ${reported.length} assets are up. Top mover: ${leader.name} (${formatPercent(leader.price_change_percentage_24h)}); weakest: ${laggard.name} (${formatPercent(laggard.price_change_percentage_24h)}).`;
}

export function formatPercent(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
}

export function formatUsd(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value < 1 ? 6 : 2,
  }).format(value);
}

export function formatCompactUsd(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatTimestamp(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
