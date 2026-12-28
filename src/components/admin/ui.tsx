"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Box, Check, Ellipsis, ChevronLeft, ChevronRight, Search, type LucideIcon } from "lucide-react";
import type { Order } from "@/lib/types";

/* The admin look from the client's design (26 Dec 2026): title row, icon cards, navy table. */
export const CARD = "rounded-xl bg-white p-4 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]";
export const TH = "px-2.5 py-2.5 text-left text-[14px] font-semibold leading-tight";
export const TD = "border-t border-line px-2.5 py-2 align-middle";

/** Page title and buttons, shown in the top row beside the bell and account. */
export function PageHead({ icon: I, title, sub, search, boxed, gold, blue, round, children }: { icon: LucideIcon; title: string; sub?: ReactNode; search?: ReactNode; boxed?: boolean; /** Gold icon on the navy square. */ gold?: boolean; /** Blue square instead of navy. */ blue?: boolean; round?: boolean; children?: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById("admin-head")), []);
  if (!slot) return null;
  return createPortal(
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 xl:flex-nowrap lg:[&_.btn]:min-h-[38px] lg:[&_.btn]:px-3.5 lg:[&_.btn]:text-[14.5px]">
      <div className="flex min-w-0 items-center gap-3">
        {boxed || round ? <span className={`grid h-11 w-11 shrink-0 place-items-center ${blue ? "bg-gradient-to-br from-[#0a2f96] to-[#1450d8]" : "bg-[#012056]"} ${gold ? "text-[#ffae1a]" : "text-white"} lg:h-[52px] lg:w-[52px] ${round ? "rounded-full" : "rounded-xl"}`}><I className={round ? "h-8 w-8" : "h-7 w-7 lg:h-8 lg:w-8"} strokeWidth={2} /></span> : <I className="h-10 w-10 shrink-0 text-[#012056] lg:h-12 lg:w-12" strokeWidth={2.2} />}
        <div className="min-w-0"><h1 className="text-[24px] font-bold leading-tight text-[#012056] lg:text-[30px] lg:leading-[1.05]">{title}</h1>{sub && <p className="text-[14px] leading-snug text-ink-2">{sub}</p>}</div>
      </div>
      {search && <div className="w-full lg:max-w-[400px] xl:flex-1">{search}</div>}
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full">{children}</div>}
    </div>, slot);
}

export type Stat = { icon: LucideIcon; label: string; value: string; sub?: string; href?: string; alert?: boolean; color?: string; subColor?: string; trend?: number | null; onClick?: () => void };
/** The row of icon cards under the title. */
export function Stats({ items, flip, cols }: { items: Stat[]; /** Own column widths on wide screens. */ cols?: string; /** Number above the label. */ flip?: boolean }) {
  const cls = "group flex items-center gap-3 rounded-lg bg-white px-3 py-2.5 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)] max-md:last:odd:col-span-2";
  return (
    <div className={`grid grid-cols-2 gap-2.5 md:grid-cols-3 ${cols || (items.length > 5 ? "xl:grid-cols-6" : items.length > 4 ? "xl:grid-cols-5" : "xl:grid-cols-4")}`}>
      {items.map((s) => {
        const body = <><s.icon className={`h-10 w-10 ${s.value.length > 8 ? "max-sm:!h-7 max-sm:!w-7" : ""} shrink-0 transition group-hover:scale-110 ${s.color || (s.alert ? "text-[#d9730a]" : "text-[#1560e0]")}`} strokeWidth={2} />{flip ? <span className="min-w-0 flex-1 leading-tight"><span className="flex items-start justify-between gap-1"><b className={`whitespace-nowrap leading-none text-[#0b1d45] tabular lg:text-[24px] 2xl:text-[29px] ${s.value.length > 8 ? "text-[22px] max-sm:text-[16.5px]" : "text-[22px]"}`}>{s.value}</b>{s.trend != null && s.trend !== 0 && <b className={`whitespace-nowrap text-[13px] ${s.trend > 0 ? "text-[#15892b]" : "text-[#e4451c]"}`} title="Last 30 days against the 30 before">{s.trend > 0 ? "↑+" : "↓"}{s.trend}%</b>}</span><span className="mt-1 block text-[14px] font-medium text-[#0b1d45] 2xl:text-[16.5px]">{s.label}</span>{s.sub && <span className={`block text-[13.5px] 2xl:text-[15.5px] ${s.subColor ? `font-semibold ${s.subColor}` : "text-[#0b1d45]"}`}>{s.sub}</span>}</span> : <span className="min-w-0"><span className="block text-[14px] font-semibold leading-tight text-ink-2 xl:whitespace-nowrap">{s.label}</span><span className="block text-[20px] font-bold leading-tight text-[#0b1d45] tabular [overflow-wrap:anywhere] lg:text-[24px]">{s.value}</span>{s.sub && <span className="block text-[12px] leading-tight text-ink-3">{s.sub}</span>}</span>}</>;
        return s.href ? <Link key={s.label} href={s.href} className={`${cls} transition hover:-translate-y-0.5 hover:ring-[#1d4fc4]`}>{body}</Link> : <div key={s.label} className={cls}>{body}</div>;
      })}
    </div>
  );
}

