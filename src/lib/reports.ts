import { num } from "./format";
import { useApp } from "./store";
import { useAdmin } from "./adminStore";
import { catList } from "./categories";
import { dayOf, daysLeft, dueOf, invNo, isInvoiced, isoDay, isOrder, itemsOf, owing, poNo, quoteState, shortDate, type ProductInfo } from "./ops";
import { regionOf, REGIONS } from "./routes";
import type { Order, OrderStatus, Product } from "./types";

/* Stock categories, from the client's Inventory picture. The ones with a colour are on his chart. */
export const STOCK_CATS: { name: string; code: string; chip: string; color?: string; img?: string }[] = [
  { name: "Raw Materials", code: "RM", chip: "bg-[#a9cbff] text-[#0b1d45]", color: "#1370f5", img: "/media/admin/cat-films.webp" },
  { name: "Printed Rolls", code: "PR", chip: "bg-[#ffd795] text-[#3d2a00]", color: "#ff8a1a", img: "/media/admin/cat-rolls.webp" },
  { name: "Polybags & Sacks", code: "PB", chip: "bg-[#bdf3bd] text-[#0b3d17]", color: "#159a2c", img: "/media/admin/cat-bags.webp" },
  { name: "Boxes & Die-Cut", code: "BX", chip: "bg-[#dcc2fb] text-[#3b1470]", color: "#7a35e8", img: "/media/admin/cat-boxes.webp" },
  { name: "Labels & Stickers", code: "LB", chip: "bg-[#ffe88f] text-[#4a3600]", color: "#ffc21a", img: "/media/admin/cat-labels.webp" },
  { name: "Pouches", code: "CP", chip: "bg-[#dcc2fb] text-[#3b1470]", img: "/media/admin/cat-pouches.webp" },
  { name: "Others", code: "OT", chip: "bg-[#e2e7f2] text-[#26324f]", color: "#a3a9b8" },
];
/** Where an item is counted on the chart: anything without its own colour goes under Others. */
export const stockCat = (c: string) => (STOCK_CATS.some((x) => x.name === c && x.color) ? c : "Others");
export type StockItem = { id: string; name: string; sku: string | null; category: string; unit: string; quantity: number; reserved: number; reorder_at: number; unit_cost: number; location: string | null; image_url: string | null; notes: string | null; updated_at: string };
export type StockLog = { id: number; stock_id: string | null; name: string; unit: string | null; change: number; kind: "opening" | "in" | "out" | "adjust" | "transfer"; note: string | null; location: string | null; unit_cost: number | null; created_at: string };

export const SALES_CATS = [
  { label: "Polybags & Sacks", color: "#1370f5", shelves: ["Polybags & Sacks"] }, { label: "Printed Rolls", color: "#ff8a1a", shelves: ["Printed Rolls"] },
  { label: "Laminates & Pouches", color: "#159a2c", shelves: ["Films & Laminates", "Pouches"] }, { label: "Boxes (Die-Cut)", color: "#8a24b5", shelves: ["Boxes (Die-Cut)"] },
  { label: "Labels & Stickers", color: "#ffc21a", shelves: ["Labels & Stickers", "Tags & Labels"] }, { label: "Others", color: "#a3a9b8", shelves: [] as string[] },
];

