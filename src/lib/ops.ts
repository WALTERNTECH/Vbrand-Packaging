import type { LucideIcon } from "lucide-react";
import { Check, CircleCheck, CirclePlus, Hourglass, Package, Settings, Truck, X } from "lucide-react";
import { STATUS_LABEL } from "./format";
import { useApp } from "./store";
import type { Order, OrderEvent, OrderItem, OrderStatus, Product } from "./types";

/* How the admin talks about an order, in the client's own words (his designs, 26 Dec 2026). */

/** Staff-only details of a product. Kept apart from vb_products, which the public can read. */
export type ProductInfo = { product_id: string; sku: string | null; shelf: string | null; spec: string | null; stock: number | null; stock_unit: string | null; low_at: number | null; production_point: string | null; promo: boolean; /** The named 3D shape in vb_shapes. */ shape_id?: string | null };

export const SHELVES = [
  { name: "Films & Laminates", img: "/media/admin/cat-films.webp", chip: "bg-[#cfe0ff] text-[#0b2f86]" },
  { name: "Printed Rolls", img: "/media/admin/cat-rolls.webp", chip: "bg-[#ffe59a] text-[#5c4300]" },
  { name: "Polybags & Sacks", img: "/media/admin/cat-bags.webp", chip: "bg-[#cfe0ff] text-[#0b2f86]" },
  { name: "Pouches", img: "/media/admin/cat-pouches.webp", chip: "bg-[#e6d4fb] text-[#4c1d95]" },
  { name: "Boxes (Die-Cut)", img: "/media/admin/cat-boxes.webp", chip: "bg-[#ffd9bd] text-[#7a3410]" },
  { name: "Labels & Stickers", img: "/media/admin/cat-labels.webp", chip: "bg-[#cfe0ff] text-[#0b2f86]" },
  { name: "Tags & Labels", img: "/media/admin/cat-tags.webp", chip: "bg-[#ffe59a] text-[#5c4300]" },
  { name: "3D Prints", img: "/media/admin/cat-prints3d.webp", chip: "bg-[#d2f4d6] text-[#14532d]" },
];
/** Factories, from the client's Manufacturing picture. */
export const PLANTS = ["Nairobi Factory (Flexo Plant)", "Nairobi Factory (Digital Plant)", "Thika Factory (Lamination Plant)", "Nairobi Factory (Converting Plant)", "Limuru Factory (Sack Plant)"];
export const POINTS = ["Nairobi – Flexo", "Nairobi – Die-Cut", "Nairobi – Digital", "Nairobi – Lamination", "Nairobi – Labels"];

export type StageKey = "new" | "production" | "packaging" | "ready" | "out" | "done" | "cancelled";
export const STAGE: Record<StageKey, { label: string; icon: LucideIcon; chip: string; ic: string }> = {
  new: { label: "New Order", icon: CirclePlus, chip: "bg-[#fff0c2] text-[#6b4a00]", ic: "text-[#d98a00]" },
  production: { label: "In Production", icon: Settings, chip: "bg-[#c9f2cc] text-[#0b3d17]", ic: "text-[#15892b]" },
  packaging: { label: "Packaging", icon: Package, chip: "bg-[#ffe2ab] text-[#5c3b00]", ic: "text-[#f08a00]" },
  ready: { label: "Ready for Delivery", icon: CircleCheck, chip: "bg-[#d9e5ff] text-[#0b1d45]", ic: "text-[#1d4fc4]" },
  out: { label: "Out for Delivery", icon: Truck, chip: "bg-[#d9e5ff] text-[#0b1d45]", ic: "text-[#1560e0]" },
  done: { label: "Completed", icon: Check, chip: "bg-[#c9f2cc] text-[#0b3d17]", ic: "text-[#15892b]" },
  cancelled: { label: "Cancelled", icon: X, chip: "bg-[#ffdadd] text-[#8a1020]", ic: "text-[#e4283c]" },
};
const OF: Record<OrderStatus, StageKey> = { received: "new", artwork_review: "new", designing: "new", approved: "production", plate_making: "production", printing: "production", converting: "production", packing: "packaging", ready: "ready", dispatched: "out", delivered: "done", completed: "done", cancelled: "cancelled" };
export const stageOf = (o: Pick<Order, "status">) => OF[o.status];
const PCT: Record<OrderStatus, number> = { received: 10, artwork_review: 20, designing: 20, approved: 30, plate_making: 40, printing: 55, converting: 70, packing: 80, ready: 100, dispatched: 100, delivered: 100, completed: 100, cancelled: 0 };
export const progressOf = (o: Pick<Order, "status">) => PCT[o.status];
export const isOpen = (o: Order) => !["done", "cancelled"].includes(stageOf(o));

