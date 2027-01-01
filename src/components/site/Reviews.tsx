"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import toast from "react-hot-toast";
import { Camera, Quote, Star, X } from "lucide-react";
import { shrinkPhoto } from "@/lib/upload";
import { supabase } from "@/lib/supabase";
import { useApp, useMyDetails } from "@/lib/store";
import { ReplyBubble, ReplyEditor } from "./ReviewReply";

type Review = { id: string; name: string; business: string | null; rating: number; comment: string; created_at: string; reply: string | null; photos?: string[] | null };

export function Stars({ value, size = "h-5 w-5", onPick }: { value: number; size?: string; onPick?: (n: number) => void }) {
  const [hover, setHover] = useState(0);
  return (
    <span className="inline-flex gap-0.5" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= (hover || value);
        const star = <Star className={`${size} transition ${on ? "fill-[#fec300] text-[#fec300]" : "fill-transparent text-[#c4cde3]"}`} strokeWidth={1.6} />;
        return onPick ? (
          <button key={n} type="button" aria-label={`${n} star${n > 1 ? "s" : ""}`} onMouseEnter={() => setHover(n)} onClick={() => onPick(n)} className="transition hover:scale-125">{star}</button>
        ) : <span key={n}>{star}</span>;
      })}
    </span>
  );
}

/** Live average of every published review. */
export function useRating() {
  const [r, setR] = useState<{ n: number; avg: number } | null>(null);
  useEffect(() => {
    const load = () => supabase.from("vb_reviews").select("rating").eq("status", "published").limit(1000).then(({ data }) => { const l = data || []; setR({ n: l.length, avg: l.length ? l.reduce((a, x) => a + x.rating, 0) / l.length : 0 }); });
    load();
    window.addEventListener("vb-review", load);
    return () => window.removeEventListener("vb-review", load);
  }, []);
  return r;
}

export function RatingBubble() {
  const r = useRating();
  if (!r?.n) return null;
  return (
    <motion.a href="#reviews" initial={{ opacity: 0, y: 10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.8, type: "spring", stiffness: 260, damping: 20 }} aria-label={`Customer rating ${r.avg.toFixed(1)} out of 5 from ${r.n} review${r.n === 1 ? "" : "s"}`}
      className="relative block rounded-[12px] border-2 border-[#10845a] bg-white px-2.5 py-1.5 text-center text-[#0b1d45] shadow-[0_10px_26px_-10px_rgba(0,0,0,.5)] transition hover:-translate-y-0.5">
      <span className="flex items-center gap-1.5"><b className="text-[15px] leading-none tabular">{r.avg.toFixed(1)}<span className="text-[11px]">/5</span></b><Stars value={Math.round(r.avg)} size="h-3 w-3" /></span>
      <span className="mt-1 block text-[10.5px] font-semibold leading-none">{r.n} customer review{r.n === 1 ? "" : "s"}</span>
      <span className="absolute -bottom-[7px] left-6 h-3 w-3 rotate-45 border-b-2 border-r-2 border-[#10845a] bg-white" />
    </motion.a>
  );
}

