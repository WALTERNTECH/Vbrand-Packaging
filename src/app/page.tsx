"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight, BadgeCheck, ChevronDown, Coffee, Croissant, Cylinder, Factory, Mail, MapPin, Menu, PaintRoller,
  Phone, Play, Printer, ShoppingCart, Sprout, UserRound, X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import LazyVideo from "@/components/LazyVideo";
import BrandLogo, { BrandMark } from "@/components/landing/BrandLogo";
import { CONTACT, LANDING_PROCESS, LANDING_PRODUCTS, type LandingItem } from "@/lib/landing";

const NAVY = "#0a2a6e";
const fade = { initial: { opacity: 0, y: 22 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" }, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } } as const;

const MENU: { label: string; href?: string; items?: { label: string; href: string }[] }[] = [
  { label: "Home", href: "/" },
  { label: "About Us", items: [{ label: "Our capabilities", href: "#about" }, { label: "Industries we serve", href: "#industries" }, { label: "See us at work", href: "#gallery" }] },
  { label: "Our Products", items: [{ label: "All products & prices", href: "/shop" }, ...LANDING_PRODUCTS.map((p) => ({ label: p.name, href: p.href }))] },
  { label: "Our Services", items: [{ label: "Design your pack online", href: "/studio" }, { label: "Upload your artwork", href: "/studio?start=upload" }, { label: "We design it for you", href: "/studio?start=service" }, { label: "Track an order", href: "/orders" }] },
  { label: "Industries", href: "#industries" },
  { label: "Our Gallery", href: "#gallery" },
  { label: "Contact Us", href: "#contact" },
];

const PRINTING = [
  { name: ["Screen", "Printing"], icon: PaintRoller },
  { name: ["Flexographic", "Printing"], icon: Cylinder },
  { name: ["Digital", "Printing"], icon: Printer },
];
const INDUSTRIES = [
  { name: "Bakeries", icon: Croissant },
  { name: "Food & Beverages", icon: Coffee },
  { name: "Retail", icon: ShoppingCart },
  { name: "Manufacturing", icon: Factory },
  { name: "Agriculture", icon: Sprout },
];
const HERO_PACKS = [
  { img: "/media/img/breadbag-loaf.webp", r: -6, y: 18 },
  { img: "/media/img/pouch-kraft.webp", r: 3, y: -6 },
  { img: "/media/img/printed-rolls.webp", r: -2, y: 26 },
  { img: "/media/img/pouch-silver.webp", r: 5, y: 4 },
];

function Seal() {
  return (
    <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: -8 }} transition={{ delay: 0.7, type: "spring", stiffness: 160, damping: 12 }}
      className="absolute -top-2 right-1 z-20 h-[104px] w-[104px] lg:-top-6 lg:right-2 lg:h-[150px] lg:w-[150px]">
      <svg viewBox="0 0 160 160" className="h-full w-full drop-shadow-[0_10px_18px_rgba(0,0,0,.35)]" aria-hidden>
        <defs><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe27a" /><stop offset=".5" stopColor="#f5b800" /><stop offset="1" stopColor="#b77d00" /></linearGradient></defs>
        <path d="M80 4l12 10 15-4 6 14 15 3-1 15 12 9-7 13 7 13-12 9 1 15-15 3-6 14-15-4-12 10-12-10-15 4-6-14-15-3 1-15-12-9 7-13-7-13 12-9-1-15 15-3 6-14 15 4z" fill="url(#gold)" />
        <circle cx="80" cy="80" r="56" fill={NAVY} stroke="#ffe27a" strokeWidth="3" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-none">
        <div>
          <div className="text-[30px] font-[800] text-[#ffc21a] lg:text-[44px]">11+</div>
          <div className="text-[13px] font-semibold text-white lg:text-[18px]">Years</div>
          <div className="mt-0.5 text-[8px] font-medium tracking-wide text-[#ffe27a] lg:text-[11px]">of Excellence</div>
        </div>
      </div>
    </motion.div>
  );
}

function BoxArt() {
  return (
    <svg viewBox="0 0 200 160" className="h-full w-full" aria-hidden>
      <defs><linearGradient id="kraft" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e2b98a" /><stop offset="1" stopColor="#b98551" /></linearGradient></defs>
      {[[22, 70, 0.9], [96, 54, 1], [60, 96, 1.1]].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M0 18l36-18 36 18-36 18z" fill="#f0cfa6" />
          <path d="M0 18v40l36 18V36z" fill="url(#kraft)" />
          <path d="M72 18v40L36 76V36z" fill="#a87443" />
          <path d="M18 9l36 18" stroke="#8d5e33" strokeWidth="1.5" opacity=".5" />
        </g>
      ))}
    </svg>
  );
}

