"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ArrowLeftRight, BellRing, Box, Check, ChevronRight, CircleCheck, CircleX, Download, FileText, HandCoins, Package, PackageCheck, PackageOpen, Pencil, Plus, RefreshCw, ShoppingCart, Trash2, TriangleAlert, Undo2, Upload, type LucideIcon } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { uploadAsset } from "@/lib/upload";
import { useApp } from "@/lib/store";
import { money, num } from "@/lib/format";
import { dayOf, daysLeft, isoDay, saveCSV, shortDate, tableSheet } from "@/lib/ops";
import { STOCK_CATS, stockCat, type StockItem, type StockLog } from "@/lib/reports";
import { Field, Sheet, Spinner } from "@/components/ui";
import { Act, More, NavyTable, PageHead, Pager, Panel, Stats, Tab, TD, TopSearch } from "@/components/admin/ui";
import { Donut, PairBars } from "@/components/admin/charts";
import { Bars, Coins, Pie, Pin, Stock } from "@/components/admin/icons";

type Buy = { id: string; no: number; stock_id: string | null; item: string; unit: string | null; supplier: string | null; quantity: number; received: number; unit_cost: number; expected: string | null; status: "ordered" | "received" | "cancelled"; note: string | null; created_at: string };
type Form = { id?: string; name: string; sku: string; category: string; unit: string; quantity: string; reserved: string; reorder_at: string; unit_cost: string; location: string; image_url: string; notes: string };
type Kind = "in" | "out" | "adjust" | "transfer";
type TabKey = "over" | "items" | "moves" | "adjust" | "buy" | "rep";
type Level = "" | "ok" | "low" | "out";

const TABS: [TabKey, string, LucideIcon][] = [["over", "Stock Overview", Bars], ["items", "Stock Items", Package], ["moves", "Stock Movements", ArrowLeftRight], ["adjust", "Stock Adjustments", RefreshCw], ["buy", "Purchase Orders", ShoppingCart], ["rep", "Stock Reports", FileText]];
const UNITS = ["Roll", "Pcs", "Kg", "Litre", "Bundle", "Sack", "Box"], PLACES = ["Nairobi WH", "Thika WH"];
const LOOK: Record<Exclude<Level, "">, { label: string; chip: string; ic: string; icon: LucideIcon }> = {
  ok: { label: "In Stock", chip: "bg-[#c0f0c4] text-[#0b3d17]", ic: "fill-[#159a2c] text-white", icon: CircleCheck },
  low: { label: "Low Stock", chip: "bg-[#ffe3a3] text-[#5c3b00]", ic: "fill-[#ff8a00] text-white", icon: TriangleAlert },
  out: { label: "Out of Stock", chip: "bg-[#ffc9cb] text-[#c30d18]", ic: "fill-[#e4101c] text-white", icon: CircleX },
};
const MOVE: Record<StockLog["kind"], string> = { opening: "Opening stock", in: "Stock in", out: "Stock out", adjust: "Adjustment", transfer: "Transfer" };
const ACTS: Record<Kind, { title: string; button: string; how: string }> = { in: { title: "Stock in (receive)", button: "Receive stock", how: "How much came in" }, out: { title: "Stock out (issue)", button: "Issue stock", how: "How much is going out" }, adjust: { title: "Adjust stock", button: "Save the count", how: "Counted in the store" }, transfer: { title: "Transfer stock", button: "Move stock", how: "How much to move" } };
const free = (i: StockItem) => Math.max(0, i.quantity - i.reserved);
const levelOf = (i: StockItem): Exclude<Level, ""> => (free(i) <= 0 ? "out" : i.reorder_at > 0 && free(i) <= i.reorder_at ? "low" : "ok");
const worth = (i: StockItem) => i.quantity * i.unit_cost;
const digits = (v: string) => v.replace(/[^\d.]/g, "");
const newItem = (): Form => ({ name: "", sku: "", category: STOCK_CATS[0].name, unit: "Roll", quantity: "", reserved: "", reorder_at: "", unit_cost: "", location: PLACES[0], image_url: "", notes: "" });

