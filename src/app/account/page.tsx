"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { LogOut, Palette, UserRound } from "lucide-react";
import type { Design } from "@/lib/types";
import { supabase } from "@/lib/supabase";
import { refreshProfile, useApp } from "@/lib/store";
import { timeAgo } from "@/lib/format";
import { Empty, Field, Spinner } from "@/components/ui";

function Account() {
  const session = useApp((s) => s.session);
  const profile = useApp((s) => s.profile);
  const booted = useApp((s) => s.booted);
  const openAuth = useApp((s) => s.openAuth);
  const params = useSearchParams();
  const [f, setF] = useState({ full_name: "", phone: "", business_name: "", location: "", anniversary: "", wa_opt_in: true });
  const [designs, setDesigns] = useState<Design[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState("");

  useEffect(() => { if (profile) setF({ full_name: profile.full_name || "", phone: profile.phone || "", business_name: profile.business_name || "", location: profile.location || "", anniversary: (profile as any).anniversary || "", wa_opt_in: (profile as any).wa_opt_in ?? true }); }, [profile]);
  useEffect(() => {
    if (!session) return;
    supabase.from("vb_designs").select("id,name,preview_url,updated_at,product_id").eq("user_id", session.user.id).order("updated_at", { ascending: false }).then(({ data }) => setDesigns((data as Design[]) || []));
  }, [session]);

  if (!booted) return null;
  if (!session) return <div className="mx-auto max-w-[720px] px-4 py-12"><Empty icon={<UserRound className="h-6 w-6" />} title="Sign in to your account" body="Save designs, place orders and track production." action={<button className="btn btn-primary" onClick={() => openAuth("signin")}>Sign in</button>} /></div>;

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { error } = await supabase.from("vb_profiles").update({ ...f, anniversary: f.anniversary || null }).eq("id", session!.user.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    await refreshProfile(session!.user.id, session!.user.email);
    toast.success("Profile saved");
  }
  async function setPassword() {
    if (pw.length < 6) return toast.error("Use at least 6 characters");
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) return toast.error(error.message);
    setPw(""); toast.success("Password updated");
  }
  async function removeDesign(id: string) {
    const { error } = await supabase.from("vb_designs").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setDesigns((d) => d?.filter((x) => x.id !== id) || null);
    toast.success("Design deleted");
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8 lg:px-8 lg:py-12">
      <div className="flex items-center justify-between gap-4">
        <h1 className="display text-[32px] lg:text-[46px]">Account</h1>
        <button className="btn btn-line btn-sm" onClick={async () => { await supabase.auth.signOut(); toast.success("Signed out"); }}><LogOut className="h-4 w-4" /> Sign out</button>
      </div>
      <p className="mt-1 text-ink-3">{session.user.email}</p>

      {params.get("reset") && (
        <div className="mt-6 rounded-2xl bg-gold/15 p-5">
          <div className="font-bold">Choose a new password</div>
          <div className="mt-3 flex gap-2"><input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" /><button className="btn btn-primary" onClick={setPassword}>Save</button></div>
        </div>
      )}

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1.3fr]">
        <form onSubmit={save} className="space-y-4">
          <h2 className="text-lg font-bold">Your details</h2>
          <Field label="Full name"><input className="input" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
          <Field label="Business name"><input className="input" value={f.business_name} onChange={(e) => setF({ ...f, business_name: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="WhatsApp number"><input className="input" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <Field label="Location"><input className="input" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business anniversary" hint="We'll send you a greeting on the day"><input className="input" type="date" value={f.anniversary} onChange={(e) => setF({ ...f, anniversary: e.target.value })} /></Field>
            <label className="flex items-center gap-3 self-end rounded-[12px] bg-[#e8eefe] px-3 py-3 text-[14px]"><input type="checkbox" className="h-5 w-5 accent-[#012056]" checked={f.wa_opt_in} onChange={(e) => setF({ ...f, wa_opt_in: e.target.checked })} /> Send me VBrand updates on WhatsApp</label>
          </div>
          <button className="btn btn-ink" disabled={busy}>{busy && <Spinner />} Save details</button>
        </form>

        <section className="rounded-[16px] bg-[#012056] p-6 text-white">
          <h2 className="text-lg font-bold">Orders & invoices</h2>
          <p className="mt-1 text-[15px] text-white/80">Track production, pay a balance and download your invoices.</p>
          <div className="mt-4 flex flex-wrap gap-2"><Link href="/orders" className="btn btn-primary">My orders</Link><Link href="/shop" className="btn btn-line">Order packaging</Link><Link href="/?review=1" className="btn btn-line">Leave a review</Link></div>
        </section>
      </div>
    </div>
  );
}

export default function AccountPage() { return <Suspense><Account /></Suspense>; }
