"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { KeyRound, Mail, ShieldCheck, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { refreshProfile, useApp } from "@/lib/store";
import { Spinner } from "@/components/ui";
import { PasswordInput, passwordProblem, type AdminMe } from "@/components/admin/auth";

/** Check the current password again before changing sign-in details. */
async function confirmPassword(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error("Your current password isn't right");
}

const Card = ({ icon: Icon, title, sub, children }: { icon: any; title: string; sub: string; children: React.ReactNode }) => (
  <section className="rounded-[20px] border border-ink bg-white p-5 shadow-[4px_4px_0_#191919] lg:p-6">
    <div className="flex items-start gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-lilac text-blue"><Icon className="h-5 w-5" /></span>
      <div><h2 className="text-[18px] font-medium">{title}</h2><p className="text-sm text-ink-3">{sub}</p></div>
    </div>
    <div className="mt-5">{children}</div>
  </section>
);

export default function AdminProfile() {
  const session = useApp((s) => s.session)!;
  const [me, setMe] = useState<AdminMe | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [emailPw, setEmailPw] = useState("");
  const [cur, setCur] = useState("");
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    supabase.rpc("vb_admin_me").then(({ data }) => { const m = data as AdminMe; setMe(m); setName(m?.full_name || ""); });
  }, []);
  const current = session.user.email || "";
  const placeholder = /\.test$/.test(current);

  async function saveName(e: React.FormEvent) {
    e.preventDefault(); setBusy("name");
    const { error } = await supabase.rpc("vb_admin_update_name", { p_name: name });
    setBusy(null);
    if (error) return toast.error(error.message);
    await refreshProfile(session.user.id, current);
    toast.success("Name saved");
  }

  async function saveEmail(e: React.FormEvent) {
    e.preventDefault();
    const next = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(next)) return toast.error("Enter a valid email address");
    if (next === current) return toast.error("That's already your email");
    setBusy("email");
    try {
      await confirmPassword(current, emailPw);
      const { error } = await supabase.rpc("vb_admin_change_email", { p_email: next });
      if (error) throw error;
      await supabase.auth.refreshSession();
      await confirmPassword(next, emailPw); // fresh session under the new email
      setEmail(""); setEmailPw("");
      toast.success(`Done. Sign in with ${next} from now on.`);
    } catch (err: any) { toast.error(err.message || "Couldn't change the email"); }
    finally { setBusy(null); }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    const problem = passwordProblem(p1);
    if (problem) return toast.error(problem);
    if (p1 !== p2) return toast.error("The two new passwords don't match");
    setBusy("pw");
    try {
      await confirmPassword(current, cur);
      const { error } = await supabase.auth.updateUser({ password: p1 });
      if (error) throw new Error(/different/i.test(error.message) ? "Choose a password different from the current one" : error.message);
      await supabase.rpc("vb_admin_password_changed");
      setCur(""); setP1(""); setP2("");
      toast.success("Password changed");
    } catch (err: any) { toast.error(err.message); }
    finally { setBusy(null); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display-md text-[30px] lg:text-[38px]">My profile</h1>
        <p className="text-ink-3">Your staff login for the VBrand admin.</p>
      </div>

      {placeholder && (
        <div className="max-w-3xl rounded-2xl border border-ink bg-[#fff7d6] p-4 text-sm">
          <b className="font-medium">You&apos;re still on the one-time login email.</b> Change it to your real email below so the login is yours.
        </div>
      )}

      <div className="grid max-w-5xl gap-6 lg:grid-cols-2">
        <Card icon={UserRound} title="Your details" sub={me ? `Role: ${me.role}` : "Loading…"}>
          <form onSubmit={saveName} className="space-y-4">
            <label className="block"><span className="field-label">Name</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></label>
            <div className="flex items-center gap-2 rounded-xl bg-mist px-3 py-2.5 text-sm"><ShieldCheck className="h-4 w-4 text-blue" /> Signed in as <b className="truncate font-medium">{current}</b></div>
            <button className="btn btn-primary" disabled={busy === "name"}>{busy === "name" && <Spinner />} Save name</button>
          </form>
        </Card>

        <Card icon={Mail} title="Sign-in email" sub="The address you use to sign in to the admin">
          <form onSubmit={saveEmail} className="space-y-4">
            <label className="block"><span className="field-label">New email</span><input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={current} required /></label>
            <label className="block"><span className="field-label">Current password</span><PasswordInput value={emailPw} onChange={setEmailPw} /></label>
            <button className="btn btn-primary" disabled={busy === "email"}>{busy === "email" && <Spinner />} Change email</button>
          </form>
        </Card>

        <Card icon={KeyRound} title="Password" sub="Use 10+ characters with letters and numbers">
          <form onSubmit={savePassword} className="space-y-4">
            <label className="block"><span className="field-label">Current password</span><PasswordInput value={cur} onChange={setCur} /></label>
            <label className="block"><span className="field-label">New password</span><PasswordInput value={p1} onChange={setP1} auto="new-password" /></label>
            <label className="block"><span className="field-label">Type it again</span><PasswordInput value={p2} onChange={setP2} auto="new-password" /></label>
            <button className="btn btn-primary" disabled={busy === "pw"}>{busy === "pw" && <Spinner />} Change password</button>
          </form>
        </Card>
      </div>
    </div>
  );
}
