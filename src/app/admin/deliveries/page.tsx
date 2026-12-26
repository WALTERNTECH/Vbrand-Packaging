"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, CalendarClock, CalendarDays, Check, CircleCheck, Download, Eye, Gauge, MapPinned, Package, PackageCheck, Phone, Plus, Printer, Route, SquarePen, Trash2, TriangleAlert, UserPlus, type LucideIcon } from "lucide-react";
import { notify, supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { num } from "@/lib/format";
import { loadClients, type Client } from "@/lib/clients";
import { dayOf, daysLeft, dnNo, dueOf, isoDay, isOrder, itemsOf, orderSheet, printOrder, saveCSV, shortDate } from "@/lib/ops";
import { bestOrder, mapLink, regionOf, REGIONS, routeLink } from "@/lib/routes";
import type { Order, OrderEvent } from "@/lib/types";
import { Field, Sheet, Spinner } from "@/components/ui";
import { Act, CARD, More, NavyTable, PageHead, Pager, Panel, Stats, Tab, TD, Thumb, TopSearch } from "@/components/admin/ui";
import { Donut } from "@/components/admin/charts";
import OrderDrawer from "@/components/admin/OrderDrawer";
import { Call, FastLorry, Lorry, Person, Pin, Stock } from "@/components/admin/icons";

type Fleet = { id: string; kind: "driver" | "van" | "truck"; name: string; phone: string | null; plate: string | null; note: string | null; active: boolean };
type Key = "done" | "way" | "plan" | "late";
type TabKey = "all" | Key | "route";
const LOOK: Record<Key, { label: string; icon: LucideIcon; chip: string; ic: string; color: string }> = {
  done: { label: "Delivered", icon: CircleCheck, chip: "bg-[#c0f0c4]", ic: "fill-[#159a2c] text-white", color: "#159a2c" },
  way: { label: "In Transit", icon: Lorry, chip: "bg-[#cfe2ff]", ic: "text-[#1370f5]", color: "#1370f5" },
  plan: { label: "Scheduled", icon: CalendarDays, chip: "bg-[#ffe3b0]", ic: "text-[#c25e00]", color: "#ff9500" },
  late: { label: "Delayed", icon: TriangleAlert, chip: "bg-[#ffd2d4]", ic: "text-[#e4101c]", color: "#ff1420" },
};
const PER = 5, DONE = ["delivered", "completed"], KIND = { driver: "Driver", van: "Delivery van", truck: "Truck" };
const PERIODS = ["This Month", "Last Month", "This Year", "All Time"] as const;
type Form = { id: string; delivery_date: string; delivery_method: string; delivery_location: string; driver_id: string; vehicle_id: string };

export default function Deliveries() {
  const orders = useAdmin((s) => s.orders), products = useAdmin((s) => s.products), upsert = useAdmin((s) => s.upsertOrder), cur = useApp((s) => s.settings.currency);
  const [clients, setClients] = useState<Client[]>([]);
  const [fleet, setFleet] = useState<Fleet[] | null>(null);
  const [came, setCame] = useState<Record<string, string>>({});
  const [events, setEvents] = useState<OrderEvent[]>([]);
  const [tab, setTab] = useState<TabKey>("all");
  const [q, setQ] = useState("");
  const [span, setSpan] = useState<(typeof PERIODS)[number]>("This Month");
  const [region, setRegion] = useState("");
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string | null>(null);
  const [phone, setPhone] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [crew, setCrew] = useState(false);
  const [member, setMember] = useState<Partial<Fleet> | null>(null);
  const [run, setRun] = useState("");
  const [route, setRoute] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const loadFleet = () => supabase.from("vb_fleet").select("*").order("kind").order("name").then(({ data, error }) => { if (!error) setFleet(data as Fleet[]); });
  useEffect(() => { loadFleet(); loadClients().then(setClients).catch(() => {}); }, []);
  const moved = (orders || []).map((o) => o.status).join();
  useEffect(() => { supabase.from("vb_order_events").select("order_id, status, created_at").in("status", DONE).order("created_at").limit(5000).then(({ data }) => { const a: Record<string, string> = {}; for (const e of (data || []) as { order_id: string; created_at: string }[]) a[e.order_id] ??= e.created_at; setCame(a); }); }, [moved]);
  useEffect(() => { setPage(1); }, [q, tab, span, region]);

  const all = useMemo(() => (orders || []).filter((o) => o.kind === "print" && o.status !== "cancelled" && isOrder(o) && (["ready", "dispatched", ...DONE].includes(o.status) || !!o.delivery_date)).map((o) => {
    const done = DONE.includes(o.status), due = o.delivery_date ? dayOf(o.delivery_date) : dueOf(o, products).date, end = done ? new Date(came[o.id] || o.updated_at || o.created_at) : null;
    const k: Key = done ? "done" : daysLeft(due) < 0 ? "late" : o.status === "dispatched" ? "way" : "plan";
    return { o, k, due, end, pickup: o.delivery_method === "pickup", region: o.delivery_method === "pickup" ? "Nairobi" as const : regionOf(o.delivery_location) };
  }), [orders, products, came]);
  const y = new Date().getFullYear(), m = new Date().getMonth(), [from, to] = { "This Month": [new Date(y, m, 1), new Date(y, m + 1, 1)], "Last Month": [new Date(y, m - 1, 1), new Date(y, m, 1)], "This Year": [new Date(y, 0, 1), new Date(y + 1, 0, 1)], "All Time": [new Date(0), new Date(9999, 0, 1)] }[span];
  // Anything still to deliver always shows, whatever month it was due.
  const scope = all.filter((d) => (d.end ? d.end >= from && d.end < to : span !== "Last Month") && (!region || d.region === region));
  const n = (k: Key) => scope.filter((d) => d.k === k).length, v = (x: number) => (orders ? num(x) : "…"), pct = (x: number) => (scope.length ? Math.round((x / scope.length) * 100) : 0);
  const t = q.trim().toLowerCase(), who = (id?: string | null) => fleet?.find((f) => f.id === id);
  const list = scope.filter((d) => (tab === "all" || tab === "route" || d.k === tab) && (!t || [dnNo(d.o), d.o.order_no, d.o.customer_name, d.o.business_name, d.o.customer_phone, d.o.delivery_location, who(d.o.driver_id)?.name, ...itemsOf(d.o).map((i) => i.name)].some((x) => x?.toLowerCase().includes(t))));
  const pages = Math.max(1, Math.ceil(list.length / PER)), now = Math.min(page, pages), a0 = (now - 1) * PER, rows = list.slice(a0, a0 + PER);
  const shown = list.find((d) => d.o.id === sel) || rows[0] || null, s = shown?.o;
  useEffect(() => { let on = true; setEvents([]); if (s?.id) supabase.from("vb_order_events").select("*").eq("order_id", s.id).order("created_at").then(({ data }) => { if (on) setEvents((data as OrderEvent[]) || []); }); return () => { on = false; }; }, [s?.id, s?.status]);

  const drivers = (fleet || []).filter((f) => f.kind === "driver"), cars = (fleet || []).filter((f) => f.kind !== "driver"), liveCars = cars.filter((c) => c.active), out = new Set(all.filter((d) => d.o.status === "dispatched" && d.o.vehicle_id).map((d) => d.o.vehicle_id));
  const trucks = liveCars.filter((c) => c.kind === "truck"), inUse = liveCars.length ? Math.round((liveCars.filter((c) => out.has(c.id)).length / liveCars.length) * 100) : 0;
  const took = scope.filter((d) => d.end).map((d) => Math.max(1, Math.round((d.end!.getTime() - new Date(d.o.created_at).getTime()) / 864e5))), lead = (products || []).filter((p) => p.active).flatMap((p) => p.lead_time?.match(/\d+/g)?.map(Number) || []);
  const range = (a: number[]) => { const lo = Math.min(...a), hi = Math.max(...a); return lo === hi ? `${lo} Day${lo === 1 ? "" : "s"}` : `${lo} – ${hi} Days`; };
  const carrier = (o: Order) => { const d = who(o.driver_id), c = who(o.vehicle_id); return [d?.name, c && (c.plate || c.name)].filter(Boolean).join(" - "); };
  const tag = (o: Order) => (clients.find((c) => c.id === o.client_id) || clients.find((c) => !!o.business_name && c.company?.toLowerCase() === o.business_name.toLowerCase()))?.category;
  const shares = REGIONS.map((r) => { const a = scope.filter((d) => d.region === r).length; return { r, p: pct(a) }; });

  async function change(o: Order, p: Partial<Order>, msg: string) {
    setBusy(true);
    const { data, error } = await supabase.from("vb_orders").update(p).eq("id", o.id).select("*").single();
    setBusy(false);
    if (error) { toast.error(error.message); return false; }
    upsert(data as Order); if (p.status && p.status !== o.status) notify("status_update", { order_id: o.id });
    toast.success(msg); return true;
  }
  const start = (o?: Order) => setForm(o ? { id: o.id, delivery_date: o.delivery_date || isoDay(dueOf(o, products).date), delivery_method: o.delivery_method || "delivery", delivery_location: o.delivery_location || "", driver_id: o.driver_id || "", vehicle_id: o.vehicle_id || "" } : { id: "", delivery_date: isoDay(new Date()), delivery_method: "delivery", delivery_location: "", driver_id: "", vehicle_id: "" });
  async function save(e: React.FormEvent) {
    e.preventDefault(); const o = orders?.find((x) => x.id === form?.id);
    if (!form || !o) return toast.error("Choose an order");
    if (!form.delivery_date) return toast.error("Choose the delivery date");
    if (form.delivery_method === "delivery" && !form.delivery_location.trim()) return toast.error("Enter where it is going");
    if (await change(o, { delivery_date: form.delivery_date, delivery_method: form.delivery_method, delivery_location: form.delivery_location.trim() || null, driver_id: form.driver_id || null, vehicle_id: form.vehicle_id || null } as Partial<Order>, `${dnNo(o)} saved`)) { setForm(null); setSel(o.id); }
  }
  async function saveMember(e: React.FormEvent) {
    e.preventDefault(); if (!member) return;
    const plate = member.plate?.trim().toUpperCase() || null, name = member.name?.trim() || (member.kind !== "driver" && plate) || "";
    if (!name) return toast.error(member.kind === "driver" ? "Enter the driver's name" : "Enter the number plate");
    setBusy(true);
    const row = { kind: member.kind, name, phone: member.phone?.trim() || null, plate, note: member.note?.trim() || null, active: member.active ?? true };
    const { error } = member.id ? await supabase.from("vb_fleet").update(row).eq("id", member.id) : await supabase.from("vb_fleet").insert(row);
    setBusy(false); if (error) return toast.error(error.message);
    toast.success("Saved"); setMember(null); loadFleet();
  }
  async function dropMember(f: Fleet) { if (!confirm(`Remove ${f.name}? This can't be undone.`)) return; const { error } = await supabase.from("vb_fleet").delete().eq("id", f.id); if (error) return toast.error(error.message); toast.success("Removed"); loadFleet(); }
  const send = (o: Order) => change(o, { status: "dispatched" }, `${dnNo(o)} is on the way`), arrived = (o: Order) => change(o, { status: "delivered" }, `${dnNo(o)} delivered`);
  const pdf = async (o: Order) => { try { (await orderSheet(o, products, cur, "delivery", carrier(o))).save(`${dnNo(o)}.pdf`); } catch { toast.error("The PDF couldn't be made. Try again."); } };
  const print = (o: Order) => printOrder(o, products, cur, "delivery", carrier(o)).catch(() => toast.error("Couldn't print. Try again."));
  const doExport = () => saveCSV("vbrand-deliveries", [["DN", "Order", "Customer", "Phone", "Products", "Quantity", "Destination", "Region", "Driver", "Vehicle", "Status", "Est. Delivery", "Delivered"], ...list.map((d) => [dnNo(d.o), d.o.order_no, d.o.business_name || d.o.customer_name, d.o.customer_phone, itemsOf(d.o).map((i) => `${i.name} x ${i.quantity}`).join("; "), d.o.quantity, d.pickup ? "Customer picks up" : d.o.delivery_location, d.region, who(d.o.driver_id)?.name, who(d.o.vehicle_id)?.plate, LOOK[d.k].label, isoDay(d.due), d.end ? isoDay(d.end) : ""])]);

  // Route planner: the stops still to make, in the order staff want to drive them.
  const stops = all.filter((d) => !d.end && !d.pickup && d.o.delivery_location && (!run || d.o.driver_id === run)), stopKey = stops.map((d) => d.o.id).sort().join();
  useEffect(() => { setRoute((r) => { const ids = stopKey ? stopKey.split(",") : [], kept = r.filter((id) => ids.includes(id)); return kept.length ? [...kept, ...ids.filter((id) => !kept.includes(id))] : bestOrder(stops, (d) => d.o.delivery_location).map((d) => d.o.id); }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [stopKey]);
  const trip = route.map((id) => stops.find((d) => d.o.id === id)).filter(Boolean) as typeof stops;
  const optimize = () => { setTab("route"); if (!stops.length) return void toast("No deliveries to plan yet"); setRoute(bestOrder(stops, (d) => d.o.delivery_location).map((d) => d.o.id)); toast.success("Nearest stops first"); };
  const swap = (i: number, d: 1 | -1) => setRoute(() => { const r = trip.map((x) => x.o.id); [r[i], r[i + d]] = [r[i + d], r[i]]; return r; });

  const Chip = ({ k, solid }: { k: Key; solid?: boolean }) => { const x = LOOK[k]; return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-[13px] font-semibold ${solid && k === "done" ? "bg-[#159a2c] text-white" : x.chip}`}>{solid && k === "done" ? <Check className="h-4 w-4" strokeWidth={3} /> : <x.icon className={`h-[18px] w-[18px] ${x.ic}`} />}{x.label}</span>; };
  const at = (...st: string[]) => events.find((e) => e.status && st.includes(e.status))?.created_at, stamp = (d?: string) => (d ? `${shortDate(d)}, ${new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "");
  const level = s ? (DONE.includes(s.status) ? 4 : s.status === "dispatched" ? 3 : s.status === "ready" ? 1 : 0) : 0;
  const see = (o: Order) => { setSel(o.id); if (window.innerWidth < 1280) setPhone(true); };
  const ctl = "input !min-h-[42px] !text-[14px]";

  const details = s && shown ? (
    <aside className={`${CARD} !p-0 text-[14.5px]`} aria-label="Delivery details">
      <div className="flex items-center justify-between gap-2 px-3 py-3"><h2 className="flex items-center gap-2 text-[17px] font-bold 2xl:text-[19px]"><Package className="h-6 w-6" /> Delivery Details</h2><Chip k={shown.k} solid /></div>
      <div className="grid grid-cols-[92px_1fr] gap-x-2 gap-y-1 px-3 pb-3">
        <span>Delivery No.:</span><b>{dnNo(s)}</b><span>Order Ref.:</span><b>{s.order_no}</b><span>Customer:</span><b className="text-[#1238c4]">{s.business_name || s.customer_name}</b>
        {s.customer_phone && <a href={`tel:${s.customer_phone}`} className="col-start-2 flex items-center gap-2 hover:text-[#1d4fc4]"><Call className="h-4 w-4 shrink-0" />{s.customer_phone}</a>}
        <span className="col-start-2 flex items-center gap-2"><Pin className="h-4 w-4 shrink-0" />{shown.pickup ? "Customer picks up" : s.delivery_location || "No address yet"}</span>
        {carrier(s) && <span className="col-start-2 flex items-center gap-2"><Lorry className="h-4 w-4 shrink-0" />{carrier(s)}</span>}
      </div>
      <div className="border-t border-line px-3 py-3"><h3 className="mb-2 flex items-center gap-2 text-[16px] font-bold"><Stock className="h-5 w-5" /> Delivery Items</h3>
        <table className="w-full text-[14px] ring-1 ring-line"><thead className="bg-[#012056] text-white"><tr><th className="px-2.5 py-1.5 text-left font-semibold">Product</th><th className="border-l border-white/15 px-2.5 py-1.5 font-semibold">Qty</th></tr></thead><tbody>{itemsOf(s).map((i, k) => <tr key={k} className="border-t border-line"><td className="px-2.5 py-1.5">{i.name}</td><td className="whitespace-nowrap border-l border-line px-2.5 py-1.5 text-right tabular">{num(i.quantity)} pcs</td></tr>)}</tbody></table></div>
      <div className="border-t border-line px-3 py-3"><h3 className="mb-3 flex items-center gap-2 text-[16px] font-bold"><PackageCheck className="h-5 w-5" /> Delivery Tracking</h3>
        <ol>{[["Order Ready for Dispatch", at("ready")], [shown.pickup ? "Handed to Customer" : "Dispatched from Factory", at("dispatched")], ["In Transit", at("dispatched")], ["Delivered", at(...DONE)]].filter((_, i) => !shown.pickup || i !== 2).map(([l, d], i, a) => { const last = i === a.length - 1, on = last ? level === 4 : level > i; return <li key={l} className="relative flex gap-3 pb-3.5 last:pb-0">{!last && <span aria-hidden className={`absolute left-[13px] top-6 h-full w-0.5 ${on ? "bg-[#159a2c]" : "bg-[#cfd6e6]"}`} />}<span className={`relative grid h-7 w-7 shrink-0 place-items-center rounded-full ${on ? "bg-[#159a2c] text-white" : "bg-white ring-2 ring-inset ring-[#b6bfd2]"}`}>{on && <Check className="h-4 w-4" strokeWidth={3} />}</span><span className="leading-tight"><b className={on ? "" : "font-medium text-ink-3"}>{l}</b><span className="block text-[13.5px]">{on ? stamp(d) : last ? `Expected ${shortDate(shown.due)}` : i === 0 ? "Still in the factory" : ""}</span></span></li>; })}</ol></div>
      <div className="grid grid-cols-2 gap-2 border-t border-line p-3 [&_.btn]:!min-h-[42px] [&_.btn]:!px-2 [&_.btn]:!text-[14.5px]">
        {level === 1 && !shown.pickup && <button className="btn col-span-2 bg-[#012056] text-white hover:bg-[#0a2f7a]" disabled={busy} onClick={() => send(s)}><Lorry className="h-5 w-5" /> Send Out</button>}
        {(level === 3 || (level === 1 && shown.pickup)) && <button className="btn col-span-2 bg-[#012056] text-white hover:bg-[#0a2f7a]" disabled={busy} onClick={() => arrived(s)}><Check className="h-5 w-5" /> {shown.pickup ? "Mark as Picked Up" : "Mark as Delivered"}</button>}
        <button className="btn btn-primary" onClick={() => print(s)}><Printer className="h-5 w-5" /> Print DN</button><button className="btn btn-out" onClick={() => pdf(s)}><Download className="h-5 w-5" /> Download PDF</button>
      </div>
    </aside>
  ) : (
    <aside className={`${CARD} text-[14.5px]`}><h2 className="flex items-center gap-2 text-[19px] font-bold"><Package className="h-6 w-6" /> Delivery Details</h2><p className="py-10 text-center text-ink-3">{orders ? "Choose a delivery to see it here." : "Loading…"}</p></aside>);

  return (
    <div className="fit-z space-y-2.5">
      <PageHead icon={Lorry} boxed title="Deliveries" sub="Plan, track and manage product deliveries to customers." search={<TopSearch value={q} onChange={setQ} placeholder="Search delivery (DN, Order, Customer)…" />} />
      <Stats flip items={[
        { icon: Package, label: "Total Deliveries", value: v(scope.length) },
        { icon: CircleCheck, color: "fill-[#159a2c] text-white !h-12 !w-12", label: "Delivered", value: v(n("done")), sub: `(${pct(n("done"))}%)` },
        { icon: FastLorry, color: "text-[#1370f5] !h-12 !w-12", label: "In Transit", value: v(n("way")), sub: `(${pct(n("way"))}%)` },
        { icon: CalendarClock, color: "text-[#ff8a1a]", label: "Scheduled", value: v(n("plan")), sub: `(${pct(n("plan"))}%)`, subColor: "text-[#f0600a]" },
        { icon: TriangleAlert, color: "text-[#ff1420]", label: "Delayed", value: v(n("late")), sub: `(${pct(n("late"))}%)`, subColor: "text-[#e4101c]" },
        { icon: Route, label: took.length ? "Avg. Delivery Time" : "Usual Delivery Time", value: took.length ? range(took) : lead.length ? range(lead) : "…" },
      ]} />
      <div role="tablist" className="no-scrollbar flex overflow-x-auto rounded-xl bg-white ring-1 ring-line lg:justify-between">
        <Tab on={tab === "all"} icon={Lorry} onClick={() => setTab("all")}>All Deliveries ({v(scope.length)})</Tab><Tab on={tab === "plan"} icon={CalendarDays} onClick={() => setTab("plan")}>Scheduled ({v(n("plan"))})</Tab><Tab on={tab === "way"} icon={Lorry} onClick={() => setTab("way")}>In Transit ({v(n("way"))})</Tab>
        <Tab on={tab === "done"} icon={CircleCheck} tone="fill-[#012056] text-white" onClick={() => setTab("done")}>Delivered ({v(n("done"))})</Tab><Tab on={tab === "late"} icon={TriangleAlert} tone="fill-[#e4101c] text-white" onClick={() => setTab("late")}>Delayed ({v(n("late"))})</Tab><Tab on={tab === "route"} icon={Pin} onClick={() => setTab("route")}>Route Planner</Tab>
      </div>
      <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-2.5">
          {tab !== "route" && <>
            <div className="relative flex h-[124px] items-center overflow-hidden rounded-xl bg-[linear-gradient(100deg,#04153a,#0c2c70)] lg:h-[142px] 2xl:h-[150px]">
              <img src="/media/admin/truck.webp" alt="VBrand delivery truck" className="absolute right-0 h-full w-[69%] object-cover object-left max-md:w-full max-md:opacity-50" />
              <div className="relative z-10 pl-5 text-[22px] font-bold italic leading-[1.15] text-white lg:text-[27px] 2xl:pl-7 2xl:text-[30px]">On Time.<br />In Full.<br /><span className="text-[#ffd21a]">To Your Business.</span><svg viewBox="0 0 200 12" className="ml-auto h-2.5 w-4/5" aria-hidden><path d="M0 11Q100-3 200 3 110 2 0 11z" fill="#ff9a1a" /></svg></div>
            </div>
            <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              <Panel icon={Package} title="Delivery Status"><div className="mt-2 flex items-center gap-4"><Donut size={132} top={[v(scope.length)]} bottom="Deliveries" parts={(["done", "way", "plan", "late"] as Key[]).map((k) => ({ label: LOOK[k].label, value: n(k), color: LOOK[k].color }))} /><ul className="space-y-2.5 text-[13.5px] 2xl:text-[15px]">{(["done", "way", "plan", "late"] as Key[]).map((k) => <li key={k} className="flex items-center gap-2 whitespace-nowrap"><span className="h-3.5 w-3.5 rounded-[3px]" style={{ background: LOOK[k].color }} />{LOOK[k].label} – {n(k)} ({pct(n(k))}%)</li>)}</ul></div></Panel>
              <Panel icon={Pin} title="Deliveries by Region"><ul className="mt-2.5 space-y-2 text-[14px] 2xl:text-[15px]">{shares.map(({ r, p }) => <li key={r} className="flex items-center gap-2"><span className="w-[36%] whitespace-nowrap">{r}</span><span className="h-3 flex-1 overflow-hidden rounded-[4px] bg-[#d6dfef]"><span className="block h-full rounded-[4px] bg-[#1370f5]" style={{ width: `${p}%` }} /></span><span className="w-10 text-right tabular">{p}%</span></li>)}</ul></Panel>
              <Panel className="md:max-lg:col-span-2" icon={FastLorry} title="Fleet Overview" right={<button className="text-[13.5px] font-semibold text-[#1238c4] hover:underline" onClick={() => setCrew(true)}>Update</button>}>
                <div className="mt-2.5 grid grid-cols-2 gap-2">{([[Lorry, liveCars.filter((c) => c.kind === "van").length, "Delivery Vans"], [Lorry, trucks.length, trucks.length === 1 && trucks[0].note ? `Truck (${trucks[0].note})` : "Trucks"], [Person, drivers.filter((d) => d.active).length, "Active Drivers"], [Gauge, `${inUse}%`, "Fleet Utilization"]] as [LucideIcon, string | number, string][]).map(([I, x, l], i) => <div key={l} className={`flex items-center gap-2 rounded-lg px-2 py-2 ring-1 ${i === 3 ? "bg-[#ecfaee] ring-[#bfe8c5]" : "ring-[#cfdcf6]"}`}><I className={`h-8 w-8 shrink-0 ${i === 3 ? "text-[#159a2c]" : "text-[#1370f5]"}`} /><span className="min-w-0 leading-tight"><b className="block text-[19px] leading-none tabular">{fleet ? x : "…"}</b><span className="text-[13px]">{l}</span></span></div>)}</div></Panel>
            </div>
          </>}
          <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-wrap [&_.btn]:!min-h-[42px] [&_.btn]:!px-2.5 [&_.btn]:!text-[13.5px] 2xl:[&_.btn]:!px-3 2xl:[&_.btn]:!text-[14.5px]">
            <button className="btn btn-primary" onClick={() => start()}><Plus className="h-5 w-5" /> Create Delivery</button>
            <button className="btn btn-out" disabled={!s} onClick={() => s && print(s)}><Printer className="h-4 w-4" /> Print Delivery Note</button>
            <button className="btn btn-out" disabled={!s} onClick={() => s && start(s)}><UserPlus className="h-4 w-4" /> Assign Driver</button>
            <button className="btn btn-out" onClick={optimize}><Route className="h-4 w-4" /> Optimize Route</button>
            <button className="btn btn-out" disabled={!list.length} onClick={doExport}><Download className="h-4 w-4" /> Export</button>
            <span className="hidden flex-1 lg:block" />
            <select aria-label="Period" className={`${ctl} max-lg:col-start-1 lg:!w-[112px] 2xl:!w-[126px]`} value={span} onChange={(e) => setSpan(e.target.value as typeof span)}>{PERIODS.map((p) => <option key={p}>{p}</option>)}</select>
            <select aria-label="Region" className={`${ctl} lg:!w-[112px] 2xl:!w-[126px]`} value={region} onChange={(e) => setRegion(e.target.value)}><option value="">All Regions</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select>
          </div>
          {tab === "route" ? (
            <section className="overflow-hidden rounded-xl bg-white ring-1 ring-line">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3"><h2 className="flex items-center gap-2 text-[18px] font-bold"><MapPinned className="h-6 w-6" /> {trip.length} stop{trip.length === 1 ? "" : "s"} to make</h2>
                <span className="flex flex-wrap gap-2"><select aria-label="Driver" className={`${ctl} !w-[170px]`} value={run} onChange={(e) => setRun(e.target.value)}><option value="">All drivers</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
                  {Array.from({ length: Math.ceil(trip.length / 10) }, (_, i) => <a key={i} className="btn btn-primary !min-h-[42px]" target="_blank" rel="noreferrer" href={routeLink(trip.slice(i * 10, i * 10 + 10).map((d) => d.o.delivery_location!))}><Pin className="h-4 w-4" /> Open in Google Maps{trip.length > 10 ? ` (${i * 10 + 1}–${Math.min(trip.length, i * 10 + 10)})` : ""}</a>)}</span></div>
              <ol>{trip.map((d, i) => <li key={d.o.id} className="flex items-center gap-3 border-t border-line px-3 py-2.5"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#012056] font-bold text-white">{i + 1}</span><button className="min-w-0 flex-1 text-left leading-tight" onClick={() => see(d.o)}><b className="block">{d.o.delivery_location}</b><span className="text-[14px]">{dnNo(d.o)} · {d.o.business_name || d.o.customer_name}{who(d.o.driver_id) ? ` · ${who(d.o.driver_id)!.name}` : ""}</span></button><span className="max-sm:hidden"><Chip k={d.k} /></span><button className="grid h-9 w-9 place-items-center rounded-lg ring-1 ring-line disabled:opacity-30" disabled={!i} onClick={() => swap(i, -1)} aria-label={`Move stop ${i + 1} up`}><ArrowUp className="h-4 w-4" /></button><button className="grid h-9 w-9 place-items-center rounded-lg ring-1 ring-line disabled:opacity-30" disabled={i === trip.length - 1} onClick={() => swap(i, 1)} aria-label={`Move stop ${i + 1} down`}><ArrowDown className="h-4 w-4" /></button></li>)}</ol>
              {!trip.length && <p className="border-t border-line px-6 py-12 text-center text-ink-3">{orders ? "No deliveries to plan." : "Loading…"}</p>}
            </section>
          ) : (
            <section className="slim overflow-hidden rounded-xl bg-white ring-1 ring-line">
              <NavyTable flat min={940} loading={!orders} head={["#", "Delivery No. (DN)", "Customer / Order Ref.", "Products", "Qty", "Destination", "Driver / Vehicle", "Status", "Est. Delivery", "Actions"]}
                empty={orders && !rows.length ? (all.length ? "No deliveries match." : <><p className="text-[16px] font-semibold text-ink">No deliveries yet</p><p>Orders appear here once Manufacturing marks them Ready.</p><button className="btn btn-primary mt-4" onClick={() => start()}><Plus className="h-4 w-4" /> Create Delivery</button></>) : undefined}>
                {rows.map(({ o, k, due, end, pickup }, i) => { const its = itemsOf(o), dr = who(o.driver_id), car = who(o.vehicle_id); return (
                  <tr key={o.id} onClick={() => see(o)} className={`cursor-pointer ${s?.id === o.id ? "xl:bg-[#eef3ff]" : "hover:bg-mist/50"}`}>
                    <td className={`${TD} text-center font-semibold`}>{a0 + i + 1}</td>
                    <td className={`${TD} whitespace-nowrap border-l`}><b className="block leading-tight">{dnNo(o)}</b><span className="text-[13px]">{o.order_no}</span></td>
                    <td className={`${TD} border-l`}><span className="flex items-center gap-1.5"><Person className="h-5 w-5 shrink-0" /><span><b className="block leading-tight">{o.business_name || o.customer_name}</b>{tag(o) && <span className="mt-0.5 inline-block whitespace-nowrap rounded-full bg-[#ffcf33] px-2 text-[12px] font-semibold">{tag(o)}</span>}</span></span></td>
                    <td className={`${TD} border-l`}><span className="flex items-center gap-1.5 leading-tight"><Thumb src={o.preview_url || products?.find((p) => p.id === o.product_id)?.image_url} /><span>{its[0].name}{its.length > 1 && <span className="block text-ink-3">+{its.length - 1} more</span>}</span></span></td>
                    <td className={`${TD} whitespace-nowrap border-l text-right tabular`}>{num(o.quantity)} pcs</td>
                    <td className={`${TD} border-l`}><span className="flex items-center gap-1.5 leading-tight"><Pin className="h-4 w-4 shrink-0" />{pickup ? "Customer picks up" : o.delivery_location || "—"}</span></td>
                    <td className={`${TD} border-l`} onClick={(e) => e.stopPropagation()}>{dr || car ? <span className="flex items-center gap-1.5 leading-tight"><Lorry className="h-5 w-5 shrink-0" /><span className="whitespace-nowrap">{dr?.name || "No driver"}{car && <span className="block text-[12px]">{car.plate || car.name} ({car.kind === "van" ? "Van" : "Truck"})</span>}</span></span> : pickup ? "—" : <button className="whitespace-nowrap font-semibold text-[#1238c4] hover:underline" onClick={() => start(o)}>Assign</button>}</td>
                    <td className={`${TD} border-l text-center`}><Chip k={k} /></td>
                    <td className={`${TD} whitespace-nowrap border-l text-center ${k === "late" ? "font-semibold text-[#c30d18]" : ""}`}>{shortDate(end || due)}</td>
                    <td className={`${TD} border-l`} onClick={(e) => e.stopPropagation()}><span className="flex justify-center"><Act icon={Eye} label={`See ${dnNo(o)}`} onClick={() => see(o)} />{o.delivery_location && !pickup && <Act icon={Pin} label={`Map for ${dnNo(o)}`} href={mapLink(o.delivery_location)} />}<More label={`More for ${dnNo(o)}`} items={[
                      o.status === "ready" && !pickup && { icon: Lorry, label: "Send out", onClick: () => { send(o); } }, (o.status === "dispatched" || (o.status === "ready" && pickup)) && { icon: Check, label: pickup ? "Mark as picked up" : "Mark as delivered", onClick: () => { arrived(o); } },
                      k !== "done" && { icon: UserPlus, label: "Driver, date and address", onClick: () => start(o) }, { icon: Printer, label: "Print delivery note", onClick: () => { print(o); } }, { icon: Download, label: "Download PDF", onClick: () => { pdf(o); } }, o.customer_phone && { icon: Phone, label: "Call customer", href: `tel:${o.customer_phone}` }, { icon: SquarePen, label: "Open order", onClick: () => setOpen(o.id) }]} /></span></td>
                  </tr>); })}
              </NavyTable>
              {rows.length > 0 && <Pager page={now} pages={pages} onPage={setPage} text={`Showing ${a0 + 1} – ${a0 + rows.length} of ${num(list.length)} deliveries`} />}
            </section>)}
        </div>
        <div className="max-xl:hidden">{details}</div>
      </div>
      {phone && s && <div className="fixed inset-0 z-[60] overflow-y-auto bg-[#eef3ff] p-3 xl:hidden"><button className="btn btn-out mb-3" onClick={() => setPhone(false)}>← Deliveries</button>{details}</div>}

      <Sheet open={!!form} onClose={() => setForm(null)} side="right" title={form?.id && all.some((d) => d.o.id === form.id) ? `Delivery ${dnNo(orders!.find((o) => o.id === form.id)!)}` : "Create delivery"}>
        {form && <form onSubmit={save} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Order" className="sm:col-span-2"><select className="input" value={form.id} onChange={(e) => { const o = orders?.find((x) => x.id === e.target.value); if (o) start(o); else setForm({ ...form, id: "" }); }}><option value="">Choose an order</option>{(orders || []).filter((o) => o.id === form.id || (o.kind === "print" && isOrder(o) && !["cancelled", ...DONE].includes(o.status))).map((o) => <option key={o.id} value={o.id}>{o.order_no} · {o.business_name || o.customer_name} · {o.product_name}</option>)}</select></Field>
          <Field label="Delivery date"><input className="input" type="date" value={form.delivery_date} onChange={(e) => setForm({ ...form, delivery_date: e.target.value })} /></Field>
          <Field label="Delivery"><select className="input" value={form.delivery_method} onChange={(e) => setForm({ ...form, delivery_method: e.target.value })}><option value="delivery">Deliver to customer</option><option value="pickup">Customer picks up</option></select></Field>
          {form.delivery_method === "delivery" && <><Field label="Destination" className="sm:col-span-2"><input className="input" placeholder="e.g. Westlands, Nairobi" value={form.delivery_location} onChange={(e) => setForm({ ...form, delivery_location: e.target.value })} /></Field>
            <Field label="Driver"><select className="input" value={form.driver_id} onChange={(e) => setForm({ ...form, driver_id: e.target.value })}><option value="">Not chosen yet</option>{drivers.filter((d) => d.active || d.id === form.driver_id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
            <Field label="Vehicle"><select className="input" value={form.vehicle_id} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })}><option value="">Not chosen yet</option>{cars.filter((c) => c.active || c.id === form.vehicle_id).map((c) => <option key={c.id} value={c.id}>{c.plate || c.name} ({KIND[c.kind]})</option>)}</select></Field>
            <button type="button" className="btn btn-out sm:col-span-2" onClick={() => setCrew(true)}><UserPlus className="h-4 w-4" /> Add a driver or vehicle</button></>}
          <button className="btn btn-primary btn-lg sm:col-span-2" disabled={busy}>{busy && <Spinner />} Save delivery</button>
        </form>}
      </Sheet>
      <Sheet open={crew} onClose={() => { setCrew(false); setMember(null); }} title="Drivers and vehicles">
        <div className="space-y-3 p-5">
          {member ? <form onSubmit={saveMember} className="grid gap-4">
            <Field label="Type"><select className="input" value={member.kind} onChange={(e) => setMember({ ...member, kind: e.target.value as Fleet["kind"] })}>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            {member.kind === "driver" ? <><Field label="Name"><input className="input" value={member.name || ""} onChange={(e) => setMember({ ...member, name: e.target.value })} /></Field><Field label="Phone"><input className="input" type="tel" value={member.phone || ""} onChange={(e) => setMember({ ...member, phone: e.target.value })} /></Field></> : <><Field label="Number plate"><input className="input uppercase" value={member.plate || ""} onChange={(e) => setMember({ ...member, plate: e.target.value, name: e.target.value.toUpperCase() })} /></Field><Field label="Size"><input className="input" placeholder="e.g. 5 Ton" value={member.note || ""} onChange={(e) => setMember({ ...member, note: e.target.value })} /></Field></>}
            <label className="flex items-center gap-2.5 text-[15px]"><input type="checkbox" className="h-5 w-5 accent-[#fda100]" checked={member.active ?? true} onChange={(e) => setMember({ ...member, active: e.target.checked })} /> Working now</label>
            <div className="grid grid-cols-2 gap-2"><button type="button" className="btn btn-out" onClick={() => setMember(null)}>Back</button><button className="btn btn-primary" disabled={busy}>{busy && <Spinner />} Save</button></div>
          </form> : <>
            {(fleet || []).map((f) => <div key={f.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5 ring-1 ring-line">{f.kind === "driver" ? <Person className="h-6 w-6 text-[#1370f5]" /> : <Lorry className="h-6 w-6 text-[#1370f5]" />}<span className="min-w-0 flex-1 leading-tight"><b className="block">{f.kind === "driver" ? f.name : f.plate || f.name}</b><span className="text-[13.5px] text-ink-3">{[KIND[f.kind], f.phone, f.note, !f.active && "Not working now"].filter(Boolean).join(" · ")}</span></span><Act icon={SquarePen} label={`Edit ${f.name}`} onClick={() => setMember(f)} /><Act icon={Trash2} tone="bad" label={`Remove ${f.name}`} onClick={() => dropMember(f)} /></div>)}
            {fleet && !fleet.length && <p className="py-4 text-center text-ink-3">No drivers or vehicles yet.</p>}
            <div className="grid grid-cols-2 gap-2"><button className="btn btn-out" onClick={() => setMember({ kind: "driver", active: true })}><Plus className="h-4 w-4" /> Driver</button><button className="btn btn-out" onClick={() => setMember({ kind: "van", active: true })}><Plus className="h-4 w-4" /> Vehicle</button></div></>}
        </div>
      </Sheet>
      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
