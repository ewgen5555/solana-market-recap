"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createDailySummary,
  DexPool,
  Feed,
  formatCompactUsd,
  formatPercent,
  formatTimestamp,
  formatUsd,
  getTopMovers,
  MarketCoin,
  SolanaCandle,
} from "@/lib/market";

type LoadState<T> = {
  feed: Feed<T> | null;
  error: string | null;
  loading: boolean;
};

const UI_REQUEST_TIMEOUT_MS = 15_000;

async function loadFeed<T>(url: string): Promise<Feed<T>> {
  const signal = AbortSignal.timeout(UI_REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? `Request failed (${response.status})`);
    return result as Feed<T>;
  } catch (error) {
    if (signal.aborted) throw new Error("Request timed out after 15 seconds.");
    throw error;
  }
}

function Change({ value }: { value: number | null }) {
  const style = value === null ? "neutral" : value > 0 ? "positive" : value < 0 ? "negative" : "neutral";
  return <span className={style}>{formatPercent(value)}</span>;
}

function UpdatedAt({ label, value }: { label: string; value?: string | null }) {
  return (
    <span className="updated-at">
      {label} {value ? `${new Date(value).toISOString().slice(11, 16)} UTC` : "—"}
    </span>
  );
}

function ErrorState({ error }: { error: string }) {
  return <p className="error-state" role="alert"><span className="error-dot" />{error}</p>;
}

