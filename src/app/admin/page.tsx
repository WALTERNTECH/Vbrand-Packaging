"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Box, Image as ImageIcon, Plus, ShoppingCart } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { money, num, PAYMENT_LABEL, payTone, PRINT_FLOW, STATUS_LABEL, statusTone, timeAgo } from "@/lib/format";
import type { SecureSettings } from "@/lib/types";
import { Badge } from "@/components/ui";
import { CARD, inFactory, NavyTable, PageHead, Stats, TD, Thumb, toPrice } from "@/components/admin/ui";
import OrderDrawer from "@/components/admin/OrderDrawer";
import { Cart, Doc, Home, Lorry, People, Plant, Purse, Stock } from "@/components/admin/icons";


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
        {ticks.map((t, i) => <line key={i} x1={0} x2={W} y1={(H - padB) * (1 - t / max)} y2={(H - padB) * (1 - t / max)} stroke="#e3e9f6" strokeWidth={1} />)}
        {days.map((d, i) => {
          const bh = d.value > 0 ? Math.max(3, ((H - padB) * d.value) / max) : 0;
          const x = padL + i * bw + gap / 2, y = H - padB - bh;
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0}>
              <rect x={x - gap / 2} y={0} width={bw} height={H - padB} fill="transparent" />
              {bh > 0 && <path d={`M${x},${H - padB} V${y + 4} Q${x},${y} ${x + 4},${y} H${x + bw - gap - 4} Q${x + bw - gap},${y} ${x + bw - gap},${y + 4} V${H - padB} Z`} fill="#1d4fc4" opacity={hover == null || hover === i ? 1 : 0.45} />}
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
  const products = useAdmin((s) => s.products);
  const settings = useApp((s) => s.settings);
  const [secure, setSecure] = useState<SecureSettings | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [clients, setClients] = useState<number | null>(null);
  const [lowStock, setLowStock] = useState(0);
  useEffect(() => {
    supabase.from("vb_clients").select("id", { count: "exact", head: true }).then(({ count }) => setClients(count));
    supabase.from("vb_stock").select("quantity, reorder_at").then(({ data }) => setLowStock((data || []).filter((x) => Number(x.quantity) <= Number(x.reorder_at)).length));
  }, []);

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
      verify: list.filter((o) => o.payment_status === "pending" && o.payment_method === "mpesa_manual"),
      days, byStatus,
      sold: prodCount,
    };
  }, [orders]);

  const checklist = [
    { ok: (settings.notify_emails?.length || 0) > 0 || !!settings.support_email, label: "Email address for new-order alerts", href: "/admin/settings?tab=email" },
    { ok: !!secure?.resend_api_key, label: "Email sending key (Resend)", href: "/admin/settings?tab=email" },
    { ok: !!settings.mpesa_shortcode, label: "M-Pesa paybill or till number", href: "/admin/settings?tab=payments" },
    { ok: !!settings.phone || !!settings.whatsapp, label: "Phone and WhatsApp number", href: "/admin/settings?tab=business" },
    { ok: !!products && products.length > 0, label: "Products and prices", href: "/admin/products" },
  ];
  const setupLeft = checklist.filter((c) => !c.ok).length;
  const maxStage = Math.max(1, ...stats.byStatus.map((x) => x.n));

  const v = (n: number) => (orders ? num(n) : "…");
  const h = new Date().getHours();
  const todo = [
    { icon: Doc, label: "Quotes to price", n: (orders || []).filter(toPrice).length, href: "/admin/quotations" },
    { icon: Purse, label: "M-Pesa payments to verify", n: stats.verify.length, href: "/admin/orders" },
    { icon: ImageIcon, label: "Artwork to check", n: (orders || []).filter((o) => o.status === "artwork_review").length, href: "/admin/board" },
    { icon: Lorry, label: "Orders ready to send", n: (orders || []).filter((o) => o.kind === "print" && o.status === "ready").length, href: "/admin/deliveries" },
    { icon: Stock, label: "Stock running low", n: lowStock, href: "/admin/inventory" },
  ];
  const pic = (id: string | null) => products?.find((p) => p.id === id)?.image_url;

  return (
    <div className="space-y-4">
      <PageHead icon={Home} title="Dashboard" sub={`${h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}. ${new Date().toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long" })}`}>
        <Link href="/admin/customers?add" className="btn btn-primary"><Plus className="h-4 w-4" /> Add Customer</Link>
        <Link href="/admin/orders" className="btn btn-out"><ShoppingCart className="h-4 w-4" /> All Orders</Link>
      </PageHead>

      <Stats items={[
        { icon: People, label: "Total Customers", value: clients == null ? "…" : num(clients), href: "/admin/customers" },
        { icon: Box, label: "Products on Website", value: products ? num(products.filter((p) => p.active).length) : "…", href: "/admin/products" },
        { icon: Cart, label: "Active Orders", value: v((orders || []).filter((o) => !["delivered", "completed", "cancelled"].includes(o.status)).length), href: "/admin/orders" },
        { icon: Plant, label: "In Manufacturing", value: v((orders || []).filter(inFactory).length), href: "/admin/board" },
        { icon: Purse, label: "Received (30 Days)", value: orders ? money(stats.collected, settings.currency) : "…", href: "/admin/business" },
      ]} />

      <div className="grid gap-4 xl:grid-cols-[1fr_330px]">
        <div className="min-w-0 space-y-2">
          <NavyTable min={720} loading={!orders} head={["#", "Customer", "Product", "Quantity", `Total (${settings.currency})`, "Stage", "Payment"]}
            empty={orders && !orders.length ? <><p className="text-[16px] font-semibold text-ink">No orders yet</p><p>Orders and quote requests from the website appear here straight away.</p></> : undefined}>
            {(orders || []).slice(0, 8).map((o, i) => (
              <tr key={o.id} onClick={() => setOpen(o.id)} className="cursor-pointer hover:bg-mist/60">
                <td className={`${TD} text-center font-bold`}>{i + 1}</td>
                <td className={`${TD} border-l`}><button className="text-left"><span className="block text-[15px] font-bold">{o.customer_name}</span><span className="block text-[12px] text-ink-3">{o.order_no} · {timeAgo(o.created_at)}</span></button></td>
                <td className={`${TD} border-l`}><span className="flex items-center gap-2.5"><Thumb src={pic(o.product_id) || o.preview_url} /><span className="font-semibold">{o.product_name || o.kind}</span></span></td>
                <td className={`${TD} border-l tabular`}>{o.quantity ? num(o.quantity) : "—"}</td>
                <td className={`${TD} border-l font-bold tabular`}>{toPrice(o) ? <Badge tone="warn">To price</Badge> : num(o.total)}</td>
                <td className={`${TD} border-l`}><Badge tone={statusTone(o.status)} dot>{STATUS_LABEL[o.status]}</Badge></td>
                <td className={`${TD} border-l`}><Badge tone={payTone(o.payment_status)}>{PAYMENT_LABEL[o.payment_status]}</Badge></td>
              </tr>
            ))}
          </NavyTable>
        </div>
        <section className={CARD}>
          <h2 className="text-[16px] font-bold">Waiting for You</h2>
          <ul className="mt-2 space-y-1.5">{todo.map((x) => (
            <li key={x.label}><Link href={x.href} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-semibold transition ${x.n ? "bg-[#fff4cc] hover:bg-[#ffe99a]" : "bg-mist text-ink-3 hover:bg-[#e8eefe]"}`}><x.icon className={`h-5 w-5 ${x.n ? "text-[#a86a00]" : "text-[#8fa3d0]"}`} />{x.label}<b className="ml-auto text-[16px] tabular">{orders ? x.n : "…"}</b></Link></li>
          ))}</ul>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_330px]">
        <section className={CARD}>
          <h2 className="text-[16px] font-bold">Order Value per Day</h2>
          <div className="mt-3">{orders ? <RevenueChart days={stats.days} /> : <div className="skel h-[200px] rounded-xl" />}</div>
        </section>
        <section className={CARD}>
          <div className="flex items-center justify-between"><h2 className="text-[16px] font-bold">Orders by Stage</h2><Link href="/admin/board" className="text-sm font-semibold text-blue">Open</Link></div>
          <ul className="mt-3 space-y-2">
            {stats.byStatus.map(({ s, n }) => (
              <li key={s} className="grid grid-cols-[122px_1fr_24px] items-center gap-2.5 text-[13px]">
                <span className="truncate text-ink-2">{STATUS_LABEL[s]}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-[#e8eefe]"><span className="block h-full rounded-full bg-[#fec300]" style={{ width: `${(n / maxStage) * 100}%` }} /></span>
                <span className="text-right font-bold tabular">{n}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className={CARD}>
        <div className="flex items-center justify-between"><h2 className="text-[16px] font-bold">Products</h2><Link href="/admin/products" className="text-sm font-semibold text-blue">Manage</Link></div>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {(products || []).filter((p) => p.active).slice(0, 10).map((p) => (
            <Link key={p.id} href="/admin/products" className="group overflow-hidden rounded-lg ring-1 ring-line transition hover:-translate-y-0.5 hover:ring-[#1d4fc4]">
              <span className="block aspect-[2/1] overflow-hidden bg-mist">{p.image_url && <img src={p.image_url} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />}</span>
              <span className="flex items-center justify-between gap-2 px-2.5 py-2 text-[13px] font-semibold leading-tight">{p.name}{stats.sold[p.name] > 0 && <span className="shrink-0 rounded-full bg-[#fec300] px-1.5 text-[12px] tabular" title="Orders in the last 30 days">{stats.sold[p.name]}</span>}</span>
            </Link>
          ))}
        </div>
      </section>

      {setupLeft > 0 && secure && (
        <section className={CARD}>
          <h2 className="flex items-center gap-2 text-[16px] font-bold"><AlertCircle className="h-5 w-5 text-gold-deep" /> Finish Setup · {setupLeft} left</h2>
          <div className="mt-2.5 flex flex-wrap gap-2">{checklist.filter((c) => !c.ok).map((c) => <Link key={c.label} href={c.href} className="rounded-lg bg-[#fff4cc] px-3 py-2 text-[13.5px] font-semibold hover:bg-[#ffe99a]">{c.label}</Link>)}</div>
        </section>
      )}

      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
