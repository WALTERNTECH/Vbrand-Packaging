"use client";
import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion, useInView, useScroll, useTransform } from "framer-motion";
import { ArrowRight, Cake, Coffee, Cylinder, Factory, MapPinned, PaintRoller, Pause, PenTool, Play, Printer, ShieldCheck, ShoppingCart, Sprout, Star, Truck } from "lucide-react";
import { Btn, ContactBand, SiteFooter, SiteHeader, WaIcon, waUrl } from "@/components/site/SiteChrome";
import StandOut from "@/components/site/StandOut";
import { Gear } from "@/components/admin/icons";
import ReviewsSection, { RatingBubble, ReviewModal } from "@/components/site/Reviews";
import { EffectCard, useEffects } from "@/components/site/Effect";
import { LANDING_PRODUCTS, PROCESS, type LandingItem } from "@/lib/landing";

const PRINTING = [{ name: ["Screen", "Printing"], icon: PaintRoller }, { name: ["Flexographic", "Printing"], icon: Cylinder }, { name: ["Digital", "Printing"], icon: Printer }];
const INDUSTRIES = [{ name: ["Bakeries"], icon: Cake }, { name: ["Food &", "Beverages"], icon: Coffee }, { name: ["Retail"], icon: ShoppingCart }, { name: ["Manufacturing"], icon: Factory }, { name: ["Agriculture"], icon: Sprout }];
// The client's wording, 31 Dec 2026.
const PROMISES = [
  { icon: ShieldCheck, title: "Over 10 Years of Expertise", text: "Helping brands make lasting impressions." },
  { icon: PenTool, title: "FREE Professional Design", text: "With every confirmed packaging order." },
  { icon: Truck, title: "FREE Delivery within Nairobi", text: "Your packaging delivered at no extra cost." },
  { icon: MapPinned, title: "Countrywide Delivery Facilitation", text: "You focus on growing your brand, we take care of the packaging." },
];

const Target = ({ className }: { className: string }) => <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" aria-hidden><path d="M17.700 9.300A8.300 8.300 0 1 1 14.700 6.300" strokeWidth={2.500} /><path d="M13.600 11.500A4 4 0 1 1 12.500 10.400" strokeWidth={2.200} /><path d="M10 14 18.500 5.500" strokeWidth={2} strokeLinecap="round" /><path d="M17 7V3.800L19.900 1v3.100H23L20.200 7z" fill="currentColor" stroke="none" /></svg>;
const pile = (x: number, y: number, n: number) => Array.from({ length: n }, (_, i) => `M${x} ${y + 3.300 + i * 3.300}c0 1.350 2.350 2.300 5.300 2.300s5.300-.95 5.300-2.300v2.100c0 1.350-2.350 2.300-5.300 2.300s-5.300-.95-5.300-2.300z`).join("") + `M${x} ${y + 1.300}a5.300 2.200 0 1 0 10.600 0a5.300 2.200 0 1 0-10.600 0v1.100c0 1.350 2.350 2.300 5.300 2.300s5.300-.95 5.300-2.300v-1.100z`;
const CoinPiles = ({ className }: { className: string }) => <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden><path d={pile(12.800, 3, 4)} /><path d={pile(0.600, 6.600, 3)} /></svg>;
const POINTS = [{ icon: Target, text: ["Grab your", "customers’ attention"] }, { icon: Gear, text: ["Keep your", "production moving"] }, { icon: CoinPiles, text: ["Get more value", "from your", "packaging budget"] }];
const PILL = "group inline-flex h-[46px] items-center justify-center gap-3 whitespace-nowrap rounded-full px-5 text-[16.5px] font-semibold transition duration-200 hover:-translate-y-0.5 active:translate-y-0 sm:h-[56px] sm:text-[20px] lg:h-[42px] lg:text-[16px] xl:h-[44px] xl:text-[17.5px] 2xl:h-[48px]";

