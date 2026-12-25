"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { Lock, Plus, Trash2, Upload } from "lucide-react";
import { blankProduct, saveClient, type Client, type ClientProduct } from "@/lib/clients";
import { uploadAsset } from "@/lib/upload";
import { useAdmin } from "@/lib/adminStore";
import { Field, Sheet, Spinner } from "@/components/ui";

const POINTS = ["Nairobi – Flexo", "Nairobi – Die-Cut", "Nairobi – Lamination", "Nairobi – Digital", "Nairobi – Labels"];
const CATEGORIES = ["Bakery", "Coffee & Beverages", "FMCG / Detergents", "Retail", "Food & Snacks", "Agriculture", "Manufacturing"];

export default function ClientEditor({ value, points, password, onClose, onSaved }: { value: Client; points: string[]; password: string | null; onClose: () => void; onSaved: () => void }) {
  const catalogue = useAdmin((s) => s.products) || [];
  const [c, setC] = useState<Client>(value);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<number | null>(null);
  const set = (k: keyof Client, v: string) => setC((x) => ({ ...x, [k]: v }));
  const setP = (i: number, v: Partial<ClientProduct>) => setC((x) => ({ ...x, products: x.products.map((p, j) => (j === i ? { ...p, ...v } : p)) }));
  const text = (k: keyof Client, label: string, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => <Field label={label}><input className="input" value={(c[k] as string) || ""} onChange={(e) => set(k, e.target.value)} {...more} /></Field>;
  const decimal = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

  function name(i: number, v: string) {
    const hit = catalogue.find((p) => p.name === v);
    setP(i, { name: v, ...(hit && !c.products[i].image_url ? { image_url: hit.image_url } : {}) });
  }
  async function picture(i: number, f?: File) {
    if (!f) return;
    setUploading(i);
    try { setP(i, { image_url: await uploadAsset(f) }); } catch (e: any) { toast.error(e.message || "Upload failed"); }
    setUploading(null);
  }
  async function save() {
    if (!c.name.trim()) return toast.error("Add the customer name");
    const products = c.products.filter((p) => p.name.trim() || p.price || p.image_url);
    if (products.some((p) => !p.name.trim())) return toast.error("Every product needs a name");
    if (products.some((p) => p.days_min && p.days_max && Number(p.days_min) > Number(p.days_max))) return toast.error("Delivery days: the first number can't be higher than the second");
    setBusy(true);
    try {
      if (!(await saveClient({ ...c, products }, password))) toast.error("Production cost has locked again. Unlock it and save once more.");
      else { toast.success(c.id ? "Customer saved" : "Customer added"); onSaved(); onClose(); }
    } catch (e: any) { toast.error(e.message || "Couldn't save"); }
    setBusy(false);
  }

  return (
    <Sheet open onClose={onClose} side="right" wide title={c.id ? c.name || "Edit customer" : "Add customer"}>
      <div className="space-y-6 p-5 lg:p-6">
        <datalist id="cl-points">{[...new Set([...points, ...POINTS])].map((p) => <option key={p} value={p} />)}</datalist>
        <datalist id="cl-cats">{CATEGORIES.map((p) => <option key={p} value={p} />)}</datalist>
        <datalist id="cl-products">{catalogue.map((p) => <option key={p.id} value={p.name} />)}</datalist>
        <section>
          <h3 className="mb-3 text-[18px] font-bold">Customer</h3>
          <div className="grid gap-3 sm:grid-cols-3">{text("name", "Name")}{text("phone", "Phone", { inputMode: "tel" })}{text("email", "Email", { type: "email" })}</div>
        </section>
        <section>
          <h3 className="mb-3 text-[18px] font-bold">Company</h3>
          <div className="grid gap-3 sm:grid-cols-3">{text("company", "Company name")}{text("category", "Category", { list: "cl-cats" })}{text("location", "Location")}{text("company_phone", "Company phone", { inputMode: "tel" })}{text("company_email", "Company email", { type: "email" })}</div>
        </section>
        <section>
          <h3 className="mb-3 text-[18px] font-bold">Products</h3>
          <div className="space-y-3">
            {c.products.map((p, i) => (
              <div key={p.id || `new-${i}`} className="rounded-2xl bg-mist p-4">
                <div className="flex gap-3">
                  <label className="relative grid h-[84px] w-[84px] shrink-0 cursor-pointer place-items-center overflow-hidden rounded-xl bg-white text-ink-3 ring-1 ring-line" title="Product picture">
                    {uploading === i ? <Spinner /> : p.image_url ? <img src={p.image_url} alt="" className="h-full w-full object-cover" /> : <span className="text-center text-xs"><Upload className="mx-auto mb-1 h-4 w-4" />Picture</span>}
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label={`Picture for product ${i + 1}`} onChange={(e) => picture(i, e.target.files?.[0])} />
                  </label>
                  <div className="min-w-0 flex-1"><Field label={`Product ${i + 1}`}><input className="input" list="cl-products" value={p.name} onChange={(e) => name(i, e.target.value)} placeholder="e.g. Sliced Bread Bag (Flexo)" /></Field></div>
                  <button className="btn btn-line btn-icon self-end" onClick={() => setC({ ...c, products: c.products.filter((_, j) => j !== i) })} aria-label={`Remove product ${i + 1}`}><Trash2 className="h-4 w-4" /></button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Field label="Price (KES)"><input className="input tabular" inputMode="decimal" value={p.price ?? ""} onChange={(e) => setP(i, { price: decimal(e.target.value) })} /></Field>
                  <Field label="Per"><input className="input" value={p.unit} onChange={(e) => setP(i, { unit: e.target.value })} placeholder="piece" /></Field>
                  <Field label="Production cost">{password ? <input className="input tabular" inputMode="decimal" value={p.cost ?? ""} onChange={(e) => setP(i, { cost: decimal(e.target.value) })} /> : <span className="flex min-h-[44px] items-center gap-2 rounded-lg bg-white px-3 text-sm text-ink-3 ring-1 ring-line"><Lock className="h-4 w-4" /> Locked</span>}</Field>
                  <Field label="Manufacturing point"><input className="input" list="cl-points" value={p.manufacturing_point || ""} onChange={(e) => setP(i, { manufacturing_point: e.target.value })} placeholder="Nairobi – Flexo" /></Field>
                  <Field label="Delivery days, from"><input className="input tabular" inputMode="numeric" value={p.days_min ?? ""} onChange={(e) => setP(i, { days_min: e.target.value.replace(/\D/g, "").slice(0, 3) })} placeholder="3" /></Field>
                  <Field label="Delivery days, to"><input className="input tabular" inputMode="numeric" value={p.days_max ?? ""} onChange={(e) => setP(i, { days_max: e.target.value.replace(/\D/g, "").slice(0, 3) })} placeholder="5" /></Field>
                </div>
              </div>
            ))}
            <button className="btn btn-soft" onClick={() => setC({ ...c, products: [...c.products, blankProduct()] })}><Plus className="h-4 w-4" /> Add product</button>
          </div>
        </section>
        <Field label="Notes"><textarea className="input" value={c.notes || ""} onChange={(e) => set("notes", e.target.value)} /></Field>
        <div className="sticky bottom-0 -mx-5 flex gap-2 border-t border-line bg-white px-5 py-3 lg:-mx-6 lg:px-6">
          <button className="btn btn-primary flex-1" disabled={busy || uploading !== null} onClick={save}>{busy ? "Saving…" : "Save customer"}</button>
          <button className="btn btn-line" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Sheet>
  );
}
