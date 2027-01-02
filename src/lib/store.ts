"use client";
import { create } from "zustand";
import type { Session } from "@supabase/supabase-js";
import type { Product, Profile, Settings } from "./types";
import { DEFAULT_SETTINGS, FALLBACK_PRODUCTS } from "./catalog";
import { supabase } from "./supabase";

type AuthMode = "signin" | "signup";

type AppState = {
  booted: boolean;
  session: Session | null;
  profile: Profile | null;
  isAdmin: boolean;
  settings: Settings;
  products: Product[];
  productsLive: boolean;
  auth: { open: boolean; mode: AuthMode; reason?: string };
  pendingAfterAuth: (() => void) | null;
  setSession: (s: Session | null) => void;
  setProfile: (p: Profile | null) => void;
  setAdmin: (v: boolean) => void;
  setSettings: (s: Settings) => void;
  setProducts: (p: Product[], live: boolean) => void;
  setBooted: () => void;
  openAuth: (mode?: AuthMode, reason?: string, after?: () => void) => void;
  closeAuth: () => void;
  runAfterAuth: () => void;
};

export const useApp = create<AppState>((set, get) => ({
  booted: false,
  session: null,
  profile: null,
  isAdmin: false,
  settings: DEFAULT_SETTINGS,
  products: FALLBACK_PRODUCTS,
  productsLive: false,
  auth: { open: false, mode: "signin" },
  pendingAfterAuth: null,
  setSession: (session) => set({ session }),
  setProfile: (profile) => set({ profile }),
  setAdmin: (isAdmin) => set({ isAdmin }),
  setSettings: (settings) => set({ settings: { ...DEFAULT_SETTINGS, ...settings } }),
  setProducts: (products, productsLive) => set({ products, productsLive }),
  setBooted: () => set({ booted: true }),
  openAuth: (mode = "signin", reason, after) => set({ auth: { open: true, mode, reason }, pendingAfterAuth: after || null }),
  closeAuth: () => set({ auth: { ...get().auth, open: false }, pendingAfterAuth: null }),
  runAfterAuth: () => {
    const fn = get().pendingAfterAuth;
    set({ auth: { ...get().auth, open: false }, pendingAfterAuth: null });
    if (fn) setTimeout(fn, 50);
  },
}));

/** The signed-in customer, to fill in their own forms. Nothing for staff: they are not the customer. */
export const useMyDetails = () => useApp((s) => (s.isAdmin ? null : s.profile));

/** Run an action now if signed in, otherwise ask the person to sign in first and continue afterwards. */
export function requireAuth(action: () => void, reason?: string, mode: AuthMode = "signup") {
  const { session, openAuth } = useApp.getState();
  if (session) action();
  else openAuth(mode, reason, action);
}

export async function refreshProfile(userId: string, email?: string | null, meta?: Record<string, any>) {
  let { data: prof } = await supabase.from("vb_profiles").select("*").eq("id", userId).maybeSingle();
  if (!prof) {
    // Account created elsewhere on the shared auth project: create the VBrand profile on first visit.
    const { data } = await supabase
      .from("vb_profiles")
      .insert({ id: userId, email, full_name: meta?.full_name || "", phone: meta?.phone || null, business_name: meta?.business_name || null })
      .select("*")
      .maybeSingle();
    prof = data || (await supabase.from("vb_profiles").select("*").eq("id", userId).maybeSingle()).data;
  }
  const { data: adm } = await supabase.from("vb_admins").select("user_id").eq("user_id", userId).maybeSingle();
  useApp.getState().setAdmin(!!adm); // before the profile, so useMyDetails never shows a staff name
  useApp.getState().setProfile((prof as Profile) || null);
  return prof as Profile | null;
}

export async function loadCatalog() {
  const [{ data: s }, { data: p, error }] = await Promise.all([
    supabase.from("vb_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("vb_products").select("*").eq("active", true).order("sort_order").order("name"),
  ]);
  if (s) useApp.getState().setSettings(s as Settings);
  if (error || !p?.length) return;
  let list = p as Product[];
  if (s?.shop_by_category) { const { data: at } = await supabase.rpc("vb_shop_order"); if (at) { const rank = new Map((at as { product_id: string; rank: number }[]).map((x) => [x.product_id, x.rank])), of = (x: Product) => rank.get(x.id) ?? 1e9; list = [...list].sort((a, b) => of(a) - of(b)); } }
  useApp.getState().setProducts(list, true);
}
