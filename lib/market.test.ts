import { describe, expect, it } from "vitest";
import { createDailySummary, getTopMovers, MarketCoin } from "./market";

const coin = (id: string, change: number | null): MarketCoin => ({
  id,
  name: id,
  symbol: id,
  image: "",
  current_price: 1,
  market_cap: 10,
  total_volume: 3,
  price_change_percentage_24h: change,
  last_updated: null,
});

describe("market insights", () => {
  it("ranks only assets with reported 24-hour changes", () => {
    const movers = getTopMovers([coin("up", 12), coin("down", -4), coin("unknown", null)], 1);
    expect(movers.gainers.map(({ id }) => id)).toEqual(["up"]);
    expect(movers.losers.map(({ id }) => id)).toEqual(["down"]);
  });

  it("builds a recap from available market metrics", () => {
    const summary = createDailySummary([coin("leader", 10), coin("laggard", -2)]);
    expect(summary).toContain("averaging +4.00%");
    expect(summary).toContain("Top mover: leader");
    expect(summary).toContain("weakest: laggard");
  });

  it("handles missing change data without producing NaN", () => {
    const summary = createDailySummary([coin("unknown", null)]);
    expect(summary).toContain("24-hour change data is unavailable");
    expect(summary).not.toContain("NaN");
  });
});