export type Spent = { spent_on: string; category: string; amount: number; paid: number };
export type Books = {
  orders: Order[]; products: Product[] | null; info: Record<string, ProductInfo>; /** Where each order is made. Empty for people who may not see it. */ factories: Record<string, string>;
  exps: Spent[]; pays: { amount: number; created_at: string }[]; stock: StockItem[]; log: StockLog[]; drivers: Record<string, string>;
  /** When each order was ready, sent and delivered, from its own history. */
  ready: Record<string, string>; sent: Record<string, string>; came: Record<string, string>;
};
/** `to` is the last day, included. */
export type Span = { from: Date; to: Date };
export const after = (d: Date, n = 1) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const inSpan = (d: string | Date, s: Span) => { const x = new Date(d); return x >= s.from && x < after(s.to); };
const sum = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0);
export const custOf = (o: Order) => o.business_name || o.customer_name || "Customer";
const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** The first month of the financial year (0 = January), and the year a date belongs to. */
export const fyMonth = () => (Number(useApp.getState().settings.fy_start) || 1) - 1;
export const fyOf = (d: Date) => d.getFullYear() - (d.getMonth() < fyMonth() ? 1 : 0);
export const PRESETS = ["This Month", "Last Month", "This Quarter", "Last Quarter", "This Year", "Last Year"] as const;
export function preset(p: (typeof PRESETS)[number], now = new Date()): Span {
  const y = now.getFullYear(), m = now.getMonth(), q = Math.floor(m / 3) * 3, f = fyMonth(), fy = fyOf(now), M = (a: number, n: number) => ({ from: new Date(y, a, 1), to: new Date(y, a + n, 0) });
  return { "This Month": M(m, 1), "Last Month": M(m - 1, 1), "This Quarter": M(q, 3), "Last Quarter": M(q - 3, 3), "This Year": { from: new Date(fy, f, 1), to: new Date(fy, f + 12, 0) }, "Last Year": { from: new Date(fy - 1, f, 1), to: new Date(fy, f, 0) } }[p];
}
/** The same length of time just before, for the green and red arrows. */
export function before(s: Span): Span {
  const months = (s.to.getFullYear() - s.from.getFullYear()) * 12 + s.to.getMonth() - s.from.getMonth() + 1;
  if (s.from.getDate() === 1 && after(s.to).getDate() === 1) return { from: new Date(s.from.getFullYear(), s.from.getMonth() - months, 1), to: after(s.from, -1) };
  const n = Math.round((day(s.to) - day(s.from)) / 864e5) + 1; return { from: after(s.from, -n), to: after(s.from, -1) };
}
export const spanText = (s: Span) => [s.from, s.to].map((d) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })).join(" – ");
/** "Dec 2026", "Nov – Dec 2026", "Q4 2026" or the two dates. */
export function periodText(s: Span) {
  const mon = (d: Date) => d.toLocaleDateString("en-GB", { month: "short" }), y = s.from.getFullYear(), a = s.from.getMonth(), b = s.to.getMonth();
  if (y !== s.to.getFullYear() || s.from.getDate() !== 1 || after(s.to).getDate() !== 1) return spanText(s);
  if (a === b) return `${mon(s.from)} ${y}`;
  if (a === 0 && b === 11) return String(y);
  return a % 3 === 0 && b === a + 2 ? `Q${a / 3 + 1} ${y}` : `${mon(s.from)} – ${mon(s.to)} ${y}`;
}

