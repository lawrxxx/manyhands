import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import Link from "next/link";
import { ConfigBanner } from "@/components/config-banner";
import { SiteHeader } from "@/components/site-header";
import { WalletProvider } from "@/components/wallet-provider";
import { config, realms } from "@/lib/config";
import "./globals.css";

const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin"], style: ["normal", "italic"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "manyhands — independent realms, one shared outcome", template: "%s · manyhands" },
  description:
    "Grant milestone payouts on gno.land: a funder locks the grant in escrow, a reviewer approves, the grantee claims. Three independent realms, one shared outcome.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${newsreader.variable} ${inter.variable} ${jetbrains.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <WalletProvider>
          <SiteHeader />
          <ConfigBanner />
          <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 md:py-14">{children}</main>
          <footer className="border-t border-line">
            <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 text-xs text-muted md:flex-row md:justify-between">
              <p>
                manyhands · independent realms, one shared outcome · {config.chainName} ({config.chainId})
              </p>
              <p className="flex gap-4">
                <Link href="/#how-it-works" className="hover:text-ink">
                  How it works
                </Link>
                <a href={`${config.gnowebUrl}${realms.registry.replace(/^gno\.land/, "")}`} className="hover:text-ink">
                  Realms on gnoweb ↗
                </a>
              </p>
            </div>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
