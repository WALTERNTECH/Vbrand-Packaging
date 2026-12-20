"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/lib/store";
import { CANVA_IMPORT_KEY, canvaFn, canvaSend } from "@/lib/canva";
import CanvaFrame from "@/components/CanvaFrame";

/** Canva's "Return to VBrand" lands here with a correlation token naming the design. */
function Return() {
  const params = useSearchParams();
  const router = useRouter();
  const booted = useApp((s) => s.booted);
  const session = useApp((s) => s.session);
  const [state, setState] = useState<"busy" | "ok" | "error">("busy");
  const [error, setError] = useState("");
  const ran = useRef(false);

  useEffect(() => {
    if (!booted || ran.current) return;
    ran.current = true;
    const jwt = params.get("correlation_jwt");
    if (!jwt) { setError("Canva didn't say which design to bring back."); setState("error"); return; }
    if (!session) { setError("Sign in to VBrand in this browser first."); setState("error"); return; }
    canvaFn<{ url: string }>("export", { correlation_jwt: jwt })
      .then(({ url }) => {
        try { localStorage.setItem(CANVA_IMPORT_KEY, JSON.stringify({ url, at: Date.now() })); } catch { /* too big for storage: the live message still carries it */ }
        canvaSend({ type: "design", url });
        setState("ok");
        // If the studio is open in another tab it has the design now; otherwise open it here.
        setTimeout(() => { window.close(); router.replace("/studio"); }, 1200);
      })
      .catch((e) => { setError(e.message); setState("error"); });
  }, [booted, session, params, router]);

  return (
    <CanvaFrame busy={state === "busy"} title={state === "busy" ? "Bringing your Canva design back…" : state === "ok" ? "Your design is on your packaging" : "We couldn't bring it back"}>
      {state === "busy" && <p className="mt-2 text-ink-3">Exporting from Canva. This takes a few seconds.</p>}
      {state === "ok" && <p className="mt-2 text-ink-3">Opening the studio…</p>}
      {state === "error" && <><p className="mt-2 text-ink-3">{error}</p><button className="btn btn-primary mt-6" onClick={() => router.replace("/studio")}>Back to the studio</button></>}
    </CanvaFrame>
  );
}

export default function CanvaReturn() { return <Suspense><Return /></Suspense>; }
