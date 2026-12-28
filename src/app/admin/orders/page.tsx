"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { AlertTriangle, ArrowRight, Box, CalendarDays, Check, ChevronDown, CircleCheck, CirclePlus, Download, Eye, Hourglass, ListOrdered, Package, Pencil, Plus, Printer, RefreshCw, Search, X } from "lucide-react";
import { toCSV, useAdmin, useSeesPoints } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { notify, supabase } from "@/lib/supabase";
import { flowFor, num, STATUS_LABEL } from "@/lib/format";
import { isOrder, itemsOf, dueOf, dueText, isLate, orderSheet, printOrder, progressOf, shortDate, STAGE, stageOf, stepsOf, type StageKey, vatOf } from "@/lib/ops";
import type { Order, OrderEvent } from "@/lib/types";
import { Act, CARD, NavyTable, PageHead, Pager, Stats, Tab, TD, Thumb, TopSearch, toPrice } from "@/components/admin/ui";
import OrderDrawer from "@/components/admin/OrderDrawer";
import NewOrder from "@/components/admin/NewOrder";
import { Call, Cart, Doc, Gear, Letter, Lorry } from "@/components/admin/icons";

type TabKey = "all" | "new" | "production" | "ready" | "done" | "late";
const PER = 5;
const nice = (n: number, cur = "") => (cur ? `${cur} ` : "") + Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 });
const DUE = { ok: "bg-[#c9f2cc] text-[#0b3d17]", blue: "bg-[#cde4ff] text-[#0b2f86]", bad: "bg-[#ffdadd] text-[#8a1020]" };

