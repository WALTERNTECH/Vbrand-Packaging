"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowRight, Check, Download, CalendarDays, CircleCheckBig, ClipboardCheck, Clock, Eye, FileText, Layers, ListTree, MessageCircle, Pencil, Plus, Printer, Receipt, ShoppingCart, Trash2, Truck, Users, Wallet, HandCoins, type LucideIcon } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { money, num, waLink } from "@/lib/format";
import { dayOf, daysLeft, invNo, invoiceState, isInvoiced, isoDay, itemsOf, orderSheet, owing, payBy, printOrder, saveCSV, shortDate, tableSheet, type InvKey } from "@/lib/ops";
import { fyMonth, fyOf } from "@/lib/reports";
import type { Order } from "@/lib/types";
import { Field, Sheet, Spinner } from "@/components/ui";
import { MakerCards, Act, More, NavyTable, PageHead, Pager, Panel, Stats, TD, TopSearch } from "@/components/admin/ui";
import { AreaLine, Donut, PairBars, short } from "@/components/admin/charts";
import InvoiceMaker from "@/components/admin/InvoiceMaker";
import RecordPayment from "@/components/admin/RecordPayment";
import OrderDrawer from "@/components/admin/OrderDrawer";
import { Unmatched } from "@/components/admin/Money";
import { Bars, Coins, Doc, People, Pie, Purse } from "@/components/admin/icons";

type Exp = { id: string; spent_on: string; category: string; supplier: string | null; description: string | null; amount: number; paid: number; due_date: string | null; reference: string | null };
type Pay = { id: string; order_id: string | null; method: string; amount: number; status: string; receipt: string | null; payer_name: string | null; phone: string | null; created_at: string };
const CATS = [["Raw Materials", "#1370f5"], ["Production", "#ff8a1a"], ["Labour", "#159a2c"], ["Logistics", "#7a35e8"], ["Rent & Utilities", "#ff1f8f"], ["Others", "#a3a9b8"]] as const;
const INV: Record<InvKey, { label: string; chip: string }> = { paid: { label: "Paid", chip: "bg-[#c0f0c4] text-[#0b3d17]" }, part: { label: "Partially Paid", chip: "bg-[#ffc935] text-[#3d2a00]" }, overdue: { label: "Overdue", chip: "bg-[#ffd2d4] text-[#c30d18]" }, open: { label: "Not Paid", chip: "bg-[#d9e5ff] text-[#0b1d45]" } };
const METHOD: Record<string, string> = { mpesa_stk: "M-Pesa", mpesa_c2b: "M-Pesa Paybill", mpesa_manual: "M-Pesa", manual: "M-Pesa", cash: "Cash", bank: "Bank", cheque: "Cheque" };
type TabKey = "over" | "inv" | "pay" | "exp" | "ar" | "ap" | "coa" | "rep";
const TABS: [TabKey, string, LucideIcon][] = [["over", "Overview", Bars], ["inv", "Invoices", Doc], ["pay", "Payments", Wallet], ["exp", "Expenses", Receipt], ["ar", "Accounts Receivable", ClipboardCheck], ["ap", "Accounts Payable", People], ["coa", "Chart of Accounts", ListTree], ["rep", "Reports", FileText]];
/** What the Revenue vs Expenses chart can show, from one week to years. */
const RANGES = { Week: [["week", "This Week"], ["week1", "Last Week"]], Month: [["month", "This Month"], ["month1", "Last Month"], ["m6", "Last 6 Months"], ["m12", "Last 12 Months"]], Year: [["year", "This Year"], ["year1", "Last Year"], ["years", "Last 5 Years"]] } as const;
type RangeKey = (typeof RANGES)[keyof typeof RANGES][number][0];
const PER = 10, newExp = () => ({ spent_on: isoDay(new Date()), category: "Raw Materials", supplier: "", description: "", amount: "", paid: "", due_date: "", reference: "", settled: true });
const sum = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0);
const who = (o: Order) => o.business_name || o.customer_name || "Customer";

