import { supabase } from "./supabase";

export type ClientProduct = { id?: string; name: string; image_url: string | null; price: number | string | null; unit: string; manufacturing_point: string | null; days_min: number | string | null; days_max: number | string | null; sort?: number; cost?: number | string | null };
export type Client = { id?: string; name: string; phone: string | null; email: string | null; company: string | null; category: string | null; location: string | null; company_phone: string | null; company_email: string | null; notes: string | null; created_at?: string; products: ClientProduct[] };

export const blankProduct = (): ClientProduct => ({ name: "", image_url: null, price: "", unit: "piece", manufacturing_point: "", days_min: "", days_max: "" });
export const blankClient = (x: Partial<Client> = {}): Client => ({ name: "", phone: "", email: "", company: "", category: "", location: "", company_phone: "", company_email: "", notes: "", products: [blankProduct()], ...x });

/** Reads every customer, 1,000 at a time. */
export async function loadClients(): Promise<Client[]> {
  const out: Client[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("vb_clients").select("*, products:vb_client_products(*, spot:vb_points(point))").order("created_at", { ascending: false }).order("id").range(from, from + 999);
    if (error) throw error;
    out.push(...(data as (Omit<Client, "products"> & { products: (ClientProduct & { spot?: { point: string } | null })[] })[]).map((c) => ({ ...c, products: c.products.map(({ spot, ...p }) => ({ ...p, manufacturing_point: spot?.point ?? p.manufacturing_point })) })));
    if (!data || data.length < 1000) break;
  }
  out.forEach((c) => c.products.sort((a, b) => (a.sort || 0) - (b.sort || 0)));
  return out;
}

export const days = (p: ClientProduct) => {
  const a = p.days_min, b = p.days_max;
  if (a == null && b == null) return "—";
  return a != null && b != null && a !== b ? `${a} – ${b} Days` : `${a ?? b} Days`;
};

const POINT_COL = "Manufacturing Point", COLS = ["Name", "Phone", "Email", "Company", "Category", "Location", "Company Phone", "Company Email", "Product", "Price", "Unit", POINT_COL, "Min Days", "Max Days"];

/** One line per product. Text that a spreadsheet would run as a formula is made plain. */
export function clientsCSV(list: Client[], costs: Record<string, number> | null, points: boolean) {
  const esc = (v: unknown) => { let s = v == null ? "" : String(v); if (/^[=@\t\r+-]/.test(s) && !/^[+-][\d\s().-]+$/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = list.flatMap((c) => (c.products.length ? c.products : [null]).map((p) => [c.name, c.phone, c.email, c.company, c.category, c.location, c.company_phone, c.company_email, p?.name, p?.price, p?.unit, p?.manufacturing_point, p?.days_min, p?.days_max, ...(costs ? [p?.id ? costs[p.id] : ""] : [])]));
  const at = COLS.indexOf(POINT_COL);
  return "\ufeff" + [[...COLS, ...(costs ? ["Production Cost"] : [])], ...rows].map((r) => (points ? r : r.filter((_, i) => i !== at))).map((r) => r.map(esc).join(",")).join("\r\n");
}

export function parseCSV(text: string) {
  const t = text.replace(/^\ufeff/, ""), first = t.split(/\r?\n/)[0] || "";
  const sep = first.split(";").length > first.split(",").length ? ";" : ",";
  const rows: string[][] = []; let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/** Reads a sheet in the same layout as Export. Lines with the same person and company become one customer. */
export function clientsFromCSV(text: string): Client[] {
  const [head, ...rows] = parseCSV(text);
  const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
  const at = Object.fromEntries((head || []).map((h, i) => [key(h), i]));
  if (at.name == null) throw new Error("The first line needs a Name column. Export once to see the layout.");
  const map = new Map<string, Client>();
  for (const r of rows) {
    const g = (c: string) => (at[key(c)] == null ? "" : (r[at[key(c)]] || "").trim().replace(/^'(?=[=@+-])/, ""));
    const num = (c: string) => { const v = g(c).replace(/[^\d.]/g, ""); return v && Number.isFinite(Number(v)) ? Number(v) : ""; };
    const int = (c: string) => { const v = num(c); return v === "" ? "" : Math.round(v); };
    if (!g("Name")) continue;
    const k = `${g("Name")}|${g("Company")}`.toLowerCase();
    if (!map.has(k)) map.set(k, blankClient({ name: g("Name"), phone: g("Phone"), email: g("Email"), company: g("Company"), category: g("Category"), location: g("Location"), company_phone: g("Company Phone"), company_email: g("Company Email"), products: [] }));
    if (g("Product")) map.get(k)!.products.push({ name: g("Product"), image_url: null, price: num("Price"), unit: g("Unit") || "piece", manufacturing_point: g("Manufacturing Point"), days_min: int("Min Days"), days_max: int("Max Days") });
  }
  return [...map.values()];
}

/** False means the production cost password was not accepted. */
export async function saveClient(c: Client, password: string | null) {
  const { data, error } = await supabase.rpc("vb_client_save", { p: c, p_password: password });
  if (error) throw error;
  return !!data;
}