export default function Home() {
  const [markets, setMarkets] = useState<LoadState<MarketCoin>>({ feed: null, error: null, loading: true });
  const [pools, setPools] = useState<LoadState<DexPool>>({ feed: null, error: null, loading: true });
  const [candles, setCandles] = useState<LoadState<SolanaCandle>>({ feed: null, error: null, loading: true });

  const refresh = useCallback(() => {
    setMarkets((state) => ({ ...state, loading: true, error: null }));
    setPools((state) => ({ ...state, loading: true, error: null }));
    setCandles((state) => ({ ...state, loading: true, error: null }));
    const updateFeed = async <T,>(
      url: string,
      setState: (update: LoadState<T>) => void,
      fallbackError: string,
    ) => {
      try {
        const feed = await loadFeed<T>(url);
        setState({ feed, error: null, loading: false });
      } catch (error) {
        setState({
          feed: null,
          error: error instanceof Error ? error.message : fallbackError,
          loading: false,
        });
      }
    };

    void updateFeed("/api/markets", setMarkets, "Market request failed.");
    void updateFeed("/api/pools", setPools, "Pool request failed.");
    void updateFeed("/api/vybe/candles", setCandles, "Vybe candle request failed.");
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const coins = markets.feed?.data ?? [];
  const movers = getTopMovers(coins);
  const reportedChanges = coins
    .map((coin) => coin.price_change_percentage_24h)
    .filter((change): change is number => typeof change === "number" && Number.isFinite(change));
  const averageChange = reportedChanges.length
    ? reportedChanges.reduce((sum, change) => sum + change, 0) / reportedChanges.length
    : null;
  const poolRows = [...(pools.feed?.data ?? [])]
    .sort((a, b) => (b.volume24hUsd ?? 0) - (a.volume24hUsd ?? 0))
    .slice(0, 8);
  const busy = markets.loading || pools.loading || candles.loading;

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/"><span className="brand-mark">S</span> solana<span className="brand-muted"> / recap</span></a>
        <div className="top-actions">
          <span className="live-tag"><i /> LIVE DATA</span>
          <button onClick={() => void refresh()} disabled={busy}><span className={busy ? "spin" : ""}>↻</span> Refresh</button>
        </div>
      </header>

      <section className="hero">
        <div><p className="eyebrow">MARKET INTELLIGENCE · SOLANA</p><h1>Daily market recap</h1><p className="subhead">A clear view of today&apos;s Solana ecosystem market.</p></div>
        <span className="date">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })}</span>
      </section>

      <section className="brief">
        <div className="brief-icon">✳</div>
        <div className="brief-copy">
          <p className="eyebrow">THE DAILY BRIEF</p>
          <p>{markets.error ? "The market recap could not be generated from live data." : markets.loading && !markets.feed ? "Loading live market data…" : createDailySummary(coins)}</p>
        </div>
        <UpdatedAt label="Received" value={markets.feed?.fetchedAt} />
      </section>

      <section className="section">
        <div className="section-heading">
          <div><p className="eyebrow">COINGECKO · SOLANA ECOSYSTEM CATEGORY</p><h2>Market overview</h2></div>
          <UpdatedAt label="Received" value={markets.feed?.fetchedAt} />
        </div>
        <p className="note">CoinGecko defines category membership; this is not a strict Solana contract-address filter and may include assets such as stablecoins.</p>
        {markets.error && <ErrorState error={markets.error} />}
        {markets.loading && !markets.feed ? <div className="loading">Loading live market data…</div> : coins.length > 0 ? <>
          <div className="stats">
            <article><span>ASSETS TRACKED</span><strong>{coins.length}</strong><small>CoinGecko category results</small></article>
            <article><span>CATEGORY AVERAGE · 24H</span><strong><Change value={averageChange} /></strong><small>Unweighted mean of reported changes</small></article>
            <article><span>GAINERS · 24H</span><strong>{coins.filter((coin) => typeof coin.price_change_percentage_24h === "number" && Number.isFinite(coin.price_change_percentage_24h) && coin.price_change_percentage_24h > 0).length}</strong><small>Assets with positive reported change</small></article>
          </div>
          <div className="table-scroll">
            <table>
              <thead><tr><th>ASSET</th><th>PRICE</th><th>24H CHANGE</th><th>MARKET CAP</th><th>24H VOLUME</th><th>SOURCE UPDATED</th></tr></thead>
              <tbody>{coins.slice(0, 20).map((coin) => <tr key={coin.id}>
                <td><div className="asset">{coin.image ? <img src={coin.image} alt="" /> : <span className="coin-fallback">{coin.symbol.slice(0, 1)}</span>}<span>{coin.name}<small>{coin.symbol.toUpperCase()}</small></span></div></td>
                <td>{formatUsd(coin.current_price)}</td><td><Change value={coin.price_change_percentage_24h} /></td>
                <td>{formatCompactUsd(coin.market_cap)}</td><td>{formatCompactUsd(coin.total_volume)}</td><td className="timestamp">{formatTimestamp(coin.last_updated)}</td>
              </tr>)}</tbody>
            </table>
          </div>
          {coins.length > 20 && <p className="table-note">Showing the top 20 of {coins.length} category assets by market cap.</p>}
        </> : !markets.error ? <div className="loading">No market data was returned by CoinGecko.</div> : null}
      </section>

      <div className="movers">
        <MoverCard title="Top gainers" direction="up" coins={movers.gainers} hasReportedChanges={reportedChanges.length > 0} loading={markets.loading} />
        <MoverCard title="Top losers" direction="down" coins={movers.losers} hasReportedChanges={reportedChanges.length > 0} loading={markets.loading} />
      </div>

      <section className="section">
        <div className="section-heading">
          <div><p className="eyebrow">VYBE · VETTED SOLANA MARKETS</p><h2>SOL hourly price action</h2></div>
          <UpdatedAt label="Received" value={candles.feed?.fetchedAt} />
        </div>
        <p className="note">Up to 24 hourly SOL/USD candles aggregated from Vybe-vetted pools, with USD volume and trade counts. This complements the broad CoinGecko ecosystem view and GeckoTerminal pool snapshots.</p>
        {candles.error && <ErrorState error={candles.error} />}
        {candles.loading && !candles.feed ? <div className="loading">Loading Vybe candle data…</div> : candles.feed?.data.length ? <CandlePanel candles={candles.feed.data} /> : !candles.error ? <div className="loading">Vybe returned no SOL candles for this period.</div> : null}
      </section>

      <section className="section">
        <div className="section-heading">
          <div><p className="eyebrow">GECKOTERMINAL · SOLANA NETWORK</p><h2>DEX pools</h2></div>
          <UpdatedAt label="Received" value={pools.feed?.fetchedAt} />
        </div>
        <p className="note">Public pool data, ordered by 24-hour volume. Received time is shown; the endpoint does not provide a per-pool update timestamp here.</p>
        {pools.error && <ErrorState error={pools.error} />}
        {pools.loading && !pools.feed ? <div className="loading">Loading public Solana pool data…</div> : poolRows.length ? <div className="pool-grid">
          {poolRows.map((pool) => <article className="pool" key={pool.id}>
            <div className="pool-head"><span className="pool-mark">{pool.name.slice(0, 2).toUpperCase()}</span><strong>{pool.name}<small>Solana pool</small></strong><Change value={pool.change24h} /></div>
            <div className="pool-stats"><span>PRICE<strong>{formatUsd(pool.baseTokenPriceUsd)}</strong></span><span>24H VOLUME<strong>{formatCompactUsd(pool.volume24hUsd)}</strong></span><span>LIQUIDITY<strong>{formatCompactUsd(pool.reserveUsd)}</strong></span></div>
            {pool.address && <a className="pool-link" href={`https://www.geckoterminal.com/solana/pools/${encodeURIComponent(pool.address)}`} target="_blank" rel="noreferrer">View pool ↗</a>}
          </article>)}
        </div> : !pools.error ? <div className="loading">No pool data was returned by GeckoTerminal.</div> : null}
      </section>

      <footer><span>CoinGecko market data · GeckoTerminal pools · Vybe candles</span><span>Public data only · No wallet connection or trading</span></footer>
    </main>
  );
}

