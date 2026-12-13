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
    expect(summary).toContain("unweighted average change is +4.00%");
    expect(summary).toContain("Largest reported gain: leader");
    expect(summary).toContain("Largest reported loss: laggard");
  });

  it("does not label negative assets as gainers", () => {
    const coins = [coin("down-most", -8), coin("down-less", -1)];
    const movers = getTopMovers(coins);
    const summary = createDailySummary(coins);

    expect(movers.gainers).toEqual([]);
    expect(movers.losers.map(({ id }) => id)).toEqual(["down-most", "down-less"]);
    expect(summary).toContain("No positive changes were reported.");
    expect(summary).not.toContain("Largest reported gain:");
    expect(summary).toContain("Largest reported loss: down-most");
  });

  it("does not label positive assets as losers", () => {
    const coins = [coin("up-most", 8), coin("up-less", 1)];
    const movers = getTopMovers(coins);
    const summary = createDailySummary(coins);

    expect(movers.gainers.map(({ id }) => id)).toEqual(["up-most", "up-less"]);
    expect(movers.losers).toEqual([]);
    expect(summary).toContain("Largest reported gain: up-most");
    expect(summary).toContain("No negative changes were reported.");
    expect(summary).not.toContain("Largest reported loss:");
  });

  it("reports neither gainers nor losers when all changes are zero", () => {
    const coins = [coin("flat-one", 0), coin("flat-two", 0)];
    const movers = getTopMovers(coins);
    const summary = createDailySummary(coins);

    expect(movers.gainers).toEqual([]);
    expect(movers.losers).toEqual([]);
    expect(summary).toContain("No positive changes were reported.");
    expect(summary).toContain("No negative changes were reported.");
    expect(summary).not.toContain("Largest reported gain:");
    expect(summary).not.toContain("Largest reported loss:");
  });

  it("excludes non-finite changes from mover and recap calculations", () => {
    const coins = [coin("finite", 5), coin("not-a-number", Number.NaN), coin("infinite", Infinity)];

    expect(getTopMovers(coins).gainers.map(({ id }) => id)).toEqual(["finite"]);
    expect(createDailySummary(coins)).toContain("Among 1 asset");
    expect(createDailySummary(coins)).not.toContain("NaN");
    expect(createDailySummary(coins)).not.toContain("Infinity");
  });

  it("handles missing change data without producing NaN", () => {
    const summary = createDailySummary([coin("unknown", null)]);
    expect(summary).toContain("24-hour change data is unavailable");
    expect(summary).not.toContain("NaN");
  });

  it("describes empty market data as unavailable rather than still loading", () => {
    expect(createDailySummary([])).toBe("No market data is available to generate a recap.");
  });
});