const DAY = 864e5;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
/** The date staff set, or the product's own lead time counted in working days from the order date. */
export function dueOf(o: Order, products?: Product[] | null): { date: Date; set: boolean } {
  if (o.due_date) { const [y, m, d] = o.due_date.split("-").map(Number); return { date: new Date(y, m - 1, d), set: true }; }
  const lead = products?.find((p) => p.id === o.product_id)?.lead_time?.match(/\d+/g)?.map(Number) || [];
  let left = lead.length ? Math.max(...lead) : 10;
  const date = midnight(new Date(o.created_at));
  while (left > 0) { date.setDate(date.getDate() + 1); if (date.getDay() !== 0 && date.getDay() !== 6) left--; }
  return { date, set: false };
}
export const daysLeft = (d: Date) => Math.round((d.getTime() - midnight(new Date()).getTime()) / DAY);
export const isLate = (o: Order, products?: Product[] | null) => isOpen(o) && o.kind === "print" && daysLeft(dueOf(o, products).date) < 0;
export const shortDate = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export function dueText(o: Order, products?: Product[] | null) {
  if (stageOf(o) === "done") return { text: "Delivered", tone: "ok" as const };
  if (stageOf(o) === "cancelled") return { text: "Cancelled", tone: "bad" as const };
  const n = daysLeft(dueOf(o, products).date);
  if (n < 0) return { text: `${-n} day${n === -1 ? "" : "s"} late`, tone: "bad" as const };
  return n === 0 ? { text: "Today", tone: "ok" as const } : { text: `${n} day${n === 1 ? "" : "s"} left`, tone: "blue" as const };
}

/** The five steps on the order panel, with the day each one happened. */
export function stepsOf(o: Order, events: OrderEvent[]) {
  const when = (...s: OrderStatus[]) => events.find((e) => e.status && s.includes(e.status as OrderStatus))?.created_at;
  const at = { new: 0, production: 1, packaging: 2, ready: 3, out: 3, done: 5, cancelled: -1 }[stageOf(o)];
  return [
    { label: "Order Confirmed", date: o.created_at },
    { label: "In Production", date: when("approved", "plate_making", "printing", "converting") },
    { label: "Packaging", date: when("packing") },
    { label: "Dispatch", date: when("dispatched") },
    { label: "Delivered", date: when("delivered", "completed") },
  ].map((s, i) => ({ ...s, state: i < at ? "done" : i === at ? "now" : "todo" }) as { label: string; date?: string; state: "done" | "now" | "todo" });
}

export type StockState = { label: string; chip: string; key: "ok" | "low" | "out" | "making" | "order" | "hidden" };
export function stockState(p: Product, i: ProductInfo | undefined, making: boolean): StockState {
  if (!p.active) return { key: "hidden", label: "Hidden", chip: "bg-[#e6e9f2] text-[#475069]" };
  if (i?.stock != null) {
    if (Number(i.stock) <= 0) return making ? MAKING : { key: "out", label: "Out of Stock", chip: "bg-[#ffdadd] text-[#8a1020]" };
    if (i.low_at != null && Number(i.stock) <= Number(i.low_at)) return { key: "low", label: "Low Stock", chip: "bg-[#ffe2ab] text-[#5c3b00]" };
    return { key: "ok", label: "In Stock", chip: "bg-[#c9f2cc] text-[#0b3d17]" };
  }
  return making ? MAKING : { key: "order", label: "Made to Order", chip: "bg-[#d9e5ff] text-[#0b1d45]" };
}
const MAKING: StockState = { key: "making", label: "In Production", chip: "bg-[#ffe59a] text-[#5c4300]" };