const FINISHED: OrderStatus[] = ["ready", "dispatched", "delivered", "completed"], ARRIVED: OrderStatus[] = ["delivered", "completed"];
/** A built-in category keeps its usual group. One that was renamed or added goes by its own name. */
const groupOf = (name: string) => { const c = catList(useAdmin.getState().cats).find((x) => x.name === name); return c && c.kind !== c.name ? c.name : SALES_CATS.find((x) => x.shelves.includes(name))?.label || "Others"; };
export const catOf = (b: Books, id: string | null) => { const s = (id && b.info[id]?.shelf) || ""; return s ? groupOf(s) : "Others"; };
const MORE = ["#0aa5a5", "#e0407b", "#6b4de6", "#8a6a00", "#3f7d20"];
/** The groups sales are counted in, with a colour each. */
export function salesCats(): { label: string; color: string }[] {
  const now = [...new Set(catList(useAdmin.getState().cats).map((c) => groupOf(c.name)))].filter((l) => l !== "Others"), known = SALES_CATS.filter((c) => now.includes(c.label)), extra = now.filter((l) => !known.some((c) => c.label === l));
  return [...known, ...extra.map((label, i) => ({ label, color: MORE[i % MORE.length] })), SALES_CATS[SALES_CATS.length - 1]].map(({ label, color }) => ({ label, color }));
}
/** The chart has room for six: the smallest go under Others. */
const topSix = (l: { label: string; color: string; value: number }[]) => { if (l.length <= 6) return l; const rest = l[l.length - 1], keep = new Set([...l.slice(0, -1)].sort((a, b) => b.value - a.value).slice(0, 5)); return [...l.slice(0, -1).filter((c) => keep.has(c)), { ...rest, value: rest.value + sum(l.slice(0, -1).filter((c) => !keep.has(c)), (c) => c.value) }]; };
/** Each product on an order with its fair share of the order total, VAT included, so the parts add up to the whole. */
const lines = (o: Order) => { const l = itemsOf(o), t = sum(l, (i) => Number(i.total)); return l.map((i) => ({ i, share: t ? (Number(i.total) / t) * Number(o.total) : Number(o.total) / l.length })); };
export const sold = (b: Books, s: Span) => b.orders.filter((o) => isInvoiced(o) && inSpan(o.created_at, s));
export const jobsOf = (b: Books) => b.orders.filter((o) => o.kind === "print" && o.status !== "cancelled" && isOrder(o) && ["accepted", "converted"].includes(quoteState(o))).map((o) => { const done = FINISHED.includes(o.status); return { o, done, due: dueOf(o, b.products).date, end: done ? new Date(b.ready[o.id] || o.updated_at || o.created_at) : null, qty: sum(itemsOf(o), (i) => Number(i.quantity)) }; });
export function dropsOf(b: Books) {
  return b.orders.filter((o) => o.kind === "print" && isOrder(o) && (o.status === "cancelled" ? !!b.sent[o.id] : ["ready", "dispatched", ...ARRIVED].includes(o.status) || !!o.delivery_date)).map((o) => {
    const due = o.delivery_date ? dayOf(o.delivery_date) : dueOf(o, b.products).date, end = ARRIVED.includes(o.status) ? new Date(b.came[o.id] || o.updated_at || o.created_at) : null;
    return { o, due, end, failed: o.status === "cancelled", ok: !!end && day(end) <= day(due), region: o.delivery_method === "pickup" ? "Nairobi" : regionOf(o.delivery_location) };
  });
}
type Drop = ReturnType<typeof dropsOf>[number];
const when = (d: Drop, b: Books) => (d.failed ? b.sent[d.o.id] : d.end || d.due);

/** The figures at the top of the Reports page for one period. */
export function figures(b: Books, s: Span) {
  const inv = sold(b, s), sales = sum(inv, (o) => Number(o.total)), direct = sum(b.exps.filter((e) => inSpan(dayOf(e.spent_on), s) && ["Raw Materials", "Production", "Labour"].includes(e.category)), (e) => e.amount);
  const drops = dropsOf(b).filter((d) => (d.end || d.failed) && inSpan(when(d, b), s));
  return {
    sales, orders: b.orders.filter((o) => o.status !== "cancelled" && isOrder(o) && inSpan(o.created_at, s)).length, jobs: jobsOf(b).filter((j) => inSpan(j.o.created_at, s)).length,
    drops: drops.filter((d) => d.end).length, gross: sum(inv, (o) => Number(o.total) - Number(o.vat || 0)) - direct,
    onTime: drops.filter((d) => d.ok).length, late: drops.filter((d) => d.end && !d.ok).length, failed: drops.filter((d) => d.failed).length,
    cats: topSix(salesCats().map((c) => ({ ...c, value: sum(inv.flatMap(lines).filter((l) => catOf(b, l.i.product_id) === c.label), (l) => l.share) }))),
  };
}
export const monthsTo = (to: Date, n = 6): (Span & { label: string })[] => Array.from({ length: n }, (_, i) => { const f = new Date(to.getFullYear(), to.getMonth() - (n - 1 - i), 1); return { from: f, to: new Date(f.getFullYear(), f.getMonth() + 1, 0), label: f.toLocaleDateString("en-GB", { month: "short" }) }; });