export default function Inventory() {
  const cur = useApp((s) => s.settings.currency);
  const [list, setList] = useState<StockItem[] | null>(null);
  const [log, setLog] = useState<StockLog[] | null>(null);
  const [buys, setBuys] = useState<Buy[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<TabKey>("over");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [place, setPlace] = useState("");
  const [level, setLevel] = useState<Level>("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<Form | null>(null);
  const [act, setAct] = useState<{ kind: Kind; id: string; n: string; to: string; note: string } | null>(null);
  const [buy, setBuy] = useState<{ stock_id: string; supplier: string; quantity: string; unit_cost: string; expected: string; note: string } | null>(null);
  const [got, setGot] = useState<{ b: Buy; n: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => Promise.all([
    supabase.from("vb_stock").select("*").order("sku", { nullsFirst: false }).order("name").limit(5000),
    supabase.from("vb_stock_log").select("*").order("created_at", { ascending: false }).limit(5000),
    supabase.from("vb_purchases").select("*").order("no", { ascending: false }).limit(2000),
  ]).then(([a, b, c]) => {
    setFailed(!!(a.error || b.error || c.error));
    if (!a.error) setList((a.data as StockItem[]).map((i) => ({ ...i, quantity: Number(i.quantity), reserved: Number(i.reserved), reorder_at: Number(i.reorder_at), unit_cost: Number(i.unit_cost) })));
    if (!b.error) setLog((b.data as StockLog[]).map((x) => ({ ...x, change: Number(x.change) })));
    if (!c.error) setBuys((c.data as Buy[]).map((x) => ({ ...x, quantity: Number(x.quantity), received: Number(x.received), unit_cost: Number(x.unit_cost) })));
  });
  useEffect(() => { load(); }, []);
  useEffect(() => { setPage(1); }, [q, tab, cat, place, level]);

  const all = useMemo(() => list || [], [list]), n = (k: Level) => all.filter((i) => levelOf(i) === k).length, pct = (x: number) => (all.length ? Math.round((x / all.length) * 100) : 0), v = (x: number) => (list ? num(x) : "…");
  const value = all.reduce((a, i) => a + worth(i), 0), waiting = (buys || []).filter((b) => b.status === "ordered");
  const first = new Date(); first.setDate(1); first.setHours(0, 0, 0, 0);
  // What the same stock was worth when the month began.
  const was = value - (log || []).filter((x) => x.kind !== "transfer" && new Date(x.created_at) >= first).reduce((a, x) => { const i = all.find((y) => y.id === x.stock_id); return a + (i ? x.change * (x.unit_cost != null ? Number(x.unit_cost) : i.unit_cost) : 0); }, 0);
  const grew = was > 1 && value > 0 ? Math.round(((value - was) / was) * 100) : null;
  const parts = STOCK_CATS.filter((c) => c.color).map((c) => ({ label: c.name, color: c.color!, value: all.filter((i) => stockCat(i.category) === c.name).length }));
  const weeks = [3, 2, 1, 0].map((w, k) => { const hit = (log || []).filter((x) => { const d = (Date.now() - new Date(x.created_at).getTime()) / 864e5; return d >= w * 7.5 && d < (w + 1) * 7.5; }); return { label: `W${k + 1}`, a: hit.filter((x) => x.kind === "in").reduce((s, x) => s + Math.max(0, x.change), 0), b: hit.filter((x) => x.kind === "out").reduce((s, x) => s + Math.max(0, -x.change), 0) }; });
  const places = [...new Set([...PLACES, ...(all.map((i) => i.location).filter(Boolean) as string[])])], suppliers = [...new Set((buys || []).map((b) => b.supplier).filter(Boolean) as string[])];

  const t = q.trim().toLowerCase(), hit = (...x: (string | null | undefined)[]) => !t || x.some((y) => y?.toLowerCase().includes(t));
  const items = all.filter((i) => (!cat || i.category === cat) && (!place || i.location === place) && (!level || levelOf(i) === level) && hit(i.sku, i.name, i.category, i.location));
  const moves = (log || []).filter((x) => (tab !== "adjust" || x.kind === "adjust") && hit(x.name, x.note, x.location, MOVE[x.kind], all.find((i) => i.id === x.stock_id)?.sku));
  const orders = (buys || []).filter((b) => hit(`LPO-${b.no}`, b.item, b.supplier));
  const stockView = tab === "over" || tab === "items", total = stockView ? items.length : tab === "buy" ? orders.length : moves.length, PER = stockView ? 6 : 10;
  const pages = Math.max(1, Math.ceil(total / PER)), now = Math.min(page, pages), a0 = (now - 1) * PER, cut = <T,>(l: T[]) => l.slice(a0, a0 + PER);
  const pager = (word: string) => total > 0 && <Pager page={now} pages={pages} onPage={setPage} text={`Showing ${a0 + 1} – ${Math.min(a0 + PER, total)} of ${num(total)} ${word}`} />;

  const nextSku = (category: string) => { const p = STOCK_CATS.find((c) => c.name === category)?.code || "OT", top = Math.max(0, ...all.map((i) => Number(i.sku?.match(new RegExp(`^${p}-(\\d+)$`, "i"))?.[1] || 0))); return `${p}-${String(top + 1).padStart(3, "0")}`; };
  const pic = (i: Pick<StockItem, "image_url" | "category">) => i.image_url || STOCK_CATS.find((c) => c.name === i.category)?.img;
  const edit = (i: StockItem) => setForm({ id: i.id, name: i.name, sku: i.sku || "", category: i.category, unit: i.unit, quantity: String(i.quantity), reserved: String(i.reserved || ""), reorder_at: String(i.reorder_at || ""), unit_cost: String(i.unit_cost || ""), location: i.location || "", image_url: i.image_url || "", notes: i.notes || "" });
  const begin = (kind: Kind, id = "") => setAct({ kind, id, n: "", to: "", note: "" });

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!form) return;
    if (!form.name.trim()) return toast.error("Enter the item name");
    const qty = Number(form.quantity) || 0, reserved = Number(form.reserved) || 0;
    if (reserved > qty) return toast.error("Reserved can't be more than what is in stock");
    const row = { name: form.name.trim(), sku: form.sku.trim().toUpperCase() || nextSku(form.category), category: form.category, unit: form.unit, reserved, reorder_at: Number(form.reorder_at) || 0, unit_cost: Number(form.unit_cost) || 0, location: form.location.trim() || null, image_url: form.image_url || null, notes: form.notes.trim() || null };
    setBusy(true);
    const { error } = form.id ? await supabase.from("vb_stock").update(row).eq("id", form.id) : await supabase.from("vb_stock").insert({ ...row, quantity: qty });
    setBusy(false);
    if (error) return toast.error(error.code === "23505" ? `${row.sku} is already used at ${row.location || "this location"}` : error.message);
    toast.success(form.id ? "Item saved" : `${row.sku} added`); setForm(null); load();
  }
  async function run(e: React.FormEvent) {
    e.preventDefault(); if (!act) return;
    const i = all.find((x) => x.id === act.id), x = Number(act.n);
    if (!i) return toast.error("Choose the item");
    if (act.n === "" || !(act.kind === "adjust" ? x >= 0 : x > 0)) return toast.error("Enter how much");
    if (act.kind === "transfer" && !act.to.trim()) return toast.error("Choose where it is going");
    setBusy(true);
    const note = act.note.trim() || null;
    const { error } = act.kind === "transfer" ? await supabase.rpc("vb_stock_transfer", { p_id: i.id, p_qty: x, p_to: act.to.trim(), p_note: note }) : await supabase.rpc("vb_stock_move", { p_id: i.id, p_change: act.kind === "out" ? -x : act.kind === "in" ? x : 0, p_kind: act.kind, p_note: note, p_count: act.kind === "adjust" ? x : null });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(act.kind === "transfer" ? `${num(x)} ${i.unit} moved to ${act.to.trim()}` : `${i.name}: ${num(act.kind === "adjust" ? x : i.quantity + (act.kind === "out" ? -x : x))} ${i.unit}`); setAct(null); load();
  }
  async function remove(i: StockItem) {
    if (!confirm(`Delete ${i.sku ? `${i.sku} ` : ""}${i.name}? This can't be undone.`)) return;
    const { error } = await supabase.from("vb_stock").delete().eq("id", i.id);
    if (error) return toast.error(error.message);
    toast.success("Item deleted"); load();
  }
  async function order(e: React.FormEvent) {
    e.preventDefault(); if (!buy) return;
    const i = all.find((x) => x.id === buy.stock_id);
    if (!i) return toast.error("Choose the item");
    if (!(Number(buy.quantity) > 0)) return toast.error("Enter how much to order");
    setBusy(true);
    const { error } = await supabase.from("vb_purchases").insert({ stock_id: i.id, item: [i.sku, i.name].filter(Boolean).join(" "), unit: i.unit, supplier: buy.supplier.trim() || null, quantity: Number(buy.quantity), unit_cost: Number(buy.unit_cost) || 0, expected: buy.expected || null, note: buy.note.trim() || null });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Purchase order added"); setBuy(null); setTab("buy"); load();
  }
  async function receive(e: React.FormEvent) {
    e.preventDefault(); if (!got) return;
    if (!(Number(got.n) > 0)) return toast.error("Enter how much arrived");
    setBusy(true);
    const { error } = await supabase.rpc("vb_purchase_receive", { p_id: got.b.id, p_qty: Number(got.n) });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`${num(Number(got.n))} ${got.b.unit || ""} added to stock`); setGot(null); load();
  }
  async function cancel(b: Buy) {
    if (!confirm(`Cancel LPO-${b.no}?`)) return;
    const { error } = await supabase.from("vb_purchases").update({ status: "cancelled" }).eq("id", b.id);
    if (error) return toast.error(error.message);
    toast.success(`LPO-${b.no} cancelled`); load();
  }
  const pdf = async (f: () => Promise<{ save: (n: string) => unknown }>, name: string) => { try { (await f()).save(name); } catch { toast.error("The PDF couldn't be made. Try again."); } };
  const buyPdf = (b: Buy) => pdf(() => tableSheet("Purchase order", `LPO-${b.no}`, [b.supplier || "Supplier", `Date: ${shortDate(b.created_at)}`, b.expected ? `Needed by: ${shortDate(dayOf(b.expected))}` : "", b.note || ""], ["Item", "Quantity", "Unit price", "Total"], [[b.item, `${num(b.quantity)} ${b.unit || ""}`, b.unit_cost, b.quantity * b.unit_cost]], [["Total", b.quantity * b.unit_cost]], cur), `LPO-${b.no}.pdf`);
  const sheetRows = (l: StockItem[]) => l.map((i) => [i.sku, i.name, i.category, i.unit, i.quantity, i.reserved, free(i), i.reorder_at, i.unit_cost, Math.round(worth(i) * 100) / 100, i.location, LOOK[levelOf(i)].label]);
  const HEAD = ["SKU", "Item Name", "Category", "Unit", "In Stock", "Reserved", "Available", "Reorder Level", `Unit Cost (${cur})`, `Stock Value (${cur})`, "Location", "Status"];
  const listPdf = (title: string, l: StockItem[]) => pdf(() => tableSheet(title, shortDate(new Date()), [`${num(l.length)} item${l.length === 1 ? "" : "s"}`], ["SKU", "Item", "Location", "In stock", "Available", "Reorder", "Value"], l.map((i) => [i.sku || "-", i.name, i.location || "-", `${num(i.quantity)} ${i.unit}`, num(free(i)), num(i.reorder_at), worth(i)]), [["Stock value", l.reduce((a, i) => a + worth(i), 0)]], cur), `VBrand ${title.toLowerCase()} ${isoDay(new Date())}.pdf`);

  const box = "btn btn-out !min-h-[44px] !px-3 !text-[14px] 2xl:!px-4 2xl:!text-[16px]", pick = "input !min-h-[44px] !w-auto !py-0 !text-[14px] font-semibold 2xl:!text-[16px] max-sm:!w-full", retry = <button className="font-semibold text-[#1d4fc4]" onClick={load}>Couldn&apos;t load this. Try again</button>;
  const alert = (k: number, label: string, tone: string, dot: string, go: () => void) => <button onClick={go} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[14.5px] font-semibold ring-1 transition hover:brightness-95 2xl:text-[16px] ${tone}`}><span className={`grid h-7 min-w-7 shrink-0 place-items-center rounded-full px-1.5 text-[13.5px] font-bold text-white ${dot}`}>{list ? num(k) : "…"}</span><span className="flex-1">{label}</span><ChevronRight className="h-5 w-5" /></button>;
  const see = (l: Level) => { setLevel(l); setTab("items"); };
  const actItem = act && all.find((x) => x.id === act.id);

  return (
    <div className="fit-z space-y-2.5">
      <PageHead icon={Box} boxed title="Inventory" sub="Track raw materials, finished goods and packaging stock in real time." search={<TopSearch value={q} onChange={setQ} placeholder="Search stock (SKU, product, material)…" />} />
      <Stats flip cols="xl:grid-cols-[1fr_1.3fr_1fr_1fr_1.05fr_1fr]" items={[
        { icon: Box, label: "Total Stock Items", value: v(all.length) },
        { icon: Coins, color: "text-[#159a2c]", label: "Stock Value", value: list ? money(Math.round(value), cur) : "…" },
        { icon: Stock, label: `In Stock (${pct(n("ok"))}%)`, value: v(n("ok")) },
        { icon: TriangleAlert, color: "fill-[#ff8a1a] text-white", label: `Low Stock (${pct(n("low"))}%)`, value: v(n("low")) },
        { icon: CircleX, color: "fill-[#ff1420] text-white", label: `Out of Stock (${pct(n("out"))}%)`, value: v(n("out")) },
        { icon: PackageOpen, color: "text-[#7a35e8]", label: "Pending Receipt", value: buys ? num(waiting.length) : "…" },
      ]} />
      <div role="tablist" className="no-scrollbar flex overflow-x-auto border-b border-line lg:justify-between">{TABS.map(([k, l, I]) => <Tab key={k} on={tab === k} icon={I} onClick={() => setTab(k)}>{l}</Tab>)}</div>

      {tab === "over" && <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-[1.18fr_1.32fr_1.42fr_1fr]">
        <section className="relative min-h-[196px] overflow-hidden rounded-xl bg-white p-3.5 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]"><img src="/media/admin/cartons.webp" alt="" className="absolute bottom-0 right-0 h-[74%] w-auto" />
          <div className="relative"><h2 className="flex items-center gap-2 text-[16px] font-bold 2xl:text-[19px]"><HandCoins className="h-6 w-6" /> Stock Value ({cur})</h2><p className="mt-6 text-[32px] font-bold leading-none text-[#0b1d45] tabular 2xl:text-[38px]">{list ? num(Math.round(value)) : "…"}</p>
            <p className="mt-3 flex items-center gap-2 text-[14px] font-medium 2xl:text-[15.5px]">{grew != null ? <><span className={`rounded-md px-1.5 py-0.5 font-bold ${grew >= 0 ? "bg-[#c9f2cc] text-[#0b6b1c]" : "bg-[#ffd2d4] text-[#c30d18]"}`}>{grew >= 0 ? "↑ +" : "↓ "}{grew}%</span><span className="rounded bg-white/80">vs. previous month</span></> : <span className="text-ink-3">Quantity × unit cost</span>}</p></div></section>
        <Panel icon={Pie} title="Stock by Category"><div className="mt-2 flex items-center gap-3"><Donut size={148} top={[list ? num(all.length) : "…"]} bottom="Items" parts={parts} /><ul className="min-w-0 flex-1 space-y-1.5 text-[13.5px] 2xl:text-[14.5px]">{parts.map((p) => <li key={p.label} className="flex items-center gap-2"><span className="h-3.5 w-3.5 shrink-0 rounded-[3px]" style={{ background: p.color }} /><span className="flex-1 whitespace-nowrap">{p.label}</span><span className="tabular">{pct(p.value)}%</span></li>)}</ul></div></Panel>
        <Panel icon={ArrowLeftRight} title="Stock Movement (Last 30 Days)"><div className="mt-1 flex justify-end gap-4 text-[13px]"><span className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded-[3px] bg-[#1370f5]" />Stock In</span><span className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded-[3px] bg-[#ff8a1a]" />Stock Out</span></div><PairBars data={weeks} a="Stock In" b="Stock Out" /></Panel>
        <Panel icon={BellRing} title="Stock Alerts"><div className="mt-3 space-y-2.5">{alert(n("out"), "Out of Stock Items", "bg-[#ffe9ea] ring-[#f7a9ad]", "bg-[#e4101c]", () => see("out"))}{alert(n("low"), "Low Stock Items", "bg-[#fff3d6] ring-[#f5cf7d]", "bg-[#e06f00]", () => see("low"))}{alert(waiting.length, "Pending Receipts", "bg-[#f0eaff] ring-[#cdbdf5]", "bg-[#6d28d9]", () => setTab("buy"))}</div></Panel>
      </div>}

      {stockView && <div className="flex flex-wrap items-center gap-2 max-sm:grid max-sm:grid-cols-2">
        <button className="btn btn-primary !min-h-[44px] !px-4 !text-[14.5px] 2xl:!text-[16px] max-sm:col-span-2" onClick={() => setForm(newItem())}><Plus className="h-5 w-5" /> Add Stock Item</button>
        <button className={box} onClick={() => begin("in")}><Download className="h-5 w-5" /> Stock In (Receive)</button>
        <button className={box} onClick={() => begin("out")}><Upload className="h-5 w-5" /> Stock Out (Issue)</button>
        <button className={box} onClick={() => begin("adjust")}><RefreshCw className="h-5 w-5" /> Adjust Stock</button>
        <button className={box} onClick={() => begin("transfer")}><ArrowLeftRight className="h-5 w-5" /> Transfer Stock</button>
        <span className="hidden flex-1 xl:block" />
        <select aria-label="Category" className={pick} value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All Categories</option>{STOCK_CATS.map((c) => <option key={c.name}>{c.name}</option>)}</select>
        <select aria-label="Location" className={pick} value={place} onChange={(e) => setPlace(e.target.value)}><option value="">All Locations</option>{places.map((x) => <option key={x}>{x}</option>)}</select>
        <button className={`${box} max-sm:col-span-2`} disabled={!items.length} onClick={() => saveCSV("vbrand-stock", [HEAD, ...sheetRows(items)])}><Download className="h-5 w-5" /> Export</button>
      </div>}

      {stockView && <section className="fit-t slim overflow-hidden rounded-xl bg-white ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]">
        {level && <div className="flex items-center gap-2 px-3 py-2 text-[14.5px]">Showing <b>{LOOK[level].label}</b><button className="font-semibold text-[#1238c4] hover:underline" onClick={() => setLevel("")}>Show all</button></div>}
        <NavyTable flat min={1090} loading={!list && !failed} head={["#", "Item Image", "SKU / Item Name", "Category", "Unit", "In Stock", "Reserved", "Available", "Reorder Level", `Stock Value (${cur})`, "Location", "Status", "Actions"]}
          empty={failed && !list ? retry : list && !items.length ? (all.length ? "No items match." : <><p className="text-[16px] font-semibold text-ink">No stock added yet</p><p>Add your films, printed rolls, bags, boxes and labels here.</p><button className="btn btn-primary mt-4" onClick={() => setForm(newItem())}><Plus className="h-4 w-4" /> Add Stock Item</button></>) : undefined}>
          {cut(items).map((i, k) => { const l = LOOK[levelOf(i)], I = l.icon, c = STOCK_CATS.find((x) => x.name === i.category), none = "text-[#e4101c]"; return (
            <tr key={i.id} className="hover:bg-mist/50"><td className={`${TD} text-center font-bold`}>{a0 + k + 1}</td>
              <td className={`${TD} border-l !py-1`}><span className="mx-auto block h-[42px] w-[76px]">{pic(i) ? <img src={pic(i)} alt="" loading="lazy" className="h-full w-full object-contain" /> : <Box className="mx-auto h-full w-6 text-ink-3" />}</span></td>
              <td className={`${TD} border-l leading-tight`}><b className="block text-[15px]">{i.sku || "—"}</b><span className="text-[13.5px]">{i.name}</span></td>
              <td className={`${TD} border-l text-center`}><span className={`inline-block w-full whitespace-nowrap rounded-md px-2 py-1 text-[13.5px] font-semibold ${c?.chip || "bg-[#e2e7f2] text-[#26324f]"}`}>{i.category}</span></td>
              <td className={`${TD} border-l text-center font-medium`}>{i.unit}</td>
              <td className={`${TD} border-l text-center text-[15px] font-bold tabular ${i.quantity <= 0 ? none : ""}`}>{num(i.quantity)}</td><td className={`${TD} border-l text-center tabular`}>{num(i.reserved)}</td><td className={`${TD} border-l text-center text-[15px] font-bold tabular ${free(i) <= 0 ? none : ""}`}>{num(free(i))}</td><td className={`${TD} border-l text-center tabular`}>{num(i.reorder_at)}</td>
              <td className={`${TD} border-l text-right font-medium tabular`}>{num(Math.round(worth(i)))}</td>
              <td className={`${TD} border-l text-center`}>{i.location ? <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-[#dfe9ff] px-2 py-1 text-[13.5px] font-medium"><Pin className="h-4 w-4 text-[#1238c4]" />{i.location}</span> : "—"}</td>
              <td className={`${TD} border-l text-center`}><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-[13.5px] font-semibold ${l.chip}`}><I className={`h-[18px] w-[18px] ${l.ic}`} />{l.label}</span></td>
              <td className={`${TD} border-l`}><span className="flex justify-center gap-1"><Act icon={Pencil} label={`Edit ${i.name}`} onClick={() => edit(i)} /><More label={`More for ${i.name}`} items={[{ icon: Download, label: "Stock in", onClick: () => begin("in", i.id) }, { icon: Upload, label: "Stock out", onClick: () => begin("out", i.id) }, { icon: RefreshCw, label: "Adjust stock", onClick: () => begin("adjust", i.id) }, { icon: ArrowLeftRight, label: "Transfer stock", onClick: () => begin("transfer", i.id) }, { icon: ShoppingCart, label: "Order more", onClick: () => setBuy({ stock_id: i.id, supplier: "", quantity: "", unit_cost: String(i.unit_cost || ""), expected: "", note: "" }) }, { icon: Trash2, label: "Delete item", bad: true, onClick: () => remove(i) }]} /></span></td></tr>); })}
        </NavyTable>{pager("items")}
      </section>}

      {(tab === "moves" || tab === "adjust") && <section className="fit-t overflow-hidden rounded-xl bg-white ring-1 ring-line">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"><h2 className="text-[17px] font-bold 2xl:text-[19px]">{tab === "adjust" ? "Stock counts and corrections" : "Everything in and out of the store"}</h2><span className="flex gap-2"><button className="btn btn-out btn-sm" disabled={!moves.length} onClick={() => saveCSV("vbrand-stock-movements", [["Date", "Item", "Type", "Change", "Unit", "Location", "Details"], ...moves.map((x) => [shortDate(x.created_at), x.name, MOVE[x.kind], x.change, x.unit, x.location, x.note])])}><Download className="h-4 w-4" /> Export</button>{tab === "adjust" && <button className="btn btn-primary btn-sm" onClick={() => begin("adjust")}><RefreshCw className="h-4 w-4" /> Adjust Stock</button>}</span></div>
        <NavyTable flat min={820} loading={!log && !failed} head={["Date", "Item", "Type", "Change", "Location", "Details"]} empty={failed && !log ? retry : log && !moves.length ? (t ? "Nothing found." : tab === "adjust" ? "No corrections yet." : "No stock has moved yet.") : undefined}>
          {cut(moves).map((x) => { const i = all.find((y) => y.id === x.stock_id); return <tr key={x.id} className="hover:bg-mist/50"><td className={`${TD} whitespace-nowrap`}>{shortDate(x.created_at)}</td><td className={`${TD} border-l font-semibold`}>{i?.sku ? `${i.sku} · ` : ""}{x.name}</td><td className={`${TD} border-l text-center`}><span className={`inline-block whitespace-nowrap rounded-md px-2.5 py-1 text-[13.5px] font-semibold ${{ opening: "bg-[#e2e7f2]", in: "bg-[#c0f0c4]", out: "bg-[#ffe3b0]", adjust: "bg-[#e6d4fb]", transfer: "bg-[#d9e5ff]" }[x.kind]}`}>{MOVE[x.kind]}</span></td><td className={`${TD} whitespace-nowrap border-l text-right font-bold tabular ${x.change < 0 ? "text-[#c30d18]" : "text-[#0b6b1c]"}`}>{x.change > 0 ? "+" : "−"}{num(Math.abs(x.change))} {x.unit}</td><td className={`${TD} border-l`}>{x.location || "—"}</td><td className={`${TD} border-l`}>{x.note || "—"}</td></tr>; })}
        </NavyTable>{pager("movements")}
      </section>}

      {tab === "buy" && <section className="fit-t overflow-hidden rounded-xl bg-white ring-1 ring-line">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"><h2 className="text-[17px] font-bold 2xl:text-[19px]">Orders to suppliers</h2><button className="btn btn-primary btn-sm" onClick={() => setBuy({ stock_id: "", supplier: "", quantity: "", unit_cost: "", expected: "", note: "" })}><Plus className="h-4 w-4" /> New Purchase Order</button></div>
        <NavyTable flat min={920} loading={!buys && !failed} head={["Order No.", "Item", "Supplier", "Ordered", "Received", `Total (${cur})`, "Expected", "Status", "Actions"]} empty={failed && !buys ? retry : buys && !orders.length ? (t ? "Nothing found." : "No purchase orders yet.") : undefined}>
          {cut(orders).map((b) => { const late = b.status === "ordered" && b.expected && daysLeft(dayOf(b.expected)) < 0; return <tr key={b.id} className="hover:bg-mist/50"><td className={`${TD} whitespace-nowrap font-bold`}>LPO-{b.no}</td><td className={`${TD} border-l font-semibold`}>{b.item}</td><td className={`${TD} border-l`}>{b.supplier || "—"}</td><td className={`${TD} whitespace-nowrap border-l text-right tabular`}>{num(b.quantity)} {b.unit}</td><td className={`${TD} border-l text-right tabular`}>{num(b.received)}</td><td className={`${TD} border-l text-right font-semibold tabular`}>{b.unit_cost ? num(Math.round(b.quantity * b.unit_cost)) : "—"}</td><td className={`${TD} whitespace-nowrap border-l text-center ${late ? "font-semibold text-[#c30d18]" : ""}`}>{b.expected ? shortDate(dayOf(b.expected)) : "—"}</td>
            <td className={`${TD} border-l text-center`}><span className={`inline-block whitespace-nowrap rounded-md px-2.5 py-1 text-[13.5px] font-semibold ${b.status === "received" ? "bg-[#c0f0c4]" : b.status === "cancelled" ? "bg-[#ffd2d4]" : "bg-[#e6d4fb]"}`}>{b.status === "received" ? "Received" : b.status === "cancelled" ? "Cancelled" : b.received ? "Partly Received" : "Pending Receipt"}</span></td>
            <td className={`${TD} border-l`}><span className="flex justify-center gap-1">{b.status === "ordered" && <Act icon={PackageCheck} tone="ok" label={`Receive LPO-${b.no}`} onClick={() => setGot({ b, n: String(Math.max(0, b.quantity - b.received)) })} />}<Act icon={Download} label={`Download LPO-${b.no}`} onClick={() => buyPdf(b)} />{b.status === "ordered" && <Act icon={Undo2} tone="bad" label={`Cancel LPO-${b.no}`} onClick={() => cancel(b)} />}</span></td></tr>; })}
        </NavyTable>{pager("purchase orders")}
      </section>}

      {tab === "rep" && <div className="grid gap-2.5 lg:grid-cols-2">
        {([["Category", STOCK_CATS.map((c) => c.name), (i: StockItem) => i.category], ["Location", [...places, "Not set"], (i: StockItem) => i.location || "Not set"]] as [string, string[], (i: StockItem) => string][]).map(([word, keys, key]) => <section key={word} className="min-w-0 overflow-hidden rounded-xl bg-white ring-1 ring-line"><h2 className="px-3 py-2.5 text-[17px] font-bold">Stock by {word.toLowerCase()}</h2>
          <NavyTable flat min={430} loading={!list && !failed} head={[word, "Items", "Low", "Out", `Value (${cur})`]}>{keys.map((x) => { const l = all.filter((i) => key(i) === x); return (l.length > 0 || word === "Category") && <tr key={x}><td className={`${TD} font-semibold`}>{x}</td><td className={`${TD} border-l text-right tabular`}>{num(l.length)}</td><td className={`${TD} border-l text-right tabular`}>{num(l.filter((i) => levelOf(i) === "low").length)}</td><td className={`${TD} border-l text-right tabular`}>{num(l.filter((i) => levelOf(i) === "out").length)}</td><td className={`${TD} border-l text-right font-bold tabular`}>{num(Math.round(l.reduce((a, i) => a + worth(i), 0)))}</td></tr>; })}</NavyTable></section>)}
        <div className="grid gap-2 sm:grid-cols-3 lg:col-span-2"><button className={box} onClick={() => listPdf("Stock valuation", all)}><FileText className="h-5 w-5" /> Stock valuation (PDF)</button><button className={box} onClick={() => listPdf("Reorder list", all.filter((i) => levelOf(i) !== "ok"))}><TriangleAlert className="h-5 w-5" /> Reorder list (PDF)</button><button className={box} onClick={() => saveCSV("vbrand-stock", [HEAD, ...sheetRows(all)])}><Download className="h-5 w-5" /> Full list (Excel)</button></div>
      </div>}

      <Sheet open={!!form} onClose={() => setForm(null)} side="right" title={form?.id ? "Edit stock item" : "Add stock item"}>
        {form && <form onSubmit={save} className="grid gap-4 p-5 sm:grid-cols-2">
          <div className="flex items-center gap-4 sm:col-span-2"><span className="grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-xl bg-mist ring-1 ring-line">{pic(form) ? <img src={pic(form)} alt="" className="h-full w-full object-contain" /> : <Box className="h-7 w-7 text-ink-3" />}</span><label className="btn btn-out btn-sm cursor-pointer">{busy ? <Spinner /> : <Upload className="h-4 w-4" />} Change picture<input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setBusy(true); try { const url = await uploadAsset(f); setForm((x) => x && { ...x, image_url: url }); } catch (er) { toast.error(er instanceof Error ? er.message : "Upload failed"); } setBusy(false); }} /></label></div>
          <Field label="Item name" className="sm:col-span-2"><input autoFocus className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. BOPP Film Roll – 15µ, 400 mm" /></Field>
          <Field label="Category"><select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{[...new Set([...STOCK_CATS.map((c) => c.name), form.category])].map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="SKU"><input className="input uppercase" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder={nextSku(form.category)} /></Field>
          <Field label="Unit"><select className="input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>{[...new Set([...UNITS, form.unit])].map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Location"><input className="input" list="iv-p" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
          {form.id ? <Field label="In stock"><button type="button" className="input flex items-center justify-between text-left" onClick={() => { const id = form.id!; setForm(null); begin("adjust", id); }}><b>{num(Number(form.quantity))} {form.unit}</b><span className="text-[14px] font-semibold text-[#1238c4]">Adjust</span></button></Field> : <Field label="In stock now"><input className="input" inputMode="decimal" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: digits(e.target.value) })} /></Field>}
          <Field label="Reserved for orders"><input className="input" inputMode="decimal" value={form.reserved} onChange={(e) => setForm({ ...form, reserved: digits(e.target.value) })} /></Field>
          <Field label="Reorder level"><input className="input" inputMode="decimal" value={form.reorder_at} onChange={(e) => setForm({ ...form, reorder_at: digits(e.target.value) })} /></Field>
          <Field label={`Cost per unit (${cur})`}><input className="input" inputMode="decimal" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: digits(e.target.value) })} /></Field>
          <button className="btn btn-primary btn-lg sm:col-span-2" disabled={busy}>{busy && <Spinner />} {form.id ? "Save" : "Add item"}</button>
        </form>}
      </Sheet>
      <datalist id="iv-p">{places.map((x) => <option key={x} value={x} />)}</datalist><datalist id="iv-s">{suppliers.map((x) => <option key={x} value={x} />)}</datalist>

      <Sheet open={!!act} onClose={() => setAct(null)} title={act ? ACTS[act.kind].title : ""}>
        {act && <form onSubmit={run} className="grid gap-4 p-5">
          <Field label="Item"><select className="input" value={act.id} onChange={(e) => setAct({ ...act, id: e.target.value })}><option value="">{all.length ? "Choose the item" : "No stock added yet"}</option>{all.map((i) => <option key={i.id} value={i.id}>{[i.sku, i.name, i.location].filter(Boolean).join(" · ")}</option>)}</select></Field>
          {actItem && <p className="rounded-lg bg-mist px-3 py-2 text-[14.5px]">In stock <b>{num(actItem.quantity)} {actItem.unit}</b> · Available <b>{num(free(actItem))}</b></p>}
          <Field label={`${ACTS[act.kind].how}${actItem ? ` (${actItem.unit})` : ""}`}><input className="input" inputMode="decimal" value={act.n} onChange={(e) => setAct({ ...act, n: digits(e.target.value) })} /></Field>
          {act.kind === "transfer" && <Field label="Move to"><input className="input" list="iv-p" value={act.to} onChange={(e) => setAct({ ...act, to: e.target.value })} /></Field>}
          <Field label={act.kind === "in" ? "Supplier or note" : act.kind === "out" ? "Order or reason" : act.kind === "adjust" ? "Reason" : "Note"}><input className="input" value={act.note} onChange={(e) => setAct({ ...act, note: e.target.value })} /></Field>
          <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? <Spinner /> : <Check className="h-5 w-5" />} {ACTS[act.kind].button}</button>
        </form>}
      </Sheet>
      <Sheet open={!!buy} onClose={() => setBuy(null)} side="right" title="New purchase order">
        {buy && <form onSubmit={order} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Item" className="sm:col-span-2"><select className="input" value={buy.stock_id} onChange={(e) => setBuy({ ...buy, stock_id: e.target.value, unit_cost: String(all.find((i) => i.id === e.target.value)?.unit_cost || "") })}><option value="">{all.length ? "Choose the item" : "Add the stock item first"}</option>{all.map((i) => <option key={i.id} value={i.id}>{[i.sku, i.name, i.location].filter(Boolean).join(" · ")}</option>)}</select></Field>
          <Field label="Supplier" className="sm:col-span-2"><input className="input" list="iv-s" value={buy.supplier} onChange={(e) => setBuy({ ...buy, supplier: e.target.value })} /></Field>
          <Field label={`Quantity${all.find((i) => i.id === buy.stock_id) ? ` (${all.find((i) => i.id === buy.stock_id)!.unit})` : ""}`}><input className="input" inputMode="decimal" value={buy.quantity} onChange={(e) => setBuy({ ...buy, quantity: digits(e.target.value) })} /></Field>
          <Field label={`Cost per unit (${cur})`}><input className="input" inputMode="decimal" value={buy.unit_cost} onChange={(e) => setBuy({ ...buy, unit_cost: digits(e.target.value) })} /></Field>
          <Field label="Expected on"><input className="input" type="date" value={buy.expected} onChange={(e) => setBuy({ ...buy, expected: e.target.value })} /></Field>
          <Field label="Note"><input className="input" value={buy.note} onChange={(e) => setBuy({ ...buy, note: e.target.value })} /></Field>
          <button className="btn btn-primary btn-lg sm:col-span-2" disabled={busy}>{busy && <Spinner />} Save purchase order</button>
        </form>}
      </Sheet>
      <Sheet open={!!got} onClose={() => setGot(null)} title={got ? `Receive LPO-${got.b.no}` : ""}>
        {got && <form onSubmit={receive} className="grid gap-4 p-5"><p>{got.b.item}<br /><span className="text-ink-3">Ordered {num(got.b.quantity)} {got.b.unit} · received so far {num(got.b.received)}</span></p>
          <Field label={`How much arrived${got.b.unit ? ` (${got.b.unit})` : ""}`}><input autoFocus className="input" inputMode="decimal" value={got.n} onChange={(e) => setGot({ ...got, n: digits(e.target.value) })} /></Field>
          <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? <Spinner /> : <PackageCheck className="h-5 w-5" />} Add to stock</button></form>}
      </Sheet>
    </div>
  );
}