/* ---------- quotations, invoices and production orders ---------- */
const conf = () => useApp.getState().settings;
/** The VAT rate for new documents, from Settings. */
export const vatNow = () => Number(conf().vat_rate ?? 16);
/** The rate an order was charged at, so older documents keep theirs when the setting changes. */
export const vatOf = (o: Order) => { const v = Number(o.vat || 0), net = Number(o.total) - v; return v > 0 && net > 0 ? Math.round((v / net) * 1000) / 10 : vatNow(); };
export const itemsOf = (o: Order): OrderItem[] => (o.items?.length ? o.items : [{ product_id: o.product_id, name: o.product_name || STATUS_LABEL[o.status], size: o.size, material: o.material, quantity: o.quantity, unit_price: Number(o.unit_price), total: Number(o.subtotal || (o.unit_price ? o.total : 0)) }]);
const tail = (o: Order) => o.order_no.replace(/^\D+/, "");
export const qtNo = (o: Order) => o.qt_no || `QT-${tail(o)}`;
export const poNo = (o: Order) => o.po_no || `PO-${tail(o)}`;
export const dnNo = (o: Order) => o.dn_no || `DN-${tail(o)}`;
/** A price sent for approval before the real invoice. It is not a sale yet, so it has its own number. */
export const isProforma = (o: Order) => o.inv_state === "proforma";
export const invNo = (o: Order) => (isProforma(o) ? `PI-${tail(o)}` : o.inv_no || `INV-${tail(o)}`);
export const dayOf = (s: string) => { const [y, m, d] = s.slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const qtDate = (o: Order) => (o.qt_opts?.date ? dayOf(o.qt_opts.date) : new Date(o.created_at));
export type QuoteKey = "draft" | "sent" | "pending" | "accepted" | "converted" | "declined" | "expired";
/** Where a quotation stands. Paying for it, or work starting on it, counts as accepting it. */
export function quoteState(o: Order): QuoteKey {
  if (o.quote_status === "converted" || Number(o.amount_paid) > 0) return "converted";
  if (o.quote_status === "declined" || o.status === "cancelled") return "declined";
  if (o.status !== "received") return "converted";
  if (o.quote_status === "accepted") return "accepted";
  if (o.quote_status === "draft" || !Number(o.unit_price)) return "draft";
  if (o.valid_until && daysLeft(dayOf(o.valid_until)) < 0) return "expired";
  return Date.now() - new Date(o.quote_sent_at || o.created_at).getTime() > 2 * DAY ? "pending" : "sent";
}
/** Print requests that went through a price, not the orders staff entered directly. */
export const isQuote = (o: Order) => o.kind === "print" && !o.inv_opts?.own && (!!o.qt_opts || !(o.quote_status === "converted" && !o.valid_until && !o.quote_sent_at && !o.user_id));
/** A quotation staff are still working on is not an order yet. */
export const isOrder = (o: Order) => !["draft", "sent", "declined"].includes(o.quote_status || "") || Number(o.amount_paid) > 0 || o.status !== "received";
/** Money the customer has agreed to pay. Drafts and proformas are not counted until they are issued or paid. */
export const isInvoiced = (o: Order) => o.status !== "cancelled" && (!o.inv_state || o.inv_state === "issued") && Number(o.total) > 0 && (o.kind !== "print" || ["accepted", "converted"].includes(quoteState(o)));
export const owing = (o: Order) => Math.max(0, Math.round((Number(o.total) - Number(o.amount_paid)) * 100) / 100);
/** When an invoice has to be paid. */
export const payBy = (o: Order, products?: Product[] | null) => (o.inv_due ? dayOf(o.inv_due) : dueOf(o, products).date);
export type InvKey = "paid" | "part" | "overdue" | "open";
export const invoiceState = (o: Order, products?: Product[] | null): InvKey => (owing(o) <= 0.5 ? "paid" : daysLeft(payBy(o, products)) < 0 ? "overdue" : Number(o.amount_paid) > 0 ? "part" : "open");

/* ---------- PDF pages ---------- */
const plain = (s?: string | null) => (s || "").replace(/[–—]/g, "-").replace(/×/g, "x").replace(/[^\x20-\xff]/g, "");
const cash = (v: number) => Number(v || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
type Pdf = import("jspdf").jsPDF;
async function letterhead(title: string, ref: string): Promise<Pdf> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
  pdf.setFillColor(1, 32, 86); pdf.rect(0, 0, 595, 92, "F"); pdf.setFillColor(253, 161, 0); pdf.rect(0, 92, 595, 5, "F");
  pdf.setTextColor(255); pdf.setFont("helvetica", "bold"); pdf.setFontSize(22); pdf.text(pdf.splitTextToSize(plain(conf().business_name) || "VBrand Packaging", 330)[0], 40, 44);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(10); pdf.text("Packaging that makes lasting impressions", 40, 62);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(15); pdf.text(title.toUpperCase(), 555, 40, { align: "right" }); pdf.setFontSize(12); pdf.text(plain(ref), 555, 58, { align: "right" });
  pdf.setTextColor(11, 29, 69);
  return pdf;
}
const foot = (pdf: Pdf) => { const n = pdf.getNumberOfPages(); for (let i = 1; i <= n; i++) { pdf.setPage(i); pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(100, 112, 143); pdf.text(plain([conf().phone || "0714 596 596", conf().public_email, conf().address, conf().website].filter(Boolean).join("   |   ")), 297, 810, { align: "center" }); if (n > 1) pdf.text(`${i} / ${n}`, 555, 810, { align: "right" }); } return pdf; };

export type SheetKind = "order" | "quotation" | "invoice" | "delivery";
/** The page a customer gets: a quotation or an invoice (drawn in invoiceDoc), or the order sheet for the factory. */
export async function orderSheet(o: Order, products: Product[] | null, cur: string, kind: SheetKind = "order", carrier = "") {
  if (kind === "invoice" || kind === "quotation") { const d = await import("./invoiceDoc"); return d.invoicePdf(kind === "quotation" ? d.asQuote(o) : o); }
  const dn = kind === "delivery";
  const pdf = await letterhead(dn ? "delivery note" : kind, dn ? dnNo(o) : o.order_no);
  const L = 40, R = 555;
  let y = 132;
  const row = (a: string, b: string, x: number, yy: number) => { pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(100, 112, 143); pdf.text(a, x, yy); pdf.setTextColor(11, 29, 69); pdf.setFontSize(11); pdf.setFont("helvetica", "bold"); pdf.text(pdf.splitTextToSize(plain(b) || "-", 240)[0], x, yy + 14); };
  row("Customer", o.business_name || o.customer_name || "", L, y); row("Order date", shortDate(o.created_at), 320, y); y += 38;
  row("Contact", [o.business_name ? o.customer_name : "", o.customer_phone].filter(Boolean).join(" - "), L, y);
  row(dn ? "Delivery date" : "Est. delivery", shortDate(dn && o.delivery_date ? dayOf(o.delivery_date) : dueOf(o, products).date), 320, y); y += 38;
  row("Email", o.customer_email || "", L, y);
  if (kind === "order") row("Status", STATUS_LABEL[o.status], 320, y); else if (dn) row("Order", o.order_no, 320, y); y += 38;
  row(o.delivery_method === "pickup" ? "Delivery" : "Deliver to", o.delivery_method === "pickup" ? "Customer picks up" : o.delivery_location || "", L, y); if (dn) row("Driver / vehicle", carrier, 320, y); y += 44;
  const head = () => { pdf.setFillColor(1, 32, 86); pdf.rect(L, y, R - L, 24, "F"); pdf.setTextColor(255); pdf.setFontSize(10); pdf.setFont("helvetica", "bold"); pdf.text("Product", L + 10, y + 16); if (dn) { pdf.text("Quantity", R - 10, y + 16, { align: "right" }); y += 44; return; } pdf.text("Qty", 340, y + 16, { align: "right" }); pdf.text("Unit price", 430, y + 16, { align: "right" }); pdf.text(`Total (${cur})`, R - 10, y + 16, { align: "right" }); y += 44; };
  head();
  for (const it of itemsOf(o)) {
    if (y > 700) { pdf.addPage(); y = 50; head(); }
    const name: string[] = pdf.splitTextToSize(plain(it.name), 230).slice(0, 2), detail = plain([it.size, it.material].filter(Boolean).join(" - "));
    pdf.setTextColor(11, 29, 69); pdf.setFontSize(11); pdf.setFont("helvetica", "bold"); pdf.text(name, L + 10, y); pdf.setFont("helvetica", "normal");
    if (dn) pdf.text(`${Number(it.quantity).toLocaleString("en-KE")} pcs`, R - 10, y, { align: "right" });
    else { pdf.text(Number(it.quantity).toLocaleString("en-KE"), 340, y, { align: "right" }); pdf.text(Number(it.unit_price) ? cash(it.unit_price) : "To be quoted", 430, y, { align: "right" }); pdf.text(Number(it.total) ? cash(it.total) : "-", R - 10, y, { align: "right" }); }
    y += name.length * 13; if (detail) { pdf.setFontSize(9); pdf.setTextColor(100, 112, 143); pdf.text(pdf.splitTextToSize(detail, 230)[0], L + 10, y); y += 13; }
    pdf.setDrawColor(210, 219, 238); pdf.line(L, y, R, y); y += 20;
  }
  if (y > 660) { pdf.addPage(); y = 60; }
  const extra = kind === "order" ? "" : conf().doc_notes?.[kind]?.trim();
  const say = (h: string, t: string, n: number) => { const l: string[] = t.split("\n").flatMap((x) => pdf.splitTextToSize(plain(x), R - L) as string[]).slice(0, n); y += 10; if (y + l.length * 12 > 780) { pdf.addPage(); y = 60; } pdf.setFontSize(9); pdf.setTextColor(100, 112, 143); pdf.setFont("helvetica", "normal"); pdf.text(h, L, y); pdf.setTextColor(11, 29, 69); pdf.setFontSize(10); pdf.text(l, L, y + 14); y += 14 + l.length * 12; };
  if (dn) {
    if (extra) say("Please note", extra, 8);
    y = Math.max(y + 20, 560); pdf.setTextColor(11, 29, 69); pdf.setFontSize(11);
    for (const [a, x] of [["Delivered by", L], ["Received by", 320]] as [string, number][]) { pdf.setFont("helvetica", "bold"); pdf.text(a, x, y); pdf.setFont("helvetica", "normal"); ["Name", "Signature", "Date"].forEach((t, i) => { const yy = y + 34 + i * 34; pdf.text(t, x, yy); pdf.setDrawColor(120, 135, 170); pdf.line(x + 60, yy + 2, x + 220, yy + 2); }); }
    return foot(pdf);
  }
  const sum = (a: string, v: string, bold = false) => { pdf.setFont("helvetica", bold ? "bold" : "normal"); pdf.setFontSize(bold ? 13 : 11); pdf.setTextColor(11, 29, 69); pdf.text(a, 330, y); pdf.text(v, R - 10, y, { align: "right" }); y += 20; };
  const vat = Number(o.vat || 0);
  if (vat || Number(o.design_fee)) sum("Subtotal", cash(Number(o.total) - vat - Number(o.design_fee || 0)));
  if (Number(o.design_fee)) sum("Design", cash(o.design_fee));
  if (vat) sum(`VAT (${vatOf(o)}%)`, cash(vat));
  sum("Total", `${cur} ${cash(o.total)}`, true);
  sum("Paid", cash(o.amount_paid)); sum("Balance", cash(owing(o)));
  if (o.notes) say("Notes", o.notes, 8);
  if (extra) say("Terms", extra, 10);
  return foot(pdf);
}

/** Statements and reports: a titled table. Number columns line up on the right. */
export async function tableSheet(title: string, ref: string, lines: string[], head: string[], rows: (string | number)[][], totals: [string, number][], cur: string, counts: number[] = []) {
  const pdf = await letterhead(title, ref);
  let y = 124; pdf.setFontSize(11);
  lines.filter(Boolean).forEach((l, i) => { pdf.setFont("helvetica", i ? "normal" : "bold"); pdf.text(plain(l), 40, y); y += 15; });
  y += 8;
  const isNum = (i: number) => rows.some((r) => typeof r[i] === "number"), show = (c: string | number, i: number) => (typeof c === "number" ? (counts.includes(i) ? c.toLocaleString("en-KE") : cash(c)) : plain(c));
  // Each column gets the room its words need. When that is too much for the page, the long text columns share what is left and wrap.
  const need = head.map((h, i) => { pdf.setFont("helvetica", "bold"); pdf.setFontSize(9); const t = pdf.getTextWidth(plain(h)); pdf.setFont("helvetica", "normal"); pdf.setFontSize(9.5); return 14 + Math.max(t, ...rows.map((r) => pdf.getTextWidth(show(r[i] ?? "", i)))); });
  const all = need.reduce((a, b) => a + b, 0), fair = 515 / head.length, over = need.map((n, i) => (!isNum(i) && n > fair ? n - fair : 0)), extra = over.reduce((a, b) => a + b, 0);
  const wide = all <= 515 ? need.map((n) => n + (515 - all) / head.length) : need.map((n, i) => (extra ? n - (over[i] / extra) * Math.min(all - 515, extra) : n)), scale = 515 / wide.reduce((a, b) => a + b, 0), W = wide.map((n) => n * scale), L = W.map((_, i) => 40 + W.slice(0, i).reduce((a, b) => a + b, 0));
  const x = (i: number) => (isNum(i) ? L[i] + W[i] - 6 : L[i] + 6);
  const top = () => { pdf.setFillColor(1, 32, 86); pdf.rect(40, y, 515, 22, "F"); pdf.setTextColor(255); pdf.setFont("helvetica", "bold"); pdf.setFontSize(9); head.forEach((h, i) => pdf.text(plain(h), x(i), y + 14, { align: isNum(i) ? "right" : "left" })); y += 36; pdf.setTextColor(11, 29, 69); pdf.setFont("helvetica", "normal"); };
  top();
  for (const r of rows) {
    if (y > 750) { pdf.addPage(); y = 40; top(); }
    pdf.setFontSize(9.5); let tall = 1;
    r.forEach((c, i) => { const t: string[] = typeof c === "number" ? [show(c, i)] : pdf.splitTextToSize(plain(c), W[i] - 10).slice(0, 3); tall = Math.max(tall, t.length); pdf.text(t, x(i), y, { align: isNum(i) ? "right" : "left" }); });
    y += (tall - 1) * 11; pdf.setDrawColor(225, 231, 244); pdf.line(40, y + 6, 555, y + 6); y += 19;
  }
  if (!rows.length) { pdf.setFontSize(10); pdf.text("Nothing in this period.", 46, y); y += 20; }
  if (y > 720) { pdf.addPage(); y = 50; }
  y += 10; for (const [a, v] of totals) { pdf.setFont("helvetica", "bold"); pdf.setFontSize(11.5); pdf.text(plain(a), 330, y); pdf.text(`${cur} ${cash(v)}`, 549, y, { align: "right" }); y += 19; }
  return foot(pdf);
}
/** A spreadsheet file. Text that looks like a formula is kept as text. */
export function saveCSV(name: string, rows: (string | number | null | undefined)[][]) {
  const esc = (v: unknown) => { let c = v == null ? "" : String(v); if (typeof v !== "number" && /^[=@\t\r+-]/.test(c)) c = `'${c}`; return /[",\n\r]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c; };
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(esc).join(",")).join("\r\n")], { type: "text/csv" })); a.download = `${name}-${isoDay(new Date())}.csv`; a.click();
}
export async function printOrder(o: Order, products: Product[] | null, cur: string, kind: SheetKind = "order", carrier = "") {
  const pdf = await orderSheet(o, products, cur, kind, carrier);
  // Phones cannot print from inside the page, so they get the file to open and print.
  if (/Android|iPhone|iPad/i.test(navigator.userAgent)) { pdf.save(`${(kind === "invoice" ? invNo(o) : kind === "quotation" ? qtNo(o) : o.order_no).replace(/[\\/]+/g, "-")}.pdf`); return; }
  const url = URL.createObjectURL(pdf.output("blob"));
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0";
  f.src = url;
  f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); };
  document.body.appendChild(f);
  setTimeout(() => { f.remove(); URL.revokeObjectURL(url); }, 120_000);
}