/** White table with the navy heading row. `head` names the columns; the body goes inside. */
export function NavyTable({ head, children, empty, loading, flat, min = 760 }: { /** No card of its own: it sits inside one. */ flat?: boolean; head: ReactNode[]; children?: ReactNode; empty?: ReactNode; loading?: boolean; min?: number }) {
  return (
    <div className={flat ? "" : "overflow-hidden rounded-xl bg-white ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]"}>
      <div className={empty || loading ? "overflow-hidden" : "overflow-x-auto"}>
        <table className="w-full border-collapse text-[14.5px]" style={empty || loading ? undefined : { minWidth: min }}>
          <thead className="bg-[#012056] text-white"><tr>{head.map((h, i) => <th key={i} className={`${TH} ${flat ? "!text-center whitespace-nowrap" : ""} ${i ? "border-l border-white/15" : ""} ${(empty || loading) && i > 2 ? "max-md:hidden" : ""}`}>{h}</th>)}</tr></thead>
          {!empty && !loading && <tbody>{children}</tbody>}
        </table>
      </div>
      {loading ? <div className="space-y-2 p-3">{[0, 1, 2].map((i) => <div key={i} className="skel h-14 rounded-lg" />)}</div> : empty && <div className="px-6 py-12 text-center text-ink-3">{empty}</div>}
    </div>
  );
}

export const Thumb = ({ src }: { src?: string | null }) => <span className="thumb grid h-11 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-mist text-ink-3">{src ? <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Box className="h-5 w-5" />}</span>;

const ACT = { blue: "text-[#1d4fc4]", bad: "text-bad", ok: "text-ok" };
export const Act = ({ icon: I, label, onClick, tone = "blue", href }: { icon: LucideIcon; label: string; onClick?: () => void; tone?: keyof typeof ACT; href?: string }) => {
  const cls = `grid h-9 w-9 shrink-0 place-items-center rounded-md bg-white ring-1 ring-current xl:h-[30px] xl:w-[30px] transition hover:bg-mist ${ACT[tone]}`;
  return href ? <a href={href} target="_blank" rel="noreferrer" title={label} aria-label={label} className={cls}><I className="h-4 w-4" /></a> : <button onClick={onClick} title={label} aria-label={label} className={cls}><I className="h-4 w-4" /></button>;
};

/** The client's white and gold logo, drawn for the navy menu. */
export const AdminLogo = () => <img src="/media/admin/logo-gold.webp" alt="VBrand Packaging — Packaging that makes lasting impressions" width={560} height={185} className="block h-auto w-full max-w-[190px]" />;

/** A print request still waiting for VBrand to set its price. */
export const toPrice = (o: Order) => o.kind === "print" && !o.inv_state && !Number(o.unit_price) && !["cancelled", "delivered", "completed"].includes(o.status);

/** Approved and somewhere on the factory floor, not yet ready. */
export const inFactory = (o: Order) => ["approved", "plate_making", "printing", "converting", "packing"].includes(o.status);

/** Rounded search box for the top row. */
export const TopSearch = ({ value, onChange, placeholder, onFocus }: { value: string; onChange: (v: string) => void; placeholder: string; onFocus?: () => void }) => (
  <label className="relative block"><Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#0b1d45]" /><input type="search" className="input !min-h-[42px] !pl-11 !text-[15px] ring-1 ring-[#7f9fe0]/50" value={value} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>
);

