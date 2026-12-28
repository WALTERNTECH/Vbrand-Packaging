"use client";
import { memo, useEffect, useState } from "react";
import { extras, layout, measure, PAGE, type Prim } from "@/lib/invoiceDoc";
import { useApp } from "@/lib/store";
import type { Order } from "@/lib/types";

const A = { left: "start", center: "middle", right: "end" } as const;
const Shape = ({ p }: { p: Prim }) => {
  if (p.t === "text") return <text x={p.x} y={p.y} fontSize={p.size} fontWeight={p.wt} fill={p.color} textAnchor={A[p.align || "left"]}>{p.s}</text>;
  if (p.t === "img") return p.src ? <image href={p.src} x={p.x} y={p.y} width={p.w} height={p.h} /> : null;
  if (p.t === "rect") return <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={p.r} fill={p.fill || "none"} stroke={p.stroke} strokeWidth={p.sw} />;
  return <path d={p.d.map((c) => c.map((v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v)).join(" ")).join(" ")} fill={p.fill || "none"} stroke={p.stroke} strokeWidth={p.sw} />;
};

/** The invoice on screen, drawn from the same shapes as the PDF. */
export default memo(function InvoicePaper({ order, className = "" }: { order: Order; className?: string }) {
  const s = useApp((x) => x.settings), [pages, setPages] = useState<Prim[][] | null>(null);
  useEffect(() => { let on = true; extras(order, s).then((x) => { if (on) setPages(layout(order, s, x, measure)); }).catch(() => null); return () => { on = false; }; }, [order, s]);
  if (!pages) return <div className="skel w-full" style={{ aspectRatio: `${PAGE.w}/${PAGE.h}` }} />;
  return <>{pages.map((p, i) => <svg key={i} viewBox={`0 0 ${PAGE.w} ${PAGE.h}`} role="img" aria-label={`${order.doc === "quote" ? "Quotation" : "Invoice"} page ${i + 1}`} className={`inv-page block h-auto w-full bg-white ${className}`} style={{ fontFamily: '"VB Doc", "Arial Narrow", sans-serif', fontKerning: "none", whiteSpace: "pre" }}>{p.map((q, k) => <Shape key={k} p={q} />)}</svg>)}</>;
});
