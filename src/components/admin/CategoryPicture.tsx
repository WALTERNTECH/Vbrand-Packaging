"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Camera, Check, ImagePlus, Upload } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { publishPhoto, shrinkPhoto } from "@/lib/upload";
import { useAdmin } from "@/lib/adminStore";
import { useCats } from "@/lib/categories";
import { Sheet, Spinner } from "@/components/ui";

/** The built-in category pictures are cut-outs and stay whole. Photos fill the space. */
export const catFit = (url: string) => (url.startsWith("/media/admin/cat-") ? "object-contain p-1" : "object-cover");
/** A category's picture, or a place for one. */
export const CatPic = ({ url, className = "", change = false }: { url?: string | null; className?: string; /** Says that a tap changes it. */ change?: boolean }) => (
  <span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-[#f3f7ff] ring-1 ring-line ${className}`}>
    {url ? <img src={url} alt="" className={`absolute inset-0 h-full w-full ${catFit(url)}`} /> : <ImagePlus className={`h-5 w-5 text-[#1560e0] ${change ? "-mt-4" : ""}`} />}
    {change && <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-[#012056]/90 py-0.5 text-[12.5px] font-semibold text-white"><Camera className="h-3.5 w-3.5" /> Change</span>}
  </span>
);

/** Changes the picture staff see for one category: a new photo, or one already on a product. */
export default function CategoryPicture({ id, onClose }: { id: string; onClose: () => void }) {
  const c = useCats().find((x) => x.id === id), products = useAdmin((s) => s.products), info = useAdmin((s) => s.info), [busy, setBusy] = useState("");
  const name = c?.name;
  // pictures of the products in this category come first
  const pics = useMemo(() => { const l = [...(products || [])].sort((a, b) => Number(info[b.id]?.shelf === name) - Number(info[a.id]?.shelf === name)); return [...new Set(l.flatMap((p) => [p.image_url, ...(p.gallery || [])]).filter(Boolean) as string[])].slice(0, 24); }, [products, info, name]);
  // Escape closes only this, not the form underneath
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } }; window.addEventListener("keydown", h, true); return () => window.removeEventListener("keydown", h, true); }, [onClose]);
  if (!c) return null;
  async function put(key: string, get: () => Promise<string>) {
    if (busy) return; setBusy(key);
    try {
      const { data, error } = await supabase.from("vb_categories").update({ image_url: await get() }).eq("id", id).select("id");
      if (error || !data?.length) throw new Error(error?.message || "That could not be saved. Refresh the page and try again.");
      await useAdmin.getState().loadProducts(); toast.success(`New picture for ${name}`); onClose();
    } catch (e) { toast.error((e as Error).message || "The picture could not be uploaded"); setBusy(""); }
  }
  return (
    <Sheet open onClose={onClose} title={`Picture for ${c.name}`}>
      <div className="space-y-5 p-5">
        <CatPic url={c.image_url} className="mx-auto h-40 w-full max-w-[280px]" />
        <label className={`btn btn-primary btn-lg w-full cursor-pointer focus-within:ring-2 focus-within:ring-[#1d4fc4] ${busy ? "pointer-events-none opacity-60" : ""}`}>{busy === "file" ? <Spinner /> : <Upload className="h-5 w-5" />} {busy === "file" ? "Saving…" : "Upload or take a photo"}
          <input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) put("file", async () => publishPhoto("categories", await shrinkPhoto(f, 900))); }} /></label>
        {pics.length > 0 && <div><h3 className="text-[16px] font-bold">Or tap a picture from your products</h3>
          <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-4">{pics.map((u, i) => <button key={u} type="button" disabled={!!busy} aria-pressed={u === c.image_url} aria-label={`Use product picture ${i + 1}`} onClick={() => (u === c.image_url ? onClose() : put(u, async () => u))} className={`relative aspect-[4/3] overflow-hidden rounded-lg bg-mist ring-2 ${u === c.image_url ? "ring-[#1450f0]" : "ring-transparent hover:ring-[#1d4fc4]"}`}><img src={u} alt="" loading="lazy" className="h-full w-full object-cover" />{(busy === u || u === c.image_url) && <span className="absolute inset-0 grid place-items-center bg-white/60">{busy === u ? <Spinner /> : <Check className="h-7 w-7 text-[#1450f0]" strokeWidth={3} />}</span>}</button>)}</div></div>}
      </div>
    </Sheet>
  );
}
