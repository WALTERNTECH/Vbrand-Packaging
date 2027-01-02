"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Box, Check, CircleCheck, Eye, Flame, Info, Layers, LayoutGrid, List, Package, Pencil, Settings, ShoppingBag, Sticker, Tag, Cylinder } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin, useCanProducts, useSeesPoints } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { useCats } from "@/lib/categories";
import { num } from "@/lib/format";
import { isOrder, isQuote, quoteState, daysLeft, dueOf, dueText, isOpen, POINTS, progressOf, STAGE, stageOf } from "@/lib/ops";
import { loadClients, type Client } from "@/lib/clients";
import type { SecureSettings } from "@/lib/types";
import { Act, NavyTable, PageHead, Stats, TD, Thumb, TopSearch, toPrice } from "@/components/admin/ui";
import { Bars, Bolt, Cart, Doc, Letter, Lorry, People, Person, Pie, Plant } from "@/components/admin/icons";
import OrderDrawer from "@/components/admin/OrderDrawer";

const PANEL = "rounded-xl bg-white p-3 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]";
const H = ({ icon: I, children }: { icon: typeof Box; children: React.ReactNode }) => <h2 className="flex items-center gap-2 whitespace-nowrap text-[16px] font-bold sm:text-[17px] xl:text-[15.5px] 2xl:gap-2.5 2xl:text-[19px]"><I className="h-6 w-6 shrink-0 text-[#012056]" />{children}</h2>;
const DONUT = [{ k: "new", l: "New Orders", c: "#fec300" }, { k: "production", l: "In Production", c: "#1a962c" }, { k: "packaging", l: "Packaging", c: "#1a78f0" }, { k: "ready", l: "Ready for Delivery", c: "#ff8a0a" }, { k: "out", l: "Out for Delivery", c: "#0b2f86" }, { k: "done", l: "Delivered", c: "#9b5de5" }] as const;
const CATS = [["Polybags & Sacks", "Polybags", ShoppingBag], ["Films & Laminates", "Laminates", Cylinder], ["Labels & Stickers", "Labels & Stickers", Sticker], ["Boxes (Die-Cut)", "Boxes (Die-Cut)", Box], ["Printed Rolls", "Printed Rolls", Cylinder], ["Pouches", "Pouches", ShoppingBag], ["Tags & Labels", "Tags & Labels", Tag], ["3D Prints", "3D Prints", Box]] as const;
const rank = (k: string | null) => { const i = CATS.findIndex(([x]) => x === k); return i < 0 ? 99 : i; };
const PTC = ["#1a962c", "#1a78f0", "#9b5de5", "#ff7a0a", "#fec300"];
const POINT_ICON: Record<string, typeof Box> = { Flexo: Plant, "Die-Cut": Cylinder, Digital: Tag, Lamination: Layers, Labels: Sticker };
const DAY = 864e5;

function Months({ data }: { data: { label: string; n: number }[] }) {
  const top = Math.max(5, ...data.map((d) => d.n)), step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000].find((s) => top / s <= 5) || 10000, max = Math.ceil(top / step) * step;
  const W = 330, h = 128, x0 = 30, w = (W - x0) / data.length;
  return (
    <svg viewBox={`0 0 ${W} 158`} className="mt-2 w-full" role="img" aria-label={`Orders per month: ${data.map((d) => `${d.label} ${d.n}`).join(", ")}`}>
      <defs><linearGradient id="bb" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0f7af5" /><stop offset="1" stopColor="#0b44b8" /></linearGradient><linearGradient id="bo" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ffa11a" /><stop offset="1" stopColor="#ff7a00" /></linearGradient></defs>
      {Array.from({ length: Math.round(max / step) + 1 }, (_, i) => { const y = 8 + h * (1 - (i * step) / max); return <g key={i}><line x1={x0} x2={W} y1={y} y2={y} stroke={i ? "#e3e9f6" : "#a9b6d3"} /><text x={x0 - 6} y={y + 4} textAnchor="end" fontSize="12" fill="#0b1d45">{i * step}</text></g>; })}
      <line x1={x0} x2={x0} y1={8} y2={8 + h} stroke="#a9b6d3" />
      {data.map((d, i) => { const b = Math.max(d.n ? 3 : 0, (h * d.n) / max); return <g key={i}><rect x={x0 + i * w + w * 0.14} y={8 + h - b} width={w * 0.72} height={b} rx="3" fill={i === data.length - 1 ? "url(#bo)" : "url(#bb)"}><title>{`${d.label}: ${d.n} orders`}</title></rect><text x={x0 + i * w + w / 2} y={152} textAnchor="middle" fontSize={data.length > 6 ? 9.5 : 12.5} fill="#0b1d45">{d.label}</text></g>; })}
    </svg>
  );
}

