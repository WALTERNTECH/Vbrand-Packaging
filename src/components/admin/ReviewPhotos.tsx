"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Check, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { publishPhoto } from "@/lib/upload";

/** Pictures a customer sent with their review. Staff choose which ones the website shows. */
export default function ReviewPhotos({ box, reviewId, onDone }: { box: string; reviewId: string; onDone: () => void }) {
  const [pics, setPics] = useState<{ path: string; url: string; on: boolean }[] | null>(null), [busy, setBusy] = useState(false), store = supabase.storage.from("vb-reviews");
  useEffect(() => { (async () => { const { data } = await store.list(box); const { data: links } = data?.length ? await store.createSignedUrls(data.map((f) => `${box}/${f.name}`), 3600) : { data: [] }; setPics((links || []).flatMap((l) => (l.signedUrl && l.path ? [{ path: l.path, url: l.signedUrl, on: true }] : []))); })().catch(() => setPics([])); }, [box]); // eslint-disable-line react-hooks/exhaustive-deps
  async function finish(show: boolean) {
    setBusy(true);
    try {
      const urls: string[] = [];
      if (show) for (const p of pics!.filter((x) => x.on)) { const { data, error } = await store.download(p.path); if (error) throw error; urls.push(await publishPhoto("reviews", data)); }
      if (urls.length) { const { error } = await supabase.from("vb_reviews").update({ photos: urls }).eq("id", reviewId); if (error) throw error; }
      const { error } = await supabase.from("vb_review_photos").update({ status: urls.length ? "shown" : "rejected" }).eq("key", box); if (error) throw error;
      if (pics?.length) await store.remove(pics.map((p) => p.path));
      toast.success(urls.length ? "The pictures are on the website" : "The pictures won't be shown"); onDone();
    } catch (e) { toast.error((e as Error).message || "That didn't work. Try again."); }
    setBusy(false);
  }
  if (pics && !pics.length) return null;
  return (
    <div className="mt-2 rounded-lg bg-[#fff8e3] p-3 ring-1 ring-[#f5cf7d]"><b className="text-[15px]">Pictures waiting for you</b>
      {!pics ? <div className="skel mt-2 h-24 rounded-lg" /> : <><div className="mt-2 flex flex-wrap gap-2">{pics.map((p, i) => <button key={p.path} type="button" aria-pressed={p.on} aria-label={`Picture ${i + 1}`} onClick={() => setPics(pics.map((x) => (x === p ? { ...x, on: !x.on } : x)))} className={`relative h-28 w-28 overflow-hidden rounded-lg ring-2 ${p.on ? "ring-[#1450f0]" : "opacity-45 ring-line"}`}><img src={p.url} alt="" className="h-full w-full object-cover" />{p.on && <span className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-[#1450f0] text-white"><Check className="h-4 w-4" strokeWidth={3} /></span>}</button>)}</div>
        <div className="mt-2.5 flex flex-wrap gap-2"><button className="btn btn-primary btn-sm" disabled={busy || !pics.some((p) => p.on)} onClick={() => finish(true)}><Check className="h-4 w-4" /> Show on the website</button><button className="btn btn-out btn-sm" disabled={busy} onClick={() => finish(false)}><X className="h-4 w-4" /> Don&apos;t show</button></div></>}
    </div>
  );
}
