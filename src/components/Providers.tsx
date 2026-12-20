"use client";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "react-hot-toast";
import { supabase } from "@/lib/supabase";
import { loadCatalog, refreshProfile, useApp } from "@/lib/store";
import Splash from "./Splash";
import AuthModal from "./AuthModal";

export default function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    let alive = true;
    const started = Date.now();
    const finish = () => {
      const wait = Math.max(0, 750 - (Date.now() - started));
      setTimeout(() => alive && useApp.getState().setBooted(), wait);
    };
    const failsafe = setTimeout(() => useApp.getState().setBooted(), 3500);

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        useApp.getState().setSession(data.session);
        await Promise.all([
          loadCatalog().catch(() => null),
          data.session ? refreshProfile(data.session.user.id, data.session.user.email, data.session.user.user_metadata).catch(() => null) : null,
        ]);
      } finally {
        clearTimeout(failsafe);
        finish();
      }
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      useApp.getState().setSession(session);
      if (event === "SIGNED_OUT") {
        useApp.getState().setProfile(null);
        useApp.getState().setAdmin(false);
      } else if (session && (event === "SIGNED_IN" || event === "USER_UPDATED")) {
        refreshProfile(session.user.id, session.user.email, session.user.user_metadata).catch(() => null);
      }
    });
    return () => { alive = false; sub.subscription.unsubscribe(); clearTimeout(failsafe); };
  }, []);

  return (
    <>
      <Splash />
      {children}
      <AuthModal />
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3800,
          style: { borderRadius: 14, background: "#0a1b3f", color: "#fff", fontWeight: 600, fontSize: 14, padding: "12px 16px" },
          success: { iconTheme: { primary: "#f5b700", secondary: "#0a1b3f" } },
        }}
      />
    </>
  );
}
