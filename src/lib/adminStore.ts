"use client";
import { create } from "zustand";
import { supabase } from "./supabase";
import type { Order, Product, Profile } from "./types";
import type { ProductInfo } from "./ops";
import type { Category } from "./categories";
import type { Shape } from "./shapes";
import type { AdminMe } from "@/components/admin/auth";

type AdminState = {
  orders: Order[] | null;
  customers: Profile[] | null;
  products: Product[] | null;
  /** Staff-only product details, by product id. */
  info: Record<string, ProductInfo>;
  /** The factory chosen for an order. Kept apart, because only some of the team may see it. */
  factories: Record<string, string>;
  /** Product categories, in order. Null until loaded. */
  cats: Category[] | null;
  /** 3D preview shapes, in order. Null until loaded. */
  shapes: Shape[] | null;
  me: AdminMe | null;
  live: boolean;
  loadOrders: () => Promise<void>;
  loadCustomers: () => Promise<void>;
  loadProducts: () => Promise<void>;
  upsertOrder: (o: Order) => void;
  removeOrder: (id: string) => void;
  setLive: (v: boolean) => void;
};

/** Asks once more when the first try fails, for example just after the connection comes back. */
async function twice<T extends { error: unknown }>(ask: () => PromiseLike<T>): Promise<T> {
  const r = await ask();
  if (!r.error) return r;
  await new Promise((d) => setTimeout(d, 1200));
  return ask();
}

export const useAdmin = create<AdminState>((set, get) => ({
  orders: null,
  customers: null,
  products: null,
  info: {},
  factories: {},
  cats: null,
  shapes: null,
  me: null,
  live: false,
  loadOrders: async () => {
    const [{ data, error }, { data: f }] = await Promise.all([twice(() => supabase.from("vb_orders").select("*").order("created_at", { ascending: false }).limit(2000)), supabase.from("vb_points").select("order_id, point").not("order_id", "is", null).order("updated_at", { ascending: false }).limit(2000)]);
    if (f) set({ factories: Object.fromEntries(f.map((x) => [x.order_id, x.point])) });
    if (!error) set({ orders: (data as Order[]) || [] });
  },
  loadCustomers: async () => {
    const { data } = await supabase.from("vb_profiles").select("*").order("created_at", { ascending: false }).limit(5000);
    set({ customers: (data as Profile[]) || [] });
  },
  loadProducts: async () => {
    const [{ data }, { data: more }, { data: at }, { data: cats }, { data: shapes }] = await Promise.all([twice(() => supabase.from("vb_products").select("*").order("sort_order").order("name")), twice(() => supabase.from("vb_product_admin").select("*")), supabase.from("vb_points").select("product_id, point").not("product_id", "is", null), twice(() => supabase.from("vb_categories").select("*").order("sort").order("created_at")), twice(() => supabase.from("vb_shapes").select("*").order("sort").order("created_at"))]);
    if (cats) set({ cats: cats as Category[] });
    if (shapes) set({ shapes: shapes as Shape[] });
    const points = Object.fromEntries((at || []).map((x) => [x.product_id, x.point as string]));
    // a dropped connection keeps the list that is already there, instead of showing an empty one
    if (data) set({ products: data as Product[] });
    if (more) set({ info: Object.fromEntries((more as ProductInfo[]).map((i) => [i.product_id, { ...i, production_point: points[i.product_id] ?? i.production_point }])) });
  },
  upsertOrder: (o) => {
    const list = get().orders;
    if (!list) return;
    const i = list.findIndex((x) => x.id === o.id);
    if (i === -1) set({ orders: [o, ...list] });
    else { const c = [...list]; c[i] = o; set({ orders: c }); }
  },
  removeOrder: (id) => set({ orders: get().orders?.filter((x) => x.id !== id) || null }),
  setLive: (live) => set({ live }),
}));

/** The manufacturing company is private: the CEO sees it, and the people ticked in Users & Roles. */
export const useSeesPoints = () => useAdmin((s) => !!s.me?.see_points);
export const useCanProducts = () => useAdmin((s) => !!s.me?.can_products);
/** Saves or clears where a product or an order is made. Returns a message when it could not. */
export async function savePoint(col: "product_id" | "order_id", id: string, point?: string | null) {
  if (!useAdmin.getState().me?.see_points) return null;
  const v = (point || "").trim().slice(0, 160);
  const { error } = v ? await supabase.from("vb_points").upsert({ [col]: id, point: v, updated_at: new Date().toISOString() }, { onConflict: col }) : await supabase.from("vb_points").delete().eq(col, id);
  if (!error && col === "order_id") useAdmin.setState((s) => { const f = { ...s.factories }; if (v) f[id] = v; else delete f[id]; return { factories: f }; });
  return error ? error.message : null;
}

/** Two-tone chime for new orders (silently skipped if the browser blocks audio). */
export function chime() {
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    [880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.16 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.16 + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.16); o.stop(ctx.currentTime + i * 0.16 + 0.4);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch { /* no audio */ }
}

export function toCSV(orders: Order[]) {
  const cols: (keyof Order)[] = ["order_no", "created_at", "kind", "status", "payment_status", "customer_name", "business_name", "customer_phone", "customer_email", "product_name", "size", "material", "quantity", "unit_price", "subtotal", "design_fee", "total", "amount_due_now", "amount_paid", "mpesa_receipt", "delivery_method", "delivery_location", "due_date", "notes"];
  const esc = (v: unknown) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(","), ...orders.map((o) => cols.map((c) => esc(o[c])).join(","))].join("\n");
}
