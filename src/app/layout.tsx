import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { getDictionary } from "@/lib/i18n";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin", "latin-ext", "cyrillic-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "latin-ext", "cyrillic-ext"],
  weight: ["500", "600"],
  display: "swap",
});

const dict = getDictionary("pl");

const DEFAULT_SITE_URL = "https://gazetka-meal-planner.vercel.app";

function resolveSiteUrl(): URL {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed;
      }
    } catch {
      // Fall back to default production URL if env var is malformed.
    }
  }
  return new URL(DEFAULT_SITE_URL);
}

const siteUrl = resolveSiteUrl();
const shareTitle = `${dict.app.name} — ${dict.app.tagline}`;

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: shareTitle,
    template: `%s | ${dict.app.name}`,
  },
  description: dict.app.description,
  applicationName: dict.app.name,
  manifest: "/manifest.json",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: dict.app.name,
    title: shareTitle,
    description: dict.app.description,
    locale: "pl_PL",
    alternateLocale: ["uk_UA"],
    images: [
      {
        url: "/icons/icon-512.png",
        width: 512,
        height: 512,
        alt: dict.app.name,
      },
    ],
  },
  twitter: {
    card: "summary",
    title: shareTitle,
    description: dict.app.description,
    images: ["/icons/icon-512.png"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: dict.app.name,
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#1B6B46",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pl"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh antialiased">
        <LocaleProvider>{children}</LocaleProvider>
      </body>
    </html>
  );
}
