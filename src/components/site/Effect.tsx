"use client";
import { useEffect, useState } from "react";
import { MoveHorizontal } from "lucide-react";
import { supabase } from "@/lib/supabase";

export type EffectItem = { id: string; title: string; business: string | null; note: string | null; before_url: string; after_url: string; active: boolean; sort: number; created_at: string };
export function useEffects(limit = 60) {
  const [l, setL] = useState<EffectItem[] | null>(null), [failed, setFailed] = useState(false);
  const load = () => { setFailed(false); supabase.from("vb_effects").select("*").eq("active", true).order("sort").order("created_at", { ascending: false }).limit(limit).then(({ data, error }) => (error ? setFailed(true) : setL(data as EffectItem[]))); };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { list: l, failed, load };
}

/** Two pictures on top of each other. Drag, tap or use the arrow keys to move the line between them. */
export function Compare({ before, after, title }: { before: string; after: string; title: string }) {
  const [x, setX] = useState(50), tag = "pointer-events-none absolute top-3 rounded-[8px] px-3 py-1 text-[14px] font-bold";
  return (
    <div className="relative aspect-[4/3] w-full select-none overflow-hidden bg-[#dfe7fa]">
      <img src={after} alt={`${title}, after`} loading="lazy" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
      <img src={before} alt={`${title}, before`} loading="lazy" draggable={false} className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }} />
      <span className={`${tag} left-3 bg-white text-[#0b1d45] transition-opacity ${x < 22 ? "opacity-0" : ""}`}>Before</span><span className={`${tag} right-3 bg-[#fec300] text-[#0b1d45] transition-opacity ${x > 78 ? "opacity-0" : ""}`}>After</span>
      <input type="range" min={0} max={100} value={x} onChange={(e) => setX(Number(e.target.value))} aria-label={`Slide between before and after: ${title}`} className="peer absolute inset-0 z-10 h-full w-full cursor-ew-resize touch-pan-y opacity-0" />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 w-[4px] -translate-x-1/2 bg-[#fec300] peer-focus-visible:outline peer-focus-visible:outline-4 peer-focus-visible:outline-[#1d4fc4]" style={{ left: `${x}%` }}><span className="absolute left-1/2 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#fec300] text-[#0b1d45] shadow-[0_6px_18px_-4px_rgba(0,0,0,.5)]"><MoveHorizontal className="h-6 w-6" strokeWidth={2.4} /></span></span>
    </div>
  );
}
export const EffectCard = ({ e }: { e: EffectItem }) => (
  <article className="overflow-hidden rounded-[16px] bg-white ring-1 ring-[#dbe3f6] shadow-[0_14px_34px_-24px_rgba(1,32,86,.5)]"><Compare before={e.before_url} after={e.after_url} title={e.title} />
    <div className="p-4 sm:p-5"><h3 className="text-[20px] font-bold leading-tight text-[#0b1d45]">{e.title}</h3>{e.business && <p className="mt-0.5 text-[16px] font-semibold text-[#1d4fc4]">{e.business}</p>}{e.note && <p className="mt-1.5 text-[16px] leading-snug text-[#33415f]">{e.note}</p>}</div></article>
);
