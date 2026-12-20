"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Circle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { money, num, PAYMENT_LABEL, payTone, PRINT_FLOW, STATUS_LABEL, statusTone, timeAgo } from "@/lib/format";
import type { SecureSettings } from "@/lib/types";
import { Badge } from "@/components/ui";
import OrderDrawer from "@/components/admin/OrderDrawer";

const PRODUCTION = ["approved", "plate_making", "printing", "converting", "packing", "ready", "dispatched"];

function RevenueChart({ days }: { days: { date: Date; value: number; count: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.value));
  const W = 720, H = 200, padL = 0, padB = 24, gap = 2;
  const bw = (W - padL) / days.length;
  const ticks = [0, 0.5, 1].map((t) => t * max);
  const h = hover != null ? days[hover] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[200px] w-full" role="img" aria-label="Order value per day, last 30 days" onMouseLeave={() => setHover(null)}>
        {ticks.map((t, i) => <line key={i} x1={0} x2={W} y1={(H - padB) * (1 - t / max)} y2={(H - padB) * (1 - t / max)} stroke="#eeeaf5" strokeWidth={1} />)}
        {days.map((d, i) => {
          const bh = d.value > 0 ? Math.max(3, ((H - padB) * d.value) / max) : 0;
          const x = padL + i * bw + gap / 2, y = H - padB - bh;
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0}>
              <rect x={x - gap / 2} y={0} width={bw} height={H - padB} fill="transparent" />
              {bh > 0 && <path d={`M${x},${H - padB} V${y + 4} Q${x},${y} ${x + 4},${y} H${x + bw - gap - 4} Q${x + bw - gap},${y} ${x + bw - gap},${y + 4} V${H - padB} Z`} fill="#731eff" opacity={hover == null || hover === i ? 1 : 0.45} />}
            </g>
          );
        })}
        <line x1={0} x2={W} y1={H - padB} y2={H - padB} stroke="#c9c6d1" strokeWidth={1} />
        {[0, Math.floor(days.length / 2), days.length - 1].map((i) => (
          <text key={i} x={padL + i * bw + bw / 2} y={H - 6} textAnchor={i === 0 ? "start" : i === days.length - 1 ? "end" : "middle"} fontSize={11} fill="#7f7f7f">{days[i].date.toLocaleDateString("en-KE", { day: "numeric", month: "short" })}</text>
        ))}
      </svg>
      {h && hover != null && (
        <div className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-xl bg-ink px-3 py-2 text-xs text-white shadow-lg" style={{ left: `${((hover + 0.5) / days.length) * 100}%` }}>
          <div className="font-semibold">{h.date.toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" })}</div>
          <div className="tabular">{money(h.value)} · {h.count} order{h.count === 1 ? "" : "s"}</div>
        </div>
      )}
      <div className="sr-only">
        <table><thead><tr><th>Date</th><th>Order value</th><th>Orders</th></tr></thead><tbody>{days.map((d) => <tr key={d.date.toISOString()}><td>{d.date.toDateString()}</td><td>{d.value}</td><td>{d.count}</td></tr>)}</tbody></table>
      </div>
    </div>
  );
}

