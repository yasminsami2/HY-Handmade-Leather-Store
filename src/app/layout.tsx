import type { Metadata, Viewport } from "next";
import { Fraunces, Hanken_Grotesk } from "next/font/google";
import { headers } from "next/headers";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MotionEnhancements } from "@/components/shared/MotionEnhancements";
import { Providers } from "@/context/Providers";
import { siteConfig } from "@/lib/site";
import { getSiteContent } from "@/services/siteContentService";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const sans = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: `${siteConfig.name} | ${siteConfig.tagline}`, template: `%s | ${siteConfig.name}` },
  description: siteConfig.description,
  icons: {
    icon: "/logo/hy-handmade-favicon.png",
    shortcut: "/logo/hy-handmade-favicon.png",
    apple: "/logo/hy-handmade-favicon.png",
  },
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    title: siteConfig.name,
    description: siteConfig.description,
    locale: "en_EG",
  },
};

export const viewport: Viewport = { themeColor: "#4A2818", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const adminLayout = (await headers()).get("x-cms-admin-layout") === "true";
  const [settings, announcement] = adminLayout
    ? [null, null]
    : await Promise.all([getSiteContent("settings"), getSiteContent("announcement")]);
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <Providers>
          {adminLayout ? children : settings && announcement ? (
            <>
              <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:bg-espresso focus:px-4 focus:py-2 focus:text-cream"
              >
                Skip to content
              </a>
              <AnnouncementBar content={announcement} whatsappNumber={settings.whatsappNumber} />
              <Header settings={settings} />
              <MotionEnhancements />
              {children}
              <Footer settings={settings} />
            </>
          ) : children}
        </Providers>
      </body>
    </html>
  );
}
