"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, LayoutDashboard, Menu, MessageCircle, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useApp } from "@/lib/store";
import { initials, waLink } from "@/lib/format";
import { Logo } from "./ui";
import SiteFooter from "./SiteFooter";

const NAV = [
  { href: "/shop", label: "Products" },
  { href: "/studio", label: "Design Studio" },
  { href: "/studio?start=upload", label: "Upload Artwork" },
  { href: "/studio?start=service", label: "Design Service" },
  { href: "/orders", label: "Track Order" },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname() || "/";
  const session = useApp((s) => s.session);
  const profile = useApp((s) => s.profile);
  const isAdmin = useApp((s) => s.isAdmin);
  const settings = useApp((s) => s.settings);
  const products = useApp((s) => s.products);
  const openAuth = useApp((s) => s.openAuth);
  const [menu, setMenu] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>("Products");

  useEffect(() => { setMenu(false); }, [path]);
  useEffect(() => {
    if (!menu) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [menu]);

  if (path === "/" || path.startsWith("/admin") || path.startsWith("/canva/")) return <>{children}</>;
  const inStudio = path.startsWith("/studio");
  const active = (href: string) => href.split("?")[0] !== "/studio" && path.startsWith(href.split("?")[0]);
  const wa = waLink(settings.whatsapp || settings.phone, "Hello V Brand, I'd like to order packaging.");

  const groups = [
    { title: "Products", links: products.map((p) => ({ href: `/shop?p=${p.slug}`, label: p.name })) },
    { title: "Create", links: [{ href: "/studio", label: "Design Studio" }, { href: "/studio?start=upload", label: "Upload Artwork" }, { href: "/studio?start=service", label: "Design Service" }] },
    { title: "Your account", links: [{ href: "/orders", label: "Track Order" }, { href: "/account", label: "Account & saved designs" }] },
  ];

  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-40 border-b border-ink bg-white">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-4 px-4 lg:px-8">
          <Link href="/" className="shrink-0" aria-label="V Brand home"><Logo /></Link>
          <nav className="mx-auto hidden items-center gap-7 lg:flex" aria-label="Main">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={`text-[14px] transition-colors hover:text-blue ${active(n.href) ? "text-blue" : "text-ink"}`}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            {isAdmin && (
              <Link href="/admin" className="btn btn-line btn-sm hidden sm:inline-flex"><LayoutDashboard className="h-4 w-4" /> Admin</Link>
            )}
            {session ? (
              <Link href="/account" className="grid h-9 w-9 place-items-center rounded-full bg-ink text-[13px] font-semibold text-white" aria-label="Your account">
                {initials(profile?.full_name || session.user.email)}
              </Link>
            ) : (
              <button className="btn btn-ink btn-sm min-h-[32px] px-3 text-[14px] font-medium" onClick={() => openAuth("signin")}>Log in</button>
            )}
            <button className="grid h-9 w-9 place-items-center lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu">
              <Menu className="h-6 w-6" strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </header>

      {/* Phone menu */}
      <AnimatePresence>
        {menu && (
          <motion.div className="fixed inset-0 z-[70] flex flex-col bg-white lg:hidden" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-ink px-4">
              <Logo />
              <button className="grid h-9 w-9 place-items-center" onClick={() => setMenu(false)} aria-label="Close menu"><X className="h-6 w-6" strokeWidth={1.8} /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-2">
              {groups.map((g) => (
                <div key={g.title} className="border-b border-line">
                  <button className="flex w-full items-center justify-between py-4 text-[17px] font-medium" onClick={() => setOpenGroup(openGroup === g.title ? null : g.title)} aria-expanded={openGroup === g.title}>
                    {g.title}
                    <ChevronDown className={`h-5 w-5 transition-transform ${openGroup === g.title ? "rotate-180" : ""}`} />
                  </button>
                  <AnimatePresence initial={false}>
                    {openGroup === g.title && (
                      <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                        {g.links.map((l) => (
                          <li key={l.href}><Link href={l.href} className="block py-2.5 pl-1 text-[15px] text-ink-2">{l.label}</Link></li>
                        ))}
                        <li className="h-3" />
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </div>
              ))}
              {isAdmin && <Link href="/admin" className="block border-b border-line py-4 text-[17px] font-medium">Admin dashboard</Link>}
            </div>
            <div className="grid shrink-0 gap-2.5 border-t border-line p-4" style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}>
              <Link href="/studio" className="btn btn-primary btn-lg w-full">Start a design</Link>
              {!session && <button className="btn btn-line btn-lg w-full" onClick={() => { setMenu(false); openAuth("signin"); }}>Log in</button>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.main key={path} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
        {children}
      </motion.main>

      {!inStudio && <SiteFooter />}

      {!inStudio && wa && (
        <a href={wa} target="_blank" rel="noreferrer" aria-label="Chat with V Brand on WhatsApp"
          className="fixed bottom-5 right-4 z-40 grid h-14 w-14 place-items-center rounded-full border-2 border-white bg-ink text-white shadow-[0_8px_24px_-6px_rgba(0,0,0,.45)] transition-transform hover:scale-105 lg:bottom-8 lg:right-8"
          style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
          <MessageCircle className="h-6 w-6" />
        </a>
      )}
    </div>
  );
}
