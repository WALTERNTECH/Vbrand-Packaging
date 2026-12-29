"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { motion } from "framer-motion";
import {
  Bell, Images, Box, Package, ChevronDown, ExternalLink, Headset, KeyRound, LogOut, Mail, Menu, MessageCircle, ReceiptText, ShieldCheck, Star, UserRound, Users, X, type LucideIcon,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { refreshProfile, useApp } from "@/lib/store";
import { chime, useAdmin } from "@/lib/adminStore";
import { money } from "@/lib/format";
import type { Order } from "@/lib/types";
import { Logo, Spinner } from "@/components/ui";
import { PressLoader } from "@/components/Splash";
import { Fira_Sans_Condensed } from "next/font/google";
import HelpSheet from "@/components/admin/HelpSheet";
import { Bars, Cart, Coins, Doc, Gear, Home, Lorry, People, Person, Plant } from "@/components/admin/icons";
import { AdminLogo, toPrice } from "@/components/admin/ui";
import { PasswordInput, passwordProblem, ROLE, type AdminMe } from "@/components/admin/auth";

const narrow = Fira_Sans_Condensed({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });

// The client's menu, in his order. Pages that aren't in his design sit in the account menu.
const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/admin", label: "Dashboard", icon: Home },
  { href: "/admin/customers", label: "Customers", icon: People },
  { href: "/admin/products", label: "Products", icon: Box },
  { href: "/admin/orders", label: "Orders", icon: Cart },
  { href: "/admin/accounting", label: "Accounting", icon: Coins },
  { href: "/admin/quotations", label: "Quotations", icon: Doc },
  { href: "/admin/board", label: "Manufacturing", icon: Plant },
  { href: "/admin/deliveries", label: "Deliveries", icon: Lorry },
  { href: "/admin/inventory", label: "Inventory", icon: Package },
  { href: "/admin/business", label: "Reports", icon: Bars },
  { href: "/admin/effect", label: "VBrand Effect", icon: Images },
  { href: "/admin/settings", label: "Settings", icon: Gear },
];
const MORE: typeof NAV = [
  { href: "/admin/whatsapp", label: "WhatsApp & broadcast list", icon: MessageCircle },
  { href: "/admin/reviews", label: "Reviews", icon: Star },
  { href: "/admin/emails", label: "Email log", icon: Mail },
];

const BOOKS = [["", "Overview"], ["inv", "Invoices"], ["pay", "Payments"], ["exp", "Expenses"], ["ar", "Receivables"], ["ap", "Payables"], ["coa", "Chart of Accounts"], ["rep", "Reports"]];
/** The list that opens under Accounting. */
function BooksMenu({ onGo }: { onGo: () => void }) {
  const tab = useSearchParams().get("tab") || "";
  return <ul aria-label="Accounting" className="mb-1 mt-0.5 border-b border-white/25 pb-1.5 2xl:mt-1">{BOOKS.map(([k, l]) => <li key={l}><Link href={k ? `/admin/accounting?tab=${k}` : "/admin/accounting"} onClick={onGo} aria-current={tab === k ? "true" : undefined} className={`mx-1.5 flex items-center gap-3 whitespace-nowrap rounded-md py-[3px] pl-6 text-[14.5px] font-medium text-white transition max-lg:py-2 2xl:pl-7 2xl:text-[15.5px] ${tab === k ? "bg-[#2b56a8]" : "hover:bg-white/10"}`}><span aria-hidden className="h-[5px] w-[5px] shrink-0 rounded-full bg-white" />{l}</Link></li>)}</ul>;
}

