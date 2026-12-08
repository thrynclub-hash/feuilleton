import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", style: ["normal", "italic"], axes: ["SOFT", "WONK", "opsz"] });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Feuilleton: histórias em vídeo para o seu canal", template: "%s · Feuilleton" },
  description: "Crie vídeos de histórias em capítulos para YouTube, Shorts, Reels e TikTok: roteiro, personagens, imagens, narração, legenda e MP4 prontos. Do narrado ao filme animado.",
  manifest: "/manifest.webmanifest",
  openGraph: { type: "website", locale: "pt_BR", siteName: "Feuilleton", images: [{ url: "/og.jpg", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
};

export const viewport: Viewport = { themeColor: "#15131f" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${fraunces.variable} ${inter.variable}`}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
