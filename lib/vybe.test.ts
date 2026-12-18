import { describe, expect, it } from "vitest";
import { parseVybeCandles } from "./vybe";

const candle = (time: number, close = "102") => ({
  time,
  open: "100",
  high: "105",
  low: "98",
  close,
  volumeUsd: "1200.5",
  count: 14,
});

describe("Vybe candle parsing", () => {
  it("normalizes numeric strings and sorts the latest hourly candles chronologically", () => {
    const parsed = parseVybeCandles({ data: [candle(200), candle(100)] });

    expect(parsed).toEqual([
      { time: 100, open: 100, high: 105, low: 98, close: 102, volumeUsd: 1200.5, count: 14 },
      { time: 200, open: 100, high: 105, low: 98, close: 102, volumeUsd: 1200.5, count: 14 },
    ]);
  });

  it("rejects malformed response shapes and impossible or non-finite candles", () => {
    expect(parseVybeCandles({ candles: [] })).toBeNull();
    expect(parseVybeCandles({ data: [{ ...candle(100), high: "99" }] })).toBeNull();
    expect(parseVybeCandles({ data: [{ ...candle(100), volumeUsd: "Infinity" }] })).toBeNull();
    expect(parseVybeCandles({ data: [candle(Number.MAX_SAFE_INTEGER)] })).toBeNull();
  });

  it("limits oversized API responses to the newest 24 candles", () => {
    const parsed = parseVybeCandles({ data: Array.from({ length: 30 }, (_, index) => candle(index)) });

    expect(parsed).toHaveLength(24);
    expect(parsed?.[0].time).toBe(6);
    expect(parsed?.[23].time).toBe(29);
  });
});
