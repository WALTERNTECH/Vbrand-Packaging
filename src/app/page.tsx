"use client";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Brush, FileUp, MessageCircle, PenTool, Truck } from "lucide-react";
import { useApp } from "@/lib/store";
import { money, num, STAGES, waLink } from "@/lib/format";
import { ColorBar, Proof } from "@/components/ui";
import LazyVideo from "@/components/LazyVideo";

const WORK = [
  { src: "/media/img/breadbag-flat.webp", name: "Premium toast bag", note: "Bread bag, 400g loaf" },
  { src: "/media/img/breadbag-umoja.webp", name: "Bakery wrapper", note: "Printed on clear film" },
  { src: "/media/img/label-bakery.webp", name: "Mandazi & cakes label", note: "Product label" },
  { src: "/media/img/clearbag-printed.webp", name: "Processed potatoes bag", note: "Food bag with recycling marks" },
];

export default function Home() {
  const products = useApp((s) => s.products);
  const settings = useApp((s) => s.settings);
  const [stage, setStage] = useState(2);
  const s = STAGES[stage];
  const wa = waLink(settings.whatsapp || settings.phone, "Hello V Brand, I'd like a quote for packaging.");

  return (
    <div>
      {/* ---------- Hero ---------- */}
      <section className="mx-auto grid max-w-[1280px] items-center gap-14 px-4 pb-16 pt-7 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:px-8 lg:pb-24 lg:pt-14">
        <div>
          <h1 className="display text-[42px] text-ink sm:text-[60px] lg:text-[76px]">
            Design your packaging. We print it.
          </h1>
          <p className="mt-6 max-w-[34ch] text-[17px] leading-relaxed text-ink-2 lg:text-[19px]">
            Make bread bags, pouches and labels here, see them in 3D on the real product, and send the file straight to our press.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/studio" className="btn btn-primary btn-lg btn-shine"><Brush className="h-5 w-5" /> Design my packaging</Link>
            <Link href="/studio?start=upload" className="btn btn-line btn-lg"><FileUp className="h-5 w-5" /> Upload my artwork</Link>
          </div>
          <p className="mt-5 text-sm text-ink-3">
            No designer?{" "}
            <Link href="/studio?start=service" className="font-semibold text-blue underline-offset-4 hover:underline">
              Our team designs it for {money(settings.design_service_fee, settings.currency)}
            </Link>
          </p>
        </div>

        <div className="mx-auto w-full max-w-[460px] px-4 lg:max-w-none lg:px-6">
          <Proof label="Live from the V Brand press floor">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[22px] bg-mist">
              <LazyVideo eager src="/media/v/hero-reel.mp4" poster="/media/v/hero-reel.jpg" className="h-full w-full object-cover" />
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.2, duration: 0.6 }}
                className="absolute bottom-4 left-4 right-4 flex items-center gap-3 rounded-2xl bg-white/95 p-2.5 pr-4 shadow-lg backdrop-blur"
              >
                <img src="/media/img/breadbag-loaf.webp" alt="" className="h-14 w-14 rounded-xl object-cover" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">From your screen to the shelf</div>
                  <div className="truncate text-xs text-ink-3">Printed, cut and packed in our own factory</div>
                </div>
              </motion.div>
            </div>
          </Proof>
          <ColorBar className="mt-14" />
        </div>
      </section>

      {/* ---------- Three ways to start ---------- */}
      <section className="border-y border-line bg-mist/60">
        <div className="mx-auto grid max-w-[1280px] gap-px px-4 py-2 sm:grid-cols-3 lg:px-8">
          {[
            { href: "/studio", icon: PenTool, title: "Design it yourself", body: "Templates for bread bags, pouches and labels. Add your logo, text and colours. Designing is free." },
            { href: "/studio?start=upload", icon: FileUp, title: "Upload finished artwork", body: "Already have a design? Place your PNG, JPG or SVG on the bag and order in minutes." },
            { href: "/studio?start=service", icon: Brush, title: "Let us design it", body: "Tell us what you sell and send your logo. Our designers prepare a print-ready draft for you." },
          ].map((x) => (
            <Link key={x.title} href={x.href} className="group flex gap-4 py-7 sm:flex-col sm:px-6 sm:first:pl-0">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-blue shadow-[inset_0_0_0_1.5px_var(--color-line)] transition-colors group-hover:bg-blue group-hover:text-white">
                <x.icon className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-[17px] font-bold">{x.title}</span>
                <span className="mt-1.5 block text-[15px] leading-relaxed text-ink-3">{x.body}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- Products ---------- */}
      <section className="mx-auto max-w-[1280px] px-4 py-16 lg:px-8 lg:py-24">
        <div className="flex items-end justify-between gap-6">
          <h2 className="display-md text-[30px] lg:text-[42px]">What we print</h2>
          <Link href="/shop" className="btn btn-line btn-sm">All products</Link>
        </div>
        <div className="no-scrollbar -mx-4 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:px-0">
          {products.slice(0, 6).map((p) => (
            <Link key={p.slug} href={`/shop?p=${p.slug}`} className="group w-[76%] shrink-0 snap-start sm:w-[44%] lg:w-auto">
              <div className="aspect-[5/4] overflow-hidden rounded-[20px] bg-mist">
                {p.image_url && <img src={p.image_url} alt={p.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />}
              </div>
              <div className="mt-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-[17px] font-bold">{p.name}</div>
                  <div className="mt-0.5 text-sm text-ink-3">Min. {num(p.min_qty)} {p.unit_label === "pc" ? "pcs" : p.unit_label}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-[15px] font-bold tabular">{money(Math.min(...[p.unit_price, ...p.sizes.map((x) => Number(x.unit_price ?? p.unit_price))]), settings.currency)}</div>
                  <div className="text-xs text-ink-3">per {p.unit_label}</div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- How your order is made (real sequence) ---------- */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:px-8 lg:py-24">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 className="display-md text-[30px] lg:text-[42px]">How your order is made</h2>
            <p className="mt-4 max-w-[40ch] text-[16px] leading-relaxed text-white/70">
              Every order moves through these stages in our factory. You see the same stages on your order page as it happens.
            </p>
            <div className="relative mt-8 aspect-[4/5] max-w-[420px] overflow-hidden rounded-[22px] bg-white/5">
              <AnimatePresence mode="wait">
                <motion.div key={s.key} className="absolute inset-0" initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}>
                  {s.media.type === "video" ? (
                    <LazyVideo eager src={s.media.src} poster={s.media.poster} className="h-full w-full object-cover" />
                  ) : (
                    <img src={s.media.src} alt={s.title} className="h-full w-full object-cover" />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          <ol className="divide-y divide-white/10 border-y border-white/10">
            {STAGES.map((x, i) => (
              <li key={x.key}>
                <button onClick={() => setStage(i)} onMouseEnter={() => setStage(i)} className="flex w-full items-start gap-5 py-6 text-left" aria-current={i === stage}>
                  <span className={`tabular mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold transition-colors ${i === stage ? "bg-gold text-ink" : "bg-white/10 text-white/70"}`}>{i + 1}</span>
                  <span>
                    <span className={`block text-[19px] font-bold transition-colors ${i === stage ? "text-white" : "text-white/75"}`}>{x.title}</span>
                    <AnimatePresence initial={false}>
                      {i === stage && (
                        <motion.span initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="block overflow-hidden">
                          <span className="block pt-2 text-[15px] leading-relaxed text-white/65">{x.body}</span>
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Recent work ---------- */}
      <section className="mx-auto max-w-[1280px] px-4 py-16 lg:px-8 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center lg:gap-16">
          <div>
            <h2 className="display-md text-[30px] lg:text-[42px]">Made for bakeries and food brands across Kenya</h2>
            <p className="mt-4 max-w-[42ch] text-[16px] leading-relaxed text-ink-2">
              Eleven years of printing bread bags, wrappers and pouches for businesses that want their product to be picked first.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-3">
              {WORK.map((w) => (
                <figure key={w.name} className="overflow-hidden rounded-2xl border border-line">
                  <img src={w.src} alt={w.name} loading="lazy" className="aspect-square w-full object-cover" />
                  <figcaption className="px-3 py-2.5">
                    <div className="truncate text-sm font-bold">{w.name}</div>
                    <div className="truncate text-xs text-ink-3">{w.note}</div>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
          <Proof className="mx-4 lg:mx-0">
            <img src="/media/img/retail-shelf.webp" alt="Bread in V Brand printed bags on a supermarket shelf" loading="lazy" className="aspect-[4/5] w-full rounded-[22px] object-cover lg:aspect-[5/6]" />
          </Proof>
        </div>
      </section>

      {/* ---------- Track + talk ---------- */}
      <section className="mx-auto max-w-[1280px] px-4 pb-20 lg:px-8">
        <div className="grid gap-4 md:grid-cols-2">
          <Link href="/orders" className="group flex items-center gap-5 rounded-3xl bg-blue p-6 text-white lg:p-8">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/15"><Truck className="h-6 w-6" /></span>
            <span>
              <span className="block text-xl font-bold">Track an order</span>
              <span className="mt-1 block text-[15px] text-white/75">See which stage your packaging is at and pay any balance.</span>
            </span>
          </Link>
          {wa ? (
            <a href={wa} target="_blank" rel="noreferrer" className="group flex items-center gap-5 rounded-3xl border-[1.5px] border-line p-6 lg:p-8">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-ok-soft text-ok"><MessageCircle className="h-6 w-6" /></span>
              <span>
                <span className="block text-xl font-bold">Talk to us on WhatsApp</span>
                <span className="mt-1 block text-[15px] text-ink-3">Ask about sizes, materials or bulk prices.</span>
              </span>
            </a>
          ) : (
            <Link href="/shop" className="group flex items-center gap-5 rounded-3xl border-[1.5px] border-line p-6 lg:p-8">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gold/20 text-gold-deep"><MessageCircle className="h-6 w-6" /></span>
              <span>
                <span className="block text-xl font-bold">Get a price</span>
                <span className="mt-1 block text-[15px] text-ink-3">Pick a product, size and quantity to see your total.</span>
              </span>
            </Link>
          )}
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-8 text-sm text-ink-3 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <span>{settings.business_name}. {settings.tagline}</span>
          <span className="flex flex-wrap gap-x-5 gap-y-1">
            {settings.phone && <a href={`tel:${settings.phone}`} className="hover:text-ink">{settings.phone}</a>}
            {settings.support_email && <a href={`mailto:${settings.support_email}`} className="hover:text-ink">{settings.support_email}</a>}
            {settings.tiktok && <a href={`https://www.tiktok.com/@${settings.tiktok}`} target="_blank" rel="noreferrer" className="hover:text-ink">TikTok @{settings.tiktok}</a>}
          </span>
        </div>
      </footer>
    </div>
  );
}
