import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "@/components/providers";
import { THEME_BOOT } from "@/lib/theme-boot";

export const metadata: Metadata = {
  title: "Cluesol — Your trading rules. Enforced onchain.",
  description: "Risk-first perpetual trading on Solana. Set your limits once; every trade must obey them.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <meta name="theme-color" content="#f6f5f1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Geist:wght@400;500;600;700&family=Hedvig+Letters+Serif:opsz@12..24&family=Geist+Mono:wght@400;500&family=JetBrains+Mono:wght@400;500&family=Archivo:wdth,wght@62..125,400..900&family=Caveat:wght@500;700&display=swap"
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
