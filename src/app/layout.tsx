import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Footer, Header } from "@/components/site";
import { StandInBanner } from "@/components/ui";
import { runs } from "@/lib/runs";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Kumbuka: fraud agents that remember the attacker", template: "%s · Kumbuka" },
  description:
    "Four fraud agents watch the SIM, device, customer-care and money channels of a mobile-money wallet and share one memory in Meko. Every confirmed case becomes a pattern the next agent recalls.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const { standIn } = runs();
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        {standIn && <StandInBanner />}
        <Header />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 sm:px-6 sm:pt-12 print:max-w-none print:p-0">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