export default function Accounting() { return <Suspense fallback={null}><Books /></Suspense>; }
function Books() {
  const router = useRouter(), asked = useSearchParams().get("tab"), tab = (TABS.find((t) => t[0] === asked)?.[0] || "over") as TabKey;
  const setTab = (k: TabKey) => router.replace(k === "over" ? "/admin/accounting" : `/admin/accounting?tab=${k}`, { scroll: false });
  const orders = useAdmin((s) => s.orders), products = useAdmin((s) => s.products), cur = useApp((s) => s.settings.currency);
  const [exps, setExps] = useState<Exp[] | null>(null);
  const [pays, setPays] = useState<Pay[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [span, setSpan] = useState<RangeKey>("m6");
  const [quarter, setQuarter] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [paidAt, setPaidAt] = useState(0);
  const [pay, setPay] = useState<{ id?: string } | null>(null);
  const [exp, setExp] = useState<(ReturnType<typeof newExp> & { id?: string }) | null>(null);
  const [state, setState] = useState<{ kind: "customer" | "supplier"; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () => Promise.all([
    supabase.from("vb_expenses").select("*").order("spent_on", { ascending: false }).limit(5000),
    supabase.from("vb_payments").select("id, order_id, method, amount, status, receipt, payer_name, phone, created_at").order("created_at", { ascending: false }).limit(5000),
  ]).then(([a, b]) => { setFailed(!!(a.error || b.error)); if (!a.error) setExps((a.data as Exp[]).map((e) => ({ ...e, amount: Number(e.amount), paid: Number(e.paid) }))); if (!b.error) setPays(b.data as Pay[]); });
  useEffect(() => { load(); }, []);
  useEffect(() => { setPage(1); }, [q, tab]);

  const verify = (orders || []).filter((o) => o.payment_status === "pending" && o.payment_method === "mpesa_manual");
  const today = new Date(), year = today.getFullYear(), fy = fyOf(today);
  const invs = useMemo(() => (orders || []).filter(isInvoiced), [orders]);
  const inYear = (d: string | Date, y: number, toDate = false) => { const x = typeof d === "string" ? new Date(d) : d; return fyOf(x) === y && (!toDate || x <= new Date(year - (fy - y), today.getMonth(), today.getDate(), 23, 59)); };
  const sales = (y: number) => sum(invs.filter((o) => inYear(o.created_at, y, true)), (o) => Number(o.total)), net = (y: number) => sum(invs.filter((o) => inYear(o.created_at, y, true)), (o) => Number(o.total) - Number(o.vat || 0));
  const spent = (y: number) => sum((exps || []).filter((e) => inYear(dayOf(e.spent_on), y, true)), (e) => e.amount);
  const up = (now: number, was: number) => (was > 0 ? Math.round(((now - was) / was) * 100) : null);
  const S = sales(fy), E = spent(fy), mine = invs.filter((o) => inYear(o.created_at, fy, true)), got = sum(mine, (o) => Math.min(Number(o.total), Number(o.amount_paid))), due = sum(mine, owing), share = (n: number) => (S ? Math.round((n / S) * 100) : 0);
  const profit = net(fy) - E, before = net(fy - 1) - spent(fy - 1);
  const tr = (n: number | null) => (n == null ? undefined : `${n >= 0 ? "↑ +" : "↓ "}${n}%`);
  const slot = (label: string, s: Date, e: Date) => { const hit = (d: Date) => d >= s && d < e; return { label, a: sum(invs.filter((o) => hit(new Date(o.created_at))), (o) => Number(o.total)), b: sum((exps || []).filter((x) => hit(dayOf(x.spent_on))), (x) => x.amount), in: sum((pays || []).filter((p) => p.status === "success" && hit(new Date(p.created_at))), (p) => Number(p.amount)), out: sum((exps || []).filter((x) => hit(dayOf(x.spent_on))), (x) => x.paid) }; };
  const month = (s: Date) => slot(s.toLocaleDateString("en-GB", { month: "short" }), s, new Date(s.getFullYear(), s.getMonth() + 1, 1));
  const bars = (() => {
    const m = today.getMonth(), run = (n: number, f: (i: number) => ReturnType<typeof slot>) => Array.from({ length: n }, (_, i) => f(i));
    if (span === "week" || span === "week1") { const d0 = today.getDate() - ((today.getDay() + 6) % 7) - (span === "week1" ? 7 : 0); return run(7, (i) => { const d = new Date(year, m, d0 + i); return slot(d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric" }), d, new Date(year, m, d0 + i + 1)); }); }
    if (span === "month" || span === "month1") { const k = m - (span === "month1" ? 1 : 0), end = new Date(year, k + 1, 0).getDate(); return run(Math.ceil(end / 7), (i) => { const a = i * 7 + 1, b = Math.min(end, a + 6); return slot(a === b ? `${a}` : `${a}–${b}`, new Date(year, k, a), new Date(year, k, b + 1)); }); }
    if (span === "years") return run(5, (i) => { const y = fy - 4 + i; return slot(fyMonth() ? `${y}/${String(y + 1).slice(2)}` : String(y), new Date(y, fyMonth(), 1), new Date(y + 1, fyMonth(), 1)); });
    if (span === "year" || span === "year1") return run(12, (i) => month(new Date(fy - (span === "year1" ? 1 : 0), fyMonth() + i, 1)));
    const n = span === "m12" ? 12 : 6; return run(n, (i) => month(new Date(year, m - (n - 1 - i), 1)));
  })();
  const q0 = Math.floor(today.getMonth() / 3) * 3 - quarter * 3, flow = [0, 1, 2].map((i) => month(new Date(year, q0 + i, 1))).filter((_, i) => new Date(year, q0 + i, 1) <= today).map((m) => ({ label: m.label, value: m.in - m.out }));
  const cats = CATS.map(([label, color]) => ({ label, color, value: sum((exps || []).filter((e) => e.category === label && inYear(dayOf(e.spent_on), fy)), (e) => e.amount) }));
  const catTotal = sum(cats, (c) => c.value);

  const t = q.trim().toLowerCase(), hit = (...x: (string | null | undefined)[]) => !t || x.some((y) => y?.toLowerCase().includes(t)), by = (id: string | null) => orders?.find((o) => o.id === id);
  const L = {
    inv: invs.filter((o) => hit(invNo(o), o.order_no, o.customer_name, o.business_name, o.customer_phone, o.mpesa_receipt)),
    pay: (pays || []).filter((p) => hit(p.receipt, p.payer_name, p.phone, by(p.order_id)?.order_no, by(p.order_id) && who(by(p.order_id)!))),
    exp: (exps || []).filter((e) => hit(e.supplier, e.description, e.category, e.reference)),
    ar: Object.values(invs.filter((o) => owing(o) > 0).reduce<Record<string, { name: string; n: number; total: number; paid: number; late: number; phone: string | null }>>((a, o) => { const k = who(o), x = (a[k] ||= { name: k, n: 0, total: 0, paid: 0, late: 0, phone: o.customer_phone }); x.n++; x.total += Number(o.total); x.paid += Number(o.amount_paid); if (invoiceState(o, products) === "overdue") x.late += owing(o); return a; }, {})).filter((x) => hit(x.name)).sort((a, b) => b.total - b.paid - (a.total - a.paid)),
    ap: (exps || []).filter((e) => e.amount - e.paid > 0 && hit(e.supplier, e.description, e.category)).sort((a, b) => (a.due_date || "9").localeCompare(b.due_date || "9")),
  };
  // typing on Overview jumps to the list it searches
  const view: TabKey = tab, find = (v: string) => { setQ(v); if (v.trim() && tab === "over") setTab("inv"); };
  const cut = <T,>(l: T[]) => l.slice((Math.min(page, Math.max(1, Math.ceil(l.length / PER))) - 1) * PER).slice(0, PER);
  const pager = (len: number, word: string) => { const pages = Math.max(1, Math.ceil(len / PER)), p = Math.min(page, pages); return len > 0 && <Pager page={p} pages={pages} onPage={setPage} text={`Showing ${(p - 1) * PER + 1} – ${Math.min(p * PER, len)} of ${num(len)} ${word}`} />; };
  const pdf = async (f: () => Promise<{ save: (n: string) => unknown }>, name: string) => { try { (await f()).save(name); } catch { toast.error("The PDF couldn't be made. Try again."); } };

  async function saveExp(e: React.FormEvent) {
    e.preventDefault(); if (!exp) return;
    const amount = Number(exp.amount), paid = exp.settled ? amount : Number(exp.paid) || 0;
    if (!(amount > 0)) return toast.error("Enter the amount");
    if (paid > amount) return toast.error("Paid can't be more than the amount");
    setBusy(true);
    const row = { spent_on: exp.spent_on || isoDay(new Date()), category: exp.category, supplier: exp.supplier.trim() || null, description: exp.description.trim() || null, amount, paid, due_date: exp.settled ? null : exp.due_date || null, reference: exp.reference.trim() || null };
    const { error } = exp.id ? await supabase.from("vb_expenses").update(row).eq("id", exp.id) : await supabase.from("vb_expenses").insert(row);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(exp.id ? "Expense saved" : "Expense added"); setExp(null); load();
  }
  const editExp = (e: Exp) => setExp({ id: e.id, spent_on: e.spent_on, category: e.category, supplier: e.supplier || "", description: e.description || "", amount: String(e.amount), paid: String(e.paid), due_date: e.due_date || "", reference: e.reference || "", settled: e.paid >= e.amount });
  async function dropExp(e: Exp) { if (!confirm(`Delete this ${money(e.amount, cur)} expense? This can't be undone.`)) return; const { error } = await supabase.from("vb_expenses").delete().eq("id", e.id); if (error) return toast.error(error.message); toast.success("Expense deleted"); load(); }
  async function settle(e: Exp) { const { error } = await supabase.from("vb_expenses").update({ paid: e.amount }).eq("id", e.id); if (error) return toast.error(error.message); toast.success("Marked as paid"); load(); }

  const suppliers = [...new Set((exps || []).map((e) => e.supplier).filter(Boolean) as string[])].sort(), customers = [...new Set(invs.map(who))].sort();
  function statement(kind: "customer" | "supplier", name: string) {
    if (!name) return toast.error(`Choose a ${kind}`);
    if (kind === "customer") { const l = invs.filter((o) => who(o) === name).sort((a, b) => a.created_at.localeCompare(b.created_at)); pdf(() => tableSheet("Statement", shortDate(today), [name, l[0]?.customer_phone || "", l[0]?.customer_email || ""], ["Date", "Invoice", "Order", "Amount", "Paid", "Balance"], l.map((o) => [shortDate(o.created_at), invNo(o), o.order_no, Number(o.total), Number(o.amount_paid), owing(o)]), [["Total", sum(l, (o) => Number(o.total))], ["Paid", sum(l, (o) => Number(o.amount_paid))], ["Balance due", sum(l, owing)]], cur), `Statement ${name}.pdf`); }
    else { const l = (exps || []).filter((e) => e.supplier === name).sort((a, b) => a.spent_on.localeCompare(b.spent_on)); pdf(() => tableSheet("Supplier statement", shortDate(today), [name], ["Date", "Details", "Reference", "Amount", "Paid", "Balance"], l.map((e) => [shortDate(dayOf(e.spent_on)), e.description || e.category, e.reference || "-", e.amount, e.paid, e.amount - e.paid]), [["Total", sum(l, (e) => e.amount)], ["Paid", sum(l, (e) => e.paid)], ["Balance", sum(l, (e) => e.amount - e.paid)]], cur), `Supplier statement ${name}.pdf`); }
    setState(null);
  }
  const yearRows = Array.from({ length: ((today.getMonth() - fyMonth() + 12) % 12) + 1 }, (_, k) => { const i = fyMonth() + k, s = new Date(fy, i, 1), e = new Date(fy, i + 1, 1), m = month(s), vat = sum(invs.filter((o) => { const d = new Date(o.created_at); return d >= s && d < e; }), (o) => Number(o.vat || 0)); return { ...m, vat, net: m.a - vat - m.b }; });
  const report = () => pdf(() => tableSheet("Financial report", `${fyMonth() ? `${fy}/${String(fy + 1).slice(2)}` : fy} to date`, ["Sales, VAT, expenses and profit by month"], ["Month", "Sales", "VAT", "Expenses", "Net profit", "Received"], yearRows.map((m) => [m.label, m.a, m.vat, m.b, m.net, m.in]), [["Total sales", S], ["Total expenses", E], ["Net profit", profit]], cur), `VBrand financial report ${year}.pdf`);

  const invTable = (rows: Order[], a0 = 0) => (
    <NavyTable flat min={860} loading={!orders} head={["#", "Invoice No.", "Customer", "Order Ref.", `Amount (${cur})`, `Paid (${cur})`, `Balance (${cur})`, "Status", "Due Date", "Actions"]} empty={orders && !rows.length ? (t ? "Nothing found." : <><p className="text-[16px] font-semibold text-ink">No invoices yet</p><p>Accepted quotations and new orders become invoices here.</p><button className="btn btn-primary mt-4" onClick={() => setTab("inv")}>New Invoice</button></>) : undefined}>
      {rows.map((o, i) => { const st = INV[invoiceState(o, products)], wa = owing(o) > 0 ? waLink(o.customer_phone, `Hello ${o.customer_name?.split(" ")[0] || ""}, a reminder that invoice ${invNo(o)} from VBrand has a balance of ${money(owing(o), cur)}. Thank you.`) : null; return (
        <tr key={o.id} className="hover:bg-mist/50"><td className={`${TD} text-center`}>{a0 + i + 1}</td><td className={`${TD} whitespace-nowrap border-l font-bold`}>{invNo(o)}</td><td className={`${TD} border-l font-semibold`}>{who(o)}</td><td className={`${TD} whitespace-nowrap border-l`}>{o.order_no}</td>
          <td className={`${TD} border-l text-right tabular`}>{num(o.total)}</td><td className={`${TD} border-l text-right tabular`}>{num(o.amount_paid)}</td><td className={`${TD} border-l text-right tabular`}>{num(owing(o))}</td>
          <td className={`${TD} border-l text-center`}><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[13.5px] font-semibold ${st.chip}`}>{st.label === "Paid" && <span className="grid h-4 w-4 place-items-center rounded-full bg-[#15892b] text-white"><Check className="h-3 w-3" strokeWidth={3} /></span>}{st.label}</span></td>
          <td className={`${TD} whitespace-nowrap border-l text-center`}>{shortDate(payBy(o, products))}</td>
          <td className={`${TD} border-l`}><span className="flex justify-center gap-1"><Act icon={Eye} label={`See ${invNo(o)}`} onClick={() => setOpen(o.id)} /><Act icon={Download} label={`Download ${invNo(o)}`} onClick={() => pdf(() => orderSheet(o, products, cur, "invoice"), `${invNo(o).replace(/\//g, "-")}.pdf`)} /><More label={`More for ${invNo(o)}`} items={[owing(o) > 0 && { icon: Wallet, label: "Record payment", onClick: () => setPay({ id: o.id }) }, { icon: Printer, label: "Print invoice", onClick: () => { printOrder(o, products, cur, "invoice"); } }, wa && { icon: MessageCircle, label: "Remind on WhatsApp", href: wa }, { icon: Users, label: "Customer statement", onClick: () => statement("customer", who(o)) }]} /></span></td></tr>); })}
    </NavyTable>);
  const expTable = (rows: Exp[], word: string) => (
    <><NavyTable flat min={860} loading={!exps && !failed} head={["#", "Date", "Supplier", "Details", "Category", `Amount (${cur})`, `Paid (${cur})`, `Balance (${cur})`, "Due Date", "Actions"]} empty={exps && !rows.length ? (t ? "Nothing found." : word) : failed && !exps ? <button className="font-semibold text-[#1d4fc4]" onClick={load}>Couldn&apos;t load this. Try again</button> : undefined}>
      {cut(rows).map((e, i) => { const bal = e.amount - e.paid, over = bal > 0 && e.due_date && daysLeft(dayOf(e.due_date)) < 0; return <tr key={e.id} className="hover:bg-mist/50"><td className={`${TD} text-center`}>{(Math.min(page, Math.max(1, Math.ceil(rows.length / PER))) - 1) * PER + i + 1}</td><td className={`${TD} whitespace-nowrap border-l`}>{shortDate(dayOf(e.spent_on))}</td><td className={`${TD} border-l font-semibold`}>{e.supplier || "—"}</td><td className={`${TD} border-l`}>{e.description || "—"}</td><td className={`${TD} whitespace-nowrap border-l`}><span className="flex items-center gap-2"><span className="h-3 w-3 rounded-[3px]" style={{ background: CATS.find((c) => c[0] === e.category)?.[1] || "#a3a9b8" }} />{e.category}</span></td><td className={`${TD} border-l text-right font-semibold tabular`}>{num(e.amount)}</td><td className={`${TD} border-l text-right tabular`}>{num(e.paid)}</td><td className={`${TD} border-l text-right tabular`}>{num(bal)}</td><td className={`${TD} whitespace-nowrap border-l text-center ${over ? "font-semibold text-[#c30d18]" : ""}`}>{bal > 0 && e.due_date ? shortDate(dayOf(e.due_date)) : bal > 0 ? "—" : "Paid"}</td>
        <td className={`${TD} border-l`}><span className="flex justify-center gap-1">{bal > 0 && <Act icon={Check} tone="ok" label="Mark as paid" onClick={() => settle(e)} />}<Act icon={Pencil} label="Edit expense" onClick={() => editExp(e)} /><Act icon={Trash2} tone="bad" label="Delete expense" onClick={() => dropExp(e)} /></span></td></tr>; })}
    </NavyTable>{pager(rows.length, "expenses")}</>);
  const late = invs.filter((o) => invoiceState(o, products) === "overdue").length;
  const cards = <MakerCards items={[
    [Doc, "text-[#1370f5]", orders ? money(S, cur) : "…", "Total Invoiced (YTD)", tr(up(S, sales(fy - 1)))], ["done", "", orders ? money(got, cur) : "…", "Paid Invoices", `(${share(got)}%)`], [Clock, "text-[#ff7a00]", orders ? money(due, cur) : "…", "Outstanding", `(${share(due)}%)`, "text-[#e8650a]"], [CalendarDays, "text-[#ff1420]", orders ? num(late) : "…", "Overdue Invoices"], [Doc, "text-[#1370f5]", orders ? num(mine.length) : "…", "Total Invoices"],
  ]} />;
  // Every account comes from the sales, payments and expenses already recorded, so both sides always agree.
  const A = (() => {
    const ex = exps || [], has = new Set(invs.map((o) => o.id)), settled = sum(invs, (o) => Math.min(Number(o.total), Number(o.amount_paid))), held = sum((pays || []).filter((p) => p.status === "unmatched" || (p.status === "success" && !has.has(p.order_id || ""))), (p) => Number(p.amount)) + sum(invs, (o) => Math.max(0, Number(o.amount_paid) - Number(o.total))), paidOut = sum(ex, (e) => e.paid), billed = sum(invs, (o) => Number(o.total)), vat = sum(invs, (o) => Number(o.vat || 0)), cost = sum(ex, (e) => e.amount);
    const rows: [string, string, string, number][] = [["1000", "Cash, Bank & M-Pesa", "Assets", settled + held - paidOut], ["1100", "Accounts Receivable", "Assets", billed - settled], ["2000", "Accounts Payable", "Liabilities", cost - paidOut], ["2100", "VAT Collected", "Liabilities", vat], ["2200", "Customer Deposits", "Liabilities", held], ["4000", "Sales", "Income", billed - vat], ...CATS.map(([c], i): [string, string, string, number] => [String(5000 + i * 100), c, "Expenses", sum(ex.filter((e) => e.category === c), (e) => e.amount)]), ["3000", "Retained Profit", "Equity", billed - vat - cost]];
    return rows.sort((a, b) => a[0].localeCompare(b[0]));
  })(), side = (...k: string[]) => sum(A.filter((r) => k.includes(r[2])), (r) => r[3]);
  const coa = <><div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"><h2 className="text-[17px] font-bold">Chart of Accounts</h2><button className="btn btn-out btn-sm" onClick={() => saveCSV("vbrand-accounts", [["Code", "Account", "Type", `Balance (${cur})`], ...A])}><Download className="h-4 w-4" /> Export</button></div>
    <NavyTable flat min={520} loading={!orders || ((!exps || !pays) && !failed)} head={["Code", "Account", "Type", `Balance (${cur})`]} empty={failed && (!exps || !pays) ? <button className="font-semibold text-[#1d4fc4]" onClick={load}>Couldn&apos;t load this. Try again</button> : undefined}>{A.filter((r) => hit(r[0], r[1], r[2])).map((r) => <tr key={r[0]} className="hover:bg-mist/50"><td className={`${TD} text-center font-semibold`}>{r[0]}</td><td className={`${TD} border-l font-semibold`}>{r[1]}</td><td className={`${TD} border-l`}>{r[2]}</td><td className={`${TD} border-l text-right tabular ${r[3] < 0 ? "text-[#c30d18]" : ""}`}>{num(Math.round(r[3]))}</td></tr>)}</NavyTable>
    <p className="border-t border-line px-3 py-3 text-[14.5px]">Assets <b className="tabular">{money(side("Assets"), cur)}</b> = Liabilities <b className="tabular">{money(side("Liabilities"), cur)}</b> + Equity <b className="tabular">{money(side("Equity"), cur)}</b></p></>;
  const pick = "rounded-lg bg-white px-1.5 py-1 text-[12.5px] font-semibold ring-1 ring-[#a9bce6]", big = "btn btn-out !min-h-[46px] !text-[14.5px] 2xl:!text-[16px]";
  const legend = (l: { label: string; color: string; note: string }[], cls = "") => <ul className={`min-w-0 flex-1 space-y-2.5 text-[13.5px] 2xl:text-[14.5px] ${cls}`}>{l.map((x) => <li key={x.label} className="flex items-center gap-2"><span className="h-3.5 w-3.5 shrink-0 rounded-[3px]" style={{ background: x.color }} /><span className="flex-1">{x.label}</span><span className="tabular">{x.note}</span></li>)}</ul>;

  return (
    <div className="fit-z space-y-2.5">
      <PageHead icon={Coins} boxed gold title="Accounting" sub="Manage sales, invoices, payments, expenses and financial reports." search={<TopSearch value={q} onChange={find} placeholder="Search customers, invoices, payments..." />} />
      <div role="tablist" aria-label="Accounting" className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto border-b border-line px-1 pb-2 xl:justify-between">{TABS.map(([k, l, I], i) => <span key={k} className="flex shrink-0 items-center gap-1">{i > 0 && <span aria-hidden className="h-6 w-px bg-[#d4ddf0]" />}<button role="tab" aria-selected={view === k} onClick={() => { setTab(k); if (k === "over") setQ(""); }} className={`flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg px-3 text-[14.5px] font-semibold text-[#0b1d45] transition 2xl:text-[16px] ${view === k ? "vb-keep bg-[#fec300] 2xl:px-6" : "hover:bg-white"}`}><I className="h-[22px] w-[22px] text-[#012056]" />{l}</button></span>)}</div>
      {view === "inv" && <InvoiceMaker stats={cards} q={q} setQ={setQ} paidAt={paidAt} onSee={setOpen} onPay={(id) => setPay({ id })} onStatement={(o) => statement("customer", who(o))} />}
      {view !== "inv" && <>
      <Stats flip items={[
        { icon: Bars, label: "Total Sales (YTD)", value: orders ? money(S, cur) : "…", sub: tr(up(S, sales(fy - 1))), subColor: "text-[#159a2c]" },
        { icon: Purse, color: "text-[#159a2c]", label: "Payments Received", value: orders ? money(got, cur) : "…", sub: `(${share(got)}%)`, subColor: "text-[#159a2c]" },
        { icon: Layers, color: "text-[#ff8a1a]", label: "Outstanding (A/R)", value: orders ? money(due, cur) : "…", sub: `(${share(due)}%)`, subColor: "text-[#e4101c]" },
        { icon: ShoppingCart, color: "text-[#ff1420]", label: "Total Expenses", value: exps ? money(E, cur) : "…", sub: tr(up(E, spent(fy - 1))), subColor: "text-[#e4101c]" },
        { icon: Coins, label: "Net Profit (YTD)", value: orders && exps ? money(profit, cur) : "…", sub: tr(up(profit, before)), subColor: "text-[#159a2c]" },
      ]} />
      {verify.length > 0 && <div className="rounded-xl bg-[#fff8e3] p-3 ring-1 ring-[#f5cf7d]"><h2 className="text-[16px] font-bold">{num(verify.length)} M-Pesa payment{verify.length === 1 ? "" : "s"} to verify</h2><ul className="mt-2 flex flex-wrap gap-2">{verify.slice(0, 12).map((o) => <li key={o.id}><button className="btn btn-out btn-sm" onClick={() => setOpen(o.id)}><Eye className="h-4 w-4" /> {o.order_no} · {who(o)}</button></li>)}</ul></div>}
      <Unmatched onDone={load} />
      {view === "over" && <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
        <Panel icon={Bars} title="Revenue vs Expenses" right={<select aria-label="Period shown" className={pick} value={span} onChange={(e) => setSpan(e.target.value as RangeKey)}>{Object.entries(RANGES).map(([g, l]) => <optgroup key={g} label={g}>{l.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</optgroup>)}</select>}>
          <div className="mt-1.5 flex justify-end gap-4 text-[13px]"><span className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded-[3px] bg-[#1370f5]" />Revenue <b className="tabular">{short(sum(bars, (x) => x.a))}</b></span><span className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded-[3px] bg-[#ff8a1a]" />Expenses <b className="tabular">{short(sum(bars, (x) => x.b))}</b></span></div><PairBars data={bars} a="Revenue" b="Expenses" /></Panel>
        <Panel icon={Pie} title="Payment Status (Invoices)"><div className="mt-3 flex items-center gap-4 max-[380px]:flex-col"><Donut size={164} top={[cur, short(S)]} bottom="Total Invoiced" parts={[{ label: "Paid", value: got, color: "#159a2c" }, { label: "Outstanding", value: due, color: "#ff8a1a" }]} /><ul className="space-y-4 text-[13.5px] 2xl:text-[15px]"><li className="flex gap-2"><span className="mt-0.5 h-4 w-4 shrink-0 rounded-[3px] bg-[#159a2c]" />Paid – {cur} {short(got)} ({share(got)}%)</li><li className="flex gap-2"><span className="mt-0.5 h-4 w-4 shrink-0 rounded-[3px] bg-[#ff8a1a]" />Outstanding – {cur} {short(due)} ({share(due)}%)</li></ul></div></Panel>
        <Panel className="md:max-lg:col-span-2" icon={HandCoins} title="Cash Flow" right={<select aria-label="Quarter shown" className={pick} value={quarter} onChange={(e) => setQuarter(Number(e.target.value))}><option value={0}>This Quarter</option><option value={1}>Last Quarter</option></select>}><div className="mt-1.5 text-right text-[13px] text-ink-3">Money in less money out</div><AreaLine data={flow} /></Panel>
      </div>}

      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
        <button className="btn btn-primary !min-h-[46px] !text-[14.5px] 2xl:!text-[16px]" onClick={() => setTab("inv")}><FileText className="h-5 w-5" /> New Invoice</button>
        <button className={big} onClick={() => setPay({})}><Wallet className="h-5 w-5" /> Record Payment</button>
        <button className={big} onClick={() => setExp(newExp())}><Receipt className="h-5 w-5" /> Add Expense</button>
        <button className={big} onClick={() => setState({ kind: "customer", name: "" })}><Users className="h-5 w-5" /> Customer Statement</button>
        <button className={big} onClick={() => setState({ kind: "supplier", name: "" })}><Truck className="h-5 w-5" /> Supplier Statement</button>
        <button className={big} onClick={report}><Bars className="h-5 w-5" /> Generate Report</button>
      </div>

      {view === "over" ? <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_366px]">
        <section className="fit-t min-w-0 overflow-hidden rounded-xl bg-white ring-1 ring-line"><div className="flex items-center justify-between px-3 py-2.5"><h2 className="flex items-center gap-2 text-[16px] font-bold 2xl:text-[19px]"><Doc className="h-6 w-6" /> Recent Invoices</h2><button className="flex items-center gap-1 text-[14px] font-semibold hover:text-[#1d4fc4]" onClick={() => setTab("inv")}>View All Invoices <ArrowRight className="h-4 w-4" /></button></div>{invTable(invs.slice(0, 5))}</section>
        <Panel icon={Pie} title="Expense Summary"><div className="mt-3 flex items-center gap-3"><Donut size={150} top={[cur, short(catTotal)]} bottom="Total Expenses" parts={cats} />{legend(cats.map((c) => ({ ...c, note: `${catTotal ? Math.round((c.value / catTotal) * 100) : 0}%` })))}</div></Panel>
      </div> : view === "rep" ? <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 overflow-hidden rounded-xl bg-white ring-1 ring-line"><div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"><h2 className="text-[17px] font-bold">{fyMonth() ? `${fy}/${String(fy + 1).slice(2)}` : fy} by month</h2><span className="flex gap-2"><button className="btn btn-out btn-sm" onClick={() => saveCSV("vbrand-report", [["Month", "Sales", "VAT", "Expenses", "Net Profit", "Money Received", "Money Paid Out"], ...yearRows.map((m) => [m.label, m.a, m.vat, m.b, m.net, m.in, m.out])])}><Download className="h-4 w-4" /> Export</button><button className="btn btn-primary btn-sm" onClick={report}><FileText className="h-4 w-4" /> PDF</button></span></div>
          <NavyTable flat min={680} head={["Month", `Sales (${cur})`, `VAT (${cur})`, `Expenses (${cur})`, `Net Profit (${cur})`, `Received (${cur})`]}>{yearRows.map((m) => <tr key={m.label}><td className={`${TD} font-bold`}>{m.label}</td>{[m.a, m.vat, m.b, m.net, m.in].map((x, i) => <td key={i} className={`${TD} border-l text-right tabular ${i === 3 ? `font-bold ${x < 0 ? "text-[#c30d18]" : ""}` : ""}`}>{num(Math.round(x))}</td>)}</tr>)}</NavyTable></section>
        <div className="space-y-2.5"><Panel icon={Pie} title="Expense Summary"><div className="mt-3">{legend(cats.map((c) => ({ ...c, note: money(c.value, cur) })))}</div></Panel><button className={`${big} w-full`} onClick={() => router.push("/admin/business")}><Bars className="h-5 w-5" /> All reports</button></div>
      </div> : <section className="fit-t overflow-hidden rounded-xl bg-white ring-1 ring-line">
        {view === "coa" && coa}
        {view === "exp" && expTable(L.exp, "No expenses yet. Add the first one with Add Expense.")}
        {view === "ap" && expTable(L.ap, "Nothing is owed to suppliers.")}
        {view === "pay" && <><NavyTable flat min={760} loading={!pays && !failed} head={["#", "Date", "Customer", "Order Ref.", `Amount (${cur})`, "Paid By", "Reference", "Status"]} empty={pays && !L.pay.length ? (t ? "Nothing found." : "No payments yet. M-Pesa payments appear here on their own.") : failed && !pays ? <button className="font-semibold text-[#1d4fc4]" onClick={load}>Couldn&apos;t load this. Try again</button> : undefined}>{cut(L.pay).map((p, i) => { const o = by(p.order_id); return <tr key={p.id} className="hover:bg-mist/50"><td className={`${TD} text-center`}>{i + 1}</td><td className={`${TD} border-l`}>{shortDate(p.created_at)}</td><td className={`${TD} border-l font-semibold`}>{o ? who(o) : p.payer_name || p.phone || "—"}</td><td className={`${TD} border-l`}>{o ? <button className="font-semibold text-[#1238c4] hover:underline" onClick={() => setOpen(o.id)}>{o.order_no}</button> : "Not matched"}</td><td className={`${TD} border-l text-right font-bold tabular`}>{num(p.amount)}</td><td className={`${TD} border-l`}>{METHOD[p.method] || p.method}</td><td className={`${TD} border-l`}>{p.receipt || "—"}</td><td className={`${TD} border-l text-center`}>{{ success: "Received", pending: "Waiting", unmatched: "Not matched", cancelled: "Cancelled" }[p.status] || "Failed"}</td></tr>; })}</NavyTable>{pager(L.pay.length, "payments")}</>}
        {view === "ar" && <><NavyTable flat min={760} loading={!orders} head={["#", "Customer", "Invoices", `Invoiced (${cur})`, `Paid (${cur})`, `Balance (${cur})`, `Overdue (${cur})`, "Actions"]} empty={orders && !L.ar.length ? (t ? "Nothing found." : "No customer owes anything.") : undefined}>{cut(L.ar).map((x, i) => <tr key={x.name} className="hover:bg-mist/50"><td className={`${TD} text-center`}>{i + 1}</td><td className={`${TD} border-l font-semibold`}>{x.name}</td><td className={`${TD} border-l text-center tabular`}>{x.n}</td><td className={`${TD} border-l text-right tabular`}>{num(x.total)}</td><td className={`${TD} border-l text-right tabular`}>{num(x.paid)}</td><td className={`${TD} border-l text-right font-bold tabular`}>{num(x.total - x.paid)}</td><td className={`${TD} border-l text-right tabular ${x.late ? "font-semibold text-[#c30d18]" : ""}`}>{num(x.late)}</td><td className={`${TD} border-l`}><span className="flex justify-center gap-1"><Act icon={FileText} label={`Statement for ${x.name}`} onClick={() => statement("customer", x.name)} />{waLink(x.phone) && <Act icon={MessageCircle} tone="ok" label={`Remind ${x.name} on WhatsApp`} href={waLink(x.phone, `Hello, a reminder that your balance with VBrand is ${money(x.total - x.paid, cur)}. Thank you.`)!} />}</span></td></tr>)}</NavyTable>{pager(L.ar.length, "customers")}</>}
      </section>}
      </>}

      <RecordPayment open={!!pay} order={pay?.id} onClose={() => setPay(null)} onDone={() => { setPay(null); load(); setPaidAt(Date.now()); }} />
      <OrderDrawer orderId={open} onClose={() => { setOpen(null); load(); setPaidAt(Date.now()); }} />
      <Sheet open={!!state} onClose={() => setState(null)} title={state?.kind === "supplier" ? "Supplier statement" : "Customer statement"}>
        {state && <form className="grid gap-4 p-5" onSubmit={(e) => { e.preventDefault(); statement(state.kind, state.name); }}><Field label={state.kind === "supplier" ? "Supplier" : "Customer"}><select className="input" value={state.name} onChange={(e) => setState({ ...state, name: e.target.value })}><option value="">{(state.kind === "supplier" ? suppliers : customers).length ? "Choose" : state.kind === "supplier" ? "No suppliers yet" : "No invoices yet"}</option>{(state.kind === "supplier" ? suppliers : customers).map((x) => <option key={x}>{x}</option>)}</select></Field><button className="btn btn-primary btn-lg"><Download className="h-5 w-5" /> Download PDF</button></form>}
      </Sheet>
      <Sheet open={!!exp} onClose={() => setExp(null)} side="right" title={exp?.id ? "Edit expense" : "Add expense"}>
        {exp && <form onSubmit={saveExp} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label={`Amount (${cur})`}><input className="input" inputMode="decimal" value={exp.amount} onChange={(e) => setExp({ ...exp, amount: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
          <Field label="Date"><input className="input" type="date" value={exp.spent_on} onChange={(e) => setExp({ ...exp, spent_on: e.target.value })} /></Field>
          <Field label="Category"><select className="input" value={exp.category} onChange={(e) => setExp({ ...exp, category: e.target.value })}>{CATS.map((c) => <option key={c[0]}>{c[0]}</option>)}</select></Field>
          <Field label="Supplier"><input className="input" list="ac-sup" value={exp.supplier} onChange={(e) => setExp({ ...exp, supplier: e.target.value })} /><datalist id="ac-sup">{suppliers.map((x) => <option key={x} value={x} />)}</datalist></Field>
          <Field label="Details" className="sm:col-span-2"><input className="input" value={exp.description} onChange={(e) => setExp({ ...exp, description: e.target.value })} placeholder="e.g. LDPE film, 500 kg" /></Field>
          <Field label="Reference"><input className="input" value={exp.reference} onChange={(e) => setExp({ ...exp, reference: e.target.value })} /></Field>
          <label className="flex items-center gap-2.5 self-end pb-3 text-[15px]"><input type="checkbox" className="h-5 w-5 accent-[#fda100]" checked={exp.settled} onChange={(e) => setExp({ ...exp, settled: e.target.checked, paid: "" })} /> Paid in full</label>
          {!exp.settled && <><Field label={`Paid so far (${cur})`}><input className="input" inputMode="decimal" value={exp.paid} onChange={(e) => setExp({ ...exp, paid: e.target.value.replace(/[^\d.]/g, "") })} /></Field><Field label="Balance due on"><input className="input" type="date" value={exp.due_date} onChange={(e) => setExp({ ...exp, due_date: e.target.value })} /></Field></>}
          <button className="btn btn-primary btn-lg sm:col-span-2" disabled={busy}>{busy && <Spinner />} {exp.id ? "Save" : "Add expense"}</button>
        </form>}
      </Sheet>
    </div>
  );
}
