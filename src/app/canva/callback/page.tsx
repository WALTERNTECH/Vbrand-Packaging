"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/lib/store";
import { canvaFn, canvaSend } from "@/lib/canva";
import CanvaFrame from "@/components/CanvaFrame";

function Callback() {
  const params = useSearchParams();
  const booted = useApp((s) => s.booted);
  const session = useApp((s) => s.session);
  const [state, setState] = useState<"busy" | "ok" | "error">("busy");
  const [error, setError] = useState("");
  const ran = useRef(false);

  useEffect(() => {
    if (!booted || ran.current) return;
    ran.current = true;
    const fail = (msg: string) => { setError(msg); setState("error"); canvaSend({ type: "connect-failed", error: msg }); };
    const code = params.get("code"), st = params.get("state"), err = params.get("error");
    if (err) return fail(params.get("error_description") || "Canva access was not granted");
    if (!code || !st) return fail("Canva didn't send a sign-in code");
    if (!session) return fail("Sign in to VBrand in this browser, then connect Canva again");
    canvaFn("exchange", { code, state: st })
      .then(() => { setState("ok"); canvaSend({ type: "connected" }); setTimeout(() => window.close(), 900); })
      .catch((e) => fail(e.message));
  }, [booted, session, params]);

  return (
    <CanvaFrame busy={state === "busy"} title={state === "busy" ? "Connecting your Canva account…" : state === "ok" ? "Canva is connected" : "Canva didn't connect"}>
      {state === "ok" && <p className="mt-2 text-ink-3">You can close this window and carry on designing.</p>}
      {state === "error" && <p className="mt-2 text-ink-3">{error}</p>}
      {state !== "busy" && <Link href="/studio" className="btn btn-primary mt-6">Back to the studio</Link>}
    </CanvaFrame>
  );
}

export default function CanvaCallback() { return <Suspense><Callback /></Suspense>; }
