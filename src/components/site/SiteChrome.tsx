"use client";
// One header, contact band and footer for every customer page, in the client's branding.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Building2, ChevronDown, Coffee, CreditCard, Croissant, Factory, FileText, Home as HomeIcon, Images, Info, LayoutDashboard, LayoutGrid, Mail, MapPin, Menu, Package, Phone, PlayCircle, Printer, Sprout, Star, Store, Truck, UserRound, Wrench, X, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Home: HomeIcon, "About Us": Info, "Our Products": Package, "Our Services": Wrench, Industries: Factory, "VBrand Effect": Images, "Contact Us": Phone,
  "Our Printing Capabilities": Printer, "Industries We Serve": Building2, Reviews: Star, "All Products": LayoutGrid,
  "Order & pay online": CreditCard, "Request a Quotation": FileText, "Track My Order": Truck, "Our Process": PlayCircle,
  Bakeries: Croissant, "Food & Beverages": Coffee, Retail: Store, Manufacturing: Factory, Agriculture: Sprout,
};
const iconFor = (l: string) => ICONS[l] || ArrowRight;

function ItemTile({ it, dark }: { it: { label: string; img?: string }; dark?: boolean }) {
  const I = iconFor(it.label);
  return it.img
    ? <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-white ring-1 ring-[#dbe2f3]"><img src={it.img} alt="" className="h-full w-full object-cover transition duration-500 group-hover/it:scale-110" /></span>
    : <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[10px] transition duration-300 ${dark ? "bg-[#fec300] text-[#012056]" : "bg-[#012056] text-[#fec300] group-hover/it:bg-[#fec300] group-hover/it:text-[#012056]"}`}><I className="h-5 w-5" strokeWidth={2.2} /></span>;
}
import { useApp } from "@/lib/store";
import { CONTACT, MENU } from "@/lib/landing";

export const waUrl = (text = "Hello VBrand, I'd like a quotation.") => `https://wa.me/${CONTACT.wa}?text=${encodeURIComponent(text)}`;

export function Btn({ href, children, dark = false, size = "md", target, onClick }: { href: string; children: ReactNode; dark?: boolean; size?: "sm" | "md" | "lg"; target?: string; onClick?: () => void }) {
  const s = { sm: "h-[38px] px-4 text-[15px]", md: "h-[44px] px-5 text-[16px]", lg: "h-[52px] px-7 text-[18px]" }[size];
  return (
    <Link href={href} target={target} rel={target ? "noreferrer" : undefined} onClick={onClick}
      className={`group inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-[11px] font-semibold transition duration-200 hover:-translate-y-0.5 active:translate-y-0 ${s} ${dark ? "bg-[#012056] text-white hover:bg-[#032c75] hover:shadow-[0_12px_24px_-12px_rgba(1,32,86,.8)]" : "bg-[#fec300] text-[#0b1d45] hover:bg-[#ffcf2e] hover:shadow-[0_12px_24px_-12px_rgba(254,195,0,.95)]"}`}>
      {children} <ArrowRight className={`transition-transform group-hover:translate-x-0.5 ${size === "lg" ? "h-5 w-5" : "h-4 w-4"}`} strokeWidth={2.5} />
    </Link>
  );
}

export const WaIcon = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden><path fill="currentColor" d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 001.8-1.3 2.2 2.2 0 00.2-1.3c-.1-.1-.3-.2-.5-.3z" /></svg>
);

/** Phone, email and place from Settings → Company Profile. */
function useContact() {
  const s = useApp((x) => x.settings);
  return { ...CONTACT, email: s.public_email || CONTACT.email, city: s.address || CONTACT.city };
}

export function BrandLogoImg({ className = "h-[46px] lg:h-[58px]" }: { className?: string }) {
  const own = useApp((s) => s.settings.logo_url);
  return <img src={own || "/media/brand/logo-2.webp"} alt="VBrand Packaging — Packaging that makes lasting impressions" width={727} height={240} className={`w-auto object-contain ${className}`} />;
}

export function SiteHeader() {
  const contact = useContact();
  const path = usePathname() || "/";
  const session = useApp((s) => s.session);
  const isAdmin = useApp((s) => s.isAdmin);
  const openAuth = useApp((s) => s.openAuth);
  const [drawer, setDrawer] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { setDrawer(false); }, [path]);
  useEffect(() => { document.body.style.overflow = drawer ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [drawer]);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 40); f(); window.addEventListener("scroll", f, { passive: true }); return () => window.removeEventListener("scroll", f); }, []);
  const isActive = (href?: string) => (href === "/" ? path === "/" : !!href && !href.startsWith("/#") && path.startsWith(href.split("?")[0]));
  const account = () => { setDrawer(false); if (session) location.href = "/account"; else openAuth("signin"); };

  return (
    <>
      <div className="bg-[#012056] text-white">
        <div className="mx-auto flex h-9 max-w-[1536px] items-center px-4 text-[13px] lg:h-10 lg:px-10 lg:text-[15px]">
          <a href={`tel:${CONTACT.tel}`} className="flex items-center gap-2 font-medium hover:text-[#fec300]"><Phone className="h-4 w-4 fill-current" strokeWidth={0} />{CONTACT.phone}</a>
          <span className="mx-4 hidden opacity-60 sm:block">|</span>
          <a href={`mailto:${contact.email}`} className="hidden items-center gap-2 hover:text-[#fec300] sm:flex"><Mail className="h-4 w-4" />{contact.email}</a>
          <span className="mx-4 hidden opacity-60 md:block">|</span>
          <span className="hidden items-center gap-2 md:flex"><MapPin className="h-4 w-4" />{contact.city}</span>
          <span className="ml-auto hidden font-semibold italic xl:block">{CONTACT.tagline}</span>
          <span className="ml-auto flex items-center gap-1.5 sm:hidden"><MapPin className="h-3.5 w-3.5" />{contact.city}</span>
        </div>
      </div>

      <header className={`sticky top-0 z-40 bg-white/95 backdrop-blur transition-shadow ${scrolled ? "shadow-[0_8px_24px_-14px_rgba(1,32,86,.45)]" : "shadow-[0_1px_0_#e3e9f6]"}`}>
        <div className={`mx-auto flex max-w-[1536px] items-center gap-4 px-4 transition-[height] duration-300 lg:px-10 ${scrolled ? "h-[62px] lg:h-[70px]" : "h-[70px] lg:h-[84px]"}`}>
          <Link href="/" aria-label="VBrand home" className="shrink-0"><BrandLogoImg className={scrolled ? "h-[40px] lg:h-[50px]" : "h-[46px] lg:h-[60px]"} /></Link>
          <nav className="ml-auto mr-3 hidden items-center gap-4 whitespace-nowrap xl:flex 2xl:mr-4 2xl:gap-9" aria-label="Main">
            {MENU.map((m) => m.items ? (
              <div key={m.label} className="group relative">
                <button className="flex items-center gap-1 whitespace-nowrap py-6 text-[15.5px] font-medium 2xl:text-[16.5px] text-[#0b1d45] transition-colors group-hover:text-[#1d4fc4]">{m.label}<ChevronDown className="h-4 w-4 transition-transform group-hover:rotate-180" strokeWidth={2.4} /></button>
                <div className={`invisible absolute left-1/2 top-[calc(100%-6px)] -translate-x-1/2 translate-y-3 scale-[.97] rounded-[18px] bg-[#012056] p-2.5 opacity-0 shadow-[0_30px_60px_-20px_rgba(1,32,86,.75)] ring-1 ring-white/10 transition duration-300 ease-out group-hover:visible group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 ${m.items.length > 5 ? "grid w-[560px] grid-cols-2 gap-2" : "grid w-[300px] gap-2"}`}>
                  <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-[#012056]" />
                  {m.items.map((it, k) => (
                    <Link key={it.label} href={it.href} style={{ transitionDelay: `${k * 25}ms` }} className="group/it relative flex items-center gap-3 overflow-hidden rounded-[12px] bg-white p-2 pr-3 text-[15px] font-semibold text-[#0b1d45] shadow-[0_6px_14px_-10px_rgba(0,0,0,.6)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#fec300] hover:shadow-[0_14px_26px_-12px_rgba(254,195,0,.8)] active:translate-y-0 active:scale-[.98]">
                      <ItemTile it={it} />
                      <span className="min-w-0 flex-1 leading-tight">{it.label}</span>
                      <ArrowRight className="h-4 w-4 -translate-x-1 opacity-0 transition duration-300 group-hover/it:translate-x-0 group-hover/it:opacity-100" />
                      <span className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-white/50 opacity-0 transition-all duration-700 group-hover/it:left-[120%] group-hover/it:opacity-100" />
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <Link key={m.label} href={m.href!} className={`relative whitespace-nowrap py-6 text-[15.5px] font-medium 2xl:text-[16.5px] text-[#0b1d45] transition-colors hover:text-[#1d4fc4] after:absolute after:bottom-[18px] after:left-0 after:h-[3px] after:rounded-full after:bg-[#fec300] after:transition-all ${isActive(m.href) ? "font-semibold after:w-full" : "after:w-0 hover:after:w-full"}`}>{m.label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 xl:ml-0">
            {isAdmin && <Link href="/admin" className="hidden h-[44px] items-center gap-2 rounded-[11px] bg-[#e8eefe] px-3 text-[15px] font-semibold text-[#012056] lg:max-xl:flex 2xl:flex"><LayoutDashboard className="h-4 w-4" />Admin</Link>}
            <button onClick={account} className="hidden h-[44px] w-[44px] place-items-center rounded-[11px] bg-[#e8eefe] text-[#012056] transition hover:bg-[#d9e3fd] md:grid" aria-label={session ? "My account" : "Log in"}><UserRound className="h-5 w-5" /></button>
            <span className="hidden md:block"><Btn href="/quote">Request a Quotation</Btn></span>
            <button className="grid h-11 w-11 place-items-center rounded-[11px] text-[#0b1d45] transition hover:bg-[#e8eefe] xl:hidden" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu className="h-7 w-7" /></button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {drawer && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-[#012056]/60 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.aside className="fixed inset-y-0 right-0 z-50 flex w-[88%] max-w-[380px] flex-col bg-white" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 320, damping: 34 }}>
              <div className="flex h-[70px] items-center justify-between border-b border-[#e6ecf8] px-4"><BrandLogoImg className="h-[42px]" /><button onClick={() => setDrawer(false)} aria-label="Close menu" className="grid h-10 w-10 place-items-center rounded-lg hover:bg-[#e8eefe]"><X className="h-6 w-6" /></button></div>
              <div className="flex-1 overflow-y-auto bg-white p-3">
                {MENU.map((m, i) => (
                  <motion.div key={m.label} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i, type: "spring", stiffness: 380, damping: 30 }} className="mb-2">
                    {(() => { const I = iconFor(m.label); const on = open === m.label; const cls = `group/it flex w-full items-center gap-3 rounded-[14px] p-2 pr-3 text-left text-[17px] font-semibold transition duration-300 active:scale-[.98] ${on ? "bg-[#012056] text-white shadow-[0_14px_28px_-14px_rgba(1,32,86,.8)]" : "bg-[#f1f5ff] text-[#0b1d45] hover:bg-[#e4ebfd]"}`;
                      const tile = <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[11px] transition duration-300 ${on ? "bg-[#fec300] text-[#012056]" : "bg-[#012056] text-[#fec300]"}`}><I className="h-5 w-5" strokeWidth={2.2} /></span>;
                      return m.items ? (
                      <>
                        <motion.button whileTap={{ scale: 0.97 }} onClick={() => setOpen(on ? null : m.label)} className={cls}>{tile}<span className="flex-1">{m.label}</span><ChevronDown className={`h-5 w-5 transition duration-300 ${on ? "rotate-180 text-[#fec300]" : ""}`} /></motion.button>
                        <AnimatePresence initial={false}>
                          {on && (
                            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                              <div className="grid gap-2 py-2 pl-3">
                                {m.items.map((it, k) => (
                                  <motion.div key={it.label} initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.04 * k + 0.05, type: "spring", stiffness: 420, damping: 28 }} whileTap={{ scale: 0.97 }}>
                                    <Link href={it.href} onClick={() => setDrawer(false)} className="group/it relative flex items-center gap-3 overflow-hidden rounded-[12px] bg-white p-2 pr-3 text-[15.5px] font-semibold text-[#0b1d45] shadow-[0_8px_18px_-12px_rgba(1,32,86,.55)] ring-1 ring-[#e3e9f6] transition duration-300 active:bg-[#fec300]">
                                      <ItemTile it={it} />
                                      <span className="flex-1 leading-tight">{it.label}</span>
                                      <span className="grid h-8 w-8 place-items-center rounded-full bg-[#e8eefe] text-[#012056] transition group-active/it:bg-[#012056] group-active/it:text-[#fec300]"><ArrowRight className="h-4 w-4" /></span>
                                    </Link>
                                  </motion.div>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </>
                    ) : <motion.div whileTap={{ scale: 0.97 }}><Link href={m.href!} onClick={() => setDrawer(false)} className={cls}>{tile}<span className="flex-1">{m.label}</span><ArrowRight className="h-4 w-4 opacity-50" /></Link></motion.div>; })()}
                  </motion.div>
                ))}
                <button onClick={account} className="flex w-full items-center gap-2 px-2 py-3.5 text-[16px] font-medium text-[#1d4fc4]"><UserRound className="h-5 w-5" />{session ? "My account & orders" : "Log in"}</button>
                {isAdmin && <Link href="/admin" className="flex items-center gap-2 px-2 py-3 text-[16px] font-medium text-[#1d4fc4]"><LayoutDashboard className="h-5 w-5" />Admin dashboard</Link>}
              </div>
              <div className="grid gap-2 border-t border-[#e6ecf8] p-4" style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}>
                <Link href="/quote" onClick={() => setDrawer(false)} className="flex h-12 items-center justify-center gap-2 rounded-[12px] bg-[#fec300] font-semibold text-[#0b1d45]">Request a Quotation <ArrowRight className="h-4 w-4" /></Link>
                <a href={waUrl()} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-[12px] bg-[#012056] font-semibold text-white"><WaIcon className="h-5 w-5" /> Chat on WhatsApp</a>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

const up = { initial: { opacity: 0, y: 18 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-40px" }, transition: { duration: 0.5 } } as const;

export function ContactBand() {
  return (
    <section id="contact" className="relative scroll-mt-24 overflow-hidden bg-[#012056] text-white">
      <img src="/media/mock/handshake.webp" alt="" className="absolute inset-y-0 left-0 hidden h-full w-[330px] object-cover [mask-image:linear-gradient(90deg,#000_55%,transparent)] lg:block" />
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#1d4fc4]/30 blur-3xl" />
      <div className="relative mx-auto grid max-w-[1536px] items-center gap-6 px-4 py-10 lg:min-h-[148px] lg:grid-cols-[auto_auto_auto_1fr] lg:gap-0 lg:py-5 lg:pl-[310px] lg:pr-10">
        <motion.div {...up} className="lg:pr-8">
          <h2 className="text-[38px] font-bold leading-none lg:whitespace-nowrap lg:text-[44px]" style={{ fontFamily: "var(--font-fira-cond)" }}>Let&apos;s <span className="text-[#fec300]">Grow Together</span></h2>
          <p className="mt-2 text-[16px] lg:text-[18px]">Get in touch for a free consultation and quotation.</p>
        </motion.div>
        <motion.a {...up} href={waUrl()} target="_blank" rel="noreferrer" className="group flex items-center gap-3 lg:border-l lg:border-white/40 lg:px-8">
          <span className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full bg-[#25d366] text-white transition group-hover:scale-110"><WaIcon className="h-8 w-8" /></span>
          <span><span className="block whitespace-nowrap text-[16px] lg:text-[18px]">Chat on WhatsApp</span><span className="block whitespace-nowrap text-[30px] font-bold leading-tight lg:text-[34px]">{CONTACT.phone}</span></span>
        </motion.a>
        <motion.div {...up} className="lg:max-xl:hidden lg:px-8"><Btn href={waUrl()} target="_blank" size="lg">Contact Us</Btn></motion.div>
        <motion.p {...up} className="text-[28px] leading-[1.15] text-white lg:max-2xl:hidden lg:max-w-[250px] lg:-rotate-6 lg:justify-self-end lg:border-l lg:border-white/40 lg:pl-7 lg:text-[27px]" style={{ fontFamily: "var(--font-script)" }}>{CONTACT.tagline}</motion.p>
      </div>
    </section>
  );
}

export function SiteFooter() {
  const contact = useContact();
  return (
    <footer className="bg-[#001640] text-white/80">
      <div className="mx-auto flex max-w-[1536px] flex-col gap-4 px-4 py-6 text-[14px] sm:flex-row sm:items-center lg:px-10">
        <span className="rounded-lg bg-white px-2 py-1"><BrandLogoImg className="h-9" /></span>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 sm:ml-auto" aria-label="Footer">
          <Link href="/shop" className="hover:text-[#fec300]">Products</Link>
          <Link href="/effect" className="hover:text-[#fec300]">VBrand Effect</Link>
          <Link href="/orders" className="hover:text-[#fec300]">Track Order</Link>
          <Link href="/#reviews" className="hover:text-[#fec300]">Reviews</Link>
          <a href={`mailto:${contact.email}`} className="hover:text-[#fec300]">{contact.email}</a>
          <a href={`tel:${CONTACT.tel}`} className="hover:text-[#fec300]">{CONTACT.phone}</a>
        </nav>
        <span className="text-white/55">© {new Date().getFullYear()} VBrand Packaging</span>
      </div>
    </footer>
  );
}

export function WhatsAppFab() {
  const btn = "relative grid h-12 w-12 place-items-center rounded-full text-white shadow-[0_10px_26px_-8px_rgba(0,0,0,.45)] transition hover:scale-110";
  return (
    <div className="fixed bottom-4 right-3 z-40 flex items-center gap-2.5 lg:bottom-8 lg:right-8" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
      <a href={`tel:${CONTACT.tel}`} aria-label="Call VBrand" className={`${btn} bg-[#1d4fc4]`}><Phone className="h-5 w-5 fill-current" strokeWidth={0} /></a>
      <a href={waUrl()} target="_blank" rel="noreferrer" aria-label="Chat with VBrand on WhatsApp" className={`${btn} bg-[#25d366]`}>
        <span className="absolute inset-0 animate-ping rounded-full bg-[#25d366]/40 [animation-duration:2.4s]" /><WaIcon className="relative h-6 w-6" />
      </a>
    </div>
  );
}
