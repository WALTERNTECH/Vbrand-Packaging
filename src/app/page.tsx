"use client";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useApp } from "@/lib/store";
import { money, STAGES } from "@/lib/format";
import LazyVideo from "@/components/LazyVideo";
import Reveal from "@/components/Reveal";

const START = [
  { href: "/studio", title: ["Design", "Studio"], img: "/media/img/pouch-kraft.webp", tint: "#fff7ec" },
  { href: "/studio?start=upload", title: ["Upload Your", "Artwork"], img: "/media/img/breadbag-flat.webp", tint: "#fff1f1" },
  { href: "/studio?start=service", title: ["We Design", "It For You"], img: "/media/img/labels-collage.webp", tint: "#eef1ff" },
];

const FINISHES = [
  { label: "Gold Foil", sub: "Pouches", img: "/media/img/pouch-gold.webp", slug: "foil-ziplock-pouches" },
  { label: "Silver Foil", sub: "Pouches", img: "/media/img/pouch-silver.webp", slug: "foil-ziplock-pouches" },
  { label: "Matte Black", sub: "Pouches", img: "/media/img/pouch-black-matte.webp", slug: "foil-ziplock-pouches" },
  { label: "Brown Kraft", sub: "Pouches", img: "/media/img/pouch-kraft.webp", slug: "kraft-stand-up-pouches" },
  { label: "White Window", sub: "Pouches", img: "/media/img/pouch-white-window.webp", slug: "kraft-stand-up-pouches" },
  { label: "Clear Ziplock", sub: "Bags", img: "/media/img/pouch-clear-foil.webp", slug: "foil-ziplock-pouches" },
  { label: "Die-Cut", sub: "Labels", img: "/media/img/labels-sheet.webp", slug: "custom-labels" },
  { label: "Printed", sub: "Roll Film", img: "/media/img/printed-rolls.webp", slug: "printed-roll-film" },
];

const SERVICES = [
  {
    tab: "The easiest online packaging designer",
    title: "The easiest online packaging designer",
    body: "Pick a bread bag, pouch or label, add your logo, text and colours, and turn it around in a live 3D preview. No design software and no experience needed.",
    hint: "Start with a template made for the exact bag you print.",
    cta: { href: "/studio", label: "Start a design" },
    more: { href: "/shop", label: "See all products" },
    media: { type: "image" as const, src: "/media/img/breadbag-loaf.webp" },
  },
  {
    tab: "Upload finished artwork in minutes",
    title: "Upload finished artwork in minutes",
    body: "Already have a design? Drop in your PNG, JPG or SVG, place it on the bag, check it in 3D and send it to the press. We check every file before printing.",
    hint: "Your file is checked by our pre-press team, free.",
    cta: { href: "/studio?start=upload", label: "Upload artwork" },
    more: { href: "/orders", label: "Track an order" },
    media: { type: "image" as const, src: "/media/img/clearbag-printed.webp" },
  },
  {
    tab: "Flexo printing in our own factory",
    title: "Flexo printing in our own factory",
    body: "Your plates are made in-house and printed on food-grade film on our flexo presses, then sealed, cut, counted and packed by our own team.",
    hint: "Watch your order move through every stage on your order page.",
    cta: { href: "/shop", label: "Get a price" },
    more: { href: "/orders", label: "How orders work" },
    media: { type: "video" as const, src: "/media/v/printing.mp4", poster: "/media/v/printing.jpg" },
  },
  {
    tab: "Designers who know packaging",
    title: "Designers who know packaging",
    body: "Tell us what you sell and send your logo. Our designers prepare a print-ready draft for your bag or pouch and adjust it until you approve it.",
    hint: "Eleven years of designing for bakeries and food brands.",
    cta: { href: "/studio?start=service", label: "Book the design service" },
    more: { href: "/shop", label: "See products" },
    media: { type: "video" as const, src: "/media/v/brand-film.mp4", poster: "/media/v/brand-film.jpg" },
  },
];

const WORK = [
  { src: "/media/img/breadbag-flat.webp", name: "Chemoo Premium Toast", note: "400g bread bag" },
  { src: "/media/img/breadbag-umoja.webp", name: "Umoja Bakers", note: "Printed bread wrapper" },
  { src: "/media/img/label-bakery.webp", name: "Hebrews Bakers", note: "Mandazi & cakes bag" },
  { src: "/media/img/clearbag-printed.webp", name: "Foke Suppliers", note: "Processed potatoes bag" },
];

