"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import toast from "react-hot-toast";
import { ArrowLeft, Check, CheckCircle2, Download, FileDown, Factory, Brush, Upload, Truck, Store, PencilRuler } from "lucide-react";
import type { Order, Product } from "@/lib/types";
import { requireAuth, useApp } from "@/lib/store";
import { notify, supabase, uploadDataUrl } from "@/lib/supabase";
import { money, num, quote } from "@/lib/format";
import { canDownload, useOrder } from "@/lib/useOrder";
import { downloadPDF, downloadPNG } from "@/lib/download";
import { defaultBrand } from "@/lib/templates";
import type { EditorApi } from "@/components/studio/Editor";
import { Chips } from "@/components/ProductSheet";
import PaymentPanel from "@/components/PaymentPanel";
import { Field, Spinner, Stepper } from "@/components/ui";

const Editor = dynamic(() => import("@/components/studio/Editor"), { ssr: false, loading: () => <div className="grid h-full place-items-center bg-mist"><Spinner className="h-6 w-6 text-blue" /></div> });
const Mockup3D = dynamic(() => import("@/components/Mockup3D"), { ssr: false, loading: () => <div className="skel h-full w-full rounded-3xl" /> });

type Step = "product" | "design" | "preview" | "details" | "pay" | "done" | "brief";
const FLOW: { key: Step; label: string }[] = [
  { key: "product", label: "Product" }, { key: "design", label: "Design" }, { key: "preview", label: "Preview" }, { key: "details", label: "Order" }, { key: "pay", label: "Pay" },
];
const DRAFT_KEY = "vb-studio-draft-v1";

