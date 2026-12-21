import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";
import AppShell from "@/components/AppShell";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-poppins", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://vbrand-packaging.vercel.app"),
  title: { default: "V Brand Packaging — design and print your packaging", template: "%s · V Brand Packaging" },
  keywords: ["bread bags Kenya", "printed packaging", "stand-up pouches", "ziplock bags", "custom labels", "roll film", "packaging design"],
  openGraph: { type: "website", siteName: "V Brand Packaging", title: "Design your packaging online and print it at VBrand", description: "Bread bags, pouches, labels and roll film. Design online, preview in 3D, printed in Kenya.", images: [{ url: "/media/img/retail-shelf.webp", width: 1400, height: 1231, alt: "Bread in VBrand printed bags on a shelf" }] },
  twitter: { card: "summary_large_image" },
  description: "Design bread bags, pouches and labels online, preview them in 3D and send them straight to V Brand's factory for printing.",
  applicationName: "V Brand",
  appleWebApp: { capable: true, title: "V Brand", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={poppins.variable}>
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
