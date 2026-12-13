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

  const refresh = useCallback(() => {
    setMarkets((state) => ({ ...state, loading: true, error: null }));
    setPools((state) => ({ ...state, loading: true, error: null }));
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
  const busy = markets.loading || pools.loading;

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

      <footer><span>CoinGecko market data · GeckoTerminal pool data</span><span>Public data only · No wallet connection or trading</span></footer>
    </main>
  );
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
