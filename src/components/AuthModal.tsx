"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Eye, EyeOff } from "lucide-react";
import { notify, supabase } from "@/lib/supabase";
import { refreshProfile, useApp } from "@/lib/store";
import { Field, Logo, Sheet, Spinner } from "./ui";

export default function AuthModal() {
  const { open, mode: initialMode, reason } = useApp((s) => s.auth);
  const closeAuth = useApp((s) => s.closeAuth);
  const runAfterAuth = useApp((s) => s.runAfterAuth);
  const [mode, setMode] = useState<"signin" | "signup" | "reset">(initialMode);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ full_name: "", business_name: "", phone: "", email: "", password: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  useEffect(() => { if (open) setMode(initialMode); }, [open, initialMode]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const email = f.email.trim().toLowerCase();
      if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/account?reset=1` });
        if (error) throw error;
        toast.success("Check your email for a reset link");
        setMode("signin");
        return;
      }
      if (mode === "signup") {
        if (f.full_name.trim().length < 2) throw new Error("Enter your full name");
        if (f.password.length < 6) throw new Error("Password needs at least 6 characters");
        const { data, error } = await supabase.auth.signUp({
          email,
          password: f.password,
          options: { data: { app: "vbrand", full_name: f.full_name.trim(), phone: f.phone.trim(), business_name: f.business_name.trim() } },
        });
        if (error) throw error;
        if (!data.session) {
          toast.success("Account created. Check your email to confirm, then sign in.");
          setMode("signin");
          return;
        }
        await refreshProfile(data.session.user.id, email, data.session.user.user_metadata);
        notify("welcome");
        toast.success(`Karibu, ${f.full_name.trim().split(" ")[0]}`);
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password: f.password });
        if (error) throw new Error(error.message === "Invalid login credentials" ? "That email and password don't match. Try again or reset your password." : error.message);
        await refreshProfile(data.user.id, email, data.user.user_metadata);
        toast.success("Signed in");
      }
      setF({ ...f, password: "" });
      runAfterAuth();
    } catch (err: any) {
      const m = String(err?.message || err);
      toast.error(/already registered/i.test(m) ? "That email already has an account. Sign in instead." : m);
      if (/already registered/i.test(m)) setMode("signin");
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : "Sign in";

  return (
    <Sheet open={open} onClose={closeAuth}>
      <form onSubmit={submit} className="px-6 pb-8 pt-5 lg:px-8 lg:pt-8">
        <Logo />
        <h2 className="display-md mt-6 text-[28px]">{title}</h2>
        <p className="mt-2 text-[15px] text-ink-3">
          {reason || (mode === "signup" ? "Save designs, place orders and track production from your phone." : mode === "reset" ? "We'll email you a link to choose a new password." : "Welcome back. Pick up where you left off.")}
        </p>

        <div className="mt-6 space-y-4">
          {mode === "signup" && (
            <>
              <Field label="Full name"><input className="input" value={f.full_name} onChange={set("full_name")} autoComplete="name" required /></Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Business name"><input className="input" value={f.business_name} onChange={set("business_name")} autoComplete="organization" placeholder="e.g. Umoja Bakers" /></Field>
                <Field label="Phone (M-Pesa)"><input className="input" value={f.phone} onChange={set("phone")} autoComplete="tel" inputMode="tel" placeholder="0712 345 678" required /></Field>
              </div>
            </>
          )}
          <Field label="Email"><input className="input" type="email" value={f.email} onChange={set("email")} autoComplete="email" required /></Field>
          {mode !== "reset" && (
            <Field label="Password">
              <div className="relative">
                <input className="input pr-12" type={show ? "text" : "password"} value={f.password} onChange={set("password")} autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={6} />
                <button type="button" className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:bg-mist" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
          )}
        </div>

        <button className="btn btn-primary btn-lg btn-shine mt-7 w-full" disabled={busy}>
          {busy && <Spinner />} {mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}
        </button>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
          {mode === "signin" ? (
            <>
              <button type="button" className="font-semibold text-blue" onClick={() => setMode("signup")}>New here? Create an account</button>
              <button type="button" className="text-ink-3 hover:text-ink" onClick={() => setMode("reset")}>Forgot password</button>
            </>
          ) : (
            <button type="button" className="font-semibold text-blue" onClick={() => setMode("signin")}>Already have an account? Sign in</button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
