"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FileText, Link2 } from "lucide-react";
import { callFn, supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { money, num, STATUS_LABEL, timeAgo } from "@/lib/format";
import type { Order } from "@/lib/types";

type Range = "week" | "month" | "year";
const CARD = "rounded-[18px] bg-white p-4 ring-1 ring-line shadow-[0_8px_24px_-16px_rgba(1,32,86,.35)] lg:p-5";
const METHOD: Record<string, string> = { mpesa_stk: "M-Pesa prompt", mpesa_c2b: "Paybill / till", manual: "M-Pesa code", cash: "Cash", bank: "Bank" };

// Buckets: weekly = last 12 weeks, monthly = last 12 months, annual = last 5 years.
function buckets(range: Range) {
  const now = new Date();
  const out: { start: Date; end: Date; label: string }[] = [];
  if (range === "week") {
    const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    for (let i = 11; i >= 0; i--) { const s = new Date(d); s.setDate(s.getDate() - i * 7); const e = new Date(s); e.setDate(e.getDate() + 7); out.push({ start: s, end: e, label: s.toLocaleDateString("en-KE", { day: "numeric", month: "short" }) }); }
  } else if (range === "month") {
    for (let i = 11; i >= 0; i--) { const s = new Date(now.getFullYear(), now.getMonth() - i, 1); const e = new Date(s.getFullYear(), s.getMonth() + 1, 1); out.push({ start: s, end: e, label: s.toLocaleDateString("en-KE", { month: "short", year: "2-digit" }) }); }
  } else {
    for (let i = 4; i >= 0; i--) { const s = new Date(now.getFullYear() - i, 0, 1); const e = new Date(s.getFullYear() + 1, 0, 1); out.push({ start: s, end: e, label: String(s.getFullYear()) }); }
  }
  return out;
}

function LineChart({ points, cur }: { points: { label: string; revenue: number; orders: number }[]; cur: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 760, H = 240, pl = 8, pr = 8, pt = 16, pb = 28;
  const max = Math.max(1, ...points.map((p) => p.revenue));
  const maxO = Math.max(1, ...points.map((p) => p.orders));
  const x = (i: number) => pl + (i * (W - pl - pr)) / Math.max(1, points.length - 1);
  const y = (v: number, m: number) => pt + (H - pt - pb) * (1 - v / m);
  const line = (k: "revenue" | "orders", m: number) => points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k], m).toFixed(1)}`).join(" ");
  const area = `${line("revenue", max)} L${x(points.length - 1)},${H - pb} L${x(0)},${H - pb} Z`;
  const h = hover != null ? points[hover] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[240px] w-full" onMouseLeave={() => setHover(null)} role="img" aria-label="Revenue and orders over time">
        <defs><linearGradient id="rev" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#1d4fc4" stopOpacity=".28" /><stop offset="1" stopColor="#1d4fc4" stopOpacity="0" /></linearGradient></defs>
        {[0, 0.5, 1].map((t) => <line key={t} x1={pl} x2={W - pr} y1={y(t * max, max)} y2={y(t * max, max)} stroke="#e3e9f6" />)}
        <path d={area} fill="url(#rev)" />
        <path d={line("revenue", max)} fill="none" stroke="#1d4fc4" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        <path d={line("orders", maxO)} fill="none" stroke="#fec300" strokeWidth={2.5} strokeDasharray="6 5" strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={i} onMouseEnter={() => setHover(i)}>
            <rect x={x(i) - (W / points.length) / 2} y={0} width={W / points.length} height={H} fill="transparent" />
            <circle cx={x(i)} cy={y(p.revenue, max)} r={hover === i ? 6 : 3.5} fill="#fff" stroke="#1d4fc4" strokeWidth={2.5} />
            {(points.length <= 12 || i % 2 === 0) && <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#66728f">{p.label}</text>}
          </g>
        ))}
      </svg>
      {h && (
        <div className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 rounded-[10px] bg-[#012056] px-3 py-2 text-[13px] text-white shadow-lg">
          <b>{h.label}</b> · {money(h.revenue, cur)} · {num(h.orders)} order{h.orders === 1 ? "" : "s"}
        </div>
      )}
      <div className="mt-1 flex gap-5 text-[13px] text-ink-3"><span className="flex items-center gap-2"><span className="h-[3px] w-5 rounded bg-[#1d4fc4]" />Money received</span><span className="flex items-center gap-2"><span className="h-[3px] w-5 rounded bg-[#fec300]" />Orders</span></div>
    </div>
  );
}

export default function Business() {
  const orders = useAdmin((s) => s.orders);
  const loadOrders = useAdmin((s) => s.loadOrders);
  const cur = useApp((s) => s.settings.currency);
  const [range, setRange] = useState<Range>("month");
  const [invoices, setInvoices] = useState<any[] | null>(null);
  const [unmatched, setUnmatched] = useState<any[]>([]);
  const [pays, setPays] = useState<{ amount: number; method: string | null; created_at: string }[]>([]);
  const [pick, setPick] = useState<Record<string, string>>({});

  const loadMoney = () => {
    supabase.from("vb_invoices").select("*, vb_orders(order_no, customer_name, business_name)").order("created_at", { ascending: false }).limit(50).then(({ data }) => setInvoices(data || []));
    supabase.from("vb_payments").select("amount, method, created_at").eq("status", "success").order("created_at", { ascending: false }).limit(10000).then(({ data }) => setPays((data as any) || []));
    supabase.from("vb_payments").select("*").eq("status", "unmatched").order("created_at", { ascending: false }).then(({ data }) => setUnmatched(data || []));
  };
  useEffect(() => { loadMoney(); if (!orders) loadOrders(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const live = useMemo(() => (orders || []).filter((o) => o.status !== "cancelled"), [orders]);
  const points = useMemo(() => buckets(range).map((b) => {
    const inB = live.filter((o) => { const d = new Date(o.created_at); return d >= b.start && d < b.end; });
    const rev = pays.filter((p) => { const d = new Date(p.created_at); return d >= b.start && d < b.end; }).reduce((a, p) => a + Number(p.amount), 0);
    return { label: b.label, revenue: rev, orders: inB.length };
  }), [live, pays, range]);
  const total = points.reduce((a, p) => a + p.revenue, 0);
  const totalOrders = points.reduce((a, p) => a + p.orders, 0);
  const prev = points.length > 1 ? points[points.length - 2].revenue : 0;
  const last = points[points.length - 1]?.revenue || 0;
  const change = prev ? Math.round(((last - prev) / prev) * 100) : null;

  const byMethod = useMemo(() => {
    const m: Record<string, number> = {};
    pays.forEach((p) => { const k = p.method || "mpesa_stk"; m[k] = (m[k] || 0) + Number(p.amount); });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [pays]);
  const methodTotal = byMethod.reduce((a, [, v]) => a + v, 0) || 1;
  const pipeline = useMemo(() => {
    const m: Record<string, number> = {};
    live.filter((o) => !["delivered", "completed"].includes(o.status)).forEach((o) => { m[o.status] = (m[o.status] || 0) + 1; });
    return Object.entries(m);
  }, [live]);
  const outstanding = live.reduce((a, o) => a + Math.max(0, Number(o.total) - Number(o.amount_paid)), 0);

  async function match(payId: string) {
    if (!pick[payId]) return toast.error("Choose the order this payment is for");
    try { await callFn("vb-c2b", { payment_id: payId, order_id: pick[payId] }, "match"); toast.success("Payment matched and invoiced"); loadMoney(); loadOrders(); }
    catch (e: any) { toast.error(e.message); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="display-md text-[30px] lg:text-[38px]">Business</h1><p className="text-ink-3">Sales, payments, production and invoices.</p></div>
        <div className="flex rounded-[12px] bg-[#e8eefe] p-1">
          {(["week", "month", "year"] as Range[]).map((r) => <button key={r} onClick={() => setRange(r)} className={`rounded-[9px] px-4 py-2 text-[14px] font-semibold transition ${range === r ? "bg-[#012056] text-white" : "text-[#012056]"}`}>{r === "week" ? "Weekly" : r === "month" ? "Monthly" : "Annual"}</button>)}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Money received", money(total, cur), range === "week" ? "last 12 weeks" : range === "month" ? "last 12 months" : "last 5 years"],
          ["Orders", num(totalOrders), "same period"],
          [range === "week" ? "This week" : range === "month" ? "This month" : "This year", money(last, cur), change == null ? "—" : `${change >= 0 ? "▲" : "▼"} ${Math.abs(change)}% vs previous`],
          ["Still to collect", money(outstanding, cur), "unpaid balances"]].map(([k, v, s]) => (
          <div key={k} className={CARD}><div className="text-[13px] text-ink-3">{k}</div><div className="mt-1 text-[22px] font-bold tabular lg:text-[26px]">{v}</div><div className="text-[12px] text-ink-3">{s}</div></div>
        ))}
      </div>

      <div className={CARD}><LineChart points={points} cur={cur} /></div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={CARD}>
          <h2 className="font-bold">How clients pay</h2>
          {byMethod.length === 0 ? <p className="mt-3 text-sm text-ink-3">No payments yet.</p> : <ul className="mt-3 space-y-3">{byMethod.map(([k, v]) => (
            <li key={k}><div className="flex justify-between text-[14px]"><span>{METHOD[k] || k}</span><b className="tabular">{money(v, cur)}</b></div><div className="mt-1 h-2 rounded-full bg-[#e8eefe]"><div className="h-2 rounded-full bg-[#1d4fc4]" style={{ width: `${(v / methodTotal) * 100}%` }} /></div></li>
          ))}</ul>}
        </div>
        <div className={CARD}>
          <div className="flex items-center justify-between"><h2 className="font-bold">In the factory now</h2><Link href="/admin/board" className="text-sm font-semibold text-blue">Production board →</Link></div>
          {pipeline.length === 0 ? <p className="mt-3 text-sm text-ink-3">Nothing in production.</p> : <div className="mt-3 flex flex-wrap gap-2">{pipeline.map(([k, v]) => <span key={k} className="rounded-[10px] bg-[#e8eefe] px-3 py-2 text-[14px]"><b>{v}</b> {STATUS_LABEL[k as Order["status"]] || k}</span>)}</div>}
        </div>
      </div>

      {unmatched.length > 0 && (
        <div className={`${CARD} ring-2 ring-[#fec300]`}>
          <h2 className="font-bold">Unmatched payments</h2>
          <p className="text-sm text-ink-3">Paid to your paybill with an account number that isn&apos;t an order. Pick the order to match it and send the invoice.</p>
          <ul className="mt-3 divide-y divide-line">{unmatched.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1"><b className="tabular">{money(p.amount, cur)}</b> · {p.payer_name || p.phone} · <span className="text-ink-3">{p.receipt} · account “{p.raw?.BillRefNumber || "—"}” · {timeAgo(p.created_at)}</span></div>
              <select className="input !w-auto" value={pick[p.id] || ""} onChange={(e) => setPick({ ...pick, [p.id]: e.target.value })}>
                <option value="">Choose order…</option>
                {live.filter((o) => Number(o.amount_paid) < Number(o.total)).slice(0, 80).map((o) => <option key={o.id} value={o.id}>{o.order_no} · {o.customer_name || o.business_name} · {money(Number(o.total) - Number(o.amount_paid), cur)} due</option>)}
              </select>
              <button className="btn btn-ink btn-sm" onClick={() => match(p.id)}><Link2 className="h-4 w-4" /> Match</button>
            </li>
          ))}</ul>
        </div>
      )}

      <div className={CARD}>
        <h2 className="font-bold">Invoices</h2>
        <p className="text-sm text-ink-3">Created automatically the moment a payment lands, and emailed to the client.</p>
        {invoices === null ? <div className="skel mt-3 h-24 rounded-xl" /> : invoices.length === 0 ? <p className="mt-3 text-sm text-ink-3">No invoices yet. The first M-Pesa payment creates one.</p> : (
          <ul className="mt-3 divide-y divide-line">{invoices.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-3 py-2.5 text-[14px]">
              <FileText className="h-4 w-4 text-blue" /><b>{v.invoice_no}</b>
              <span className="min-w-0 flex-1 truncate text-ink-3">{v.vb_orders?.order_no} · {v.vb_orders?.business_name || v.vb_orders?.customer_name} · {METHOD[v.method] || v.method} {v.receipt ? `· ${v.receipt}` : ""}</span>
              <b className="tabular">{money(v.amount, cur)}</b>
              <Link href={`/invoice/${v.id}`} target="_blank" className="btn btn-line btn-sm">Open</Link>
            </li>
          ))}</ul>
        )}
      </div>
    </div>
  );
}
