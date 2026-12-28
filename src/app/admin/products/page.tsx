"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle, Box, Boxes, Check, Copy, Download, Gem, Hourglass, LayoutGrid, List, Package, Pencil, Plus, RefreshCw, Search, Star, Trash2, Upload, Warehouse, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { uploadAsset } from "@/lib/upload";
import { savePoint, useAdmin, useCanProducts, useSeesPoints } from "@/lib/adminStore";
import { loadCatalog, useApp } from "@/lib/store";
import { num } from "@/lib/format";
import { parseCSV } from "@/lib/clients";
import { SHELVES, stageOf, stockState, type ProductInfo, type StockState } from "@/lib/ops";
import type { MaterialOpt, Mockup, Product, SizeOpt } from "@/lib/types";
import { Field, Sheet, Spinner } from "@/components/ui";
import { Act, NavyTable, PageHead, Pager, Stats, Tab, TD, TopSearch } from "@/components/admin/ui";
import { Gear, Plant } from "@/components/admin/icons";
import PointPick from "@/components/admin/PointPick";

const MOCKUPS: { v: Mockup; l: string }[] = [{ v: "bag", l: "Bag (bread / food)" }, { v: "pouch", l: "Stand-up pouch" }, { v: "label", l: "Label on jar" }, { v: "roll", l: "Roll film" }, { v: "box", l: "Box" }];
const blank = (): Partial<Product> => ({ name: "", slug: "", category: "", tagline: "", description: "", image_url: "", gallery: [], mockup: "bag", unit_price: 0, unit_label: "pc", min_qty: 1000, qty_step: 1000, sizes: [], materials: [], lead_time: "7–10 working days", canvas_w: 900, canvas_h: 1300, active: true, featured: false, sort_order: 50 });
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Returns a message when it could not be saved. */
async function saveInfo(id: string, x: Partial<Record<keyof ProductInfo, any>>) {
  const t = (v: any) => (String(v ?? "").trim() || null), n = (v: any) => (v === "" || v == null ? null : Number(v));
  const { error } = await supabase.from("vb_product_admin").upsert({ product_id: id, sku: t(x.sku), shelf: t(x.shelf), spec: t(x.spec), stock: n(x.stock), stock_unit: t(x.stock_unit), low_at: n(x.low_at), promo: !!x.promo });
  if (!error) return savePoint("product_id", id, x.production_point);
  return error ? (error.message.includes("duplicate") ? "Another product already uses that SKU" : error.message) : null;
}