/* ---------- the reports themselves ---------- */
export type RType = "sales" | "production" | "inventory" | "delivery" | "financial" | "customer";
export const REPORT: Record<RType, { label: string; name: string; groups: string[] }> = {
  sales: { label: "Sales Report", name: "Sales Report", groups: ["Product Category", "Product", "Customer", "Month"] },
  production: { label: "Production Report", name: "Production Performance", groups: ["Product Category", "Factory", "Month", "Production Order"] },
  inventory: { label: "Inventory Report", name: "Inventory Valuation", groups: ["Stock Category", "Location", "Stock Item"] },
  delivery: { label: "Delivery Report", name: "Delivery Performance", groups: ["Region", "Driver", "Month", "Delivery"] },
  financial: { label: "Financial Report", name: "Profit & Loss Statement", groups: ["Month", "Expense Category"] },
  customer: { label: "Customer Report", name: "Customer Sales", groups: ["Customer", "Invoice"] },
};
export type Sheet = { lines: string[]; head: string[]; rows: (string | number)[][]; totals: [string, number][]; /** Columns that are counts, not money. */ counts: number[] };
export const reportName = (t: RType, s: Span) => (t === "sales" && s.from.getDate() === 1 && s.from.getMonth() === s.to.getMonth() && after(s.to).getDate() === 1 ? "Monthly Sales Report" : REPORT[t].name);

function bucket<T>(l: T[], key: (x: T) => string, order?: string[]) {
  const m = new Map<string, T[]>(); (order || []).forEach((k) => m.set(k, []));
  for (const x of l) { const k = key(x); m.set(k, [...(m.get(k) || []), x]); }
  return [...m.entries()];
}
const monthKey = (d: string | Date) => new Date(d).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
const monthsIn = (s: Span) => { const out: string[] = [], last = new Date(Math.min(s.to.getTime(), Date.now())); for (let d = new Date(s.from.getFullYear(), s.from.getMonth(), 1); d <= last && out.length < 60; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) out.push(monthKey(d)); return out; };

