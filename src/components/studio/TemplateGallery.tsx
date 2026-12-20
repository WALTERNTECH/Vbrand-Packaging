"use client";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { StaticCanvas } from "fabric";
import { defaultBrand, TEMPLATES } from "@/lib/templates";
import type { Mockup, Product } from "@/lib/types";

const KIND: Record<string, string> = { bag: "Bags", pouch: "Pouches", label: "Labels", roll: "Roll film", box: "Boxes", cup: "Cups" };

/** Every template drawn as a real thumbnail, plus a blank canvas. Picking one tells the studio which product + template to open. */
export default function TemplateGallery({ products, onPick, business }: { products: Product[]; onPick: (p: Product, template: string) => void; business?: string | null }) {
  const [filter, setFilter] = useState<Mockup | "all">("all");
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const forMockup = (m: Mockup) => products.find((p) => p.mockup === m);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!document.getElementById("vb-archivo")) {
        await new Promise<void>((res) => {
          const l = document.createElement("link");
          l.id = "vb-archivo"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Archivo:wght@400..900&family=Playfair+Display:wght@900&display=swap";
          l.onload = () => res(); l.onerror = () => res();
          document.head.appendChild(l);
          setTimeout(res, 6000);
        });
      }
      try { await Promise.all(["500", "700", "800", "900"].map((w) => document.fonts?.load(`${w} 40px "Archivo"`))); } catch { /* fallback font */ }
      const render = async () => { for (const t of TEMPLATES) {
        if (!alive) return;
        const p = forMockup(t.mockups[0]) || products[0];
        if (!p) continue;
        const W = p.canvas_w, H = p.canvas_h, z = 220 / Math.max(W, H);
        const el = document.createElement("canvas");
        const sc = new StaticCanvas(el, { width: Math.round(W * z), height: Math.round(H * z), backgroundColor: t.bg || "", enableRetinaScaling: false, renderOnAddRemove: false });
        sc.setZoom(z);
        t.build(W, H, defaultBrand(t.mockups[0], business, p.sizes[0]?.label)).forEach((o) => sc.add(o));
        sc.renderAll();
        const url = sc.toDataURL({ format: "png", multiplier: 2 });
        sc.dispose();
        if (alive) setThumbs((x) => ({ ...x, [t.id]: url }));
        await new Promise((r) => setTimeout(r, 0)); // let the page breathe between renders
      } };
      const ready = document.fonts?.check('800 40px "Archivo"');
      await render();
      // Font arrived after the first pass: draw again so thumbnails use it.
      if (!ready) document.fonts?.ready.then(() => { if (alive && document.fonts.check('800 40px "Archivo"')) render(); });
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products.length, business]);

  const kinds = Array.from(new Set(TEMPLATES.flatMap((t) => t.mockups))).filter((m) => forMockup(m));
  const list = TEMPLATES.filter((t) => (filter === "all" ? true : t.mockups.includes(filter)) && t.mockups.some((m) => forMockup(m)));
  const blankFor = filter === "all" ? products[0] : forMockup(filter);

  return (
    <div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
        {(["all", ...kinds] as const).map((k) => (
          <button key={k} onClick={() => setFilter(k)} className={`shrink-0 rounded-lg border px-3.5 py-2 text-[14px] transition ${filter === k ? "border-ink bg-ink text-white" : "border-[#c9c6d1] bg-white hover:border-ink"}`}>
            {k === "all" ? "All templates" : KIND[k] || k}
          </button>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 lg:gap-5">
        {blankFor && (
          <motion.button layout onClick={() => onPick(blankFor, "blank")} className="group text-left" whileHover={{ y: -4 }}>
            <div className="grid aspect-[3/4] place-items-center rounded-[16px] border-2 border-dashed border-[#c9c6d1] bg-white transition group-hover:border-blue group-hover:bg-blue-soft">
              <span className="grid justify-items-center gap-2 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-blue text-white transition group-hover:rotate-90"><Plus className="h-6 w-6" /></span>
                <span className="text-[14px] font-medium">Blank canvas</span>
                <span className="px-4 text-[12px] text-ink-3">Start from nothing</span>
              </span>
            </div>
            <div className="mt-2 text-[14px] font-medium">From scratch</div>
            <div className="text-[12px] text-ink-3">{blankFor.name}</div>
          </motion.button>
        )}
        {list.map((t, i) => {
          const p = forMockup(filter === "all" ? t.mockups[0] : filter)!;
          return (
            <motion.button layout key={t.id} onClick={() => onPick(p, t.id)} className="group text-left"
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }} whileHover={{ y: -4 }}>
              <div className={`relative grid aspect-[3/4] place-items-center overflow-hidden rounded-[16px] border border-ink p-3 shadow-[3px_3px_0_#191919] transition group-hover:shadow-[5px_5px_0_#731eff] ${t.bg ? "bg-mist" : "checker"}`}>
                {thumbs[t.id] ? <img src={thumbs[t.id]} alt={`${t.name} template`} className="max-h-full max-w-full rounded shadow-[0_10px_24px_-10px_rgba(0,0,0,.4)] transition-transform duration-500 group-hover:scale-[1.04]" /> : <div className="skel h-full w-full rounded" />}
                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 translate-y-3 rounded-full bg-ink px-3 py-1 text-[12px] text-white opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">Customise</span>
              </div>
              <div className="mt-2 text-[14px] font-medium">{t.name}</div>
              <div className="text-[12px] text-ink-3">{t.mockups.map((m) => KIND[m]).join(" · ")}</div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
