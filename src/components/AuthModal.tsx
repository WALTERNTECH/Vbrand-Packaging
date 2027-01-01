"use client";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { ArrowLeft, Eye, EyeOff, MailCheck } from "lucide-react";
import { notify, supabase } from "@/lib/supabase";
import { refreshProfile, useApp } from "@/lib/store";
import { Field, Logo, Sheet, Spinner } from "./ui";

type Mode = "signin" | "signup" | "reset" | "code";
type Purpose = "signup" | "signin" | "reset";

/** Calls vb-auth and surfaces its own error text. */
async function authFn<T = any>(action: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(`vb-auth?action=${action}`, { body });
  if (error) {
    let j: any = null;
    try { j = await (error as any).context?.json?.(); } catch { /* not JSON */ }
    const e = new Error(j?.error || "Something went wrong. Try again.") as any;
    e.exists = j?.exists; e.missing = j?.missing;
    throw e;
  }
  return data as T;
}

function CodeBoxes({ value, onChange, onDone }: { value: string; onChange: (v: string) => void; onDone: (v: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { refs.current[0]?.focus(); }, []);
  const put = (i: number, raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) { onChange(value.slice(0, i) + value.slice(i + 1)); return; }
    const next = (value.slice(0, i) + digits + value.slice(i + digits.length)).slice(0, 6);
    onChange(next);
    refs.current[Math.min(i + digits.length, 5)]?.focus();
    if (next.length === 6) onDone(next);
  };
  return (
    <div className="flex justify-between gap-2" onPaste={(e) => { const d = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6); if (d) { e.preventDefault(); onChange(d); refs.current[Math.min(d.length, 5)]?.focus(); if (d.length === 6) onDone(d); } }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el; }} value={value[i] || ""} inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} maxLength={6} aria-label={`Digit ${i + 1}`}
          onChange={(e) => put(i, e.target.value)}
          onKeyDown={(e) => { if (e.key === "Backspace" && !value[i] && i > 0) refs.current[i - 1]?.focus(); }}
          className="h-14 w-full min-w-0 rounded-xl border border-ink bg-white text-center text-[24px] font-semibold tabular shadow-[2px_2px_0_#191919] outline-none transition focus:-translate-y-0.5 focus:shadow-[3px_3px_0_#1d4fc4]" />
      ))}
    </div>
  );
}

