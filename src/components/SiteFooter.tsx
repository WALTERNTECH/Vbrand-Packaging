"use client";
import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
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

export default function SiteFooter() {
  const settings = useApp((s) => s.settings);
  const products = useApp((s) => s.products);
  const [open, setOpen] = useState<string | null>(null);
  const wa = waLink(settings.whatsapp || settings.phone, "Hello V Brand");

  const cols: { title: string; links: { href: string; label: string; ext?: boolean }[] }[] = [
    { title: "Products", links: [{ href: "/shop", label: "All Products" }, ...products.map((p) => ({ href: `/shop?p=${p.slug}`, label: p.name }))] },
    { title: "Create", links: [
      { href: "/studio", label: "Design Studio" },
      { href: "/studio?start=upload", label: "Upload Artwork" },
      { href: "/studio?start=service", label: "Design Service" },
      { href: "/orders", label: "Track Order" },
      { href: "/account", label: "Saved Designs" },
    ] },
    { title: "Company", links: [
      ...(settings.phone ? [{ href: `tel:${settings.phone}`, label: settings.phone, ext: true }] : []),
      ...(settings.support_email ? [{ href: `mailto:${settings.support_email}`, label: settings.support_email, ext: true }] : []),
      ...(wa ? [{ href: wa, label: "WhatsApp us", ext: true }] : []),
      ...(settings.tiktok ? [{ href: `https://www.tiktok.com/@${settings.tiktok}`, label: `TikTok @${settings.tiktok}`, ext: true }] : []),
      { href: "/admin", label: "Staff login" },
    ] },
  ];

  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto max-w-[1440px] px-4 pb-8 pt-12 lg:px-8 lg:pt-16">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_repeat(3,1fr)]">
          <div>
            <Logo light />
            <p className="mt-5 max-w-[34ch] text-[14px] leading-relaxed text-white/60">{settings.tagline}</p>
            <div className="mt-5 flex items-center gap-4 text-white/80">
              {settings.tiktok && <a href={`https://www.tiktok.com/@${settings.tiktok}`} target="_blank" rel="noreferrer" aria-label="TikTok" className="hover:text-white"><TikTokIcon /></a>}
              {wa && <a href={wa} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="hover:text-white"><MessageCircle className="h-5 w-5" /></a>}
              {settings.phone && <a href={`tel:${settings.phone}`} aria-label="Call" className="hover:text-white"><Phone className="h-5 w-5" /></a>}
              {settings.support_email && <a href={`mailto:${settings.support_email}`} aria-label="Email" className="hover:text-white"><Mail className="h-5 w-5" /></a>}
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
                      <Link href={l.href} className="block py-2 text-[14px] text-white/65 transition-colors hover:text-white">{l.label}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-[13px] text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} {settings.business_name}</span>
          <span>Printed in Kenya · Bread bags, pouches, labels & roll film</span>
        </div>
      </div>
    </footer>
  );
}
