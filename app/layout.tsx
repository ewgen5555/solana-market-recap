import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Solana Market Recap",
  description: "Live Solana ecosystem markets and public DEX pool data.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
