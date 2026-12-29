import { createClient } from "@supabase/supabase-js";

// Public values (safe to ship to the browser). Override with env vars on Vercel if the project ever moves.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://wbduprgcuuxbgsjnixcf.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_h76msxRPJf5Amat2fH62ug_OdTIS1kr";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "vbrand-auth" },
  realtime: { params: { eventsPerSecond: 5 } },
});

export async function callFn<T = any>(name: "vb-notify" | "vb-quote-notify" | "vb-mpesa" | "vb-c2b" | "vb-whatsapp", body: Record<string, unknown>, action?: string): Promise<T> {
  const { data, error } = await supabase.functions.invoke(action ? `${name}?action=${action}` : name, { body });
  if (error) {
    let msg = error.message;
    try {
      const ctx = (error as any).context;
      if (ctx && typeof ctx.json === "function") { const j = await ctx.json(); if (j?.error) msg = j.error; }
    } catch { /* keep default */ }
    throw new Error(msg);
  }
  if (data && (data as any).error) throw new Error((data as any).error);
  return data as T;
}

export function notify(type: string, extra: Record<string, unknown> = {}) {
  const site = typeof window !== "undefined" ? window.location.origin : undefined;
  return callFn("vb-notify", { type, site, ...extra }).catch((e) => {
    console.warn("[vb-notify]", type, e?.message);
    return null;
  });
}

export async function uploadDataUrl(bucket: string, path: string, dataUrl: string) {
  const blob = await (await fetch(dataUrl)).blob();
  const { error } = await supabase.storage.from(bucket).upload(path, blob, { upsert: true, contentType: blob.type, cacheControl: "3600" });
  if (error) throw error;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
