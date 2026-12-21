"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Cake, Check, ChevronDown, Coffee, Cylinder, Factory, Mail, MapPin, Menu, PaintRoller, Phone, Printer, ShoppingCart, Sprout, X } from "lucide-react";
import { useApp } from "@/lib/store";
import BrandLogo from "@/components/landing/BrandLogo";
import { CONTACT, LANDING_PRODUCTS, type LandingItem } from "@/lib/landing";
import { fira, firaCond, script } from "./landing-fonts";

// Colours sampled from the client's mockup.
const NAVY = "#012056";

const MENU: { label: string; href?: string; items?: { label: string; href: string }[] }[] = [
  { label: "Home", href: "/" },
  { label: "About Us", items: [{ label: "Our Printing Capabilities", href: "#capabilities" }, { label: "Industries We Serve", href: "#industries" }, { label: "Contact Us", href: "#contact" }] },
  { label: "Our Products", items: [{ label: "All Products", href: "/shop" }, ...LANDING_PRODUCTS.map((p) => ({ label: p.name, href: p.href }))] },
  { label: "Our Services", items: [{ label: "Design Studio", href: "/studio" }, { label: "Upload Artwork", href: "/studio?start=upload" }, { label: "Design Service", href: "/studio?start=service" }, { label: "Track Order", href: "/orders" }] },
  { label: "Industries", items: ["Bakeries", "Food & Beverages", "Retail", "Manufacturing", "Agriculture"].map((n) => ({ label: n, href: "#industries" })) },
  { label: "Our Gallery", href: "#products" },
  { label: "Contact Us", href: "#contact" },
];
const PRINTING = [{ name: ["Screen", "Printing"], icon: PaintRoller }, { name: ["Flexographic", "Printing"], icon: Cylinder }, { name: ["Digital", "Printing"], icon: Printer }];
const INDUSTRIES = [{ name: ["Bakeries"], icon: Cake }, { name: ["Food &", "Beverages"], icon: Coffee }, { name: ["Retail"], icon: ShoppingCart }, { name: ["Manufacturing"], icon: Factory }, { name: ["Agriculture"], icon: Sprout }];

