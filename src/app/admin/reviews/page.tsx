"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Copy, Eye, EyeOff, Share2, Trash2, Star } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { timeAgo } from "@/lib/format";
import { Stars } from "@/components/site/Reviews";
import { ReplyBubble, ReplyEditor } from "@/components/site/ReviewReply";
import { PageHead } from "@/components/admin/ui";
import ReviewPhotos from "@/components/admin/ReviewPhotos";
import { dropPhotos } from "@/lib/upload";

const CARD = "rounded-xl bg-white p-4 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)] lg:p-5";

export default function Reviews() {
  const [list, setList] = useState<any[] | null>(null);
  const [wait, setWait] = useState<Record<string, string>>({});
  const load = () => { supabase.from("vb_review_photos").select("key, review_id").eq("status", "waiting").then(({ data }) => setWait(Object.fromEntries((data || []).map((x) => [x.review_id, x.key])))); return supabase.from("vb_reviews").select("*").order("created_at", { ascending: false }).then(({ data }) => setList(data || [])); };
  useEffect(() => { load(); }, []);
  const link = typeof window !== "undefined" ? `${location.origin}/?review=1` : "/?review=1";
  const share = `https://wa.me/?text=${encodeURIComponent(`How was your packaging from VBrand? Rate us in 10 seconds: ${link}`)}`;
  const pub = (list || []).filter((r) => r.status === "published");
  const avg = pub.length ? pub.reduce((a, r) => a + r.rating, 0) / pub.length : 0;

  async function setStatus(id: string, status: string) { const { error } = await supabase.from("vb_reviews").update({ status }).eq("id", id); if (error) toast.error(error.message); else load(); }
  async function remove(id: string) { if (!confirm("Delete this review and its pictures for good?")) return; const box = wait[id], { error } = await supabase.from("vb_reviews").delete().eq("id", id); if (error) return void toast.error(error.message); dropPhotos(list?.find((r) => r.id === id)?.photos || []); if (box) supabase.storage.from("vb-reviews").remove([1, 2, 3, 4].map((n) => `${box}/${n}.jpg`)); load(); }
  async function dropPic(r: any, u: string) { if (!confirm("Take this picture off the website?")) return; const { error } = await supabase.from("vb_reviews").update({ photos: r.photos.filter((x: string) => x !== u) }).eq("id", r.id); if (error) return void toast.error(error.message); dropPhotos([u]); load(); }

  return (
    <div className="space-y-5">
      <PageHead icon={Star} title="Reviews" sub={<>{pub.length ? `${avg.toFixed(1)} average from ${pub.length} published review${pub.length === 1 ? "" : "s"}.` : "No reviews yet."} New reviews go live straight away; reply to clients here and your reply shows under their review.</>} />
      <div className={`${CARD} flex flex-wrap items-center gap-3`}>
        <div className="min-w-0 flex-1"><b>Campaign link</b><div className="truncate text-sm text-ink-3">{link}</div></div>
        <button className="btn btn-out btn-sm" onClick={() => { navigator.clipboard.writeText(link); toast.success("Link copied"); }}><Copy className="h-4 w-4" /> Copy</button>
        <a className="btn btn-primary btn-sm" href={share} target="_blank" rel="noreferrer"><Share2 className="h-4 w-4" /> Share on WhatsApp</a>
      </div>
      <div className={CARD}>
        {list === null ? <div className="skel h-24 rounded-xl" /> : list.length === 0 ? <p className="text-sm text-ink-3">Share the campaign link with clients to collect the first reviews.</p> : (
          <ul className="divide-y divide-line">{list.map((r) => (
            <li key={r.id} className={`flex flex-wrap items-start gap-3 py-3 ${r.status === "hidden" ? "opacity-50" : ""}`}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><Stars value={r.rating} size="h-4 w-4" /><b>{r.name}</b>{r.business && <span className="text-sm text-ink-3">{r.business}</span>}<span className="text-xs text-ink-3">{timeAgo(r.created_at)}</span></div>
                <p className="mt-1 text-[14px] text-ink-2">{r.comment}</p>
                {!!r.photos?.length && <div className="mt-2 flex flex-wrap gap-2">{r.photos.map((u: string) => <span key={u} className="relative h-20 w-20 overflow-hidden rounded-lg ring-1 ring-line"><img src={u} alt="" className="h-full w-full object-cover" /><button aria-label="Take this picture off the website" onClick={() => dropPic(r, u)} className="absolute right-0.5 top-0.5 grid h-7 w-7 place-items-center rounded-full bg-white text-bad shadow"><Trash2 className="h-3.5 w-3.5" /></button></span>)}</div>}
                {wait[r.id] && <ReviewPhotos box={wait[r.id]} reviewId={r.id} onDone={load} />}
                {r.reply && <ReplyBubble text={r.reply} />}
                <ReplyEditor review={r} onSaved={load} />
              </div>
              <button className="btn btn-out btn-sm" onClick={() => setStatus(r.id, r.status === "hidden" ? "published" : "hidden")}>{r.status === "hidden" ? <><Eye className="h-4 w-4" /> Show</> : <><EyeOff className="h-4 w-4" /> Hide</>}</button>
              <button className="btn btn-soft btn-icon" onClick={() => remove(r.id)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}</ul>
        )}
      </div>
    </div>
  );
}
