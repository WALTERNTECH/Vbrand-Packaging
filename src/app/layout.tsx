import type { Metadata, Viewport } from "next";
import { fira, firaCond, script } from "./landing-fonts";
import "./globals.css";
import Providers from "@/components/Providers";
import AppShell from "@/components/AppShell";


export const metadata: Metadata = {
  metadataBase: new URL("https://vbrand-packaging.vercel.app"),
  title: { default: "V Brand Packaging — premium packaging solutions in Kenya", template: "%s · V Brand Packaging" },
  keywords: ["bread bags Kenya", "printed packaging", "stand-up pouches", "ziplock bags", "custom labels", "roll film", "packaging design"],
  openGraph: { type: "website", siteName: "V Brand Packaging", title: "Design your packaging online and print it at VBrand", description: "Bread bags, pouches, labels and roll film. Design online, preview in 3D, printed in Kenya.", images: [{ url: "/media/img/retail-shelf.webp", width: 1400, height: 1231, alt: "Bread in VBrand printed bags on a shelf" }] },
  twitter: { card: "summary_large_image" },
  description: "Garbage bags, bread bags, labels, laminates, vacuum bags, die-cut boxes, pouches and polysacks, printed in Nairobi. Order online and pay with M-Pesa.",
  applicationName: "V Brand",
  appleWebApp: { capable: true, title: "V Brand", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  manifest: "/manifest.webmanifest",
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