const up = { initial: { opacity: 0, y: 18 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-40px" }, transition: { duration: 0.5 } } as const;

function Btn({ href, children, dark = false, size = "md", target }: { href: string; children: React.ReactNode; dark?: boolean; size?: "sm" | "md" | "lg"; target?: string }) {
  const s = { sm: "h-[36px] px-4 text-[15px] rounded-[9px]", md: "h-[42px] px-5 text-[16px] rounded-[10px]", lg: "h-[50px] px-7 text-[19px] rounded-[13px]" }[size];
  return (
    <a href={href} target={target} rel={target ? "noreferrer" : undefined}
      className={`inline-flex items-center gap-2 font-semibold transition hover:brightness-110 active:translate-y-px ${s} ${dark ? "bg-[#032250] text-white" : "bg-[#fec300] text-[#0b1d45]"}`}>
      {children} <ArrowRight className={size === "lg" ? "h-5 w-5" : "h-4 w-4"} strokeWidth={2.5} />
    </a>
  );
}

function Title({ children, sub }: { children: React.ReactNode; sub: string }) {
  return (
    <div className="border-l-[5px] border-[#fec300] pl-4">
      <h2 className="text-[28px] font-bold leading-[1.05] text-[#0b1d45] lg:text-[30px]">{children}</h2>
      <p className="mt-2 text-[15px] leading-snug text-[#1f2d4f] lg:text-[16px]">{sub}</p>
    </div>
  );
}

function Card({ p }: { p: LandingItem }) {
  return (
    <Link href={p.href} className="group block overflow-hidden rounded-[8px] bg-white shadow-[0_4px_14px_-6px_rgba(1,32,86,.35)] transition hover:-translate-y-1 hover:shadow-[0_12px_24px_-10px_rgba(1,32,86,.5)]">
      <div className="aspect-[191/136] overflow-hidden bg-white">
        {p.video
          ? <video src={p.video} poster={p.img} autoPlay muted loop playsInline className="h-full w-full object-cover" />
          : <img src={p.img} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />}
      </div>
      <div className="flex h-[36px] items-center justify-center whitespace-nowrap bg-[#0d2a66] px-1 text-[14px] font-semibold text-white sm:text-[16px] xl:text-[17px]">{p.name}</div>
    </Link>
  );
}

const WaIcon = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden><path fill="currentColor" d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 001.8-1.3 2.2 2.2 0 00.2-1.3c-.1-.1-.3-.2-.5-.3z" /></svg>
);

export default function Home() {
  const openAuth = useApp((s) => s.openAuth);
  const session = useApp((s) => s.session);
  const [drawer, setDrawer] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const wa = `https://wa.me/${CONTACT.wa}?text=${encodeURIComponent("Hello VBrand, I'd like a quotation.")}`;
  useEffect(() => { document.body.style.overflow = drawer ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [drawer]);

  return (
    <div className={`${fira.className} ${firaCond.variable} ${script.variable} min-h-dvh overflow-x-hidden bg-white text-[#0b1d45]`}>
      {/* Top bar */}
      <div style={{ background: NAVY }} className="text-white">
        <div className="mx-auto flex h-9 max-w-[1536px] items-center px-4 text-[13px] lg:h-10 lg:px-10 lg:text-[16px]">
          <a href={`tel:${CONTACT.tel}`} className="flex items-center gap-2 font-medium"><Phone className="h-4 w-4 fill-white" strokeWidth={0} />{CONTACT.phone}</a>
          <span className="mx-4 hidden opacity-70 sm:block">|</span>
          <a href={`mailto:${CONTACT.email}`} className="hidden items-center gap-2 sm:flex"><Mail className="h-4 w-4" />{CONTACT.email}</a>
          <span className="mx-4 hidden opacity-70 md:block">|</span>
          <span className="hidden items-center gap-2 md:flex"><MapPin className="h-4 w-4 fill-white text-[#012056]" />{CONTACT.city}</span>
          <span className="ml-auto hidden font-semibold italic xl:block">{CONTACT.tagline}</span>
          <span className="ml-auto flex items-center gap-1.5 sm:hidden"><MapPin className="h-3.5 w-3.5 fill-white text-[#012056]" />{CONTACT.city}</span>
        </div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white shadow-[0_2px_10px_-6px_rgba(1,32,86,.4)]">
        <div className="mx-auto flex h-[64px] max-w-[1536px] items-center gap-4 px-4 lg:h-[75px] lg:px-10">
          <Link href="/" aria-label="VBrand home" className="relative z-10 shrink-0"><BrandLogo /></Link>
          <nav className="ml-auto mr-6 hidden items-center gap-9 xl:flex" aria-label="Main">
            {MENU.map((m) => m.items ? (
              <div key={m.label} className="group relative">
                <button className="flex items-center gap-1 py-6 text-[17px] font-medium text-[#0b1d45] hover:text-[#1d4fc4]">{m.label}<ChevronDown className="h-4 w-4" strokeWidth={2.4} /></button>
                <div className="invisible absolute left-1/2 top-full w-56 -translate-x-1/2 rounded-[10px] border border-[#dbe2f3] bg-white p-1.5 opacity-0 shadow-[0_14px_30px_-12px_rgba(1,32,86,.45)] transition group-hover:visible group-hover:opacity-100">
                  {m.items.map((it) => <Link key={it.label} href={it.href} className="block rounded-[7px] px-3 py-2 text-[15px] hover:bg-[#e8eefe]">{it.label}</Link>)}
                </div>
              </div>
            ) : (
              <Link key={m.label} href={m.href!} className={`relative py-6 text-[17px] font-medium text-[#0b1d45] hover:text-[#1d4fc4] ${m.label === "Home" ? "font-semibold after:absolute after:bottom-[18px] after:left-0 after:h-[3px] after:w-full after:bg-[#fec300]" : ""}`}>{m.label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 xl:ml-0">
            <span className="hidden md:block"><Btn href="#contact">Request a Quotation</Btn></span>
            <button className="grid h-10 w-10 place-items-center text-[#0b1d45] xl:hidden" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu className="h-7 w-7" /></button>
          </div>
        </div>
      </header>

      {/* Phone menu */}
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-[#012056]/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.aside className="fixed inset-y-0 right-0 z-50 flex w-[86%] max-w-[360px] flex-col bg-white" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 320, damping: 34 }}>
              <div className="flex h-16 items-center justify-between border-b border-[#e6ecf8] px-4"><BrandLogo size="sm" /><button onClick={() => setDrawer(false)} aria-label="Close menu" className="grid h-10 w-10 place-items-center"><X className="h-6 w-6" /></button></div>
              <div className="flex-1 overflow-y-auto p-3">
                {MENU.map((m) => m.items ? (
                  <div key={m.label} className="border-b border-[#eef2fa]">
                    <button onClick={() => setOpen(open === m.label ? null : m.label)} className="flex w-full items-center justify-between px-2 py-3.5 text-[17px] font-medium">{m.label}<ChevronDown className={`h-5 w-5 transition ${open === m.label ? "rotate-180" : ""}`} /></button>
                    {open === m.label && <div className="pb-2">{m.items.map((it) => <Link key={it.label} href={it.href} onClick={() => setDrawer(false)} className="block rounded-lg px-4 py-2.5 text-[15px] text-[#3b4766] hover:bg-[#e8eefe]">{it.label}</Link>)}</div>}
                  </div>
                ) : (
                  <Link key={m.label} href={m.href!} onClick={() => setDrawer(false)} className="block border-b border-[#eef2fa] px-2 py-3.5 text-[17px] font-medium">{m.label}</Link>
                ))}
                <button onClick={() => { setDrawer(false); if (!session) openAuth("signin"); else location.href = "/account"; }} className="block px-2 py-3.5 text-[16px] font-medium text-[#1d4fc4]">{session ? "My account" : "Log in"}</button>
              </div>
              <div className="border-t border-[#e6ecf8] p-4"><a href="#contact" onClick={() => setDrawer(false)} className="flex h-12 items-center justify-center gap-2 rounded-[12px] bg-[#fec300] font-semibold text-[#0b1d45]">Request a Quotation <ArrowRight className="h-4 w-4" /></a></div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Hero */}
      <section className="relative overflow-hidden bg-[#032360]">
        {/* White wave under the logo, as on the mockup */}
        <svg className="absolute left-0 top-0 z-[1] hidden h-[42px] w-[330px] lg:block" viewBox="0 0 330 42" preserveAspectRatio="none" aria-hidden>
          <path d="M0 0h330c-40 0-70 30-170 36C90 40 40 42 0 42z" fill="#fff" />
        </svg>
        <div className="relative mx-auto max-w-[1536px] lg:h-[382px]">
          <img src="/media/mock/hero-packs.webp" alt="VBrand packaging: printed bags, bread bags, coffee bags, labels and boxes"
            className="w-full object-cover max-lg:aspect-[936/382] lg:absolute lg:inset-y-0 lg:right-0 lg:h-full lg:w-[61%] lg:[mask-image:linear-gradient(90deg,transparent,#000_14%)]" />
          <div className="relative z-[2] px-4 pb-9 pt-8 text-white lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:w-[48%] lg:flex-col lg:justify-center lg:px-10 lg:pb-0 lg:pt-6 max-lg:bg-[#032360]">
            <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="text-[34px] font-bold leading-[1.08] tracking-[-0.01em] min-[400px]:text-[37px] sm:text-[50px] xl:text-[62px]">
              <span className="block whitespace-nowrap">Premium Packaging</span>
              <span className="block whitespace-nowrap text-[#fec300]">Solutions in Kenya</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="mt-3 max-w-[560px] text-[17px] leading-[1.35] sm:text-[19px] xl:text-[21px]">
              High-quality, affordable and innovative packaging materials for your business and brand.
            </motion.p>
            <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="mt-4 flex flex-wrap gap-x-7 gap-y-2.5 text-[15px] font-medium sm:text-[17px]">
              {["Superior Quality", "Fast Turnaround", "Competitive Prices"].map((t) => (
                <li key={t} className="flex items-center gap-2"><span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-[#f7cf20]"><Check className="h-3.5 w-3.5 text-[#032360]" strokeWidth={3.5} /></span>{t}</li>
              ))}
            </motion.ul>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="mt-7"><Btn href="#contact" size="lg">Get a Quote Today</Btn></motion.div>
          </div>
        </div>
      </section>

      {/* Our Products */}
      <section id="products" className="scroll-mt-24 bg-[#e8eefe]">
        <div className="mx-auto grid max-w-[1536px] items-center gap-6 px-4 py-7 lg:grid-cols-[250px_1fr] lg:px-10 lg:py-5">
          <motion.div {...up}>
            <Title sub="A complete range of packaging solutions for every need.">Our<br className="max-lg:hidden" /> Products</Title>
            <div className="mt-4 lg:pl-0"><Btn href="/shop" dark size="sm">Explore Our Products</Btn></div>
          </motion.div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6 xl:gap-3">
            {LANDING_PRODUCTS.map((p, i) => <motion.div key={p.name} {...up} transition={{ ...up.transition, delay: i * 0.05 }}><Card p={p} /></motion.div>)}
          </div>
        </div>
      </section>

      {/* Printing capabilities + industries */}
      <section id="capabilities" className="scroll-mt-24 bg-[#f3f6fe]">
        <div className="mx-auto grid max-w-[1536px] gap-8 px-4 py-8 lg:px-10 lg:py-5 xl:grid-cols-[1fr_auto_1.08fr] xl:gap-7">
          <div className="grid gap-6 md:grid-cols-[250px_1fr] md:items-center">
            <motion.div {...up}>
              <Title sub="State-of-the-art printing for vibrant and durable packaging.">Our Printing Capabilities</Title>
              <div className="mt-3"><Btn href="/shop" size="sm">Learn More</Btn></div>
            </motion.div>
            <div className="grid grid-cols-3 divide-x divide-[#c9d3ea]">
              {PRINTING.map(({ name, icon: Icon }, i) => (
                <motion.div key={name[0]} {...up} transition={{ ...up.transition, delay: i * 0.08 }} className="flex flex-col items-center px-2 text-center">
                  <span className="grid h-[64px] w-[64px] place-items-center rounded-full bg-[#001e50] text-white lg:h-[74px] lg:w-[74px]"><Icon className="h-8 w-8 lg:h-9 lg:w-9" /></span>
                  <span className="mt-2.5 text-[15px] font-semibold leading-tight text-[#0b1d45] lg:text-[18px]">{name[0]}<br />{name[1]}</span>
                </motion.div>
              ))}
            </div>
          </div>
          <div className="hidden w-px bg-[#c9d3ea] xl:block" />
          <div id="industries" className="grid scroll-mt-24 gap-6 md:grid-cols-[250px_1fr] md:items-center">
            <motion.div {...up}>
              <Title sub="Trusted by businesses across various sectors.">Industries We Serve</Title>
              <div className="mt-3"><Btn href="#contact" size="sm">Partner With Us</Btn></div>
            </motion.div>
            <div className="grid grid-cols-5 divide-x divide-[#c9d3ea]">
              {INDUSTRIES.map(({ name, icon: Icon }, i) => (
                <motion.div key={name[0]} {...up} transition={{ ...up.transition, delay: i * 0.06 }} className="flex flex-col items-center px-1 text-center">
                  <Icon className="h-9 w-9 text-[#012056] lg:h-11 lg:w-11" strokeWidth={1.8} />
                  <span className="mt-2 text-[11px] font-medium leading-tight tracking-[-0.01em] text-[#0b1d45] sm:text-[14px] xl:text-[13.5px] 2xl:text-[14.5px]">{name.map((n, j) => <span key={j} className="block">{n}</span>)}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Let's Grow Together */}
      <section id="contact" className="relative scroll-mt-20 overflow-hidden text-white" style={{ background: NAVY }}>
        <img src="/media/mock/handshake.webp" alt="" className="absolute inset-y-0 left-0 hidden h-full w-[330px] object-cover [mask-image:linear-gradient(90deg,#000_55%,transparent)] lg:block" />
        <div className="relative mx-auto grid max-w-[1536px] items-center gap-6 px-4 py-9 lg:min-h-[148px] lg:grid-cols-[auto_auto_auto_1fr] lg:gap-0 lg:py-5 lg:pl-[310px] lg:pr-10">
          <motion.div {...up} className="lg:pr-8">
            <h2 className="text-[38px] font-bold leading-none lg:whitespace-nowrap lg:text-[44px]" style={{ fontFamily: "var(--font-fira-cond)" }}>Let&apos;s <span className="text-[#fec300]">Grow Together</span></h2>
            <p className="mt-2 text-[16px] lg:text-[18px]">Get in touch for a free consultation and quotation.</p>
          </motion.div>
          <motion.a {...up} href={wa} target="_blank" rel="noreferrer" className="flex items-center gap-3 lg:border-l lg:border-white/40 lg:px-8">
            <span className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full bg-[#25d366] text-white"><WaIcon className="h-8 w-8" /></span>
            <span><span className="block text-[16px] lg:text-[18px]">Chat on WhatsApp</span><span className="block text-[30px] font-bold leading-tight lg:text-[34px]">{CONTACT.phone}</span></span>
          </motion.a>
          <motion.div {...up} className="lg:px-8"><Btn href={wa} target="_blank" size="lg">Contact Us</Btn></motion.div>
          <motion.p {...up} className="text-[28px] leading-[1.15] text-white lg:max-w-[250px] lg:-rotate-6 lg:justify-self-end lg:border-l lg:border-white/40 lg:pl-7 lg:text-[27px]" style={{ fontFamily: "var(--font-script)" }}>{CONTACT.tagline}</motion.p>
        </div>
      </section>
    </div>
  );
}
