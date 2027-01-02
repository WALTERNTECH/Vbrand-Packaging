import { supabase } from "./supabase";
import { isoDay, saveCSV } from "./ops";

/* Backup file, restore and spreadsheet exports for Settings. Passwords, keys and the locked production costs are never included. */

/** In the order they go back in, so an order always finds its customer. The second name is the column rows are read by. */
const LISTS: [table: string, key: string][] = [["vb_categories", "id"], ["vb_products", "id"], ["vb_product_admin", "product_id"], ["vb_clients", "id"], ["vb_client_products", "id"], ["vb_fleet", "id"], ["vb_machines", "id"], ["vb_stock", "id"], ["vb_materials", "product_id"], ["vb_purchases", "id"], ["vb_orders", "id"], ["vb_points", "id"], ["vb_contacts", "id"], ["vb_effects", "id"], ["vb_order_events", "id"], ["vb_payments", "id"], ["vb_invoices", "id"], ["vb_expenses", "id"], ["vb_quality", "id"], ["vb_stock_log", "id"], ["vb_reports", "id"], ["vb_reviews", "id"]];
const EXTRA: [string, string][] = [["vb_profiles", "id"], ["vb_numbers", "doc"], ["vb_settings", "id"]];
const PRIVATE = ["imgly_license_key", "polotno_api_key", "adobe_express_client_id", "canva_client_id"];
type Row = Record<string, unknown>;
export type Backup = { app: "vbrand"; version: 1; made_at: string; lists: Record<string, Row[]> };

async function readAll(table: string, key: string): Promise<Row[]> {
  const out: Row[] = [];
  for (let at = 0; ; at += 1000) {
    const { data, error } = await supabase.from(table).select("*").order(key).range(at, at + 999);
    if (error) throw new Error(error.message);
    out.push(...((data as Row[]) || []));
    if (!data || data.length < 1000) return out;
  }
}
const save = (name: string, blob: Blob) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000); };

/** Downloads everything as one file. Returns how many records it holds. */
export async function makeBackup() {
  const lists: Backup["lists"] = {};
  for (const [t, k] of [...LISTS, ...EXTRA]) lists[t] = await readAll(t, k);
  lists.vb_settings = lists.vb_settings.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !PRIVATE.includes(k))));
  const file: Backup = { app: "vbrand", version: 1, made_at: new Date().toISOString(), lists };
  save(`vbrand-backup-${isoDay(new Date())}.json`, new Blob([JSON.stringify(file)], { type: "application/json" }));
  await supabase.from("vb_settings").update({ last_backup_at: file.made_at }).eq("id", 1);
  return LISTS.reduce((a, [t]) => a + lists[t].length, 0);
}
export async function readBackup(f: File): Promise<Backup> {
  let b: Backup;
  try { b = JSON.parse(await f.text()); } catch { throw new Error("This is not a VBrand backup file"); }
  if (b?.app !== "vbrand" || !b.lists) throw new Error("This is not a VBrand backup file");
  return b;
}
export const countBackup = (b: Backup) => LISTS.reduce((a, [t]) => a + (Array.isArray(b.lists[t]) ? b.lists[t].length : 0), 0);
/** Adds back what is missing. Records that still exist are left exactly as they are. */
export async function restoreBackup(b: Backup) {
  let added = 0, skipped = 0;
  for (const [t] of LISTS) {
    const rows = Array.isArray(b.lists[t]) ? b.lists[t] : [];
    for (let i = 0; i < rows.length; i += 500) {
      const { data, error } = await supabase.rpc("vb_restore", { p_table: t, p_rows: rows.slice(i, i + 500) });
      if (error) throw new Error(error.message);
      added += (data as { added: number }).added; skipped += (data as { skipped: number }).skipped;
    }
  }
  return { added, skipped };
}

export const EXPORTS: [label: string, table: string, key: string][] = [["Customers", "vb_clients", "id"], ["Website accounts", "vb_profiles", "id"], ["Orders and quotations", "vb_orders", "id"], ["Payments", "vb_payments", "id"], ["Expenses", "vb_expenses", "id"], ["Stock items", "vb_stock", "id"], ["Stock movements", "vb_stock_log", "id"], ["Purchase orders", "vb_purchases", "id"], ["Products", "vb_products", "id"], ["Reviews", "vb_reviews", "id"]];
export async function exportList(label: string, table: string, key: string) {
  const rows = await readAll(table, key);
  if (!rows.length) return 0;
  const cols = Object.keys(rows[0]).filter((c) => c !== "id" && !/_id$|_url$|^created_by$/.test(c));
  // Lists inside a record, such as an order's products, read as "Bread Bags x 10000; Labels x 500".
  const one = (x: unknown): string => (x && typeof x === "object" ? ((r: Row) => (r.name || r.label ? `${r.name || r.label}${r.quantity ? ` x ${r.quantity}` : ""}` : Object.entries(r).filter(([, v]) => v != null && typeof v !== "object").map(([k, v]) => `${k}: ${v}`).join(", ")))(x as Row) : String(x ?? ""));
  const cell = (v: unknown) => (v == null ? "" : typeof v === "number" ? v : Array.isArray(v) ? v.map(one).join("; ") : typeof v === "object" ? one(v) : String(v));
  saveCSV(`vbrand-${label.toLowerCase().replace(/\s+/g, "-")}`, [cols.map((c) => c.replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase())), ...rows.map((r) => cols.map((c) => cell(r[c])))]);
  return rows.length;
}
/** Forgets saved pages on this device. The sign-in and the dark mode choice stay. */
export async function clearCache() {
  const keep = ["vbrand-auth", "vb-dark"];
  for (const k of Object.keys(localStorage)) if (!keep.includes(k) && !k.startsWith("sb-")) localStorage.removeItem(k);
  sessionStorage.clear();
  if ("caches" in window) for (const k of await caches.keys()) await caches.delete(k);
}
