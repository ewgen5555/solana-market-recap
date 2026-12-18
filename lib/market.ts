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

export type SolanaCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volumeUsd: number;
  count: number;
};

export type Feed<T> = {
  data: T[];
  fetchedAt: string;
  source: string;
};

function hasReportedChange(
  coin: MarketCoin,
): coin is MarketCoin & { price_change_percentage_24h: number } {
  return (
    typeof coin.price_change_percentage_24h === "number" &&
    Number.isFinite(coin.price_change_percentage_24h)
  );
}

export function getTopMovers(coins: MarketCoin[], limit = 5) {
  const withChange = coins.filter(hasReportedChange);
  const gainers = withChange.filter((coin) => coin.price_change_percentage_24h > 0);
  const losers = withChange.filter((coin) => coin.price_change_percentage_24h < 0);

  return {
    gainers: [...gainers]
      .sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h)
      .slice(0, limit),
    losers: [...losers]
      .sort((a, b) => a.price_change_percentage_24h - b.price_change_percentage_24h)
      .slice(0, limit),
  };
}

export function createDailySummary(coins: MarketCoin[]) {
  if (coins.length === 0) return "No market data is available to generate a recap.";

  const reported = coins.filter(hasReportedChange);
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
  const leader = gainers[0];
  const laggard = losers[0];

  const assetCount = reported.length === 1 ? "asset" : "assets";
  const changes = [
    `Among ${reported.length} ${assetCount} with reported 24-hour changes, the unweighted average change is ${formatPercent(average)}; ${gainersCount} of ${reported.length} are up.`,
    leader
      ? `Largest reported gain: ${leader.name} (${formatPercent(leader.price_change_percentage_24h)}).`
      : "No positive changes were reported.",
    laggard
      ? `Largest reported loss: ${laggard.name} (${formatPercent(laggard.price_change_percentage_24h)}).`
      : "No negative changes were reported.",
  ];
  return changes.join(" ");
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