function Studio() {
  const params = useSearchParams();
  const router = useRouter();
  const products = useApp((s) => s.products);
  const productsLive = useApp((s) => s.productsLive);
  const settings = useApp((s) => s.settings);
  const session = useApp((s) => s.session);
  const profile = useApp((s) => s.profile);
  const booted = useApp((s) => s.booted);

  const start = params.get("start");
  const [mode] = useState<"design" | "service">(start === "service" ? "service" : "design");
  const [step, setStep] = useState<Step>(start === "service" ? "brief" : "product");
  const [product, setProduct] = useState<Product | null>(null);
  const [json, setJson] = useState<any>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [designId, setDesignId] = useState<string | null>(null);
  const [designName, setDesignName] = useState("My packaging design");
  const [exports, setExports] = useState<{ preview: string; print: string } | null>(null);
  const [purpose, setPurpose] = useState<"print" | "download">("print");
  const [size, setSize] = useState("");
  const [material, setMaterial] = useState("");
  const [qty, setQty] = useState(0);
  const [designHelp, setDesignHelp] = useState(false);
  const [delivery, setDelivery] = useState<"pickup" | "delivery">("delivery");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [contact, setContact] = useState({ name: "", phone: "", business: "" });
  const [brief, setBrief] = useState({ sells: "", style: "", text: "", logo: null as File | null });
  const [busy, setBusy] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const apiRef = useRef<EditorApi | null>(null);
  const { order, setOrder } = useOrder(orderId);
  const initDone = useRef(false);

  // ---------- initial product / draft / saved design ----------
  useEffect(() => {
    if (!booted || initDone.current) return;
    initDone.current = true;
    const slug = params.get("product");
    const designParam = params.get("design");
    (async () => {
      if (designParam && session) {
        const { data } = await supabase.from("vb_designs").select("*").eq("id", designParam).maybeSingle();
        if (data) {
          const p = products.find((x) => x.id === data.product_id) || products[0];
          pick(p, false);
          setJson(data.canvas); setDesignId(data.id); setDesignName(data.name); setEditorKey((k) => k + 1); setStep("design");
          return;
        }
      }
      let draft: any = null;
      try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch { /* ignore */ }
      const p = (slug && products.find((x) => x.slug === slug)) || (draft && products.find((x) => x.slug === draft.slug)) || null;
      if (p) {
        pick(p, false);
        if (params.get("size")) setSize(params.get("size")!);
        if (params.get("material")) setMaterial(params.get("material")!);
        if (Number(params.get("qty"))) setQty(Number(params.get("qty")));
        if (draft && draft.slug === p.slug && draft.json) { setJson(draft.json); setDesignName(draft.name || designName); setDesignId(draft.designId || null); setRestored(true); }
        if (mode === "design") setStep("design");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booted]);

  // Swap fallback product for the live one once the catalogue loads (ids matter for ordering).
  useEffect(() => {
    if (product && productsLive && product.id.startsWith("local-")) {
      const live = products.find((x) => x.slug === product.slug);
      if (live) setProduct(live);
    }
  }, [productsLive, products, product]);

  useEffect(() => {
    setContact((c) => ({ name: c.name || profile?.full_name || "", phone: c.phone || profile?.phone || "", business: c.business || profile?.business_name || "" }));
  }, [profile]);

  // Save draft locally so nothing is lost on refresh or sign-in.
  useEffect(() => {
    if (!product || !json || mode !== "design" || orderId) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ slug: product.slug, json, name: designName, designId })); } catch { /* storage full: skip */ }
    }, 600);
    return () => clearTimeout(t);
  }, [json, product, designName, designId, mode, orderId]);

  function pick(p: Product, go = true) {
    setProduct(p);
    setSize((s) => (p.sizes.some((x) => x.label === s) ? s : p.sizes[0]?.label || ""));
    setMaterial((m) => (p.materials.some((x) => x.label === m) ? m : p.materials[0]?.label || ""));
    setQty((q) => (q >= p.min_qty ? q : p.min_qty));
    if (go) { setJson(null); setDesignId(null); setEditorKey((k) => k + 1); setRestored(false); setStep("design"); }
  }

  const brand = useMemo(() => ({ ...defaultBrand(product?.mockup || "bag", profile?.business_name, size), phone: profile?.phone }), [product?.mockup, profile?.business_name, profile?.phone, size]);
  const q = quote(product, settings, { kind: purpose === "download" ? "download" : "print", size, material, qty, designHelp });

  function captureExports() {
    const api = apiRef.current;
    if (!api) return exports;
    const out = { preview: api.exportPNG(1), print: api.exportPNG(2) };
    setJson(api.toJSON());
    setExports(out);
    return out;
  }

  const go = (s: Step) => {
    if (step === "design" && s !== "design") captureExports();
    setStep(s);
    window.scrollTo({ top: 0 });
  };

  const currentUid = async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error("Please sign in again");
    return data.session.user.id;
  };

  async function saveDesign(ex: { preview: string; print: string }) {
    const uid = await currentUid();
    const canvas = json || apiRef.current?.toJSON();
    let id = designId;
    if (id) {
      const { error } = await supabase.from("vb_designs").update({ canvas, name: designName, product_id: product?.id }).eq("id", id);
      if (error) id = null; // design belonged to another account or was removed
    }
    if (!id) {
      const { data, error } = await supabase.from("vb_designs").insert({ user_id: uid, canvas, name: designName, product_id: product?.id, width: product?.canvas_w, height: product?.canvas_h }).select("id").single();
      if (error) throw error;
      id = data.id as string;
      setDesignId(id);
    }
    const stamp = Date.now();
    const preview = await uploadDataUrl("vb-designs", `${uid}/${id}-preview.png`, ex.preview);
    await supabase.from("vb_designs").update({ preview_url: `${preview}?v=${stamp}` }).eq("id", id);
    return { id: id!, preview: `${preview}?v=${stamp}` };
  }

  function saveOnly() {
    const ex = captureExports();
    if (!ex) return;
    requireAuth(async () => {
      setBusy("save");
      try { await saveDesign(ex); toast.success("Design saved to your account"); }
      catch (e: any) { toast.error(e.message || "Couldn't save"); }
      finally { setBusy(null); }
    }, "Create a free account to save your design and order it any time.");
  }

  function placeOrder() {
    if (!product || !exports) return;
    if (!productsLive || product.id.startsWith("local-")) return toast.error("Couldn't reach V Brand. Check your internet and try again.");
    if (purpose === "print" && qty < product.min_qty) return toast.error(`Minimum order is ${num(product.min_qty)} ${product.unit_label}`);
    if (purpose === "print" && delivery === "delivery" && location.trim().length < 3) return toast.error("Add a delivery location");
    requireAuth(async () => {
      setBusy("order");
      try {
        const saved = await saveDesign(exports);
        const uid = await currentUid();
        const printUrl = await uploadDataUrl("vb-designs", `${uid}/${saved.id}-print-${Date.now()}.png`, exports.print);
        const { data, error } = await supabase.rpc("vb_create_order", {
          p: {
            kind: purpose, design_id: saved.id, product_id: product.id, size, material, quantity: qty, design_help: designHelp,
            delivery_method: purpose === "print" ? delivery : null, delivery_location: purpose === "print" ? location : null, notes,
            customer_name: contact.name, customer_phone: contact.phone, business_name: contact.business,
            preview_url: saved.preview, print_file_url: printUrl,
          },
        });
        if (error) throw error;
        const o = data as Order;
        notify("order_created", { order_id: o.id });
        try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
        setOrderId(o.id); setOrder(o);
        setStep(Number(o.amount_due_now) > 0 ? "pay" : "done");
        window.scrollTo({ top: 0 });
      } catch (e: any) {
        toast.error(e.message || "Couldn't place the order");
      } finally { setBusy(null); }
    }, "Sign in so we can link this order to you and keep you updated.");
  }

  function submitBrief() {
    if (brief.sells.trim().length < 3) return toast.error("Tell us what you sell");
    requireAuth(async () => {
      setBusy("order");
      try {
        let logoUrl: string | null = null;
        const uid = await currentUid();
        if (brief.logo) {
          const path = `${uid}/brief-${Date.now()}-${brief.logo.name.replace(/[^\w.]+/g, "")}`;
          const { error } = await supabase.storage.from("vb-designs").upload(path, brief.logo, { upsert: true, contentType: brief.logo.type });
          if (error) throw error;
          logoUrl = supabase.storage.from("vb-designs").getPublicUrl(path).data.publicUrl;
        }
        const text = [`What we sell: ${brief.sells}`, brief.style && `Style & colours: ${brief.style}`, brief.text && `Text to include: ${brief.text}`].filter(Boolean).join("\n");
        const { data, error } = await supabase.rpc("vb_create_order", {
          p: { kind: "design_service", product_id: product && !product.id.startsWith("local-") ? product.id : null, brief: text, notes, customer_name: contact.name, customer_phone: contact.phone, business_name: contact.business, preview_url: logoUrl, print_file_url: null },
        });
        if (error) throw error;
        const o = data as Order;
        notify("order_created", { order_id: o.id });
        setOrderId(o.id); setOrder(o);
        setStep(Number(o.amount_due_now) > 0 ? "pay" : "done");
      } catch (e: any) { toast.error(e.message || "Couldn't send your brief"); }
      finally { setBusy(null); }
    }, "Sign in so our designers can send your draft to you.");
  }

  // Move to done once paid.
  useEffect(() => {
    if (step === "pay" && order && (order.payment_status === "paid" || order.payment_status === "partial" || order.payment_status === "not_required")) setStep("done");
  }, [order, step]);

  const flow = mode === "service" ? [{ key: "brief" as Step, label: "Brief" }, { key: "pay" as Step, label: "Pay" }] : FLOW;
  const idx = Math.max(0, flow.findIndex((f) => f.key === step));
  const back: Record<Step, Step | null> = { product: null, design: "product", preview: "design", details: "preview", pay: null, done: null, brief: null };

  // ---------- header ----------
  const header = step !== "done" && (
    <div className="sticky top-16 z-30 border-b border-line bg-white/95 backdrop-blur lg:top-[72px]">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-3 lg:px-6">
        {back[step] ? (
          <button onClick={() => go(back[step]!)} className="btn btn-line btn-sm" aria-label="Back"><ArrowLeft className="h-4 w-4" /><span className="hidden sm:inline">Back</span></button>
        ) : <span className="w-2" />}
        <ol className="hidden flex-1 items-center justify-center gap-2 md:flex">
          {flow.map((f, i) => (
            <li key={f.key} className="flex items-center gap-2">
              <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold tabular ${i < idx ? "bg-ink text-white" : i === idx ? "bg-blue text-white" : "bg-mist text-ink-3"}`}>{i < idx ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
              <span className={`text-sm font-semibold ${i === idx ? "text-ink" : "text-ink-3"}`}>{f.label}</span>
              {i < flow.length - 1 && <span className="mx-1 h-px w-8 bg-line" />}
            </li>
          ))}
        </ol>
        <div className="flex-1 md:hidden">
          <div className="text-xs text-ink-3">Step {idx + 1} of {flow.length}</div>
          <div className="text-sm font-bold">{flow[idx]?.label}</div>
        </div>
        <div className="flex items-center gap-2">
          {step === "design" && (
            <>
              <button className="btn btn-line btn-sm" onClick={saveOnly} disabled={!!busy}>{busy === "save" ? <Spinner /> : null}Save</button>
              <button className="btn btn-primary btn-sm btn-shine" onClick={() => go("preview")}>Preview</button>
            </>
          )}
          {step === "preview" && <button className="btn btn-primary btn-sm btn-shine" onClick={() => go("details")}>Looks good</button>}
        </div>
      </div>
    </div>
  );

  return (
    <div>
      {header}
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          {/* ---------- 1. product ---------- */}
          {step === "product" && (
            <div className="mx-auto max-w-[1280px] px-4 py-8 lg:px-8 lg:py-12">
              <h1 className="display-md text-[30px] lg:text-[44px]">{start === "upload" ? "What should we print your artwork on?" : "What are you designing?"}</h1>
              <p className="mt-2 text-[16px] text-ink-3">Pick the packaging. You can change size and material later.</p>
              <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:gap-6">
                {products.map((p) => (
                  <button key={p.slug} onClick={() => pick(p)} className="group text-left">
                    <div className="aspect-square overflow-hidden rounded-[18px] bg-mist ring-blue transition group-hover:ring-2">
                      {p.image_url && <img src={p.image_url} alt="" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />}
                    </div>
                    <div className="mt-3 font-bold">{p.name}</div>
                    <div className="text-sm text-ink-3">{p.category}</div>
                  </button>
                ))}
              </div>
              {/* full navigation on purpose: the studio picks its mode when it loads */}
              <a href="/studio?start=service" className="mt-10 flex items-center gap-4 rounded-2xl bg-blue-soft p-5">
                <PencilRuler className="h-6 w-6 shrink-0 text-blue" />
                <span><b>No design yet?</b> <span className="text-ink-2">Our designers create it for you for {money(settings.design_service_fee, settings.currency)}.</span></span>
              </a>
            </div>
          )}

          {/* ---------- 2. design ---------- */}
          {step === "design" && product && (
            <div className="h-[calc(100dvh-64px-56px)] lg:h-[calc(100dvh-72px-56px)]">
              {restored && (
                <div className="flex items-center justify-between gap-3 bg-gold/15 px-4 py-2 text-sm">
                  <span>We restored your last design.</span>
                  <button className="font-bold text-blue" onClick={() => { setJson(null); setDesignId(null); setRestored(false); setEditorKey((k) => k + 1); try { localStorage.removeItem(DRAFT_KEY); } catch { /* */ } }}>Start over</button>
                </div>
              )}
              <div className={restored ? "h-[calc(100%-36px)]" : "h-full"}>
                <Editor key={`${product.slug}-${editorKey}`} product={product} initial={json} brand={brand} apiRef={apiRef} onChange={setJson} startTool={start === "upload" ? "uploads" : undefined} />
              </div>
            </div>
          )}

          {/* ---------- 3. preview ---------- */}
          {step === "preview" && product && exports && (
            <div className="mx-auto grid max-w-[1280px] gap-6 px-4 py-6 lg:grid-cols-[1.3fr_0.7fr] lg:gap-10 lg:px-8 lg:py-10">
              <Mockup3D url={exports.preview} mockup={product.mockup} aspect={product.canvas_w / product.canvas_h} material={material} className="h-[58vh] overflow-hidden rounded-3xl lg:h-[70vh]" />
              <div className="flex flex-col">
                <h1 className="display-md text-[28px] lg:text-[36px]">This is how your {product.name.toLowerCase()} will look</h1>
                <p className="mt-3 text-[15px] leading-relaxed text-ink-2">Turn it around to check every side. Colours on screen are close to print; our team checks your file before plates are made.</p>
                <div className="mt-6 rounded-2xl bg-mist p-4">
                  <div className="text-xs font-semibold text-ink-3">Flat artwork</div>
                  <div className={`mt-2 grid place-items-center rounded-xl p-3 ${"checker"}`}>
                    <img src={exports.preview} alt="Flat artwork" className="max-h-[220px] rounded shadow-sm" />
                  </div>
                </div>
                {product.materials.length > 1 && (
                  <div className="mt-5"><div className="field-label">Material</div><Chips options={product.materials.map((m) => m.label)} value={material} onChange={setMaterial} /></div>
                )}
                <div className="mt-6 grid gap-2.5">
                  <button className="btn btn-primary btn-lg btn-shine" onClick={() => go("details")}>Looks good, continue</button>
                  <button className="btn btn-line" onClick={() => go("design")}><Brush className="h-4 w-4" /> Edit design</button>
                </div>
              </div>
            </div>
          )}

          {/* ---------- 4. details ---------- */}
          {step === "details" && product && exports && (
            <div className="mx-auto grid max-w-[1180px] gap-8 px-4 py-6 lg:grid-cols-[1fr_380px] lg:px-8 lg:py-10">
              <div className="space-y-8">
                <section>
                  <h1 className="display-md text-[28px] lg:text-[36px]">How do you want it?</h1>
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {[
                      { k: "print" as const, icon: Factory, title: "Print it with V Brand", body: "We print, cut, pack and deliver your packaging." },
                      { k: "download" as const, icon: FileDown, title: "Download the design", body: `Print-ready PDF and PNG for ${money(settings.design_download_price, settings.currency)}.` },
                    ].map((o) => (
                      <button key={o.k} onClick={() => setPurpose(o.k)} className={`flex items-start gap-4 rounded-2xl p-5 text-left transition ${purpose === o.k ? "bg-ink text-white" : "bg-white shadow-[inset_0_0_0_1.5px_var(--color-line)] hover:shadow-[inset_0_0_0_1.5px_var(--color-ink-3)]"}`} aria-pressed={purpose === o.k}>
                        <o.icon className={`mt-0.5 h-6 w-6 shrink-0 ${purpose === o.k ? "text-gold" : "text-blue"}`} />
                        <span><span className="block font-bold">{o.title}</span><span className={`mt-1 block text-sm ${purpose === o.k ? "text-white/70" : "text-ink-3"}`}>{o.body}</span></span>
                      </button>
                    ))}
                  </div>
                </section>

                {purpose === "print" && (
                  <>
                    <section className="space-y-5">
                      {product.sizes.length > 0 && <div><div className="field-label">Size</div><Chips options={product.sizes.map((s) => s.label)} value={size} onChange={setSize} /></div>}
                      {product.materials.length > 0 && <div><div className="field-label">Material</div><Chips options={product.materials.map((s) => s.label)} value={material} onChange={setMaterial} /></div>}
                      <div className="max-w-sm"><div className="field-label">Quantity ({product.unit_label === "pc" ? "pieces" : product.unit_label}) · minimum {num(product.min_qty)}</div><Stepper value={qty} onChange={setQty} min={product.min_qty} step={product.qty_step} /></div>
                      <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-mist p-4">
                        <input type="checkbox" checked={designHelp} onChange={(e) => setDesignHelp(e.target.checked)} className="mt-1 h-5 w-5 accent-blue" />
                        <span><b>Have a designer polish my file</b> <span className="text-ink-3">+{money(settings.design_service_fee, settings.currency)}</span><span className="block text-sm text-ink-3">We fix spacing, colours and print details and send you a proof to approve.</span></span>
                      </label>
                    </section>
                    <section>
                      <div className="field-label">Delivery</div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {[{ k: "delivery" as const, icon: Truck, t: "Deliver to me" }, { k: "pickup" as const, icon: Store, t: "I'll pick up" }].map((d) => (
                          <button key={d.k} onClick={() => setDelivery(d.k)} className={`flex items-center gap-2.5 rounded-xl px-4 py-3.5 font-semibold ${delivery === d.k ? "bg-ink text-white" : "bg-white shadow-[inset_0_0_0_1.5px_var(--color-line)]"}`}><d.icon className="h-4 w-4" /> {d.t}</button>
                        ))}
                      </div>
                      {delivery === "delivery" && <Field label="Delivery location" className="mt-4"><input className="input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Town, estate or building" /></Field>}
                    </section>
                  </>
                )}

                <section className="grid gap-4 sm:grid-cols-2">
                  <Field label="Your name"><input className="input" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} /></Field>
                  <Field label="Phone"><input className="input" inputMode="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="0712 345 678" /></Field>
                  <Field label="Business name" className="sm:col-span-2"><input className="input" value={contact.business} onChange={(e) => setContact({ ...contact, business: e.target.value })} /></Field>
                  <Field label="Notes for V Brand (optional)" className="sm:col-span-2"><textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Deadline, colours to match, anything we should know" /></Field>
                </section>
              </div>

              <aside className="lg:sticky lg:top-40 lg:self-start">
                <div className="rounded-3xl border-[1.5px] border-line p-5">
                  <div className="flex gap-4">
                    <div className="checker grid h-24 w-20 shrink-0 place-items-center overflow-hidden rounded-xl"><img src={exports.preview} alt="" className="max-h-full max-w-full" /></div>
                    <div className="min-w-0">
                      <input className="w-full truncate rounded-md bg-transparent font-bold outline-none focus:bg-mist" value={designName} onChange={(e) => setDesignName(e.target.value)} aria-label="Design name" />
                      <div className="text-sm text-ink-3">{product.name}</div>
                      {purpose === "print" && <div className="text-sm text-ink-3">{size} · {material}</div>}
                    </div>
                  </div>
                  <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
                    {purpose === "print" ? (
                      <>
                        <div className="flex justify-between"><dt className="text-ink-3">{num(qty)} × {money(q.unit, settings.currency)}</dt><dd className="tabular font-semibold">{money(q.subtotal, settings.currency)}</dd></div>
                        {q.fee > 0 && <div className="flex justify-between"><dt className="text-ink-3">Design polish</dt><dd className="tabular font-semibold">{money(q.fee, settings.currency)}</dd></div>}
                      </>
                    ) : (
                      <div className="flex justify-between"><dt className="text-ink-3">PDF + PNG download</dt><dd className="tabular font-semibold">{money(q.total, settings.currency)}</dd></div>
                    )}
                    <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-bold">Total</dt><dd className="tabular font-extrabold">{money(q.total, settings.currency)}</dd></div>
                    {purpose === "print" && settings.print_payment_mode !== "full" && (
                      <div className="flex justify-between text-blue-deep"><dt className="font-semibold">{settings.print_payment_mode === "deposit" ? `Pay now (${settings.deposit_percent}% deposit)` : "Pay now"}</dt><dd className="tabular font-bold">{money(q.due, settings.currency)}</dd></div>
                    )}
                  </dl>
                  {purpose === "print" && settings.print_payment_mode === "quote" && <p className="mt-3 text-xs text-ink-3">V Brand confirms the final price before you pay.</p>}
                  <button className="btn btn-primary btn-lg btn-shine mt-5 w-full" onClick={placeOrder} disabled={!!busy}>
                    {busy === "order" ? <><Spinner /> Sending…</> : purpose === "print" ? (q.due > 0 ? `Send to V Brand · pay ${money(q.due, settings.currency)}` : "Send to V Brand") : `Buy design · ${money(q.total, settings.currency)}`}
                  </button>
                  {!session && <p className="mt-3 text-center text-xs text-ink-3">You'll sign in or create an account in the next step.</p>}
                </div>
              </aside>
            </div>
          )}

          {/* ---------- brief (design service) ---------- */}
          {step === "brief" && (
            <div className="mx-auto max-w-[760px] px-4 py-8 lg:py-12">
              <h1 className="display-md text-[30px] lg:text-[42px]">Tell us about your packaging</h1>
              <p className="mt-2 text-[16px] text-ink-3">Our designers prepare a draft and send it to you to approve. Design fee {money(settings.design_service_fee, settings.currency)}.</p>
              <div className="mt-8 space-y-5">
                <div><div className="field-label">Packaging type (optional)</div><Chips options={["Not sure", ...products.map((p) => p.name)]} value={product?.name || "Not sure"} onChange={(n) => setProduct(products.find((p) => p.name === n) || null)} /></div>
                <Field label="What do you sell?"><input className="input" value={brief.sells} onChange={(e) => setBrief({ ...brief, sells: e.target.value })} placeholder="e.g. 400g white bread, honey in 500g jars" /></Field>
                <Field label="Colours and style you like"><input className="input" value={brief.style} onChange={(e) => setBrief({ ...brief, style: e.target.value })} placeholder="e.g. red and gold, bold and traditional" /></Field>
                <Field label="Text to include"><textarea className="input" value={brief.text} onChange={(e) => setBrief({ ...brief, text: e.target.value })} placeholder="Brand name, product name, weight, ingredients, phone number…" /></Field>
                <div>
                  <div className="field-label">Your logo (optional)</div>
                  <label className="flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed border-line p-5 hover:border-blue">
                    <Upload className="h-6 w-6 text-blue" />
                    <span className="min-w-0 flex-1 truncate text-sm">{brief.logo ? brief.logo.name : "Choose a PNG, JPG, SVG or PDF"}</span>
                    <input type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => setBrief({ ...brief, logo: e.target.files?.[0] || null })} />
                  </label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Your name"><input className="input" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} /></Field>
                  <Field label="Phone"><input className="input" inputMode="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} /></Field>
                  <Field label="Business name" className="sm:col-span-2"><input className="input" value={contact.business} onChange={(e) => setContact({ ...contact, business: e.target.value })} /></Field>
                </div>
                <button className="btn btn-primary btn-lg btn-shine w-full" onClick={submitBrief} disabled={!!busy}>{busy ? <><Spinner /> Sending…</> : "Send brief to V Brand"}</button>
              </div>
            </div>
          )}

          {/* ---------- 5. pay ---------- */}
          {step === "pay" && order && (
            <div className="mx-auto max-w-[620px] px-4 py-8 lg:py-12">
              <div className="flex items-center gap-3 text-ok"><CheckCircle2 className="h-6 w-6" /><span className="font-bold">Order {order.order_no} created</span></div>
              <h1 className="display-md mt-3 text-[30px] lg:text-[40px]">Pay to start production</h1>
              <p className="mt-2 text-ink-3">V Brand has your order. Production starts as soon as payment is confirmed.</p>
              <div className="mt-7"><PaymentPanel order={order} onChange={setOrder} /></div>
              <div className="mt-5 flex gap-2.5">
                <Link href={`/orders/${order.id}`} className="btn btn-line flex-1">Pay later from my orders</Link>
              </div>
            </div>
          )}

          {/* ---------- done ---------- */}
          {step === "done" && order && (
            <div className="mx-auto max-w-[640px] px-4 py-12 text-center lg:py-20">
              <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", damping: 14 }} className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-ok text-white">
                <Check className="h-10 w-10" strokeWidth={3} />
              </motion.div>
              <h1 className="display-md mt-7 text-[32px] lg:text-[44px]">{order.kind === "download" ? "Your design is ready" : order.kind === "design_service" ? "Brief received" : "V Brand has your order"}</h1>
              <p className="mx-auto mt-3 max-w-[44ch] text-[16px] text-ink-2">
                {order.kind === "download" ? "Download your print-ready files below. They're also saved in your orders." : order.kind === "design_service" ? `Our designers will send a draft for order ${order.order_no}. We've emailed you a copy.` : `Order ${order.order_no} is in our production queue. We've emailed you and you can follow every stage live.`}
              </p>
              {canDownload(order) && (
                <div className="mx-auto mt-8 grid max-w-sm gap-2.5">
                  <button className="btn btn-primary btn-lg" onClick={() => downloadPDF(order.print_file_url!, designName).catch(() => toast.error("Download failed"))}><Download className="h-5 w-5" /> Download PDF</button>
                  <button className="btn btn-line" onClick={() => downloadPNG(order.print_file_url!, designName).catch(() => toast.error("Download failed"))}>Download PNG</button>
                </div>
              )}
              <div className="mx-auto mt-6 grid max-w-sm gap-2.5">
                <button className="btn btn-ink" onClick={() => router.push(`/orders/${order.id}`)}>Track this order</button>
                <Link href="/" className="btn btn-line">Back to home</Link>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function StudioPage() {
  return <Suspense><Studio /></Suspense>;
}