function ProductCard({ p, i }: { p: LandingItem; i: number }) {
  const [play, setPlay] = useState(false);
  return (
    <motion.div {...fade} transition={{ ...fade.transition, delay: i * 0.06 }}>
      <Link href={p.href} onMouseEnter={() => setPlay(true)} onMouseLeave={() => setPlay(false)}
        className="group relative block overflow-hidden rounded-[14px] border border-[#d9e2f5] bg-white shadow-[0_10px_30px_-18px_rgba(10,42,110,.55)] transition hover:-translate-y-1 hover:shadow-[0_18px_40px_-18px_rgba(10,42,110,.7)]">
        <div className="relative aspect-[4/3.4] overflow-hidden bg-[linear-gradient(160deg,#f3f7ff,#dfe8fb)]">
          {p.img ? <img src={p.img} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" /> : <div className="h-full w-full p-4"><BoxArt /></div>}
          {play && p.video && <video src={p.video} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" />}
          {p.video && (
            <button type="button" aria-label={`Play ${p.name} video`} onClick={(e) => { e.preventDefault(); setPlay(!play); }}
              className="absolute bottom-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-[#0a2a6e] shadow transition group-hover:scale-110">
              {play ? <X className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            </button>
          )}
        </div>
        <div className="bg-[#0a2a6e] whitespace-nowrap px-1 py-2.5 text-center text-[12.5px] font-semibold text-white transition group-hover:bg-[#1e4fd8] sm:text-[14px]">{p.name}</div>
      </Link>
    </motion.div>
  );
}

export default function Home() {
  const settings = useApp((s) => s.settings);
  const session = useApp((s) => s.session);
  const openAuth = useApp((s) => s.openAuth);
  const [drawer, setDrawer] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const email = settings.support_email || "vbrand.africa@gmail.com";
  const wa = `https://wa.me/${CONTACT.wa}?text=${encodeURIComponent("Hello VBrand, I'd like a quotation for packaging.")}`;

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => { document.body.style.overflow = drawer ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [drawer]);

  return (
    <div className="min-h-dvh overflow-x-hidden bg-white text-[#0b1530]">
      {/* Contact bar */}
      <div className="bg-[#0a2a6e] text-white">
        <div className="mx-auto flex h-9 max-w-[1320px] items-center gap-4 px-4 text-[12px] lg:h-10 lg:px-8 lg:text-[14px]">
          <a href={`tel:${CONTACT.tel}`} className="flex items-center gap-1.5 font-medium"><Phone className="h-3.5 w-3.5" />{CONTACT.phone}</a>
          <span className="hidden opacity-40 sm:inline">|</span>
          <a href={`mailto:${email}`} className="hidden items-center gap-1.5 sm:flex"><Mail className="h-3.5 w-3.5" />{email}</a>
          <span className="hidden opacity-40 md:inline">|</span>
          <span className="hidden items-center gap-1.5 md:flex"><MapPin className="h-3.5 w-3.5" />{CONTACT.city}</span>
          <span className="ml-auto hidden font-semibold italic lg:block">Crafting Packaging that Elevates your Brands.</span>
          <span className="ml-auto flex items-center gap-1.5 sm:hidden"><MapPin className="h-3.5 w-3.5" />Nairobi</span>
        </div>
      </div>

      {/* Header */}
      <header className={`sticky top-0 z-40 bg-white transition-shadow ${scrolled ? "shadow-[0_6px_24px_-12px_rgba(10,42,110,.45)]" : ""}`}>
        <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-4 px-4 lg:h-[76px] lg:px-8">
          <Link href="/" aria-label="VBrand home" className="shrink-0"><BrandLogo /></Link>
          <nav className="mx-auto hidden items-center gap-6 xl:flex" aria-label="Main">
            {MENU.map((m) => m.items ? (
              <div key={m.label} className="group relative">
                <button className="flex items-center gap-1 py-6 text-[15px] font-medium hover:text-[#1e4fd8]">{m.label}<ChevronDown className="h-4 w-4 transition group-hover:rotate-180" /></button>
                <div className="invisible absolute left-1/2 top-full w-60 -translate-x-1/2 translate-y-2 rounded-xl border border-[#d9e2f5] bg-white p-2 opacity-0 shadow-[0_18px_40px_-16px_rgba(10,42,110,.5)] transition group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                  {m.items.map((it) => <Link key={it.label} href={it.href} className="block rounded-lg px-3 py-2 text-[14px] hover:bg-[#eef3ff] hover:text-[#1e4fd8]">{it.label}</Link>)}
                </div>
              </div>
            ) : (
              <Link key={m.label} href={m.href!} className={`relative py-6 text-[15px] font-medium hover:text-[#1e4fd8] ${m.label === "Home" ? "after:absolute after:bottom-4 after:left-0 after:h-[3px] after:w-full after:rounded after:bg-[#ffc21a]" : ""}`}>{m.label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 xl:ml-0">
            {session ? (
              <Link href="/account" aria-label="Your account" className="hidden h-10 w-10 place-items-center rounded-full border border-[#d9e2f5] text-[#0a2a6e] hover:bg-[#eef3ff] sm:grid"><UserRound className="h-5 w-5" /></Link>
            ) : (
              <button onClick={() => openAuth("signin")} className="hidden px-2 text-[14px] font-medium text-[#0a2a6e] hover:text-[#1e4fd8] sm:block">Log in</button>
            )}
            <a href="#contact" className="hidden items-center gap-2 rounded-full bg-[#ffc21a] px-5 py-3 text-[15px] font-semibold text-[#0a2a6e] shadow-[0_8px_20px_-8px_rgba(245,184,0,.9)] transition hover:-translate-y-0.5 hover:bg-[#ffcf3f] md:flex">Request a Quotation <ArrowRight className="h-4 w-4" /></a>
            <button className="grid h-10 w-10 place-items-center rounded-lg text-[#0a2a6e] xl:hidden" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu className="h-6 w-6" /></button>
          </div>
        </div>
      </header>

      {/* Phone menu */}
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-[#061a4a]/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.aside className="fixed inset-y-0 right-0 z-50 flex w-[86%] max-w-[360px] flex-col bg-white" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 320, damping: 34 }}>
              <div className="flex h-16 items-center justify-between border-b border-[#e6ecf8] px-4"><BrandLogo size="sm" /><button onClick={() => setDrawer(false)} aria-label="Close menu" className="grid h-10 w-10 place-items-center"><X className="h-6 w-6" /></button></div>
              <div className="flex-1 overflow-y-auto p-3">
                {MENU.map((m) => m.items ? (
                  <div key={m.label} className="border-b border-[#eef2fa]">
                    <button onClick={() => setOpen(open === m.label ? null : m.label)} className="flex w-full items-center justify-between px-2 py-3.5 text-[16px] font-medium">{m.label}<ChevronDown className={`h-5 w-5 transition ${open === m.label ? "rotate-180" : ""}`} /></button>
                    {open === m.label && <div className="pb-2">{m.items.map((it) => <Link key={it.label} href={it.href} onClick={() => setDrawer(false)} className="block rounded-lg px-4 py-2.5 text-[15px] text-[#46506a] hover:bg-[#eef3ff]">{it.label}</Link>)}</div>}
                  </div>
                ) : (
                  <Link key={m.label} href={m.href!} onClick={() => setDrawer(false)} className="block border-b border-[#eef2fa] px-2 py-3.5 text-[16px] font-medium">{m.label}</Link>
                ))}
                <Link href={session ? "/account" : "#"} onClick={(e) => { setDrawer(false); if (!session) { e.preventDefault(); openAuth("signin"); } }} className="block px-2 py-3.5 text-[16px] font-medium text-[#1e4fd8]">{session ? "My account" : "Log in"}</Link>
              </div>
              <div className="border-t border-[#e6ecf8] p-4"><a href="#contact" onClick={() => setDrawer(false)} className="flex items-center justify-center gap-2 rounded-full bg-[#ffc21a] py-3.5 font-semibold text-[#0a2a6e]">Request a Quotation <ArrowRight className="h-4 w-4" /></a></div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Hero */}
      <section className="relative overflow-hidden bg-[#061a4a]">
        <LazyVideo src="/media/v/hero-reel.mp4" poster="/media/v/hero-reel.jpg" eager className="absolute inset-0 h-full w-full object-cover opacity-60" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#061a4a_0%,rgba(10,42,110,.94)_38%,rgba(10,42,110,.55)_62%,rgba(10,42,110,.25)_100%)] max-lg:bg-[linear-gradient(180deg,rgba(6,26,74,.96)_0%,rgba(10,42,110,.88)_55%,rgba(10,42,110,.6)_100%)]" />
        <svg className="absolute -left-20 top-0 h-full w-[60%] opacity-[0.07]" viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden><path d="M0 0h400L200 400z" fill="#fff" /></svg>
        <div className="relative mx-auto grid max-w-[1320px] items-center gap-8 px-4 pb-10 pt-10 lg:grid-cols-[1.15fr_1fr] lg:gap-6 lg:px-8 lg:pb-16 lg:pt-14">
          <div className="text-white">
            <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="text-[31px] font-[800] leading-[1.08] tracking-[-0.02em] min-[400px]:text-[34px] sm:text-[52px] lg:text-[50px] xl:text-[60px]">
              <span className="whitespace-nowrap">Premium Packaging</span> <span className="block whitespace-nowrap text-[#ffc21a]">Solutions in Kenya</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.6 }} className="mt-4 max-w-[520px] text-[16px] leading-relaxed text-white/85 lg:text-[19px]">
              High-quality, affordable and innovative packaging materials for your business and brand.
            </motion.p>
            <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-5 flex flex-wrap gap-x-6 gap-y-2.5 text-[15px] font-medium">
              {["Superior Quality", "Fast Turnaround", "Competitive Prices"].map((t) => <li key={t} className="flex items-center gap-2"><BadgeCheck className="h-5 w-5 fill-[#ffc21a] text-[#0a2a6e]" />{t}</li>)}
            </motion.ul>
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="mt-7 flex flex-wrap gap-3">
              <a href="#contact" className="inline-flex items-center gap-2 rounded-full bg-[#ffc21a] px-7 py-3.5 text-[16px] font-semibold text-[#0a2a6e] shadow-[0_10px_26px_-8px_rgba(245,184,0,.9)] transition hover:-translate-y-0.5">Get a Quote Today <ArrowRight className="h-5 w-5" /></a>
              <Link href="/studio" className="inline-flex items-center gap-2 rounded-full border border-white/40 px-6 py-3.5 text-[16px] font-medium text-white backdrop-blur transition hover:bg-white/10">Design online</Link>
            </motion.div>
          </div>

          <div className="relative h-[270px] sm:h-[340px] lg:h-[430px]">
            <Seal />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-center gap-2 sm:gap-3">
              {HERO_PACKS.map((p, i) => (
                <motion.div key={p.img} initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: p.y }} transition={{ delay: 0.25 + i * 0.12, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  style={{ rotate: p.r }} className={`relative overflow-hidden rounded-[14px] border-[3px] border-white bg-white shadow-[0_24px_40px_-16px_rgba(0,0,0,.6)] ${i % 2 ? "h-[190px] w-[25%] sm:h-[250px] lg:h-[330px]" : "h-[160px] w-[23%] sm:h-[210px] lg:h-[280px]"}`}>
                  <motion.img src={p.img} alt="" className="h-full w-full object-cover" animate={{ scale: [1, 1.06, 1] }} transition={{ duration: 7 + i, repeat: Infinity, ease: "easeInOut" }} />
                  {i === 1 && <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0a2a6e] to-transparent p-2 pt-8"><BrandLogo light size="sm" /></div>}
                </motion.div>
              ))}
            </div>
            <div className="absolute inset-x-6 bottom-[-14px] h-6 rounded-[50%] bg-black/40 blur-xl" />
          </div>
        </div>
      </section>

      {/* Products */}
      <section className="relative bg-[linear-gradient(180deg,#f2f6ff,#ffffff)] py-12 lg:py-16">
        <div className="mx-auto grid max-w-[1320px] gap-8 px-4 lg:grid-cols-[230px_1fr] lg:px-8">
          <motion.div {...fade}>
            <div className="border-l-4 border-[#ffc21a] pl-4">
              <h2 className="text-[30px] font-[800] leading-[1.05] text-[#0a2a6e] lg:text-[36px]">Our<br className="max-lg:hidden" /> Products</h2>
              <p className="mt-3 text-[15px] text-[#46506a]">A complete range of packaging solutions for every need.</p>
            </div>
            <Link href="/shop" className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#0a2a6e] px-5 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#1e4fd8]">Explore Our Products <ArrowRight className="h-4 w-4" /></Link>
          </motion.div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4 xl:grid-cols-6">
            {LANDING_PRODUCTS.map((p, i) => <ProductCard key={p.name} p={p} i={i} />)}
          </div>
        </div>
      </section>

      {/* Printing + industries */}
      <section id="about" className="scroll-mt-24 border-y border-[#e6ecf8] bg-white py-12 lg:py-14">
        <div className="mx-auto grid max-w-[1320px] gap-10 px-4 lg:grid-cols-2 lg:gap-0 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-[200px_1fr] lg:border-r lg:border-[#e6ecf8] lg:pr-8">
            <motion.div {...fade} className="border-l-4 border-[#ffc21a] pl-4">
              <h2 className="text-[26px] font-[800] leading-[1.1] text-[#0a2a6e]">Our Printing Capabilities</h2>
              <p className="mt-2 text-[14px] text-[#46506a]">Vibrant, durable print on every pack.</p>
              <a href="#gallery" className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#ffc21a] px-4 py-2 text-[13px] font-semibold text-[#0a2a6e]">Learn More <ArrowRight className="h-3.5 w-3.5" /></a>
            </motion.div>
            <div className="grid grid-cols-3 divide-x divide-[#e6ecf8]">
              {PRINTING.map(({ name, icon: Icon }, i) => (
                <motion.div key={name[0]} {...fade} transition={{ ...fade.transition, delay: i * 0.1 }} className="group flex flex-col items-center px-2 text-center">
                  <span className="grid h-[72px] w-[72px] place-items-center rounded-full bg-[#0a2a6e] text-white shadow-[0_10px_24px_-10px_rgba(10,42,110,.8)] transition group-hover:scale-110 group-hover:bg-[#1e4fd8] lg:h-[84px] lg:w-[84px]"><Icon className="h-8 w-8 lg:h-9 lg:w-9" /></span>
                  <span className="mt-3 text-[14px] font-semibold leading-tight text-[#0a2a6e] lg:text-[16px]">{name[0]}<br />{name[1]}</span>
                </motion.div>
              ))}
            </div>
          </div>
          <div id="industries" className="grid scroll-mt-24 gap-6 lg:grid-cols-[160px_1fr] lg:pl-8">
            <motion.div {...fade} className="border-l-4 border-[#ffc21a] pl-4">
              <h2 className="text-[26px] font-[800] leading-[1.1] text-[#0a2a6e]">Industries We Serve</h2>
              <p className="mt-2 text-[14px] text-[#46506a]">Trusted by businesses across sectors.</p>
              <a href="#contact" className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#ffc21a] px-4 py-2 text-[13px] font-semibold text-[#0a2a6e]">Partner With Us <ArrowRight className="h-3.5 w-3.5" /></a>
            </motion.div>
            <div className="grid grid-cols-5 gap-0.5">
              {INDUSTRIES.map(({ name, icon: Icon }, i) => (
                <motion.div key={name} {...fade} transition={{ ...fade.transition, delay: i * 0.08 }} className="group flex flex-col items-center text-center">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#eef3ff] text-[#0a2a6e] transition group-hover:-translate-y-1 group-hover:bg-[#0a2a6e] group-hover:text-[#ffc21a] lg:h-16 lg:w-16"><Icon className="h-7 w-7 lg:h-8 lg:w-8" /></span>
                  <span className="mt-2 text-[10px] font-semibold leading-tight tracking-[-0.01em] text-[#0a2a6e] sm:text-[12.5px] lg:text-[10.5px] xl:text-[11.5px]">{name}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* See us at work */}
      <section id="gallery" className="scroll-mt-24 bg-[#061a4a] py-12 text-white lg:py-16">
        <div className="mx-auto max-w-[1320px] px-4 lg:px-8">
          <motion.div {...fade} className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="border-l-4 border-[#ffc21a] pl-4 text-[28px] font-[800] leading-tight lg:text-[36px]">See us at work</h2>
            <Link href="/studio" className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#ffc21a]">Design your pack <ArrowRight className="h-4 w-4" /></Link>
          </motion.div>
          <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {LANDING_PROCESS.map((v, i) => (
              <motion.div key={v.name} {...fade} transition={{ ...fade.transition, delay: i * 0.08 }} className="group relative aspect-[3/4] overflow-hidden rounded-[16px] ring-1 ring-white/10">
                <LazyVideo src={v.video} poster={v.poster} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061a4a] via-[#061a4a]/60 to-transparent p-3 pt-12">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#ffc21a]">0{i + 1}</span>
                  <div className="text-[15px] font-semibold lg:text-[18px]">{v.name}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Let's grow together */}
      <section id="contact" className="relative scroll-mt-20 overflow-hidden bg-[linear-gradient(100deg,#0a2a6e,#123a9a_55%,#0a2a6e)] text-white">
        <BrandMark light className="pointer-events-none absolute -left-10 -top-10 h-[260px] w-[260px] opacity-[0.07]" />
        <div className="relative mx-auto grid max-w-[1320px] items-center gap-6 px-4 py-10 lg:grid-cols-[1.2fr_auto_auto_1fr] lg:gap-8 lg:px-8 lg:py-12">
          <motion.div {...fade}>
            <h2 className="text-[34px] font-[800] leading-tight lg:text-[44px]">Let&apos;s <span className="text-[#ffc21a]">Grow Together</span></h2>
            <p className="mt-1 text-[15px] text-white/80 lg:text-[17px]">Free consultation and quotation.</p>
          </motion.div>
          <motion.a {...fade} href={wa} target="_blank" rel="noreferrer" className="flex items-center gap-3 lg:border-l lg:border-white/20 lg:pl-8">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#25d366] shadow-[0_8px_20px_-6px_rgba(37,211,102,.8)]">
              <svg viewBox="0 0 24 24" className="h-8 w-8 fill-white" aria-hidden><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 001.8-1.3 2.2 2.2 0 00.2-1.3c-.1-.1-.3-.2-.5-.3z" /></svg>
            </span>
            <span><span className="block text-[14px] text-white/80">Chat on WhatsApp</span><span className="block text-[26px] font-[800] leading-tight lg:text-[30px]">{CONTACT.phone}</span></span>
          </motion.a>
          <motion.div {...fade} className="flex flex-wrap gap-3">
            <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#ffc21a] px-7 py-3.5 text-[16px] font-semibold text-[#0a2a6e] transition hover:-translate-y-0.5">Contact Us <ArrowRight className="h-5 w-5" /></a>
            <a href={`tel:${CONTACT.tel}`} className="inline-flex items-center gap-2 rounded-full border border-white/40 px-5 py-3.5 font-medium transition hover:bg-white/10"><Phone className="h-4 w-4" /> Call</a>
          </motion.div>
          <motion.p {...fade} className="text-[24px] font-semibold italic leading-snug text-white/90 lg:-rotate-3 lg:border-l lg:border-white/20 lg:pl-8 lg:text-[26px]">Crafting Packaging that Elevates your Brands.</motion.p>
        </div>
      </section>

      {/* Footer line */}
      <footer className="bg-[#061a4a] text-white/70">
        <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-between gap-3 px-4 py-6 text-[13px] sm:flex-row lg:px-8">
          <BrandLogo light size="sm" />
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-1">
            <Link href="/shop" className="hover:text-white">Products</Link>
            <Link href="/studio" className="hover:text-white">Design Studio</Link>
            <Link href="/orders" className="hover:text-white">Track Order</Link>
            <a href={`mailto:${email}`} className="hover:text-white">{email}</a>
          </div>
          <span>© {new Date().getFullYear()} VBrand Packaging</span>
        </div>
      </footer>

      {/* Floating WhatsApp */}
      <a href={wa} target="_blank" rel="noreferrer" aria-label="Chat with VBrand on WhatsApp" style={{ marginBottom: "env(safe-area-inset-bottom)" }}
        className="fixed bottom-5 right-4 z-40 grid h-14 w-14 place-items-center rounded-full bg-[#25d366] text-white shadow-[0_10px_26px_-6px_rgba(0,0,0,.45)] transition hover:scale-105 lg:bottom-8 lg:right-8">
        <svg viewBox="0 0 24 24" className="h-8 w-8 fill-white" aria-hidden><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm4.5 12.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 001.8-1.3 2.2 2.2 0 00.2-1.3c-.1-.1-.3-.2-.5-.3z" /></svg>
      </a>
    </div>
  );
}