/** `only` narrows it to one customer, or to one stock category. */
export function buildReport(b: Books, type: RType, s: Span, group: string, only: string, cur: string): Sheet {
  const top = [periodText(s) === spanText(s) ? spanText(s) : `${periodText(s)} (${spanText(s)})`, `By ${group.toLowerCase()}${only ? ` - ${only}` : ""}`], mine = (o: Order) => !only || custOf(o) === only, big = (r: (string | number)[][], c: number) => (group === "Month" ? r : r.sort((x, y) => Number(y[c]) - Number(x[c]))), months = group === "Month" ? monthsIn(s) : undefined;
  if (type === "sales") {
    const l = sold(b, s).filter(mine), all = l.flatMap((o) => lines(o).map((x) => ({ ...x, o, paid: Number(o.total) ? Math.min(1, Number(o.amount_paid) / Number(o.total)) * x.share : 0 })));
    const key = (x: (typeof all)[number]) => (group === "Product" ? x.i.name : group === "Customer" ? custOf(x.o) : group === "Month" ? monthKey(x.o.created_at) : catOf(b, x.i.product_id));
    const rows = bucket(all, key, months || (group === "Product Category" ? salesCats().map((c) => c.label) : undefined)).map(([k, x]) => { const t = sum(x, (y) => y.share), p = sum(x, (y) => y.paid); return [k, new Set(x.map((y) => y.o.id)).size, sum(x, (y) => Number(y.i.quantity)), t, p, Math.max(0, t - p)]; });
    return { lines: top, head: [group, "Orders", "Pieces", `Sales (${cur})`, `Paid (${cur})`, `Balance (${cur})`], rows: big(rows, 3), totals: [["Total sales", sum(l, (o) => Number(o.total))], ["Paid", sum(l, (o) => Math.min(Number(o.total), Number(o.amount_paid)))], ["Balance", sum(l, owing)]], counts: [1, 2] };
  }
  if (type === "production") {
    const l = jobsOf(b).filter((j) => mine(j.o) && (inSpan(j.due, s) || (j.end && inSpan(j.end, s)))), head = [group, "Orders", "Planned pcs", "Made pcs", "Delayed"], late = (j: (typeof l)[number]) => (j.end ? day(j.end) > day(j.due) : daysLeft(j.due) < 0), made = (x: typeof l) => sum(x.filter((j) => j.end && inSpan(j.end, s)), (j) => j.qty), plan = (x: typeof l) => sum(x.filter((j) => inSpan(j.due, s)), (j) => j.qty);
    if (group === "Production Order") return { lines: top, head: ["Production order", "Customer", "Due", "Finished", "Pieces", "Status"], rows: l.map((j) => [poNo(j.o), custOf(j.o), shortDate(j.due), j.end ? shortDate(j.end) : "-", j.qty, j.end ? (late(j) ? "Finished late" : "Finished") : late(j) ? "Delayed" : "In progress"]), totals: [], counts: [4] };
    if (group === "Month") return { lines: top, head, rows: monthsIn(s).map((m) => { const d = l.filter((j) => monthKey(j.due) === m), e = l.filter((j) => j.end && monthKey(j.end) === m); return [m, new Set([...d, ...e]).size, sum(d.filter((j) => inSpan(j.due, s)), (j) => j.qty), sum(e.filter((j) => inSpan(j.end!, s)), (j) => j.qty), d.filter(late).length]; }), totals: [], counts: [1, 2, 3, 4] };
    const key = (j: (typeof l)[number]) => (group === "Factory" ? b.factories[j.o.id] || (j.o.product_id && b.info[j.o.product_id]?.production_point) || "Not chosen" : catOf(b, j.o.product_id));
    return { lines: top, head, rows: bucket(l, key, group === "Product Category" ? salesCats().map((c) => c.label) : undefined).map(([k, x]) => [k, x.length, plan(x), made(x), x.filter(late).length]), totals: [], counts: [1, 2, 3, 4] };
  }
  if (type === "inventory") {
    const l = b.stock.filter((i) => !only || i.category === only), worth = (i: StockItem) => i.quantity * i.unit_cost, free = (i: StockItem) => i.quantity - i.reserved, moved = (i: StockItem, k: "in" | "out") => sum(b.log.filter((x) => x.stock_id === i.id && x.kind === k && inSpan(x.created_at, s)), (x) => Math.abs(x.change)), note = `Stock as it stands on ${shortDate(new Date())}`, totals: [string, number][] = [["Stock value", sum(l, worth)]];
    if (group === "Stock Item") return { lines: [...top, note], head: ["Item", "Location", "In", "Out", "In stock", `Value (${cur})`], rows: l.map((i) => [[i.sku, i.name].filter(Boolean).join(" "), i.location || "-", moved(i, "in"), moved(i, "out"), `${num(i.quantity)} ${i.unit}`, worth(i)]), totals, counts: [2, 3] };
    return { lines: [...top, note], head: [group, "Items", "Low", "Out of stock", `Value (${cur})`], rows: bucket(l, (i) => (group === "Location" ? i.location || "Not set" : i.category), group === "Location" || only ? undefined : STOCK_CATS.map((c) => c.name)).map(([k, x]) => [k, x.length, x.filter((i) => free(i) > 0 && i.reorder_at > 0 && free(i) <= i.reorder_at).length, x.filter((i) => free(i) <= 0).length, sum(x, worth)]), totals, counts: [1, 2, 3] };
  }
  if (type === "delivery") {
    const l = dropsOf(b).filter((d) => mine(d.o) && inSpan(when(d, b), s));
    if (group === "Delivery") return { lines: top, head: ["Order", "Customer", "Region", "Due", "Delivered", "Result"], rows: l.map((d) => [d.o.order_no, custOf(d.o), d.region, shortDate(d.due), d.end ? shortDate(d.end) : "-", d.failed ? "Failed" : d.end ? (d.ok ? "On time" : "Late") : "Not delivered yet"]), totals: [], counts: [] };
    const key = (d: Drop) => (group === "Driver" ? (d.o.driver_id && b.drivers[d.o.driver_id]) || "No driver" : group === "Month" ? monthKey(when(d, b)) : d.region);
    return { lines: top, head: [group, "Deliveries", "Delivered", "On time", "Late", "Failed", "On time %"], rows: bucket(l, key, months || (group === "Region" ? [...REGIONS] : undefined)).map(([k, x]) => { const e = x.filter((d) => d.end), ok = e.filter((d) => d.ok).length, bad = x.filter((d) => d.failed).length; return [k, x.length, e.length, ok, e.length - ok, bad, e.length + bad ? `${Math.round((ok / (e.length + bad)) * 100)}%` : "-"]; }), totals: [], counts: [1, 2, 3, 4, 5] };
  }
  if (type === "financial") {
    const inv = sold(b, s), ex = b.exps.filter((e) => inSpan(dayOf(e.spent_on), s)), S = sum(inv, (o) => Number(o.total)), V = sum(inv, (o) => Number(o.vat || 0)), E = sum(ex, (e) => e.amount), R = Number(useApp.getState().settings.tot_rate || 0), X = Math.round((S - V) * R) / 100, totals: [string, number][] = [["Total sales", S], ["VAT", V], ["Total expenses", E], ["Net profit", S - V - E], ...(R ? [[`Turnover tax (${R}%)`, X], ["Profit after turnover tax", S - V - E - X]] as [string, number][] : [])];
    if (group === "Expense Category") return { lines: top, head: [group, "Entries", `Amount (${cur})`, `Paid (${cur})`, `Owed (${cur})`], rows: big(bucket(ex, (e) => e.category).map(([k, x]) => [k, x.length, sum(x, (e) => e.amount), sum(x, (e) => e.paid), sum(x, (e) => e.amount - e.paid)]), 2), totals, counts: [1] };
    return { lines: top, head: ["Month", "Sales", "VAT", "Expenses", "Net profit", "Received"], rows: monthsIn(s).map((m) => { const o = inv.filter((x) => monthKey(x.created_at) === m), a = sum(o, (x) => Number(x.total)), v = sum(o, (x) => Number(x.vat || 0)), e = sum(ex.filter((x) => monthKey(dayOf(x.spent_on)) === m), (x) => x.amount); return [m, a, v, e, a - v - e, sum(b.pays.filter((p) => inSpan(p.created_at, s) && monthKey(p.created_at) === m), (p) => Number(p.amount))]; }), totals, counts: [] };
  }
  const l = sold(b, s).filter(mine), totals: [string, number][] = [["Total sales", sum(l, (o) => Number(o.total))], ["Balance", sum(l, owing)]];
  if (group === "Invoice") return { lines: top, head: ["Invoice", "Customer", "Date", `Total (${cur})`, `Paid (${cur})`, `Balance (${cur})`], rows: l.map((o) => [invNo(o), custOf(o), shortDate(o.created_at), Number(o.total), Number(o.amount_paid), owing(o)]), totals, counts: [] };
  return { lines: top, head: ["Customer", "Orders", `Sales (${cur})`, `Paid (${cur})`, `Balance (${cur})`, "Last order"], rows: big(bucket(l, custOf).map(([k, x]) => [k, x.length, sum(x, (o) => Number(o.total)), sum(x, (o) => Number(o.amount_paid)), sum(x, owing), shortDate(x.map((o) => o.created_at).sort().pop()!)]), 2), totals, counts: [1] };
}
export const spanDays = (s: Span) => ({ date_from: isoDay(s.from), date_to: isoDay(s.to) });