/** Opens VBrand's Google review page. Shown to every client, whatever they rated. */
function GoogleReview({ className = "" }: { className?: string }) {
  const url = useApp((s) => s.settings.google_review_url);
  if (!url || !/^https:\/\//.test(url)) return null;
  return <a href={url} target="_blank" rel="noreferrer" className={`inline-flex h-[50px] items-center justify-center gap-2 rounded-[12px] bg-[#012056] px-6 text-[17px] font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#032c75] ${className}`}><b className="grid h-6 w-6 place-items-center rounded-full bg-white text-[15px] text-[#1d4fc4]">G</b> Rate us on Google</a>;
}

export function ReviewModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone?: () => void }) {
  const profile = useMyDetails();
  const [f, setF] = useState({ name: "", business: "", rating: 0, comment: "" });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [pics, setPics] = useState<{ b: Blob; url: string }[]>([]), [note, setNote] = useState("");
  async function add(l: FileList | null) {
    const got: { b: Blob; url: string }[] = [];
    for (const x of Array.from(l || []).slice(0, 4 - pics.length)) { try { const b = await shrinkPhoto(x); got.push({ b, url: URL.createObjectURL(b) }); } catch (e) { toast.error((e as Error).message); } }
    if (l && l.length > 4 - pics.length) toast("Up to 4 pictures");
    setPics((p) => [...p, ...got].slice(0, 4));
  }
  useEffect(() => { if (open) { setSent(false); setF((v) => ({ ...v, name: v.name || profile?.full_name || "", business: v.business || profile?.business_name || "" })); } }, [open, profile]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.rating) return toast.error("Tap the stars to rate us");
    setBusy(true);
    const { data: box, error } = await supabase.rpc("vb_post_review", { p_name: f.name, p_business: f.business, p_rating: f.rating, p_comment: f.comment, p_photos: pics.length });
    if (error) { setBusy(false); return toast.error(error.message); }
    let ok = 0;
    if (box) for (const [i, p] of pics.entries()) { const up = await supabase.storage.from("vb-reviews").upload(`${box}/${i + 1}.jpg`, p.b, { contentType: "image/jpeg" }).catch((x) => ({ error: x })); if (!up.error) ok++; }
    setBusy(false); setNote(!pics.length ? "" : ok ? `Your picture${ok === 1 ? "" : "s"} will show once our team has looked at ${ok === 1 ? "it" : "them"}.` : "Your pictures didn't upload, but your review is saved."); setPics([]);
    setSent(true); setF({ name: f.name, business: f.business, rating: 0, comment: "" }); window.dispatchEvent(new Event("vb-review")); onDone?.();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] grid place-items-end bg-[#012056]/60 backdrop-blur-[2px] sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div onClick={(e) => e.stopPropagation()} initial={{ y: 60, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 60, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="relative max-h-[94dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[22px] bg-white p-6 shadow-2xl sm:rounded-[22px]" style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}>
            <button onClick={onClose} className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full hover:bg-[#e8eefe]" aria-label="Close"><X className="h-5 w-5" /></button>
            {sent ? (
              <div className="py-6 text-center">
                <motion.div initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fec300]"><Star className="h-8 w-8 fill-[#0b1d45] text-[#0b1d45]" /></motion.div>
                <h3 className="mt-4 text-[24px] font-bold text-[#0b1d45]">Thank you!</h3>
                <p className="mt-1 text-[15px] text-[#3b4766]">Your review is live. {note || "Share VBrand with a friend who needs packaging."}</p>
                <GoogleReview className="mt-5 w-full" />
                <button onClick={onClose} className="btn btn-primary btn-lg mt-3 w-full">Done</button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <div><h3 className="text-[24px] font-bold text-[#0b1d45]">Rate VBrand Packaging</h3><p className="text-[15px] text-[#66728f]">How was your packaging?</p></div>
                <div className="flex justify-center py-1"><Stars value={f.rating} size="h-10 w-10" onPick={(n) => setF({ ...f, rating: n })} /></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block"><span className="field-label">Your name</span><input className="input" required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
                  <label className="block"><span className="field-label">Business (optional)</span><input className="input" maxLength={80} value={f.business} onChange={(e) => setF({ ...f, business: e.target.value })} /></label>
                </div>
                <label className="block"><span className="field-label">Your review</span><textarea className="input min-h-[96px]" required maxLength={600} value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} placeholder="Quality, turnaround, service…" /></label>
                <div><span className="field-label">Pictures of your packaging (optional)</span><div className="flex flex-wrap gap-2">{pics.map((p, i) => <span key={p.url} className="relative h-[76px] w-[76px] overflow-hidden rounded-[10px] ring-1 ring-[#c4cde3]"><img src={p.url} alt={`Picture ${i + 1}`} className="h-full w-full object-cover" /><button type="button" aria-label={`Remove picture ${i + 1}`} onClick={() => setPics(pics.filter((x) => x !== p))} className="absolute right-0.5 top-0.5 grid h-8 w-8 place-items-center rounded-full bg-white/95 text-[#0b1d45] shadow"><X className="h-4 w-4" /></button></span>)}
                  {pics.length < 4 && <label className="grid h-[76px] min-w-[76px] flex-1 cursor-pointer place-items-center rounded-[10px] border-2 border-dashed border-[#a9bce6] bg-[#f5f8ff] px-3 text-center text-[15px] font-semibold text-[#0b3a9e] hover:bg-[#eaf0ff] focus-within:ring-2 focus-within:ring-[#1d4fc4]"><span className="flex items-center gap-2"><Camera className="h-6 w-6" /> {pics.length ? "Add" : "Add pictures"}</span><input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = ""; }} /></label>}</div></div>
                <button className="btn btn-primary btn-lg w-full" disabled={busy}>{busy ? "Sending…" : "Post my review"}</button>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function ReviewsSection({ onWrite }: { onWrite: () => void }) {
  const isAdmin = useApp((s) => s.isAdmin);
  const [list, setList] = useState<Review[] | null>(null);
  const load = () => supabase.from("vb_reviews").select("id,name,business,rating,comment,created_at,reply,photos").eq("status", "published").order("created_at", { ascending: false }).limit(30).then(({ data }) => setList((data as Review[]) || []));
  useEffect(() => { load(); const ch = supabase.channel("vb-reviews").on("postgres_changes", { event: "*", schema: "public", table: "vb_reviews" }, () => load()).subscribe(); return () => { supabase.removeChannel(ch); }; }, []);
  const [big, setBig] = useState<{ all: string[]; at: number; name: string } | null>(null);
  useEffect(() => { if (!big) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") setBig(null); if (e.key === "ArrowRight") setBig((b) => b && { ...b, at: (b.at + 1) % b.all.length }); if (e.key === "ArrowLeft") setBig((b) => b && { ...b, at: (b.at + b.all.length - 1) % b.all.length }); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [big]);
  const rating = useRating();
  const n = rating?.n || list?.length || 0;
  const avg = rating?.avg || 0;

  return (
    <section id="reviews" className="scroll-mt-24 bg-white">
      <div className="mx-auto max-w-[1536px] px-4 py-12 lg:px-10 lg:py-16">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="border-l-[5px] border-[#fec300] pl-4">
            <h2 className="text-[30px] font-bold leading-tight text-[#0b1d45] lg:text-[36px]">What Our Clients Say</h2>
            <div className="mt-2 flex items-center gap-3 text-[15px] text-[#3b4766]">
              {n > 0 ? <><Stars value={Math.round(avg)} /><b className="text-[#0b1d45]">{avg.toFixed(1)}</b><span>from {n} review{n === 1 ? "" : "s"}</span></> : <span>Be the first to rate us.</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
          <GoogleReview />
          <button onClick={onWrite} className="group inline-flex h-[50px] items-center gap-2 rounded-[12px] bg-[#fec300] px-6 text-[17px] font-semibold text-[#0b1d45] transition hover:-translate-y-0.5 hover:bg-[#ffcf2e] hover:shadow-[0_12px_24px_-12px_rgba(254,195,0,.95)]">
            <Star className="h-5 w-5 fill-current transition group-hover:rotate-[72deg]" /> Leave a Review
          </button>
          </div>
        </div>

        <div className="no-scrollbar -mx-4 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
          {list === null ? [0, 1, 2].map((i) => <div key={i} className="skel h-[180px] w-[85%] shrink-0 rounded-[18px] lg:w-auto" />) :
            n === 0 ? (
              <button onClick={onWrite} className="flex h-[180px] w-full shrink-0 flex-col items-center justify-center rounded-[18px] border-2 border-dashed border-[#c4cde3] text-[#3b4766] transition hover:border-[#fec300] hover:bg-[#fffbea] lg:col-span-3">
                <Stars value={5} size="h-7 w-7" /><span className="mt-3 text-[16px] font-semibold">Rate your VBrand packaging</span>
              </button>
            ) : list.slice(0, 9).map((r, i) => (
              <motion.figure key={r.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (i % 3) * 0.08 }}
                className="relative w-[85%] shrink-0 snap-start rounded-[18px] bg-[#f3f6fe] p-5 ring-1 ring-[#e3e9f6] transition hover:-translate-y-1 hover:shadow-[0_18px_36px_-18px_rgba(1,32,86,.45)] lg:w-auto">
                <Quote className="absolute right-4 top-4 h-8 w-8 text-[#1d4fc4]/15" />
                <Stars value={r.rating} size="h-4 w-4" />
                <blockquote className="mt-3 line-clamp-5 text-[15px] leading-relaxed text-[#26345a]">{r.comment}</blockquote>
                {!!r.photos?.length && <div className="mt-3 flex flex-wrap gap-2">{r.photos.map((p, k) => <button key={p} type="button" onClick={() => setBig({ all: r.photos!, at: k, name: r.name })} aria-label={`Open picture ${k + 1} from ${r.name}`} className="h-[72px] w-[72px] overflow-hidden rounded-[10px] ring-1 ring-[#c9d3ea] transition hover:ring-2 hover:ring-[#fec300]"><img src={p} alt="" loading="lazy" className="h-full w-full object-cover" /></button>)}</div>}
                <figcaption className="mt-4 flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[#012056] text-[14px] font-bold text-white">{r.name.slice(0, 1).toUpperCase()}</span>
                  <span><b className="block text-[15px] text-[#0b1d45]">{r.name}</b>{r.business && <span className="text-[13px] text-[#66728f]">{r.business}</span>}</span>
                </figcaption>
                {r.reply && <ReplyBubble text={r.reply} />}
                {isAdmin && <ReplyEditor review={r} onSaved={load} />}
              </motion.figure>
            ))}
        </div>
      </div>
      {big && <div role="dialog" aria-modal="true" aria-label={`Picture from ${big.name}`} className="fixed inset-0 z-[90] grid place-items-center bg-[#010f2b]/90 p-4" onClick={() => setBig(null)}><img src={big.all[big.at]} alt={`Packaging picture from ${big.name}`} className="max-h-[84dvh] max-w-full rounded-[12px] object-contain" onClick={(e) => { e.stopPropagation(); setBig({ ...big, at: (big.at + 1) % big.all.length }); }} /><button autoFocus className="absolute right-3 top-3 grid h-12 w-12 place-items-center rounded-full bg-white text-[#0b1d45]" aria-label="Close picture"><X className="h-6 w-6" /></button>{big.all.length > 1 && <span className="absolute bottom-4 rounded-full bg-white px-4 py-1.5 text-[15px] font-semibold text-[#0b1d45]">{big.at + 1} of {big.all.length}</span>}</div>}
    </section>
  );
}
