"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Archive, ArrowRight, CalendarDays, ClipboardList, CircleCheck, CircleX, Clock3, Download, Eye, Layers, ListFilter, Package, Plus, Printer, Scissors, ShieldCheck, ShoppingBag, SquarePen, Tag, Trash2, TriangleAlert, type LucideIcon } from "lucide-react";
import { notify, supabase } from "@/lib/supabase";
import { savePoint, useAdmin, useSeesPoints } from "@/lib/adminStore";
import PointPick from "@/components/admin/PointPick";
import { useApp } from "@/lib/store";
import { kindOf } from "@/lib/categories";
import { num, PRINT_FLOW, STATUS_LABEL } from "@/lib/format";
import { loadClients, type Client } from "@/lib/clients";
import { dayOf, daysLeft, dueOf, isoDay, isOrder, itemsOf, PLANTS, poNo, printOrder, progressOf, quoteState, saveCSV, shortDate } from "@/lib/ops";
import type { Order, OrderStatus } from "@/lib/types";
import { Field, Sheet, Spinner } from "@/components/ui";
import { Act, More, NavyTable, PageHead, Pager, Panel, Stats, Tab, TD, Thumb, TopSearch } from "@/components/admin/ui";
import { Donut } from "@/components/admin/charts";
import NewOrder from "@/components/admin/NewOrder";
import OrderDrawer from "@/components/admin/OrderDrawer";
import StageBoard from "@/components/admin/StageBoard";
import { Gear, Person, Plant, PlayDot, Stock } from "@/components/admin/icons";

type Machine = { id: string; name: string; utilization: number; state: "running" | "idle" | "maintenance" | "off"; notes: string | null; sort: number };
type Check = { id: string; order_id: string | null; result: "pass" | "fail"; checked: number | null; rejected: number | null; notes: string | null; created_at: string };
type Used = { id: number; stock_id: string | null; name: string; unit: string | null; change: number; kind: string; created_at: string };
type Key = "run" | "queue" | "done" | "late";
type TabKey = "over" | "orders" | "plan" | "machines" | "material" | "quality";
const LOOK: Record<Key, { label: string; icon: LucideIcon; chip: string; ic: string; color: string }> = {
  done: { label: "Completed", icon: CircleCheck, chip: "bg-[#c9f2cc]", ic: "fill-[#159a2c] text-white", color: "#159a2c" },
  run: { label: "In Production", icon: PlayDot, chip: "bg-[#c9f2cc]", ic: "text-[#159a2c]", color: "#1370f5" },
  queue: { label: "Queued", icon: Clock3, chip: "bg-[#ffe3b0]", ic: "fill-[#ff9500] text-white", color: "#ff9500" },
  late: { label: "Delayed", icon: TriangleAlert, chip: "bg-[#ffd2d4]", ic: "text-[#e4101c]", color: "#ff1420" },
};
const STATE = { running: { label: "Running", chip: "bg-[#b5f3b8] text-[#0b3d17]" }, idle: { label: "Idle", chip: "bg-[#e2e7f2] text-[#26324f]" }, maintenance: { label: "Maintenance", chip: "bg-[#ffe3b0] text-[#5c3b00]" }, off: { label: "Off", chip: "bg-[#ffd2d4] text-[#8a1020]" } };
const TYPES: { label: string; icon: LucideIcon; shelves: string[] }[] = [
  { label: "Polybags & Sacks", icon: ShoppingBag, shelves: ["Polybags & Sacks"] }, { label: "Printed Rolls (Flexo)", icon: Printer, shelves: ["Printed Rolls"] },
  { label: "Laminates & Pouches", icon: Layers, shelves: ["Films & Laminates", "Pouches"] }, { label: "Boxes (Die-Cut)", icon: Package, shelves: ["Boxes (Die-Cut)"] },
  { label: "Labels & Stickers", icon: Tag, shelves: ["Labels & Stickers", "Tags & Labels"] }, { label: "Others", icon: Archive, shelves: [] },
];
const POINT: Record<string, string> = { "Nairobi – Flexo": PLANTS[0], "Nairobi – Digital": PLANTS[1], "Nairobi – Lamination": "Nairobi Factory (Lamination Plant)", "Nairobi – Die-Cut": PLANTS[3], "Nairobi – Labels": "Nairobi Factory (Labels Plant)" };
const LINES = ["Flexo Press (4C)", "Digital Press", "Lamination Line", "Lamination + Slitting", "Die-Cut / Sack Line"];
const tint = (f: string) => (/digital/i.test(f) ? ["bg-[#fff0d6]", "text-[#ff9500]"] : /lamin/i.test(f) ? ["bg-[#f0e6ff]", "text-[#6d28d9]"] : /sack/i.test(f) ? ["bg-[#dcf7df]", "text-[#159a2c]"] : ["bg-[#e0ecff]", "text-[#1370f5]"]);
const FINISHED: OrderStatus[] = ["ready", "dispatched", "delivered", "completed"], WAITING: OrderStatus[] = ["received", "artwork_review", "designing", "approved"], PER = 5;
type Job = { id: string; factory: string; machine: string; start_date: string; due_date: string; status: OrderStatus | "" };

const Bar = ({ v, color, h = "h-2.5" }: { v: number; color: string; h?: string }) => <span className={`block min-w-[34px] flex-1 overflow-hidden rounded-[4px] bg-[#d6dfef] ${h}`}><span className="block h-full rounded-[4px]" style={{ width: `${Math.min(100, Math.max(0, v))}%`, background: color }} /></span>;

