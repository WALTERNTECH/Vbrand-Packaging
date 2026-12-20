"use client";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
    <div className="mx-auto max-w-[1280px] px-4 py-8 lg:px-8 lg:py-12">
      <h1 className="display-md text-[34px] lg:text-[48px]">Products</h1>
      <p className="mt-2 max-w-[52ch] text-[16px] text-ink-3">Prices are per piece (or per kg for roll film) and drop as your quantity grows. Pick one to see your total.</p>

      <div className="no-scrollbar -mx-4 mt-7 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
        {cats.map((c) => (
          <button key={c} onClick={() => setCat(c)} className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-semibold transition ${c === cat ? "bg-ink text-white" : "bg-mist text-ink-2 hover:bg-line"}`}>
            {c}
          </button>
        ))}
      </div>

      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:gap-x-6">
        {list.map((p) => {
          const from = Math.min(...[p.unit_price, ...p.sizes.map((x) => Number(x.unit_price ?? p.unit_price))]);
          return (
            <button key={p.slug} onClick={() => setOpen(p.slug)} className="group text-left">
              <div className="relative aspect-square overflow-hidden rounded-[18px] bg-mist lg:aspect-[5/4]">
                {p.image_url && <img src={p.image_url} alt={p.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />}
                {p.featured && <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-ink">Popular</span>}
              </div>
              <div className="mt-3 text-[15px] font-bold leading-snug lg:text-[17px]">{p.name}</div>
              <div className="mt-0.5 line-clamp-2 text-[13px] text-ink-3 lg:text-sm">{p.tagline}</div>
              <div className="mt-2 text-sm"><b className="tabular">From {money(from, settings.currency)}</b> <span className="text-ink-3">/ {p.unit_label} · min {num(p.min_qty)}</span></div>
            </button>
          );
        })}
      </div>

      <ProductSheet product={open} onClose={() => setOpen(null)} />
    </div>
  );
}

export default function ShopPage() {
  return <Suspense><Shop /></Suspense>;
}
