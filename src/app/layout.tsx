import type { Metadata, Viewport } from "next";
import { fira, firaCond, script } from "./landing-fonts";
import "./globals.css";
import Providers from "@/components/Providers";
import AppShell from "@/components/AppShell";


export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://vbrand-packaging.vercel.app"),
  title: { default: "VBrand Packaging — premium packaging solutions in Kenya", template: "%s · VBrand Packaging" },
  keywords: ["bread bags Kenya", "printed packaging", "shrink sleeves", "garbage bags", "custom labels", "roll film", "packaging design"],
  openGraph: { type: "website", siteName: "VBrand Packaging", title: "VBrand Packaging — packaging that makes lasting impressions", description: "Polysacks, garbage bags, bread bags, labels, laminates, shrink sleeves and boxes, printed in Kenya.", images: [{ url: "/media/img/retail-shelf.webp", width: 1400, height: 1231, alt: "Bread in VBrand printed bags on a shelf" }] },
  twitter: { card: "summary_large_image" },
  description: "Garbage bags, bread bags, labels, laminates, vacuum bags, die-cut boxes, shrink sleeves and polysacks, printed in Nairobi. Order online and pay with M-Pesa.",
  applicationName: "VBrand",
  appleWebApp: { capable: true, title: "VBrand", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  manifest: "/manifest.webmanifest",
  // The code Google gives the site owner in Search Console, set on Vercel.
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
};

export const viewport: Viewport = {
  themeColor: "#012056",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fira.variable} ${firaCond.variable} ${script.variable}`}>
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
