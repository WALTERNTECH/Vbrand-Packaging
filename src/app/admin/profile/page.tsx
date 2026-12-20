"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { KeyRound, Mail, ShieldCheck, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { refreshProfile, useApp } from "@/lib/store";
import { Spinner } from "@/components/ui";
import { PasswordInput, passwordProblem, type AdminMe } from "@/components/admin/auth";

async function authFn<T = any>(action: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(`vb-auth?action=${action}`, { body });
  if (error) {
    let j: any = null;
    try { j = await (error as any).context?.json?.(); } catch { /* not JSON */ }
    throw new Error(j?.error || "Something went wrong. Try again.");
  }
  return data as T;
}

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
  // When the new email already belongs to another login: prove it's yours, then move admin access onto it.
  const [taken, setTaken] = useState<string | null>(null);
  const [takenPw, setTakenPw] = useState("");
  const [takenCode, setTakenCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);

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
      if (error && /already uses/i.test(error.message)) { setTaken(next); setTakenPw(""); setTakenCode(""); setCodeSent(false); return; }
      if (error) throw error;
      await supabase.auth.refreshSession();
      await confirmPassword(next, emailPw); // fresh session under the new email
      setEmail(""); setEmailPw("");
      toast.success(`Done. Sign in with ${next} from now on.`);
    } catch (err: any) { toast.error(err.message || "Couldn't change the email"); }
    finally { setBusy(null); }
  }

  async function moveToTaken(e: React.FormEvent) {
    e.preventDefault();
    if (!taken) return;
    setBusy("move");
    try {
      const byCode = codeSent && !!takenCode;
      const r = await authFn<{ token_hash?: string }>("admin_move", { email: taken, ...(byCode ? { code: takenCode } : { password: takenPw }) });
      const { data, error } = byCode
        ? await supabase.auth.verifyOtp({ token_hash: r.token_hash!, type: "magiclink" })
        : await supabase.auth.signInWithPassword({ email: taken, password: takenPw });
      if (error || !data.user) throw error || new Error("Moved. Sign in with the new email.");
      await refreshProfile(data.user.id, taken);
      toast.success(`You're now signed in as ${taken}. Use its password from now on.`);
      setTaken(null); setEmail(""); setEmailPw(""); setTakenPw("");
    } catch (err: any) { toast.error(err.message); }
    finally { setBusy(null); }
  }

  async function sendMoveCode() {
    if (!taken) return;
    setBusy("code");
    try {
      const r = await authFn<{ delivered: boolean }>("send_code", { email: taken, purpose: "signin" });
      if (!r.delivered) toast.error("Email codes start working once Gmail is set up in Settings → Email. Use the password for now.");
      else { setCodeSent(true); toast.success(`Code sent to ${taken}`); }
    } catch (err: any) { toast.error(err.message); }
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
          {taken ? (
            <form onSubmit={moveToTaken} className="space-y-4">
              <div className="rounded-xl border border-ink bg-[#fff7d6] p-3 text-sm">
                <b className="font-medium">{taken} already has a login</b>, probably from another of your apps or a customer account. Two logins can&apos;t share an email, so we&apos;ll move your admin access onto that login. Prove it&apos;s yours:
              </div>
              {codeSent ? (
                <label className="block"><span className="field-label">6-digit code from {taken}</span><input className="input tabular tracking-[0.4em]" inputMode="numeric" maxLength={6} value={takenCode} onChange={(e) => setTakenCode(e.target.value.replace(/\D/g, ""))} required /></label>
              ) : (
                <label className="block"><span className="field-label">That login&apos;s password</span><PasswordInput value={takenPw} onChange={setTakenPw} /></label>
              )}
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-primary" disabled={busy === "move"}>{busy === "move" && <Spinner />} Move my admin access</button>
                {!codeSent && <button type="button" className="btn btn-line" onClick={sendMoveCode} disabled={busy === "code"}>{busy === "code" && <Spinner />} Email me a code instead</button>}
                <button type="button" className="px-3 text-sm text-ink-3 hover:text-ink" onClick={() => setTaken(null)}>Cancel</button>
              </div>
              <p className="text-xs text-ink-3">Afterwards you sign in with {taken} and that login&apos;s password. Your old one-time login is switched off.</p>
            </form>
          ) : (
          <form onSubmit={saveEmail} className="space-y-4">
            <label className="block"><span className="field-label">New email</span><input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={current} required /></label>
            <label className="block"><span className="field-label">Current password</span><PasswordInput value={emailPw} onChange={setEmailPw} /></label>
            <button className="btn btn-primary" disabled={busy === "email"}>{busy === "email" && <Spinner />} Change email</button>
          </form>
          )}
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