const up = { initial: { opacity: 0, y: 22 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" }, transition: { duration: 0.55, ease: [0.2, 0.8, 0.2, 1] } } as const;

function Title({ children, sub, light }: { children: React.ReactNode; sub: string; light?: boolean }) {
  return (
    <div className="border-l-[5px] border-[#fec300] pl-4">
      <h2 className={`text-[28px] font-bold leading-[1.05] lg:text-[30px] ${light ? "text-white" : "text-[#0b1d45]"}`}>{children}</h2>
      <p className={`mt-2 text-[15px] leading-snug lg:text-[16px] ${light ? "text-white/80" : "text-[#1f2d4f]"}`}>{sub}</p>
    </div>
  );
}

function Card({ p }: { p: LandingItem }) {
  return (
    <Link href={p.href} className="group relative block overflow-hidden rounded-[12px] bg-white shadow-[0_6px_18px_-8px_rgba(1,32,86,.35)] ring-1 ring-[#dfe6f5] transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_20px_36px_-14px_rgba(1,32,86,.55)]">
      <div className="relative aspect-[191/136] overflow-hidden bg-white">
        {p.video
          ? <video src={p.video} poster={p.img} autoPlay muted loop playsInline className="h-full w-full object-cover" />
          : <img src={p.img} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />}
        <span className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/60 to-transparent opacity-0 transition-all duration-700 group-hover:left-[120%] group-hover:opacity-100" />
      </div>
      <div className="flex h-[38px] items-center justify-center gap-1.5 whitespace-nowrap bg-[#0d2a66] px-1 text-[14px] font-semibold text-white transition-colors duration-300 group-hover:bg-[#fec300] group-hover:text-[#0b1d45] sm:text-[15.5px]">
        {p.name}<ArrowRight className="h-0 w-0 opacity-0 transition-all duration-300 group-hover:h-4 group-hover:w-4 group-hover:opacity-100" />
      </div>
    </Link>
  );
}

function ProcessWall() {
  const [i, setI] = useState(() => Math.max(0, PROCESS.findIndex((p) => p.title === "Inside VBrand")));
  const [playing, setPlaying] = useState(true);
  const v = useRef<HTMLVideoElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap, { amount: 0.35 });
  const near = useInView(wrap, { margin: "900px 0px", once: true });
  useEffect(() => { const el = v.current; if (!el) return; if (inView && playing) el.play().catch(() => {}); else el.pause(); }, [inView, playing, i]);
  const cur = PROCESS[i];
  return (
    <section id="process" className="relative scroll-mt-24 overflow-hidden bg-[#012056] text-white">
      <div className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-[#1d4fc4]/35 blur-3xl" />
      <div className="relative mx-auto max-w-[1536px] px-4 py-12 lg:px-10 lg:py-16" ref={wrap}>
        <motion.div {...up} className="flex flex-wrap items-end justify-between gap-4">
          <Title light sub="Watch your packaging come to life.">From Design to Delivery</Title>
          <Btn href="/shop">Order Now</Btn>
        </motion.div>
        <div className="mt-8 grid items-start gap-4 lg:grid-cols-[1fr_340px] lg:gap-6">
          <motion.div {...up} className="relative overflow-hidden rounded-[20px] bg-black shadow-[0_30px_60px_-30px_rgba(0,0,0,.8)] ring-1 ring-white/10">
            <video key={cur.video} ref={v} src={cur.video} poster={cur.poster} muted loop playsInline autoPlay={inView} preload={near ? "auto" : "none"} className="block aspect-[3/2] w-full object-cover lg:aspect-[16/10]" />
            <div className="flex items-center gap-3 bg-[#0a1f4d] px-4 py-3 lg:px-6 lg:py-4">
              <button onClick={() => setPlaying(!playing)} className="grid h-12 w-12 place-items-center rounded-full bg-[#fec300] text-[#0b1d45] transition hover:scale-110" aria-label={playing ? "Pause video" : "Play video"}>{playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}</button>
              <div><div className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#fec300]">Step {String(i + 1).padStart(2, "0")}</div><div className="text-[20px] font-bold lg:text-[26px]">{cur.title}</div></div>
            </div>
          </motion.div>
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
            {PROCESS.map((s, k) => (
              <button key={s.title} onClick={() => { setI(k); setPlaying(true); }}
                className={`group flex w-[210px] shrink-0 items-center gap-3 rounded-[14px] p-2.5 text-left transition lg:w-auto ${k === i ? "bg-white text-[#0b1d45]" : "bg-white/5 text-white hover:bg-white/10"}`}>
                <span className="relative h-14 w-20 shrink-0 overflow-hidden rounded-[10px]"><img src={s.poster} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />{k === i && <span className="absolute inset-0 grid place-items-center bg-black/30"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#fec300]" /></span>}</span>
                <span><span className={`block text-[12px] font-bold ${k === i ? "text-[#1d4fc4]" : "text-[#fec300]"}`}>{String(k + 1).padStart(2, "0")}</span><span className="block text-[15px] font-semibold leading-tight">{s.title}</span></span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The newest before and after pictures. Nothing shows here until staff add the first one. */
function EffectStrip() {
  const { list } = useEffects(3);
  if (!list?.length) return null;
  return <section className="bg-white"><div className="mx-auto max-w-[1536px] px-4 py-10 lg:px-10 lg:py-14"><div className="flex flex-wrap items-end justify-between gap-4"><Title sub="Slide each picture to see the difference.">The VBrand Effect</Title><Btn href="/effect" size="sm">See more</Btn></div><div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{list.map((e) => <EffectCard key={e.id} e={e} />)}</div></div></section>;
}

function Home() {
  const params = useSearchParams();
  const [review, setReview] = useState(false);
  useEffect(() => { if (params.get("review")) setReview(true); }, [params]);
  // on a computer the review box waits for the first scroll, so it does not cover the offers
  const [moved, setMoved] = useState(false);
  useEffect(() => { const f = () => setMoved(window.scrollY > 90); f(); window.addEventListener("scroll", f, { passive: true }); return () => window.removeEventListener("scroll", f); }, []);
  const hero = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], [0, 60]);
  const imgScale = useTransform(scrollYProgress, [0, 1], [1, 1.08]);

  return (
    <div className="min-h-dvh overflow-x-hidden bg-white font-sans text-[#0b1d45]">
      <SiteHeader />

      {/* Hero */}
      <section ref={hero} className="relative overflow-hidden bg-[#00235d] lg:bg-[radial-gradient(45%_75%_at_20%_38%,#014f9f,#01387e_50%,#00235d)]">
        <svg className="absolute left-0 top-0 z-[1] hidden h-[42px] w-[330px] lg:block" viewBox="0 0 330 42" preserveAspectRatio="none" aria-hidden><path d="M0 0h330c-40 0-70 30-170 36C90 40 40 42 0 42z" fill="#fff" /></svg>
        <div className="relative mx-auto max-w-[1536px] lg:h-[418px] xl:h-[452px] 2xl:h-[496px]">
          <motion.div style={{ y: imgY, scale: imgScale }} initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1 }} transition={{ duration: 0.9 }}
            className="overflow-hidden max-lg:aspect-[2.2/1] lg:absolute lg:inset-y-0 lg:right-0 lg:w-[61%] lg:[mask-image:linear-gradient(90deg,transparent,#000_4%)] min-[1600px]:[mask-image:linear-gradient(90deg,transparent,#000_4%,#000_96%,transparent)]">
            <div className="relative h-full w-full">
              <img src="/media/mock/hero-full-range.webp" srcSet="/media/mock/hero-full-range-m.webp 960w, /media/mock/hero-full-range.webp 1920w" sizes="(min-width:1024px) 61vw, 100vw" fetchPriority="high" alt="The VBrand range: polysacks, garbage bags, shrink sleeves, bread bags, laminates, labels, boxes, tags and freezer bags" className="absolute inset-0 h-full w-full object-cover object-[42%_60%]" />
              <div aria-hidden className="hero-air pointer-events-none absolute inset-0 overflow-hidden">{[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <span key={k} />)}</div>
              <div aria-hidden className="hero-sheen pointer-events-none absolute inset-0" />
            </div>
          </motion.div>
          <div className="relative z-[2] flex flex-col items-center px-3 pb-5 pt-3 text-white max-lg:bg-[radial-gradient(75%_60%_at_50%_30%,#014f9f,#01387e_55%,#00235d)] sm:pb-9 sm:pt-6 lg:absolute lg:inset-y-0 lg:left-0 lg:w-[39.5%] lg:justify-center lg:pb-0 lg:pl-6 lg:pr-0 lg:pt-5 2xl:pl-10">
            <h1 className="w-[74%] max-w-[470px] lg:w-[88%] lg:max-w-[285px] xl:max-w-[345px] 2xl:max-w-[385px]"><StandOut className="w-full" /></h1>
            <motion.ul initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.1, delayChildren: 0.45 } } }} className="mt-3 grid w-full max-w-[560px] grid-cols-[1.14fr_1fr_1fr] divide-x divide-white/35 sm:mt-5 lg:mt-2.5">
              {POINTS.map(({ icon: I, text }) => (
                <motion.li key={text[0]} variants={{ h: { opacity: 0, y: 10 }, s: { opacity: 1, y: 0 } }} className="flex flex-col items-center px-1 text-center text-[10.6px] font-semibold leading-[1.25] min-[350px]:text-[12px] min-[400px]:text-[13.2px] sm:text-[17px] lg:text-[12.5px] xl:text-[14px] 2xl:text-[15.5px]">
                  <I className="mb-1.5 h-7 w-7 text-[#fec300] sm:h-10 sm:w-10 lg:h-8 lg:w-8 2xl:h-9 2xl:w-9" />{text.map((t, i) => <span key={t} className={`block whitespace-nowrap ${text.length === 3 && i === 1 ? "font-normal" : ""}`}>{t}{" "}</span>)}
                </motion.li>
              ))}
            </motion.ul>
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="mt-4 grid w-[72%] min-w-[262px] max-w-[400px] gap-2.5 sm:mt-6 lg:mt-3.5 lg:max-w-[275px] lg:gap-2 xl:max-w-[325px]">
              <Link href="/quote" className={`${PILL} bg-[#fec300] text-[#0b1d45] hover:bg-[#ffcf2e] hover:shadow-[0_14px_28px_-12px_rgba(254,195,0,.9)]`}>Get my packaging quote <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1 sm:h-6 sm:w-6" strokeWidth={2.6} /></Link>
              <a href={waUrl("Hello VBrand, I'd like to talk to a packaging expert.")} target="_blank" rel="noreferrer" className={`${PILL} text-[#fec300] ring-2 ring-inset ring-[#fec300] hover:bg-[#fec300] hover:text-[#0b1d45]`}><WaIcon className="h-6 w-6 sm:h-7 sm:w-7" /> Talk to a packaging expert</a>
            </motion.div>
          </div>
        </div>
      </section>

      {/* What every customer gets */}
      <section aria-label="Why choose VBrand" className="bg-[#012056] text-white">
        <ul className="mx-auto grid max-w-[1536px] grid-cols-4 px-1 pt-2 sm:px-4 sm:py-4 lg:px-6 lg:py-6">
          {PROMISES.map(({ icon: I, title, text }, i) => (
            <motion.li key={title} {...up} transition={{ ...up.transition, delay: i * 0.08 }} className={`flex flex-col items-center px-1 py-1 text-center sm:px-3 lg:flex-row lg:items-start lg:gap-3.5 lg:px-5 lg:text-left ${i ? "border-l border-white/20" : ""}`}>
              <span className="grid shrink-0 place-items-center text-[#fec300] sm:h-11 sm:w-11 sm:rounded-[12px] sm:bg-[#fec300] sm:text-[#012056] lg:h-12 lg:w-12"><I className="h-[22px] w-[22px] sm:h-6 sm:w-6 lg:h-7 lg:w-7" strokeWidth={2} /></span>
              <span><b className="mt-1 block text-[11px] font-bold leading-[1.15] text-[#fec300] [text-wrap:balance] min-[390px]:text-[12px] sm:mt-2 sm:text-[17px] lg:mt-0 lg:text-[18px] xl:text-[20px]">{title}</b><span className="mt-1 hidden text-[14px] leading-snug text-white/90 [text-wrap:pretty] sm:block lg:text-[14.5px] xl:text-[15.5px]">{text}</span></span>
            </motion.li>
          ))}
        </ul>
        <p className="px-3 pb-2.5 pt-1.5 text-center text-[12px] font-medium leading-snug text-white [text-wrap:balance] min-[390px]:text-[13px] sm:hidden">{PROMISES[3].text}</p>
      </section>

      {/* Our Products */}
      <section id="products" className="scroll-mt-24 bg-[#e8eefe]">
        <div className="mx-auto grid max-w-[1536px] items-center gap-3 px-4 py-4 sm:gap-6 sm:py-9 lg:grid-cols-[230px_1fr] lg:px-10 lg:py-10">
          <motion.div {...up} className="max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-3">
            <div className="border-l-[5px] border-[#fec300] pl-3 lg:pl-4">
              <h2 className="whitespace-nowrap text-[22px] font-bold leading-[1.05] text-[#0b1d45] sm:text-[28px] lg:whitespace-normal lg:text-[30px]">Our<br className="max-lg:hidden" /> Products</h2>
              <p className="mt-2 hidden text-[15px] leading-snug text-[#1f2d4f] sm:block lg:text-[16px]">A complete range of packaging solutions for every need.</p>
            </div>
            <div className="lg:mt-5"><Btn href="/shop" dark size="sm"><span className="sm:hidden">Explore</span><span className="hidden sm:inline">Explore Our Products</span></Btn></div>
          </motion.div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
            {LANDING_PRODUCTS.map((p, i) => <motion.div key={p.name} {...up} transition={{ ...up.transition, delay: i * 0.06 }}><Card p={p} /></motion.div>)}
          </div>
        </div>
      </section>

      <EffectStrip />
      <ProcessWall />

      {/* Printing capabilities + industries */}
      <section id="capabilities" className="scroll-mt-24 bg-[#f3f6fe]">
        <div className="mx-auto grid max-w-[1536px] gap-10 px-4 py-10 lg:px-10 xl:grid-cols-[1fr_auto_1.08fr] xl:gap-7">
          <div className="grid gap-6 md:grid-cols-[250px_1fr] md:items-center">
            <motion.div {...up}>
              <Title sub="State-of-the-art printing for vibrant and durable packaging.">Our Printing Capabilities</Title>
              <div className="mt-4"><Btn href="/shop" size="sm">Learn More</Btn></div>
            </motion.div>
            <div className="grid grid-cols-3 divide-x divide-[#c9d3ea]">
              {PRINTING.map(({ name, icon: Icon }, i) => (
                <motion.div key={name[0]} {...up} transition={{ ...up.transition, delay: i * 0.1 }} className="group flex flex-col items-center px-2 text-center">
                  <span className="grid h-[66px] w-[66px] place-items-center rounded-full bg-[#001e50] text-white shadow-[0_12px_24px_-12px_rgba(1,32,86,.8)] transition duration-300 group-hover:-translate-y-1 group-hover:bg-[#fec300] group-hover:text-[#0b1d45] lg:h-[76px] lg:w-[76px]"><Icon className="h-8 w-8 lg:h-9 lg:w-9" /></span>
                  <span className="mt-3 text-[15px] font-semibold leading-tight lg:text-[18px]">{name[0]}<br />{name[1]}</span>
                </motion.div>
              ))}
            </div>
          </div>
          <div className="hidden w-px bg-[#c9d3ea] xl:block" />
          <div id="industries" className="grid scroll-mt-24 gap-6 md:grid-cols-[250px_1fr] md:items-center">
            <motion.div {...up}>
              <Title sub="Trusted by businesses across various sectors.">Industries We Serve</Title>
              <div className="mt-4"><Btn href="/#contact" size="sm">Partner With Us</Btn></div>
            </motion.div>
            <div className="grid grid-cols-5 divide-x divide-[#c9d3ea]">
              {INDUSTRIES.map(({ name, icon: Icon }, i) => (
                <motion.div key={name[0]} {...up} transition={{ ...up.transition, delay: i * 0.08 }} className="group flex flex-col items-center px-1 text-center">
                  <span className="grid h-12 w-12 place-items-center rounded-[14px] transition duration-300 group-hover:-translate-y-1 group-hover:bg-white group-hover:shadow-[0_10px_20px_-10px_rgba(1,32,86,.5)] lg:h-14 lg:w-14"><Icon className="h-9 w-9 text-[#012056] lg:h-10 lg:w-10" strokeWidth={1.8} /></span>
                  <span className="mt-2 text-[11px] font-medium leading-tight tracking-[-0.01em] sm:text-[14px] xl:text-[13.5px] 2xl:text-[14.5px]">{name.map((n, j) => <span key={j} className="block">{n}</span>)}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <ReviewsSection onWrite={() => setReview(true)} />
      <ContactBand />
      <SiteFooter />

      <div className={`fixed bottom-4 left-3 z-40 flex flex-col items-start gap-2 transition duration-300 lg:bottom-8 lg:left-8 ${moved ? "" : "lg:invisible lg:translate-y-4 lg:opacity-0"}`} style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
      <RatingBubble />
      <button onClick={() => setReview(true)} className="flex h-11 items-center gap-2 rounded-full bg-[#fec300] px-4 text-[14px] font-bold text-[#0b1d45] shadow-[0_10px_26px_-8px_rgba(0,0,0,.45)] transition hover:scale-105">
        <Star className="h-[18px] w-[18px] fill-current" /> Review us
      </button>
      </div>
      <ReviewModal open={review} onClose={() => setReview(false)} />
    </div>
  );
}

export default function Page() {
  return <Suspense><Home /></Suspense>;
}
