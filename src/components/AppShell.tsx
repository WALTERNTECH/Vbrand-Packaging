"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { motion } from "framer-motion";
import { ContactBand, SiteFooter, SiteHeader, WhatsAppFab } from "./site/SiteChrome";

// Customer pages share the home page's header, contact band and footer.
export default function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname() || "/";
  const router = useRouter();
  const retired = path.startsWith("/studio");
  useEffect(() => { if (retired) router.replace("/shop"); }, [retired, router]);

  if (path.startsWith("/admin") || path.startsWith("/canva/") || path.startsWith("/invoice/") || path.startsWith("/i/")) return <>{children}</>;
  if (retired) return null;
  if (path === "/") return <>{children}<WhatsAppFab /></>;
  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#f3f6fe] font-sans text-[#0b1d45]">
      <SiteHeader />
      <motion.main key={path} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>{children}</motion.main>
      <ContactBand />
      <SiteFooter />
      <WhatsAppFab />
    </div>
  );
}
