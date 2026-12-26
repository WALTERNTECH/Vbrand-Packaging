import type { LucideIcon } from "lucide-react";
import { Check, CircleCheck, CirclePlus, Hourglass, Package, Settings, Truck, X } from "lucide-react";
import { STATUS_LABEL } from "./format";
import type { Order, OrderEvent, OrderStatus, Product } from "./types";

/* How the admin talks about an order, in the client's own words (his designs, 26 Dec 2026). */

/** Staff-only details of a product. Kept apart from vb_products, which the public can read. */
export type ProductInfo = { product_id: string; sku: string | null; shelf: string | null; spec: string | null; stock: number | null; stock_unit: string | null; low_at: number | null; production_point: string | null; promo: boolean };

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

/** One-page order sheet, for printing or sending to the client. */
export async function orderSheet(o: Order, products: Product[] | null, cur: string) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const n = (v: number) => Number(v || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const plain = (s?: string | null) => (s || "").replace(/[–—]/g, "-").replace(/×/g, "x").replace(/[^\x20-\xff]/g, "");
  const L = 40, R = 555;
  pdf.setFillColor(1, 32, 86); pdf.rect(0, 0, 595, 92, "F"); pdf.setFillColor(253, 161, 0); pdf.rect(0, 92, 595, 5, "F");
  pdf.setTextColor(255); pdf.setFont("helvetica", "bold"); pdf.setFontSize(22); pdf.text("VBrand Packaging", L, 44);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(10); pdf.text("Packaging that makes lasting impressions", L, 62);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(15); pdf.text("ORDER", R, 40, { align: "right" }); pdf.setFontSize(12); pdf.text(o.order_no, R, 58, { align: "right" });
  pdf.setTextColor(11, 29, 69);
  let y = 132;
  const row = (a: string, b: string, x: number, yy: number) => { pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(100, 112, 143); pdf.text(a, x, yy); pdf.setTextColor(11, 29, 69); pdf.setFontSize(11); pdf.setFont("helvetica", "bold"); pdf.text(pdf.splitTextToSize(plain(b) || "-", 240)[0], x, yy + 14); };
  row("Customer", o.business_name || o.customer_name || "", L, y); row("Order date", shortDate(o.created_at), 320, y); y += 38;
  row("Contact", [o.business_name ? o.customer_name : "", o.customer_phone].filter(Boolean).join(" - "), L, y); row("Est. delivery", shortDate(dueOf(o, products).date), 320, y); y += 38;
  row("Email", o.customer_email || "", L, y); row("Status", STATUS_LABEL[o.status], 320, y); y += 38;
  row(o.delivery_method === "pickup" ? "Delivery" : "Deliver to", o.delivery_method === "pickup" ? "Customer picks up" : o.delivery_location || "", L, y); y += 44;
  pdf.setFillColor(1, 32, 86); pdf.rect(L, y, R - L, 24, "F"); pdf.setTextColor(255); pdf.setFontSize(10);
  pdf.text("Product", L + 10, y + 16); pdf.text("Qty", 340, y + 16, { align: "right" }); pdf.text("Unit price", 430, y + 16, { align: "right" }); pdf.text(`Total (${cur})`, R - 10, y + 16, { align: "right" });
  y += 44; pdf.setTextColor(11, 29, 69); pdf.setFontSize(11); pdf.text(plain(o.product_name) || "Order", L + 10, y);
  pdf.setFont("helvetica", "normal"); const priced = Number(o.unit_price) > 0;
  pdf.text(Number(o.quantity).toLocaleString("en-KE"), 340, y, { align: "right" }); pdf.text(priced ? n(o.unit_price) : "To be quoted", 430, y, { align: "right" }); pdf.text(priced || o.total ? n(o.subtotal || o.total) : "-", R - 10, y, { align: "right" });
  const detail = plain([o.size, o.material].filter(Boolean).join(" - ")); if (detail) { pdf.setFontSize(9); pdf.setTextColor(100, 112, 143); pdf.text(detail, L + 10, y + 14); }
  y += 30; pdf.setDrawColor(210, 219, 238); pdf.line(L, y, R, y); y += 22;
  const sum = (a: string, v: string, bold = false) => { pdf.setFont("helvetica", bold ? "bold" : "normal"); pdf.setFontSize(bold ? 13 : 11); pdf.setTextColor(11, 29, 69); pdf.text(a, 330, y); pdf.text(v, R - 10, y, { align: "right" }); y += 20; };
  if (Number(o.design_fee)) sum("Design", n(o.design_fee));
  sum("Order total", `${cur} ${n(o.total)}`, true); sum("Paid", n(o.amount_paid)); sum("Balance", n(Math.max(0, Number(o.total) - Number(o.amount_paid))));
  if (o.notes) { y += 10; pdf.setFontSize(9); pdf.setTextColor(100, 112, 143); pdf.text("Notes", L, y); pdf.setTextColor(11, 29, 69); pdf.setFontSize(10); pdf.text(pdf.splitTextToSize(plain(o.notes), R - L).slice(0, 8), L, y + 14); }
  pdf.setFontSize(9); pdf.setTextColor(100, 112, 143); pdf.text("0714 596 596   |   sales@vbrand.co.ke   |   Nairobi, Kenya", 297, 810, { align: "center" });
  return pdf;
}
export async function printOrder(o: Order, products: Product[] | null, cur: string) {
  const pdf = await orderSheet(o, products, cur);
  const url = URL.createObjectURL(pdf.output("blob"));
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0";
  f.src = url;
  f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); };
  document.body.appendChild(f);
  setTimeout(() => { f.remove(); URL.revokeObjectURL(url); }, 120_000);
}
