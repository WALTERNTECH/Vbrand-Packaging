"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ArrowRight, ArrowUp, ArrowDown, Box, CircleCheck, CircleX, Clock3, Download, Eye, FileSpreadsheet, FileText, Filter, Trash2, type LucideIcon } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin, useSeesPoints } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { money, num } from "@/lib/format";
import { dayOf, saveCSV, tableSheet } from "@/lib/ops";
import { before, buildReport, custOf, figures, inSpan, jobsOf, monthsTo, periodText, preset, REPORT, reportName, sold, spanDays, STOCK_CATS, type Books, type RType, type Sheet as Table, type Span, type StockItem, type StockLog } from "@/lib/reports";
import { Field, Sheet, Spinner } from "@/components/ui";
import { Act, CARD, More, NavyTable, PageHead, Pager, Panel, Tab, TD } from "@/components/admin/ui";
import { AreaLine, Donut, PairBars, short } from "@/components/admin/charts";
import DateRange from "@/components/admin/DateRange";
import { MoneyTrends } from "@/components/admin/Money";
import { Bars, Cart, Coins, Doc, Gear, Lorry, People, Pie, Plant } from "@/components/admin/icons";

type Format = "pdf" | "excel";
type Saved = { id: string; name: string; type: RType; date_from: string; date_to: string; group_by: string | null; filter: string | null; format: Format; data: Table; by_name: string | null; created_at: string };
type Draft = { name: string; type: RType; span: Span; group: string; only: string; data: Table };
type TabKey = "over" | "sales" | "production" | "inventory" | "delivery" | "financial" | "custom";
const TABS: [TabKey, string, LucideIcon][] = [["over", "Overview", Bars], ["sales", "Sales Reports", Cart], ["production", "Production Reports", Plant], ["inventory", "Inventory Reports", Box], ["delivery", "Delivery Reports", Lorry], ["financial", "Financial Reports", Coins], ["custom", "Custom Reports", Gear]];
const QUICK: [RType, LucideIcon, string, string][] = [["sales", Bars, "text-[#1370f5]", "Revenue, orders & customer sales"], ["production", Plant, "text-[#ff8a1a]", "Output, efficiency & downtime"], ["inventory", Box, "text-[#6d28d9]", "Stock levels, movements & valuation"], ["delivery", Lorry, "text-[#159a2c]", "Deliveries, lead time & performance"], ["financial", Coins, "text-[#1370f5]", "Profit, expenses & margins"], ["customer", People, "text-[#d6148c]", "Customer sales & order history"]];
const TYPES = Object.keys(REPORT) as RType[], PER = 10, BLUE = "[&_h2>svg]:!text-[#1560e0]";
const legendDot = "h-3.5 w-3.5 shrink-0";

const Paper = () => (
  <svg viewBox="0 0 150 190" className="w-full" aria-hidden><defs><filter id="ps" x="-20%" y="-10%" width="140%" height="130%"><feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#012056" floodOpacity=".22" /></filter></defs>
    <path d="M24 16h112a8 8 0 0 1 8 8v150a8 8 0 0 1-8 8H30z" fill="#dce7fb" /><g filter="url(#ps)"><path d="M16 6h88l28 28v134a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8V14a8 8 0 0 1 8-8z" fill="#fff" /><path d="M104 6l28 28h-20a8 8 0 0 1-8-8z" fill="#cfdef8" /></g>
    <text x="20" y="36" fontSize="17" fontWeight="700" fill="#0b2f86">REPORT</text><path d="M20 98h98" stroke="#a9b6d3" />
    {[[24, 22, "#1370f5"], [36, 14, "#ff8a1a"], [48, 30, "#1370f5"], [60, 22, "#ff8a1a"], [72, 40, "#1370f5"], [84, 30, "#ff8a1a"], [96, 50, "#1370f5"], [107, 42, "#ff8a1a"]].map(([x, h, c]) => <rect key={x} x={x} y={98 - Number(h)} width="9.500" height={h} rx="1" fill={String(c)} />)}
    <circle cx="42" cy="134" r="21" fill="#1370f5" /><path d="M42 134V113a21 21 0 0 1 19 30z" fill="#ff8a1a" /><path d="M42 134l19 9a21 21 0 0 1-13 11.200z" fill="#ffc21a" />
    {[118, 128, 138, 148].map((y, i) => <rect key={y} x="74" y={y} width={i === 3 ? 26 : 44} height="4.500" rx="2" fill="#a9c4f5" />)}
  </svg>);

