"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Ruler } from "lucide-react";
import type { SizeOpt } from "@/lib/types";
import { CUSTOM_SIZE, isCustomSize } from "@/lib/format";

type Unit = "in" | "cm" | "mm";
const UNITS: { v: Unit; label: string }[] = [{ v: "in", label: "Inches" }, { v: "cm", label: "cm" }, { v: "mm", label: "mm" }];
const PER_INCH: Record<Unit, number> = { in: 1, cm: 2.54, mm: 25.4 };
const DP: Record<Unit, number> = { in: 2, cm: 1, mm: 0 };
const convert = (v: number, from: Unit, to: Unit) => String(Number(((v / PER_INCH[from]) * PER_INCH[to]).toFixed(DP[to])));
const clean = (s: string) => s.replace(",", ".").replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 7);
/** Longest side we accept: 80 inches. */
const valid = (s: string, u: Unit) => Number(s) > 0 && Number(s) / PER_INCH[u] <= 80;

/** "400g · 8" × 15"" sits under the heading 400g; labels without a weight have no heading. */
const split = (label: string) => { const i = label.indexOf(" · "); return i < 0 ? { group: "", name: label } : { group: label.slice(0, i), name: label.slice(i + 3) }; };

export default function SizePicker({ sizes, value, onChange }: { sizes: SizeOpt[]; value: string; onChange: (label: string) => void }) {
  const common = useMemo(() => sizes.filter((s) => s.label !== CUSTOM_SIZE), [sizes]);
  const allowCustom = common.length !== sizes.length;
  const groups = useMemo(() => {
    const m = new Map<string, { label: string; name: string }[]>();
    common.forEach((s) => { const { group, name } = split(s.label); m.set(group, [...(m.get(group) || []), { label: s.label, name }]); });
    return [...m];
  }, [common]);
  const [open, setOpen] = useState(false);
  const custom = isCustomSize(value);
  const [unit, setUnit] = useState<Unit>("in");
  const [w, setW] = useState("");
  const [l, setL] = useState("");
  const ok = valid(w, unit) && valid(l, unit);
  // What was typed, and in which unit, so switching units back and forth never drifts.
  const typed = useRef<Record<"w" | "l", { v: number; u: Unit }>>({ w: { v: 0, u: "in" }, l: { v: 0, u: "in" } });
  const enter = (k: "w" | "l", raw: string) => { const v = clean(raw); typed.current[k] = { v: Number(v), u: unit }; (k === "w" ? setW : setL)(v); };
  const inUnit = (k: "w" | "l", u: Unit) => { const t = typed.current[k]; return t.v ? convert(t.v, t.u, u) : ""; };

  useEffect(() => {
    if (!custom) return;
    const next = ok ? `Custom · ${Number(w)} × ${Number(l)} ${unit}` : CUSTOM_SIZE;
    if (next !== value) onChange(next);
  }, [custom, ok, w, l, unit]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (label: string) => { onChange(label); setOpen(false); };
  const switchUnit = (u: Unit) => { setW(inUnit("w", u)); setL(inUnit("l", u)); setUnit(u); };
  const tile = (on: boolean) => `rounded-[10px] px-3 py-2.5 text-[15px] font-semibold tabular transition active:scale-[.97] ${on ? "bg-[#012056] text-white" : "bg-white text-[#0b1d45] ring-1 ring-[#dbe2f3] hover:bg-[#fec300] hover:ring-[#fec300]"}`;
  const cur = split(value);

  return (
    <div className="space-y-2.5">
      {common.length > 0 && (
        <div className={`overflow-hidden rounded-[14px] transition-shadow ${open ? "bg-[#f3f6fe] shadow-[0_18px_36px_-22px_rgba(1,32,86,.6)] ring-1 ring-[#dbe2f3]" : ""}`}>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Common sizes"
            className={`flex min-h-[54px] w-full items-center gap-3 rounded-[14px] px-4 text-left text-[16px] font-semibold transition ${custom ? "bg-[#e8eefe] text-[#0b1d45]" : "bg-[#012056] text-white"}`}>
            {custom ? <span className="flex-1">Common sizes</span> : <span className="flex-1 tabular">{cur.name}{cur.group && <span className="ml-2 font-medium text-[#fec300]">{cur.group}</span>}</span>}
            <ChevronDown className={`h-5 w-5 transition duration-300 ${open ? "rotate-180" : ""} ${custom ? "" : "text-[#fec300]"}`} />
          </button>
          <AnimatePresence initial={false}>
            {open && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                <div className="space-y-3 p-3">
                  {groups.map(([g, list]) => (
                    <div key={g || "all"}>
                      {g && <div className="mb-1.5 text-[14px] font-bold text-[#1d4fc4]">{g}</div>}
                      <div className="grid grid-cols-2 gap-2">
                        {list.map((s) => <button key={s.label} type="button" aria-pressed={s.label === value} onClick={() => pick(s.label)} className={tile(s.label === value)}>{s.name}</button>)}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {allowCustom && (
        <div className={`rounded-[14px] transition ${custom ? "bg-[#f3f6fe] ring-2 ring-[#012056]" : "bg-[#e8eefe]"}`}>
          <button type="button" aria-pressed={custom} onClick={() => { setOpen(false); if (!custom) onChange(CUSTOM_SIZE); }} className="flex min-h-[54px] w-full items-center gap-3 px-4 text-left text-[16px] font-semibold text-[#0b1d45]">
            <Ruler className="h-5 w-5 text-[#1d4fc4]" /><span className="flex-1">Custom size</span>
            {custom && <span className="grid h-6 w-6 place-items-center rounded-full bg-[#fec300]"><Check className="h-4 w-4" strokeWidth={3} /></span>}
          </button>
          {custom && (
            <div className="space-y-3 px-4 pb-4">
              <div className="grid grid-cols-3 gap-1 rounded-[11px] bg-white p-1 ring-1 ring-[#dbe2f3]" role="group" aria-label="Unit">
                {UNITS.map((u) => <button key={u.v} type="button" aria-pressed={unit === u.v} onClick={() => switchUnit(u.v)} className={`rounded-[8px] py-2 text-[14px] font-semibold transition ${unit === u.v ? "bg-[#012056] text-white" : "text-[#0b1d45] hover:bg-[#e8eefe]"}`}>{u.label}</button>)}
              </div>
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <label className="block min-w-0"><span className="field-label">Width ({unit})</span><input className="input tabular" inputMode="decimal" value={w} onChange={(e) => enter("w", e.target.value)} placeholder={convert(8.5, "in", unit)} /></label>
                <span className="pb-3 font-semibold text-[#66728f]">×</span>
                <label className="block min-w-0"><span className="field-label">Length ({unit})</span><input className="input tabular" inputMode="decimal" value={l} onChange={(e) => enter("l", e.target.value)} placeholder={convert(16, "in", unit)} /></label>
              </div>
              {ok ? <p className="text-[13px] text-[#3b4766] tabular">Same as {UNITS.filter((u) => u.v !== unit).map((u) => `${inUnit("w", u.v)} × ${inUnit("l", u.v)} ${u.v}`).join(" or ")}</p>
                : w && l ? <p className="text-[13px] font-medium text-bad">Check the size: each side must be above 0 and at most {convert(80, "in", unit)} {unit}.</p> : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
