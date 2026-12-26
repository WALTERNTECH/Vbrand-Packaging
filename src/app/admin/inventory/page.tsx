"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle, Layers, Minus, PackageX, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { num, timeAgo } from "@/lib/format";
import { Badge, Field, Sheet, Spinner } from "@/components/ui";
import { Act, NavyTable, PageHead, Stats, TD } from "@/components/admin/ui";
import { Stock } from "@/components/admin/icons";

type Item = { id: string; name: string; category: string; unit: string; quantity: number; reorder_at: number; location: string | null; notes: string | null; updated_at: string };
type Draft = Partial<Omit<Item, "quantity" | "reorder_at">> & { quantity?: number | string; reorder_at?: number | string };
const CATS = ["Raw material", "Film & laminates", "Ink & plates", "Finished goods", "Packing", "Other"];
const UNITS = ["kg", "rolls", "pcs", "litres", "bundles", "sacks"];
const low = (i: Item) => Number(i.quantity) > 0 && Number(i.reorder_at) > 0 && Number(i.quantity) <= Number(i.reorder_at);
const out = (i: Item) => Number(i.quantity) <= 0;

export default function Inventory() {
  const [list, setList] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [level, setLevel] = useState("");
  const [edit, setEdit] = useState<Draft | null>(null);
  const [change, setChange] = useState<{ item: Item; dir: 1 | -1; n: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => { const { data, error } = await supabase.from("vb_stock").select("*").order("name"); setFailed(!!error); if (!error) setList(data as Item[]); };
  useEffect(() => { load(); }, []);

  const rows = useMemo(() => { const t = q.trim().toLowerCase(); return (list || []).filter((i) => (!cat || i.category === cat) && (!level || (level === "low" ? low(i) : level === "out" ? out(i) : !low(i) && !out(i))) && (!t || [i.name, i.category, i.location].some((v) => v?.toLowerCase().includes(t)))); }, [list, q, cat, level]);
  const v = (n: number) => (list ? num(n) : "…");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit?.name?.trim()) return toast.error("Enter the item name");
    const row = { name: edit.name.trim(), category: edit.category || CATS[0], unit: edit.unit || "kg", quantity: Number(edit.quantity) || 0, reorder_at: Number(edit.reorder_at) || 0, location: edit.location?.trim() || null, notes: edit.notes?.trim() || null };
    setBusy(true);
    const { error } = edit.id ? await supabase.from("vb_stock").update(row).eq("id", edit.id) : await supabase.from("vb_stock").insert(row);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(edit.id ? "Item saved" : "Item added"); setEdit(null); load();
  }
  async function adjust(e: React.FormEvent) {
    e.preventDefault(); if (!change) return;
    const n = Number(change.n);
    if (!(n > 0)) return toast.error("Enter how much");
    setBusy(true);
    const { data, error } = await supabase.rpc("vb_stock_move", { p_id: change.item.id, p_change: n * change.dir });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`${change.item.name}: ${num(data as number)} ${change.item.unit}`); setChange(null); load();
  }
  async function remove(i: Item) {
    if (!confirm(`Delete ${i.name}? This can't be undone.`)) return;
    const { error } = await supabase.from("vb_stock").delete().eq("id", i.id);
    if (error) return toast.error(error.message);
    toast.success("Item deleted"); load();
  }
  const add = () => setEdit({ category: CATS[0], unit: "kg", quantity: "", reorder_at: "" });

  return (
    <div className="space-y-4">
      <PageHead icon={Stock} title="Inventory" sub="Materials and finished goods in the store.">
        <button className="btn btn-primary" onClick={add}><Plus className="h-4 w-4" /> Add Item</button>
      </PageHead>
      <Stats items={[
        { icon: Stock, label: "Items in Store", value: v((list || []).length) },
        { icon: Layers, label: "Categories", value: v(new Set((list || []).map((i) => i.category)).size) },
        { icon: AlertTriangle, label: "Running Low", value: v((list || []).filter(low).length), alert: (list || []).some(low) },
        { icon: PackageX, label: "Out of Stock", value: v((list || []).filter(out).length), alert: (list || []).some(out) },
      ]} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
        <label className="relative col-span-2 block lg:col-span-1"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" /><input className="input !pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by Item or Location…" /></label>
        <select className="input" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All Categories</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
        <select className="input" aria-label="Stock level" value={level} onChange={(e) => setLevel(e.target.value)}><option value="">All Stock</option><option value="ok">In stock</option><option value="low">Running low</option><option value="out">Out of stock</option></select>
        <button className="btn btn-out max-lg:col-span-2" onClick={() => { setQ(""); setCat(""); setLevel(""); }}><RotateCcw className="h-4 w-4" /> Reset</button>
      </div>
      <NavyTable min={900} loading={!list && !failed} head={["#", "Item", "Category", "In Store", "Reorder At", "Status", "Updated", "Actions"]}
        empty={failed ? <>Couldn&apos;t load the stock. <button className="font-semibold text-[#1d4fc4]" onClick={load}>Try again</button></> : list && !rows.length ? (list.length ? "No items match." : <>No stock added yet.<br /><button className="btn btn-primary mt-4" onClick={add}><Plus className="h-4 w-4" /> Add Item</button></>) : undefined}>
        {rows.map((i, k) => (
          <tr key={i.id} className="hover:bg-mist/50">
            <td className={`${TD} text-center font-bold`}>{k + 1}</td>
            <td className={`${TD} border-l`}><div className="text-[15px] font-bold">{i.name}</div>{i.location && <div className="text-ink-3">{i.location}</div>}</td>
            <td className={`${TD} border-l`}><span className="rounded-md bg-[#ffd84a] px-2 py-0.5 text-[12px] font-semibold text-[#0b1d45]">{i.category}</span></td>
            <td className={`${TD} border-l`}><span className="flex items-center gap-2"><Act icon={Minus} label={`Take out ${i.name}`} onClick={() => setChange({ item: i, dir: -1, n: "" })} /><b className="min-w-[84px] text-center text-[15px] tabular">{num(i.quantity)} {i.unit}</b><Act icon={Plus} label={`Add ${i.name}`} onClick={() => setChange({ item: i, dir: 1, n: "" })} /></span></td>
            <td className={`${TD} border-l tabular`}>{Number(i.reorder_at) ? `${num(i.reorder_at)} ${i.unit}` : "—"}</td>
            <td className={`${TD} border-l`}>{out(i) ? <Badge tone="bad" dot>Out of stock</Badge> : low(i) ? <Badge tone="warn" dot>Running low</Badge> : <Badge tone="ok" dot>In stock</Badge>}</td>
            <td className={`${TD} border-l text-ink-3`}>{timeAgo(i.updated_at)}</td>
            <td className={`${TD} border-l`}><span className="flex gap-1.5"><Act icon={Pencil} label={`Edit ${i.name}`} onClick={() => setEdit(i)} /><Act icon={Trash2} tone="bad" label={`Delete ${i.name}`} onClick={() => remove(i)} /></span></td>
          </tr>
        ))}
      </NavyTable>

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit item" : "Add item"}>
        {edit && <form onSubmit={save} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Item name" className="sm:col-span-2"><input autoFocus className="input" value={edit.name || ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="e.g. LDPE film 40 micron" /></Field>
          <Field label="Category"><select className="input" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Counted in"><select className="input" value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value })}>{UNITS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="In store now"><input className="input" inputMode="decimal" value={edit.quantity ?? ""} onChange={(e) => setEdit({ ...edit, quantity: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
          <Field label="Reorder at"><input className="input" inputMode="decimal" value={edit.reorder_at ?? ""} onChange={(e) => setEdit({ ...edit, reorder_at: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
          <Field label="Where it is kept" className="sm:col-span-2"><input className="input" value={edit.location || ""} onChange={(e) => setEdit({ ...edit, location: e.target.value })} /></Field>
          <button className="btn btn-primary btn-lg sm:col-span-2" disabled={busy}>{busy && <Spinner />} Save</button>
        </form>}
      </Sheet>
      <Sheet open={!!change} onClose={() => setChange(null)} title={change ? `${change.dir > 0 ? "Add to" : "Take out of"} ${change.item.name}` : ""}>
        {change && <form onSubmit={adjust} className="space-y-4 p-5"><p className="text-ink-3">In store now: <b className="text-ink">{num(change.item.quantity)} {change.item.unit}</b></p>
          <Field label={`How much (${change.item.unit})`}><input autoFocus className="input" inputMode="decimal" value={change.n} onChange={(e) => setChange({ ...change, n: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
          <button className="btn btn-primary btn-lg w-full" disabled={busy}>{busy && <Spinner />} {change.dir > 0 ? "Add stock" : "Take out"}</button></form>}
      </Sheet>
    </div>
  );
}
