"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { Plus, Trash2, Upload, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { loadCatalog, useApp } from "@/lib/store";
import { money, num } from "@/lib/format";
import type { MaterialOpt, Mockup, Product, SizeOpt } from "@/lib/types";
import { Badge, Field, Sheet, Spinner } from "@/components/ui";

const MOCKUPS: { v: Mockup; l: string }[] = [{ v: "bag", l: "Bag (bread / food)" }, { v: "pouch", l: "Stand-up pouch" }, { v: "label", l: "Label on jar" }, { v: "roll", l: "Roll film" }, { v: "box", l: "Box" }];
const blank = (): Partial<Product> => ({ name: "", slug: "", category: "", tagline: "", description: "", image_url: "", gallery: [], mockup: "bag", unit_price: 0, unit_label: "pc", min_qty: 1000, qty_step: 1000, sizes: [], materials: [], lead_time: "7–10 working days", canvas_w: 900, canvas_h: 1300, active: true, featured: false, sort_order: 50 });
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function uploadAsset(file: File) {
  const path = `products/${Date.now()}-${file.name.replace(/[^\w.]+/g, "")}`;
  const { error } = await supabase.storage.from("vb-assets").upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw error;
  return supabase.storage.from("vb-assets").getPublicUrl(path).data.publicUrl;
}

function Editor({ value, onClose }: { value: Partial<Product>; onClose: () => void }) {
  const [p, setP] = useState<Partial<Product>>(value);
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
    const q = isNew ? supabase.from("vb_products").insert(row) : supabase.from("vb_products").update(row).eq("id", p.id!);
    const { error } = await q;
    setBusy(false);
    if (error) return toast.error(error.message.includes("duplicate") ? "Another product already uses that link name" : error.message);
    toast.success(isNew ? "Product added" : "Product saved");
    await Promise.all([useAdmin.getState().loadProducts(), loadCatalog()]);
    onClose();
  }

  const rows = <T extends SizeOpt | MaterialOpt>(k: "sizes" | "materials", list: T[], priceKey: "unit_price" | "add", priceLabel: string) => (
    <div className="space-y-2">
      {list.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_120px_40px] gap-2">
          <input className="input" value={r.label} onChange={(e) => set(k, list.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="Label" aria-label="Label" />
          <input className="input" inputMode="decimal" value={(r as any)[priceKey] ?? ""} onChange={(e) => set(k, list.map((x, j) => (j === i ? { ...x, [priceKey]: e.target.value } : x)))} placeholder={priceLabel} aria-label={priceLabel} />
          <button className="btn btn-line btn-icon" onClick={() => set(k, list.filter((_, j) => j !== i))} aria-label="Remove"><X className="h-4 w-4" /></button>
        </div>
      ))}
      <button className="btn btn-soft btn-sm" onClick={() => set(k, [...list, { label: "", [priceKey]: "" } as any])}><Plus className="h-4 w-4" /> Add {k === "sizes" ? "size" : "material"}</button>
    </div>
  );

  return (
    <Sheet open onClose={onClose} side="right" wide title={isNew ? "New product" : p.name}>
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
          <Field label="Minimum qty"><input className="input" inputMode="numeric" value={p.min_qty ?? ""} onChange={(e) => set("min_qty", e.target.value)} /></Field>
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
          <button className="btn btn-line" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Sheet>
  );
}

export default function ProductsAdmin() {
  const products = useAdmin((s) => s.products);
  const settings = useApp((s) => s.settings);
  const [edit, setEdit] = useState<Partial<Product> | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  async function toggle(p: Product) {
    const { error } = await supabase.from("vb_products").update({ active: !p.active }).eq("id", p.id);
    if (error) return toast.error(error.message);
    await Promise.all([useAdmin.getState().loadProducts(), loadCatalog()]);
    toast.success(p.active ? "Hidden from customers" : "Visible to customers");
  }
  async function remove(p: Product) {
    const { error } = await supabase.from("vb_products").delete().eq("id", p.id);
    if (error) return toast.error(error.message);
    setConfirm(null);
    await Promise.all([useAdmin.getState().loadProducts(), loadCatalog()]);
    toast.success("Product deleted");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="display-md text-[30px] lg:text-[38px]">Products & prices</h1><p className="text-ink-3">Changes show in the customer app straight away.</p></div>
        <button className="btn btn-primary btn-sm" onClick={() => setEdit(blank())}><Plus className="h-4 w-4" /> Add product</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {(products || []).map((p) => (
          <article key={p.id} className={`overflow-hidden rounded-[18px] bg-white border border-ink shadow-[3px_3px_0_#191919] ${p.active ? "" : "opacity-60"}`}>
            <button className="block w-full text-left" onClick={() => setEdit(p)}>
              <div className="aspect-[5/3] bg-mist">{p.image_url && <img src={p.image_url} alt="" className="h-full w-full object-cover" />}</div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2"><div className="font-bold">{p.name}</div>{!p.active ? <Badge>Hidden</Badge> : p.featured ? <Badge tone="gold">Popular</Badge> : null}</div>
                <div className="text-sm text-ink-3">{p.category}</div>
                <div className="mt-2 text-sm"><b className="tabular">{money(p.unit_price, settings.currency)}</b> <span className="text-ink-3">/ {p.unit_label} · min {num(p.min_qty)} · {p.sizes.length} sizes · {p.materials.length} materials</span></div>
              </div>
            </button>
            <div className="flex items-center justify-between border-t border-line px-4 py-2.5">
              <button className="text-sm font-semibold text-blue" onClick={() => toggle(p)}>{p.active ? "Hide" : "Show"}</button>
              {confirm === p.id ? (
                <span className="flex items-center gap-2 text-sm"><button className="font-semibold text-bad" onClick={() => remove(p)}>Delete</button><button className="text-ink-3" onClick={() => setConfirm(null)}>Keep</button></span>
              ) : <button className="text-ink-3 hover:text-bad" onClick={() => setConfirm(p.id)} aria-label="Delete product"><Trash2 className="h-4 w-4" /></button>}
            </div>
          </article>
        ))}
      </div>
      {edit && <Editor value={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
