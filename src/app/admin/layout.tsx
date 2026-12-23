"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { motion } from "framer-motion";
import {
  Boxes, ChevronDown, ExternalLink, Factory, KeyRound, LayoutDashboard, LogOut, Mail, Menu, ReceiptText, Settings, ShieldCheck, UserRound, Users, X, LineChart, MessageCircle, Star,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { refreshProfile, useApp } from "@/lib/store";
import { chime, useAdmin } from "@/lib/adminStore";
import { money } from "@/lib/format";
import type { Order } from "@/lib/types";
import { Logo, Spinner } from "@/components/ui";
import { PressLoader } from "@/components/Splash";
import { PasswordInput, passwordProblem, type AdminMe } from "@/components/admin/auth";

const NAV = [
  { group: "Run the shop", items: [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/orders", label: "Orders", icon: ReceiptText },
    { href: "/admin/board", label: "Production", icon: Factory },
    { href: "/admin/customers", label: "Clients", icon: Users },
    { href: "/admin/business", label: "Business & invoices", icon: LineChart },
  ] },
  { group: "Grow", items: [
    { href: "/admin/whatsapp", label: "WhatsApp messages", icon: MessageCircle },
    { href: "/admin/reviews", label: "Reviews", icon: Star },
  ] },
  { group: "Catalogue", items: [
    { href: "/admin/products", label: "Products & prices", icon: Boxes },
  ] },
  { group: "Account", items: [
    { href: "/admin/emails", label: "Email log", icon: Mail },
    { href: "/admin/settings", label: "Settings", icon: Settings },
    { href: "/admin/profile", label: "My profile", icon: UserRound },
  ] },
];

/** Split screen used by the sign-in and first-password screens. */
function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[1fr_1.05fr]">
      <div className="bg-hero relative hidden overflow-hidden border-r border-ink lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="grid-floor" aria-hidden />
        <div className="glow glow-v left-10 top-1/3 h-80 w-80" aria-hidden />
        <div className="relative"><Logo /></div>
        <div className="relative">
          <PressLoader size={420} />
          <h2 className="mt-8 text-[34px] font-medium leading-tight">Every order, plate and print run<br />in one place.</h2>
          <p className="mt-3 max-w-[44ch] text-ink-3">Orders arrive live, payments confirm themselves, and production moves stage by stage.</p>
        </div>
        <div className="relative text-sm text-ink-3">VBrand staff workspace</div>
      </div>
      <div className="bg-dots flex items-center justify-center px-4 py-10">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          className="w-full max-w-[420px] rounded-[20px] border border-ink bg-white p-6 shadow-[6px_6px_0_#191919] lg:p-8">
          <div className="lg:hidden"><Logo /></div>
          {children}
        </motion.div>
      </div>
    </div>
  );
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (data?.user) await refreshProfile(data.user.id, data.user.email).catch(() => null);
    setBusy(false);
    if (error) toast.error(error.message === "Invalid login credentials" ? "That email and password don't match" : error.message);
  }
  return (
    <AuthFrame>
      <span className="mt-6 inline-flex items-center gap-2 rounded-full border border-ink px-3 py-1 text-[13px] lg:mt-0"><ShieldCheck className="h-3.5 w-3.5 text-blue" /> Staff only</span>
      <h1 className="mt-4 text-[28px] font-semibold leading-tight">Sign in to the admin</h1>
      <p className="mt-1.5 text-[15px] text-ink-3">Use the staff email and password you were given.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block"><span className="field-label">Email</span><input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label className="block"><span className="field-label">Password</span><PasswordInput value={password} onChange={setPassword} /></label>
        <button className="btn btn-primary btn-lg w-full" disabled={busy}>{busy ? <Spinner /> : <KeyRound className="h-5 w-5" />} Sign in</button>
      </form>
      <p className="mt-5 text-[13px] text-ink-3">Forgot your password? Ask the owner to issue you a new login under Settings → Team & logins.</p>
      <Link href="/" className="mt-5 block text-center text-sm text-ink-3 hover:text-ink">← Back to the site</Link>
    </AuthFrame>
  );
}

function NotStaff() {
  const session = useApp((s) => s.session)!;
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  async function claim(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { data, error } = await supabase.rpc("vb_claim_admin", { p_code: code });
    setBusy(false);
    if (error || !data) return toast.error("That setup code isn't right");
    await refreshProfile(session.user.id, session.user.email);
    toast.success("Admin access granted");
  }
  return (
    <AuthFrame>
      <h1 className="mt-6 text-[26px] font-semibold leading-tight lg:mt-0">This account isn&apos;t staff</h1>
      <p className="mt-2 text-[15px] text-ink-3">You&apos;re signed in as <b className="font-medium text-ink">{session.user.email}</b>. Sign out and use your staff login, or enter a setup code.</p>
      <button className="btn btn-primary btn-lg mt-6 w-full" onClick={() => supabase.auth.signOut()}><LogOut className="h-5 w-5" /> Sign out and use a staff login</button>
      <details className="mt-5 rounded-xl bg-mist p-3">
        <summary className="cursor-pointer text-sm">I have a setup code</summary>
        <form onSubmit={claim} className="mt-3 flex gap-2">
          <input className="input uppercase tracking-widest" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="XXXXXXXXXX" />
          <button className="btn btn-ink" disabled={busy || code.length < 6}>{busy ? <Spinner /> : "Activate"}</button>
        </form>
      </details>
    </AuthFrame>
  );
}