export default function Manufacturing() {
  const router = useRouter(), sees = useSeesPoints(), factoryOf = useAdmin((s) => s.factories);
  const orders = useAdmin((s) => s.orders), products = useAdmin((s) => s.products), info = useAdmin((s) => s.info), upsert = useAdmin((s) => s.upsertOrder), cur = useApp((s) => s.settings.currency), place = useApp((s) => s.settings.default_location) || "";
  const [clients, setClients] = useState<Client[]>([]);
  const [machines, setMachines] = useState<Machine[] | null>(null);
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [used, setUsed] = useState<Used[] | null>(null);
  const [stock, setStock] = useState<{ id: string; name: string; unit: string; quantity: number }[]>([]);
  const [began, setBegan] = useState<Record<string, string>>({});
  const [ended, setEnded] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<TabKey>("over");
  const [list, setList] = useState<"run" | "queue" | "done">("run");
  const [q, setQ] = useState("");
  const none = { factory: "", machine: "", state: "" };
  const [f, setF] = useState(none);
  const [filter, setFilter] = useState(false);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [mach, setMach] = useState<Partial<Machine> | null>(null);
  const [check, setCheck] = useState<{ order_id: string; result: "pass" | "fail"; checked: string; rejected: string; notes: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState<string | null>(null);

  const load = () => Promise.all([
    supabase.from("vb_machines").select("*").order("sort").order("name"),
    supabase.from("vb_quality").select("*").order("created_at", { ascending: false }).limit(2000),
    supabase.from("vb_stock_log").select("*").order("created_at", { ascending: false }).limit(5000),
    supabase.from("vb_stock").select("id, name, unit, quantity").order("name"),
  ]).then(([a, b, c, d]) => { setFailed(!!(a.error || b.error || c.error)); if (!a.error) setMachines(a.data as Machine[]); if (!b.error) setChecks(b.data as Check[]); if (!c.error) setUsed((c.data as Used[]).map((x) => ({ ...x, change: Number(x.change) }))); if (!d.error) setStock((d.data as typeof stock).map((x) => ({ ...x, quantity: Number(x.quantity) }))); });
  useEffect(() => { load(); loadClients().then(setClients).catch(() => {}); }, []);
  // The day each order really started and finished, from its own history.
  const moved = (orders || []).map((o) => o.status).join();
  useEffect(() => {
    supabase.from("vb_order_events").select("order_id, status, created_at").in("status", ["plate_making", "printing", "ready", "completed"]).order("created_at").limit(5000).then(({ data }) => {
      const a: Record<string, string> = {}, b: Record<string, string> = {};
      for (const e of (data || []) as { order_id: string; status: string; created_at: string }[]) (["ready", "completed"].includes(e.status) ? b : a)[e.order_id] ??= e.created_at;
      setBegan(a); setEnded(b);
    });
  }, [moved]);
  useEffect(() => { setPage(1); }, [q, list, f]);

  const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  const jobs = useMemo(() => (orders || []).filter((o) => o.kind === "print" && o.status !== "cancelled" && isOrder(o) && ["accepted", "converted"].includes(quoteState(o))).map((o) => {
    const done = FINISHED.includes(o.status), due = dueOf(o, products), end = ended[o.id] || o.updated_at || o.created_at, start = o.start_date ? dayOf(o.start_date) : began[o.id] ? new Date(began[o.id]) : null;
    const key: Key = done ? "done" : daysLeft(due.date) < 0 ? "late" : WAITING.includes(o.status) ? "queue" : "run";
    const point = o.product_id ? info[o.product_id]?.production_point : null;
    return { o, key, due, start, end: done ? new Date(end) : null, factory: sees ? factoryOf[o.id] || (point ? POINT[point] || point : place) : "" };
  }), [orders, products, info, began, ended, place, sees, factoryOf]);
  const live = jobs.filter((j) => j.key !== "done"), fresh = jobs.filter((j) => j.key === "done" && j.end! >= month), shown = [...live, ...fresh];
  const n = (k: Key) => (k === "done" ? fresh.length : live.filter((j) => j.key === k).length), v = (x: number) => (orders ? num(x) : "…"), pct = (x: number) => (shown.length ? Math.round((x / shown.length) * 100) : 0);
  const on = (machines || []).filter((m) => m.state !== "off"), load0 = on.length ? Math.round(on.reduce((a, m) => a + m.utilization, 0) / on.length) : 0;
  const lines = shown.flatMap((j) => itemsOf(j.o)), typeOf = (id: string | null) => Math.max(0, TYPES.findIndex((t) => t.shelves.includes(id ? kindOf(info[id]?.shelf) : "")) + 1 || TYPES.length) - 1;
  const types = TYPES.map((t, i) => ({ ...t, v: lines.length ? Math.round((lines.filter((l) => typeOf(l.product_id) === i).length / lines.length) * 100) : 0 }));
  const group = { run: live.filter((j) => !WAITING.includes(j.o.status)), queue: live.filter((j) => WAITING.includes(j.o.status)), done: fresh };
  const t = q.trim().toLowerCase(), hit = (j: (typeof jobs)[number]) => !t || [poNo(j.o), j.o.order_no, j.o.customer_name, j.o.business_name, j.factory, j.o.machine, ...itemsOf(j.o).map((i) => i.name)].some((x) => x?.toLowerCase().includes(t));
  const pass = (j: (typeof jobs)[number]) => hit(j) && (!f.factory || j.factory === f.factory) && (!f.machine || j.o.machine === f.machine) && (!f.state || j.key === f.state);
  const found = (t && tab === "over" ? jobs : group[list]).filter(pass);
  const pages = Math.max(1, Math.ceil(found.length / PER)), now = Math.min(page, pages), a0 = (now - 1) * PER, rows = found.slice(a0, a0 + PER);
  const pic = (o: Order) => o.preview_url || products?.find((p) => p.id === o.product_id)?.image_url;
  const tag = (o: Order) => (clients.find((c) => c.id === o.client_id) || clients.find((c) => !!o.business_name && c.company?.toLowerCase() === o.business_name.toLowerCase()))?.category;
  const factories = [...new Set([...PLANTS, ...jobs.map((j) => j.factory)].filter(Boolean))], lineNames = [...new Set([...LINES, ...(machines || []).map((m) => m.name), ...jobs.map((j) => j.o.machine || "")].filter(Boolean))];
  const orderName = (id: string | null) => { const o = orders?.find((x) => x.id === id); return o ? `${poNo(o)} · ${o.business_name || o.customer_name}` : "—"; };

  async function change(o: Order, p: Partial<Order>, msg: string) {
    const { data, error } = await supabase.from("vb_orders").update(p).eq("id", o.id).select("*").single();
    if (error) { toast.error(error.message); return false; }
    upsert(data as Order); if (p.status && p.status !== o.status) notify("status_update", { order_id: o.id });
    toast.success(msg); return true;
  }
  async function move(o: Order, dir: 1 | -1) {
    const to = PRINT_FLOW[PRINT_FLOW.indexOf(o.status) + dir] as OrderStatus | undefined;
    if (!to || moving) return;
    setMoving(o.id); await change(o, { status: to }, `${o.order_no} → ${STATUS_LABEL[to]}`); setMoving(null);
  }
  const edit = (o?: Order) => setJob(o ? { id: o.id, factory: jobs.find((j) => j.o.id === o.id)?.factory || "", machine: o.machine || "", start_date: o.start_date || (began[o.id] ? isoDay(new Date(began[o.id])) : ""), due_date: o.due_date || isoDay(dueOf(o, products).date), status: o.status } : { id: "", factory: "", machine: "", start_date: isoDay(new Date()), due_date: "", status: "" });
  async function saveJob(e: React.FormEvent) {
    e.preventDefault(); const o = orders?.find((x) => x.id === job?.id);
    if (!job || !o) return toast.error("Choose an order");
    if (job.start_date && job.due_date && job.due_date < job.start_date) return toast.error("Completion can't be before the start date");
    setBusy(true);
    const bad = await savePoint("order_id", o.id, job.factory);
    if (bad) { setBusy(false); return toast.error(bad); }
    const ok = await change(o, { machine: job.machine.trim() || null, start_date: job.start_date || null, due_date: job.due_date || null, ...(job.status && job.status !== o.status ? { status: job.status } : {}) }, `${poNo(o)} saved`);
    setBusy(false); if (ok) setJob(null);
  }
  async function write(table: string, row: Record<string, unknown>, id: string | undefined, msg: string, close: () => void) {
    setBusy(true); const { error } = id ? await supabase.from(table).update(row).eq("id", id) : await supabase.from(table).insert(row); setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success(msg); close(); load();
  }
  function saveMachine(e: React.FormEvent) {
    e.preventDefault(); if (!mach?.name?.trim()) return toast.error("Enter the machine name");
    write("vb_machines", { name: mach.name.trim(), utilization: Math.min(100, Math.max(0, Number(mach.utilization) || 0)), state: mach.state || "idle", notes: mach.notes?.trim() || null, sort: mach.sort ?? (machines?.length || 0) + 1 }, mach.id, "Machine saved", () => setMach(null));
  }
  async function dropMachine(m: Partial<Machine>) { if (!confirm(`Remove ${m.name} from the list? This can't be undone.`)) return; const { error } = await supabase.from("vb_machines").delete().eq("id", m.id!); if (error) return toast.error(error.message); toast.success("Machine removed"); setMach(null); load(); }
  function saveCheck(e: React.FormEvent) {
    e.preventDefault(); if (!check?.order_id) return toast.error("Choose an order");
    const a = Number(check.checked) || 0, b = Number(check.rejected) || 0; if (b > a) return toast.error("Rejected can't be more than checked");
    write("vb_quality", { order_id: check.order_id, result: check.result, checked: a, rejected: b, notes: check.notes.trim() || null }, undefined, "Quality check saved", () => setCheck(null));
  }
  const newCheck = (id = "") => setCheck({ order_id: id, result: "pass", checked: "", rejected: "", notes: "" });
  const doExport = () => saveCSV("vbrand-production", [["PO", "Order", "Customer", "Products", "Quantity", "Progress %", "Start Date", "Est. Completion", ...(sees ? ["Factory"] : []), "Machine / Line", "Status"], ...found.map((j) => [poNo(j.o), j.o.order_no, j.o.business_name || j.o.customer_name, itemsOf(j.o).map((i) => i.name).join("; "), j.o.quantity, progressOf(j.o), j.start ? isoDay(j.start) : "", isoDay(j.end || j.due.date), ...(sees ? [j.factory] : []), j.o.machine, LOOK[j.key].label])]);

  const Chip = ({ k }: { k: Key }) => { const x = LOOK[k]; return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-[13.5px] font-semibold ${x.chip}`}><x.icon className={`h-5 w-5 ${x.ic}`} />{x.label}</span>; };
  const retry = <button className="font-semibold text-[#1d4fc4]" onClick={load}>Couldn&apos;t load this. Try again</button>;
  const tableTop = (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line">
      <div role="tablist" className="no-scrollbar flex overflow-x-auto"><Tab on={list === "run"} icon={Gear} onClick={() => setList("run")}>Active Production Orders ({v(group.run.length)})</Tab><Tab on={list === "queue"} icon={CalendarDays} onClick={() => setList("queue")}>Upcoming ({v(group.queue.length)})</Tab><Tab on={list === "done"} icon={CircleCheck} tone="fill-[#012056] text-white" onClick={() => setList("done")}>Completed ({v(group.done.length)})</Tab></div>
      <div className="relative flex flex-wrap gap-2 max-lg:pb-2 max-sm:w-full [&_.btn]:!min-h-[40px] [&_.btn]:!px-3.5 [&_.btn]:!text-[14.5px]">
        <button className="btn btn-primary max-sm:w-full" onClick={() => edit()}><Plus className="h-5 w-5" /> New Production Order</button>
        <button className="btn btn-out max-sm:flex-1" disabled={!found.length} onClick={doExport}><Download className="h-4 w-4" /> Export</button>
        <button className="btn btn-out max-sm:flex-1" aria-expanded={filter} onClick={() => setFilter(!filter)}><ListFilter className="h-4 w-4" /> Filter{(f.factory || f.machine || f.state) && <span className="h-2 w-2 rounded-full bg-[#ff8a00]" />}</button>
        {filter && <div className="absolute right-0 top-full z-30 mt-1.5 grid w-[270px] gap-3 rounded-xl bg-white p-4 shadow-xl ring-1 ring-line">
          {sees && <Field label="Production factory"><select className="input" value={f.factory} onChange={(e) => setF({ ...f, factory: e.target.value })}><option value="">All</option>{factories.map((x) => <option key={x}>{x}</option>)}</select></Field>}
          <Field label="Machine / line"><select className="input" value={f.machine} onChange={(e) => setF({ ...f, machine: e.target.value })}><option value="">All</option>{lineNames.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Status"><select className="input" value={f.state} onChange={(e) => setF({ ...f, state: e.target.value })}><option value="">All</option>{(Object.keys(LOOK) as Key[]).map((k) => <option key={k} value={k}>{LOOK[k].label}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-2"><button className="btn btn-out" onClick={() => setF(none)}>Clear</button><button className="btn btn-primary" onClick={() => setFilter(false)}>Done</button></div></div>}
      </div>
    </div>);
  const table = (
    <section className="slim overflow-hidden rounded-xl bg-white ring-1 ring-line">
      <NavyTable flat min={1120} loading={!orders} head={["#", "Production Order (PO)", "Customer / Order Ref.", "Product", "Qty to Produce", "Progress", "Start Date", "Est. Completion", ...(sees ? ["Production Factory"] : []), "Machine / Line", "Status", "Actions"]}
        empty={orders && !rows.length ? (jobs.length && (t || f.factory || f.machine || f.state) ? "No production orders match." : <><p className="text-[16px] font-semibold text-ink">{{ run: "Nothing in production right now", queue: "Nothing is waiting", done: "Nothing completed this month yet" }[list]}</p><button className="btn btn-primary mt-4" onClick={() => edit()}><Plus className="h-4 w-4" /> New Production Order</button></>) : undefined}>
        {rows.map(({ o, key, due, start, end, factory }, i) => { const p = progressOf(o), [bg, fg] = tint(factory), [plant, line] = factory.split(/\s*(?=\()/); const its = itemsOf(o); return (
          <tr key={o.id} className="hover:bg-mist/50">
            <td className={`${TD} text-center font-semibold`}>{a0 + i + 1}</td>
            <td className={`${TD} whitespace-nowrap border-l`}><b className="block leading-tight">{poNo(o)}</b><span className="text-[13px]">{o.order_no}</span></td>
            <td className={`${TD} border-l`}><span className="flex items-center gap-2"><Person className="h-5 w-5 shrink-0" /><span><b className="block leading-tight">{o.business_name || o.customer_name}</b>{tag(o) && <span className="mt-0.5 inline-block whitespace-nowrap rounded-full bg-[#ffcf33] px-2 text-[12px] font-semibold">{tag(o)}</span>}</span></span></td>
            <td className={`${TD} border-l`}><span className="flex items-center gap-2 text-[13.5px] leading-tight"><Thumb src={pic(o)} /><span>{its[0].name}{its.length > 1 && <span className="block text-ink-3">+{its.length - 1} more</span>}</span></span></td>
            <td className={`${TD} whitespace-nowrap border-l text-right tabular`}>{num(o.quantity)} pcs</td>
            <td className={`${TD} border-l`}><span className="flex items-center gap-2"><Bar v={p} color={p >= 70 ? "#159a2c" : p >= 35 ? "#1370f5" : "#ff8a1a"} /><b className="w-10 text-right tabular">{p}%</b></span></td>
            <td className={`${TD} whitespace-nowrap border-l text-center text-[13.5px]`}>{start ? shortDate(start) : <button className="font-semibold text-[#1238c4] hover:underline" onClick={() => edit(o)}>Set date</button>}</td>
            <td className={`${TD} whitespace-nowrap border-l text-center text-[13.5px] ${key === "late" ? "font-semibold text-[#c30d18]" : ""}`}>{shortDate(end || due.date)}</td>
            {sees && <td className={`${TD} border-l`}>{factory ? <span className={`inline-flex items-center gap-2 rounded-md px-1.5 py-1 text-[13px] leading-tight ${bg}`}><Plant className={`h-6 w-6 shrink-0 ${fg}`} /><span className="whitespace-nowrap">{plant}<span className="block">{line}</span></span></span> : <button className="whitespace-nowrap text-[13.5px] font-semibold text-[#1238c4] hover:underline" onClick={() => edit(o)}>Choose factory</button>}</td>}
            <td className={`${TD} border-l text-[13.5px]`}>{o.machine || <button className="whitespace-nowrap font-semibold text-[#1238c4] hover:underline" onClick={() => edit(o)}>Choose line</button>}</td>
            <td className={`${TD} border-l text-center`}><Chip k={key} /></td>
            <td className={`${TD} border-l`}><span className="flex justify-center gap-1"><Act icon={Eye} label={`See ${poNo(o)}`} onClick={() => setOpen(o.id)} /><Act icon={SquarePen} label={`Edit ${poNo(o)}`} onClick={() => edit(o)} /><More label={`More for ${poNo(o)}`} items={[!FINISHED.includes(o.status) && { icon: ArrowRight, label: `Move to ${STATUS_LABEL[PRINT_FLOW[PRINT_FLOW.indexOf(o.status) + 1]] || "next step"}`, onClick: () => { move(o, 1); } }, { icon: ShieldCheck, label: "Quality check", onClick: () => newCheck(o.id) }, { icon: Printer, label: "Print order sheet", onClick: () => { printOrder(o, products, cur).catch(() => toast.error("Couldn't print. Try again.")); } }]} /></span></td>
          </tr>); })}
      </NavyTable>
      {found.length > PER && <Pager page={now} pages={pages} onPage={setPage} text={`Showing ${a0 + 1} – ${a0 + rows.length} of ${num(found.length)} production orders`} />}
    </section>);

  // Schedule: two weeks from Monday.
  const monday = new Date(); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const days = Array.from({ length: 14 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)), off = (d: Date) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - monday.getTime()) / 864e5), today = off(new Date());
  const plan = live.filter(hit).sort((a, b) => a.due.date.getTime() - b.due.date.getTime());
  const since = new Date(Date.now() - 30 * 864e5).toISOString(), mats = Object.values((used || []).filter((u) => u.created_at >= since && (u.kind === "in" || u.kind === "out")).reduce<Record<string, { name: string; unit: string | null; out: number; in: number; left: number | null }>>((a, u) => { const k = u.stock_id || u.name, x = (a[k] ||= { name: u.name, unit: u.unit, out: 0, in: 0, left: stock.find((s) => s.id === u.stock_id)?.quantity ?? null }); if (u.change < 0) x.out -= u.change; else x.in += u.change; return a; }, {})).filter((m) => !t || m.name.toLowerCase().includes(t)).sort((a, b) => b.out - a.out);
  const seen = (checks || []).filter((c) => !t || orderName(c.order_id).toLowerCase().includes(t)), okRate = checks?.length ? Math.round((checks.filter((c) => c.result === "pass").length / checks.length) * 100) : 0;
  const top = "flex flex-wrap items-center justify-between gap-2 px-3 py-2.5", h2 = "text-[17px] font-bold 2xl:text-[19px]";

  return (
    <div className="fit-z space-y-2.5">
      <PageHead icon={Plant} boxed title="Manufacturing" sub="Plan, schedule and track production across all packaging lines." search={<TopSearch value={q} onChange={setQ} placeholder="Search production (PO, Order, Product)…" />} />
      <Stats flip items={[
        { icon: ClipboardList, label: "Production Orders", value: v(shown.length) },
        { icon: PlayDot, color: "text-[#159a2c] !h-12 !w-12", label: "In Production", value: v(n("run")) },
        { icon: Clock3, color: "text-[#ff9500]", label: "Queued", value: v(n("queue")) },
        { icon: CircleCheck, color: "fill-[#159a2c] text-white !h-12 !w-12", label: "Completed", value: v(n("done")), sub: "(This Month)" },
        { icon: TriangleAlert, color: "text-[#ff1420]", label: "Delayed", value: v(n("late")) },
        { icon: Gear, color: "text-[#1c7f92]", label: "Machine Utilization", value: machines ? `${load0}%` : "…" },
      ]} />
      <div role="tablist" className="no-scrollbar flex overflow-x-auto rounded-xl bg-white ring-1 ring-line lg:justify-between">
        {([["over", "Production Overview", Plant], ["orders", "Production Orders", ClipboardList], ["plan", "Production Schedule", CalendarDays], ["machines", "Machine Status", Gear], ["material", "Material Consumption", Layers], ["quality", "Quality Control", ShieldCheck]] as [TabKey, string, LucideIcon][]).map(([k, l, I]) => <Tab key={k} on={tab === k} icon={I} onClick={() => setTab(k)}>{l}</Tab>)}
      </div>

      {tab === "over" && <>
        <div className="relative flex h-[118px] items-center overflow-hidden rounded-xl bg-[linear-gradient(90deg,#0a1a3f,#0d2a6b_55%,#3a5a9c)] lg:h-[132px] 2xl:h-[150px]">
          <img src="/media/admin/press.webp" alt="" className="h-full w-[42%] object-cover object-left max-md:absolute max-md:inset-0 max-md:w-full max-md:opacity-45" />
          <div className="relative z-10 flex-1 whitespace-nowrap px-5 text-[24px] font-semibold leading-tight text-white md:px-2 md:text-center lg:text-[26px] 2xl:text-[31px]"><span className="inline-block text-left">From Design to<br /><b className="text-[#ffd21a]">Finished Packaging</b><svg viewBox="0 0 200 14" className="ml-auto mt-0.5 h-3 w-4/5" aria-hidden><path d="M0 13Q100-3 200 4 110 2 0 13z" fill="#ff9a1a" /></svg></span></div>
          <img src="/media/admin/press-range.webp" alt="VBrand sacks, bread bags, coffee pouches, labels and boxes" className="h-full w-[38%] object-cover object-right max-md:hidden" />
        </div>
        <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
          <Panel icon={Stock} title="Production Status"><div className="mt-2 flex items-center gap-5"><Donut size={150} top={[v(shown.length)]} bottom="Production Orders" parts={(["done", "run", "queue", "late"] as Key[]).map((k) => ({ label: LOOK[k].label, value: n(k), color: LOOK[k].color }))} /><ul className="space-y-3 text-[14px] 2xl:text-[16px]">{(["done", "run", "queue", "late"] as Key[]).map((k) => <li key={k} className="flex items-center gap-2 whitespace-nowrap"><span className="h-3.5 w-3.5 rounded-[3px]" style={{ background: LOOK[k].color }} />{LOOK[k].label} – {n(k)} ({pct(n(k))}%)</li>)}</ul></div></Panel>
          <Panel icon={ClipboardList} title="Production by Product Type"><ul className="mt-2 space-y-2 text-[14px] 2xl:text-[15.5px]">{types.map((x) => <li key={x.label} className="flex items-center gap-2"><x.icon className="h-5 w-5 shrink-0" /><span className="w-[44%] whitespace-nowrap">{x.label}</span><Bar v={x.v} color="#1370f5" h="h-3" /><b className="w-10 text-right tabular">{x.v}%</b></li>)}</ul></Panel>
          <Panel className="md:max-lg:col-span-2" icon={Plant} title="Machine Utilization" right={<button className="text-[13.5px] font-semibold text-[#1238c4] hover:underline" onClick={() => setTab("machines")}>Update</button>}>{failed && !machines ? <p className="mt-6 text-center">{retry}</p> : <ul className="mt-2 space-y-2 text-[14px] 2xl:text-[15.5px]">{(machines || []).slice(0, 6).map((m) => <li key={m.id} className="flex items-center gap-2"><Printer className="h-5 w-5 shrink-0 max-sm:hidden" /><span className="w-[36%] leading-tight sm:whitespace-nowrap">{m.name}</span><Bar v={m.utilization} color="#159a2c" h="h-3" /><b className="w-10 text-right tabular">{m.utilization}%</b><span className={`w-[82px] shrink-0 rounded-md px-1 py-0.5 text-center text-[13px] font-semibold ${STATE[m.state].chip}`}>{STATE[m.state].label}</span></li>)}</ul>}</Panel>
        </div>
        {tableTop}{table}
      </>}

      {tab === "orders" && <>{orders ? <StageBoard orders={(orders || []).filter((o) => o.kind === "print" && !["cancelled", "delivered"].includes(o.status) && isOrder(o) && (!t || [poNo(o), o.order_no, o.customer_name, o.business_name, o.product_name].some((x) => x?.toLowerCase().includes(t))))} moving={moving} onMove={move} onOpen={setOpen} /> : <div className="skel h-64 rounded-xl" />}</>}

      {tab === "plan" && <section className="overflow-hidden rounded-xl bg-white ring-1 ring-line"><div className={top}><h2 className={h2}>{shortDate(days[0])} – {shortDate(days[13])}</h2><button className="btn btn-primary btn-sm" onClick={() => edit()}><Plus className="h-4 w-4" /> New Production Order</button></div>
        <div className="overflow-x-auto"><div className="min-w-[940px]">
          <div className="grid grid-cols-[230px_repeat(14,minmax(0,1fr))] bg-[#012056] text-center text-[13px] text-white"><span className="px-3 py-2 text-left font-semibold">Production Order</span>{days.map((d, i) => <span key={i} className={`border-l border-white/15 py-1 leading-tight ${i === today ? "bg-[#ffb300] font-bold text-[#0b1d45]" : ""}`}>{d.toLocaleDateString("en-GB", { weekday: "short" })}<span className="block font-semibold">{d.getDate()}</span></span>)}</div>
          {plan.map((j) => { const a = j.start ? off(j.start) : null, b = off(j.due.date), from = Math.max(0, a ?? Math.min(b, 13)), to = Math.min(13, Math.max(b, from)); return <div key={j.o.id} className="grid grid-cols-[230px_repeat(14,minmax(0,1fr))] items-center border-t border-line">
            <button className="col-start-1 row-start-1 px-3 py-2 text-left leading-tight hover:text-[#1238c4]" onClick={() => edit(j.o)}><b className="block text-[14.5px]">{poNo(j.o)} · {j.o.business_name || j.o.customer_name}</b><span className="text-[13px] text-ink-3">{j.o.machine || j.factory || (sees ? "No factory chosen" : "No line chosen")}</span></button>
            {b < 0 || from > 13 ? <span className={`col-span-14 col-start-2 row-start-1 px-2 text-[13.5px] ${b < 0 ? "font-semibold text-[#c30d18]" : "text-ink-3"}`}>{b < 0 ? `Was due ${shortDate(j.due.date)}` : `Starts ${shortDate(j.start!)}`}</span> : <button onClick={() => edit(j.o)} title={`Due ${shortDate(j.due.date)}`} className="row-start-1 mx-0.5 truncate rounded-md px-2 py-1.5 text-left text-[12.5px] font-semibold text-white" style={{ gridColumn: `${from + 2} / ${to + 3}`, background: { run: "#1370f5", queue: "#b45f00", late: "#d3121d", done: "#15892b" }[j.key] }}>{a == null ? "Due" : `${progressOf(j.o)}%`}</button>}
          </div>; })}
          {!plan.length && <p className="px-6 py-12 text-center text-ink-3">{orders ? "Nothing to schedule." : "Loading…"}</p>}
        </div></div></section>}

      {tab === "machines" && <section className="fit-t overflow-hidden rounded-xl bg-white ring-1 ring-line"><div className={top}><h2 className={h2}>Machine Status</h2><button className="btn btn-primary btn-sm" onClick={() => setMach({ state: "idle", utilization: 0 })}><Plus className="h-4 w-4" /> Add Machine</button></div>
        <NavyTable flat min={720} loading={!machines && !failed} head={["#", "Machine", "Utilization", "Jobs Now", "Status", "Notes", "Actions"]} empty={failed && !machines ? retry : machines && !machines.length ? "No machines yet." : undefined}>
          {(machines || []).filter((m) => !t || m.name.toLowerCase().includes(t)).map((m, i) => <tr key={m.id} className="hover:bg-mist/50"><td className={`${TD} text-center`}>{i + 1}</td><td className={`${TD} border-l font-semibold`}>{m.name}</td><td className={`${TD} border-l`}><span className="flex items-center gap-2"><Bar v={m.utilization} color="#159a2c" h="h-3" /><b className="w-10 text-right tabular">{m.utilization}%</b></span></td><td className={`${TD} border-l text-center tabular`}>{group.run.filter((j) => j.o.machine === m.name).length}</td><td className={`${TD} border-l text-center`}><span className={`inline-block rounded-md px-2.5 py-1 text-[13.5px] font-semibold ${STATE[m.state].chip}`}>{STATE[m.state].label}</span></td><td className={`${TD} border-l`}>{m.notes || "—"}</td><td className={`${TD} border-l`}><span className="flex justify-center"><Act icon={SquarePen} label={`Update ${m.name}`} onClick={() => setMach(m)} /></span></td></tr>)}
        </NavyTable></section>}

      {tab === "material" && <section className="overflow-hidden rounded-xl bg-white ring-1 ring-line"><div className={top}><h2 className={h2}>Materials used, last 30 days</h2><button className="btn btn-primary btn-sm" onClick={() => router.push("/admin/inventory")}><Scissors className="h-4 w-4" /> Record material used</button></div>
        <NavyTable flat min={640} loading={!used && !failed} head={["#", "Material", "Used", "Received", "Left in Store"]} empty={failed && !used ? retry : used && !mats.length ? "Nothing recorded yet. Taking stock out in Inventory shows here." : undefined}>
          {mats.map((m, i) => <tr key={m.name + i}><td className={`${TD} text-center`}>{i + 1}</td><td className={`${TD} border-l font-semibold`}>{m.name}</td><td className={`${TD} border-l`}><span className="flex items-center gap-3"><Bar v={mats[0].out ? (m.out / mats[0].out) * 100 : 0} color="#1370f5" h="h-3" /><b className="w-28 text-right tabular">{num(m.out)} {m.unit}</b></span></td><td className={`${TD} border-l text-right tabular`}>{num(m.in)} {m.unit}</td><td className={`${TD} border-l text-right font-semibold tabular`}>{m.left == null ? "—" : `${num(m.left)} ${m.unit || ""}`}</td></tr>)}
        </NavyTable></section>}

      {tab === "quality" && <section className="overflow-hidden rounded-xl bg-white ring-1 ring-line"><div className={top}><h2 className={h2}>Quality checks{checks?.length ? ` · ${okRate}% passed` : ""}</h2><button className="btn btn-primary btn-sm" onClick={() => newCheck()}><Plus className="h-4 w-4" /> New Check</button></div>
        <NavyTable flat min={720} loading={!checks && !failed} head={["Date", "Production Order", "Result", "Pieces Checked", "Rejected", "Notes"]} empty={failed && !checks ? retry : checks && !seen.length ? (t ? "No checks match." : "No quality checks yet.") : undefined}>
          {seen.slice(0, 100).map((c) => <tr key={c.id}><td className={`${TD} whitespace-nowrap`}>{shortDate(c.created_at)}</td><td className={`${TD} border-l font-semibold`}>{c.order_id ? <button className="text-left hover:text-[#1238c4]" onClick={() => setOpen(c.order_id)}>{orderName(c.order_id)}</button> : "—"}</td><td className={`${TD} border-l text-center`}><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13.5px] font-semibold ${c.result === "pass" ? "bg-[#c9f2cc]" : "bg-[#ffd2d4]"}`}>{c.result === "pass" ? <CircleCheck className="h-4 w-4" /> : <CircleX className="h-4 w-4" />}{c.result === "pass" ? "Passed" : "Failed"}</span></td><td className={`${TD} border-l text-right tabular`}>{num(c.checked || 0)}</td><td className={`${TD} border-l text-right tabular`}>{num(c.rejected || 0)}</td><td className={`${TD} border-l`}>{c.notes || "—"}</td></tr>)}
        </NavyTable></section>}

      <Sheet open={!!job} onClose={() => setJob(null)} side="right" title={job?.id && jobs.find((j) => j.o.id === job.id) ? poNo(orders!.find((o) => o.id === job.id)!) : "New production order"}>
        {job && <form onSubmit={saveJob} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Order" className="sm:col-span-2"><select className="input" value={job.id} onChange={(e) => { const o = orders?.find((x) => x.id === e.target.value); if (o) edit(o); else setJob({ ...job, id: "" }); }}><option value="">{live.length ? "Choose an order" : "No orders are waiting"}</option>{[...live, ...jobs.filter((j) => j.key === "done" && j.o.id === job.id)].map(({ o }) => <option key={o.id} value={o.id}>{poNo(o)} · {o.business_name || o.customer_name} · {o.product_name}</option>)}</select></Field>
          {!job.id && <button type="button" className="btn btn-out sm:col-span-2" onClick={() => { setJob(null); setAdding(true); }}><Plus className="h-4 w-4" /> Create a new order</button>}
          {sees && <Field label="Production factory" className="sm:col-span-2"><PointPick label="Production factory" base={factories} value={job.factory} onChange={(v) => setJob({ ...job, factory: v })} /></Field>}
          <Field label="Machine / line" className="sm:col-span-2"><input className="input" list="mf-m" value={job.machine} onChange={(e) => setJob({ ...job, machine: e.target.value })} /><datalist id="mf-m">{lineNames.map((x) => <option key={x} value={x} />)}</datalist></Field>
          <Field label="Start date"><input className="input" type="date" value={job.start_date} onChange={(e) => setJob({ ...job, start_date: e.target.value })} /></Field>
          <Field label="Est. completion"><input className="input" type="date" value={job.due_date} onChange={(e) => setJob({ ...job, due_date: e.target.value })} /></Field>
          {job.id && <Field label="Step" className="sm:col-span-2" hint="The customer is emailed when the step changes"><select className="input" value={job.status} onChange={(e) => setJob({ ...job, status: e.target.value as OrderStatus })}>{[...new Set([...PRINT_FLOW, job.status as OrderStatus])].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></Field>}
          <button className="btn btn-primary btn-lg sm:col-span-2" disabled={busy}>{busy && <Spinner />} Save</button>
        </form>}
      </Sheet>
      <Sheet open={!!mach} onClose={() => setMach(null)} title={mach?.id ? "Update machine" : "Add machine"}>
        {mach && <form onSubmit={saveMachine} className="grid gap-4 p-5">
          <Field label="Machine"><input className="input" value={mach.name || ""} onChange={(e) => setMach({ ...mach, name: e.target.value })} /></Field>
          <Field label={`Utilization: ${mach.utilization || 0}%`}><input type="range" min={0} max={100} className="w-full accent-[#159a2c]" value={mach.utilization || 0} onChange={(e) => setMach({ ...mach, utilization: Number(e.target.value) })} /></Field>
          <Field label="Status"><select className="input" value={mach.state} onChange={(e) => setMach({ ...mach, state: e.target.value as Machine["state"] })}>{Object.entries(STATE).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></Field>
          <Field label="Notes"><input className="input" value={mach.notes || ""} onChange={(e) => setMach({ ...mach, notes: e.target.value })} /></Field>
          <button className="btn btn-primary btn-lg" disabled={busy}>{busy && <Spinner />} Save</button>
          {mach.id && <button type="button" className="btn btn-out text-bad" onClick={() => dropMachine(mach)}><Trash2 className="h-4 w-4" /> Remove machine</button>}
        </form>}
      </Sheet>
      <Sheet open={!!check} onClose={() => setCheck(null)} title="Quality check">
        {check && <form onSubmit={saveCheck} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Production order" className="sm:col-span-2"><select className="input" value={check.order_id} onChange={(e) => setCheck({ ...check, order_id: e.target.value })}><option value="">Choose an order</option>{jobs.map(({ o }) => <option key={o.id} value={o.id}>{orderName(o.id)}</option>)}</select></Field>
          <Field label="Result" className="sm:col-span-2"><select className="input" value={check.result} onChange={(e) => setCheck({ ...check, result: e.target.value as "pass" | "fail" })}><option value="pass">Passed</option><option value="fail">Failed</option></select></Field>
          <Field label="Pieces checked"><input className="input" inputMode="numeric" value={check.checked} onChange={(e) => setCheck({ ...check, checked: e.target.value.replace(/\D/g, "") })} /></Field>
          <Field label="Rejected"><input className="input" inputMode="numeric" value={check.rejected} onChange={(e) => setCheck({ ...check, rejected: e.target.value.replace(/\D/g, "") })} /></Field>
          <Field label="Notes" className="sm:col-span-2"><textarea className="input" value={check.notes} onChange={(e) => setCheck({ ...check, notes: e.target.value })} /></Field>
          <button className="btn btn-primary btn-lg sm:col-span-2" disabled={busy}>{busy && <Spinner />} Save</button>
        </form>}
      </Sheet>
      <NewOrder open={adding} onClose={() => setAdding(false)} onDone={(o) => { setAdding(false); edit(o); }} />
      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
