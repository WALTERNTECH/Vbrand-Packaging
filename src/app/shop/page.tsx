"use client";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useApp } from "@/lib/store";
import { CUSTOM_SIZE, money, num, showsPrice } from "@/lib/format";
import ProductSheet from "@/components/ProductSheet";

function Shop() {
  const products = useApp((s) => s.products);
  const settings = useApp((s) => s.settings);
  const params = useSearchParams();
  const router = useRouter();
  const [cat, setCat] = useState("All");
  const cats = useMemo(() => ["All", ...Array.from(new Set(products.map((p) => p.category)))], [products]);
  const list = cat === "All" ? products : products.filter((p) => p.category === cat);
  // a home page link still works when its product was deleted and added again under a slightly different name
  const want = params.get("p"), open = (want && (products.find((p) => p.slug === want) || (want === "garbage-bags" && products.find((p) => /gar?bage/i.test(p.name))))) || null;
  const setOpen = (slug: string | null) => router.replace(slug ? `/shop?p=${slug}` : "/shop", { scroll: false });

  return (
    <div>
      <section className="relative overflow-hidden bg-[#012056] text-white">
        <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-[#1d4fc4]/40 blur-3xl" />
        <div className="relative mx-auto max-w-[1536px] px-4 py-10 lg:px-10 lg:py-14">
          <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="text-[34px] font-bold leading-tight lg:text-[50px]">Our <span className="text-[#fec300]">Products</span></motion.h1>
          <p className="mt-2 max-w-[60ch] text-[16px] text-white/85 lg:text-[18px]">Pick a product, choose size and quantity, then order or get a custom quote.</p>
          <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
            {cats.map((c) => (
              <button key={c} onClick={() => setCat(c)} className={`shrink-0 rounded-[10px] px-4 py-2.5 text-[15px] font-semibold transition ${c === cat ? "bg-[#fec300] text-[#0b1d45]" : "bg-white/10 text-white hover:bg-white/20"}`}>{c}</button>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1536px] px-4 py-8 lg:px-10 lg:py-12">
        {cat === "All" && <img src="/media/products/full-range.webp" width={1086} height={362} alt="The full VBrand range: polysacks, garbage bags, laminates, bakery bags, labels, freezer bags, die-cut boxes and tags" className="mb-6 h-auto w-full rounded-[16px] ring-1 ring-[#dfe6f5] lg:mb-10" />}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {list.map((p, i) => {
            const prices = [...new Set((p.sizes.length ? p.sizes.filter((x) => x.label !== CUSTOM_SIZE).map((x) => Number(x.unit_price ?? p.unit_price)) : [Number(p.unit_price)]).filter((n) => n > 0))], from = showsPrice(p, settings) && prices.length ? Math.min(...prices) : 0;
            return (
              <motion.button key={p.slug} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} onClick={() => setOpen(p.slug)}
                className="group flex flex-col overflow-hidden rounded-[16px] bg-white text-left shadow-[0_8px_24px_-14px_rgba(1,32,86,.35)] ring-1 ring-[#e3e9f6] transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_22px_40px_-18px_rgba(1,32,86,.5)]">
                <div className="relative aspect-[4/3] overflow-hidden bg-white">
                  {p.image_url && <img src={p.image_url} alt={p.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.06]" />}
                  {p.featured && <span className="absolute left-2.5 top-2.5 rounded-md bg-[#fec300] px-2 py-0.5 text-[12px] font-bold text-[#0b1d45]">Popular</span>}
                </div>
                <div className="flex flex-1 flex-col p-3 lg:p-4">
                  <div className="text-[15px] font-semibold leading-snug lg:text-[17px]">{p.name}</div>
                  <div className="mt-1 line-clamp-2 text-[13px] text-[#66728f] lg:text-[14px]">{p.tagline}</div>
                  <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                    <div className="text-[13px] lg:text-[14px]"><span className="font-bold tabular">{from > 0 ? `${prices.length > 1 ? "From " : ""}${money(from, settings.currency)}` : "Get a Custom Quote"}</span><span className="block text-[#66728f]">{from > 0 ? `per ${p.unit_label}` : ""}{from > 0 && p.qty_step > 1 ? " · " : ""}{p.qty_step > 1 ? `in multiples of ${num(p.qty_step)}` : ""}</span></div>
                    <span className="hidden h-9 w-9 place-items-center rounded-[10px] bg-[#012056] text-white transition group-hover:bg-[#fec300] group-hover:text-[#0b1d45] sm:grid"><ArrowRight className="h-4 w-4" /></span>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
        <ProductSheet product={open} onClose={() => setOpen(null)} />
      </div>
    </div>
  );
}

export default function ShopPage() {
  return <Suspense><Shop /></Suspense>;
}
