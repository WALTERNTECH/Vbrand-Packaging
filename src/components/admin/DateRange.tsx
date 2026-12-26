"use client";
import { useEffect, useRef, useState } from "react";
import { CalendarDays, Check, ChevronDown } from "lucide-react";
import { dayOf, isoDay } from "@/lib/ops";
import { PRESETS, preset, spanText, type Span } from "@/lib/reports";

/** The date box: ready-made periods, or any two days. */
export default function DateRange({ value, onChange, small }: { value: Span; onChange: (s: Span) => void; small?: boolean }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false), key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", off); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", key); };
  }, [open]);
  const set = (k: keyof Span, v: string) => { if (!v) return; const d = dayOf(v), s = { ...value, [k]: d }; onChange(s.from > s.to ? { from: d, to: d } : s); };
  return (
    <div ref={box} className="relative max-sm:w-full">
      <button type="button" aria-expanded={open} aria-label={`Dates: ${spanText(value)}`} onClick={() => setOpen(!open)} className={`input flex w-full items-center gap-2 whitespace-nowrap !py-0 text-left font-semibold ring-1 ring-[#7f9fe0]/50 ${small ? "!px-2.5 !text-[14px]" : "!min-h-[44px] !text-[15px] 2xl:!text-[16.5px]"}`}><CalendarDays className={`${small ? "h-4 w-4" : "h-6 w-6"} shrink-0`} /><span className="flex-1">{spanText(value)}</span>{!small && <ChevronDown className="h-4 w-4" />}</button>
      {open && <div className={`absolute z-50 mt-1.5 w-[270px] rounded-xl bg-white p-2 shadow-[0_18px_40px_-12px_rgba(1,32,86,.55)] ring-1 ring-line ${small ? "bottom-full left-0 mb-1.5" : "right-0 max-sm:left-0"}`}>
        {PRESETS.map((p) => { const s = preset(p), on = isoDay(s.from) === isoDay(value.from) && isoDay(s.to) === isoDay(value.to); return <button key={p} type="button" onClick={() => { onChange(s); setOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[14.5px] font-medium hover:bg-mist ${on ? "bg-mist font-bold" : ""}`}>{p}{on && <Check className="h-4 w-4" />}</button>; })}
        <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line pt-2 text-[13px]"><label>From<input type="date" className="input !min-h-[40px] !px-2 !text-[13.5px]" value={isoDay(value.from)} onChange={(e) => set("from", e.target.value)} /></label><label>To<input type="date" className="input !min-h-[40px] !px-2 !text-[13.5px]" value={isoDay(value.to)} onChange={(e) => set("to", e.target.value)} /></label></div>
      </div>}
    </div>
  );
}
