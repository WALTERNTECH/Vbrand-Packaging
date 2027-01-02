"use client";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, Box, Check, ImagePlus, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { uploadAsset } from "@/lib/upload";
import { useAdmin } from "@/lib/adminStore";
import { loadCatalog } from "@/lib/store";
import { TONE_COUNT, useCats, type Category } from "@/lib/categories";
import { Sheet, Spinner } from "@/components/ui";

const many = (n: number) => `${n} product${n === 1 ? "" : "s"}`;
function Name({ value, label, onSave }: { value: string; label: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value), changed = v.trim() !== value && !!v.trim();
  return <form className="flex min-w-0 flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); if (changed) onSave(v.trim()); }}><input className="input min-w-0 flex-1" maxLength={60} aria-label={label} value={v} onChange={(e) => setV(e.target.value)} />{changed && <button className="btn btn-primary !px-3"><Check className="h-4 w-4" /> Save</button>}</form>;
}

/** Add, rename, reorder and delete product categories, and tidy the names customers filter the shop by. */
export default function CategorySheet({ onClose }: { onClose: () => void }) {
  const cats = useCats(), info = useAdmin((s) => s.info), products = useAdmin((s) => s.products);
  const [name, setName] = useState(""), [busy, setBusy] = useState(""), [drop, setDrop] = useState("");
  const count = (c: Category) => Object.values(info).filter((i) => i.shelf === c.name).length;
  const site = useMemo(() => { const m = new Map<string, number>(); (products || []).forEach((p) => m.set(p.category, (m.get(p.category) || 0) + 1)); return [...m].sort((a, b) => a[0].localeCompare(b[0])); }, [products]);

  async function run(key: string, ask: () => PromiseLike<{ error: { message: string } | null }>, done: string, shop = false) {
    setBusy(key); const { error } = await ask();
    if (error) toast.error(/duplicate/.test(error.message) ? "There is already a category with that name" : error.message);
    else { await Promise.all([useAdmin.getState().loadProducts(), shop ? loadCatalog() : null]); toast.success(done); }
    setBusy(""); return !error;
  }
  const edit = (c: Category, row: Partial<Category>, done: string) => run(c.id, () => supabase.from("vb_categories").update(row).eq("id", c.id), done);
  async function add(e: React.FormEvent) {
    e.preventDefault(); const n = name.trim(); if (!n) return toast.error("Enter the category name");
    if (await run("new", () => supabase.from("vb_categories").insert({ name: n, tone: cats.length % TONE_COUNT, sort: Math.max(0, ...cats.map((c) => c.sort)) + 10 }), `${n} added`)) setName("");
  }
  async function picture(c: Category, f?: File) {
    if (!f) return; setBusy(c.id);
    try { const url = await uploadAsset(f); await edit(c, { image_url: url }, "Picture changed"); } catch (e) { toast.error((e as Error).message || "Upload failed"); setBusy(""); }
  }
  async function move(i: number, by: -1 | 1) {
    const l = [...cats], [x] = l.splice(i, 1); l.splice(i + by, 0, x);
    await run(x.id, async () => { for (const [k, c] of l.entries()) if (c.sort !== (k + 1) * 10) { const r = await supabase.from("vb_categories").update({ sort: (k + 1) * 10 }).eq("id", c.id); if (r.error) return r; } return { error: null }; }, "Order changed");
  }
  const small = "grid h-10 w-9 shrink-0 place-items-center rounded-lg text-ink-2 hover:bg-mist disabled:opacity-30";
  return (
    <Sheet open onClose={onClose} side="right" title="Product categories">
      <div className="space-y-7 p-5">
        <section>
          <p className="text-[15px] text-ink-2">These are the picture tiles on the Products page. Click a picture to change it.</p>
          <ul className="mt-3 grid gap-2">{cats.map((c, i) => <li key={c.id} className="rounded-xl bg-white p-2 ring-1 ring-line">
            <div className="flex items-center gap-2">
              <label className="relative grid h-14 w-16 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg bg-[#f3f7ff] hover:ring-2 hover:ring-[#1d4fc4] focus-within:ring-2 focus-within:ring-[#1d4fc4]" title="Change the picture">{busy === c.id ? <Spinner /> : c.image_url ? <img src={c.image_url} alt="" className="h-full w-full object-contain p-1" /> : <ImagePlus className="h-6 w-6 text-[#1560e0]" />}<input type="file" accept="image/*" className="sr-only" aria-label={`Picture for ${c.name}`} onChange={(e) => { picture(c, e.target.files?.[0]); e.target.value = ""; }} /></label>
              <Name key={c.name} value={c.name} label="Category name" onSave={(v) => edit(c, { name: v }, `Renamed to ${v}`)} />
            </div>
            <div className="mt-1 flex items-center justify-between pl-1 text-[14px] text-ink-3"><span>{many(count(c))}</span>
              {drop === c.id ? <span className="flex items-center gap-3 font-semibold"><button className="min-h-10 text-bad" onClick={() => { setDrop(""); run(c.id, () => supabase.from("vb_categories").delete().eq("id", c.id), `${c.name} deleted`); }}>Delete it</button><button className="min-h-10" onClick={() => setDrop("")}>Keep</button></span>
                : <span className="flex"><button className={small} disabled={!i || !!busy} aria-label={`Move ${c.name} up`} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></button><button className={small} disabled={i === cats.length - 1 || !!busy} aria-label={`Move ${c.name} down`} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></button><button className={`${small} hover:!text-bad`} aria-label={`Delete ${c.name}`} onClick={() => setDrop(c.id)}><Trash2 className="h-4 w-4" /></button></span>}</div>
            {drop === c.id && <p className="px-1 pb-1 text-[14px] text-bad">{count(c) ? `Its ${many(count(c))} will stay, without a category.` : "No products use it."}</p>}
          </li>)}</ul>
          <form onSubmit={add} className="mt-3 flex gap-2"><input className="input flex-1" maxLength={60} placeholder="New category name" aria-label="New category name" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn btn-primary" disabled={busy === "new"}>{busy === "new" ? <Spinner /> : <Plus className="h-4 w-4" />} Add</button></form>
        </section>
        {site.length > 0 && <section><h3 className="flex items-center gap-2 text-[17px] font-bold"><Box className="h-5 w-5 text-[#1560e0]" /> Names customers see in the shop</h3><p className="mt-1 text-[15px] text-ink-2">Renaming one here changes it on every product that uses it. Give two the same name to join them.</p>
          <ul className="mt-3 grid gap-2">{site.map(([n, k]) => <li key={n} className="flex items-center gap-3"><Name value={n} label="Shop name" onSave={(v) => run(`site-${n}`, () => supabase.from("vb_products").update({ category: v }).eq("category", n), `Renamed to ${v}`, true)} /><span className="w-[78px] shrink-0 text-right text-[14px] text-ink-3">{many(k)}</span></li>)}</ul></section>}
      </div>
    </Sheet>
  );
}
