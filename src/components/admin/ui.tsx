"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Box, type LucideIcon } from "lucide-react";
import type { Order } from "@/lib/types";

/* The admin look from the client's design (26 Dec 2026): title row, icon cards, navy table. */
export const CARD = "rounded-xl bg-white p-4 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]";
export const TH = "px-2.5 py-2.5 text-left text-[14px] font-semibold leading-tight";
export const TD = "border-t border-line px-2.5 py-2 align-middle";

/** Page title and buttons, shown in the top row beside the bell and account. */
export function PageHead({ icon: I, title, sub, children }: { icon: LucideIcon; title: string; sub?: ReactNode; children?: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById("admin-head")), []);
  if (!slot) return null;
  return createPortal(
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 xl:flex-nowrap lg:[&_.btn]:min-h-[38px] lg:[&_.btn]:px-3.5 lg:[&_.btn]:text-[14.5px]">
      <div className="flex min-w-0 items-center gap-3">
        <I className="h-10 w-10 shrink-0 text-[#012056] lg:h-12 lg:w-12" strokeWidth={2.2} />
        <div className="min-w-0"><h1 className="text-[24px] font-bold leading-tight text-[#012056] lg:text-[30px] lg:leading-[1.05]">{title}</h1>{sub && <p className="text-[14px] leading-snug text-ink-2">{sub}</p>}</div>
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full">{children}</div>}
    </div>, slot);
}

export type Stat = { icon: LucideIcon; label: string; value: string; sub?: string; href?: string; alert?: boolean };
/** The row of icon cards under the title. */
export function Stats({ items }: { items: Stat[] }) {
  const cls = "group flex items-center gap-3 rounded-lg bg-white px-3 py-2.5 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)] max-md:last:odd:col-span-2";
  return (
    <div className={`grid grid-cols-2 gap-2.5 md:grid-cols-3 ${items.length > 4 ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>
      {items.map((s) => {
        const body = <><s.icon className={`h-10 w-10 shrink-0 transition group-hover:scale-110 ${s.alert ? "text-[#d9730a]" : "text-[#1d4fc4]"}`} strokeWidth={2} /><span className="min-w-0"><span className="block text-[14px] font-semibold leading-tight text-ink-2 xl:whitespace-nowrap">{s.label}</span><span className="block text-[20px] font-bold leading-tight text-[#0b1d45] tabular [overflow-wrap:anywhere] lg:text-[24px]">{s.value}</span>{s.sub && <span className="block text-[12px] leading-tight text-ink-3">{s.sub}</span>}</span></>;
        return s.href ? <Link key={s.label} href={s.href} className={`${cls} transition hover:-translate-y-0.5 hover:ring-[#1d4fc4]`}>{body}</Link> : <div key={s.label} className={cls}>{body}</div>;
      })}
    </div>
  );
}

/** White table with the navy heading row. `head` names the columns; the body goes inside. */
export function NavyTable({ head, children, empty, loading, min = 760 }: { head: ReactNode[]; children?: ReactNode; empty?: ReactNode; loading?: boolean; min?: number }) {
  return (
    <div className="overflow-hidden rounded-xl bg-white ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]">
      <div className={empty || loading ? "overflow-hidden" : "overflow-x-auto"}>
        <table className="w-full border-collapse text-[14.5px]" style={empty || loading ? undefined : { minWidth: min }}>
          <thead className="bg-[#012056] text-white"><tr>{head.map((h, i) => <th key={i} className={`${TH} ${i ? "border-l border-white/15" : ""} ${(empty || loading) && i > 2 ? "max-md:hidden" : ""}`}>{h}</th>)}</tr></thead>
          {!empty && !loading && <tbody>{children}</tbody>}
        </table>
      </div>
      {loading ? <div className="space-y-2 p-3">{[0, 1, 2].map((i) => <div key={i} className="skel h-14 rounded-lg" />)}</div> : empty && <div className="px-6 py-12 text-center text-ink-3">{empty}</div>}
    </div>
  );
}

export const Thumb = ({ src }: { src?: string | null }) => <span className="grid h-11 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-mist text-ink-3">{src ? <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Box className="h-5 w-5" />}</span>;

const ACT = { blue: "text-[#1d4fc4]", bad: "text-bad", ok: "text-ok" };
export const Act = ({ icon: I, label, onClick, tone = "blue", href }: { icon: LucideIcon; label: string; onClick?: () => void; tone?: keyof typeof ACT; href?: string }) => {
  const cls = `grid h-9 w-9 shrink-0 place-items-center rounded-md bg-white ring-1 ring-current xl:h-[30px] xl:w-[30px] transition hover:bg-mist ${ACT[tone]}`;
  return href ? <a href={href} target="_blank" rel="noreferrer" title={label} aria-label={label} className={cls}><I className="h-4 w-4" /></a> : <button onClick={onClick} title={label} aria-label={label} className={cls}><I className="h-4 w-4" /></button>;
};

/** The client's white and gold logo, drawn for the navy menu. */
export const AdminLogo = () => (
  <svg viewBox="0 0 170 74" className="h-auto w-[140px]" role="img" aria-label="VBrand Packaging">
    <path d="M16 22C48 0 112-2 160 20 114 6 58 8 16 22Z" fill="#fec300" />
    <text x="6" y="49" fill="#fff" fontSize="37" fontWeight="700" fontStyle="italic" letterSpacing="-.5">VBrand</text>
    <text x="62" y="68" fill="#fff" fontSize="18.5" fontWeight="600" fontStyle="italic">Packaging</text>
  </svg>
);

/** A print request still waiting for VBrand to set its price. */
export const toPrice = (o: Order) => o.kind === "print" && !Number(o.unit_price) && !["cancelled", "delivered", "completed"].includes(o.status);

/** Approved and somewhere on the factory floor, not yet ready. */
export const inFactory = (o: Order) => ["approved", "plate_making", "printing", "converting", "packing"].includes(o.status);
