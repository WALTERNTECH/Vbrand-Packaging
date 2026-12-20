"use client";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useApp } from "@/lib/store";
import { money, num } from "@/lib/format";
import ProductSheet from "@/components/ProductSheet";

function Shop() {
  const products = useApp((s) => s.products);
  const settings = useApp((s) => s.settings);
  const params = useSearchParams();
  const router = useRouter();
  const [cat, setCat] = useState("All");
  const cats = useMemo(() => ["All", ...Array.from(new Set(products.map((p) => p.category)))], [products]);
  const list = cat === "All" ? products : products.filter((p) => p.category === cat);
  const open = products.find((p) => p.slug === params.get("p")) || null;

  const setOpen = (slug: string | null) => router.replace(slug ? `/shop?p=${slug}` : "/shop", { scroll: false });

  return (
    <div>
      <div className="bg-hero relative overflow-hidden">
        <div className="grid-floor" aria-hidden />
        <div className="relative mx-auto max-w-[1440px] px-4 pb-6 pt-8 lg:px-8 lg:pb-8 lg:pt-14">
          <h1 className="display text-[32px] lg:text-[46px]">Packaging <span className="text-blue">products</span></h1>
          <p className="mt-2 max-w-[56ch] text-[15px] text-ink-3 lg:text-[16px]">Prices are per piece (or per kg for roll film) and drop as your quantity grows. Pick one to see your total.</p>
          <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
            {cats.map((c) => (
              <button key={c} onClick={() => setCat(c)} className={`shrink-0 rounded-lg border px-4 py-2 text-[14px] transition ${c === cat ? "border-ink bg-ink text-white" : "border-[#c9c6d1] bg-white text-ink hover:border-ink"}`}>
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-4 lg:px-8 lg:pb-24">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
          {list.map((p) => {
            const from = Math.min(...[p.unit_price, ...p.sizes.map((x) => Number(x.unit_price ?? p.unit_price))]);
            return (
              <button key={p.slug} onClick={() => setOpen(p.slug)} className="card-pop group flex flex-col text-left">
                <div className="relative aspect-square overflow-hidden border-b border-ink bg-mist">
                  {p.image_url && <img src={p.image_url} alt={p.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]" />}
                  {p.featured && <span className="absolute left-2.5 top-2.5 rounded-md border border-ink bg-white px-2 py-0.5 text-[12px] font-medium text-ink">Popular</span>}
                </div>
                <div className="flex flex-1 flex-col p-3 lg:p-4">
                  <div className="text-[15px] font-medium leading-snug lg:text-[17px]">{p.name}</div>
                  <div className="mt-1 line-clamp-2 text-[13px] text-ink-3 lg:text-[14px]">{p.tagline}</div>
                  <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                    <div className="text-[13px] lg:text-[14px]">
                      <span className="font-semibold tabular">From {money(from, settings.currency)}</span>
                      <span className="block text-ink-3">per {p.unit_label} · min {num(p.min_qty)}</span>
                    </div>
                    <span className="arrow-box hidden sm:grid"><ArrowRight className="h-4 w-4" /></span>
                  </div>
                </div>
              </button>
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
