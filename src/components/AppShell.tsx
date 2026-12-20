"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Home, LayoutGrid, Package, Plus, UserRound, LayoutDashboard, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";
import { useApp } from "@/lib/store";
import { initials, waLink } from "@/lib/format";
import { Logo } from "./ui";

const NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/shop", label: "Products", icon: LayoutGrid },
  { href: "/studio", label: "Create", icon: Plus },
  { href: "/orders", label: "Orders", icon: Package },
  { href: "/account", label: "Account", icon: UserRound },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname() || "/";
  const session = useApp((s) => s.session);
  const profile = useApp((s) => s.profile);
  const isAdmin = useApp((s) => s.isAdmin);
  const settings = useApp((s) => s.settings);
  const openAuth = useApp((s) => s.openAuth);

  if (path.startsWith("/admin")) return <>{children}</>;
  const inStudio = path.startsWith("/studio");
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const wa = waLink(settings.whatsapp || settings.phone, "Hello V Brand, I'd like to order packaging.");

  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-6 px-4 lg:h-[72px] lg:px-8">
          <Link href="/" className="shrink-0"><Logo /></Link>
          <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Main">
            {NAV.filter((n) => n.href !== "/account").map((n) => (
              <Link key={n.href} href={n.href} className={`relative rounded-lg px-3.5 py-2 text-[15px] font-semibold transition-colors ${active(n.href) ? "text-ink" : "text-ink-3 hover:text-ink"}`}>
                {n.href === "/studio" ? "Design studio" : n.label}
                {active(n.href) && <motion.span layoutId="nav-underline" className="absolute inset-x-3 -bottom-[17px] h-[3px] rounded-full bg-blue" />}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="btn btn-line btn-sm hidden sm:inline-flex">
                <MessageCircle className="h-4 w-4 text-ok" /> WhatsApp
              </a>
            )}
            {isAdmin && (
              <Link href="/admin" className="btn btn-soft btn-sm"><LayoutDashboard className="h-4 w-4" /><span className="hidden sm:inline">Admin</span></Link>
            )}
            {session ? (
              <Link href="/account" className="grid h-10 w-10 place-items-center rounded-full bg-ink text-sm font-bold text-white" aria-label="Your account">
                {initials(profile?.full_name || session.user.email)}
              </Link>
            ) : (
              <button className="btn btn-ink btn-sm" onClick={() => openAuth("signin")}>Sign in</button>
            )}
            <Link href="/studio" className="btn btn-primary btn-sm btn-shine hidden lg:inline-flex">Start a design</Link>
          </div>
        </div>
      </header>

      <motion.main key={path} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }} className={inStudio ? "" : "pb-tabbar"}>
        {children}
      </motion.main>

      {!inStudio && (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur-md lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }} aria-label="Tabs">
          <div className="mx-auto grid h-[68px] max-w-md grid-cols-5 items-center px-2">
            {NAV.map((n) => {
              const Icon = n.icon;
              const on = active(n.href);
              if (n.href === "/studio")
                return (
                  <Link key={n.href} href={n.href} className="flex flex-col items-center" aria-label="Create a design">
                    <motion.span whileTap={{ scale: 0.92 }} className="-mt-7 grid h-14 w-14 place-items-center rounded-2xl bg-blue text-white shadow-[0_10px_24px_-8px_rgba(20,64,200,.8)] ring-4 ring-white">
                      <Plus className="h-6 w-6" strokeWidth={2.6} />
                    </motion.span>
                    <span className="mt-1 text-[11px] font-bold text-blue">Create</span>
                  </Link>
                );
              return (
                <Link key={n.href} href={n.href} className={`flex flex-col items-center gap-1 py-1 text-[11px] font-semibold ${on ? "text-ink" : "text-ink-3"}`}>
                  <Icon className="h-[22px] w-[22px]" strokeWidth={on ? 2.4 : 1.9} />
                  {n.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