export function Pager({ page, pages, onPage, text }: { page: number; pages: number; onPage: (n: number) => void; text: string }) {
  const show = [...new Set([1, 2, 3, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages && (pages <= 5 || n <= 1 || n === pages || Math.abs(n - page) <= 1 || (page <= 2 && n <= 3))).sort((a, b) => a - b);
  const b = "grid h-9 min-w-9 place-items-center rounded-lg px-2 text-[14px] font-semibold ring-1 transition";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
      <span className="text-[14px]">{text}</span>
      <div className="flex items-center gap-1.5">
        <button className={`${b} bg-white ring-line disabled:opacity-40`} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
        {show.map((n, i) => <span key={n} className="flex items-center gap-1.5">{i > 0 && n - show[i - 1] > 1 && <span className="px-1">···</span>}<button aria-current={n === page ? "page" : undefined} onClick={() => onPage(n)} className={`${b} ${n === page ? "bg-[#012056] text-white ring-[#012056]" : "bg-white ring-line hover:ring-[#1d4fc4]"}`}>{n}</button></span>)}
        <button className={`${b} bg-white ring-line disabled:opacity-40`} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

/** A tab with an orange line under the open one. */
export const Tab = ({ on, icon: I, children, onClick, tone }: { on: boolean; icon: LucideIcon; children: ReactNode; onClick: () => void; tone?: string }) => (
  <button role="tab" aria-selected={on} onClick={onClick} className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-4 px-3 py-2.5 text-[14.5px] transition 2xl:px-4 2xl:text-[16px] ${on ? "border-[#ff8a00] font-bold" : "border-transparent font-medium hover:border-[#c3cfe8]"}`}><I className={`h-5 w-5 ${tone || "text-[#012056]"}`} />{children}</button>
);

export type MenuItem = { icon: LucideIcon; label: string; onClick?: () => void; href?: string; bad?: boolean };
/** The "···" button on a table row. The list floats above the table, so it is never cut off. */
export function More({ label, items, icon: I = Ellipsis }: { label: string; icon?: LucideIcon; items: (MenuItem | false | null | undefined | "")[] }) {
  const [at, setAt] = useState<{ x: number; y: number; up: boolean } | null>(null);
  const list = items.filter(Boolean) as MenuItem[];
  useEffect(() => {
    if (!at) return;
    const off = () => setAt(null), key = (e: KeyboardEvent) => e.key === "Escape" && off();
    window.addEventListener("scroll", off, true); window.addEventListener("resize", off); document.addEventListener("keydown", key);
    return () => { window.removeEventListener("scroll", off, true); window.removeEventListener("resize", off); document.removeEventListener("keydown", key); };
  }, [at]);
  if (!list.length) return null;
  const row = "flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[14.5px] font-medium hover:bg-mist";
  return (
    <>
      <button title={label} aria-label={label} aria-haspopup="menu" aria-expanded={!!at} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(), up = r.bottom + list.length * 42 + 16 > window.innerHeight; setAt(at ? null : { x: Math.max(8, window.innerWidth - r.right), y: up ? window.innerHeight - r.top + 6 : r.bottom + 6, up }); }} className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-white text-[#012056] ring-1 ring-line transition hover:bg-mist xl:h-[30px] xl:w-[30px]"><I className="h-4 w-4" /></button>
      {at && createPortal(<div className="fixed inset-0 z-[70]" onClick={() => setAt(null)}><div role="menu" className="absolute min-w-[210px] overflow-hidden rounded-xl bg-white py-1 shadow-[0_18px_40px_-12px_rgba(1,32,86,.55)] ring-1 ring-line" style={{ right: at.x, [at.up ? "bottom" : "top"]: at.y }}>
        {list.map((m) => m.href ? <a key={m.label} role="menuitem" href={m.href} target={m.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" onClick={m.onClick} className={row}><m.icon className="h-4 w-4" />{m.label}</a> : <button key={m.label} role="menuitem" onClick={m.onClick} className={`${row} ${m.bad ? "text-bad" : ""}`}><m.icon className="h-4 w-4" />{m.label}</button>)}
      </div></div>, document.querySelector(".admin-narrow") || document.body)}
    </>
  );
}
export const Panel = ({ icon: I, title, right, children, className = "" }: { icon: LucideIcon; title: string; right?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`min-w-0 rounded-xl bg-white p-3 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)] ${className}`}><div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 whitespace-nowrap text-[16px] font-bold 2xl:text-[19px]"><I className="h-6 w-6 shrink-0 text-[#012056]" />{title}</h2>{right}</div>{children}</section>
);

/** The compact cards above the invoice and quotation makers: amounts first, then what they are. */
export const MakerCards = ({ items }: { items: [LucideIcon | "done", string, string, string, string?, string?][] }) => <div className="grid grid-cols-2 gap-2.5 md:grid-cols-6 xl:grid-cols-[1.12fr_1.08fr_1.08fr_.96fr_.82fr]">{items.map(([I, c, v, l, s, sc], i) => <div key={l} className={`flex min-h-[72px] items-center gap-2.5 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)] xl:col-span-1 ${i < 3 ? "md:col-span-2" : "md:col-span-3"} ${i === 0 ? "max-md:col-span-2" : ""}`}>{I === "done" ? <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#12952b] text-white max-sm:h-8 max-sm:w-8"><Check className="h-6 w-6" strokeWidth={3.5} /></span> : <I className={`h-10 w-10 shrink-0 max-sm:h-8 max-sm:w-8 ${c}`} strokeWidth={2.4} />}<span className="min-w-0 leading-tight"><b className="block whitespace-nowrap text-[17px] tabular 2xl:text-[20px]">{v}</b><span className="block whitespace-nowrap text-[13px] 2xl:text-[14px]">{l}</span>{s && <span className={`block text-[14px] font-semibold ${sc || "text-[#12852a]"}`}>{s}</span>}</span></div>)}</div>;