export default function Reports() {
  const orders = useAdmin((s) => s.orders), products = useAdmin((s) => s.products), info = useAdmin((s) => s.info), factories = useAdmin((s) => s.factories), sees = useSeesPoints(), cur = useApp((s) => s.settings.currency), me = useApp((s) => s.profile);
  const groupsOf = (t: RType) => REPORT[t].groups.filter((g) => sees || g !== "Factory");
  const [more, setMore] = useState<Omit<Books, "orders" | "products" | "info" | "factories"> | null>(null);
  const [saved, setSaved] = useState<Saved[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<TabKey>("over");
  const [span, setSpan] = useState<Span>(() => preset("This Quarter"));
  const [form, setForm] = useState<{ type: RType; span: Span; group: string; only: string }>(() => ({ type: "sales", span: preset("This Quarter"), group: "Product Category", only: "" }));
  const [groups, setGroups] = useState<Partial<Record<RType, string>>>({});
  const [draft, setDraft] = useState<Draft | null>(null);
  const [seen, setSeen] = useState<Saved | null>(null);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);

  const loadSaved = () => supabase.from("vb_reports").select("*").order("created_at", { ascending: false }).limit(300).then(({ data, error }) => { if (!error) setSaved(data as Saved[]); else setFailed(true); });
  const load = () => {
    setFailed(false); loadSaved();
    Promise.all([
      supabase.from("vb_expenses").select("spent_on, category, amount, paid").limit(10000),
      supabase.from("vb_payments").select("amount, created_at").eq("status", "success").limit(10000),
      supabase.from("vb_stock").select("*").order("sku", { nullsFirst: false }).limit(5000),
      supabase.from("vb_stock_log").select("*").order("created_at", { ascending: false }).limit(10000),
      supabase.from("vb_fleet").select("id, name").eq("kind", "driver"),
      supabase.from("vb_order_events").select("order_id, status, created_at").in("status", ["ready", "dispatched", "delivered", "completed"]).order("created_at").limit(10000),
    ]).then(([a, b, c, d, e, f]) => {
      if ([a, b, c, d, e, f].some((x) => x.error)) return setFailed(true);
      const ready: Record<string, string> = {}, sent: Record<string, string> = {}, came: Record<string, string> = {};
      for (const x of f.data as { order_id: string; status: string; created_at: string }[]) { if (x.status === "dispatched") sent[x.order_id] ??= x.created_at; else { if (x.status !== "delivered") ready[x.order_id] ??= x.created_at; if (x.status !== "ready") came[x.order_id] ??= x.created_at; } }
      setMore({
        exps: a.data!.map((x) => ({ ...x, amount: Number(x.amount), paid: Number(x.paid) })), pays: b.data as { amount: number; created_at: string }[],
        stock: (c.data as StockItem[]).map((i) => ({ ...i, quantity: Number(i.quantity), reserved: Number(i.reserved), reorder_at: Number(i.reorder_at), unit_cost: Number(i.unit_cost) })), log: (d.data as StockLog[]).map((x) => ({ ...x, change: Number(x.change) })),
        drivers: Object.fromEntries(e.data!.map((x) => [x.id, x.name])), ready, sent, came,
      });
    });
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const books = useMemo<Books | null>(() => (orders && more ? { ...more, orders, products, info, factories } : null), [orders, more, products, info, factories]);
  const f = useMemo(() => books && figures(books, span), [books, span]), was = useMemo(() => books && figures(books, before(span)), [books, span]);
  const months = useMemo(() => { if (!books) return null; const jobs = jobsOf(books); return monthsTo(span.to).map((m) => ({ label: m.label, value: sold(books, m).reduce((a, o) => a + Number(o.total), 0), a: jobs.filter((j) => inSpan(j.due, m)).reduce((a, j) => a + j.qty, 0), b: jobs.filter((j) => j.end && inSpan(j.end, m)).reduce((a, j) => a + j.qty, 0) })); }, [books, span]);
  const blank = monthsTo(span.to).map((m) => ({ label: m.label, value: 0, a: 0, b: 0 })), total = (f?.cats || []).reduce((a, c) => a + c.value, 0);
  const drops = f ? f.onTime + f.late + f.failed : 0, rate = drops ? Math.round((f!.onTime / drops) * 100) : null;
  const customers = useMemo(() => [...new Set((orders || []).filter((o) => o.kind === "print").map(custOf))].sort(), [orders]);
  const onlyFor = (t: RType): [string, string[]] => (t === "inventory" ? ["All Categories", STOCK_CATS.map((c) => c.name)] : t === "financial" ? ["Everything", []] : ["All Customers", customers]);

  const make = (type: RType, s: Span, group = REPORT[type].groups[0], only = ""): Draft | null => books && { name: reportName(type, s), type, span: s, group, only, data: buildReport(books, type, s, group, only, cur) };
  const open = (type: RType, s: Span, group?: string, only?: string) => { const d = make(type, s, group, only); if (d) setDraft(d); else toast(failed ? "The figures didn't load. Refresh the page." : "Still loading. Try again in a moment."); };
  async function file(name: string, s: Span, d: Table, format: Format) {
    const title = `VBrand ${name} ${periodText(s)}`;
    if (format === "excel") return saveCSV(title, [[name], ...d.lines.map((l) => [l]), [], d.head, ...d.rows.map((r) => r.map((c) => (typeof c === "number" ? Math.round(c * 100) / 100 : c))), [], ...d.totals.map(([a, v]) => [a, Math.round(v * 100) / 100])]);
    (await tableSheet(name, periodText(s), d.lines, d.head, d.rows, d.totals, cur, d.counts)).save(`${title}.pdf`);
  }
  async function keep(d: Draft, format: Format) {
    setBusy(true);
    try { await file(d.name, d.span, d.data, format); } catch { setBusy(false); return toast.error("The file couldn't be made. Try again."); }
    const { error } = await supabase.from("vb_reports").insert({ name: d.name, type: d.type, ...spanDays(d.span), group_by: d.group, filter: d.only || null, format, data: d.data, by_name: me?.full_name || "VBrand Admin" });
    setBusy(false);
    if (error) return toast.error(`Downloaded, but it wasn't added to the list: ${error.message}`);
    toast.success("Report downloaded"); setDraft(null); loadSaved();
  }
  const spanOf = (r: Saved): Span => ({ from: dayOf(r.date_from), to: dayOf(r.date_to) });
  const again = (r: Saved, format = r.format) => file(r.name, spanOf(r), r.data, format).catch(() => toast.error("The file couldn't be made. Try again."));
  async function drop(r: Saved) { if (!confirm(`Delete ${r.name} (${periodText(spanOf(r))})? This can't be undone.`)) return; const { error } = await supabase.from("vb_reports").delete().eq("id", r.id); if (error) return toast.error(error.message); toast.success("Report deleted"); loadSaved(); }

  const table = (d: Table) => <><NavyTable flat min={Math.max(420, d.head.length * 118)} head={d.head} empty={!d.rows.length ? "Nothing in this period." : undefined}>{d.rows.map((r, i) => <tr key={i} className="hover:bg-mist/50">{r.map((c, k) => <td key={k} className={`${TD} ${k ? "border-l" : "font-semibold"} ${typeof c === "number" ? "text-right tabular" : k ? "text-center" : ""}`}>{typeof c === "number" ? num(Math.round(c)) : c}</td>)}</tr>)}</NavyTable>
    {d.totals.length > 0 && <dl className="flex flex-wrap justify-end gap-x-6 gap-y-1 border-t border-line px-4 py-3 text-[15px]">{d.totals.map(([a, v]) => <div key={a} className="flex gap-2"><dt>{a}</dt><dd className="font-bold tabular">{money(Math.round(v), cur)}</dd></div>)}</dl>}</>;
  const pages = Math.max(1, Math.ceil((saved?.length || 0) / PER)), now = Math.min(page, pages);
  const savedTable = (rows: Saved[], a0 = 0) => <NavyTable flat min={640} loading={!saved && !failed} head={["#", "Report Name", "Period", "Generated By", "Date Generated", "Format", "Actions"]} empty={saved && !rows.length ? "No reports yet. Choose one above or use Generate Report." : failed && !saved ? <button className="font-semibold text-[#1d4fc4]" onClick={load}>Couldn&apos;t load this. Try again</button> : undefined}>
    {rows.map((r, i) => <tr key={r.id} className="hover:bg-mist/50"><td className={`${TD} text-center font-bold`}>{a0 + i + 1}</td><td className={`${TD} border-l font-bold`}>{r.name}</td><td className={`${TD} whitespace-nowrap border-l`}>{periodText(spanOf(r))}</td><td className={`${TD} border-l`}>{r.by_name || "—"}</td><td className={`${TD} whitespace-nowrap border-l`}>{new Date(r.created_at).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
      <td className={`${TD} border-l text-center`}><span className={`inline-block min-w-[46px] rounded-md px-2 py-0.5 text-[13.5px] font-semibold text-white ${r.format === "pdf" ? "bg-[#d3121d]" : "bg-[#15802b]"}`}>{r.format === "pdf" ? "PDF" : "Excel"}</span></td>
      <td className={`${TD} border-l`}><span className="flex justify-center gap-1"><Act icon={Eye} label={`See ${r.name}`} onClick={() => setSeen(r)} /><Act icon={Download} label={`Download ${r.name}`} onClick={() => again(r)} /><More label={`More for ${r.name}`} items={[{ icon: r.format === "pdf" ? FileSpreadsheet : FileText, label: r.format === "pdf" ? "Download for Excel" : "Download as PDF", onClick: () => again(r, r.format === "pdf" ? "excel" : "pdf") }, { icon: Trash2, label: "Delete report", bad: true, onClick: () => drop(r) }]} /></span></td></tr>)}
  </NavyTable>;

  const card = (I: LucideIcon, label: string, value: string, a?: number, b?: number, low?: boolean) => { const t = a != null && b != null && b > 0 ? Math.round(((a - b) / b) * 100) : null, long = value.length > 9, pill = t != null && <b title={`Against ${periodText(before(span))}`} className={`inline-flex items-center whitespace-nowrap rounded-md px-1.5 py-0.5 text-[13px] ${t >= 0 ? "bg-[#dff7e1] text-[#0b6b1c]" : "bg-[#ffe1e3] text-[#c30d18]"}`}>{t >= 0 ? <ArrowUp className="h-3.5 w-3.5" strokeWidth={3} /> : <ArrowDown className="h-3.5 w-3.5" strokeWidth={3} />}{t >= 0 ? "+" : ""}{t}%</b>; return (
    <div key={label} className={`flex min-w-0 items-center gap-3 rounded-xl bg-white px-3.5 py-3 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)] max-md:last:odd:col-span-2 ${long ? "max-sm:col-span-2" : ""}`}><I className="h-10 w-10 shrink-0 text-[#1370f5]" strokeWidth={2} /><span className="min-w-0 flex-1 leading-tight"><span className="flex flex-wrap items-center justify-between gap-x-2"><b className="whitespace-nowrap text-[22px] leading-none text-[#0b1d45] tabular 2xl:text-[27px]">{value}</b>{!low && pill}</span><span className="mt-1 flex items-center justify-between gap-2 text-[14.5px] font-medium 2xl:text-[16px]">{label}{low && pill}</span></span></div>); };
  const pick = "input !min-h-[42px] !py-0 !text-[14px]";
  const custom = (
    <section className={`min-w-0 rounded-xl bg-white p-4 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]`}><h2 className="flex items-center gap-2 text-[17px] font-bold 2xl:text-[20px]"><Filter className="h-6 w-6 fill-current text-[#012056]" /> Generate Custom Report</h2>
      <form className="mt-3 flex gap-4" onSubmit={(e) => { e.preventDefault(); open(form.type, form.span, form.group, form.only); }}>
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
          <Field label="Report Type"><select className={pick} value={form.type} onChange={(e) => { const type = e.target.value as RType; setForm({ ...form, type, group: REPORT[type].groups[0], only: "" }); }}>{TYPES.map((t) => <option key={t} value={t}>{REPORT[t].label}</option>)}</select></Field>
          <div><span className="field-label">Date Range</span><DateRange small value={form.span} onChange={(s) => setForm({ ...form, span: s })} /></div>
          <Field label="Group By"><select className={pick} value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value })}>{groupsOf(form.type).map((g) => <option key={g}>{g}</option>)}</select></Field>
          <Field label="Filters"><select className={pick} value={form.only} onChange={(e) => setForm({ ...form, only: e.target.value })}><option value="">{onlyFor(form.type)[0]}</option>{onlyFor(form.type)[1].map((x) => <option key={x}>{x}</option>)}</select></Field>
          <button className="btn btn-primary mx-auto !min-h-[46px] w-full max-w-[250px] !text-[16px] sm:col-span-2"><Bars className="h-5 w-5" /> Generate Report</button>
        </div>
        <div className="hidden w-[128px] shrink-0 self-center 2xl:block"><Paper /></div>
      </form></section>);
  const view = tab !== "over" && tab !== "custom" ? make(tab, span, groups[tab]) : null, sheet = draft || (seen && { name: seen.name, type: seen.type, span: spanOf(seen), group: seen.group_by || "", only: seen.filter || "", data: seen.data });

  return (
    <div className="fit-z space-y-2.5">
      <PageHead icon={Bars} boxed blue title="Reports" sub="Business insights, performance, and detailed operational reports."><DateRange value={span} onChange={(s) => { setSpan(s); setForm((x) => ({ ...x, span: s })); }} /></PageHead>
      <div role="tablist" className="no-scrollbar flex overflow-x-auto border-b border-line lg:justify-between">{TABS.map(([k, l, I]) => <Tab key={k} on={tab === k} icon={I} onClick={() => setTab(k)}>{l}</Tab>)}</div>
      {failed && !more && <div className={`${CARD} text-center`}>Couldn&apos;t load the figures. <button className="font-semibold text-[#1d4fc4]" onClick={load}>Try again</button></div>}

      {tab === "over" && <>
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-[1.35fr_1fr_1.02fr_.95fr_1.15fr]">
          {card(Bars, "Total Sales", f ? money(Math.round(f.sales), cur) : "…", f?.sales, was?.sales)}{card(Cart, "Total Orders", f ? num(f.orders) : "…", f?.orders, was?.orders)}{card(Plant, "Production Orders", f ? num(f.jobs) : "…", f?.jobs, was?.jobs)}{card(Lorry, "Deliveries", f ? num(f.drops) : "…", f?.drops, was?.drops)}{card(Coins, "Gross Profit", f ? money(Math.round(f.gross), cur) : "…", f?.gross, was?.gross, true)}
        </div>
        <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-[1.32fr_1.3fr_1.18fr_1fr]">
          <Panel className={BLUE} icon={Bars} title={`Sales Trend (${cur})`}><div className="mt-2"><AreaLine data={months || blank} /></div></Panel>
          <Panel className={BLUE} icon={Pie} title="Sales by Product Category"><div className="mt-2 flex items-center gap-3"><Donut size={152} top={[cur, short(total)]} bottom="Total Sales" parts={f?.cats || []} /><ul className="min-w-0 flex-1 space-y-2 text-[13.5px] 2xl:text-[14.5px]">{(f?.cats || []).map((c) => <li key={c.label} className="flex items-center gap-2"><span className={`${legendDot} rounded-full`} style={{ background: c.color }} /><span className="flex-1 leading-tight">{c.label}</span><span className="tabular">{total ? Math.round((c.value / total) * 100) : 0}%</span></li>)}</ul></div></Panel>
          <Panel className={BLUE} icon={Plant} title="Production Output"><div className="mt-1 flex justify-end gap-4 text-[13px]"><span className="flex items-center gap-1.5"><span className={`${legendDot} rounded-[3px] bg-[#1370f5]`} />Planned</span><span className="flex items-center gap-1.5"><span className={`${legendDot} rounded-[3px] bg-[#ff8a1a]`} />Actual</span></div><PairBars data={months || blank} a="Planned" b="Actual" /></Panel>
          <Panel className={BLUE} icon={Lorry} title="On-Time Delivery"><div className="mt-3 flex items-center gap-3"><Donut size={132} top={[rate == null ? "–" : `${rate}%`]} bottom={rate == null ? "No deliveries" : ""} parts={[{ label: "On time", value: f?.onTime || 0, color: "#159a2c" }, { label: "Late", value: f?.late || 0, color: "#8fa79a" }, { label: "Failed", value: f?.failed || 0, color: "#d3d9e6" }]} />
            <ul className="space-y-3 whitespace-nowrap text-[14px] font-medium 2xl:text-[15px]"><li className="flex items-center gap-1.5"><CircleCheck className="h-5 w-5 fill-[#159a2c] text-white" /> On Time: {num(f?.onTime)}</li><li className="flex items-center gap-1.5"><Clock3 className="h-5 w-5 fill-[#ff8a1a] text-white" /> Late: {num(f?.late)}</li><li className="flex items-center gap-1.5"><CircleX className="h-5 w-5 fill-[#e4101c] text-white" /> Failed: {num(f?.failed)}</li></ul></div>
            <p className="mx-auto mt-3 w-fit rounded-md bg-[#dff7e1] px-6 py-1 text-[14.5px] font-semibold">Target: ≥ 90%</p></Panel>
        </div>
      </>}
      {(tab === "over" || tab === "custom") && <>
        <h2 className="flex items-center gap-2 pt-1 text-[17px] font-bold 2xl:text-[20px]"><span className="grid h-6 w-6 place-items-center rounded-md bg-[#1560e0] text-white"><Bars className="h-4 w-4" /></span> Quick Reports</h2>
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">{QUICK.map(([t, I, tone, sub]) => <button key={t} onClick={() => open(t, span)} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2.5 text-left ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)] transition hover:-translate-y-0.5 hover:ring-[#1370f5] max-sm:flex-col max-sm:items-start max-sm:gap-1.5"><I className={`h-10 w-10 shrink-0 ${tone}`} strokeWidth={2} /><span className="leading-tight"><b className="block text-[15px] 2xl:text-[16.5px]">{REPORT[t].label}</b><span className="text-[13px] 2xl:text-[14px]">{sub}</span></span></button>)}</div>
      </>}
      {tab === "over" && <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(0,1.29fr)_minmax(0,1fr)]">
        <section className="fit-t slim min-w-0 overflow-hidden rounded-xl bg-white p-3 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]"><div className="mb-2.5 flex items-center justify-between"><h2 className="flex items-center gap-2 text-[17px] font-bold 2xl:text-[20px]"><Doc className="h-6 w-6" /> Recent Reports</h2><button className="flex items-center gap-2 text-[14.5px] font-medium hover:text-[#1d4fc4]" onClick={() => setTab("custom")}>View All Reports <ArrowRight className="h-4 w-4" /></button></div><div className="overflow-hidden rounded-lg ring-1 ring-line">{savedTable((saved || []).slice(0, 5))}</div></section>
        {custom}
      </div>}
      {tab === "custom" && <div className="grid items-start gap-2.5">{custom}<section className="fit-t overflow-hidden rounded-xl bg-white ring-1 ring-line"><h2 className="px-3 py-2.5 text-[17px] font-bold">All reports</h2>{savedTable((saved || []).slice((now - 1) * PER, now * PER), (now - 1) * PER)}{!!saved?.length && <Pager page={now} pages={pages} onPage={setPage} text={`Showing ${(now - 1) * PER + 1} – ${Math.min(now * PER, saved.length)} of ${num(saved.length)} reports`} />}</section></div>}

      {tab !== "over" && tab !== "custom" && <section className="fit-t overflow-hidden rounded-xl bg-white ring-1 ring-line">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2.5"><h2 className="mr-auto text-[17px] font-bold 2xl:text-[19px]">{REPORT[tab].name}, {periodText(span)}</h2><select aria-label="Group by" className="input !min-h-[40px] !w-auto !py-0 !text-[14.5px] max-sm:!w-full" value={groups[tab] || REPORT[tab].groups[0]} onChange={(e) => setGroups({ ...groups, [tab]: e.target.value })}>{groupsOf(tab).map((g) => <option key={g} value={g}>By {g.toLowerCase()}</option>)}</select>
          <button className="btn btn-out btn-sm" disabled={!view || busy} onClick={() => view && keep(view, "excel")}><Download className="h-4 w-4" /> Excel</button><button className="btn btn-primary btn-sm" disabled={!view || busy} onClick={() => view && keep(view, "pdf")}><FileText className="h-4 w-4" /> PDF</button></div>
        {view ? table(view.data) : <div className="p-3"><div className="skel h-40 rounded-lg" /></div>}
      </section>}
      {tab === "financial" && <MoneyTrends />}

      <Sheet open={!!sheet} onClose={() => { setDraft(null); setSeen(null); }} wide title={sheet ? `${sheet.name}, ${periodText(sheet.span)}` : ""}>
        {sheet && <><p className="px-5 py-3 text-[14.5px] text-ink-3">{sheet.data.lines.slice(1).join(" · ")}</p>{table(sheet.data)}
          <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-line bg-white p-4"><button className="btn btn-out" disabled={busy} onClick={() => (draft ? keep(draft, "excel") : seen && again(seen, "excel"))}><FileSpreadsheet className="h-5 w-5" /> Download for Excel</button><button className="btn btn-primary" disabled={busy} onClick={() => (draft ? keep(draft, "pdf") : seen && again(seen, "pdf"))}>{busy ? <Spinner /> : <Download className="h-5 w-5" />} Download PDF</button></div></>}
      </Sheet>
    </div>
  );
}