function CandlePanel({ candles }: { candles: SolanaCandle[] }) {
  const first = candles[0];
  const last = candles[candles.length - 1];
  const change = first.open ? ((last.close - first.open) / first.open) * 100 : null;
  const totalVolume = candles.reduce((sum, candle) => sum + candle.volumeUsd, 0);
  const totalTrades = candles.reduce((sum, candle) => sum + candle.count, 0);
  const low = Math.min(...candles.map((candle) => candle.low));
  const high = Math.max(...candles.map((candle) => candle.high));
  const range = high - low || high * 0.02 || 1;
  const xStart = 32;
  const chartWidth = 736;
  const priceTop = 16;
  const priceHeight = 154;
  const priceY = (value: number) => priceTop + ((high - value) / range) * priceHeight;
  const slotWidth = chartWidth / candles.length;
  const maxVolume = Math.max(...candles.map((candle) => candle.volumeUsd), 1);
  const timeLabel = (time: number) => new Date(time * 1_000).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

  return <>
    <div className="stats candle-stats">
      <article><span>WINDOW CHANGE · VYBE</span><strong><Change value={change} /></strong><small>First open to latest close</small></article>
      <article><span>LATEST CLOSE · USD</span><strong>{formatUsd(last.close)}</strong><small>Candle start {new Date(last.time * 1_000).toISOString().slice(0, 16).replace("T", " ")} UTC</small></article>
      <article><span>VETTED VOLUME · WINDOW</span><strong>{formatCompactUsd(totalVolume)}</strong><small>Sum of hourly USD volume</small></article>
      <article><span>TRADES · WINDOW</span><strong>{totalTrades.toLocaleString("en-US")}</strong><small>Sum of hourly trade counts</small></article>
    </div>
    <div className="candle-chart">
      <svg viewBox="0 0 800 250" role="img" aria-label={`SOL hourly candlestick chart from ${timeLabel(first.time)} to ${timeLabel(last.time)} UTC`}>
        <line x1="30" y1="190" x2="770" y2="190" className="chart-rule" />
        <text x="30" y="12" className="chart-axis">{formatUsd(high)}</text>
        <text x="770" y="12" textAnchor="end" className="chart-axis">{formatUsd(low)}</text>
        {candles.map((candle, index) => {
          const center = xStart + slotWidth * index + slotWidth / 2;
          const rising = candle.close >= candle.open;
          const bodyTop = priceY(Math.max(candle.open, candle.close));
          const bodyHeight = Math.max(2, Math.abs(priceY(candle.open) - priceY(candle.close)));
          const volumeHeight = (candle.volumeUsd / maxVolume) * 39;
          return <g key={candle.time} className={rising ? "candle-up" : "candle-down"}>
            <line x1={center} y1={priceY(candle.high)} x2={center} y2={priceY(candle.low)} className="candle-wick" />
            <rect x={center - Math.min(9, slotWidth * 0.32)} y={bodyTop} width={Math.min(18, slotWidth * 0.64)} height={bodyHeight} rx="1" className="candle-body" />
            <rect x={center - Math.min(9, slotWidth * 0.32)} y={239 - volumeHeight} width={Math.min(18, slotWidth * 0.64)} height={volumeHeight} rx="1" className="candle-volume" />
          </g>;
        })}
        <text x="32" y="249" className="chart-axis">{timeLabel(first.time)} UTC</text>
        <text x="768" y="249" textAnchor="end" className="chart-axis">{timeLabel(last.time)} UTC</text>
      </svg>
    </div>
    <p className="candle-footnote">{candles.length} hourly candles · USD prices from vetted USDC, USDT, PYUSD, and wSOL liquidity pools.</p>
  </>;
}

function MoverCard({ title, direction, coins, hasReportedChanges, loading }: { title: string; direction: "up" | "down"; coins: MarketCoin[]; hasReportedChanges: boolean; loading: boolean }) {
  return <section className="mover-card">
    <div className="mover-heading"><span className={`mover-icon ${direction}`}>{direction === "up" ? "↗" : "↘"}</span><div><h2>{title}</h2><small>24-hour performance</small></div></div>
    {loading && !coins.length ? <p className="empty">Loading…</p> : !coins.length ? <p className="empty">{hasReportedChanges ? `No ${direction === "up" ? "positive" : "negative"} 24-hour changes were reported.` : "No 24-hour change data available."}</p> : <div>
      {coins.map((coin, index) => <div className="mover-row" key={coin.id}>
        <span className="rank">{String(index + 1).padStart(2, "0")}</span>
        {coin.image && <img src={coin.image} alt="" />}
        <span className="mover-name">{coin.name}<small>{coin.symbol.toUpperCase()}</small></span>
        <span className="mover-price">{formatUsd(coin.current_price)}</span><Change value={coin.price_change_percentage_24h} />
      </div>)}
    </div>}
  </section>;
}
