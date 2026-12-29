"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { Ban, CalendarClock, CalendarDays, CalendarX, Check, ChevronDown, CircleCheck, CircleX, ClipboardList, Clock3, Copy, Download, Eye, Hourglass, Mail, Megaphone, MapPin, MessageCircle, Pencil, Plus, Printer, RefreshCw, Send, ShoppingCart, type LucideIcon } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { money, num, waLink } from "@/lib/format";
import { loadClients, type Client } from "@/lib/clients";
import { asQuote, invFile, invoiceMessage } from "@/lib/invoiceDoc";
import { dayOf, daysLeft, isQuote, itemsOf, orderSheet, printOrder, qtDate, qtNo, quoteState, saveCSV, shortDate, vatOf, type QuoteKey } from "@/lib/ops";
import type { Order } from "@/lib/types";
import { Act, CARD, MakerCards, More, NavyTable, PageHead, Pager, Stats, Tab, TD, TopSearch } from "@/components/admin/ui";
import InvoiceMaker, { type Seed } from "@/components/admin/InvoiceMaker";
import OrderDrawer from "@/components/admin/OrderDrawer";
import { Bars, Call, Doc, Letter, Office, Person, Stock } from "@/components/admin/icons";

const PER = 6;
const LOOK: Record<QuoteKey, { label: string; icon: LucideIcon; chip: string }> = {
  draft: { label: "Draft", icon: Pencil, chip: "bg-[#e2e7f2] text-[#26324f]" },
  sent: { label: "Sent", icon: Send, chip: "bg-[#0b5cf0] text-white" },
  pending: { label: "Pending", icon: Clock3, chip: "bg-[#ffb938] text-[#4a2c00]" },
  accepted: { label: "Accepted", icon: CircleCheck, chip: "bg-[#0c8a1c] text-white" },
  converted: { label: "Converted", icon: ShoppingCart, chip: "bg-[#0c8a1c] text-white" },
  declined: { label: "Declined", icon: CircleX, chip: "bg-[#ee1c25] text-white" },
  expired: { label: "Expired", icon: CalendarX, chip: "bg-[#6b7690] text-white" },
};
const Chip = ({ k, wide }: { k: QuoteKey; wide?: boolean }) => { const x = LOOK[k]; return <span className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[13.5px] font-semibold ${wide ? "" : "w-full min-w-[94px]"} ${x.chip}`}><x.icon className="h-4 w-4" />{x.label}</span>; };
type TabKey = "all" | "asked" | "draft" | "sent" | "await" | "accepted" | "declined" | "expired";
const cash = (n: number) => Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 });

function Quotations() {
  const router = useRouter(), params = useSearchParams(), want = params.get("o"), part = params.get("show");
  const orders = useAdmin((s) => s.orders), products = useAdmin((s) => s.products), info = useAdmin((s) => s.info), upsert = useAdmin((s) => s.upsertOrder);
  const settings = useApp((s) => s.settings), cur = settings.currency;
  const [clients, setClients] = useState<Client[]>([]);
  const [tab, setTab] = useState<TabKey>("all");
  const [q, setQ] = useState("");
  const none = { cust: "", stage: "", from: "", to: "" };
  const [f, setF] = useState(none);
  const [dates, setDates] = useState(false);
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string | null>(null);
  // the quotation maker opens first, as in Accounting; the full list is one press away
  const [view, setView] = useState<"make" | "all">("make"), [seed, setSeed] = useState<Seed | null>(null), [mq, setMq] = useState("");
  const setForm = (x: { from?: Order; copy?: boolean }) => { setView("make"); setPhone(false); setSeed((s) => ({ ...x, n: (s?.n || 0) + 1 })); };
  const [open, setOpen] = useState<string | null>(null);
  const [phone, setPhone] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { loadClients().then(setClients).catch(() => {}); }, []);

  // the dashboard cards open the list they count
  useEffect(() => { if (part === "received" || part === "accepted") { setView("all"); setTab(part === "received" ? "asked" : "accepted"); } }, [part]);
  // the alert about a new website request opens that one
  useEffect(() => { const o = want && orders?.find((x) => x.id === want); if (o) { setForm({ from: o }); router.replace("/admin/quotations", { scroll: false }); } }, [want, orders]); // eslint-disable-line react-hooks/exhaustive-deps

  const all = useMemo(() => (orders || []).filter(isQuote).map((o) => ({ o, k: quoteState(o) })), [orders]);
  const worth = (l: { o: Order }[]) => l.reduce((a, x) => a + Number(x.o.total || 0), 0);
  const inTab = (k: QuoteKey, t: TabKey) => t === "all" || (t === "await" ? k === "pending" : t === "sent" ? k === "sent" : t === "accepted" ? k === "accepted" || k === "converted" : k === t);
  const inList = (x: (typeof all)[number], t: TabKey) => (t === "asked" ? !!x.o.request || !!x.o.user_id : inTab(x.k, t));
  const n = (t: TabKey) => all.filter((x) => inList(x, t)).length, v = (x: number) => (orders ? num(x) : "…"), pct = (x: number) => `(${all.length ? Math.round((x / all.length) * 100) : 0}%)`;
  const waiting = all.filter((x) => ["draft", "sent", "pending", "accepted"].includes(x.k)).length, made = all.filter((x) => x.k === "converted").length;
  const soon = all.filter((x) => ["sent", "pending"].includes(x.k) && x.o.valid_until && daysLeft(dayOf(x.o.valid_until)) <= 3).length;
  const t = q.trim().toLowerCase();
  const list = all.filter(({ o, k }) => inList({ o, k }, tab) && (!f.cust || (o.business_name || o.customer_name) === f.cust) && (!f.stage || k === f.stage) && (!f.from || o.created_at.slice(0, 10) >= f.from) && (!f.to || o.created_at.slice(0, 10) <= f.to)
    && (!t || [qtNo(o), o.order_no, o.customer_name, o.business_name, o.customer_phone, ...itemsOf(o).map((i) => i.name)].some((x) => x?.toLowerCase().includes(t))));
  useEffect(() => { setPage(1); }, [q, tab, f]);
  const pages = Math.max(1, Math.ceil(list.length / PER)), now = Math.min(page, pages), a0 = (now - 1) * PER, rows = list.slice(a0, a0 + PER);
  const shown = list.find((x) => x.o.id === sel) || rows[0] || null, s = shown?.o;
  const custs = [...new Set(all.map((x) => x.o.business_name || x.o.customer_name).filter(Boolean) as string[])].sort();
  const client = (o: Order) => clients.find((c) => c.id === o.client_id) || clients.find((c) => !!o.business_name && c.company?.toLowerCase() === o.business_name.toLowerCase());
  const editable = (o: Order) => !Number(o.amount_paid) && o.status === "received";

  async function patch(o: Order, p: Partial<Order>, msg: string) {
    setBusy(true);
    const { data, error } = await supabase.from("vb_orders").update(p).eq("id", o.id).select("*").single();
    setBusy(false);
    if (error) return void toast.error(error.message);
    upsert(data as Order); toast.success(msg);
  }
  const priced = (o: Order) => Number(o.unit_price) > 0;
  const convert = (o: Order) => { if (!priced(o)) { toast.error("Set the price first"); setForm({ from: o }); return; } patch(o, { quote_status: "converted" }, `${qtNo(o)} is now order ${o.order_no}`); };
  const sent = (o: Order) => { if (["draft", "sent", "pending", "expired"].includes(quoteState(o))) patch(o, { quote_status: "sent", quote_sent_at: new Date().toISOString() }, `${qtNo(o)} marked as sent`); };
  // sending it is what makes the customer's link work, so the message can already carry it
  const words = (o: Order) => invoiceMessage(asQuote(["draft", "pending", "sent", "expired"].includes(quoteState(o)) && o.qt_no ? { ...o, quote_status: "sent" } : o), settings);
  const mail = (o: Order) => (o.customer_email ? `mailto:${o.customer_email}?subject=${encodeURIComponent(`Quotation ${qtNo(o)} from VBrand Packaging`)}&body=${encodeURIComponent(words(o))}` : "");
  const pdf = async (o: Order) => { try { (await orderSheet(o, products, cur, "quotation")).save(invFile(asQuote(o))); } catch { toast.error("The PDF couldn't be made. Try again."); } };
  const sends = (o: Order) => (priced(o) ? [waLink(o.customer_phone, words(o)) && { icon: MessageCircle, label: "Send on WhatsApp", href: waLink(o.customer_phone, words(o))!, onClick: () => sent(o) }, mail(o) && { icon: Mail, label: "Send by email", href: mail(o), onClick: () => sent(o) }, { icon: Send, label: "Mark as sent", onClick: () => sent(o) }] : []);
  const menu = (o: Order, k: QuoteKey) => [
    ...(!["converted", "declined"].includes(k) ? sends(o) : []),
    !["converted", "accepted", "draft"].includes(k) && { icon: Check, label: "Customer accepted", onClick: () => patch(o, { quote_status: "accepted" }, `${qtNo(o)} accepted`) },
    !["converted", "declined"].includes(k) && { icon: ShoppingCart, label: "Convert to order", onClick: () => convert(o) },
    !["converted", "declined"].includes(k) && { icon: Ban, label: "Customer declined", bad: true, onClick: () => patch(o, { quote_status: "declined" }, `${qtNo(o)} declined`) },
    { icon: Copy, label: "Duplicate", onClick: () => setForm({ from: o, copy: true }) }, { icon: Download, label: "Download PDF", onClick: () => pdf(o) },
  ];
  const see = (o: Order) => { setSel(o.id); if (window.innerWidth < 1280) setPhone(true); };
  const edit = (o: Order) => (editable(o) ? setForm({ from: o }) : setOpen(o.id));
  const doExport = () => saveCSV("vbrand-quotations", [["Quotation", "Date", "Customer", "Company", "Phone", "Products", "Subtotal", "VAT", "Total", "Status", "Valid Until"], ...list.map(({ o, k }) => [qtNo(o), o.created_at.slice(0, 10), o.customer_name, o.business_name, o.customer_phone, itemsOf(o).map((i) => `${i.name} x ${i.quantity}`).join("; "), Number(o.total) - Number(o.vat || 0), Number(o.vat || 0), Number(o.total), LOOK[k].label, o.valid_until])]);
  const ctl = "input !min-h-[42px] !text-[14px]";

  const details = s && shown && (
    <aside className={`${CARD} !p-0 text-[14px]`} aria-label="Quotation details">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5"><h2 className="flex items-center gap-2 text-[17px] font-bold 2xl:text-[19px]"><Doc className="h-6 w-6" /> Quotation Details – {qtNo(s)}</h2><Chip k={shown.k} wide /></div>
      <div className="grid gap-3 px-3 py-3 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0 space-y-1.5"><div className="flex flex-wrap items-center gap-2 text-[16px] font-bold"><Office className="h-5 w-5 shrink-0" />{s.business_name || s.customer_name}{client(s)?.category && <span className="rounded-md bg-[#ffc935] px-2 py-0.5 text-[12.5px] font-semibold">{client(s)!.category}</span>}</div>
          {s.business_name && <div className="flex items-center gap-2 pl-2"><Person className="h-4 w-4 shrink-0" />{s.customer_name}</div>}
          {s.customer_phone && <a href={`tel:${s.customer_phone}`} className="flex items-center gap-2 pl-2"><Call className="h-4 w-4 shrink-0" />{s.customer_phone}</a>}
          {s.customer_email && <a href={`mailto:${s.customer_email}`} className="flex items-center gap-2 pl-2"><Letter className="h-4 w-4 shrink-0" /><span className="[overflow-wrap:anywhere]">{s.customer_email}</span></a>}
          {s.delivery_location && <div className="flex items-center gap-2 pl-2"><MapPin className="h-4 w-4 shrink-0" />{s.delivery_location}</div>}</div>
        <dl className="grid content-start gap-x-2 gap-y-1.5 border-line sm:border-l sm:pl-3 [&>div]:flex [&>div]:items-center [&>div]:gap-1.5 [&_dt]:min-w-[104px]">
          <div><CalendarDays className="h-4 w-4 text-[#123a94]" /><dt>Quotation Date:</dt><dd>{shortDate(qtDate(s))}</dd></div><div><CalendarDays className="h-4 w-4 text-[#123a94]" /><dt>Valid Until:</dt><dd>{s.valid_until ? shortDate(dayOf(s.valid_until)) : "—"}</dd></div>
          {shown.k === "converted" && <div><ShoppingCart className="h-4 w-4 text-[#123a94]" /><dt>Converted to:</dt><dd><button className="font-semibold text-[#1238c4] hover:underline" onClick={() => router.push(`/admin/orders?o=${s.id}`)}>{s.order_no}</button></dd></div>}
          <div><CircleCheck className="h-4 w-4 text-[#123a94]" /><dt>Status:</dt><dd className={`font-semibold ${["accepted", "converted"].includes(shown.k) ? "text-[#0c8a1c]" : shown.k === "declined" ? "text-[#d01420]" : ""}`}>{LOOK[shown.k].label}</dd></div></dl>
      </div>
      <div className="border-t border-line px-3 py-2.5">
        <h3 className="mb-1.5 flex items-center gap-2 text-[15px] font-bold"><Stock className="h-5 w-5" /> Quotation Items</h3>
        <div className="overflow-x-auto"><table className="w-full min-w-[380px] text-[13px] ring-1 ring-line"><thead className="bg-[#012056] text-white"><tr>{["#", "Product", "Specification", "Qty", `Unit Price (${cur})`, `Total (${cur})`].map((h, i) => <th key={h} className={`px-1.5 py-1.5 font-semibold ${i > 2 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
          <tbody>{itemsOf(s).map((i, k) => <tr key={k} className="border-t border-line align-top"><td className="px-1.5 py-1.5">{k + 1}</td><td className="px-1.5 py-1.5">{i.name}</td><td className="px-1.5 py-1.5">{[i.material, i.size].filter(Boolean).join(", ") || (i.product_id && info[i.product_id]?.spec) || "—"}</td><td className="px-1.5 py-1.5 text-right tabular">{num(i.quantity)}</td><td className="px-1.5 py-1.5 text-right tabular">{Number(i.unit_price) ? Number(i.unit_price).toFixed(2) : "—"}</td><td className="px-1.5 py-1.5 text-right tabular">{Number(i.total) ? cash(i.total) : "—"}</td></tr>)}</tbody></table></div>
        <div className="mt-2 space-y-1.5 text-[14.5px]">{Number(s.design_fee) > 0 && <div className="flex justify-end gap-8 pr-1.5"><span>Design</span><span className="w-24 text-right tabular">{cash(s.design_fee)}</span></div>}<div className="flex justify-end gap-8 pr-1.5"><span>Subtotal</span><span className="w-24 text-right tabular">{cash(Number(s.total) - Number(s.vat || 0))}</span></div><div className="flex justify-end gap-8 pr-1.5"><span>VAT ({vatOf(s)}%)</span><span className="w-24 text-right tabular">{Number(s.vat) ? cash(s.vat!) : "Not added"}</span></div>
          <div className="flex justify-end gap-8 rounded-md bg-[#012056] px-1.5 py-1.5 text-[16px] font-bold text-white"><span>Total ({cur})</span><span className="w-24 text-right tabular">{priced(s) ? cash(s.total) : "To price"}</span></div></div>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line p-3 [&_.btn]:!min-h-[38px] [&_.btn]:!gap-1.5 [&_.btn]:!px-2.5 [&_.btn]:!text-[13.5px]">
        {shown.k === "converted" ? <button className="btn btn-primary" onClick={() => router.push(`/admin/orders?o=${s.id}`)}><ShoppingCart className="h-4 w-4" /> Open Order</button> : <button className="btn btn-primary" disabled={busy || shown.k === "declined"} onClick={() => convert(s)}><ShoppingCart className="h-4 w-4" /> Convert to Order</button>}
        <button className="btn btn-out" onClick={() => { setPhone(false); edit(s); }}><Pencil className="h-4 w-4" /> Edit</button>
        <button className="btn btn-out" onClick={() => printOrder(s, products, cur, "quotation").catch(() => toast.error("Couldn't print. Try again."))}><Printer className="h-4 w-4" /> Print</button>
        {priced(s) && (waLink(s.customer_phone, words(s)) || mail(s)) ? <a className="btn btn-out" href={waLink(s.customer_phone, words(s)) || mail(s)} target={s.customer_phone ? "_blank" : undefined} rel="noreferrer" onClick={() => sent(s)}><Send className="h-4 w-4" /> Send</a> : <button className="btn btn-out" onClick={() => toast.error(priced(s) ? "Add a phone number or email first" : "Set the price first")}><Send className="h-4 w-4" /> Send</button>}
        <button className="btn btn-out" onClick={() => pdf(s)}><Download className="h-4 w-4" /> Download PDF</button>
      </div>
    </aside>
  );

  return (
    <div className="fit-z space-y-2.5">
      <PageHead icon={Doc} boxed title="Quotations" sub="Create, manage and track customer quotations." search={<TopSearch value={view === "make" ? mq : q} onChange={view === "make" ? setMq : setQ} placeholder="Search quotation (No., customer, product)…" />}>
        <div role="tablist" aria-label="Quotations" className="flex rounded-xl bg-white p-1 ring-1 ring-[#b9c8ea] max-sm:w-full">{([["make", "Create Quotation"], ["all", "All Quotations"]] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`min-h-[38px] whitespace-nowrap rounded-lg px-3.5 text-[14.5px] font-semibold transition max-sm:flex-1 ${view === k ? "vb-keep bg-[#fec300] text-[#0b1d45]" : "hover:bg-mist"}`}>{l}</button>)}</div>
      </PageHead>
      <div className={view === "make" ? "" : "hidden"}><InvoiceMaker quote q={mq} setQ={setMq} seed={seed} onSee={setOpen} onConvert={convert} actions={(o) => menu(o, quoteState(o))} stats={<MakerCards items={[
        [Doc, "text-[#1370f5]", orders ? money(worth(all), cur) : "…", "Total Quoted"], ["done", "", orders ? money(worth(all.filter((x) => ["accepted", "converted"].includes(x.k))), cur) : "…", "Accepted", pct(n("accepted"))], [Hourglass, "text-[#ff7a00]", orders ? money(worth(all.filter((x) => ["sent", "pending"].includes(x.k))), cur) : "…", "Awaiting Response", pct(n("sent") + n("await")), "text-[#e8650a]"], [CalendarClock, "text-[#ff1420]", v(soon), "Expiring Soon"], [Doc, "text-[#1370f5]", v(all.length), "Total Quotations"],
      ]} />} /></div>
      {view === "all" && <>
      <Stats flip items={[
        { icon: ClipboardList, label: "Total Quotations", value: v(all.length) },
        { icon: CircleCheck, color: "fill-[#0c8a1c] text-white !h-12 !w-12", label: "Converted to Orders", value: v(made), sub: pct(made), subColor: "text-[#0c8a1c]" },
        { icon: Hourglass, color: "text-[#f08a00]", label: "Pending", value: v(waiting), sub: pct(waiting), subColor: "text-[#f0600a]" },
        { icon: CircleX, color: "fill-[#e4101c] text-white !h-12 !w-12", label: "Declined", value: v(n("declined")), sub: pct(n("declined")), subColor: "text-[#e4101c]" },
        { icon: CalendarClock, label: "Expiring Soon", value: v(soon), sub: pct(soon), subColor: "text-[#e4101c]" },
      ]} />
      <div role="tablist" className="no-scrollbar flex overflow-x-auto rounded-xl bg-white ring-1 ring-line lg:justify-between">
        <Tab on={tab === "all"} icon={Bars} onClick={() => setTab("all")}>All Quotations ({v(all.length)})</Tab>
        <Tab on={tab === "asked"} icon={Letter} onClick={() => setTab("asked")}>Received ({v(n("asked"))})</Tab>
        <Tab on={tab === "draft"} icon={Pencil} onClick={() => setTab("draft")}>Drafts ({v(n("draft"))})</Tab>
        <Tab on={tab === "sent"} icon={Send} onClick={() => setTab("sent")}>Sent ({v(n("sent"))})</Tab>
        <Tab on={tab === "await"} icon={Clock3} onClick={() => setTab("await")}>Awaiting Response ({v(n("await"))})</Tab>
        <Tab on={tab === "accepted"} icon={CircleCheck} tone="fill-[#012056] text-white" onClick={() => setTab("accepted")}>Accepted ({v(n("accepted"))})</Tab>
        <Tab on={tab === "declined"} icon={CircleX} tone="fill-[#012056] text-white" onClick={() => setTab("declined")}>Declined ({v(n("declined"))})</Tab>
        <Tab on={tab === "expired"} icon={CalendarX} onClick={() => setTab("expired")}>Expired ({v(n("expired"))})</Tab>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-wrap [&_.btn]:!min-h-[42px] [&_.btn]:!px-3.5 [&_.btn]:!text-[14.5px]">
        <button className="btn btn-primary" onClick={() => setForm({})}><Plus className="h-5 w-5" /> New Quotation</button>
        <button className="btn btn-out" disabled={!s || busy || ["converted", "declined"].includes(shown!.k)} onClick={() => s && convert(s)}><ShoppingCart className="h-4 w-4" /> Convert to Order</button>
        <button className="btn btn-out" disabled={!s} onClick={() => s && setForm({ from: s, copy: true })}><Copy className="h-4 w-4" /> Duplicate</button>
        <button className="btn btn-out" disabled={!list.length} onClick={doExport}><Download className="h-4 w-4" /> Export</button>
        <Link className="btn btn-out" href="/admin/whatsapp"><Megaphone className="h-4 w-4" /> Broadcast List</Link>
        <span className="hidden flex-1 lg:block" />
        <select className={`${ctl} lg:!w-[150px]`} aria-label="All Customers" value={f.cust} onChange={(e) => setF({ ...f, cust: e.target.value })}><option value="">All Customers</option>{custs.map((c) => <option key={c}>{c}</option>)}</select>
        <select className={`${ctl} lg:!w-[128px]`} aria-label="All Status" value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value })}><option value="">All Status</option>{(Object.keys(LOOK) as QuoteKey[]).map((k) => <option key={k} value={k}>{LOOK[k].label}</option>)}</select>
        <div className="relative"><button className="btn btn-out w-full" aria-expanded={dates} onClick={() => setDates(!dates)}><CalendarDays className="h-4 w-4" /> {f.from || f.to ? `${f.from || "Start"} – ${f.to || "Today"}` : "Date Range"} <ChevronDown className="h-4 w-4" /></button>
          {dates && <div className="absolute left-0 z-30 mt-1.5 grid w-[240px] gap-3 rounded-xl bg-white p-4 shadow-xl ring-1 ring-line lg:left-auto lg:right-0"><label className="text-[13px] font-semibold">From<input type="date" className="input mt-1" value={f.from} max={f.to || undefined} onChange={(e) => setF({ ...f, from: e.target.value })} /></label><label className="text-[13px] font-semibold">To<input type="date" className="input mt-1" value={f.to} min={f.from || undefined} onChange={(e) => setF({ ...f, to: e.target.value })} /></label><button className="btn btn-primary" onClick={() => setDates(false)}>Done</button></div>}</div>
        <button className="btn btn-out" onClick={() => { setF(none); setQ(""); setTab("all"); }}><RefreshCw className="h-4 w-4" /> Reset</button>
      </div>
      <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_420px] 2xl:grid-cols-[minmax(0,1fr)_500px]">
        <div className="slim overflow-hidden rounded-xl bg-white ring-1 ring-line">
          <NavyTable flat min={730} loading={!orders} head={["#", "Quotation No.", "Customer", "Products / Summary", `Total (${cur})`, "Status", "Valid Until", "Actions"]}
            empty={orders && !rows.length ? (all.length ? "No quotations match." : <><p className="text-[16px] font-semibold text-ink">No quotations yet</p><p>Website requests appear here straight away.</p><button className="btn btn-primary mt-4" onClick={() => setForm({})}><Plus className="h-4 w-4" /> New Quotation</button></>) : undefined}>
            {rows.map(({ o, k }, i) => (
              <tr key={o.id} onClick={() => see(o)} className={`cursor-pointer ${s?.id === o.id ? "xl:bg-[#eef3ff]" : "hover:bg-mist/50"}`}>
                <td className={`${TD} text-center`}>{a0 + i + 1}</td>
                <td className={`${TD} whitespace-nowrap border-l`}><b className="block">{qtNo(o)}</b><span className="text-[13px]">{shortDate(qtDate(o))}</span></td>
                <td className={`${TD} border-l`}><span className="flex items-center gap-2"><Person className="h-5 w-5 shrink-0" /><span><b className="block leading-tight">{o.business_name || o.customer_name}</b>{client(o)?.category && <span className="mt-0.5 inline-block whitespace-nowrap rounded bg-[#ffd84a] px-1.5 text-[12px] font-semibold">{client(o)!.category}</span>}</span></span></td>
                <td className={`${TD} border-l text-[13.5px]`}>{itemsOf(o).slice(0, 2).map((x, j) => <span key={j} className="block">{x.name} – {num(x.quantity)} pcs</span>)}{itemsOf(o).length > 2 && <span className="text-ink-3">+{itemsOf(o).length - 2} more</span>}</td>
                <td className={`${TD} border-l text-right font-bold tabular`}>{priced(o) ? num(o.total) : <button className="whitespace-nowrap text-[#b45309] underline decoration-dotted underline-offset-4" onClick={(e) => { e.stopPropagation(); edit(o); }}>Set price</button>}</td>
                <td className={`${TD} border-l`}><Chip k={k} /></td>
                <td className={`${TD} whitespace-nowrap border-l text-center text-[13.5px]`}>{o.valid_until ? shortDate(dayOf(o.valid_until)) : "—"}</td>
                <td className={`${TD} border-l`} onClick={(e) => e.stopPropagation()}><span className="flex justify-center gap-1"><Act icon={Eye} label={`See ${qtNo(o)}`} onClick={() => see(o)} /><Act icon={Pencil} label={`Edit ${qtNo(o)}`} onClick={() => edit(o)} /><More label={`More for ${qtNo(o)}`} items={menu(o, k)} /></span></td>
              </tr>))}
          </NavyTable>
          {rows.length > 0 && <Pager page={now} pages={pages} onPage={setPage} text={`Showing ${a0 + 1} – ${a0 + rows.length} of ${num(list.length)} quotations`} />}
        </div>
        <div className="max-xl:hidden">{details || <aside className={CARD}><h2 className="flex items-center gap-2 text-[19px] font-bold"><Doc className="h-6 w-6" /> Quotation Details</h2><p className="py-10 text-center text-ink-3">{orders ? "Choose a quotation to see it here." : "Loading…"}</p></aside>}</div>
      </div>
      </>}
      {view === "all" && phone && s && <div className="fixed inset-0 z-[60] overflow-y-auto bg-[#eef3ff] p-3 xl:hidden"><button className="btn btn-out mb-3" onClick={() => setPhone(false)}>← Quotations</button>{details}</div>}
      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}

export default function QuotationsPage() { return <Suspense><Quotations /></Suspense>; }
