"use client";
import { useState, type ReactNode } from "react";
import { Check, ChevronDown, Pencil, Plus, Trash2, X } from "lucide-react";
import { Spinner } from "@/components/ui";
import CategoryPicture, { CatPic } from "./CategoryPicture";

export type Option = { id: string; name: string; note?: string; /** The model behind a 3D shape. */ look?: string; /** A category's picture. Left out where there are none. */ image?: string | null };
type Draft = { id: string; name: string; look: string };

/** A dropdown whose own choices can be added, renamed and deleted in place, sized for a thumb. Each action answers true when it was saved. */
export default function OptionPick({ label, what, list, value, shown, onPick, onSave, onDelete, looks, below }: {
  label: string; /** What one of them is called, e.g. "category". */ what: string; list: Option[]; value?: string; /** Text when nothing in the list is chosen. */ shown?: string;
  onPick: (o: Option) => void; onSave: (d: Draft) => Promise<boolean>; onDelete: (o: Option) => Promise<boolean>; looks?: { v: string; l: string }[]; below?: ReactNode;
}) {
  const [open, setOpen] = useState(false), [draft, setDraft] = useState<Draft | null>(null), [drop, setDrop] = useState(""), [busy, setBusy] = useState(false), [pic, setPic] = useState("");
  const now = list.find((o) => o.id === value);
  async function save() { if (!draft || busy) return; setBusy(true); const ok = await onSave(draft); setBusy(false); if (ok) setDraft(null); }
  async function remove(o: Option) { setBusy(true); const ok = await onDelete(o); setBusy(false); if (ok) setDrop(""); }
  const mine = draft?.id ? list.find((o) => o.id === draft.id) : undefined;
  const form = draft && (
    <div className="space-y-2.5 rounded-xl bg-[#eef4ff] p-3">
      {mine?.image !== undefined && <button type="button" className="flex min-h-11 w-full items-center gap-3 rounded-lg bg-white p-2 text-left ring-1 ring-line" onClick={() => setPic(mine.id)}><CatPic url={mine.image} change className="h-[68px] w-[84px]" /><b className="text-[15.5px]">Change the picture</b></button>}
      <label className="block"><span className="field-label">{draft.id ? "Name" : `New ${what}`}</span><input autoFocus className="input" maxLength={60} enterKeyHint="done" value={draft.name} onChange={(e) => { const name = e.target.value; setDraft((d) => d && { ...d, name }); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } if (e.key === "Escape") { e.nativeEvent.stopImmediatePropagation(); setDraft(null); } }} /></label>
      {looks && <div><span className="field-label">Looks like</span><div className="grid grid-cols-2 gap-2">{looks.map((l) => <button key={l.v} type="button" aria-pressed={draft.look === l.v} onClick={() => setDraft((d) => d && { ...d, look: l.v })} className={`min-h-11 rounded-lg px-2 text-[14.5px] font-semibold ring-1 ${draft.look === l.v ? "bg-[#0b3fb0] text-white ring-[#0b3fb0]" : "bg-white ring-line"}`}>{l.l}</button>)}</div></div>}
      <div className="flex gap-2"><button type="button" className="btn btn-primary flex-1" disabled={busy || !draft.name.trim()} onClick={save}>{busy ? <Spinner /> : <Check className="h-4 w-4" />} {draft.id ? "Save" : "Add"}</button><button type="button" className="btn btn-out" onClick={() => setDraft(null)}>Cancel</button></div>
    </div>
  );
  const small = "grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-2 hover:bg-mist";
  return (
    <div className={open ? "sm:col-span-2" : ""}>
      <span className="field-label">{label}</span>
      <button type="button" className="input flex items-center justify-between gap-2 text-left" aria-expanded={open} aria-label={`${label}: ${now?.name || shown || "Choose"}`} onClick={() => { setOpen(!open); setDraft(null); setDrop(""); }}><span className="min-w-0 truncate">{now?.name || shown || "Choose"}</span><ChevronDown className={`h-5 w-5 shrink-0 transition ${open ? "rotate-180" : ""}`} /></button>
      {open && <div className="mt-2 space-y-2 rounded-xl bg-white p-2 ring-1 ring-line">
        <div className="flex items-center justify-between pl-2"><span className="text-[14.5px] text-ink-2">Tap a name to choose it</span><button type="button" className={small} aria-label="Close the list" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button></div>
        <ul className="grid gap-1.5">{list.map((o) => <li key={o.id}>
          {draft?.id === o.id ? form : drop === o.id ? <div className="rounded-xl bg-[#fff1f1] p-3"><p className="text-[15px]">Delete <b>{o.name}</b>? {o.note || "No products use it."}</p><div className="mt-2 flex gap-2"><button type="button" className="btn flex-1 bg-[#c30d18] text-white" disabled={busy} onClick={() => remove(o)}>{busy && <Spinner />} Delete</button><button type="button" className="btn btn-out" onClick={() => setDrop("")}>Keep</button></div></div>
            : <div className={`flex items-center rounded-xl ring-1 ${o.id === value ? "bg-[#e9f0ff] ring-[#1d4fc4]" : "ring-line"}`}>
              <button type="button" aria-pressed={o.id === value} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 py-2 pl-3 text-left text-[15.5px] font-semibold" onClick={() => { onPick(o); setOpen(false); }}><Check className={`h-5 w-5 shrink-0 text-[#1450f0] ${o.id === value ? "" : "invisible"}`} />{o.image !== undefined && <CatPic url={o.image} className="h-10 w-12" />}<span className="min-w-0 break-words">{o.name}</span></button>
              <button type="button" className={small} aria-label={`Edit ${o.name}`} onClick={() => { setDrop(""); setDraft({ id: o.id, name: o.name, look: o.look || "" }); }}><Pencil className="h-[18px] w-[18px]" /></button>
              <button type="button" className={`${small} hover:!text-bad`} aria-label={`Delete ${o.name}`} onClick={() => { setDraft(null); setDrop(o.id); }}><Trash2 className="h-[18px] w-[18px]" /></button>
            </div>}</li>)}</ul>
        {draft && !draft.id ? form : <button type="button" className="btn btn-soft w-full" onClick={() => { setDrop(""); setDraft({ id: "", name: "", look: now?.look || looks?.[0].v || "" }); }}><Plus className="h-4 w-4" /> Add a new {what}</button>}
      </div>}
      {below}
      {pic && <CategoryPicture id={pic} onClose={() => setPic("")} />}
    </div>
  );
}