function Donut({ parts, total }: { parts: { c: string; n: number; l: string }[]; total: number }) {
  const R = 56, C = 2 * Math.PI * R; let off = 0;
  return (
    <svg viewBox="0 0 150 150" className="h-[128px] w-[128px] shrink-0 2xl:h-[136px] 2xl:w-[136px]" role="img" aria-label={`${total} orders: ${parts.map((p) => `${p.l} ${p.n}`).join(", ")}`}>
      <circle cx="75" cy="75" r={R} fill="none" stroke="#e3e9f6" strokeWidth="26" />
      {total > 0 && parts.filter((p) => p.n).map((p) => { const len = (p.n / total) * C, el = <circle key={p.l} cx="75" cy="75" r={R} fill="none" stroke={p.c} strokeWidth="26" strokeDasharray={`${Math.max(0, len - (len < C ? 1.5 : 0))} ${C}`} strokeDashoffset={-off} transform="rotate(-90 75 75)" />; off += len; return el; })}
      <text x="75" y="78" textAnchor="middle" fontSize="26" fontWeight="700" fill="#0b1d45">{num(total)}</text><text x="75" y="95" textAnchor="middle" fontSize="14" fontWeight="600" fill="#0b1d45">Orders</text>
    </svg>
  );
}

export default function Dashboard() {
  const router = useRouter();
  const orders = useAdmin((s) => s.orders), products = useAdmin((s) => s.products), info = useAdmin((s) => s.info);
  const settings = useApp((s) => s.settings), profile = useApp((s) => s.profile);
  const [clients, setClients] = useState<Client[] | null>(null);
  const [stock, setStock] = useState<{ name: string; quantity: number; reorder_at: number }[]>([]);
  // asked for on the website; and every quotation a customer said yes to
  const allQuotes = (orders || []).filter(isQuote), asked = allQuotes.filter((o) => !!o.request || !!o.user_id), took = allQuotes.filter((o) => ["accepted", "converted"].includes(quoteState(o)));
  const sees = useSeesPoints(), can = useCanProducts(), groups = useCats();
  const [secure, setSecure] = useState<SecureSettings | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [span, setSpan] = useState(6);
  const [q, setQ] = useState("");
  useEffect(() => {
    loadClients().then(setClients).catch(() => setClients([]));
    supabase.from("vb_stock").select("name, quantity, reserved, reorder_at").then(({ data }) => setStock((data || []).map((x) => ({ ...x, quantity: Number(x.quantity) - Number(x.reserved || 0) }))));
    supabase.from("vb_secure_settings").select("*").eq("id", 1).maybeSingle().then(({ data }) => setSecure(data as SecureSettings));
  }, []);

  const d = useMemo(() => {
    const all = (orders || []).filter((o) => o.status !== "cancelled" && isOrder(o)), now = new Date();
    const months = Array.from({ length: span }, (_, i) => { const s = new Date(now.getFullYear(), now.getMonth() - (span - 1 - i), 1), e = new Date(s.getFullYear(), s.getMonth() + 1, 1); return { label: s.toLocaleDateString("en-GB", { month: "short" }), n: all.filter((o) => { const t = new Date(o.created_at); return t >= s && t < e; }).length }; });
    const parts = DONUT.map((x) => ({ ...x, n: all.filter((o) => stageOf(o) === x.k).length })).filter((x) => x.n || ["production", "packaging", "ready", "done"].includes(x.k));
    const total = parts.reduce((a, x) => a + x.n, 0);
    const withShelf = all.filter((o) => o.product_id && info[o.product_id]?.shelf);
    const cats = [...groups].sort((a, b) => rank(a.kind) - rank(b.kind)).map((c) => { const k = CATS.find(([x]) => x === c.kind); return { l: k && c.name === c.kind ? k[1] as string : c.name, icon: k ? k[2] : Tag, n: withShelf.filter((o) => info[o.product_id!]!.shelf === c.name).length }; }).sort((a, b) => b.n - a.n), main = cats.slice(0, 4), other = cats.slice(4).reduce((a, c) => a + c.n, 0);
    const pct = (n: number) => (withShelf.length ? Math.round((n / withShelf.length) * 100) : 0);
    const top = [...main.map((c) => ({ ...c, p: pct(c.n) })), { l: "Others", icon: LayoutGrid, n: other, p: pct(other) }];
    // people who may not see where things are made get the same bars by product group
    const at = (id: string) => (sees ? info[id]?.production_point : info[id]?.shelf), used = sees ? [...new Set([...POINTS.slice(0, 4), ...Object.values(info).map((i) => i.production_point).filter(Boolean) as string[]])] : groups.map((c) => c.name);
    const points = used.map((l) => { const mine = all.filter((o) => ["production", "packaging", "ready"].includes(stageOf(o)) && o.product_id && at(o.product_id) === l); return { l, n: mine.length, p: mine.length ? Math.round(mine.reduce((a, o) => a + progressOf(o), 0) / mine.length) : 0 }; }).slice(0, 5);
    return { all, months, parts, total, top, points };
  }, [orders, info, span, sees, groups]);

  /** Last 30 days against the 30 before. Nothing is shown until there is something to compare with. */
  const trend = (dates: (string | undefined)[]) => { const t = Date.now(), c = (a: number, b: number) => dates.filter((x) => { const g = x ? (t - new Date(x).getTime()) / DAY : -1; return g >= a && g < b; }).length; const was = c(30, 60); return was ? Math.round(((c(0, 30) - was) / was) * 100) : null; };
  const delivery = useMemo(() => {
    const ps = (clients || []).flatMap((c) => c.products).filter((p) => p.days_min != null || p.days_max != null);
    const from = ps.length ? ps.map((p) => [Number(p.days_min ?? p.days_max), Number(p.days_max ?? p.days_min)]) : (products || []).filter((p) => p.active).map((p) => (p.lead_time?.match(/\d+/g) || []).map(Number)).filter((x) => x.length).map((x) => [Math.min(...x), Math.max(...x)]);
    if (!from.length) return "—";
    const avg = (i: number) => Math.round(from.reduce((a, x) => a + x[i], 0) / from.length), a = avg(0), b = avg(1);
    return a === b ? `${a} Days` : `${a} – ${b} Days`;
  }, [clients, products]);
  const v = (x: unknown, n: number) => (x ? num(n) : "…");
  const live = d.all.filter(isOpen);
  const client = (o: { client_id?: string | null; business_name: string | null; customer_name: string | null }) => clients?.find((c) => c.id === o.client_id) || clients?.find((c) => (o.business_name && c.company?.toLowerCase() === o.business_name.toLowerCase()) || (!o.business_name && c.name.toLowerCase() === o.customer_name?.toLowerCase()));

  const soon = live.filter((o) => { const n = daysLeft(dueOf(o, products).date); return n >= 0 && n <= 3; }).length, late = live.filter((o) => daysLeft(dueOf(o, products).date) < 0).length;
  const low = [...stock.filter((s) => Number(s.reorder_at) > 0 && Number(s.quantity) <= Number(s.reorder_at)).map((s) => s.name), ...(products || []).filter((p) => { const i = info[p.id]; return i?.stock != null && i.low_at != null && Number(i.stock) <= Number(i.low_at); }).map((p) => p.name)];
  const s = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const quotes = (orders || []).filter(toPrice).length, waiting = (orders || []).filter((o) => isQuote(o) && ["sent", "pending"].includes(quoteState(o))).length, verify = (orders || []).filter((o) => o.payment_status === "pending" && o.payment_method === "mpesa_manual").length, art = live.filter((o) => o.status === "artwork_review").length;
  const setup = secure ? [!settings.mpesa_shortcode && "M-Pesa details", !(secure.resend_api_key || (secure as any).smtp_pass) && "Email sending", !settings.google_review_url && "Google review link"].filter(Boolean) as string[] : [];
  const alerts = [
    late && { i: Flame, c: "bg-[#e4283c]", t: `${s(late, "Order")} overdue`, h: "/admin/orders" }, soon && { i: Flame, c: "bg-[#f0432c]", t: `${s(soon, "Order")} due in 0–3 days`, h: "/admin/orders" },
    settings.low_stock_alerts !== false && low.length && { i: AlertTriangle, c: "bg-[#ffb700] !text-[#0b1d45]", t: `Low stock: ${low.slice(0, 2).join(", ")}${low.length > 2 ? ` +${low.length - 2}` : ""}`, h: "/admin/inventory" },
    verify && { i: Info, c: "bg-[#e07a00]", t: `${s(verify, "M-Pesa payment")} to verify`, h: "/admin/accounting" }, quotes && { i: Info, c: "bg-[#1560e0]", t: `${s(quotes, "Quotation")} to price`, h: "/admin/quotations" },
    waiting && { i: Info, c: "bg-[#1560e0]", t: `${s(waiting, "Quotation")} awaiting approval`, h: "/admin/quotations" }, art && { i: Info, c: "bg-[#1560e0]", t: `${s(art, "Artwork")} to check`, h: "/admin/board" },
    setup.length && { i: Info, c: "bg-[#6b7690]", t: `Finish setup: ${setup.join(", ")}`, h: "/admin/settings" },
  ].filter(Boolean) as { i: typeof Box; c: string; t: string; h: string }[];

  const t = q.trim().toLowerCase(), hit = (...x: (string | null | undefined)[]) => x.some((y) => y?.toLowerCase().includes(t));
  const found = t.length < 2 ? null : [
    ...(clients || []).filter((c) => hit(c.name, c.company, c.phone, c.email)).slice(0, 4).map((c) => ({ k: c.id!, i: People, t: c.company || c.name, d: c.company ? c.name : c.phone || "Customer", go: () => router.push(`/admin/customers?q=${encodeURIComponent(c.company || c.name)}`) })),
    ...(orders || []).filter((o) => hit(o.order_no, o.customer_name, o.business_name, o.customer_phone, o.product_name)).slice(0, 5).map((o) => ({ k: o.id, i: Cart, t: o.order_no, d: `${o.business_name || o.customer_name} · ${o.product_name || ""}`, go: () => setOpen(o.id) })),
    ...(products || []).filter((p) => hit(p.name, p.category, info[p.id]?.sku)).slice(0, 4).map((p) => ({ k: p.id, i: Box, t: p.name, d: info[p.id]?.sku || p.category, go: () => router.push(`/admin/products?q=${encodeURIComponent(p.name)}`) })),
  ];
  const chip = (o: (typeof d.all)[number]) => { const k = stageOf(o), x = STAGE[k]; const [cls, I, l] = k === "packaging" ? ["bg-[#cddcff] text-[#0b1d45]", Package, "Packaging"] as const : k === "ready" ? ["bg-[#ffdfae] text-[#0b1d45]", Lorry, "Ready for Delivery"] as const : k === "done" ? ["bg-[#dcc8fa] text-[#0b1d45]", Check, "Delivered"] as const : k === "production" ? [x.chip, Settings, x.label] as const : [x.chip, x.icon, x.label] as const; return <span className={`flex items-center gap-1.5 2xl:min-w-[126px] whitespace-nowrap rounded-md px-2.5 py-1 text-[13.5px] font-semibold ${cls}`}><I className={`h-[18px] w-[18px] ${k === "ready" ? "text-[#a14a00]" : x.ic}`} />{l}</span>; };
  const quick = "flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-lg text-[14px] font-bold ring-1 transition hover:-translate-y-0.5";

  return (
    <div className="fit-z space-y-2.5">
      <PageHead icon={Person} round title={`Welcome back, ${profile?.full_name || "VBrand Admin"}`} sub="Overview of customers, orders, production and deliveries." search={
        <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setQ(""); }}><TopSearch value={q} onChange={setQ} placeholder="Search customers, orders, products…" />
          {found && <div className="absolute inset-x-0 z-50 mt-1.5 max-h-[60vh] overflow-y-auto rounded-xl bg-white shadow-[0_18px_40px_-12px_rgba(1,32,86,.55)] ring-1 ring-line">{found.length ? found.map((r) => <button key={r.k} onClick={() => { setQ(""); r.go(); }} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-mist"><r.i className="h-5 w-5 shrink-0 text-[#1560e0]" /><span className="min-w-0"><b className="block truncate text-[14.5px]">{r.t}</b><span className="block truncate text-[13px] text-ink-3">{r.d}</span></span></button>) : <p className="px-4 py-4 text-[14px] text-ink-3">Nothing found.</p>}</div>}</div>} />

      <Stats flip cols="xl:grid-cols-7 [&_svg]:xl:!h-9 [&_svg]:xl:!w-9 xl:[&>*]:!gap-2 xl:[&>*]:!px-2" items={[
        { icon: Letter, label: "Quotations Received", value: v(orders, asked.length), trend: trend(asked.map((o) => o.created_at)), href: "/admin/quotations?show=received" },
        { icon: CircleCheck, color: "text-[#0c8a1c]", label: "Quotations Accepted", value: v(orders, took.length), trend: trend(took.map((o) => o.created_at)), href: "/admin/quotations?show=accepted" },
        { icon: People, label: "Total Customers", value: v(clients, clients?.length || 0), trend: trend((clients || []).map((c) => c.created_at)), href: "/admin/customers" },
        { icon: Box, label: "Total Products", value: v(products, products?.length || 0), trend: trend((products || []).map((p) => p.created_at)), href: "/admin/products" },
        { icon: Cart, label: "Active Orders", value: v(orders, live.length), trend: trend(d.all.map((o) => o.created_at)), href: "/admin/orders" },
        sees ? { icon: Plant, label: "Manufacturing Points", value: v(products, new Set(Object.values(info).map((i) => i.production_point).filter(Boolean)).size), href: "/admin/board" } : { icon: Plant, label: "In Production", value: v(orders, d.all.filter((o) => ["production", "packaging"].includes(stageOf(o))).length), href: "/admin/board" },
        { icon: Lorry, label: "Avg. Delivery Time", value: products && clients ? delivery : "…", href: "/admin/deliveries" },
      ]} />

      <div className="grid gap-2.5 xl:grid-cols-[minmax(0,1fr)_268px] 2xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-2.5">
          <section className="relative flex min-h-[150px] items-center overflow-hidden rounded-xl bg-[#012a78] sm:min-h-[172px] 2xl:min-h-[210px]" aria-label="Packaging that makes lasting impressions">
            <img src="/media/admin/banner.webp" alt="VBrand sacks, bread bags, coffee bags, labels, boxes and film" className="absolute inset-y-0 right-0 h-full w-[60%] object-cover object-left sm:w-[62%]" style={{ maskImage: "linear-gradient(90deg,transparent,#000 14%)", WebkitMaskImage: "linear-gradient(90deg,transparent,#000 14%)" }} />
            <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#012a78] via-[#012a78]/80 to-transparent sm:via-transparent" />
            <svg aria-hidden viewBox="0 0 420 70" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-[44%] w-[42%]"><path d="M0 44C120 74 280 60 420 6 300 78 150 84 0 70z" fill="#ff8a0a" /><path d="M0 56C130 82 290 66 420 8V70H0z" fill="#0b44b8" /></svg>
            <p className="relative px-4 text-[20px] font-bold sm:px-5 italic leading-[1.15] text-white sm:text-[30px] 2xl:px-7 2xl:text-[38px]">Packaging that makes<br /><span className="text-[#ffc91a]">lasting impressions</span><svg aria-hidden viewBox="0 0 190 12" className="ml-14 mt-1 block w-[46%] sm:ml-20"><path d="M2 9C60 3 130 2 188 4 130 5 60 7 4 11z" fill="#ff9a0a" /></svg></p>
          </section>
          <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1.16fr)_minmax(0,1fr)]">
            <section className={PANEL}><div className="flex items-center justify-between gap-2"><H icon={Bars}>Orders Overview</H><select aria-label="Months shown" value={span} onChange={(e) => setSpan(Number(e.target.value))} className="min-w-0 rounded-lg bg-white px-1.5 py-1 text-[12.5px] font-semibold ring-1 ring-[#a9bce6]"><option value={6}>Last 6 Months</option><option value={12}>Last 12 Months</option></select></div><Months data={d.months} /></section>
            <section className={PANEL}><H icon={Pie}>Order Status</H><div className="mt-2 flex items-center gap-2 max-[380px]:flex-col"><Donut parts={d.parts} total={d.total} /><ul className="min-w-0 flex-1 space-y-2 text-[13px] max-[380px]:w-full">{d.parts.map((p) => <li key={p.k} className="flex items-center gap-1.5"><span className="h-3 w-3 shrink-0 rounded-[3px]" style={{ background: p.c }} /><span className="min-w-0 flex-1 leading-tight 2xl:whitespace-nowrap">{p.l}</span><span className="whitespace-nowrap font-medium tabular">{d.total ? Math.round((p.n / d.total) * 100) : 0}% ({p.n})</span></li>)}</ul></div></section>
            <section className={`${PANEL} md:max-lg:col-span-2`}><H icon={Plant}>Top Product Categories</H><ul className="mt-3 space-y-2.5">{d.top.map((c) => <li key={c.l} className="grid grid-cols-[20px_104px_minmax(20px,1fr)_34px] items-center gap-2 text-[14px]"><c.icon className="h-5 w-5" /><span className="whitespace-nowrap">{c.l}</span><span className="h-2.5 overflow-hidden rounded-full bg-[#dfe6f4]"><span className="block h-full rounded-full bg-[#1560e0]" style={{ width: `${c.p}%` }} /></span><span className="text-right font-medium tabular">{c.p}%</span></li>)}</ul></section>
          </div>
        </div>
        <div className="grid content-start gap-2.5 md:max-xl:grid-cols-2">
          <section className={PANEL}><H icon={Bolt}>Quick Actions</H><div className="mt-2.5 grid grid-cols-2 gap-2">
            <Link href="/admin/customers?add" className={`${quick} bg-gradient-to-b from-[#ffdc2e] to-[#ffc400] ring-[#f0b400]`}><People className="h-7 w-7" />+ New Customer</Link>
            <Link href="/admin/orders?new=order" className={`${quick} bg-white ring-[#c3d3f3]`}><Cart className="h-7 w-7" />New Order</Link>
            <Link href="/admin/quotations?new" className={`${quick} bg-white ring-[#c3d3f3]`}><Doc className="h-7 w-7" />New Quotation</Link>
            <Link href={can ? "/admin/products?add" : "/admin/products"} className={`${quick} bg-white ring-[#c3d3f3]`}><Box className="h-7 w-7" />{can ? "Add Product" : "Products"}</Link>
          </div></section>
          <section className={PANEL}><H icon={Plant}>Production Overview</H><ul className="mt-2.5 space-y-2.5">{d.points.map((p, i) => <li key={p.l} className="grid grid-cols-[22px_1fr_36px] items-end gap-2 text-[13.5px]" title={`${p.n} order${p.n === 1 ? "" : "s"} here now`}>{(() => { const I = POINT_ICON[p.l.split(" – ")[1]] || Plant; return <I className="mb-0.5 h-[22px] w-[22px]" style={{ color: PTC[i] }} />; })()}<span><span className="font-medium">{p.l}</span><span className="mt-1 block h-2.5 overflow-hidden rounded-full bg-[#dfe6f4]"><span className="block h-full rounded-full" style={{ width: `${p.p}%`, background: PTC[i] }} /></span></span><span className="text-right font-medium tabular">{p.p}%</span></li>)}</ul></section>
        </div>
      </div>

      <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_268px] 2xl:grid-cols-[minmax(0,1fr)_330px]">
        <section className="fit-t min-w-0 overflow-hidden rounded-xl bg-white ring-1 ring-line">
          <div className="flex items-center justify-between px-3 py-2.5"><H icon={List}>Recent Orders</H><Link href="/admin/orders" className="flex items-center gap-1 text-[14px] font-semibold hover:text-[#1d4fc4]">View All Orders <ArrowRight className="h-4 w-4" /></Link></div>
          <NavyTable flat min={800} loading={!orders} head={["#", "Customer", "Company", "Products", "Qty", `Value (${settings.currency})`, "Status", "Est. Delivery", "Actions"]} empty={orders && !d.all.length ? <><p className="text-[16px] font-semibold text-ink">No orders yet</p><p>Website orders appear here straight away.</p><Link href="/admin/orders?new=order" className="btn btn-primary mt-4">New Order</Link></> : undefined}>
            {d.all.slice(0, 4).map((o, i) => { const c = client(o); return (
              <tr key={o.id} className="hover:bg-mist/50">
                <td className={`${TD} text-center font-bold`}>{i + 1}</td>
                <td className={`${TD} border-l`}><span className="flex items-center gap-2 font-semibold"><Person className="h-5 w-5 shrink-0" />{o.customer_name}</span></td>
                <td className={`${TD} border-l`}><b className="block leading-tight">{o.business_name || "—"}</b>{c?.category && <span className="mt-0.5 inline-block whitespace-nowrap rounded bg-[#ffd84a] px-1.5 text-[12px] font-semibold">{c.category}</span>}</td>
                <td className={`${TD} border-l`}><span className="flex items-center gap-2"><Thumb src={o.preview_url || products?.find((p) => p.id === o.product_id)?.image_url} />{o.product_name || "Design"}</span></td>
                <td className={`${TD} whitespace-nowrap border-l text-right tabular`}>{num(o.quantity)} pcs</td>
                <td className={`${TD} border-l text-right font-semibold tabular`}>{toPrice(o) ? <span className="text-[#b45309]">To price</span> : num(o.total)}</td>
                <td className={`${TD} border-l`}>{chip(o)}</td>
                <td className={`${TD} whitespace-nowrap border-l text-center`}>{dueText(o, products).text}</td>
                <td className={`${TD} border-l`}><span className="flex justify-center gap-1.5"><Act icon={Pencil} label={`Edit ${o.order_no}`} onClick={() => setOpen(o.id)} /><Act icon={Eye} label={`See ${o.order_no}`} href={`/admin/orders?o=${o.id}`} /></span></td>
              </tr>); })}
          </NavyTable>
        </section>
        <section className={PANEL}><h2 className="flex items-center gap-2.5 text-[17px] font-bold"><svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden><path d="M12 22c1.100 0 2-.9 2-2h-4c0 1.100.9 2 2 2zm6-6v-5c0-3.070-1.640-5.640-4.500-6.320V4a1.500 1.500 0 0 0-3 0v.68C7.630 5.360 6 7.920 6 11v5l-2 2v1h16v-1z" /></svg>Alerts &amp; Reminders</h2>
          <ul className="mt-2.5 space-y-2">{alerts.length ? alerts.slice(0, 5).map((a) => <li key={a.t}><Link href={a.h} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] leading-tight ring-1 ring-line transition hover:ring-[#1d4fc4]"><span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-white ${a.c}`}><a.i className="h-4 w-4" /></span>{a.t}</Link></li>) : <li className="rounded-lg px-2.5 py-3 text-[14px] text-ink-3 ring-1 ring-line">Nothing waiting.</li>}</ul>
        </section>
      </div>
      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
