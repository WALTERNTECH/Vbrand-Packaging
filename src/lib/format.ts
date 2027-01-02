import type { Order, OrderStatus, PaymentStatus, Product, Settings } from "./types";

export const money = (n: number | null | undefined, cur = "KES") =>
  `${cur} ${Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2, minimumFractionDigits: Number(n) % 1 ? 2 : 0 })}`;

export const num = (n: number | null | undefined) => Number(n || 0).toLocaleString("en-KE");

export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "Order received",
  artwork_review: "Artwork review",
  designing: "Design in progress",
  approved: "Artwork approved",
  plate_making: "Plate making",
  printing: "Printing",
  converting: "Bag making & cutting",
  packing: "Counting & packing",
  ready: "Ready",
  dispatched: "Dispatched",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  unpaid: "Awaiting payment",
  pending: "Verifying payment",
  partial: "Deposit paid",
  paid: "Paid in full",
  failed: "Payment failed",
  not_required: "No payment needed",
};

export const KIND_LABEL = { print: "Print order", download: "Design download", design_service: "Design by VBrand" } as const;

/** The real VBrand factory sequence — each stage carries its own footage or photo. */
export const STAGES: { key: OrderStatus; title: string; body: string; media: { type: "video" | "image"; src: string; poster?: string } }[] = [
  { key: "artwork_review", title: "Artwork check", body: "Our pre-press team checks colours, text and sizes against your bag before anything is printed.", media: { type: "image", src: "/media/img/breadbag-flat.webp" } },
  { key: "plate_making", title: "Plate making", body: "Your design is split into colours and made into flexo printing plates — one per colour.", media: { type: "image", src: "/media/img/printing-plates.webp" } },
  { key: "printing", title: "Flexo printing", body: "Plates go on the press and your design is printed on food-grade film at high speed.", media: { type: "video", src: "/media/v/printing.mp4", poster: "/media/v/printing.jpg" } },
  { key: "converting", title: "Bag making", body: "Printed rolls are sealed and cut into bags on our bag-making line.", media: { type: "video", src: "/media/v/bagmaking.mp4", poster: "/media/v/bagmaking.jpg" } },
  { key: "packing", title: "Counting & packing", body: "Bags are counted, bundled and packed so they reach your bakery ready to use.", media: { type: "video", src: "/media/v/packing.mp4", poster: "/media/v/packing.jpg" } },
  { key: "delivered", title: "On the shelf", body: "Your product sits on the shelf in packaging that carries your brand.", media: { type: "image", src: "/media/img/retail-shelf.webp" } },
];

export const PRINT_FLOW: OrderStatus[] = ["received", "artwork_review", "approved", "plate_making", "printing", "converting", "packing", "ready", "dispatched", "delivered"];
export const DESIGN_FLOW: OrderStatus[] = ["designing", "artwork_review", "approved", "completed"];
export const DOWNLOAD_FLOW: OrderStatus[] = ["received", "completed"];
export const flowFor = (kind: Order["kind"]) => (kind === "print" ? PRINT_FLOW : kind === "design_service" ? DESIGN_FLOW : DOWNLOAD_FLOW);

export function statusTone(s: OrderStatus): "ok" | "warn" | "bad" | "blue" | "ink" {
  if (s === "cancelled") return "bad";
  if (s === "delivered" || s === "completed") return "ok";
  if (s === "received" || s === "artwork_review" || s === "designing") return "warn";
  return "blue";
}
export function payTone(s: PaymentStatus): "ok" | "warn" | "bad" | "blue" | "ink" {
  if (s === "paid" || s === "not_required") return "ok";
  if (s === "partial") return "blue";
  if (s === "failed") return "bad";
  return "warn";
}

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
}

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function waLink(phone: string | null | undefined, text?: string) {
  if (!phone) return null;
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("0")) d = "254" + d.slice(1);
  if (d.length === 9) d = "254" + d;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** A size with this label turns on the width × length fields for a product. */
export const CUSTOM_SIZE = "Custom size";
export const isCustomSize = (s?: string | null) => !!s && s.startsWith("Custom");

export function unitPriceFor(p: Product, size?: string, material?: string) {
  const custom = isCustomSize(size);
  const s = p.sizes?.find((x) => x.label === (custom ? CUSTOM_SIZE : size));
  if (custom && s && (s.unit_price == null || s.unit_price === ("" as any))) return 0; // VBrand confirms the price first
  const m = p.materials?.find((x) => x.label === material);
  const base = s?.unit_price != null && s.unit_price !== ("" as any) ? Number(s.unit_price) : Number(p.unit_price);
  return Math.round((base + Number(m?.add || 0)) * 100) / 100;
}

/** Reads a price the way people type it: 6.50, 1,500, Ksh 10, 10/=. Blank is null. Anything unclear is NaN, never a silent 0. */
export function readPrice(v: unknown): number | null {
  let s = String(v ?? "").toLowerCase().replace(/(kes|kshs?|shs?)\.?/g, "").replace(/\/[=-]?\s*$/, "").replace(/\s+/g, "");
  if (!s) return null;
  s = /^\d+,\d{1,2}$/.test(s) ? s.replace(",", ".") : s.replace(/,(?=\d{3})/g, "");
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
}

/** Whether customers see this product's price. */
export const showsPrice = (p: Pick<Product, "show_price">, s: Settings) => s.show_prices !== false && p.show_price !== false;

/** Mirrors the database pricing so customers see the exact total before submitting. */
export function quote(p: Product | null, s: Settings, opts: { kind: Order["kind"]; size?: string; material?: string; qty?: number; designHelp?: boolean }) {
  if (opts.kind === "download") return { unit: 0, subtotal: 0, fee: 0, total: Number(s.design_download_price), due: Number(s.design_download_price) };
  const fee = opts.kind === "design_service" || opts.designHelp ? Number(s.design_service_fee) : 0;
  const unit = opts.kind === "print" && p && showsPrice(p, s) ? unitPriceFor(p, opts.size, opts.material) : 0;
  const subtotal = Math.round(unit * (opts.qty || 0) * 100) / 100;
  const total = subtotal + fee;
  const due = s.print_payment_mode === "full" ? total : s.print_payment_mode === "deposit" ? Math.ceil((total * s.deposit_percent) / 100) : 0;
  return { unit, subtotal, fee, total, due };
}

export const initials = (name?: string | null) =>
  (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
