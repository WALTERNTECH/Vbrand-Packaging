"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import toast from "react-hot-toast";
import { AlertTriangle, Box, Boxes, Camera, Check, Copy, Download, Gem, Hourglass, LayoutGrid, List, Package, Pencil, Plus, RefreshCw, Search, Star, Trash2, Upload, Warehouse, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { uploadAsset } from "@/lib/upload";
import { savePoint, useAdmin, useCanProducts, useSeesPoints } from "@/lib/adminStore";
import { loadCatalog, useApp } from "@/lib/store";
import { CUSTOM_SIZE, money, num, readPrice, showsPrice } from "@/lib/format";
import { saveCatOrder, toneOf, useCats } from "@/lib/categories";
import { useDragOrder } from "@/components/admin/useDragOrder";
import { parseCSV } from "@/lib/clients";
import { stageOf, stockState, type ProductInfo, type StockState } from "@/lib/ops";
import { LOOKS, useShapes } from "@/lib/shapes";
import type { MaterialOpt, Mockup, Product, SizeOpt } from "@/lib/types";
import { Field, Sheet, Spinner } from "@/components/ui";
import { Act, NavyTable, PageHead, Pager, Stats, Tab, TD, TopSearch } from "@/components/admin/ui";
import { Gear, Plant } from "@/components/admin/icons";
import PointPick from "@/components/admin/PointPick";
import CategorySheet from "@/components/admin/CategorySheet";
import CategoryPicture, { catFit } from "@/components/admin/CategoryPicture";
import OptionPick from "@/components/admin/OptionPick";

const ShapePreview = dynamic(() => import("@/components/admin/ShapePreview"), { ssr: false, loading: () => <div className="skel h-[260px] rounded-xl" /> });
const used = (n: number, left: string) => (n ? `${n} product${n === 1 ? " uses" : "s use"} it. ${left}` : undefined);
const blank = (): Partial<Product> => ({ name: "", slug: "", category: "", tagline: "", description: "", image_url: "", gallery: [], mockup: "bag", unit_price: 0, unit_label: "pc", min_qty: 1, qty_step: 1, show_price: true, sizes: [], materials: [], lead_time: "7–10 working days", canvas_w: 900, canvas_h: 1300, active: true, featured: false, sort_order: 50 });
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Returns a message when it could not be saved. */
async function saveInfo(id: string, x: Partial<Record<keyof ProductInfo, any>>) {
  const t = (v: any) => (String(v ?? "").trim() || null), n = (v: any) => (v === "" || v == null ? null : Number(v));
  const { error } = await supabase.from("vb_product_admin").upsert({ product_id: id, sku: t(x.sku), shelf: t(x.shelf), spec: t(x.spec), stock: n(x.stock), stock_unit: t(x.stock_unit), low_at: n(x.low_at), promo: !!x.promo, shape_id: x.shape_id || null });
  if (!error) return savePoint("product_id", id, x.production_point);
  return error ? (error.message.includes("duplicate") ? "Another product already uses that SKU" : error.message) : null;
}

function Editor({ value, extra, onClose }: { value: Partial<Product>; extra: Partial<ProductInfo>; /** Gets the id of a product that was just added. */ onClose: (added?: string) => void }) {
  const sees = useSeesPoints();
  const [p, setP] = useState<Partial<Product>>(value);
  const [x, setX] = useState<Partial<Record<keyof ProductInfo, any>>>(extra);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Product, v: any) => setP((x) => ({ ...x, [k]: v }));
  const isNew = !value.id, cats = useCats(), settings = useApp((s) => s.settings), shapes = useShapes(), info = useAdmin((s) => s.info), [turn, setTurn] = useState(false);
  const cat = cats.find((c) => c.name === x.shelf), shape = shapes.find((s) => s.id === x.shape_id) || shapes.find((s) => s.look === p.mockup);
  const shopNames = [...new Set((useAdmin((s) => s.products) || []).map((q) => q.category))].sort();
  // what a customer will read on the product, kept in step with the boxes below
  const sized = (p.sizes || []).filter((s) => s.label?.trim() && s.label !== CUSTOM_SIZE).map((s) => readPrice(s.unit_price) ?? readPrice(p.unit_price) ?? 0), from = Math.min(...(sized.length ? sized : [readPrice(p.unit_price) ?? 0]).filter((n) => n > 0));
  const odd = (v: unknown) => Number.isNaN(readPrice(v)), wrong = "!border-[#e4101c] !bg-[#fff5f5]";
  // nothing typed here is lost by closing the form
  const [start, setStart] = useState(() => JSON.stringify([value, extra])), dirty = JSON.stringify([p, x]) !== start, [leaving, setLeaving] = useState(false);
  const close = () => (dirty ? setLeaving(true) : onClose());
  useEffect(() => { if (!dirty) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener("beforeunload", h); return () => window.removeEventListener("beforeunload", h); }, [dirty]);
  const reads = showsPrice(p as Product, settings) && Number.isFinite(from) ? `${new Set(sized).size > 1 ? "From " : ""}${money(from, settings.currency)} per ${p.unit_label || "pc"}` : "Get a Custom Quote";
  /** Saves one change to the category or shape list. The list is shared, so this does not wait for Save changes. */
  async function keep(ask: PromiseLike<{ data: any; error: { message: string } | null }>, what: string, done: string) {
    const { data, error } = await ask;
    if (error || !data?.length) { toast.error(/duplicate/.test(error?.message || "") ? `There is already a ${what} with that name` : error?.message || "That could not be saved. Refresh the page and try again."); return null; }
    await useAdmin.getState().loadProducts(); toast.success(done); return data[0] as { id: string };
  }
  /** Follows a change that is already stored, so the form does not ask to save it again. */
  const follow = (k: "shelf" | "shape_id", was: string | undefined, now: string | null) => { const swap = (o: any) => (was && o[k] === was ? { ...o, [k]: now } : o); setX(swap); setStart((s) => { const [a, b] = JSON.parse(s); return JSON.stringify([a, swap(b)]); }); };
  async function saveCat(d: { id: string; name: string }) {
    const name = d.name.trim(), t = supabase.from("vb_categories"), mine = d.id === cat?.id;
    const r = await keep(d.id ? t.update({ name }).eq("id", d.id).select("id") : t.insert({ name, tone: cats.length, sort: Math.max(0, ...cats.map((c) => c.sort)) + 10 }).select("id"), "category", d.id ? `Renamed to ${name}` : `${name} added`);
    if (r && !d.id) setX((o) => ({ ...o, shelf: name })); else if (r && mine) follow("shelf", cat?.name, name);
    return !!r;
  }
  async function saveShape(d: { id: string; name: string; look: string }) {
    const name = d.name.trim(), look = d.look as Mockup, t = supabase.from("vb_shapes");
    const r = await keep(d.id ? t.update({ name, look }).eq("id", d.id).select("id") : t.insert({ name, look, sort: Math.max(0, ...shapes.map((s) => s.sort)) + 10 }).select("id"), "shape", d.id ? `${name} saved` : `${name} added`);
    if (r && !d.id) { setX((o) => ({ ...o, shape_id: r.id })); set("mockup", look); } else if (r && d.id === shape?.id) set("mockup", look);
    return !!r;
  }

  async function onImage(files: FileList | null, gallery = false) {
    const f = files?.[0]; if (!f) return;
    try {
      const url = await uploadAsset(f);
      if (gallery) set("gallery", [...(p.gallery || []), url]);
      else setP((x) => ({ ...x, image_url: url, gallery: x.gallery?.length ? x.gallery : [url] }));
    } catch (e: any) { toast.error(e.message || "Upload failed"); }
  }

  async function save() {
    if (!p.name?.trim()) return toast.error("Add a name");
    if (!x.shelf && !p.category?.trim()) return toast.error("Choose a category");
    const names = (p.sizes || []).map((s) => s.label?.trim().toLowerCase()).filter(Boolean); if (new Set(names).size < names.length) return toast.error("Two sizes have the same name");
    const where = odd(p.unit_price) ? "the price" : (p.sizes || []).some((s) => odd(s.unit_price)) ? "a size price" : (p.materials || []).some((m) => odd(m.add)) ? "a material extra" : "";
    if (where) { setLeaving(false); setTimeout(() => document.querySelector<HTMLElement>("[data-odd=true]")?.focus(), 50); return toast.error(`Check ${where}. Type only the number, like 6.50`); }
    setBusy(true);
    const row = {
      ...p,
      slug: p.slug?.trim() || slugify(p.name!), category: p.category?.trim() || x.shelf,
      unit_price: readPrice(p.unit_price) ?? 0, min_qty: Number(p.min_qty) || 1, qty_step: Math.max(1, Math.round(Number(p.qty_step)) || 1),
      canvas_w: Number(p.canvas_w) || 900, canvas_h: Number(p.canvas_h) || 1300, sort_order: Number(p.sort_order) || 0,
      sizes: (p.sizes || []).filter((s) => cutAt(s.label || "")[1].trim()).map((s) => ({ label: s.label.trim(), unit_price: readPrice(s.unit_price) })),
      materials: (p.materials || []).filter((m) => m.label?.trim()).map((m) => ({ label: m.label.trim(), add: readPrice(m.add) ?? 0 })),
    };
    delete (row as any).created_at; delete (row as any).updated_at;
    const { data, error } = await (isNew ? supabase.from("vb_products").insert(row) : supabase.from("vb_products").update(row).eq("id", p.id!)).select("id, unit_price").single();
    if (error) { setBusy(false); return toast.error(error.message.includes("duplicate") ? "Another product already uses that link name" : error.message); }
    const more = await saveInfo(data.id, { ...x, shape_id: useAdmin.getState().shapes ? shape?.id : x.shape_id });
    setBusy(false);
    if (more) { toast.error(more); if (isNew) { await useAdmin.getState().loadProducts(); onClose(data.id); } return; }
    toast.success(`${isNew ? "Product added" : "Saved"}. Customers see: ${reads}`, { duration: 5000 });
    await Promise.all([useAdmin.getState().loadProducts(), loadCatalog()]);
    onClose(isNew ? data.id : undefined);
  }

  const mats = (p.materials || []) as MaterialOpt[], sizes = (p.sizes || []) as SizeOpt[], own = sizes.find((s) => s.label === CUSTOM_SIZE);
  const cutAt = (label: string) => { const i = label.indexOf(" · "); return i < 0 ? ["", label] : [label.slice(0, i), label.slice(i + 3)]; };
  const setSize = (i: number, v: Partial<SizeOpt>) => set("sizes", sizes.map((s, j) => (j === i ? { ...s, ...v } : s)));
  const addSize = () => { const list = sizes.filter((s) => s !== own), last = list[list.length - 1], g = last ? cutAt(last.label)[0] : ""; set("sizes", [...list, { label: g ? `${g} · ` : "", unit_price: null }, ...(own ? [own] : [])]); };
  const head = "text-[13px] font-semibold text-ink-3";

  return (
    <Sheet open onClose={close} side="right" wide title={isNew ? "New product" : p.name}>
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
              <OptionPick label="Category" what="category" value={cat?.id} shown={x.shelf || ""} list={cats.map((c) => ({ id: c.id, name: c.name, image: c.image_url, note: used(Object.values(info).filter((i) => i.shelf === c.name).length, "They will stay, without a category.") }))}
                onPick={(o) => setX((q) => ({ ...q, shelf: o.name }))} onSave={saveCat}
                onDelete={async (o) => { const r = await keep(supabase.from("vb_categories").delete().eq("id", o.id).select("id"), "category", `${o.name} deleted`); if (r) follow("shelf", o.name, null); return !!r; }} />
              <Field label="Name in the shop menu" hint="Customers filter by this. Blank = same as the category"><input className="input" list="shop-names" value={p.category} onChange={(e) => set("category", e.target.value)} placeholder={x.shelf || "e.g. Bread & Bakery"} /><datalist id="shop-names">{shopNames.map((n) => <option key={n} value={n} />)}</datalist></Field>
              <OptionPick label="3D preview shape" what="shape" value={shape?.id} shown={LOOKS.find((l) => l.v === p.mockup)?.l} looks={LOOKS} list={shapes.map((s) => ({ id: s.id, name: s.name, look: s.look, note: used(Object.values(info).filter((i) => i.shape_id === s.id).length, "They keep the same 3D look.") }))}
                onPick={(o) => { setX((q) => ({ ...q, shape_id: o.id })); set("mockup", o.look); }} onSave={saveShape}
                onDelete={async (o) => { const r = await keep(supabase.from("vb_shapes").delete().eq("id", o.id).select("id"), "shape", `${o.name} deleted`); if (r) follow("shape_id", o.id, null); return !!r; }}
                below={<button type="button" className="mt-1 flex min-h-11 items-center gap-2 text-[15px] font-semibold text-[#1450c8]" aria-expanded={turn} onClick={() => setTurn(!turn)}><Box className="h-5 w-5" /> {turn ? "Hide the 3D preview" : "See it in 3D"}</button>} />
              {turn && <div className="sm:col-span-2"><ShapePreview look={p.mockup || "bag"} name={p.name || ""} aspect={Math.min(2.5, Math.max(0.4, (Number(p.canvas_w) || 900) / (Number(p.canvas_h) || 1300)))} /></div>}
            </div>
          </div>
        </div>
        <section className="grid gap-3 rounded-2xl bg-[#fff8e0] p-4 sm:grid-cols-3">
          <div className="text-[15px] font-bold sm:col-span-3">Staff only <span className="font-normal text-ink-3">· customers never see this</span></div>
          <Field label="SKU"><input className="input" value={x.sku || ""} onChange={(e) => setX({ ...x, sku: e.target.value })} placeholder="e.g. BB-001" /></Field>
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

        <section className="grid gap-3 rounded-2xl bg-mist p-4 sm:grid-cols-3">
          <Field label={`Price (${settings.currency})`}><input className={`input ${odd(p.unit_price) ? wrong : ""}`} data-odd={odd(p.unit_price)} inputMode="decimal" placeholder="e.g. 6.50" value={Number(p.unit_price) === 0 && typeof p.unit_price === "number" ? "" : p.unit_price ?? ""} onChange={(e) => set("unit_price", e.target.value)} />{odd(p.unit_price) && <span role="alert" className="mt-1.5 block text-[14px] font-medium text-[#c30d18]">Type only the number, like 6.50</span>}</Field>
          <Field label="Per"><input className="input" value={p.unit_label} onChange={(e) => set("unit_label", e.target.value)} placeholder="pc / kg" /></Field>
          <Field label="Sold in multiples of" hint={Number(p.qty_step) > 1 ? `Customers can order ${[1, 2, 3].map((n) => num(n * Number(p.qty_step))).join(", ")}…` : "1 = any quantity"}><input className="input" inputMode="numeric" value={p.qty_step ?? ""} onChange={(e) => set("qty_step", e.target.value.replace(/\D/g, "").slice(0, 7))} /></Field>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-white p-3.5 ring-1 ring-line sm:col-span-3"><input type="checkbox" className="mt-0.5 h-5 w-5 accent-[#1450f0]" checked={p.show_price !== false} onChange={(e) => set("show_price", e.target.checked)} /><span><b className="block text-[15.5px]">Show the price to customers</b><span className="text-[14.5px] text-ink-2">They see: <b className="text-[#0b2a86]">{reads}</b>{p.show_price !== false && settings.show_prices !== false && !Number.isFinite(from) && ". Type a price above to show it."}{settings.show_prices === false && p.show_price !== false && ". Prices are switched off for the whole site in Settings."}</span></span></label>
        </section>

        <section>
          <h3 className="text-[17px] font-bold">Sizes</h3><p className="mb-3 text-[14.5px] text-ink-2">The group is the heading above the sizes, such as 600g or Large. Leave it blank if you don&apos;t need one. A blank price uses the price above.</p>
          <div className="space-y-2">
            {sizes.some((s) => s !== own) && <div className={`grid grid-cols-[1fr_1.4fr_90px_36px] gap-2 sm:grid-cols-[1fr_1.6fr_120px_40px] ${head}`}><span>Group</span><span>Size</span><span>Price per {p.unit_label || "pc"}</span><span /></div>}
            {sizes.map((s, i) => { if (s === own) return null; const [g, n] = cutAt(s.label); return (
              <div key={i} className="grid grid-cols-[1fr_1.4fr_90px_36px] gap-2 sm:grid-cols-[1fr_1.6fr_120px_40px]">
                <input className="input" aria-label="Group" placeholder="600g" value={g} onChange={(e) => { const v = e.target.value.replace("·", ""); setSize(i, { label: v ? `${v} · ${n}` : n }); }} />
                <input className="input" aria-label="Size" placeholder="e.g. 8.5 × 17 in" value={n} onChange={(e) => setSize(i, { label: g ? `${g} · ${e.target.value}` : e.target.value })} />
                <input className={`input ${odd(s.unit_price) ? wrong : ""}`} data-odd={odd(s.unit_price)} aria-label="Price of this size" inputMode="decimal" placeholder={String(p.unit_price || "")} value={s.unit_price ?? ""} onChange={(e) => setSize(i, { unit_price: e.target.value as any })} />
                <button type="button" className="grid h-11 place-items-center rounded-lg text-ink-2 hover:bg-bad/10 hover:text-bad" onClick={() => set("sizes", sizes.filter((_, j) => j !== i))} aria-label={`Remove ${s.label || "this size"}`}><X className="h-4 w-4" /></button>
              </div>); })}
            <button type="button" className="btn btn-soft" onClick={addSize}><Plus className="h-4 w-4" /> Add size</button>
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-3 text-[15px] font-semibold"><input type="checkbox" className="h-5 w-5 accent-[#1450f0]" checked={!!own} onChange={(e) => set("sizes", e.target.checked ? [...sizes, { label: CUSTOM_SIZE, unit_price: null }] : sizes.filter((s) => s !== own))} /> Let customers type their own size <span className="font-normal text-ink-3">(you confirm that price)</span></label>
        </section>

        <section>
          <h3 className="text-[17px] font-bold">Materials</h3><p className="mb-3 text-[14.5px] text-ink-2">The extra is added to the price of each {p.unit_label || "pc"}. Leave it blank if it costs the same.</p>
          <div className="space-y-2">
            {mats.map((m, i) => <div key={i} className="grid grid-cols-[1fr_110px_36px] gap-2 sm:grid-cols-[1fr_160px_40px]">
              <input className="input" aria-label="Material" placeholder="e.g. LDPE clear, 30 micron" value={m.label} onChange={(e) => set("materials", mats.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} />
              <input className={`input ${odd(m.add) ? wrong : ""}`} data-odd={odd(m.add)} aria-label="Extra price" inputMode="decimal" placeholder="+ Extra" value={m.add || ""} onChange={(e) => set("materials", mats.map((y, j) => (j === i ? { ...y, add: e.target.value as any } : y)))} />
              <button type="button" className="grid h-11 place-items-center rounded-lg text-ink-2 hover:bg-bad/10 hover:text-bad" onClick={() => set("materials", mats.filter((_, j) => j !== i))} aria-label={`Remove ${m.label || "this material"}`}><X className="h-4 w-4" /></button>
            </div>)}
            <button type="button" className="btn btn-soft" onClick={() => set("materials", [...mats, { label: "", add: null }])}><Plus className="h-4 w-4" /> Add material</button>
          </div>
        </section>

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
          {leaving ? <div role="alertdialog" aria-label="Changes not saved" className="flex w-full flex-wrap items-center gap-2"><b className="mr-auto text-[16px]">Save your changes?</b><button autoFocus className="btn btn-primary" onClick={save} disabled={busy}>{busy && <Spinner />} {isNew ? "Add product" : "Save"}</button><button className="btn btn-out" onClick={() => onClose()} disabled={busy}>Don&apos;t save</button><button className="btn btn-out" onClick={() => setLeaving(false)} disabled={busy}>Keep editing</button></div>
            : <><button className="btn btn-primary flex-1" onClick={save} disabled={busy}>{busy && <Spinner />} {isNew ? "Add product" : "Save changes"}</button>
          <button className="btn btn-out" onClick={close}>Cancel</button></>}
        </div>
      </div>
    </Sheet>
  );
}


const PER = 6;
const LEVELS: [StockState["key"], string][] = [["ok", "In Stock"], ["low", "Low Stock"], ["out", "Out of Stock"], ["making", "In Production"], ["order", "Made to Order"], ["hidden", "Hidden"]];
const COLS = ["SKU", "Name", "Category", "Group", "Material / Specification", "Price", "Unit", "Show Price", "Multiples Of", "Stock", "Stock Unit", "Low Stock At", "Production Point"];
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
  const [grid, setGrid] = useState(false), cats = useCats(), [managing, setManaging] = useState(false), [pic, setPic] = useState("");
  const drag = useDragOrder(cats.map((c) => c.id), async (ids) => { const bad = await saveCatOrder(ids); if (bad) toast.error(bad); else toast.success("New order saved"); }, true), moves = can && cats.length > 1;
  const [page, setPage] = useState(1);
  const [importing, setImporting] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { const at = new URLSearchParams(window.location.search); if (can && at.has("add")) setEdit({ p: blank(), x: {} }); if (can && at.has("cats")) setManaging(true); setQ(new URLSearchParams(window.location.search).get("q") || ""); }, []); // eslint-disable-line react-hooks/exhaustive-deps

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
    const body = list.map(({ p, i }) => [i?.sku, p.name, p.category, i?.shelf, i?.spec, p.unit_price, p.unit_label, p.show_price === false ? "No" : "Yes", p.qty_step, i?.stock, i?.stock_unit, i?.low_at, ...(sees ? [i?.production_point] : [])]), cols = sees ? COLS : COLS.slice(0, -1);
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
      const row = { name, ...(g("Category") ? { category: g("Category") } : {}), ...(no("Price") != null ? { unit_price: no("Price")! } : {}), ...(g("Unit") ? { unit_label: g("Unit") } : {}), ...(g("Show Price") ? { show_price: !/^(no|false|0)$/i.test(g("Show Price")!) } : {}), ...(no("Multiples Of") ? { qty_step: Math.max(1, Math.round(no("Multiples Of")!)) } : {}) };
      const { data, error } = old ? await supabase.from("vb_products").update(row).eq("id", old.p.id).select("id").single() : await supabase.from("vb_products").insert({ ...blank(), slug: slugify(name), active: false, category: g("Group") || "Other", ...row }).select("id").single();
      if (error) { failed++; continue; }
      const pickd = (c: string, was: unknown) => (g(c) === undefined ? was : g(c));
      const bad = await saveInfo(data.id, { sku: pickd("SKU", old?.i?.sku), shelf: pickd("Group", old?.i?.shelf), spec: pickd("Material / Specification", old?.i?.spec), stock: g("Stock") === undefined ? old?.i?.stock : no("Stock"), stock_unit: pickd("Stock Unit", old?.i?.stock_unit), low_at: g("Low Stock At") === undefined ? old?.i?.low_at : no("Low Stock At"), production_point: pickd("Production Point", old?.i?.production_point), promo: old?.i?.promo, shape_id: old?.i?.shape_id });
      if (bad) failed++; else if (old) changed++; else added++;
    }
    setImporting(""); await refresh();
    toast[failed ? "error" : "success"](`${added} added, ${changed} updated${failed ? `, ${failed} could not be saved` : ""}`);
  }
  const select = (k: keyof typeof none, label: string, opts: [string, string][]) => <select className="input !min-h-[42px] !text-[14px]" aria-label={label} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}><option value="">{label}</option>{opts.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>;
  const same = (l: string[]) => l.map((x) => [x, x] as [string, string]);
  const cost = (p: Product) => (Number(p.unit_price) ? `${Number(p.unit_price).toLocaleString("en-KE", { minimumFractionDigits: 2 })} / ${p.unit_label}` : "On quote");
  const chip = (name?: string | null) => <span className={`inline-block min-w-[104px] whitespace-nowrap rounded-md px-2.5 py-1 text-center text-[13.5px] font-semibold ${toneOf(cats.find((x) => x.name === name))}`}>{name || "No category"}</span>;
  const Status = ({ s: x }: { s: StockState }) => <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[13.5px] font-semibold ${x.chip}`}>{x.key === "ok" ? <Check className="h-4 w-4 text-[#15892b]" strokeWidth={3} /> : x.key === "making" ? <Hourglass className="h-4 w-4 text-[#c77700]" /> : null}{x.label}</span>;
  const acts = (p: Product, i?: ProductInfo) => confirm === p.id ? <span className="flex items-center gap-3 text-sm"><button className="font-semibold text-bad" onClick={() => remove(p)}>Delete</button><button className="text-ink-3" onClick={() => setConfirm(null)}>Keep</button></span> : <span className="flex justify-center gap-1"><Act icon={Pencil} label={`Edit ${p.name}`} onClick={() => setEdit({ p, x: i || {} })} /><Act icon={Copy} label={`Duplicate ${p.name}`} onClick={() => copy(p, i)} /><Act icon={Trash2} tone="bad" label={`Delete ${p.name}`} onClick={() => setConfirm(p.id)} /></span>;

  return (
    <div className="fit-z space-y-2.5">
      <PageHead icon={Box} title="Products" sub="Manage your packaging products, specifications, pricing and stock." search={<TopSearch value={q} onChange={setQ} placeholder="Search products (name, SKU, category)…" />} />
      <Stats flip items={[
        { icon: Box, label: "Total Products", value: v(all.length) },
        { icon: Boxes, color: "text-[#15a02b]", label: "Categories", value: v(cats.length) },
        ...(sees ? [{ icon: Warehouse, color: "text-[#1238a4]", label: "Production Points", value: v(points.length) }] : []),
        { icon: Package, color: "fill-[#f08a00] text-white !h-10 !w-10", label: "In Stock", value: v(has("ok")) },
        { icon: AlertTriangle, color: "text-[#e4283c]", label: "Low Stock", value: v(has("low") + has("out")) },
        { icon: Gear, color: "text-[#012056]", label: "In Production", value: v(new Set((orders || []).filter((o) => ["production", "packaging"].includes(stageOf(o))).map((o) => o.product_id)).size) },
      ]} />

      {moves && <p className="!-mb-1 text-[13.5px] text-ink-2"><span className="lg:hidden">Press and hold a category, then drag it to change the order.</span><span className="max-lg:hidden">Drag a category to change the order.</span></p>}
      <div ref={drag.box} className="no-scrollbar grid grid-flow-col gap-2 overflow-x-auto pb-1 max-lg:-mx-3 max-lg:auto-cols-[128px] max-lg:px-3 lg:grid-flow-row lg:grid-cols-8">
        {cats.map((c) => { const on = f.shelf === c.name, n = all.filter((x) => x.i?.shelf === c.name).length; return (
          <div key={c.id} {...drag.item(c.id)} className={`relative ${moves ? "drag-hold lg:cursor-grab" : ""}`}><button aria-pressed={on} {...(moves ? drag.grip(c.id) : {})} onClick={() => setF({ ...f, shelf: on ? "" : c.name })} className={`group flex h-full w-full flex-col items-center rounded-xl border-b-4 px-1.5 pb-2 pt-2 text-center transition ${on ? "border-[#ff9a0a] bg-gradient-to-b from-[#0b44b8] to-[#01256a] text-white" : "border-transparent bg-[#f3f7ff] ring-1 ring-line hover:-translate-y-0.5 hover:ring-[#1d4fc4]"}`}>
            {c.image_url ? <img src={c.image_url} alt="" draggable={false} className={`h-[74px] w-full rounded-lg transition duration-300 group-hover:scale-105 2xl:h-[100px] ${catFit(c.image_url)}`} /> : <span className="grid h-[74px] w-full place-items-center 2xl:h-[100px]"><Box className={`h-12 w-12 ${on ? "text-white" : "text-[#1560e0]"}`} strokeWidth={1.5} /></span>}
            <b className="mt-1.5 line-clamp-2 max-w-full break-words text-[14px] leading-tight 2xl:text-[16px]">{c.name}</b><span className="text-[12.5px]">({v(n)} Product{n === 1 ? "" : "s"})</span>
          </button>{can && <button type="button" className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-full bg-white text-[#0b3fb0] shadow-md ring-1 ring-line before:absolute before:-inset-1 hover:bg-[#0b3fb0] hover:text-white" aria-label={`Change the picture of ${c.name}`} title="Change the picture" onClick={() => setPic(c.id)}><Camera className="h-[18px] w-[18px]" /></button>}</div>); })}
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
            <button className="btn btn-out" onClick={() => setManaging(true)}><Boxes className="h-4 w-4" /> Categories</button>
            <button className="btn btn-out" disabled={!!importing || !products} onClick={() => file.current?.click()}><Download className="h-4 w-4" /> {importing || "Import"}</button></>}
            <button className="btn btn-out" disabled={!list.length} onClick={exportCSV}><Upload className="h-4 w-4" /> Export</button>
            <button className="btn btn-out !px-2.5" onClick={() => setGrid(!grid)} aria-pressed={grid} aria-label={grid ? "Show as a list" : "Show as pictures"}>{grid ? <List className="h-5 w-5" /> : <LayoutGrid className="h-5 w-5" />}</button>
            <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => importCSV(e.target.files?.[0])} />
          </div>
        </div>
        <div className={`grid grid-cols-2 gap-2 p-2.5 ${sees ? "lg:grid-cols-[2fr_1fr_1fr_1.15fr_.9fr_auto]" : "lg:grid-cols-[2fr_1fr_1fr_.9fr_auto]"}`}>
          <label className="relative col-span-2 block lg:col-span-1"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" /><input className="input !min-h-[42px] !pl-10 !text-[14px]" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by product name, SKU or material…" aria-label="Search by product name, SKU or material" /></label>
          {select("shelf", "All Categories", same(cats.map((x) => x.name)))}{select("mat", "All Materials", same(mats))}{sees && select("point", "All Production Points", same(points))}{select("level", "All Status", LEVELS)}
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
                <td className={`${TD} whitespace-nowrap border-l text-right tabular`}>{cost(p)}{Number(p.unit_price) > 0 && !showsPrice(p, settings) && <span className="block text-[12.5px] text-ink-3">Hidden from customers</span>}</td>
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
      {pic && <CategoryPicture id={pic} onClose={() => setPic("")} />}
      {managing && <CategorySheet onClose={() => setManaging(false)} />}
      {edit && <Editor value={edit.p} extra={edit.x} onClose={(id) => { setEdit(null); if (id) show(id); }} />}
    </div>
  );
}