export default function AuthModal() {
  const { open, mode: initialMode, reason } = useApp((s) => s.auth);
  const closeAuth = useApp((s) => s.closeAuth);
  const runAfterAuth = useApp((s) => s.runAfterAuth);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [purpose, setPurpose] = useState<Purpose>("signup");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [codeSignin, setCodeSignin] = useState(false);
  const [f, setF] = useState({ full_name: "", business_name: "", phone: "", email: "", password: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const email = f.email.trim().toLowerCase();

  useEffect(() => { if (open) { setMode(initialMode); setCode(""); setCodeSignin(false); } }, [open, initialMode]);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);

  async function finish(userId: string, meta: any, welcome: boolean) {
    await refreshProfile(userId, email, meta);
    if (welcome) notify("welcome");
    toast.success(welcome ? `Karibu, ${f.full_name.trim().split(" ")[0] || "there"}` : "Signed in");
    setF({ ...f, password: "" }); setCode("");
    runAfterAuth();
  }

  /** Emails a code. Returns false when the shop has no mailbox set up yet (use the old flow). */
  async function sendCode(p: Purpose) {
    const r = await authFn<{ delivered: boolean }>("send_code", { email, purpose: p });
    if (!r.delivered) return false;
    setPurpose(p); setCode(""); setWait(45); setMode("code");
    toast.success(`Code sent to ${email}`);
    return true;
  }

  async function passwordSignup() {
    const { data, error } = await supabase.auth.signUp({ email, password: f.password, options: { data: { app: "vbrand", full_name: f.full_name.trim(), phone: f.phone.trim(), business_name: f.business_name.trim() } } });
    if (error) throw error;
    if (!data.session) { toast.success("Account created. Check your email to confirm, then sign in."); setMode("signin"); return; }
    await finish(data.session.user.id, data.session.user.user_metadata, true);
  }

  async function verify(c = code) {
    if (c.length !== 6 || busy) return;
    setBusy(true);
    try {
      if (purpose === "signup") {
        await authFn("verify_signup", { email, code: c, password: f.password, full_name: f.full_name, phone: f.phone, business_name: f.business_name });
        const { data, error } = await supabase.auth.signInWithPassword({ email, password: f.password });
        if (error) throw error;
        await finish(data.user.id, data.user.user_metadata, true);
      } else if (purpose === "signin") {
        const { token_hash } = await authFn<{ token_hash: string }>("verify_signin", { email, code: c });
        const { data, error } = await supabase.auth.verifyOtp({ token_hash, type: "magiclink" });
        if (error || !data.user) throw error || new Error("Couldn't sign you in");
        await finish(data.user.id, data.user.user_metadata, false);
      } else {
        if (f.password.length < 6) throw new Error("Choose a new password of at least 6 characters");
        await authFn("verify_reset", { email, code: c, password: f.password });
        const { data, error } = await supabase.auth.signInWithPassword({ email, password: f.password });
        if (error) throw error;
        toast.success("Password changed");
        await finish(data.user.id, data.user.user_metadata, false);
      }
    } catch (err: any) {
      setCode("");
      toast.error(String(err?.message || err));
      if (err?.exists) setMode("signin");
    } finally { setBusy(false); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (mode === "code") return verify();
    setBusy(true);
    try {
      if (mode === "reset") {
        if (!(await sendCode("reset"))) {
          const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/account?reset=1` });
          if (error) throw error;
          toast.success("Check your email for a reset link");
          setMode("signin");
        }
        return;
      }
      if (mode === "signup") {
        if (f.full_name.trim().length < 2) throw new Error("Enter your full name");
        if (f.password.length < 6) throw new Error("Password needs at least 6 characters");
        if (!(await sendCode("signup"))) await passwordSignup();
        return;
      }
      if (codeSignin) {
        if (!(await sendCode("signin"))) { toast.error("Email codes aren't switched on yet. Use your password."); setCodeSignin(false); }
        return;
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email, password: f.password });
      if (error) throw new Error(error.message === "Invalid login credentials" ? "That email and password don't match. Try again, or sign in with an email code." : error.message);
      await finish(data.user.id, data.user.user_metadata, false);
    } catch (err: any) {
      const m = String(err?.message || err);
      toast.error(/already registered/i.test(m) ? "That email already has an account. Sign in instead." : m);
      if (/already registered|already has an account/i.test(m)) setMode("signin");
      if (err?.missing) setMode("signup");
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "code" ? "Check your email" : mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : "Sign in";
  const sub = mode === "code"
    ? <>We sent a 6-digit code to <b className="text-ink">{email}</b>. It works for 10 minutes.</>
    : reason || (mode === "signup" ? "Save designs, place orders and track production from your phone." : mode === "reset" ? "We'll email you a code to choose a new password." : "Welcome back. Pick up where you left off.");
  const cta = mode === "code" ? (purpose === "signup" ? "Confirm & create account" : purpose === "reset" ? "Save new password" : "Sign in")
    : mode === "signup" ? "Create account" : mode === "reset" || codeSignin ? "Email me a code" : "Sign in";

  return (
    <Sheet open={open} onClose={closeAuth}>
      <form onSubmit={submit} className="px-6 pb-8 pt-5 lg:px-8 lg:pt-8">
        <div className="flex items-center justify-between">
          <Logo />
          {mode === "code" && <button type="button" className="flex items-center gap-1 text-sm text-ink-3 hover:text-ink" onClick={() => setMode(purpose)}><ArrowLeft className="h-4 w-4" /> Change email</button>}
        </div>
        {mode === "code" && <span className="mt-6 grid h-12 w-12 place-items-center rounded-full border border-ink bg-[#f3efff] shadow-[2px_2px_0_#191919]"><MailCheck className="h-5 w-5 text-blue" /></span>}
        <h2 className="display-md mt-6 text-[28px]">{title}</h2>
        <p className="mt-2 text-[15px] text-ink-3">{sub}</p>

        <div className="mt-6 space-y-4">
          {mode === "code" ? (
            <>
              <CodeBoxes value={code} onChange={setCode} onDone={(v) => { if (purpose !== "reset") verify(v); }} />
              {purpose === "reset" && (
                <Field label="New password">
                  <div className="relative">
                    <input className="input pr-12" type={show ? "text" : "password"} value={f.password} onChange={set("password")} autoComplete="new-password" minLength={6} required />
                    <button type="button" className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:bg-mist" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                  </div>
                </Field>
              )}
              <p className="text-sm text-ink-3">
                No email? Check spam, or{" "}
                <button type="button" className="font-semibold text-blue disabled:text-ink-3" disabled={wait > 0 || busy} onClick={async () => { setBusy(true); try { await sendCode(purpose); } catch (e: any) { toast.error(e.message); } finally { setBusy(false); } }}>
                  {wait > 0 ? `send again in ${wait}s` : "send a new code"}
                </button>
              </p>
            </>
          ) : (
            <>
              {mode === "signup" && (
                <>
                  <Field label="Full name"><input className="input" value={f.full_name} onChange={set("full_name")} autoComplete="name" required /></Field>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Business name"><input className="input" value={f.business_name} onChange={set("business_name")} autoComplete="organization" placeholder="e.g. Umoja Bakers" /></Field>
                    <Field label="WhatsApp number"><input className="input" value={f.phone} onChange={set("phone")} autoComplete="tel" inputMode="tel" placeholder="0712 345 678" required /></Field>
                  </div>
                </>
              )}
              <Field label="Email"><input className="input" type="email" value={f.email} onChange={set("email")} autoComplete="email" required /></Field>
              {(mode === "signup" || (mode === "signin" && !codeSignin)) && (
                <Field label={mode === "signup" ? "Choose a password" : "Password"}>
                  <div className="relative">
                    <input className="input pr-12" type={show ? "text" : "password"} value={f.password} onChange={set("password")} autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={6} />
                    <button type="button" className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:bg-mist" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </Field>
              )}
            </>
          )}
        </div>

        <button className="btn btn-primary btn-lg btn-shine mt-7 w-full" disabled={busy || (mode === "code" && code.length !== 6)}>
          {busy && <Spinner />} {cta}
        </button>

        {mode === "signin" && (
          <button type="button" className="btn btn-line mt-3 w-full" onClick={() => setCodeSignin(!codeSignin)}>
            {codeSignin ? "Use my password instead" : "Email me a sign-in code instead"}
          </button>
        )}

        {mode !== "code" && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
            {mode === "signin" ? (
              <>
                <button type="button" className="font-semibold text-blue" onClick={() => setMode("signup")}>New here? Create an account</button>
                <button type="button" className="text-ink-3 hover:text-ink" onClick={() => { setMode("reset"); setF({ ...f, password: "" }); }}>Forgot password</button>
              </>
            ) : (
              <button type="button" className="font-semibold text-blue" onClick={() => setMode("signin")}>Already have an account? Sign in</button>
            )}
          </div>
        )}
      </form>
    </Sheet>
  );
}