export default function Overview() {
  const orders = useAdmin((s) => s.orders);
  const customers = useAdmin((s) => s.customers);
  const products = useAdmin((s) => s.products);
  const settings = useApp((s) => s.settings);
  const [secure, setSecure] = useState<SecureSettings | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => { supabase.from("vb_secure_settings").select("*").eq("id", 1).single().then(({ data }) => setSecure(data as SecureSettings)); }, []);

  const stats = useMemo(() => {
    const list = (orders || []).filter((o) => o.status !== "cancelled");
    const since = Date.now() - 30 * 86400000;
    const recent = list.filter((o) => new Date(o.created_at).getTime() >= since);
    const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 29 + i); return { date: d, value: 0, count: 0 }; });
    recent.forEach((o) => { const d = new Date(o.created_at); d.setHours(0, 0, 0, 0); const slot = days.find((x) => x.date.getTime() === d.getTime()); if (slot) { slot.value += Number(o.total); slot.count++; } });
    const byStatus = PRINT_FLOW.map((s) => ({ s, n: list.filter((o) => o.kind === "print" && o.status === s).length }));
    const prodCount: Record<string, number> = {};
    recent.forEach((o) => { if (o.product_name) prodCount[o.product_name] = (prodCount[o.product_name] || 0) + 1; });
    return {
      collected: recent.reduce((a, o) => a + Number(o.amount_paid), 0),
      booked: recent.reduce((a, o) => a + Number(o.total), 0),
      count: recent.length,
      awaiting: list.filter((o) => ["unpaid", "failed"].includes(o.payment_status) && Number(o.amount_due_now) > 0),
      verify: list.filter((o) => o.payment_status === "pending" && o.payment_method === "mpesa_manual"),
      production: list.filter((o) => PRODUCTION.includes(o.status)).length,
      newCustomers: (customers || []).filter((c) => new Date(c.created_at).getTime() >= since).length,
      days, byStatus,
      top: Object.entries(prodCount).sort((a, b) => b[1] - a[1]).slice(0, 4),
    };
  }, [orders, customers]);

  const checklist = [
    { ok: (settings.notify_emails?.length || 0) > 0 || !!settings.support_email, label: "Email address for new-order alerts", href: "/admin/settings?tab=email" },
    { ok: !!secure?.resend_api_key, label: "Email sending key (Resend)", href: "/admin/settings?tab=email" },
    { ok: !!settings.mpesa_shortcode, label: "M-Pesa paybill or till number", href: "/admin/settings?tab=payments" },
    { ok: !!settings.phone || !!settings.whatsapp, label: "Phone and WhatsApp number", href: "/admin/settings?tab=business" },
    { ok: !!products && products.length > 0, label: "Products and prices", href: "/admin/products" },
  ];
  const setupLeft = checklist.filter((c) => !c.ok).length;
  const maxStage = Math.max(1, ...stats.byStatus.map((x) => x.n));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="display-md text-[30px] lg:text-[38px]">Dashboard</h1><p className="text-ink-3">{new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening"}. Here is the last 30 days.</p></div>
        <Link href="/admin/orders" className="btn btn-primary btn-sm">All orders</Link>
      </div>

      {setupLeft > 0 && (
        <section className="rounded-3xl border-[1.5px] border-gold/60 bg-[#fffaf0] p-5">
          <div className="flex items-center gap-2 font-bold"><AlertCircle className="h-5 w-5 text-gold-deep" /> Finish setup · {setupLeft} left</div>
          <p className="mt-1 text-sm text-ink-2">Once these are filled in, payments, emails and alerts connect automatically.</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {checklist.map((c) => (
              <li key={c.label}><Link href={c.href} className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold hover:ring-1 hover:ring-gold">{c.ok ? <CheckCircle2 className="h-4 w-4 text-ok" /> : <Circle className="h-4 w-4 text-ink-3" />}<span className={c.ok ? "text-ink-3 line-through" : ""}>{c.label}</span></Link></li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Collected", value: money(stats.collected, settings.currency), sub: `of ${money(stats.booked, settings.currency)} ordered` },
          { label: "Orders", value: num(stats.count), sub: `${num(stats.newCustomers)} new customers` },
          { label: "In production", value: num(stats.production), sub: "approved to dispatched" },
          { label: "Awaiting payment", value: num(stats.awaiting.length), sub: money(stats.awaiting.reduce((a, o) => a + Number(o.amount_due_now) - Number(o.amount_paid), 0), settings.currency) },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl bg-white p-4 border border-ink shadow-[3px_3px_0_#191919] lg:p-5">
            <div className="text-sm text-ink-3">{k.label}</div>
            <div className="mt-1 text-[22px] font-extrabold tabular wide lg:text-[26px]">{orders ? k.value : <span className="skel inline-block h-7 w-24 rounded" />}</div>
            <div className="mt-0.5 text-xs text-ink-3">{k.sub}</div>
          </div>
        ))}
      </section>

      {stats.verify.length > 0 && (
        <section className="rounded-2xl bg-warn-soft p-4">
          <div className="font-bold text-warn">{stats.verify.length} M-Pesa payment{stats.verify.length > 1 ? "s" : ""} to verify</div>
          <div className="mt-2 flex flex-wrap gap-2">{stats.verify.map((o) => <button key={o.id} className="btn btn-line btn-sm" onClick={() => setOpen(o.id)}>{o.order_no} · {o.mpesa_receipt}</button>)}</div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="rounded-[18px] bg-white p-5 border border-ink shadow-[3px_3px_0_#191919]">
          <h2 className="font-bold">Order value per day</h2>
          <div className="mt-4">{orders ? <RevenueChart days={stats.days} /> : <div className="skel h-[200px] rounded-xl" />}</div>
        </section>
        <section className="rounded-[18px] bg-white p-5 border border-ink shadow-[3px_3px_0_#191919]">
          <div className="flex items-center justify-between"><h2 className="font-bold">Print orders by stage</h2><Link href="/admin/board" className="text-sm font-semibold text-blue">Board</Link></div>
          <ul className="mt-4 space-y-2">
            {stats.byStatus.map(({ s, n }) => (
              <li key={s} className="grid grid-cols-[130px_1fr_32px] items-center gap-3 text-sm">
                <span className="truncate text-ink-2">{STATUS_LABEL[s]}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-mist"><span className="block h-full rounded-full bg-blue" style={{ width: `${(n / maxStage) * 100}%` }} /></span>
                <span className="text-right font-semibold tabular">{n}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="rounded-[18px] bg-white p-5 border border-ink shadow-[3px_3px_0_#191919]">
          <div className="flex items-center justify-between"><h2 className="font-bold">Latest orders</h2><span className="text-xs text-ink-3">Updates live</span></div>
          {orders && orders.length === 0 && <p className="mt-6 text-sm text-ink-3">No orders yet. They appear here the moment a customer sends one.</p>}
          <ul className="mt-3 divide-y divide-line">
            {(orders || []).slice(0, 8).map((o) => (
              <li key={o.id}>
                <button onClick={() => setOpen(o.id)} className="flex w-full items-center gap-3 py-3 text-left">
                  <span className="checker grid h-12 w-10 shrink-0 place-items-center overflow-hidden rounded-lg">{o.preview_url && <img src={o.preview_url} alt="" className="max-h-full max-w-full" />}</span>
                  <span className="min-w-0 flex-1"><span className="block font-bold tabular">{o.order_no} <span className="font-normal text-ink-3">· {o.customer_name}</span></span><span className="block truncate text-xs text-ink-3">{o.product_name || o.kind} · {timeAgo(o.created_at)}</span></span>
                  <span className="hidden flex-col items-end gap-1 sm:flex"><Badge tone={statusTone(o.status)}>{STATUS_LABEL[o.status]}</Badge><Badge tone={payTone(o.payment_status)}>{PAYMENT_LABEL[o.payment_status]}</Badge></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-[18px] bg-white p-5 border border-ink shadow-[3px_3px_0_#191919]">
          <h2 className="font-bold">Most ordered</h2>
          {stats.top.length === 0 ? <p className="mt-4 text-sm text-ink-3">Shows once orders come in.</p> : (
            <ol className="mt-3 space-y-2.5">{stats.top.map(([name, n]) => <li key={name} className="flex justify-between text-sm"><span>{name}</span><span className="font-semibold tabular">{n}</span></li>)}</ol>
          )}
        </section>
      </div>

      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
