"use client";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Eye, EyeOff, ExternalLink, ImagePlus, Images, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { dropPhotos, publishPhoto, shrinkPhoto } from "@/lib/upload";
import { Field, Sheet, Spinner } from "@/components/ui";
import { CARD, PageHead } from "@/components/admin/ui";
import { Compare, type EffectItem } from "@/components/site/Effect";

type Side = "before" | "after";
type Form = { id: string; title: string; business: string; note: string; before_url: string; after_url: string; before?: Blob; after?: Blob; active: boolean };
const blank = (): Form => ({ id: "", title: "", business: "", note: "", before_url: "", after_url: "", active: true });

function Pick({ side, src, onPick }: { side: Side; src: string; onPick: (f: File) => void }) {
  const ref = useRef<HTMLInputElement>(null), name = side === "before" ? "Before" : "After";
  return <div><span className="field-label">{name} picture</span><label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) onPick(f); }} className={`relative grid aspect-[4/3] cursor-pointer place-items-center overflow-hidden rounded-xl border-2 border-dashed text-center focus-within:ring-2 focus-within:ring-[#1d4fc4] ${src ? "border-transparent" : "border-[#a9bce6] bg-[#f5f8ff] hover:bg-[#eaf0ff]"}`}>{src ? <><img src={src} alt={`${name} picture`} className="absolute inset-0 h-full w-full object-cover" /><span className="absolute bottom-2 right-2 rounded-lg bg-white px-3 py-1.5 text-[14px] font-semibold shadow">Change</span></> : <span className="px-3 text-[15px] font-semibold"><ImagePlus className="mx-auto mb-1.5 h-8 w-8 text-[#0b3a9e]" />Choose the {side} picture</span>}<input ref={ref} type="file" accept="image/*" aria-label={`${name} picture`} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); if (ref.current) ref.current.value = ""; }} /></label></div>;
}

