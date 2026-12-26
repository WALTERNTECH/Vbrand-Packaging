"use client";
import { create } from "zustand";
import { supabase } from "./supabase";
import type { Order, Product, Profile } from "./types";
import type { ProductInfo } from "./ops";

type AdminState = {
  orders: Order[] | null;
  customers: Profile[] | null;
  products: Product[] | null;
  /** Staff-only product details, by product id. */
  info: Record<string, ProductInfo>;
  live: boolean;
  loadOrders: () => Promise<void>;
  loadCustomers: () => Promise<void>;
  loadProducts: () => Promise<void>;
  upsertOrder: (o: Order) => void;
  removeOrder: (id: string) => void;
  setLive: (v: boolean) => void;
};

export const useAdmin = create<AdminState>((set, get) => ({
  orders: null,
  customers: null,
  products: null,
  info: {},
  live: false,
  loadOrders: async () => {
    const { data, error } = await supabase.from("vb_orders").select("*").order("created_at", { ascending: false }).limit(2000);
    if (!error) set({ orders: (data as Order[]) || [] });
  },
  loadCustomers: async () => {
    const { data } = await supabase.from("vb_profiles").select("*").order("created_at", { ascending: false }).limit(5000);
    set({ customers: (data as Profile[]) || [] });
  },
  loadProducts: async () => {
    const [{ data }, { data: more }] = await Promise.all([supabase.from("vb_products").select("*").order("sort_order").order("name"), supabase.from("vb_product_admin").select("*")]);
    set({ products: (data as Product[]) || [], info: Object.fromEntries(((more as ProductInfo[]) || []).map((i) => [i.product_id, i])) });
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