function Editor({ value, extra, onClose }: { value: Partial<Product>; extra: Partial<ProductInfo>; /** Gets the id of a product that was just added. */ onClose: (added?: string) => void }) {
  const sees = useSeesPoints();
  const [p, setP] = useState<Partial<Product>>(value);
  const [x, setX] = useState<Partial<Record<keyof ProductInfo, any>>>(extra);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Product, v: any) => setP((x) => ({ ...x, [k]: v }));
  const isNew = !value.id;

  async function onImage(files: FileList | null, gallery = false) {
    const f = files?.[0]; if (!f) return;
    try {
      const url = await uploadAsset(f);
      if (gallery) set("gallery", [...(p.gallery || []), url]);
      else setP((x) => ({ ...x, image_url: url, gallery: x.gallery?.length ? x.gallery : [url] }));
    } catch (e: any) { toast.error(e.message || "Upload failed"); }
  }

  async function save() {
    if (!p.name?.trim() || !p.category?.trim()) return toast.error("Add a name and category");
    setBusy(true);
    const row = {
      ...p,
      slug: p.slug?.trim() || slugify(p.name!),
      unit_price: Number(p.unit_price) || 0, min_qty: Number(p.min_qty) || 1, qty_step: Number(p.qty_step) || 1,
      canvas_w: Number(p.canvas_w) || 900, canvas_h: Number(p.canvas_h) || 1300, sort_order: Number(p.sort_order) || 0,
      sizes: (p.sizes || []).filter((s) => s.label?.trim()).map((s) => ({ label: s.label.trim(), unit_price: s.unit_price === null || (s.unit_price as any) === "" ? null : Number(s.unit_price) })),
      materials: (p.materials || []).filter((m) => m.label?.trim()).map((m) => ({ label: m.label.trim(), add: Number(m.add) || 0 })),
    };
    delete (row as any).created_at; delete (row as any).updated_at;
    const { data, error } = await (isNew ? supabase.from("vb_products").insert(row) : supabase.from("vb_products").update(row).eq("id", p.id!)).select("id").single();
    if (error) { setBusy(false); return toast.error(error.message.includes("duplicate") ? "Another product already uses that link name" : error.message); }
    const more = await saveInfo(data.id, x);
    setBusy(false);
    if (more) { toast.error(more); if (isNew) { await useAdmin.getState().loadProducts(); onClose(data.id); } return; }
    toast.success(isNew ? "Product added" : "Product saved");
    await Promise.all([useAdmin.getState().loadProducts(), loadCatalog()]);
    onClose(isNew ? data.id : undefined);
  }

  const rows = <T extends SizeOpt | MaterialOpt>(k: "sizes" | "materials", list: T[], priceKey: "unit_price" | "add", priceLabel: string) => (
    <div className="space-y-2">
      {list.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_120px_40px] gap-2">
          <input className="input" value={r.label} onChange={(e) => set(k, list.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="Label" aria-label="Label" />
          <input className="input" inputMode="decimal" value={(r as any)[priceKey] ?? ""} onChange={(e) => set(k, list.map((x, j) => (j === i ? { ...x, [priceKey]: e.target.value } : x)))} placeholder={priceLabel} aria-label={priceLabel} />
          <button className="btn btn-out btn-icon" onClick={() => set(k, list.filter((_, j) => j !== i))} aria-label="Remove"><X className="h-4 w-4" /></button>
        </div>
      ))}
      <button className="btn btn-soft btn-sm" onClick={() => set(k, [...list, { label: "", [priceKey]: "" } as any])}><Plus className="h-4 w-4" /> Add {k === "sizes" ? "size" : "material"}</button>
    </div>
  );

  return (
    <Sheet open onClose={() => onClose()} side="right" wide title={isNew ? "New product" : p.name}>
      <div className="space-y-6 p-5 lg:p-6">
        <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
          <label className="group relative grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-2xl bg-mist">
            {p.image_url ? <img src={p.image_url} alt="" className="h-full w-full object-cover" /> : <span className="text-center text-xs text-ink-3"><Upload className="mx-auto mb-1 h-5 w-5" />Main photo</span>}
            <span className="absolute inset-x-2 bottom-2 rounded-lg bg-white/90 py-1 text-center text-xs font-semibold opacity-0 group-hover:opacity-100">Change photo</span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => onImage(e.target.files)} />
          </label>
          <div className="space-y-3">
            <Field label="Name"><input className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value, slug: isNew ? slugify(e.target.value) : p.slug })} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Category"><input className="input" value={p.category} onChange={(e) => set("category", e.target.value)} placeholder="e.g. Bread & Bakery" /></Field>
              <Field label="3D preview shape"><select className="input" value={p.mockup} onChange={(e) => set("mockup", e.target.value)}>{MOCKUPS.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}</select></Field>
            </div>
          </div>
        </div>
        <section className="grid gap-3 rounded-2xl bg-[#fff8e0] p-4 sm:grid-cols-3">
          <div className="text-[15px] font-bold sm:col-span-3">Staff only <span className="font-normal text-ink-3">· customers never see this</span></div>
          <Field label="SKU"><input className="input" value={x.sku || ""} onChange={(e) => setX({ ...x, sku: e.target.value })} placeholder="e.g. BB-001" /></Field>
          <Field label="Group"><select className="input" value={x.shelf || ""} onChange={(e) => setX({ ...x, shelf: e.target.value })}><option value="">Choose</option>{SHELVES.map((s) => <option key={s.name}>{s.name}</option>)}</select></Field>
          {sees && <Field label="Production point"><PointPick value={x.production_point} onChange={(v) => setX((o) => ({ ...o, production_point: v }))} /></Field>}
          <Field label="Material / specification" className="sm:col-span-3"><input className="input" value={x.spec || ""} onChange={(e) => setX({ ...x, spec: e.target.value })} placeholder="e.g. HDPE, 120µ, 700 × 1,100 mm" /></Field>
          <Field label="In stock" hint="Blank = made to order"><input className="input" inputMode="decimal" value={x.stock ?? ""} onChange={(e) => setX({ ...x, stock: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
          <Field label="Counted in"><input className="input" value={x.stock_unit || ""} onChange={(e) => setX({ ...x, stock_unit: e.target.value })} placeholder="pcs / rolls" /></Field>
          <Field label="Low stock at"><input className="input" inputMode="decimal" value={x.low_at ?? ""} onChange={(e) => setX({ ...x, low_at: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
          <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-3"><input type="checkbox" checked={!!x.promo} onChange={(e) => setX({ ...x, promo: e.target.checked })} className="h-5 w-5 accent-[#fda100]" /> On promotion</label>
        </section>
        <Field label="Short line"><input className="input" value={p.tagline || ""} onChange={(e) => set("tagline", e.target.value)} /></Field>
        <Field label="Description"><textarea className="input" value={p.description || ""} onChange={(e) => set("description", e.target.value)} /></Field>

        <div>
          <div className="field-label">More photos</div>
          <div className="flex flex-wrap gap-2">
            {(p.gallery || []).map((g) => (
              <div key={g} className="relative h-20 w-20 overflow-hidden rounded-xl"><img src={g} alt="" className="h-full w-full object-cover" /><button className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-white/90" onClick={() => set("gallery", (p.gallery || []).filter((x) => x !== g))} aria-label="Remove photo"><X className="h-3 w-3" /></button></div>
            ))}
            <label className="grid h-20 w-20 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-line text-ink-3 hover:border-blue"><Plus className="h-5 w-5" /><input type="file" accept="image/*" className="hidden" onChange={(e) => onImage(e.target.files, true)} /></label>
          </div>
        </div>

        <section className="grid gap-3 rounded-2xl bg-mist p-4 sm:grid-cols-4">
          <Field label="Base price"><input className="input" inputMode="decimal" value={p.unit_price ?? ""} onChange={(e) => set("unit_price", e.target.value)} /></Field>
          <Field label="Per"><input className="input" value={p.unit_label} onChange={(e) => set("unit_label", e.target.value)} placeholder="pc / kg" /></Field>
          <Field label="Qty step"><input className="input" inputMode="numeric" value={p.qty_step ?? ""} onChange={(e) => set("qty_step", e.target.value)} /></Field>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <div><div className="field-label">Sizes · price per {p.unit_label} (blank = base price)</div><p className="mb-2 text-xs text-ink-3">Start a label with the weight, like 400g · 8&quot; × 15&quot;, to group it. Add a size named “Custom size” to let clients enter their own; leave its price blank to confirm each price yourself.</p>{rows("sizes", (p.sizes || []) as SizeOpt[], "unit_price", "Price")}</div>
          <div><div className="field-label">Materials · extra per {p.unit_label}</div>{rows("materials", (p.materials || []) as MaterialOpt[], "add", "+ Extra")}</div>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Lead time" className="sm:col-span-2"><input className="input" value={p.lead_time || ""} onChange={(e) => set("lead_time", e.target.value)} /></Field>
          <Field label="Artboard width" hint="Design size in px"><input className="input" inputMode="numeric" value={p.canvas_w ?? ""} onChange={(e) => set("canvas_w", e.target.value)} /></Field>
          <Field label="Artboard height"><input className="input" inputMode="numeric" value={p.canvas_h ?? ""} onChange={(e) => set("canvas_h", e.target.value)} /></Field>
        </div>

        <div className="flex flex-wrap gap-5">
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={!!p.active} onChange={(e) => set("active", e.target.checked)} className="h-5 w-5 accent-blue" /> Visible to customers</label>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={!!p.featured} onChange={(e) => set("featured", e.target.checked)} className="h-5 w-5 accent-blue" /> Mark as popular</label>
          <label className="flex items-center gap-2 text-sm font-semibold">Order on page <input className="input !min-h-9 !w-20 !py-1" inputMode="numeric" value={p.sort_order ?? ""} onChange={(e) => set("sort_order", e.target.value)} /></label>
        </div>

        <div className="sticky bottom-0 -mx-5 flex gap-2 border-t border-line bg-white px-5 py-4 lg:-mx-6 lg:px-6">
          <button className="btn btn-primary flex-1" onClick={save} disabled={busy}>{busy && <Spinner />} {isNew ? "Add product" : "Save changes"}</button>
          <button className="btn btn-out" onClick={() => onClose()}>Cancel</button>
        </div>
      </div>
    </Sheet>
  );
}


const PER = 6;
const LEVELS: [StockState["key"], string][] = [["ok", "In Stock"], ["low", "Low Stock"], ["out", "Out of Stock"], ["making", "In Production"], ["order", "Made to Order"], ["hidden", "Hidden"]];
const COLS = ["SKU", "Name", "Category", "Group", "Material / Specification", "Price", "Unit", "Stock", "Stock Unit", "Low Stock At", "Production Point"];
const TONE: Record<string, string> = { Flexo: "text-[#1560e0]", "Die-Cut": "text-[#1560e0]", Digital: "text-[#6b2fd6]", Lamination: "text-[#1238c4]", Labels: "text-[#6b2fd6]" };
type View = "all" | "best" | "new" | "promo";

export default function ProductsAdmin() {
  const products = useAdmin((s) => s.products);
  const info = useAdmin((s) => s.info);
  const orders = useAdmin((s) => s.orders);
  const settings = useApp((s) => s.settings), sees = useSeesPoints(), can = useCanProducts();
  const [fresh, setFresh] = useState("");
  const [edit, setEdit] = useState<{ p: Partial<Product>; x: Partial<ProductInfo> } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [view, setView] = useState<View>("all");
  const none = { shelf: "", mat: "", point: "", level: "" };
  const [f, setF] = useState(none);
  const [grid, setGrid] = useState(false);
  const [page, setPage] = useState(1);
  const [importing, setImporting] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { if (can && new URLSearchParams(window.location.search).has("add")) setEdit({ p: blank(), x: {} }); setQ(new URLSearchParams(window.location.search).get("q") || ""); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const all = useMemo(() => (products || []).map((p) => {
    const i = info[p.id], mine = (orders || []).filter((o) => o.product_id === p.id);
    return { p, i, sold: mine.filter((o) => o.status !== "cancelled").length, state: stockState(p, i, mine.some((o) => ["production", "packaging"].includes(stageOf(o)))), spec: i?.spec || p.materials.map((m) => m.label).slice(0, 2).join(", ") || p.sizes.map((x) => x.label).slice(0, 2).join(", ") };
  }), [products, info, orders]);
  const isNew = (p: Product) => !!p.created_at && Date.now() - new Date(p.created_at).getTime() < 30 * 864e5;
  const t = q.trim().toLowerCase();
  const list = all.filter(({ p, i, sold, state, spec }) =>
    (view === "all" || (view === "best" ? sold > 0 || p.featured : view === "new" ? isNew(p) : !!i?.promo))
    && (!f.shelf || i?.shelf === f.shelf) && (!f.mat || p.materials.some((m) => m.label === f.mat)) && (!f.point || i?.production_point === f.point) && (!f.level || state.key === f.level)
    && (!t || [p.name, p.category, i?.sku, i?.shelf, spec, ...p.materials.map((m) => m.label)].some((v) => v?.toLowerCase().includes(t))));
  if (view === "best") list.sort((a, b) => b.sold - a.sold);
  useEffect(() => { setPage(1); }, [q, view, f]);
  // a product that was just added is shown straight away, whatever page or filter it would have been behind
  useEffect(() => {
    if (!fresh) return;
    const at = list.findIndex((x) => x.p.id === fresh); if (at >= 0) setPage(Math.floor(at / PER) + 1);
    const a = setTimeout(() => document.getElementById(`pr-${fresh}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 150), b = setTimeout(() => setFresh(""), 8000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [fresh]); // eslint-disable-line react-hooks/exhaustive-deps
  const show = (id: string) => { setF(none); setQ(""); setView("all"); setFresh(id); };
  const pages = Math.max(1, Math.ceil(list.length / PER)), now = Math.min(page, pages), at0 = (now - 1) * PER, rows = list.slice(at0, at0 + PER);
  const v = (n: number) => (products ? num(n) : "…"), has = (k: StockState["key"]) => all.filter((x) => x.state.key === k).length;
  const points = [...new Set(all.map((x) => x.i?.production_point).filter(Boolean) as string[])].sort();
  const mats = [...new Set(all.flatMap((x) => x.p.materials.map((m) => m.label)))].sort();
  const refresh = () => Promise.all([useAdmin.getState().loadProducts(), loadCatalog()]);

  async function remove(p: Product) {
    const { error } = await supabase.from("vb_products").delete().eq("id", p.id);
    if (error) return toast.error(error.message);
    setConfirm(null); await refresh(); toast.success("Product deleted");
  }
  function copy(p: Product, i?: ProductInfo) {
    const { id: _, created_at: __, ...rest } = p;
    setEdit({ p: { ...rest, name: `${p.name} copy`, slug: `${p.slug}-copy`, active: false }, x: { ...i, sku: "", stock: null } });
  }
  function exportCSV() {
    const esc = (v: unknown) => { let c = v == null ? "" : String(v); if (/^[=@\t\r+-]/.test(c)) c = `'${c}`; return /[",\n\r]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c; };
    const body = list.map(({ p, i }) => [i?.sku, p.name, p.category, i?.shelf, i?.spec, p.unit_price, p.unit_label, i?.stock, i?.stock_unit, i?.low_at, ...(sees ? [i?.production_point] : [])]), cols = sees ? COLS : COLS.slice(0, -1);
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + [cols, ...body].map((r) => r.map(esc).join(",")).join("\r\n")], { type: "text/csv" })); a.download = `vbrand-products-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  }
  /** Lines with a known SKU or name update that product. New ones are added hidden, until someone gives them a picture. */
  async function importCSV(up?: File) {
    if (file.current) file.current.value = "";
    if (!up) return;
    const key = (x: string) => x.toLowerCase().replace(/[^a-z]/g, "");
    const [head, ...lines] = parseCSV(await up.text());
    const at = Object.fromEntries((head || []).map((h, i) => [key(h), i]));
    if (at.name == null) return toast.error("The first line needs a Name column. Export once to see the layout.");
    let added = 0, changed = 0, failed = 0;
    for (const [n, line] of lines.entries()) {
      setImporting(`${n + 1} / ${lines.length}`);
      const g = (c: string) => (at[key(c)] == null ? undefined : (line[at[key(c)]] || "").trim().replace(/^'(?=[=@+-])/, ""));
      const no = (c: string) => { const x = g(c)?.replace(/[^\d.]/g, ""); return x ? Number(x) : null; };
      const name = g("Name"); if (!name) continue;
      const old = all.find((x) => (g("SKU") && x.i?.sku?.toLowerCase() === g("SKU")!.toLowerCase()) || x.p.name.toLowerCase() === name.toLowerCase());
      const row = { name, ...(g("Category") ? { category: g("Category") } : {}), ...(no("Price") != null ? { unit_price: no("Price")! } : {}), ...(g("Unit") ? { unit_label: g("Unit") } : {}) };
      const { data, error } = old ? await supabase.from("vb_products").update(row).eq("id", old.p.id).select("id").single() : await supabase.from("vb_products").insert({ ...blank(), slug: slugify(name), active: false, category: g("Group") || "Other", ...row }).select("id").single();
      if (error) { failed++; continue; }
      const pickd = (c: string, was: unknown) => (g(c) === undefined ? was : g(c));
      const bad = await saveInfo(data.id, { sku: pickd("SKU", old?.i?.sku), shelf: pickd("Group", old?.i?.shelf), spec: pickd("Material / Specification", old?.i?.spec), stock: g("Stock") === undefined ? old?.i?.stock : no("Stock"), stock_unit: pickd("Stock Unit", old?.i?.stock_unit), low_at: g("Low Stock At") === undefined ? old?.i?.low_at : no("Low Stock At"), production_point: pickd("Production Point", old?.i?.production_point), promo: old?.i?.promo });
      if (bad) failed++; else if (old) changed++; else added++;
    }
    setImporting(""); await refresh();
    toast[failed ? "error" : "success"](`${added} added, ${changed} updated${failed ? `, ${failed} could not be saved` : ""}`);
  }
  const select = (k: keyof typeof none, label: string, opts: [string, string][]) => <select className="input !min-h-[42px] !text-[14px]" aria-label={label} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}><option value="">{label}</option>{opts.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>;
  const same = (l: string[]) => l.map((x) => [x, x] as [string, string]);
  const cost = (p: Product) => (Number(p.unit_price) ? `${Number(p.unit_price).toLocaleString("en-KE", { minimumFractionDigits: 2 })} / ${p.unit_label}` : "On quote");
  const chip = (name?: string | null) => <span className={`inline-block min-w-[104px] whitespace-nowrap rounded-md px-2.5 py-1 text-center text-[13.5px] font-semibold ${SHELVES.find((x) => x.name === name)?.chip || "bg-[#e6e9f2] text-[#475069]"}`}>{name || "No group"}</span>;
  const Status = ({ s: x }: { s: StockState }) => <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[13.5px] font-semibold ${x.chip}`}>{x.key === "ok" ? <Check className="h-4 w-4 text-[#15892b]" strokeWidth={3} /> : x.key === "making" ? <Hourglass className="h-4 w-4 text-[#c77700]" /> : null}{x.label}</span>;
  const acts = (p: Product, i?: ProductInfo) => confirm === p.id ? <span className="flex items-center gap-3 text-sm"><button className="font-semibold text-bad" onClick={() => remove(p)}>Delete</button><button className="text-ink-3" onClick={() => setConfirm(null)}>Keep</button></span> : <span className="flex justify-center gap-1"><Act icon={Pencil} label={`Edit ${p.name}`} onClick={() => setEdit({ p, x: i || {} })} /><Act icon={Copy} label={`Duplicate ${p.name}`} onClick={() => copy(p, i)} /><Act icon={Trash2} tone="bad" label={`Delete ${p.name}`} onClick={() => setConfirm(p.id)} /></span>;

  return (
    <div className="fit-z space-y-2.5">
      <PageHead icon={Box} title="Products" sub="Manage your packaging products, specifications, pricing and stock." search={<TopSearch value={q} onChange={setQ} placeholder="Search products (name, SKU, category)…" />} />
      <Stats flip items={[
        { icon: Box, label: "Total Products", value: v(all.length) },
        { icon: Boxes, color: "text-[#15a02b]", label: "Categories", value: v(new Set(all.map((x) => x.i?.shelf).filter(Boolean)).size) },
        ...(sees ? [{ icon: Warehouse, color: "text-[#1238a4]", label: "Production Points", value: v(points.length) }] : []),
        { icon: Package, color: "fill-[#f08a00] text-white !h-10 !w-10", label: "In Stock", value: v(has("ok")) },
        { icon: AlertTriangle, color: "text-[#e4283c]", label: "Low Stock", value: v(has("low") + has("out")) },
        { icon: Gear, color: "text-[#012056]", label: "In Production", value: v(new Set((orders || []).filter((o) => ["production", "packaging"].includes(stageOf(o))).map((o) => o.product_id)).size) },
      ]} />

      <div className="no-scrollbar grid grid-flow-col gap-2 overflow-x-auto pb-1 max-lg:-mx-3 max-lg:auto-cols-[128px] max-lg:px-3 lg:grid-flow-row lg:grid-cols-8">
        {SHELVES.map((c) => { const on = f.shelf === c.name, n = all.filter((x) => x.i?.shelf === c.name).length; return (
          <button key={c.name} aria-pressed={on} onClick={() => setF({ ...f, shelf: on ? "" : c.name })} className={`group flex flex-col items-center rounded-xl border-b-4 px-1.5 pb-2 pt-2 text-center transition ${on ? "border-[#ff9a0a] bg-gradient-to-b from-[#0b44b8] to-[#01256a] text-white" : "border-transparent bg-[#f3f7ff] ring-1 ring-line hover:-translate-y-0.5 hover:ring-[#1d4fc4]"}`}>
            <img src={c.img} alt="" className="h-[74px] w-full object-contain transition duration-300 group-hover:scale-105 2xl:h-[100px]" />
            <b className="mt-1.5 whitespace-nowrap text-[14px] leading-tight 2xl:text-[16px]">{c.name}</b><span className="text-[12.5px]">({v(n)} Product{n === 1 ? "" : "s"})</span>
          </button>); })}
      </div>

      <div className="rounded-xl bg-white ring-1 ring-line">
        <div className="flex flex-wrap items-center gap-x-2 border-b border-line pr-2 lg:flex-nowrap">
          <div role="tablist" className="no-scrollbar flex min-w-0 flex-1 overflow-x-auto max-lg:basis-full">
            <Tab on={view === "all"} icon={List} onClick={() => setView("all")}>All Products ({v(all.length)})</Tab>
            <Tab on={view === "best"} icon={Star} tone="fill-[#012056] text-[#012056]" onClick={() => setView("best")}>Bestsellers</Tab>
            <Tab on={view === "new"} icon={Star} tone="fill-[#012056] text-[#012056]" onClick={() => setView("new")}>New Products</Tab>
            <Tab on={view === "promo"} icon={Gem} onClick={() => setView("promo")}>Promotions</Tab>
          </div>
          <div className="flex flex-wrap gap-2 max-lg:p-2 [&_.btn]:!min-h-[38px] [&_.btn]:!px-3.5 [&_.btn]:!text-[14px]">
            {can && <><button className="btn btn-primary" onClick={() => setEdit({ p: blank(), x: {} })}><Plus className="h-4 w-4" /> Add Product</button>
            <button className="btn btn-out" disabled={!!importing || !products} onClick={() => file.current?.click()}><Download className="h-4 w-4" /> {importing || "Import"}</button></>}
            <button className="btn btn-out" disabled={!list.length} onClick={exportCSV}><Upload className="h-4 w-4" /> Export</button>
            <button className="btn btn-out !px-2.5" onClick={() => setGrid(!grid)} aria-pressed={grid} aria-label={grid ? "Show as a list" : "Show as pictures"}>{grid ? <List className="h-5 w-5" /> : <LayoutGrid className="h-5 w-5" />}</button>
            <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => importCSV(e.target.files?.[0])} />
          </div>
        </div>
        <div className={`grid grid-cols-2 gap-2 p-2.5 ${sees ? "lg:grid-cols-[2fr_1fr_1fr_1.15fr_.9fr_auto]" : "lg:grid-cols-[2fr_1fr_1fr_.9fr_auto]"}`}>
          <label className="relative col-span-2 block lg:col-span-1"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" /><input className="input !min-h-[42px] !pl-10 !text-[14px]" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by product name, SKU or material…" aria-label="Search by product name, SKU or material" /></label>
          {select("shelf", "All Categories", same(SHELVES.map((x) => x.name)))}{select("mat", "All Materials", same(mats))}{sees && select("point", "All Production Points", same(points))}{select("level", "All Status", LEVELS)}
          <button className="btn btn-out !min-h-[42px] !text-[14px] max-lg:col-span-2" onClick={() => { setF(none); setQ(""); setView("all"); }}><RefreshCw className="h-4 w-4" /> Reset</button>
        </div>
        {grid && rows.length > 0 ? (
          <div className="grid grid-cols-2 gap-2.5 px-2.5 pb-2.5 md:grid-cols-3 xl:grid-cols-4">{rows.map(({ p, i, state }) => (
            <div key={p.id} id={`pr-${p.id}`} className={`overflow-hidden rounded-xl ring-1 ${p.id === fresh ? "bg-[#fff6d6] ring-[#fec300]" : "ring-line"}`}><button className="block aspect-[2/1] w-full overflow-hidden bg-mist" disabled={!can} onClick={() => setEdit({ p, x: i || {} })} aria-label={`Edit ${p.name}`}>{p.image_url && <img src={p.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />}</button>
              <div className="space-y-2 p-3"><div><b className="block leading-tight">{p.name}</b><span className="text-[13px] text-ink-3">SKU: {i?.sku || "—"}</span></div><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[14px] font-semibold">{cost(p)}</span><Status s={state} /></div>{can && acts(p, i)}</div></div>))}</div>
        ) : (
          <NavyTable flat min={1040} loading={!products} head={["#", "Product Image", "Product Name & SKU", "Category", "Material / Specification", `Price (${settings.currency})`, "Stock", ...(sees ? ["Production Point"] : []), "Status", ...(can ? ["Actions"] : [])]} empty={products && !rows.length ? (view === "promo" ? "No promotions yet. Tick “On promotion” on a product to show it here." : "No products match.") : undefined}>
            {rows.map(({ p, i, state, spec }, k) => (
              <tr key={p.id} id={`pr-${p.id}`} className={p.id === fresh ? "bg-[#fff0c4]" : "hover:bg-mist/50"}>
                <td className={`${TD} text-center font-bold`}>{at0 + k + 1}</td>
                <td className={`${TD} border-l`}><button className="mx-auto block h-[42px] w-[76px] overflow-hidden rounded-md bg-mist" disabled={!can} onClick={() => setEdit({ p, x: i || {} })} aria-label={`Edit ${p.name}`}>{p.image_url && <img src={p.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />}</button></td>
                <td className={`${TD} border-l`}><b className="block text-[14.5px] leading-tight">{p.name}</b><span className="text-[13px]">SKU: {i?.sku || "—"}</span></td>
                <td className={`${TD} border-l text-center`}>{chip(i?.shelf)}</td>
                <td className={`${TD} border-l text-[13.5px]`}>{spec || "—"}</td>
                <td className={`${TD} whitespace-nowrap border-l text-right tabular`}>{cost(p)}</td>
                <td className={`${TD} whitespace-nowrap border-l tabular`}>{i?.stock != null ? <span className="flex items-center gap-1.5"><Box className={`h-5 w-5 ${state.key === "ok" ? "text-[#15a02b]" : "text-[#e07a00]"}`} />{num(i.stock)} {i.stock_unit || "pcs"}</span> : !can ? "—" : <button className="text-[#1d4fc4] underline decoration-dotted underline-offset-4" onClick={() => setEdit({ p, x: i || {} })}>Set stock</button>}</td>
                {sees && <td className={`${TD} whitespace-nowrap border-l text-[13.5px]`}>{i?.production_point ? <span className="flex items-center gap-1.5"><Plant className={`h-[18px] w-[18px] ${TONE[i.production_point.split(" – ")[1]] || "text-[#1560e0]"}`} />{i.production_point}</span> : "—"}</td>}
                <td className={`${TD} border-l`}><Status s={state} /></td>
                {can && <td className={`${TD} border-l`}>{acts(p, i)}</td>}
              </tr>
            ))}
          </NavyTable>
        )}
        {rows.length > 0 && <Pager page={now} pages={pages} onPage={setPage} text={`Showing ${at0 + 1} – ${at0 + rows.length} of ${num(list.length)} products`} />}
      </div>
      {edit && <Editor value={edit.p} extra={edit.x} onClose={(id) => { setEdit(null); if (id) show(id); }} />}
    </div>
  );
}
