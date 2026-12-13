# Solana Market Recap

A lightweight, read-only dashboard for live Solana ecosystem market data, 24-hour movers, a computed daily recap, and public Solana DEX pool metrics. There are no wallet connections or trading actions.

## Run locally

Requires Node.js 20.9+ and npm.

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open http://localhost:3000. `COINGECKO_API_KEY` is optional: if present it is sent only by the server as the CoinGecko Demo header; with an empty value, the app uses the keyless public endpoint. Do not expose keys in client code.

## Run in Docker

Requires Docker with the Linux container engine running.

```powershell
docker build -t solana-market-recap .
docker run --name solana-market-recap -p 3000:3000 -d solana-market-recap
```

Open http://localhost:3000. The container runs as the unprivileged `node` user and listens on `0.0.0.0:3000`. To provide the optional CoinGecko key without adding it to the image, create a local `.env.local` (see `.env.example`) and add `--env-file .env.local` to `docker run`.

```powershell
docker stop solana-market-recap
docker start solana-market-recap
docker rm -f solana-market-recap
```

## Deploy to Vercel

1. As a one-time manual step in the Vercel dashboard, import this GitHub repository into a Vercel project (Vercel Git integration) and keep the detected **Next.js** framework preset and default build/output settings.
2. Deploy the project. Vercel uses its native Next.js build and default output. Standalone output is enabled only by the Docker build. Production deployments come from `main`; pull requests get preview deployments. GitHub Actions runs CI only (tests and build) and does not deploy.
3. Optionally add `COINGECKO_API_KEY` in the Vercel project's Environment Variables for the environments where it is needed, then redeploy. The app also works without this key using CoinGecko's public endpoint. Do not prefix this server-only key with `NEXT_PUBLIC_`.

The market and pool Route Handlers set a 15-second Vercel function maximum to allow their upstream requests to reach the existing 12-second timeout. The browser request limit remains 15 seconds. These endpoints require server functions, so do not configure a static export. See [Next.js output modes](https://nextjs.org/docs/app/api-reference/config/next-config-js/output), [Next.js on Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs), and [Vercel function duration](https://vercel.com/docs/functions/configuring-functions/duration).

## Data sources and limits

- **Markets:** CoinGecko `/api/v3/coins/markets`, filtered by its `solana-ecosystem` category and ordered by market cap. This is a CoinGecko-defined category, not a strict check for Solana contract addresses; it can include assets such as Tether. The page shows the top 20 rows from at most 100 results.
- **Pools:** free public GeckoTerminal API v2 `/networks/solana/pools?page=1`, displaying up to eight results ranked by 24-hour volume. The app does not use CoinGecko's paid Onchain API.
- There is no background polling. Upstream responses are cached for two minutes. Proxy requests are aborted after 12 seconds and the UI has a 15-second request limit; the market and pool feeds load independently. The UI distinguishes proxy receive time from CoinGecko's per-asset `last_updated`; the pool endpoint does not supply a per-pool update timestamp in the displayed response.
- Keyless CoinGecko access has shared, IP-based rate limiting; CoinGecko currently documents 100 requests/minute for the free Demo plan. GeckoTerminal's public API documents 10 requests/minute. Limits and availability can change. API failures are shown in the UI and never replaced with sample data.

The brief is computed from current returned 24-hour percentage changes; it is not a separately generated historical report.

## Verify

```powershell
npm test
npm run build
```