function Media({ m, className = "" }: { m: (typeof SERVICES)[number]["media"]; className?: string }) {
  return m.type === "video"
    ? <LazyVideo src={m.src} poster={m.poster} className={`h-full w-full object-cover ${className}`} />
    : <img src={m.src} alt="" loading="lazy" className={`h-full w-full object-cover ${className}`} />;
}

export default function Home() {
  const products = useApp((s) => s.products);
  const settings = useApp((s) => s.settings);
  const [svc, setSvc] = useState(0);
  const S = SERVICES[svc];

  return (
    <div>
      {/* ---------- Hero ---------- */}
      <section className="bg-hero relative overflow-hidden">
        <div className="grid-floor" aria-hidden />
        <div className="relative mx-auto max-w-[1440px] px-4 pb-12 pt-8 lg:px-8 lg:pb-16 lg:pt-14">
          <h1 className="display text-[32px] text-ink lg:text-[46px]">
            <span className="block">Design your packaging online</span>
            <span className="block">and print it at <span className="text-blue">VBrand</span>{" "}
              <span className="inline-flex translate-y-[-3px] items-center gap-1 align-middle" aria-hidden>
                {["#00a6e2", "#e5007e", "#ffe500", "#191919"].map((c, i) => (
                  <motion.span key={c} className="inline-block h-3 w-3 rounded-full border border-ink lg:h-4 lg:w-4" style={{ background: c }}
                    animate={{ y: [0, -6, 0] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }} />
                ))}
              </span>
            </span>
          </h1>

          <div className="mt-7 grid gap-5 md:grid-cols-3 lg:mt-10 lg:gap-6">
            {START.map((c, i) => (
              <motion.div key={c.href} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.08, duration: 0.5 }}>
                <Link href={c.href} className="card-pop group block h-[224px] lg:h-[260px]" style={{ background: c.tint }}>
                  <div className="relative z-10 flex items-start justify-between p-4 lg:p-5">
                    <h2 className="text-[20px] font-medium leading-[1.3] text-black lg:text-[22px]">{c.title[0]}<br />{c.title[1]}</h2>
                    <span className="arrow-box"><ArrowRight className="h-[18px] w-[18px]" /></span>
                  </div>
                  <img src={c.img} alt="" className="absolute -bottom-3 right-3 h-[150px] w-[62%] rounded-t-2xl border border-ink object-cover shadow-[0_12px_30px_-12px_rgba(0,0,0,.35)] transition-transform duration-500 group-hover:-translate-y-2 lg:h-[170px]" />
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <div className="relative overflow-hidden bg-dots pb-14 lg:pb-24">
      <div className="glow glow-c -left-24 top-10 h-72 w-72" aria-hidden /><div className="glow glow-y -right-24 top-[45%] h-72 w-72" aria-hidden />
      {/* ---------- Top categories (live catalogue) ---------- */}
      <section className="mx-auto max-w-[1440px] px-4 pt-10 lg:px-8 lg:pt-16">
        <Reveal><h2 className="sec-title">Top packaging categories</h2></Reveal>
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 lg:mt-8 lg:gap-4">
          {products.map((p, i) => {
            const from = Math.min(...[p.unit_price, ...p.sizes.map((x) => Number(x.unit_price ?? p.unit_price))]);
            const [a, ...rest] = p.name.split(" ");
            return (
              <Reveal key={p.slug} delay={(i % 6) * 50}>
                <Link href={`/shop?p=${p.slug}`} className="tile group flex h-[156px] flex-col p-3 lg:h-[184px] lg:p-4">
                  <span className="relative z-10 text-[15px] font-medium leading-[1.3] text-ink lg:text-[16px]">{a}<br />{rest.join(" ")}</span>
                  <span className="relative z-10 mt-0.5 text-[13px] leading-tight text-ink-3 lg:text-[14px]">From {money(from, settings.currency)}</span>
                  <ArrowRight className="relative z-10 mt-auto h-4 w-4 text-ink-3 transition-colors group-hover:text-ink" />
                  {p.image_url && <img src={p.image_url} alt="" loading="lazy" className="absolute bottom-2 right-2 h-[46%] w-[50%] rounded-lg object-cover transition-transform duration-500 group-hover:scale-105 lg:h-[50%]" />}
                </Link>
              </Reveal>
            );
          })}
        </div>
        <Link href="/shop" className="btn btn-line mt-6 w-full sm:w-auto">View all products <ArrowRight className="h-4 w-4" /></Link>
      </section>

      {/* ---------- Finishes ---------- */}
      <section className="mx-auto max-w-[1440px] px-4 pt-14 lg:px-8 lg:pt-20">
        <Reveal><h2 className="sec-title">Top finishes & materials</h2></Reveal>
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 lg:mt-8 lg:grid-cols-8 lg:gap-4">
          {FINISHES.map((f, i) => (
            <Reveal key={f.label} delay={(i % 8) * 40}>
              <Link href={`/shop?p=${f.slug}`} className="tile group block">
                <div className="aspect-square overflow-hidden bg-mist">
                  <img src={f.img} alt={`${f.label} ${f.sub}`} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <span className="min-w-0 text-[14px] font-medium leading-tight">{f.label}<span className="block text-[13px] font-normal text-ink-3">{f.sub}</span></span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-3 group-hover:text-ink" />
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
        <Link href="/shop" className="btn btn-line mt-6 w-full sm:w-auto">View all materials <ArrowRight className="h-4 w-4" /></Link>
      </section>

      </div>
      <div className="relative border-y border-line bg-dieline pb-14 lg:pb-24">
      {/* ---------- Services ---------- */}
      <section className="mx-auto max-w-[1440px] px-4 pt-14 lg:px-8 lg:pt-24">
        <Reveal><h2 className="sec-title">VBrand&apos;s packaging services</h2></Reveal>

        {/* Desktop: tabs + one large card */}
        <div className="mt-8 hidden gap-8 lg:grid lg:grid-cols-[320px_1fr]">
          <ul className="space-y-2">
            {SERVICES.map((x, i) => (
              <li key={x.tab}>
                <button onMouseEnter={() => setSvc(i)} onClick={() => setSvc(i)} aria-current={i === svc}
                  className={`flex w-full items-center gap-3 rounded-xl border px-4 py-4 text-left text-[20px] font-medium leading-[1.3] transition-all ${i === svc ? "border-ink bg-lilac shadow-[3px_3px_0_#191919]" : "border-transparent text-ink-3 hover:text-ink"}`}>
                  <span className={`h-8 w-1 shrink-0 rounded-full ${i === svc ? "bg-blue" : "bg-line"}`} />
                  {x.tab}
                </button>
              </li>
            ))}
          </ul>
          <div className="card-pop grid grid-cols-[1fr_1fr]">
            <div className="relative min-h-[460px] overflow-hidden bg-mist">
              <AnimatePresence mode="wait">
                <motion.div key={svc} className="absolute inset-0" initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
                  <Media m={S.media} />
                </motion.div>
              </AnimatePresence>
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={svc} className="flex flex-col p-8" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                <h3 className="text-[24px] font-medium leading-[1.35] text-ink">{S.title}</h3>
                <p className="mt-4 text-[16px] leading-[1.6] text-ink-3">{S.body}</p>
                <p className="mt-3 text-[16px] leading-[1.6] text-ink-3">{S.hint}</p>
                <div className="mt-auto grid gap-3 pt-8">
                  <Link href={S.cta.href} className="btn btn-primary btn-lg w-full">{S.cta.label}</Link>
                  <Link href={S.more.href} className="btn btn-line btn-lg w-full">{S.more.label}</Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Phone: stacked cards */}
        <div className="mt-6 grid gap-6 lg:hidden">
          {SERVICES.map((x) => (
            <Reveal key={x.tab}>
              <div className="card-pop">
                <div className="aspect-[4/3] overflow-hidden border-b border-ink bg-mist"><Media m={x.media} /></div>
                <div className="p-4">
                  <h3 className="text-[22px] font-medium leading-[1.35]">{x.title}</h3>
                  <p className="mt-3 text-[15px] leading-[1.6] text-ink-3">{x.body}</p>
                  <div className="mt-5 grid gap-3">
                    <Link href={x.cta.href} className="btn btn-primary btn-lg w-full">{x.cta.label}</Link>
                    <Link href={x.more.href} className="btn btn-line btn-lg w-full">{x.more.label}</Link>
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      </div>
      {/* ---------- How your order is made ---------- */}
      <section className="bg-lilac-band relative overflow-hidden"><div className="glow glow-m -right-20 top-0 h-80 w-80" aria-hidden />
        <div className="mx-auto max-w-[1440px] px-4 py-12 lg:px-8 lg:py-20">
          <Reveal><h2 className="sec-title">How your order is made</h2></Reveal>
          <p className="mt-3 max-w-[56ch] text-[15px] text-ink-3 lg:text-[16px]">Every order moves through these stages in our factory. You see the same stages on your order page as it happens.</p>
          <div className="no-scrollbar -mx-4 mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
            {STAGES.map((x, i) => (
              <Reveal key={x.key} delay={i * 60} className="w-[72%] shrink-0 snap-start sm:w-[42%] lg:w-auto">
                <div className="card-pop h-full">
                  <div className="relative aspect-[4/5] overflow-hidden border-b border-ink bg-white">
                    {x.media.type === "video"
                      ? <LazyVideo src={x.media.src} poster={x.media.poster} className="h-full w-full object-cover" />
                      : <img src={x.media.src} alt={x.title} loading="lazy" className="h-full w-full object-cover" />}
                    <span className="absolute left-3 top-3 grid h-8 w-8 place-items-center rounded-full border border-ink bg-white text-[14px] font-semibold tabular">{i + 1}</span>
                  </div>
                  <div className="p-4">
                    <div className="text-[16px] font-medium leading-snug">{x.title}</div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">{x.body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <div className="relative overflow-hidden bg-dots pb-4">
      <div className="glow glow-v -left-32 top-1/3 h-96 w-96" aria-hidden />
      {/* ---------- Work for real clients ---------- */}
      <section className="mx-auto max-w-[1440px] px-4 pt-14 lg:px-8 lg:pt-24">
        <Reveal><h2 className="sec-title">Trusted by bakeries & food brands</h2></Reveal>
        <div className="mt-6 grid items-start gap-4 lg:mt-8 lg:grid-cols-[1.25fr_1fr] lg:gap-6">
          <Reveal>
            <div className="card-pop h-full">
              <div className="aspect-[16/10] overflow-hidden border-b border-ink bg-ink">
                <LazyVideo src="/media/v/hero-reel.mp4" poster="/media/v/hero-reel.jpg" className="h-full w-full object-cover" />
              </div>
              <div className="flex items-center justify-between gap-4 p-4 lg:p-6">
                <div>
                  <div className="text-[18px] font-medium lg:text-[22px]">Eleven years on the press floor</div>
                  <div className="mt-0.5 text-[14px] text-ink-3">Live footage from the VBrand factory in Kenya</div>
                </div>
                <Link href="/studio" className="arrow-box" aria-label="Start a design"><ArrowRight className="h-[18px] w-[18px]" /></Link>
              </div>
            </div>
          </Reveal>
          <div className="grid grid-cols-2 gap-4 lg:gap-6">
            {WORK.map((w, i) => (
              <Reveal key={w.name} delay={i * 70}>
                <figure className="card-pop">
                  <img src={w.src} alt={w.name} loading="lazy" className="aspect-square w-full border-b border-ink object-cover" />
                  <figcaption className="px-3 py-2.5 lg:px-4 lg:py-3">
                    <div className="truncate text-[14px] font-medium lg:text-[16px]">{w.name}</div>
                    <div className="truncate text-[12px] text-ink-3 lg:text-[13px]">{w.note}</div>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
        <Reveal className="mt-6 lg:mt-8">
          <div className="card-pop">
            <img src="/media/img/retail-shelf.webp" alt="Bread in VBrand printed bags on a supermarket shelf" loading="lazy" className="aspect-[16/9] w-full object-cover lg:aspect-[16/5]" />
          </div>
        </Reveal>
      </section>

      </div>
      {/* ---------- Closing call to action ---------- */}
      <section className="bg-hero relative overflow-hidden"><div className="glow glow-c left-[10%] top-1/3 h-64 w-64" aria-hidden /><div className="glow glow-m right-[10%] top-1/4 h-64 w-64" aria-hidden />
        <div className="grid-floor" aria-hidden />
        <div className="relative mx-auto max-w-[1100px] px-4 py-16 lg:px-8 lg:py-24">
          <div className="flex justify-between gap-6 text-[26px] font-medium uppercase leading-[1.15] tracking-[-0.02em] text-ink sm:text-[48px] lg:text-[76px]">
            <span>Start<br />your<br />packaging</span>
            <span className="text-right">journey<br />at<br /><span className="text-blue">VBrand!</span></span>
          </div>
          <div className="mt-10 flex justify-center lg:mt-14">
            <Link href="/studio" className="btn btn-pop">Start a design <ArrowRight className="h-5 w-5 text-blue" /></Link>
          </div>
        </div>
      </section>
    </div>
  );
}