/** Staff put up before and after pictures for the VBrand Effect page. */
export default function EffectAdmin() {
  const [list, setList] = useState<EffectItem[] | null>(null), [failed, setFailed] = useState(false), [f, setF] = useState<Form | null>(null), [busy, setBusy] = useState(false);
  const load = () => { setFailed(false); supabase.from("vb_effects").select("*").order("sort").order("created_at", { ascending: false }).then(({ data, error }) => (error ? setFailed(true) : setList(data as EffectItem[]))); };
  useEffect(load, []);
  async function choose(side: Side, file: File) {
    try { const b = await shrinkPhoto(file); const url = URL.createObjectURL(b); setF((x) => x && { ...x, [side]: b, [`${side}_url`]: url }); } catch (e) { toast.error((e as Error).message); }
  }
  async function save(ev: React.FormEvent) {
    ev.preventDefault(); if (!f || busy) return;
    if (!f.before_url || !f.after_url) return toast.error(`Choose the ${f.before_url ? "after" : "before"} picture`);
    if (!f.title.trim()) return toast.error("Enter a title");
    setBusy(true); const made: string[] = [], old = list?.find((x) => x.id === f.id);
    try {
      const put = async (b: Blob | undefined, url: string) => { if (!b) return url; const u = await publishPhoto("effects", b); made.push(u); return u; };
      const row = { title: f.title.trim(), business: f.business.trim() || null, note: f.note.trim() || null, active: f.active, before_url: await put(f.before, f.before_url), after_url: await put(f.after, f.after_url) };
      const { error } = f.id ? await supabase.from("vb_effects").update(row).eq("id", f.id) : await supabase.from("vb_effects").insert(row);
      if (error) throw error;
      if (old) dropPhotos([f.before ? old.before_url : "", f.after ? old.after_url : ""]);
      toast.success(f.id ? "Saved" : "It's on the website"); setF(null); load();
    } catch (e) { dropPhotos(made); toast.error((e as Error).message || "Couldn't save. Try again."); }
    setBusy(false);
  }
  async function flip(e: EffectItem) { const { error } = await supabase.from("vb_effects").update({ active: !e.active }).eq("id", e.id); if (error) return toast.error(error.message); toast.success(e.active ? "Hidden from the website" : "Shown on the website"); load(); }
  async function drop(e: EffectItem) {
    if (!confirm(`Delete "${e.title}" and its two pictures? This can't be undone.`)) return;
    const { error } = await supabase.from("vb_effects").delete().eq("id", e.id); if (error) return toast.error(error.message);
    dropPhotos([e.before_url, e.after_url]); toast.success("Deleted"); load();
  }
  return (
    <div className="space-y-4">
      <PageHead icon={Images} boxed title="VBrand Effect" sub="Before and after pictures that show customers what new packaging does."><a className="btn btn-out" href="/effect" target="_blank"><ExternalLink className="h-4 w-4" /> See the page</a><button className="btn btn-primary" onClick={() => setF(blank())}><Plus className="h-4 w-4" /> Add Before &amp; After</button></PageHead>
      {failed ? <div className={`${CARD} py-10 text-center`}>Couldn&apos;t load this. <button className="font-semibold text-[#1d4fc4]" onClick={load}>Try again</button></div>
        : !list ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skel h-72 rounded-xl" />)}</div>
        : !list.length ? <div className={`${CARD} py-14 text-center`}><Images className="mx-auto h-12 w-12 text-[#1560e0]" /><p className="mt-3 text-[18px] font-semibold">No before and after pictures yet</p><p className="mt-1 text-ink-3">Take both pictures from the same angle for the best effect.</p><button className="btn btn-primary mt-4" onClick={() => setF(blank())}><Plus className="h-4 w-4" /> Add Before &amp; After</button></div>
        : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{list.map((e) => <article key={e.id} className={`${CARD} overflow-hidden !p-0`}><div className={e.active ? "" : "opacity-45"}><Compare before={e.before_url} after={e.after_url} title={e.title} /></div><div className="p-3.5"><div className="flex items-start justify-between gap-2"><h2 className="text-[17px] font-bold leading-tight">{e.title}</h2>{!e.active && <span className="rounded-md bg-[#e3e7f0] px-2 py-0.5 text-[13px] font-semibold">Hidden</span>}</div>{e.business && <p className="text-[15px] text-ink-2">{e.business}</p>}<div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-out btn-sm" onClick={() => setF({ ...e, business: e.business || "", note: e.note || "" })}><Pencil className="h-4 w-4" /> Edit</button><button className="btn btn-out btn-sm" onClick={() => flip(e)}>{e.active ? <><EyeOff className="h-4 w-4" /> Hide</> : <><Eye className="h-4 w-4" /> Show</>}</button><button className="btn btn-out btn-sm !text-bad" onClick={() => drop(e)}><Trash2 className="h-4 w-4" /> Delete</button></div></div></article>)}</div>}
      <Sheet open={!!f} onClose={() => !busy && setF(null)} side="right" title={f?.id ? "Edit before and after" : "Add before and after"}>
        {f && <form onSubmit={save} className="grid gap-4 p-5">
          <div className="grid gap-3 sm:grid-cols-2"><Pick side="before" src={f.before_url} onPick={(x) => choose("before", x)} /><Pick side="after" src={f.after_url} onPick={(x) => choose("after", x)} /></div>
          <Field label="Title"><input className="input" maxLength={120} placeholder="e.g. Bread bags for a Nairobi bakery" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Customer (optional)" hint="Ask the customer before you show their name"><input className="input" maxLength={120} value={f.business} onChange={(e) => setF({ ...f, business: e.target.value })} /></Field>
          <Field label="What changed (optional)"><textarea className="input" maxLength={400} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          <button className="btn btn-primary btn-lg" disabled={busy}>{busy && <Spinner />} {f.id ? "Save" : "Put on the website"}</button>
        </form>}
      </Sheet>
    </div>
  );
}