function FirstPassword({ me, onDone }: { me: AdminMe; onDone: () => void }) {
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [busy, setBusy] = useState(false);
  const problem = p1 ? passwordProblem(p1) : null;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (problem) return toast.error(problem);
    if (p1 !== p2) return toast.error("The two passwords don't match");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: p1 });
    if (error) { setBusy(false); return toast.error(/different/i.test(error.message) ? "Choose a password different from the temporary one" : error.message); }
    await supabase.rpc("vb_admin_password_changed");
    setBusy(false);
    toast.success("Password set. Welcome in.");
    onDone();
  }
  return (
    <AuthFrame>
      <h1 className="mt-6 text-[26px] font-semibold leading-tight lg:mt-0">Choose your own password</h1>
      <p className="mt-2 text-[15px] text-ink-3">You signed in with a one-time password for <b className="font-medium text-ink">{me.email}</b>. Set a new one to continue. You can change your email later in My profile.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block"><span className="field-label">New password</span><PasswordInput value={p1} onChange={setP1} auto="new-password" /></label>
        <div className="flex gap-1" aria-hidden>{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${p1.length > i * 4 + 2 ? (problem ? "bg-gold" : "bg-ok") : "bg-line"}`} />)}</div>
        {problem && <p className="-mt-2 text-xs text-ink-3">{problem}</p>}
        <label className="block"><span className="field-label">Type it again</span><PasswordInput value={p2} onChange={setP2} auto="new-password" /></label>
        <button className="btn btn-primary btn-lg w-full" disabled={busy}>{busy ? <Spinner /> : <KeyRound className="h-5 w-5" />} Save and continue</button>
      </form>
      <button className="mt-4 w-full text-sm text-ink-3 hover:text-ink" onClick={() => supabase.auth.signOut()}>Sign out</button>
    </AuthFrame>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const booted = useApp((s) => s.booted);
  const session = useApp((s) => s.session);
  const isAdmin = useApp((s) => s.isAdmin);
  const profile = useApp((s) => s.profile);
  const path = usePathname();
  const router = useRouter();
  const live = useAdmin((s) => s.live);
  const [me, setMe] = useState<AdminMe | null>(null);
  const [menu, setMenu] = useState(false);
  const [account, setAccount] = useState(false);
  const accRef = useRef<HTMLDivElement>(null);
  const uid = session?.user.id;

  useEffect(() => {
    if (!isAdmin) { setMe(null); return; }
    supabase.rpc("vb_admin_me").then(({ data }) => setMe((data as AdminMe) || null));
  }, [isAdmin, uid]);
  const reloadMe = () => supabase.rpc("vb_admin_me").then(({ data }) => setMe((data as AdminMe) || null));
  useEffect(() => { setMenu(false); setAccount(false); }, [path]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (accRef.current && !accRef.current.contains(e.target as Node)) setAccount(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    const a = useAdmin.getState();
    a.loadOrders(); a.loadCustomers(); a.loadProducts();
    const ch = supabase
      .channel("admin-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "vb_orders" }, (p) => {
        const o = p.new as Order;
        useAdmin.getState().upsertOrder(o);
        chime();
        toast.custom((t) => (
          <button onClick={() => { toast.dismiss(t.id); router.push(`/admin/orders?o=${o.id}`); }} className="flex items-center gap-3 rounded-xl border border-ink bg-white px-4 py-3 text-left shadow-[4px_4px_0_#731eff]">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-blue text-white"><ReceiptText className="h-5 w-5" /></span>
            <span><span className="block text-sm font-medium">New order {o.order_no}</span><span className="block text-xs text-ink-3">{o.customer_name || "Customer"} · {money(o.total)}</span></span>
          </button>
        ), { duration: 8000, position: "top-right" });
        useAdmin.getState().loadCustomers();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "vb_orders" }, (p) => {
        const o = p.new as Order, old = useAdmin.getState().orders?.find((x) => x.id === o.id);
        useAdmin.getState().upsertOrder(o);
        if (old && old.payment_status !== o.payment_status && (o.payment_status === "paid" || o.payment_status === "partial")) { chime(); toast.success(`Payment received · ${o.order_no}`); }
        if (old && old.payment_status !== "pending" && o.payment_status === "pending" && o.payment_method === "mpesa_manual") toast(`${o.order_no}: M-Pesa code to verify`, { icon: "🔎" });
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "vb_orders" }, (p) => useAdmin.getState().removeOrder((p.old as any).id))
      .subscribe((s) => useAdmin.getState().setLive(s === "SUBSCRIBED"));
    return () => { supabase.removeChannel(ch); };
  }, [isAdmin, router]);

  if (!booted) return null;
  if (!session) return <SignIn />;
  if (!isAdmin && profile?.id !== session.user.id) return <div className="bg-dots grid min-h-dvh place-items-center"><Spinner className="h-6 w-6 text-blue" /></div>;
  if (!isAdmin) return <NotStaff />;
  if (!me) return <div className="bg-dots grid min-h-dvh place-items-center"><Spinner className="h-6 w-6 text-blue" /></div>;
  if (me.must_change_password) return <FirstPassword me={me} onDone={reloadMe} />;

  const active = (href: string) => (href === "/admin" ? path === "/admin" : path?.startsWith(href));
  const name = me.full_name || profile?.full_name || session.user.email || "Staff";
  const initials = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  const nav = (
    <nav className="space-y-6" aria-label="Admin">
      {NAV.map((g) => (
        <div key={g.group}>
          <div className="px-3 pb-1.5 text-[12px] uppercase tracking-[.12em] text-ink-3">{g.group}</div>
          <ul className="space-y-0.5">
            {g.items.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition ${active(n.href) ? "bg-lilac font-medium text-ink" : "text-ink-2 hover:bg-mist hover:text-ink"}`}>
                  {active(n.href) && <motion.span layoutId="adminNav" className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-blue" />}
                  <n.icon className={`h-[18px] w-[18px] ${active(n.href) ? "text-blue" : ""}`} /> {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-dvh bg-[#fbfaff]">
      <header className="sticky top-0 z-40 h-14 border-b border-ink bg-white/95 backdrop-blur">
        <div className="flex h-full items-center gap-3 px-3 lg:px-5">
          <button className="grid h-10 w-10 place-items-center rounded-lg hover:bg-mist lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <Link href="/admin" className="flex items-center gap-2.5"><Logo /><span className="hidden rounded-md bg-ink px-2 py-0.5 text-[12px] text-white sm:inline">Admin</span></Link>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[13px] text-ink-3 sm:flex">
              <span className="relative flex h-2 w-2">{live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-60" />}<span className={`relative inline-flex h-2 w-2 rounded-full ${live ? "bg-ok" : "bg-line"}`} /></span>
              {live ? "Live" : "Connecting…"}
            </span>
            <Link href="/" target="_blank" className="btn btn-line btn-sm hidden md:inline-flex"><ExternalLink className="h-4 w-4" /> View site</Link>
            <div className="relative" ref={accRef}>
              <button onClick={() => setAccount(!account)} className="flex items-center gap-2 rounded-full border border-ink py-1 pl-1 pr-2.5 hover:bg-mist" aria-expanded={account} aria-label="Account menu">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-blue text-[12px] font-semibold text-white">{initials}</span>
                <ChevronDown className="h-4 w-4" />
              </button>
              {account && (
                <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-ink bg-white shadow-[4px_4px_0_#191919]">
                  <div className="border-b border-line px-4 py-3"><div className="truncate font-medium">{name}</div><div className="truncate text-xs text-ink-3">{session.user.email} · {me.role}</div></div>
                  <Link href="/admin/profile" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-mist"><UserRound className="h-4 w-4" /> My profile & password</Link>
                  <Link href="/" target="_blank" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-mist"><ExternalLink className="h-4 w-4" /> Open customer site</Link>
                  <button onClick={() => supabase.auth.signOut()} className="flex w-full items-center gap-2.5 border-t border-line px-4 py-2.5 text-left text-sm text-bad hover:bg-bad/5"><LogOut className="h-4 w-4" /> Sign out</button>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="lg:flex">
        <aside className="sticky top-14 hidden h-[calc(100dvh-56px)] w-[248px] shrink-0 flex-col overflow-y-auto border-r border-line bg-white px-3 py-5 lg:flex">
          {nav}
          <div className="mt-auto rounded-xl border border-ink bg-lilac p-3 text-[13px]">
            <div className="font-medium">Grow the team</div>
            <p className="mt-0.5 text-ink-3">Create staff logins and connect design tools in Settings.</p>
            <Link href="/admin/settings?tab=team" className="mt-2 inline-flex items-center gap-1 text-blue">Team & logins →</Link>
          </div>
        </aside>

        {menu && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal>
            <button className="absolute inset-0 bg-black/40" onClick={() => setMenu(false)} aria-label="Close menu" />
            <motion.div initial={{ x: -300 }} animate={{ x: 0 }} transition={{ type: "spring", damping: 28, stiffness: 300 }} className="absolute inset-y-0 left-0 flex w-[280px] flex-col overflow-y-auto border-r border-ink bg-white px-3 py-4">
              <div className="mb-5 flex items-center justify-between px-2"><Logo /><button className="grid h-9 w-9 place-items-center rounded-lg hover:bg-mist" onClick={() => setMenu(false)} aria-label="Close menu"><X className="h-5 w-5" /></button></div>
              {nav}
              <button onClick={() => supabase.auth.signOut()} className="mt-6 flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-bad hover:bg-bad/5"><LogOut className="h-4 w-4" /> Sign out</button>
            </motion.div>
          </div>
        )}

        <main className="bg-dots min-w-0 flex-1">
          <div className="mx-auto max-w-[1360px] px-4 py-6 lg:px-8 lg:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
