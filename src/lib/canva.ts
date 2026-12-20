"use client";
// Canva Connect: link the customer's Canva account, open a design at the pack's size, bring it back.
// Canva tabs can sever window.opener, so tabs talk over a BroadcastChannel with a localStorage fallback.
import { supabase } from "./supabase";

export const CANVA_IMPORT_KEY = "vb-canva-import";
const CHANNEL = "vb-canva";

export async function canvaFn<T = any>(action: string, body: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke(`vb-canva?action=${action}`, { body });
  if (error) {
    let msg = error.message;
    try { const ctx = (error as any).context; if (ctx?.json) { const j = await ctx.json(); if (j?.error) msg = j.error; } } catch { /* keep default */ }
    throw new Error(msg);
  }
  if ((data as any)?.error) throw new Error((data as any).error);
  return data as T;
}

export type CanvaMsg = { type: "connected" } | { type: "connect-failed"; error: string } | { type: "design"; url: string };

export function canvaSend(msg: CanvaMsg) {
  try { const bc = new BroadcastChannel(CHANNEL); bc.postMessage(msg); bc.close(); } catch { /* old browser */ }
  try { window.opener?.postMessage({ vbCanva: msg }, window.location.origin); } catch { /* opener gone */ }
}

export function canvaListen(fn: (m: CanvaMsg) => void) {
  let bc: BroadcastChannel | null = null;
  try { bc = new BroadcastChannel(CHANNEL); bc.onmessage = (e) => fn(e.data); } catch { /* old browser */ }
  const onWin = (e: MessageEvent) => { if (e.origin === window.location.origin && e.data?.vbCanva) fn(e.data.vbCanva); };
  window.addEventListener("message", onWin);
  return () => { bc?.close(); window.removeEventListener("message", onWin); };
}

/** Opens Canva's sign-in in a popup and resolves once the callback page reports back. */
export async function connectCanva(): Promise<void> {
  const popup = window.open("about:blank", "vb-canva-auth", "width=520,height=720");
  try {
    const { url } = await canvaFn<{ url: string }>("authorize", { redirect_uri: `${window.location.origin}/canva/callback` });
    if (popup) popup.location.href = url; else window.location.href = url;
  } catch (e) { popup?.close(); throw e; }
  await new Promise<void>((resolve, reject) => {
    const stop = canvaListen((m) => {
      if (m.type === "connected") { stop(); clearInterval(t); resolve(); }
      if (m.type === "connect-failed") { stop(); clearInterval(t); reject(new Error(m.error)); }
    });
    // If the person closes the popup without finishing, stop waiting.
    const t = setInterval(() => { if (popup && popup.closed) { clearInterval(t); setTimeout(() => { stop(); reject(new Error("Canva sign-in was closed")); }, 1500); } }, 800);
  });
}

/** Creates the Canva design and opens it in a new tab. The tab must be opened inside the click. */
export async function openInCanva(opts: { png?: string; width: number; height: number; title: string }) {
  const tab = window.open("about:blank", "_blank");
  try {
    const { edit_url } = await canvaFn<{ edit_url: string }>("open", { ...opts, correlation: "vb-studio" });
    if (tab) tab.location.href = edit_url; else window.location.href = edit_url;
  } catch (e) { tab?.close(); throw e; }
}
