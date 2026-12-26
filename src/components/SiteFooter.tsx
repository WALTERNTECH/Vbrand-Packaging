"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ChevronDown, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useApp } from "@/lib/store";
import { waLink } from "@/lib/format";
import { Logo } from "./ui";

function TikTokIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M16.6 2h-3.3v13.2a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9a6.3 6.3 0 1 0 5.3 6.2V8.6a7.6 7.6 0 0 0 4.4 1.4V6.7a4.4 4.4 0 0 1-4.4-4.4z" />
    </svg>
  );
}

const MARQUEE = ["Bread bags", "Shrink sleeves", "Garbage bags", "Product labels", "Roll film", "Kraft paper", "Window bags", "Polysacks"];

export default function SiteFooter() {
  const settings = useApp((s) => s.settings);
  const products = useApp((s) => s.products);
  const [open, setOpen] = useState<string | null>(null);
  const wa = waLink(settings.whatsapp || settings.phone, "Hello VBrand");

  const cols: { title: string; links: { href: string; label: string; ext?: boolean }[] }[] = [
    { title: "Products", links: [{ href: "/shop", label: "All Products" }, ...products.map((p) => ({ href: `/shop?p=${p.slug}`, label: p.name }))] },
    { title: "Create", links: [
      { href: "/studio", label: "Design Studio" },
      { href: "/studio?start=scratch", label: "Start from scratch" },
      { href: "/studio?start=upload", label: "Upload Artwork" },
      { href: "/studio?start=service", label: "Design Service" },
      { href: "/orders", label: "Track Order" },
      { href: "/account", label: "Saved Designs" },
    ] },
    { title: "Contact", links: [
      ...(settings.phone ? [{ href: `tel:${settings.phone}`, label: settings.phone, ext: true }] : []),
      ...(settings.support_email ? [{ href: `mailto:${settings.support_email}`, label: settings.support_email, ext: true }] : []),
      ...(wa ? [{ href: wa, label: "WhatsApp us", ext: true }] : []),
      ...(settings.tiktok ? [{ href: `https://www.tiktok.com/@${settings.tiktok}`, label: `TikTok @${settings.tiktok}`, ext: true }] : []),
    ] },
  ];

  return (
    <footer className="relative overflow-hidden bg-[#111] text-white">
      {/* CMYK ink strip */}
      <div className="flex h-1.5" aria-hidden>
        {["#00a6e2", "#e5007e", "#ffe500", "#1d4fc4"].map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}
      </div>

      {/* glows + dieline pattern */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="glow glow-v left-[-10%] top-[10%] h-[340px] w-[340px] !opacity-20" />
        <div className="glow glow-m right-[-6%] top-[40%] h-[300px] w-[300px] !opacity-[.12]" />
        <div className="absolute inset-0 opacity-[.5] [background-image:radial-gradient(rgba(255,255,255,.07)_1px,transparent_1.2px)] [background-size:22px_22px]" />
      </div>

      {/* Product marquee */}
      <div className="relative overflow-hidden border-b border-white/10 py-4">
        <div className="vb-marquee flex w-max gap-10 whitespace-nowrap text-[15px] text-white/55">
          {[...MARQUEE, ...MARQUEE].map((m, i) => (
            <span key={i} className="flex items-center gap-10">{m}<span className="h-1.5 w-1.5 rounded-full bg-[#1d4fc4]" /></span>
          ))}
        </div>
      </div>

      <div className="relative mx-auto max-w-[1440px] px-4 pb-8 pt-12 lg:px-8 lg:pt-16">
        {/* CTA card */}
        <div className="grid items-center gap-6 rounded-[20px] border border-white/15 bg-white/[.04] p-6 backdrop-blur-sm lg:grid-cols-[1fr_auto] lg:p-9">
          <div>
            <div className="text-[13px] uppercase tracking-[.18em] text-[#b48cff]">From idea to printed pack</div>
            <h2 className="mt-2 text-[24px] font-semibold leading-tight lg:text-[34px]">Ready to see your brand on the shelf?</h2>
            <p className="mt-2 max-w-[56ch] text-[14px] text-white/60">Design it online in minutes, approve a 3D preview, and we print, cut and deliver.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/studio" className="btn btn-violet">Start a design <ArrowRight className="h-4 w-4" /></Link>
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn border border-white/30 text-white hover:bg-white/10"><MessageCircle className="h-4 w-4" /> Talk to us</a>}
          </div>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1.2fr_repeat(3,1fr)]">
          <div>
            <Logo light />
            <p className="mt-5 max-w-[34ch] text-[14px] leading-relaxed text-white/60">{settings.tagline}</p>
            <div className="mt-5 flex items-center gap-2.5 text-white/80">
              {settings.tiktok && <a href={`https://www.tiktok.com/@${settings.tiktok}`} target="_blank" rel="noreferrer" aria-label="TikTok" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 transition hover:border-white hover:bg-white hover:text-ink"><TikTokIcon className="h-4 w-4" /></a>}
              {wa && <a href={wa} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 transition hover:border-white hover:bg-white hover:text-ink"><MessageCircle className="h-4 w-4" /></a>}
              {settings.phone && <a href={`tel:${settings.phone}`} aria-label="Call" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 transition hover:border-white hover:bg-white hover:text-ink"><Phone className="h-4 w-4" /></a>}
              {settings.support_email && <a href={`mailto:${settings.support_email}`} aria-label="Email" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 transition hover:border-white hover:bg-white hover:text-ink"><Mail className="h-4 w-4" /></a>}
            </div>
            {settings.address && <p className="mt-5 flex items-center gap-2 text-[14px] text-white/60"><MapPin className="h-4 w-4" /> {settings.address}</p>}
          </div>

          {cols.map((c) => (
            <div key={c.title} className="border-b border-white/10 lg:border-0">
              <button className="flex w-full items-center justify-between py-1 text-left text-[17px] font-medium lg:pointer-events-none lg:cursor-default" onClick={() => setOpen(open === c.title ? null : c.title)} aria-expanded={open === c.title}>
                {c.title}
                <ChevronDown className={`h-5 w-5 transition-transform lg:hidden ${open === c.title ? "rotate-180" : ""}`} />
              </button>
              <ul className={`${open === c.title ? "block" : "hidden"} pb-4 pt-3 lg:block lg:pb-0`}>
                {c.links.map((l) => (
                  <li key={l.href}>
                    {l.ext ? (
                      <a href={l.href} target={l.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="block py-2 text-[14px] text-white/65 transition-colors hover:text-white">{l.label}</a>
                    ) : (
                      <Link href={l.href} className="group flex items-center gap-1.5 py-2 text-[14px] text-white/65 transition-colors hover:text-white">{l.label}<ArrowRight className="h-3 w-3 -translate-x-1 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" /></Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* giant outlined wordmark */}
        <div className="pointer-events-none mt-12 select-none text-center text-[22vw] font-bold leading-[.8] tracking-[-.06em] text-transparent [-webkit-text-stroke:1px_rgba(255,255,255,.14)] lg:text-[15vw]" aria-hidden>
          vbrand<span className="[-webkit-text-stroke:1px_rgba(180,140,255,.6)]">.</span>
        </div>

        <div className="mt-6 flex flex-col gap-2 border-t border-white/10 pt-6 text-[13px] text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} {settings.business_name}</span>
          <span>Printed in Kenya · Bread bags, shrink sleeves, labels & roll film</span>
        </div>
      </div>
    </footer>
  );
}
