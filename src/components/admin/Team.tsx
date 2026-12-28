"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { ROLE } from "@/components/admin/auth";
import { Plant } from "@/components/admin/icons";

export type Mate = { user_id: string; email: string; role: string; full_name: string | null; must_change_password: boolean; see_points?: boolean };
const nameOf = (a: Mate) => a.full_name || a.email || "Staff";

/** The team, their roles, and the owner's checklist of who may see where products are made. */
export default function Team({ list, mine, onRemove, onDone }: { list: Mate[]; mine?: string; onRemove: (id: string) => void; onDone: () => void }) {
  const owner = useAdmin((s) => s.me?.role === "owner"), boss = useAdmin((s) => ["owner", "admin"].includes(s.me?.role || "")), [busy, setBusy] = useState("");
  async function change(a: Mate, p: { p_role?: string; p_points?: boolean }, done: string) {
    setBusy(a.user_id);
    const { error } = await supabase.rpc("vb_admin_set_staff", { p_user: a.user_id, ...p });
    setBusy("");
    if (error) return toast.error(error.message);
    toast.success(done); onDone();
  }
  return (
    <>
      <ul className="divide-y divide-line rounded-2xl border border-ink">
        {list.map((a) => (
          <li key={a.user_id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 text-[15px]">
            <span className="flex min-w-0 flex-1 basis-[200px] items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-lilac text-sm font-semibold uppercase">{nameOf(a).slice(0, 2)}</span>
              <span className="min-w-0"><b className="block truncate font-semibold">{nameOf(a)}</b><span className="block truncate text-[13.5px] text-ink-3">{a.email}{a.must_change_password ? " · hasn't signed in yet" : ""}</span></span>
            </span>
            <span className="flex items-center gap-2">
              {owner && a.role !== "owner" ? <select aria-label={`Role of ${nameOf(a)}`} className="input !min-h-[40px] !w-[128px] !py-0 !text-[14.5px]" disabled={busy === a.user_id} value={a.role} onChange={(e) => change(a, { p_role: e.target.value }, `${nameOf(a)} is now ${ROLE[e.target.value]}`)}><option value="admin">Manager</option><option value="staff">Staff</option></select> : <span className="rounded-md bg-mist px-2.5 py-1 text-[14px] font-semibold">{ROLE[a.role] || a.role}</span>}
              {boss && a.user_id !== mine && a.role !== "owner" && <button className="grid h-10 w-10 place-items-center rounded-lg text-ink-3 hover:bg-bad/10 hover:text-bad" onClick={() => confirm(`Remove ${nameOf(a)} from the team? They will no longer be able to sign in here.`) && onRemove(a.user_id)} aria-label={`Remove ${nameOf(a)}`}><Trash2 className="h-4 w-4" /></button>}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[14px] text-ink-3">The owner and managers can add, edit and delete products. Staff can only look at them.</p>

      <section className="rounded-2xl border border-line p-4" aria-label="Who can see production points">
        <h3 className="flex items-center gap-2 text-[17px] font-bold"><Plant className="h-5 w-5 text-[#012056]" /> Who can see production points</h3>
        <p className="mt-1 text-[14.5px] text-ink-3">{owner ? "Tick the people allowed to see which company makes each product. Everyone else won't see it anywhere." : "Only the owner can change this list."}</p>
        <ul className="mt-3 divide-y divide-line rounded-xl ring-1 ring-line">{list.map((a) => { const top = a.role === "owner"; return (
          <li key={a.user_id}><label className={`flex min-h-[48px] items-center gap-3 px-3.5 py-2 text-[15px] ${owner && !top ? "cursor-pointer hover:bg-mist" : ""}`}><input type="checkbox" className="h-5 w-5 accent-[#1450f0]" checked={top || !!a.see_points} disabled={top || !owner || busy === a.user_id} onChange={(e) => change(a, { p_points: e.target.checked }, e.target.checked ? `${nameOf(a)} can now see production points` : `${nameOf(a)} no longer sees production points`)} /><span className="min-w-0 flex-1 truncate font-medium">{nameOf(a)}</span><span className="text-[13.5px] text-ink-3">{top ? "Always" : ROLE[a.role] || a.role}</span></label></li>); })}
        </ul>
        {owner && list.length < 2 && <p className="mt-2.5 text-[14px] text-ink-3">Staff you create below appear here to be ticked.</p>}
      </section>
    </>
  );
}
