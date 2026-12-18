import type { SolanaCandle } from "./market";

function finiteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseVybeCandles(payload: unknown): SolanaCandle[] | null {
  if (!payload || typeof payload !== "object" || !Array.isArray((payload as { data?: unknown }).data)) {
    return null;
  }

  const candles: SolanaCandle[] = [];
  for (const item of (payload as { data: unknown[] }).data) {
    if (!item || typeof item !== "object") return null;
    const row = item as Record<string, unknown>;
    const time = finiteNumber(row.time);
    const open = finiteNumber(row.open);
    const high = finiteNumber(row.high);
    const low = finiteNumber(row.low);
    const close = finiteNumber(row.close);
    const volumeUsd = finiteNumber(row.volumeUsd);
    const count = finiteNumber(row.count);

    if (
      time === null || !Number.isSafeInteger(time) || time < 0 || time > 8_640_000_000_000 ||
      open === null || high === null || low === null || close === null ||
      volumeUsd === null || volumeUsd < 0 || count === null || !Number.isSafeInteger(count) || count < 0 ||
      open <= 0 || high <= 0 || low <= 0 || close <= 0 ||
      high < Math.max(open, close) || low > Math.min(open, close)
    ) {
      return null;
    }

    candles.push({ time, open, high, low, close, volumeUsd, count });
  }

  return candles.sort((a, b) => a.time - b.time).slice(-24);
}