/** Split screen used by the sign-in and first-password screens. */
function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[1fr_1.05fr]">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-[#eaf1ff] to-[#d5e3ff] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="relative"><Logo /></div>
        <div className="relative">
          <PressLoader size={420} />
          <h2 className="mt-8 text-[34px] font-medium leading-tight">Every order, plate and print run<br />in one place.</h2>
          <p className="mt-3 max-w-[44ch] text-ink-3">Orders arrive live, payments confirm themselves, and production moves stage by stage.</p>
        </div>
        <div className="relative text-sm text-ink-3">VBrand staff workspace</div>
      </div>
      <div className="flex items-center justify-center bg-[#f5f8ff] px-4 py-10">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          className="w-full max-w-[420px] rounded-[20px] bg-white p-6 shadow-[0_24px_60px_-28px_rgba(1,32,86,.5)] ring-1 ring-line lg:p-8">
          <div className="lg:hidden"><Logo /></div>
          {children}
          <div className="mt-6 border-t border-line pt-4 text-[13.5px] leading-relaxed text-ink-3"><b className="text-ink">VBrand Packaging</b>, Nairobi, Kenya. This page is only for our own staff. We never ask customers for a password here.<br />Call <a className="font-semibold text-blue" href="tel:+254714596596">0714 596 596</a> · <Link className="font-semibold text-blue" href="/">Go to the shop</Link></div>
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
      <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#e8eefe] px-3 py-1 text-[13px] lg:mt-0"><ShieldCheck className="h-3.5 w-3.5 text-blue" /> Staff only</span>
      <h1 className="mt-4 text-[28px] font-semibold leading-tight">VBrand Packaging staff sign-in</h1>
      <p className="mt-1.5 text-[15px] text-ink-3">Use the staff email and password you were given.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block"><span className="field-label">Email</span><input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label className="block"><span className="field-label">Password</span><PasswordInput value={password} onChange={setPassword} /></label>
        <button className="btn btn-primary btn-lg w-full" disabled={busy}>{busy ? <Spinner /> : <KeyRound className="h-5 w-5" />} Sign in</button>
      </form>
      <p className="mt-5 text-[13px] text-ink-3">Forgot your password? Ask the owner to issue you a new login under Settings → Users & Roles.</p>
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

const reloadMe = () => supabase.rpc("vb_admin_me").then(({ data }) => { if (data) useAdmin.setState({ me: data as AdminMe }); });

