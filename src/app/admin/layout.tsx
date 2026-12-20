"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { Boxes, ExternalLink, Factory, KeyRound, LayoutDashboard, Mail, Palette, ReceiptText, Settings, ShieldCheck, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { refreshProfile, useApp } from "@/lib/store";
import { chime, useAdmin } from "@/lib/adminStore";
import { money } from "@/lib/format";
import type { Order } from "@/lib/types";
import { Logo, Spinner } from "@/components/ui";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ReceiptText },
  { href: "/admin/board", label: "Production", icon: Factory },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/products", label: "Products & prices", icon: Boxes },
  { href: "/admin/designs", label: "Designs", icon: Palette },
  { href: "/admin/emails", label: "Email log", icon: Mail },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

function Gate() {
  const session = useApp((s) => s.session);
  const openAuth = useApp((s) => s.openAuth);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function claim(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { data, error } = await supabase.rpc("vb_claim_admin", { p_code: code });
    setBusy(false);
    if (error || !data) return toast.error("That setup code isn't right");
    await refreshProfile(session!.user.id, session!.user.email);
    toast.success("Admin access granted");
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-mist px-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-xl lg:p-9">
        <Logo />
        <h1 className="display-md mt-7 text-[28px]">V Brand admin</h1>
        {!session ? (
          <>
            <p className="mt-2 text-ink-3">Sign in with your staff account to manage orders, products and settings.</p>
            <button className="btn btn-primary btn-lg mt-7 w-full" onClick={() => openAuth("signin", "Sign in to the V Brand admin dashboard.")}>Sign in</button>
          </>
        ) : (
          <form onSubmit={claim}>
            <p className="mt-2 text-ink-3">You're signed in as <b className="text-ink">{session.user.email}</b>, but this account isn't an admin yet. Enter the setup code to activate it, or ask an admin to add you.</p>
            <label className="mt-6 block"><span className="field-label">Setup code</span><input className="input uppercase tracking-widest" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="XXXXXXXXXX" /></label>
            <button className="btn btn-primary btn-lg mt-5 w-full" disabled={busy || code.length < 6}>{busy ? <Spinner /> : <KeyRound className="h-5 w-5" />} Activate admin access</button>
            <button type="button" className="mt-4 w-full text-sm text-ink-3 hover:text-ink" onClick={() => supabase.auth.signOut()}>Use a different account</button>
          </form>
        )}
        <Link href="/" className="mt-6 block text-center text-sm font-semibold text-blue">Back to the shop</Link>
      </div>
    </div>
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
          <button onClick={() => { toast.dismiss(t.id); router.push(`/admin/orders?o=${o.id}`); }} className="flex items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-left text-white shadow-2xl">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gold text-ink"><ReceiptText className="h-5 w-5" /></span>
            <span><span className="block text-sm font-bold">New order {o.order_no}</span><span className="block text-xs text-white/70">{o.customer_name || "Customer"} · {money(o.total)}</span></span>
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
  if (!session || !isAdmin) return <Gate />;

  const active = (href: string) => (href === "/admin" ? path === "/admin" : path?.startsWith(href));

  return (
    <div className="min-h-dvh bg-[#f7f9fc] lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-[256px] shrink-0 flex-col bg-ink px-4 py-5 text-white lg:flex">
        <div className="px-2"><Logo light /></div>
        <nav className="mt-8 space-y-0.5" aria-label="Admin">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold transition ${active(n.href) ? "bg-white text-ink" : "text-white/70 hover:bg-white/10 hover:text-white"}`}>
              <n.icon className="h-[18px] w-[18px]" /> {n.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-3 px-2">
          <div className="flex items-center gap-2 text-xs text-white/60"><span className={`h-2 w-2 rounded-full ${live ? "bg-[#3ddc97]" : "bg-white/30"}`} />{live ? "Live updates on" : "Connecting…"}</div>
          <Link href="/" target="_blank" className="flex items-center gap-2 text-xs font-semibold text-white/70 hover:text-white"><ExternalLink className="h-3.5 w-3.5" /> Open customer app</Link>
          <div className="flex items-center gap-2 border-t border-white/10 pt-3 text-xs text-white/60"><ShieldCheck className="h-3.5 w-3.5" /> {profile?.full_name || session.user.email}</div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur lg:hidden">
          <div className="flex h-14 items-center justify-between px-4"><Logo /><span className="flex items-center gap-2 text-xs text-ink-3"><span className={`h-2 w-2 rounded-full ${live ? "bg-ok" : "bg-line"}`} />{live ? "Live" : "…"}</span></div>
          <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2" aria-label="Admin">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-semibold ${active(n.href) ? "bg-ink text-white" : "bg-mist text-ink-2"}`}><n.icon className="h-4 w-4" />{n.label}</Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto max-w-[1360px] px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
