"use client";
import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { useAdmin } from "@/lib/adminStore";
import { POINTS } from "@/lib/ops";

const NEW = "+new", NONE: string[] = [];
/** Where a product is made. The list has every point already in use, and a new manufacturing company can be typed in. */
export default function PointPick({ value, onChange, more = NONE, base, label = "Production point" }: { value?: string | null; onChange: (v: string) => void; more?: string[]; /** Use this list instead of the usual production points. */ base?: string[]; label?: string }) {
  const info = useAdmin((s) => s.info), [typing, setTyping] = useState(false), v = value || "";
  const list = useMemo(() => base || [...new Set([...POINTS, ...[...more, ...Object.values(info).map((i) => i.production_point || "")].filter(Boolean).sort()])], [info, more, base]);
  if (typing) return <span className="relative block"><input autoFocus className="input !pr-11" aria-label={`New ${label.toLowerCase()}`} maxLength={160} placeholder="Manufacturing company" value={v} onChange={(e) => onChange(e.target.value)} /><button type="button" className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:bg-mist" aria-label="Back to the list" onClick={() => { setTyping(false); if (!list.includes(v)) onChange(""); }}><X className="h-4 w-4" /></button></span>;
  return (
    <select className="input" aria-label={label} value={v} onChange={(e) => { if (e.target.value === NEW) { setTyping(true); onChange(""); } else onChange(e.target.value); }}>
      <option value="">Choose</option>{v && !list.includes(v) && <option value={v}>{v}</option>}{list.map((p) => <option key={p} value={p}>{p}</option>)}<option value={NEW}>+ Add another manufacturing company…</option>
    </select>
  );
}
