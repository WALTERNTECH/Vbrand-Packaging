"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { MessageSquareReply, Pencil, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

type R = { id: string; name: string; reply?: string | null };

export function ReplyBubble({ text }: { text: string }) {
  return (
    <div className="mt-4 rounded-[12px] rounded-tl-[4px] bg-[#012056] p-3.5 text-white">
      <div className="text-[13px] font-bold text-[#fec300]">VBrand Packaging replied</div>
      <p className="mt-1 whitespace-pre-line break-words text-[14px] leading-relaxed">{text}</p>
    </div>
  );
}

/** Admin only: write, edit or remove VBrand's public reply under a review. */
export function ReplyEditor({ review, onSaved }: { review: R; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const first = review.name.trim().split(/\s+/)[0];
  const quick = [`Thank you, ${first}! We appreciate your support.`, `Thank you, ${first}. We look forward to your next order.`, `Thank you for the feedback, ${first}. We will contact you to put this right.`];

  async function save(reply: string | null) {
    setBusy(true);
    const { data, error } = await supabase.from("vb_reviews").update({ reply, replied_at: reply ? new Date().toISOString() : null }).eq("id", review.id).select("id");
    setBusy(false);
    if (error || !data?.length) return toast.error(error?.message || "Couldn't save the reply. Sign in as admin and try again.");
    toast.success(reply ? "Reply is live" : "Reply removed");
    setOpen(false); onSaved();
  }

  if (!open) return (
    <div className="mt-3 flex gap-2">
      <button type="button" className="btn btn-primary btn-sm" onClick={() => { setText(review.reply || ""); setOpen(true); }}>{review.reply ? <><Pencil className="h-4 w-4" /> Edit reply</> : <><MessageSquareReply className="h-4 w-4" /> Reply</>}</button>
      {review.reply && <button type="button" className="btn btn-line btn-sm" disabled={busy} onClick={() => { if (confirm("Remove this reply?")) save(null); }}><Trash2 className="h-4 w-4" /> Remove</button>}
    </div>
  );
  return (
    <div className="mt-3 space-y-2.5">
      <div className="flex flex-wrap gap-1.5">{quick.map((q) => <button key={q} type="button" onClick={() => setText(q)} className="rounded-[9px] bg-[#e8eefe] px-3 py-2 text-left text-[13px] font-medium text-[#012056] transition hover:bg-[#d9e3fd]">{q}</button>)}</div>
      <textarea className="input" maxLength={600} aria-label={`Reply to ${review.name}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply…" />
      <div className="flex gap-2">
        <button type="button" className="btn btn-primary btn-sm" disabled={busy || !text.trim()} onClick={() => save(text.trim())}>{busy ? "Saving…" : "Post reply"}</button>
        <button type="button" className="btn btn-line btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}