export default function AdminLayout({ children }: { children: ReactNode }) {
  const booted = useApp((s) => s.booted);
  const session = useApp((s) => s.session);
  const isAdmin = useApp((s) => s.isAdmin);
  const profile = useApp((s) => s.profile);
  const path = usePathname();
  const router = useRouter();
  const live = useAdmin((s) => s.live);
  const me = useAdmin((s) => s.me), [stale, setStale] = useState(false);
  const [menu, setMenu] = useState(false);
  const [account, setAccount] = useState(false);
  const [bell, setBell] = useState(false);
  const [help, setHelp] = useState(false);
  const orders = useAdmin((s) => s.orders);
  const lowOn = useApp((s) => s.settings.low_stock_alerts !== false);
  const [photos, setPhotos] = useState(0);
  useEffect(() => { if (isAdmin) supabase.from("vb_review_photos").select("key", { count: "exact", head: true }).eq("status", "waiting").then(({ count: n }) => setPhotos(n || 0)); }, [isAdmin, path]);
  const [low, setLow] = useState(0);
  const accRef = useRef<HTMLDivElement>(null);
  const uid = session?.user.id;

  useEffect(() => {
    if (!isAdmin) { useAdmin.setState({ me: null }); return; }
    reloadMe();
  }, [isAdmin, uid]);
  // Coming back to a page that was left open: get what changed meanwhile, and say so when the site itself is newer.
  useEffect(() => {
    if (!isAdmin) return;
    let last = Date.now();
    const look = () => {
      if (document.hidden || Date.now() - last < 45_000) return;
      last = Date.now(); const a = useAdmin.getState(); a.loadOrders(); a.loadProducts(); reloadMe();
      if (process.env.NEXT_PUBLIC_BUILD) fetch("/api/version", { cache: "no-store" }).then((r) => r.json()).then((x) => { if (x.v && x.v !== process.env.NEXT_PUBLIC_BUILD) setStale(true); }).catch(() => null);
    };
    document.addEventListener("visibilitychange", look); window.addEventListener("focus", look); const t = setInterval(look, 300_000);
    return () => { document.removeEventListener("visibilitychange", look); window.removeEventListener("focus", look); clearInterval(t); };
  }, [isAdmin]);
  useEffect(() => { setMenu(false); setAccount(false); setBell(false); }, [path]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (accRef.current && !accRef.current.contains(e.target as Node)) { setAccount(false); setBell(false); } };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    const a = useAdmin.getState();
    a.loadOrders(); a.loadCustomers(); a.loadProducts();
    // a product someone else adds or changes shows here too, without refreshing
    let soon: ReturnType<typeof setTimeout>;
    const ch = supabase
      .channel("admin-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "vb_products" }, () => { clearTimeout(soon); soon = setTimeout(() => useAdmin.getState().loadProducts(), 900); })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "vb_orders" }, (p) => {
        const o = p.new as Order;
        useAdmin.getState().upsertOrder(o);
        chime();
        toast.custom((t) => (
          <button onClick={() => { toast.dismiss(t.id); router.push(o.request ? `/admin/quotations?o=${o.id}` : `/admin/orders?o=${o.id}`); }} className="flex items-center gap-3 rounded-xl border border-ink bg-white px-4 py-3 text-left shadow-[4px_4px_0_#1d4fc4]">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-blue text-white"><ReceiptText className="h-5 w-5" /></span>
            <span><span className="block text-sm font-medium">{o.request ? `New quote request ${o.qt_no || ""}` : `New order ${o.order_no}`}</span><span className="block text-xs text-ink-3">{o.customer_name || "Customer"} · {o.request ? o.product_name : money(o.total)}</span></span>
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
    return () => { clearTimeout(soon); supabase.removeChannel(ch); };
  }, [isAdmin, router]);

  // Dark mode is a choice on this device, and only for the staff pages.
  useEffect(() => { const h = document.documentElement; h.classList.toggle("vb-dark", !!uid && isAdmin && localStorage.getItem("vb-dark") === "1"); return () => h.classList.remove("vb-dark"); }, [uid, isAdmin]);
  useEffect(() => {
    if (!isAdmin || !lowOn) { setLow(0); return; }
    supabase.from("vb_stock").select("quantity, reserved, reorder_at").then(({ data }) => setLow((data || []).filter((i) => Number(i.reorder_at) > 0 && Number(i.quantity) - Number(i.reserved) <= Number(i.reorder_at)).length));
  }, [isAdmin, lowOn, path]);

  if (!booted) return null;
  if (!session) return <SignIn />;
  if (!isAdmin && profile?.id !== session.user.id) return <div className="bg-dots grid min-h-dvh place-items-center"><Spinner className="h-6 w-6 text-blue" /></div>;
  if (!isAdmin) return <NotStaff />;
  if (!me) return <div className="bg-dots grid min-h-dvh place-items-center"><Spinner className="h-6 w-6 text-blue" /></div>;
  if (me.must_change_password) return <FirstPassword me={me} onDone={reloadMe} />;

  const active = (href: string) => (href === "/admin" ? path === "/admin" : path?.startsWith(href));
  const count = (f: (o: Order) => boolean) => (orders || []).filter(f).length;
  const badge: Record<string, number> = { "/admin/quotations": count(toPrice), "/admin/deliveries": count((o) => o.kind === "print" && o.status === "ready") };
  const alerts = [
    { label: "Quotes to price", n: badge["/admin/quotations"], href: "/admin/quotations" },
    { label: "M-Pesa payments to verify", n: count((o) => o.payment_status === "pending" && o.payment_method === "mpesa_manual"), href: "/admin/accounting" },
    { label: "Artwork to check", n: count((o) => o.status === "artwork_review"), href: "/admin/board" },
    { label: "Stock items running low", n: low, href: "/admin/inventory" },
    { label: "Review pictures to check", n: photos, href: "/admin/reviews" },
    { label: "Orders ready to send", n: badge["/admin/deliveries"], href: "/admin/deliveries" },
  ].filter((a) => a.n > 0);
  const waiting = alerts.reduce((a, x) => a + x.n, 0);
  const name = me.full_name || profile?.full_name || session.user.email || "Staff";
  const nav = (
    <nav aria-label="Admin" className="relative z-10"><ul className={path?.startsWith("/admin/accounting") ? "space-y-px [&>li>a]:!py-[5px] max-lg:[&>li>a]:!py-2.5 2xl:[&>li>a]:!py-[7px]" : "space-y-[3px] 2xl:space-y-1.5"}>{NAV.map((n) => (
      <li key={n.href}>
        <Link href={n.href} aria-current={active(n.href) ? "page" : undefined} className={`flex items-center gap-4 rounded-xl px-3.5 py-2 text-[15.5px] font-semibold transition max-lg:py-2.5 2xl:gap-5 2xl:py-2.5 2xl:text-[17px] ${active(n.href) ? "bg-gradient-to-r from-[#ff9500] to-[#feb000] text-[#0b1d45]" : "text-white hover:bg-white/10"}`}>
          <n.icon className="h-6 w-6 shrink-0" /> {n.label}
          {!!badge[n.href] && <span className="ml-auto rounded-full bg-[#e4283c] px-2 py-0.5 text-[12px] font-bold leading-none text-white tabular">{badge[n.href]}</span>}
        </Link>
        {n.href === "/admin/accounting" && active(n.href) && <Suspense fallback={null}><BooksMenu onGo={() => setMenu(false)} /></Suspense>}
      </li>
    ))}</ul></nav>
  );
  const support = (
    <div className="relative mt-auto shrink-0 pt-24">
      <svg aria-hidden viewBox="0 0 200 110" preserveAspectRatio="none" className="absolute -bottom-3 left-0 h-[120px] w-[calc(100%+12px)] -translate-x-1.5"><path d="M0 108C80 100 160 60 200 0V110H0z" fill="#ff9a0a" /><path d="M0 112C90 106 165 72 200 22V112H0z" fill="#0b44b8" /></svg>
      <button onClick={() => { setMenu(false); setHelp(true); }} className="relative mb-6 ml-1 flex items-center gap-2 rounded-xl bg-[#123a86] px-3.5 py-2 text-[14.5px] font-semibold text-white shadow-lg transition hover:bg-[#1a4aa6]"><Headset className="h-5 w-5" /> Help &amp; Support</button>
    </div>
  );

  return (
    <div className={`${narrow.className} admin-narrow min-h-dvh bg-[#eef3ff] lg:flex`}>
      <aside className="sticky top-0 hidden h-dvh w-[200px] shrink-0 flex-col overflow-y-auto overflow-x-hidden no-scrollbar bg-gradient-to-b from-[#012056] to-[#01256a] px-1.5 pb-3 pt-3 2xl:w-[240px] lg:flex">
        <Link href="/admin" className="mb-3 block px-2.5"><AdminLogo /></Link>
        {nav}
        {support}
      </aside>

      {menu && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal aria-label="Menu">
          <button className="absolute inset-0 bg-black/50" onClick={() => setMenu(false)} aria-label="Close menu" />
          <motion.div initial={{ x: -300 }} animate={{ x: 0 }} transition={{ type: "spring", damping: 28, stiffness: 300 }} className="absolute inset-y-0 left-0 vb-keep flex w-[272px] flex-col overflow-y-auto overflow-x-hidden bg-[#012056] px-2.5 py-4">
            <div className="mb-3 flex items-start justify-between px-2"><AdminLogo /><button className="grid h-10 w-10 place-items-center rounded-lg text-white hover:bg-white/10" onClick={() => setMenu(false)} aria-label="Close menu"><X className="h-5 w-5" /></button></div>
            {nav}
            {support}
          </motion.div>
        </div>
      )}

      <div className="relative min-w-0 flex-1 pb-10">
        <svg aria-hidden viewBox="0 0 520 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-[64px] w-[min(520px,70%)]"><path d="M0 90C190 84 380 52 520 0V90z" fill="#ff9a0a" /><path d="M70 90C240 86 400 62 520 24V90z" fill="#0b3fae" /></svg>
        {/* Phone: the bar sticks and the title scrolls. Computer: title, bell and account share one row. */}
        <header className="contents lg:sticky lg:top-0 lg:z-40 lg:flex lg:items-center lg:gap-2 lg:bg-white lg:px-3 lg:py-2 lg:shadow-[0_6px_18px_-14px_rgba(1,32,86,.6)]">
          <div className="vb-bar sticky top-0 z-40 flex h-14 items-center gap-2 bg-[#012056] px-3 text-white lg:static lg:order-2 lg:ml-auto lg:h-auto lg:shrink-0 lg:bg-transparent lg:px-0 lg:text-[#0b1d45]">
            <button className="grid h-10 w-10 place-items-center rounded-lg hover:bg-white/10 lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu"><Menu className="h-6 w-6" /></button>
            <Link href="/admin" className="lg:hidden [&_img]:w-[104px]"><AdminLogo /></Link>
            <div className="ml-auto flex items-center gap-1.5" ref={accRef}>
              <div className="relative">
                <button onClick={() => { setBell(!bell); setAccount(false); }} className="relative grid h-10 w-10 place-items-center rounded-lg hover:bg-white/10 lg:hover:bg-mist" aria-expanded={bell} aria-label={`Alerts: ${waiting}`}><Bell className="h-6 w-6" />{waiting > 0 && <span className="absolute right-1.5 top-1.5 h-3 w-3 rounded-full bg-[#e4283c] ring-2 ring-[#012056] lg:ring-white" />}</button>
                {bell && (
                  <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="vb-drop absolute right-0 z-50 mt-2 w-[270px] overflow-hidden rounded-xl bg-white text-[#0b1d45] shadow-[0_18px_40px_-12px_rgba(1,32,86,.55)] ring-1 ring-line max-lg:-right-11">
                    <div className="border-b border-line px-4 py-3 font-bold">Waiting for you</div>
                    {alerts.length ? alerts.map((a) => <Link key={a.label} href={a.href} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-mist">{a.label}<b className="rounded-full bg-[#fec300] px-2 py-0.5 text-[13px] tabular">{a.n}</b></Link>) : <p className="px-4 py-5 text-sm text-ink-3">Nothing waiting.</p>}
                  </motion.div>
                )}
              </div>
              <div className="relative">
                <button onClick={() => { setAccount(!account); setBell(false); }} className="flex items-center gap-2 rounded-lg p-1 hover:bg-white/10 lg:hover:bg-mist" aria-expanded={account} aria-label="Account menu">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#012056] lg:bg-[#012056] lg:text-white"><Person className="h-6 w-6" /></span>
                  <span className="hidden max-w-[150px] truncate text-[14.5px] font-semibold xl:block">{name}</span><ChevronDown className="hidden h-4 w-4 lg:block" />
                </button>
                {account && (
                  <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="vb-drop absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl bg-white text-[#0b1d45] shadow-[0_18px_40px_-12px_rgba(1,32,86,.55)] ring-1 ring-line">
                    <div className="border-b border-line px-4 py-3"><div className="truncate font-bold">{name}</div><div className="truncate text-xs text-ink-3">{session.user.email} · {ROLE[me.role] || me.role}</div><div className="mt-1 flex items-center gap-1.5 text-xs text-ink-3"><span className={`h-2 w-2 rounded-full ${live ? "bg-[#1fa85a]" : "bg-[#c3cce0]"}`} />{live ? "Live updates on" : "Connecting…"}</div></div>
                    <Link href="/admin/profile" className="flex items-center gap-2.5 px-4 py-3 text-sm hover:bg-mist"><UserRound className="h-4 w-4" /> My profile & password</Link>
                    <Link href="/admin/settings?tab=users" className="flex items-center gap-2.5 px-4 py-3 text-sm hover:bg-mist"><Users className="h-4 w-4" /> Users & roles</Link>
                    <div className="border-t border-line">{MORE.map((n) => <Link key={n.href} href={n.href} className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-mist"><n.icon className="h-4 w-4" /> {n.label}</Link>)}<Link href="/" target="_blank" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-mist"><ExternalLink className="h-4 w-4" /> View website</Link></div>
                    <button onClick={() => supabase.auth.signOut()} className="flex w-full items-center gap-2.5 border-t border-line px-4 py-3 text-left text-sm text-bad hover:bg-bad/5"><LogOut className="h-4 w-4" /> Sign out</button>
                  </motion.div>
                )}
              </div>
            </div>
          </div>
          <div id="admin-head" className="min-w-0 bg-white px-3 py-3.5 lg:order-1 lg:flex-1 lg:bg-transparent lg:p-0" />
        </header>

        {stale && <div className="relative z-30 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-[#fff0c2] px-4 py-2 text-[15px] font-medium text-[#0b1d45]">VBrand has been updated. Refresh to use the new version.<button className="btn btn-primary btn-sm" onClick={() => window.location.reload()}>Refresh</button></div>}
        <HelpSheet open={help} onClose={() => setHelp(false)} />
        <main className="relative min-w-0 px-3 py-3.5 lg:px-2.5 lg:py-2.5">{children}</main>
      </div>
    </div>
  );
}
