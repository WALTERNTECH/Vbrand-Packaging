"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { Plus, Trash2, Upload, X, Box, Eye, EyeOff, Pencil, Search, Tags } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { uploadAsset } from "@/lib/upload";
import { useAdmin } from "@/lib/adminStore";
import { loadCatalog, useApp } from "@/lib/store";
import { num } from "@/lib/format";
import type { MaterialOpt, Mockup, Product, SizeOpt } from "@/lib/types";
import { Field, Sheet, Spinner } from "@/components/ui";
import { Act, NavyTable, PageHead, Stats, TD } from "@/components/admin/ui";

const MOCKUPS: { v: Mockup; l: string }[] = [{ v: "bag", l: "Bag (bread / food)" }, { v: "pouch", l: "Stand-up pouch" }, { v: "label", l: "Label on jar" }, { v: "roll", l: "Roll film" }, { v: "box", l: "Box" }];
const blank = (): Partial<Product> => ({ name: "", slug: "", category: "", tagline: "", description: "", image_url: "", gallery: [], mockup: "bag", unit_price: 0, unit_label: "pc", min_qty: 1000, qty_step: 1000, sizes: [], materials: [], lead_time: "7–10 working days", canvas_w: 900, canvas_h: 1300, active: true, featured: false, sort_order: 50 });
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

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
          <button className="btn btn-out btn-icon" onClick={() => set(k, list.filter((_, j) => j !== i))} aria-label="Remove"><X className="h-4 w-4" /></button>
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
          <button className="btn btn-out" onClick={onClose}>Cancel</button>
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
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [shown, setShown] = useState("");
  const t = q.trim().toLowerCase();
  const list = (products || []).filter((p) => (!cat || p.category === cat) && (!shown || p.active === (shown === "on")) && (!t || [p.name, p.category].some((v) => v?.toLowerCase().includes(t))));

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
      <PageHead icon={Box} title="Products" sub="Changes show on the website straight away.">
        <button className="btn btn-primary" onClick={() => setEdit(blank())}><Plus className="h-4 w-4" /> Add Product</button>
      </PageHead>
      <Stats items={[
        { icon: Box, label: "Total Products", value: products ? num(products.length) : "…" },
        { icon: Eye, label: "On the Website", value: products ? num(products.filter((p) => p.active).length) : "…" },
        { icon: EyeOff, label: "Hidden", value: products ? num(products.filter((p) => !p.active).length) : "…" },
        { icon: Tags, label: "Categories", value: products ? num(new Set(products.filter((p) => p.active).map((p) => p.category)).size) : "…" },
      ]} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-[2fr_1fr_1fr]">
        <label className="relative col-span-2 block lg:col-span-1"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" /><input className="input !pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by Product or Category…" /></label>
        <select className="input" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All Categories</option>{[...new Set((products || []).map((p) => p.category))].sort().map((c) => <option key={c}>{c}</option>)}</select>
        <select className="input" aria-label="Shown on the website" value={shown} onChange={(e) => setShown(e.target.value)}><option value="">All Products</option><option value="on">On the website</option><option value="off">Hidden</option></select>
      </div>
      <NavyTable min={820} loading={!products} head={["#", "Product", "Category", "Sizes", `Price (${settings.currency})`, "Website", "Actions"]} empty={products && !list.length ? "No products match." : undefined}>
        {list.map((p, i) => (
          <tr key={p.id} className="hover:bg-mist/50">
            <td className={`${TD} text-center font-bold`}>{i + 1}</td>
            <td className={`${TD} border-l`}><button className="flex items-center gap-3 text-left" onClick={() => setEdit(p)}><span className="block h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-mist">{p.image_url && <img src={p.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />}</span><span><span className="block text-[15px] font-bold">{p.name}</span>{p.featured && <span className="text-[12px] font-semibold text-[#1d4fc4]">Popular</span>}</span></button></td>
            <td className={`${TD} border-l`}><span className="rounded-md bg-[#ffd84a] px-2 py-0.5 text-[12px] font-semibold text-[#0b1d45]">{p.category}</span></td>
            <td className={`${TD} max-w-[260px] border-l text-ink-2`}>{p.sizes.slice(0, 3).map((s) => s.label).join(", ")}{p.sizes.length > 3 ? ` +${p.sizes.length - 3}` : ""}</td>
            <td className={`${TD} whitespace-nowrap border-l tabular`}>{Number(p.unit_price) ? `${Number(p.unit_price).toLocaleString("en-KE", { minimumFractionDigits: 2 })} / ${p.unit_label}` : "On quote"}</td>
            <td className={`${TD} border-l`}><button role="switch" aria-checked={p.active} aria-label={`Show ${p.name} on the website`} onClick={() => toggle(p)} className={`relative h-6 w-11 rounded-full transition ${p.active ? "bg-ok" : "bg-[#c3cce0]"}`}><span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${p.active ? "translate-x-5" : ""}`} /></button></td>
            <td className={`${TD} border-l`}>{confirm === p.id ? <span className="flex items-center gap-3 text-sm"><button className="font-semibold text-bad" onClick={() => remove(p)}>Delete</button><button className="text-ink-3" onClick={() => setConfirm(null)}>Keep</button></span> : <span className="flex gap-1.5"><Act icon={Pencil} label={`Edit ${p.name}`} onClick={() => setEdit(p)} /><Act icon={Trash2} tone="bad" label={`Delete ${p.name}`} onClick={() => setConfirm(p.id)} /></span>}</td>
          </tr>
        ))}
      </NavyTable>
      {edit && <Editor value={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