const StageChip = ({ o }: { o: Order }) => { const s = STAGE[stageOf(o)]; return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[14px] font-semibold ${s.chip}`}><s.icon className={`h-[18px] w-[18px] ${s.ic}`} />{s.label}</span>; };

function Details({ o, onEdit }: { o: Order; onEdit: () => void }) {
  const products = useAdmin((s) => s.products);
  const cur = useApp((s) => s.settings.currency);
  const [events, setEvents] = useState<OrderEvent[]>([]);
  const [busy, setBusy] = useState("");
  useEffect(() => { let on = true; setEvents([]); supabase.from("vb_order_events").select("*").eq("order_id", o.id).order("created_at").then(({ data }) => { if (on) setEvents((data as OrderEvent[]) || []); }); return () => { on = false; }; }, [o.id, o.status]);
  const due = dueOf(o, products), t = dueText(o, products), steps = stepsOf(o, events);
  const run = async (k: string, f: () => Promise<unknown>) => { setBusy(k); try { await f(); } catch { toast.error("That didn't work. Try again."); } setBusy(""); };
  async function setDue(v: string) {
    const { data, error } = await supabase.from("vb_orders").update({ due_date: v || null }).eq("id", o.id).select("*").single();
    if (error) return toast.error(error.message);
    useAdmin.getState().upsertOrder(data as Order); toast.success("Delivery date saved");
  }
  const iso = `${due.date.getFullYear()}-${String(due.date.getMonth() + 1).padStart(2, "0")}-${String(due.date.getDate()).padStart(2, "0")}`;
  return (
    <aside className={`${CARD} !p-0 text-[14px]`} aria-label="Order details">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5"><h2 className="flex items-center gap-2 text-[18px] font-bold"><Doc className="h-5 w-5" /> Order Details</h2><StageChip o={o} /></div>
      <div className="grid grid-cols-[82px_1fr] gap-x-1 gap-y-1 px-3 py-2.5">
        <span>Order No.:</span><b className="text-[15px]">{o.order_no}</b>
        <span>Customer:</span><b className="text-[15px] text-[#1238c4]">{o.business_name || o.customer_name || "—"}</b>
        {o.customer_phone && <a href={`tel:${o.customer_phone}`} className="col-start-2 flex items-center gap-2 hover:text-[#1d4fc4]"><Call className="h-4 w-4 shrink-0" />{o.customer_phone}</a>}
        {o.customer_email && <a href={`mailto:${o.customer_email}`} className="col-start-2 flex items-center gap-2 hover:text-[#1d4fc4]"><Letter className="h-4 w-4 shrink-0" /><span className="[overflow-wrap:anywhere]">{o.customer_email}</span></a>}
        <span className="col-span-2 mt-1 flex items-center gap-2"><CalendarDays className="h-4 w-4 text-[#123a94]" /><span className="w-[84px]">Order Date:</span>{shortDate(o.created_at)}</span>
        <span className="col-span-2 flex flex-wrap items-center gap-x-2"><CalendarDays className="h-4 w-4 text-[#123a94]" /><span className="w-[84px]">Est. Delivery:</span>
          <label className="relative cursor-pointer font-medium underline decoration-dotted underline-offset-4" title="Change the delivery date">{shortDate(due.date)}<input type="date" value={iso} onChange={(e) => e.target.value && setDue(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* the browser opens it itself */ } }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Change the delivery date" /></label>
          <span className="text-[#1560e0]">({t.text})</span></span>
      </div>
      <div className="border-t border-line px-3 py-2.5">
        <h3 className="mb-1.5 flex items-center gap-2 text-[15px] font-bold"><Box className="h-4 w-4" /> Products</h3>
        <table className="w-full text-[13.5px] ring-1 ring-line"><thead className="bg-[#012056] text-white"><tr>{["#", "Product", "Qty", "Unit Price", `Total (${cur})`].map((h, i) => <th key={h} className={`px-1.5 py-1.5 font-semibold ${i > 1 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
          <tbody>{itemsOf(o).map((it, i) => <tr key={i} className="border-t border-line align-top"><td className="px-1.5 py-1.5">{i + 1}</td><td className="px-1.5 py-1.5">{it.name}{(it.size || it.material) && <span className="block text-[12.5px] text-ink-3">{[it.size, it.material].filter(Boolean).join(" · ")}</span>}</td><td className="px-1.5 py-1.5 text-right tabular">{num(it.quantity)}</td><td className="px-1.5 py-1.5 text-right tabular">{Number(it.unit_price) ? Number(it.unit_price).toFixed(2) : "—"}</td><td className="px-1.5 py-1.5 text-right tabular">{Number(it.total) ? nice(it.total) : "—"}</td></tr>)}</tbody></table>
        {Number(o.vat) > 0 && <div className="mt-1.5 flex justify-between px-2.5 text-[13px]"><span>VAT ({vatOf(o)}%)</span><span className="tabular">{nice(o.vat!)}</span></div>}
        <div className="mt-2 flex justify-between rounded-md bg-[#dbe5fb] px-2.5 py-1.5 text-[15px] font-bold"><span>Order Total</span><span className="tabular">{toPrice(o) ? "To price" : nice(o.total, cur)}</span></div>
        {Number(o.total) > 0 && <div className="mt-1.5 flex justify-between px-2.5 text-[13px] text-ink-2"><span>Paid {nice(o.amount_paid)}</span><span>Balance <b className="text-ink">{nice(Math.max(0, Number(o.total) - Number(o.amount_paid)))}</b></span></div>}
      </div>
      {o.kind === "print" && o.status !== "cancelled" && (
        <div className="border-t border-line px-3 py-2.5">
          <h3 className="mb-2 flex items-center gap-2 text-[15px] font-bold"><Package className="h-4 w-4" /> Production Progress</h3>
          <ol className="grid grid-cols-5">{steps.map((s, i) => (
            <li key={s.label} className="relative px-0.5 text-center text-[12px] leading-tight">
              {i > 0 && <span aria-hidden className={`absolute right-1/2 top-[11px] h-0.5 w-full ${s.state === "todo" ? "bg-[#cfd6e6]" : "bg-[#15892b]"}`} />}
              <span className={`relative mx-auto mb-1.5 grid h-6 w-6 place-items-center rounded-full ${s.state === "done" ? "bg-[#15892b] text-white" : s.state === "now" ? "bg-[#ffab1a] text-[#5c3b00] ring-2 ring-[#ffab1a] ring-offset-2" : "bg-white ring-2 ring-inset ring-[#b6bfd2]"}`}>{s.state === "done" ? <Check className="h-4 w-4" strokeWidth={3} /> : s.state === "now" ? <Package className="h-3.5 w-3.5" /> : null}</span>
              <span className={s.state === "now" ? "font-bold" : ""}>{s.label}</span>{s.date && s.state !== "todo" ? <span className="mt-0.5 block">{new Date(s.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span> : i === 4 && s.state === "todo" ? <span className="mt-0.5 block text-ink-3">{due.date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span> : null}
            </li>))}</ol>
        </div>
      )}
      <div className="grid grid-cols-3 gap-2 border-t border-line p-3 [&_.btn]:!min-h-[40px] [&_.btn]:!gap-1 [&_.btn]:!px-1 [&_.btn]:!text-[12.5px] 2xl:[&_.btn]:!text-[13.5px]">
        <button className="btn bg-[#012056] text-white hover:bg-[#0a2f7a]" onClick={onEdit}><RefreshCw className="h-4 w-4" /> Update Status</button>
        <button className="btn btn-out" disabled={!!busy} onClick={() => run("print", () => printOrder(o, products, cur))}><Printer className="h-4 w-4" /> Print Order</button>
        <button className="btn btn-primary" disabled={!!busy} onClick={() => run("pdf", async () => { (await orderSheet(o, products, cur)).save(`${o.order_no}.pdf`); })}><Download className="h-4 w-4" /> Download PDF</button>
      </div>
    </aside>
  );
}

function Orders() {
  const orders = useAdmin((s) => s.orders);
  const products = useAdmin((s) => s.products);
  const info = useAdmin((s) => s.info), sees = useSeesPoints();
  const cur = useApp((s) => s.settings.currency);
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<TabKey>("all");
  const none = { cust: "", prod: "", point: "", stage: "", from: "", to: "" };
  const [f, setF] = useState(none);
  const [dates, setDates] = useState(false);
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const open = params.get("o"), adding = params.get("new");
  useEffect(() => { if (adding === "quote") router.replace("/admin/quotations"); }, [adding, router]);
  const setOpen = (id: string | null) => router.replace(id ? `/admin/orders?o=${id}` : "/admin/orders", { scroll: false });
  useEffect(() => { if (open) setSel(open); }, [open]);

  const all = useMemo(() => (orders || []).filter(isOrder), [orders]);
  const live = useMemo(() => all.filter((o) => o.status !== "cancelled"), [all]);
  const inTab = (o: Order, k: TabKey) => k === "all" || (k === "late" ? isLate(o, products) : k === "ready" ? ["ready", "out"].includes(stageOf(o)) : k === "production" ? ["production", "packaging"].includes(stageOf(o)) : stageOf(o) === k);
  const count = (k: TabKey) => all.filter((o) => inTab(o, k)).length;
  const at = (k: StageKey) => all.filter((o) => stageOf(o) === k).length;
  const share = (n: number) => `(${live.length ? Math.round((n / live.length) * 100) : 0}%)`;
  const v = (n: number) => (orders ? num(n) : "…");
  const late = all.filter((o) => isLate(o, products)).length;

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return all.filter((o) => inTab(o, tab)
      && (!f.cust || (o.business_name || o.customer_name) === f.cust) && (!f.prod || o.product_name === f.prod)
      && (!f.point || (o.product_id && info[o.product_id]?.production_point === f.point)) && (!f.stage || stageOf(o) === f.stage)
      && (!f.from || o.created_at.slice(0, 10) >= f.from) && (!f.to || o.created_at.slice(0, 10) <= f.to)
      && (!t || [o.order_no, o.customer_name, o.business_name, o.customer_phone, o.customer_email, o.product_name, o.mpesa_receipt].some((x) => x?.toLowerCase().includes(t))));
  }, [all, q, tab, f, info, products]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPage(1); }, [q, tab, f]);
  const pages = Math.max(1, Math.ceil(list.length / PER)), at0 = (Math.min(page, pages) - 1) * PER, rows = list.slice(at0, at0 + PER);
  const shown = list.find((o) => o.id === sel) || rows[0] || null;
  const uniq = (g: (o: Order) => string | null | undefined) => [...new Set(all.map(g).filter(Boolean) as string[])].sort();
  const pic = (o: Order) => o.preview_url || products?.find((p) => p.id === o.product_id)?.image_url;

  async function advance(list: Order[]) {
    setBusy(true); let n = 0;
    for (const o of list) {
      const flow = flowFor(o.kind), next = flow[flow.indexOf(o.status) + 1];
      if (!next || flow.indexOf(o.status) < 0) continue;
      const { data, error } = await supabase.from("vb_orders").update({ status: next }).eq("id", o.id).select("*").single();
      if (error) { toast.error(`${o.order_no}: ${error.message}`); continue; }
      useAdmin.getState().upsertOrder(data as Order); notify("status_update", { order_id: o.id }); n++;
      if (list.length === 1) toast.success(`${o.order_no}: ${STATUS_LABEL[next]}`);
    }
    if (list.length > 1) toast.success(`${n} order${n === 1 ? "" : "s"} moved to the next step`);
    setBusy(false); setPicked(new Set());
  }
  function exportCSV(l: Order[]) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([toCSV(l)], { type: "text/csv" })); a.download = `vbrand-orders-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); }
  const chosen = all.filter((o) => picked.has(o.id));
  const flip = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const select = (k: "cust" | "prod" | "point" | "stage", label: string, opts: [string, string][]) => <select className="input !min-h-[42px] !text-[14px] lg:!w-[142px] 2xl:!w-auto 2xl:max-w-[190px]" aria-label={label} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}><option value="">{label}</option>{opts.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>;
  const same = (l: string[]) => l.map((x) => [x, x] as [string, string]);
  const see = (o: Order) => { setSel(o.id); if (window.innerWidth < 1280) setOpen(o.id); };

  return (
    <div className="fit-z space-y-2.5">
      <PageHead icon={Cart} boxed title="Orders" sub="Manage sales orders from quotation to delivery." search={<TopSearch value={q} onChange={setQ} placeholder="Search orders (Order No., Customer, Product)…" />} />
      <Stats flip items={[
        { icon: Cart, label: "Total Orders", value: v(live.length) },
        { icon: CircleCheck, color: "fill-[#15892b] text-white !h-10 !w-10", label: "Completed", value: v(at("done")), sub: share(at("done")) },
        { icon: Hourglass, color: "text-[#f08a00]", label: "In Production", value: v(at("production")), sub: share(at("production")) },
        { icon: Package, color: "fill-[#1560e0] text-white !h-10 !w-10", label: "Packaging", value: v(at("packaging")), sub: share(at("packaging")) },
        { icon: Lorry, label: "Out for Delivery", value: v(at("out")), sub: share(at("out")) },
        { icon: CalendarDays, color: "text-[#e4283c]", label: "Overdue", value: v(late), sub: share(late) },
      ]} />

      <div className="flex flex-wrap items-center gap-2 border-b border-line max-lg:-mx-3 max-lg:px-3 lg:flex-nowrap">
        <div role="tablist" className="no-scrollbar flex min-w-0 flex-1 overflow-x-auto">
          <Tab on={tab === "all"} icon={ListOrdered} onClick={() => setTab("all")}>All Orders ({v(count("all"))})</Tab>
          <Tab on={tab === "new"} icon={CirclePlus} tone="fill-[#012056] text-white" onClick={() => setTab("new")}>New Orders ({v(count("new"))})</Tab>
          <Tab on={tab === "production"} icon={Gear} onClick={() => setTab("production")}>In Production ({v(count("production"))})</Tab>
          <Tab on={tab === "ready"} icon={Package} onClick={() => setTab("ready")}>Ready for Delivery ({v(count("ready"))})</Tab>
          <Tab on={tab === "done"} icon={CircleCheck} tone="fill-[#012056] text-white" onClick={() => setTab("done")}>Completed ({v(count("done"))})</Tab>
          <Tab on={tab === "late"} icon={AlertTriangle} tone="text-[#e4283c]" onClick={() => setTab("late")}>Overdue ({v(count("late"))})</Tab>
        </div>
        <button className="btn btn-primary mb-1.5 max-lg:w-full" onClick={() => router.replace("/admin/orders?new=order", { scroll: false })}><Plus className="h-5 w-5" /> New Order</button>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:flex">
        <label className="relative col-span-2 min-w-0 flex-1"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" /><input className="input !min-h-[42px] !pl-10 !text-[14px]" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by customer, product or order number…" aria-label="Search by customer, product or order number" /></label>
        {select("cust", "All Customers", same(uniq((o) => o.business_name || o.customer_name)))}
        {select("prod", "All Products", same(uniq((o) => o.product_name)))}
        {sees && select("point", "All Production Points", same([...new Set(Object.values(info).map((i) => i.production_point).filter(Boolean) as string[])].sort()))}
        {select("stage", "All Status", (Object.keys(STAGE) as StageKey[]).map((k) => [k, STAGE[k].label]))}
        <div className="relative">
          <button className="btn btn-out !min-h-[42px] w-full !px-3 !text-[14px]" aria-expanded={dates} onClick={() => setDates(!dates)}><CalendarDays className="h-4 w-4" /> {f.from || f.to ? `${f.from || "Start"} – ${f.to || "Today"}` : "Date Range"} <ChevronDown className="h-4 w-4" /></button>
          {dates && <div className="absolute right-0 z-30 mt-1.5 grid w-[240px] gap-3 rounded-xl bg-white p-4 shadow-xl ring-1 ring-line"><label className="text-[13px] font-semibold">From<input type="date" className="input mt-1" value={f.from} max={f.to || undefined} onChange={(e) => setF({ ...f, from: e.target.value })} /></label><label className="text-[13px] font-semibold">To<input type="date" className="input mt-1" value={f.to} min={f.from || undefined} onChange={(e) => setF({ ...f, to: e.target.value })} /></label><button className="btn btn-primary" onClick={() => setDates(false)}>Done</button></div>}
        </div>
        <button className="btn btn-out !min-h-[42px] !px-3 !text-[14px]" onClick={() => { setF(none); setQ(""); setTab("all"); }}><RefreshCw className="h-4 w-4" /> Reset</button>
      </div>

      {chosen.length > 0 && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#fff4cc] px-3 py-2 text-[14.5px] font-semibold">{chosen.length} selected<span className="flex-1" /><button className="btn btn-primary btn-sm" disabled={busy} onClick={() => advance(chosen)}><ArrowRight className="h-4 w-4" /> Move to next step</button><button className="btn btn-out btn-sm" onClick={() => exportCSV(chosen)}><Download className="h-4 w-4" /> Export</button><button className="btn btn-out btn-sm" onClick={() => setPicked(new Set())}><X className="h-4 w-4" /> Clear</button></div>}

      <div className={`grid items-start gap-2.5 ${shown ? "xl:grid-cols-[minmax(0,1fr)_330px] 2xl:grid-cols-[minmax(0,1fr)_430px]" : ""}`}>
        <div className="fit-t overflow-hidden rounded-xl bg-white ring-1 ring-line">
          <NavyTable flat min={720} loading={!orders} head={[<input key="c" type="checkbox" aria-label="Select all on this page" className="h-4 w-4 align-middle accent-[#fda100]" checked={rows.length > 0 && rows.every((o) => picked.has(o.id))} onChange={(e) => setPicked((s) => { const n = new Set(s); rows.forEach((o) => (e.target.checked ? n.add(o.id) : n.delete(o.id))); return n; })} />, "Order No.", "Customer & Items", `Total (${cur})`, "Status & Progress", "Est. Delivery", "Actions"]}
            empty={orders && !rows.length ? (all.length ? "No orders match." : <><p className="text-[16px] font-semibold text-ink">No orders yet</p><p>Website orders appear here straight away. Add the ones that come by phone yourself.</p><button className="btn btn-primary mt-4" onClick={() => router.replace("/admin/orders?new=order", { scroll: false })}><Plus className="h-4 w-4" /> New Order</button></>) : undefined}>
            {rows.map((o) => { const t = dueText(o, products), p = progressOf(o); return (
              <tr key={o.id} onClick={() => see(o)} className={`cursor-pointer ${shown?.id === o.id ? "xl:bg-[#eef3ff]" : "hover:bg-mist/50"}`}>
                <td className={`${TD} text-center`} onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${o.order_no}`} className="h-4 w-4 align-middle accent-[#fda100]" checked={picked.has(o.id)} onChange={() => flip(o.id)} /></td>
                <td className={`${TD} whitespace-nowrap border-l`}><b className="block text-[14.5px]">{o.order_no}</b><span className="text-[13px]">{shortDate(o.created_at)}</span></td>
                <td className={`${TD} min-w-[210px] border-l`}><b className="block text-[15px]">{o.business_name || o.customer_name}</b><span className="mt-1 flex items-center gap-2"><Thumb src={pic(o)} /><span className="text-[13.5px] leading-snug">{itemsOf(o).slice(0, 2).map((it, i) => <span key={i} className="block">{it.name} × {num(it.quantity)} pcs</span>)}{itemsOf(o).length > 2 && <span className="block text-ink-3">+{itemsOf(o).length - 2} more</span>}{o.size && <span className="block text-ink-3">{o.size}</span>}</span></span></td>
                <td className={`${TD} border-l text-right text-[15px] font-bold tabular`}>{toPrice(o) ? <span className="text-[#b45309]">To price</span> : nice(o.total)}</td>
                <td className={`${TD} border-l`}><StageChip o={o} /><span className="mt-2 flex items-center gap-2"><span className="h-2 min-w-[72px] flex-1 overflow-hidden rounded-full bg-[#dfe6f4]"><span className="block h-full rounded-full bg-[#1560e0]" style={{ width: `${p}%` }} /></span><b className="text-[13px] tabular">{p}%</b></span></td>
                <td className={`${TD} whitespace-nowrap border-l text-center text-[13.5px]`}><span className="flex items-center justify-center gap-1.5"><CalendarDays className="h-4 w-4 text-[#123a94]" />{shortDate(dueOf(o, products).date)}</span><span className={`mt-1 inline-block rounded-md px-2 py-0.5 text-[13px] font-semibold ${DUE[t.tone]}`}>{t.text === "Delivered" && <Check className="mr-1 inline h-4 w-4 text-[#15892b]" strokeWidth={3} />}{t.text}</span></td>
                <td className={`${TD} border-l`} onClick={(e) => e.stopPropagation()}><span className="flex justify-center gap-1"><Act icon={Eye} label={`See ${o.order_no}`} onClick={() => see(o)} /><Act icon={Pencil} label={`Edit ${o.order_no}`} onClick={() => setOpen(o.id)} />{!["done", "cancelled"].includes(stageOf(o)) && <Act icon={ArrowRight} label={`Move ${o.order_no} to the next step`} onClick={() => !busy && advance([o])} />}</span></td>
              </tr>); })}
          </NavyTable>
          {rows.length > 0 && <Pager page={Math.min(page, pages)} pages={pages} onPage={setPage} text={`Showing ${at0 + 1} – ${at0 + rows.length} of ${num(list.length)} orders`} />}
        </div>
        {shown && <div className="max-xl:hidden 2xl:sticky 2xl:top-[78px]"><Details o={shown} onEdit={() => setOpen(shown.id)} /></div>}
      </div>
      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
      <NewOrder open={!!adding && adding !== "quote"} onClose={() => router.replace("/admin/orders", { scroll: false })} onDone={(o) => { setSel(o.id); setTab("all"); router.replace("/admin/orders", { scroll: false }); }} />
    </div>
  );
}

export default function OrdersPage() { return <Suspense><Orders /></Suspense>; }
