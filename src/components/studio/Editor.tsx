"use client";
import { useCallback, useEffect, useReducer, useRef, useState, type MutableRefObject } from "react";
import { Canvas, Circle, FabricImage, Line, Polygon, Rect, StaticCanvas, Textbox, Triangle, filters, loadSVGFromString, util, Shadow, type FabricObject } from "fabric";
import QRCode from "qrcode";
import toast from "react-hot-toast";
import {
  AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Bold, Copy, Italic, LayoutTemplate,
  Minus, Package2, Palette, Plus, QrCode, Redo2, Shapes, Sparkles, Trash2, Type, Undo2, Upload, X, FlipHorizontal2, Crosshair, Wand2,
} from "lucide-react";
import type { Product } from "@/lib/types";
import { BLOCKS, buildBlock, FONT, starPoints, TEMPLATES, templatesFor, type BlockId, type Brand } from "@/lib/templates";
import { Spinner } from "../ui";
import { useApp } from "@/lib/store";
import { openProEditor, PRO_EDITORS, type ProEditor } from "@/lib/externalEditors";
import { CANVA_IMPORT_KEY, canvaFn, canvaListen, connectCanva, openInCanva } from "@/lib/canva";

export type EditorApi = {
  exportPNG: (scale?: number) => string;
  toJSON: () => any;
  isEmpty: () => boolean;
};

type Tool = "templates" | "text" | "shapes" | "blocks" | "uploads" | "ai" | "background" | "pro";

const FONTS = ["Archivo", "Montserrat", "Poppins", "Oswald", "Bebas Neue", "Anton", "Playfair Display", "Roboto Slab", "Lobster", "Pacifico", "Dancing Script"];
const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Archivo:wght@400..900&family=Anton&family=Bebas+Neue&family=Dancing+Script:wght@700&family=Lobster&family=Montserrat:wght@400;600;800;900&family=Oswald:wght@500;700&family=Pacifico&family=Playfair+Display:ital,wght@0,700;0,900;1,700&family=Poppins:wght@400;600;800;900&family=Roboto+Slab:wght@400;800&display=swap";
const INK = ["#0a1b3f", "#ffffff", "#1440c8", "#f5b700", "#c8102e", "#e5007e", "#00a6e2", "#2e7d32", "#f26b1d", "#5b3a1e", "#151515", "#d4a843"];
const BGS: { label: string; value: string | null }[] = [
  { label: "Clear film", value: null }, { label: "White", value: "#ffffff" }, { label: "Cream", value: "#f8f1e4" }, { label: "Kraft", value: "#c39a6b" },
  { label: "Matte black", value: "#151515" }, { label: "Royal blue", value: "#1440c8" }, { label: "Violet", value: "#731eff" }, { label: "Bakery red", value: "#c8102e" }, { label: "Gold", value: "#f5b700" }, { label: "Green", value: "#2e7d32" },
];
const EXTRA_PROPS = ["vbName"];

const TOOLS: { id: Tool; label: string; icon: any }[] = [
  { id: "templates", label: "Templates", icon: LayoutTemplate },
  { id: "text", label: "Text", icon: Type },
  { id: "blocks", label: "Pack info", icon: Package2 },
  { id: "shapes", label: "Shapes", icon: Shapes },
  { id: "uploads", label: "Upload", icon: Upload },
  { id: "ai", label: "AI art", icon: Sparkles },
  { id: "background", label: "Colour", icon: Palette },
];

function styleControls(o: FabricObject) {
  o.set({ transparentCorners: false, cornerColor: "#ffffff", cornerStrokeColor: "#731eff", borderColor: "#731eff", cornerStyle: "circle", cornerSize: 12, touchCornerSize: 34, padding: 4, borderScaleFactor: 1.5 } as any);
}

/** Shrink large uploads so designs stay light enough to save and sync. */
async function downscale(src: string, max = 1600): Promise<string> {
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  if (s === 1 && src.length < 1_500_000) return src;
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/webp", 0.9);
}

const readFile = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(f); });

export default function Editor({
  product, initial, brand, onChange, apiRef, startTool, startTemplate,
}: { product: Product; initial?: any; brand: Brand; onChange?: (json: any) => void; apiRef: MutableRefObject<EditorApi | null>; startTool?: Tool; startTemplate?: string }) {
  const W = product.canvas_w, H = product.canvas_h;
  const elRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cv = useRef<Canvas | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const hist = useRef<{ stack: string[]; i: number; lock: boolean; t: any }>({ stack: [], i: -1, lock: false, t: null });
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [tool, setTool] = useState<Tool | null>(startTool ?? null);
  const [sel, setSel] = useState<FabricObject | null>(null);
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [bg, setBg] = useState<string | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiStyle, setAiStyle] = useState("flat vector illustration");
  const [aiBusy, setAiBusy] = useState(false);
  const [qrText, setQrText] = useState("");
  const settings = useApp((st) => st.settings);
  const pros = PRO_EDITORS.filter((p) => !!(settings as any)[p.key]);
  const [proBusy, setProBusy] = useState<ProEditor | null>(null);
  const canvaOn = !!settings.canva_client_id;
  const tools = pros.length || canvaOn ? [...TOOLS, { id: "pro" as Tool, label: canvaOn ? "Canva + pro" : "Pro editors", icon: Wand2 }] : TOOLS;

  // ---------- history ----------
  const snapshot = () => JSON.stringify((cv.current as any).toObject(EXTRA_PROPS));
  const commit = useCallback(() => {
    const h = hist.current;
    if (h.lock || !cv.current) return;
    clearTimeout(h.t);
    h.t = setTimeout(() => {
      if (!cv.current) return;
      const s = snapshot();
      if (h.stack[h.i] === s) return;
      h.stack = h.stack.slice(0, h.i + 1);
      h.stack.push(s);
      if (h.stack.length > 60) h.stack.shift();
      h.i = h.stack.length - 1;
      setCanUndo(h.i > 0); setCanRedo(false);
      onChangeRef.current?.(JSON.parse(s));
    }, 180);
  }, []);

  const restore = async (s: string) => {
    const c = cv.current; if (!c) return;
    const h = hist.current;
    h.lock = true;
    await c.loadFromJSON(s);
    c.getObjects().forEach(styleControls);
    setBg((c.backgroundColor as string) || null);
    c.discardActiveObject(); c.requestRenderAll();
    h.lock = false;
    setSel(null);
    setCanUndo(h.i > 0); setCanRedo(h.i < h.stack.length - 1);
    onChangeRef.current?.(JSON.parse(s));
  };
  const undo = () => { const h = hist.current; if (h.i > 0) { h.i--; restore(h.stack[h.i]); } };
  const redo = () => { const h = hist.current; if (h.i < h.stack.length - 1) { h.i++; restore(h.stack[h.i]); } };

  // ---------- fit to stage ----------
  const fit = useCallback(() => {
    const c = cv.current, st = stageRef.current;
    if (!c || !st) return;
    const pad = st.clientWidth < 640 ? 44 : 96;
    const z = Math.max(0.05, Math.min((st.clientWidth - pad) / W, (st.clientHeight - pad) / H));
    const w = Math.round(W * z), h = Math.round(H * z);
    c.setDimensions({ width: w, height: h });
    c.setZoom(z);
    c.requestRenderAll();
    setBox({ w, h });
  }, [W, H]);

  // ---------- init ----------
  useEffect(() => {
    if (!document.getElementById("vb-gfonts")) {
      const l = document.createElement("link");
      l.id = "vb-gfonts"; l.rel = "stylesheet"; l.href = GOOGLE_FONTS_HREF;
      document.head.appendChild(l);
    }
    const c = new Canvas(elRef.current!, { preserveObjectStacking: true, selectionColor: "rgba(115,30,255,.08)", selectionBorderColor: "#731eff", selectionLineWidth: 1.5, enableRetinaScaling: true, controlsAboveOverlay: true });
    cv.current = c;
    const onSel = () => { setSel(c.getActiveObject() || null); };
    c.on("selection:created", onSel);
    c.on("selection:updated", onSel);
    c.on("selection:cleared", () => setSel(null));
    c.on("object:added", (e: any) => { if (e.target) styleControls(e.target); commit(); });
    c.on("object:removed", commit);
    c.on("object:modified", () => { commit(); bump(); });
    c.on("text:changed", () => { commit(); bump(); });

    let alive = true;
    (async () => {
      const h = hist.current;
      h.lock = true;
      if (initial && (initial.objects?.length || initial.background)) {
        try { await c.loadFromJSON(initial); } catch (e) { console.warn("load design failed", e); }
        const fixFont = (o: any) => { if (o.fontFamily === "Archivo Variable") o.set("fontFamily", "Archivo"); o._objects?.forEach(fixFont); };
        c.getObjects().forEach(fixFont);
      } else {
        const t = startTemplate === "blank" ? null : (TEMPLATES.find((x) => x.id === startTemplate) || templatesFor(product.mockup)[0]);
        if (startTemplate === "blank") c.backgroundColor = product.mockup === "bag" ? "" : "#ffffff";
        if (t) { c.backgroundColor = t.bg || ""; t.build(W, H, brand).forEach((o) => c.add(o)); }
      }
      if (!alive) return;
      c.getObjects().forEach(styleControls);
      setBg((c.backgroundColor as string) || null);
      fit();
      h.lock = false;
      h.stack = [snapshot()]; h.i = 0;
      onChangeRef.current?.(JSON.parse(h.stack[0]));
      // Re-measure text once web fonts arrive so wrapped lines are correct.
      document.fonts?.ready.then(() => {
        if (!alive) return;
        c.getObjects().forEach((o: any) => { if (o.initDimensions) { o.initDimensions(); o.setCoords(); } if (o._objects) o._objects.forEach((x: any) => x.initDimensions?.()); o.dirty = true; });
        c.requestRenderAll();
      });
    })();

    const ro = new ResizeObserver(() => fit());
    if (stageRef.current) ro.observe(stageRef.current);
    return () => { alive = false; ro.disconnect(); cv.current = null; c.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.slug]);

  // ---------- public API ----------
  useEffect(() => {
    apiRef.current = {
      exportPNG: (scale = 2) => {
        const c = cv.current!;
        c.discardActiveObject(); c.requestRenderAll();
        return c.toDataURL({ format: "png", multiplier: scale / c.getZoom(), enableRetinaScaling: false });
      },
      toJSON: () => JSON.parse(snapshot()),
      isEmpty: () => (cv.current?.getObjects().length || 0) === 0,
    };
  });

  // ---------- keyboard ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const c = cv.current; if (!c) return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const a: any = c.getActiveObject();
      if (a?.isEditing) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
      else if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); duplicate(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && a) { e.preventDefault(); remove(); }
      else if (a && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const d = e.shiftKey ? 20 : 4;
        if (e.key === "ArrowLeft") a.set("left", a.left - d);
        if (e.key === "ArrowRight") a.set("left", a.left + d);
        if (e.key === "ArrowUp") a.set("top", a.top - d);
        if (e.key === "ArrowDown") a.set("top", a.top + d);
        a.setCoords(); c.requestRenderAll(); commit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ---------- template thumbnails ----------
  useEffect(() => {
    if (tool !== "templates") return;
    const list = templatesFor(product.mockup);
    if (list.every((t) => thumbs[t.id])) return;
    const z = 150 / Math.max(W, H);
    const out: Record<string, string> = {};
    for (const t of list) {
      const el = document.createElement("canvas");
      const sc = new StaticCanvas(el, { width: Math.round(W * z), height: Math.round(H * z), backgroundColor: t.bg || "", enableRetinaScaling: false, renderOnAddRemove: false });
      sc.setZoom(z);
      t.build(W, H, brand).forEach((o) => sc.add(o));
      sc.renderAll();
      out[t.id] = sc.toDataURL({ format: "png", multiplier: 2 });
      sc.dispose();
    }
    setThumbs((p) => ({ ...p, ...out }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, product.mockup]);

  // ---------- actions ----------
  const add = (o: FabricObject, select = true) => {
    const c = cv.current!; styleControls(o); c.add(o);
    if (select) { c.setActiveObject(o); setSel(o); }
    c.requestRenderAll();
    if (window.innerWidth < 1024) setTool(null);
  };
  const applyTemplate = (id: string) => {
    const t = templatesFor(product.mockup).find((x) => x.id === id); const c = cv.current;
    if (!t || !c) return;
    const had = c.getObjects().length > 0;
    hist.current.lock = true;
    c.getObjects().slice().forEach((o) => c.remove(o));
    c.backgroundColor = t.bg || ""; setBg(t.bg);
    t.build(W, H, brand).forEach((o) => { styleControls(o); c.add(o); });
    c.discardActiveObject(); c.requestRenderAll();
    hist.current.lock = false; commit();
    if (had) toast("Template applied. Use Undo to go back.", { icon: "↩" });
    if (window.innerWidth < 1024) setTool(null);
  };
  const startBlank = () => {
    const c = cv.current; if (!c) return;
    const had = c.getObjects().length > 0;
    hist.current.lock = true;
    c.getObjects().slice().forEach((o) => c.remove(o));
    const v = product.mockup === "bag" ? null : "#ffffff";
    c.backgroundColor = v || ""; setBg(v);
    c.discardActiveObject(); c.requestRenderAll();
    hist.current.lock = false; commit();
    if (had) toast("Blank canvas. Use Undo to go back.", { icon: "↩" });
    setTool("text");
  };
  const addText = (kind: "h" | "s" | "b") => {
    const spec = kind === "h" ? { text: brand.name, size: W * 0.1, weight: 900 } : kind === "s" ? { text: brand.product, size: W * 0.06, weight: 700 } : { text: "Add your text here", size: W * 0.035, weight: 500 };
    add(new Textbox(spec.text, { left: W / 2, top: H / 2, width: W * 0.8, fontSize: spec.size, fontWeight: spec.weight, fontFamily: FONT, fill: bg === "#151515" || bg === "#1440c8" || bg === "#731eff" ? "#ffffff" : "#0a1b3f", textAlign: "center", originX: "center", originY: "center" }));
  };
  const addShape = (k: string) => {
    const s = W * 0.28, base = { left: W / 2, top: H / 2, originX: "center" as const, originY: "center" as const, fill: "#1440c8" };
    const o =
      k === "rect" ? new Rect({ ...base, width: s * 1.4, height: s }) :
      k === "round" ? new Rect({ ...base, width: s * 1.4, height: s, rx: s * 0.18, ry: s * 0.18, fill: "#f5b700" }) :
      k === "circle" ? new Circle({ ...base, radius: s / 2, fill: "#c8102e" }) :
      k === "triangle" ? new Triangle({ ...base, width: s, height: s * 0.9, fill: "#2e7d32" }) :
      k === "star" ? new Polygon(starPoints(5, s / 2, s / 4.6), { ...base, fill: "#f5b700" }) :
      k === "burst" ? new Polygon(starPoints(16, s / 2, s / 2.5), { ...base, fill: "#e5007e" }) :
      k === "ribbon" ? new Polygon([{ x: 0, y: 0 }, { x: s * 2, y: 0 }, { x: s * 1.8, y: s * 0.25 }, { x: s * 2, y: s * 0.5 }, { x: 0, y: s * 0.5 }, { x: s * 0.2, y: s * 0.25 }], { ...base, fill: "#c8102e" }) :
      new Line([0, 0, W * 0.6, 0], { ...base, stroke: "#0a1b3f", strokeWidth: 6, fill: undefined as any });
    add(o);
  };
  const addBlock = (id: BlockId) => add(buildBlock(id, W, H, brand));
  const addImage = async (url: string, name = "image") => {
    const img = await FabricImage.fromURL(url, { crossOrigin: "anonymous" });
    const s = Math.min((W * 0.62) / (img.width || 1), (H * 0.42) / (img.height || 1));
    img.set({ left: W / 2, top: H / 2, originX: "center", originY: "center", scaleX: s, scaleY: s, vbName: name } as any);
    add(img);
  };
  const onFiles = async (files: FileList | null) => {
    const f = files?.[0]; if (!f) return;
    if (f.size > 20 * 1024 * 1024) return toast.error("That file is over 20 MB. Export a smaller PNG or JPG.");
    try {
      if (f.type === "image/svg+xml" || f.name.toLowerCase().endsWith(".svg")) {
        const { objects, options } = await loadSVGFromString(await f.text());
        const g = util.groupSVGElements(objects.filter(Boolean) as FabricObject[], options);
        const s = Math.min((W * 0.6) / (g.width || 1), (H * 0.4) / (g.height || 1));
        g.set({ left: W / 2, top: H / 2, originX: "center", originY: "center", scaleX: s, scaleY: s });
        add(g);
      } else if (f.type.startsWith("image/")) {
        await addImage(await downscale(await readFile(f)), f.name);
      } else {
        toast.error("Use a PNG, JPG, WebP or SVG file. Export PDFs as PNG first.");
        return;
      }
      toast.success("Artwork placed. Drag the corners to resize.");
    } catch (e) {
      console.error(e);
      toast.error("We couldn't read that file. Try saving it as PNG.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const addQR = async () => {
    const text = qrText.trim() || (brand.phone ? `tel:${brand.phone}` : "");
    if (!text) return toast.error("Enter a link, phone or WhatsApp number for the QR code");
    const val = /^0[17]\d{8}$/.test(text.replace(/\s/g, "")) ? `https://wa.me/254${text.replace(/\s/g, "").slice(1)}` : text;
    const url = await QRCode.toDataURL(val, { margin: 1, width: 700, color: { dark: "#0a1b3f", light: "#ffffff" } });
    const img = await FabricImage.fromURL(url);
    const s = (W * 0.22) / (img.width || 1);
    img.set({ left: W / 2, top: H / 2, originX: "center", originY: "center", scaleX: s, scaleY: s, vbName: "qr" } as any);
    add(img);
  };
  const genAI = async () => {
    const p = aiPrompt.trim();
    if (p.length < 3) return toast.error("Describe the artwork you want, e.g. golden wheat and a loaf of bread");
    setAiBusy(true);
    try {
      const r = await fetch(`/api/ai-art?prompt=${encodeURIComponent(`${p}, ${aiStyle}, packaging artwork, clean, high detail`)}&w=1024&h=1024`);
      if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error || "The AI service is busy");
      const blob = await r.blob();
      const url = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsDataURL(blob); });
      await addImage(await downscale(url, 1200), "ai-art");
      toast.success("Artwork added");
    } catch (e: any) {
      toast.error(e?.message || "Couldn't create artwork. Try again in a moment.");
    } finally { setAiBusy(false); }
  };
  const placeArt = async (url: string, name: string) => {
    if (!cv.current) return;
    const img = await FabricImage.fromURL(url, { crossOrigin: "anonymous" });
    const s = Math.min(W / (img.width || 1), H / (img.height || 1));
    img.set({ left: W / 2, top: H / 2, originX: "center", originY: "center", scaleX: s, scaleY: s, vbName: name } as any);
    add(img);
    toast.success("Design placed on your packaging");
  };
  const openPro = async (id: ProEditor) => {
    const key = (settings as any)[PRO_EDITORS.find((p) => p.id === id)!.key];
    setProBusy(id);
    try {
      const url = await openProEditor(id, key, W, H);
      if (url) await placeArt(url, `pro-${id}`);
    } catch (e: any) {
      toast.error(e?.message || "That editor couldn't open. Check the key in Admin → Settings → Integrations.");
    } finally { setProBusy(null); }
  };

  // ---------- Canva ----------
  const session = useApp((st) => st.session);
  const [canva, setCanva] = useState<{ configured: boolean; connected: boolean } | null>(null);
  const [canvaBusy, setCanvaBusy] = useState(false);
  const [canvaWaiting, setCanvaWaiting] = useState(false);
  useEffect(() => {
    if (tool !== "pro" || !canvaOn || !session || canva) return;
    canvaFn<{ configured: boolean; connected: boolean }>("status").then(setCanva).catch(() => setCanva({ configured: false, connected: false }));
  }, [tool, canvaOn, session, canva]);
  // A design coming back from Canva: live from another tab, or saved while the editor was closed.
  useEffect(() => {
    if (!canvaOn) return;
    const take = (url?: string) => {
      let u = url;
      try { const saved = JSON.parse(localStorage.getItem(CANVA_IMPORT_KEY) || "null"); if (!u && saved && Date.now() - saved.at < 30 * 60_000) u = saved.url; localStorage.removeItem(CANVA_IMPORT_KEY); } catch { /* storage blocked */ }
      if (u) { setCanvaWaiting(false); setTimeout(() => placeArt(u!, "canva"), 300); }
    };
    take();
    return canvaListen((m) => { if (m.type === "design") take(m.url); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvaOn]);
  const connectToCanva = async () => {
    setCanvaBusy(true);
    try { await connectCanva(); setCanva({ configured: true, connected: true }); toast.success("Canva connected. Now open your design in Canva."); }
    catch (e: any) { toast.error(e.message); }
    finally { setCanvaBusy(false); }
  };
  const sendToCanva = async () => {
    setCanvaBusy(true);
    try {
      const c = cv.current!;
      c.discardActiveObject(); c.requestRenderAll();
      const png = c.getObjects().length ? c.toDataURL({ format: "png", multiplier: 1 / c.getZoom(), enableRetinaScaling: false }) : undefined;
      await openInCanva({ png, width: W, height: H, title: `${brand.name} · ${product.name}` });
      setCanvaWaiting(true);
    } catch (e: any) {
      if (/connect/i.test(e.message)) setCanva({ configured: true, connected: false });
      toast.error(e.message);
    } finally { setCanvaBusy(false); }
  };
  const setBackground = (v: string | null) => { const c = cv.current!; c.backgroundColor = v || ""; setBg(v); c.requestRenderAll(); commit(); };

  const active = () => cv.current?.getActiveObjects() || [];
  const setProp = (k: string, v: any) => {
    const c = cv.current; if (!c) return;
    const list = active();
    list.forEach((o: any) => {
      if (o.type === "group" && k === "fill") o._objects?.forEach((x: any) => x.type !== "textbox" && x.set("fill", v));
      else o.set(k, v);
      if (o.initDimensions) o.initDimensions();
      o.setCoords();
    });
    c.requestRenderAll(); commit(); bump();
  };
  const setFont = async (f: string) => {
    try { await document.fonts.load(`800 48px "${f}"`); } catch { /* fallback font */ }
    setProp("fontFamily", f);
  };
  const remove = () => { const c = cv.current!; active().forEach((o) => c.remove(o)); c.discardActiveObject(); c.requestRenderAll(); setSel(null); };
  const duplicate = async () => {
    const c = cv.current!; const list = active(); if (!list.length) return;
    c.discardActiveObject();
    const clones: FabricObject[] = [];
    for (const o of list) { const k = await o.clone(EXTRA_PROPS); k.set({ left: (o.left || 0) + 30, top: (o.top || 0) + 30 }); styleControls(k); c.add(k); clones.push(k); }
    if (clones.length === 1) { c.setActiveObject(clones[0]); setSel(clones[0]); }
    c.requestRenderAll();
  };
  const layer = (dir: "up" | "down") => { const c = cv.current!; const o = c.getActiveObject(); if (!o) return; dir === "up" ? c.bringObjectForward(o) : c.sendObjectBackwards(o); c.requestRenderAll(); commit(); };
  const centerH = () => { const c = cv.current!; const o = c.getActiveObject(); if (!o) return; c.viewportCenterObjectH(o); o.setCoords(); c.requestRenderAll(); commit(); };
  const toggleKnockout = () => {
    const o = cv.current?.getActiveObject() as any; if (!o || o.type !== "image") return;
    const on = (o.filters || []).some((f: any) => f.type === "RemoveColor");
    o.filters = on ? [] : [new filters.RemoveColor({ color: "#FFFFFF", distance: 0.14 })];
    o.applyFilters(); cv.current!.requestRenderAll(); commit(); bump();
  };
  const toggleShadow = () => {
    const o: any = cv.current?.getActiveObject(); if (!o) return;
    o.set("shadow", o.shadow ? null : new Shadow({ color: "rgba(25,25,25,.3)", blur: 14, offsetX: 4, offsetY: 6 }));
    cv.current!.requestRenderAll(); commit(); bump();
  };

  const s: any = sel;
  const isText = s && (s.type === "textbox" || s.type === "i-text" || s.type === "text");
  const isImage = s && s.type === "image";
  const isShape = s && !isText && !isImage;
  const knockedOut = isImage && (s.filters || []).some((f: any) => f.type === "RemoveColor");

  // ---------- panel content ----------
  const panel = (
    <div className="space-y-5 p-4">
      {tool === "templates" && (
        <div className="grid grid-cols-3 gap-2.5 lg:grid-cols-2">
          <button onClick={startBlank} className="group text-left">
            <div className="grid aspect-[3/4] place-items-center rounded-xl border-2 border-dashed border-line bg-white transition group-hover:border-blue group-hover:bg-blue-soft"><Plus className="h-7 w-7 text-blue" /></div>
            <div className="mt-1.5 truncate text-xs font-semibold">Blank canvas</div>
          </button>
          {templatesFor(product.mockup).map((t) => (
            <button key={t.id} onClick={() => applyTemplate(t.id)} className="group text-left">
              <div className={`grid aspect-[3/4] place-items-center overflow-hidden rounded-xl p-1.5 ring-1 ring-line transition group-hover:ring-2 group-hover:ring-blue ${t.bg ? "bg-mist" : "checker"}`}>
                {thumbs[t.id] ? <img src={thumbs[t.id]} alt="" className="max-h-full max-w-full rounded shadow-sm" /> : <div className="skel h-full w-full rounded" />}
              </div>
              <div className="mt-1.5 truncate text-xs font-semibold">{t.name}</div>
            </button>
          ))}
        </div>
      )}
      {tool === "text" && (
        <div className="space-y-2.5">
          <button className="w-full rounded-xl bg-mist px-4 py-3.5 text-left text-2xl font-black hover:bg-blue-soft" onClick={() => addText("h")}>Add a heading</button>
          <button className="w-full rounded-xl bg-mist px-4 py-3 text-left text-lg font-bold hover:bg-blue-soft" onClick={() => addText("s")}>Add a subheading</button>
          <button className="w-full rounded-xl bg-mist px-4 py-3 text-left text-sm font-medium hover:bg-blue-soft" onClick={() => addText("b")}>Add body text</button>
          <p className="pt-1 text-xs text-ink-3">Double-tap any text on the design to edit it.</p>
        </div>
      )}
      {tool === "blocks" && (
        <div className="grid grid-cols-2 gap-2">
          {BLOCKS.map((b) => (
            <button key={b.id} onClick={() => addBlock(b.id)} className="rounded-xl bg-mist px-3 py-3 text-left hover:bg-blue-soft">
              <div className="text-sm font-bold">{b.name}</div>
              <div className="text-xs text-ink-3">{b.hint}</div>
            </button>
          ))}
          <div className="col-span-2 mt-2 rounded-xl border border-line p-3">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold"><QrCode className="h-4 w-4" /> QR code</div>
            <input className="input" value={qrText} onChange={(e) => setQrText(e.target.value)} placeholder="WhatsApp number, website or phone" />
            <button className="btn btn-soft btn-sm mt-2 w-full" onClick={addQR}>Add QR code</button>
          </div>
        </div>
      )}
      {tool === "shapes" && (
        <div className="grid grid-cols-4 gap-2">
          {[
            ["rect", <span key="r" className="h-6 w-8 bg-blue" />], ["round", <span key="o" className="h-6 w-8 rounded-md bg-gold" />],
            ["circle", <span key="c" className="h-7 w-7 rounded-full bg-[#c8102e]" />], ["triangle", <span key="t" className="h-0 w-0 border-x-[14px] border-b-[24px] border-x-transparent border-b-[#2e7d32]" />],
            ["star", <span key="s" className="text-3xl leading-none text-gold">★</span>], ["burst", <span key="b" className="text-3xl leading-none text-magenta">✸</span>],
            ["ribbon", <span key="ri" className="h-4 w-10 bg-[#c8102e] [clip-path:polygon(0_0,100%_0,90%_50%,100%_100%,0_100%,10%_50%)]" />], ["line", <Minus key="l" className="h-6 w-6" />],
          ].map(([k, icon]) => (
            <button key={k as string} onClick={() => addShape(k as string)} className="grid aspect-square place-items-center rounded-xl bg-mist hover:bg-blue-soft" aria-label={`Add ${k}`}>{icon as any}</button>
          ))}
        </div>
      )}
      {tool === "uploads" && (
        <div>
          <button onClick={() => fileRef.current?.click()} className="flex w-full flex-col items-center rounded-2xl border-2 border-dashed border-line px-4 py-8 text-center hover:border-blue hover:bg-blue-soft/40">
            <Upload className="h-7 w-7 text-blue" />
            <span className="mt-3 font-bold">Choose your logo or artwork</span>
            <span className="mt-1 text-xs text-ink-3">PNG, JPG, WebP or SVG · up to 20 MB</span>
          </button>
          <p className="mt-3 text-xs leading-relaxed text-ink-3">Tip: a PNG with a transparent background looks best on clear bags. Have a logo on white? Select it and tap “Remove white”.</p>
        </div>
      )}
      {tool === "ai" && (
        <div className="space-y-3">
          <textarea className="input" rows={3} value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} placeholder="e.g. golden wheat stalks around a fresh loaf of bread" />
          <div className="flex flex-wrap gap-1.5">
            {["flat vector illustration", "watercolour", "line art icon", "photo realistic"].map((x) => (
              <button key={x} onClick={() => setAiStyle(x)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${aiStyle === x ? "bg-ink text-white" : "bg-mist text-ink-2"}`}>{x}</button>
            ))}
          </div>
          <button className="btn btn-primary w-full" onClick={genAI} disabled={aiBusy}>{aiBusy ? <><Spinner /> Creating artwork…</> : <><Sparkles className="h-4 w-4" /> Create artwork</>}</button>
          <p className="text-xs text-ink-3">Takes 10–30 seconds. Artwork appears on your design and can be resized like any image.</p>
        </div>
      )}
      {tool === "pro" && (
        <div className="space-y-2.5">
          {canvaOn && (
            <div className="rounded-xl border border-ink bg-[linear-gradient(135deg,#e8f7ff,#f3ecff)] p-3 shadow-[3px_3px_0_#191919]">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[conic-gradient(#00c4cc,#7d2ae8,#00c4cc)] text-[15px] font-bold text-white">C</span>
                <span><span className="block text-sm font-medium">Design in Canva</span><span className="block text-xs text-ink-3">Your Canva templates, photos and brand kit</span></span>
              </div>
              {!session ? (
                <button className="btn btn-primary btn-sm mt-3 w-full" onClick={() => useApp.getState().openAuth("signup", "Create a free VBrand account to design in Canva and bring it back here.")}>Sign in to use Canva</button>
              ) : !canva ? (
                <div className="mt-3 flex justify-center"><Spinner /></div>
              ) : !canva.configured ? (
                <p className="mt-3 text-xs text-ink-3">Canva is being set up. Check back soon.</p>
              ) : !canva.connected ? (
                <button className="btn btn-primary btn-sm mt-3 w-full" onClick={connectToCanva} disabled={canvaBusy}>{canvaBusy && <Spinner />} Connect my Canva account</button>
              ) : (
                <button className="btn btn-primary btn-sm mt-3 w-full" onClick={sendToCanva} disabled={canvaBusy}>{canvaBusy && <Spinner />} {cv.current?.getObjects().length ? "Continue this design in Canva" : "Open a blank design in Canva"}</button>
              )}
              {canvaWaiting && <p className="mt-2.5 rounded-lg bg-white/80 p-2 text-xs text-ink-2">Designing in Canva… When you&apos;re done, press <b>Return to VBrand</b> at the top of Canva and it lands here.</p>}
            </div>
          )}
          {pros.map((p) => (
            <button key={p.id} disabled={!!proBusy} onClick={() => openPro(p.id)} className="flex w-full items-center gap-3 rounded-xl border border-ink bg-white px-3 py-3 text-left shadow-[3px_3px_0_#191919] transition hover:-translate-y-0.5 disabled:opacity-60">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue text-white">{proBusy === p.id ? <Spinner /> : <Wand2 className="h-5 w-5" />}</span>
              <span><span className="block text-sm font-medium">{p.name}</span><span className="block text-xs text-ink-3">{p.blurb}</span></span>
            </button>
          ))}
          <p className="text-xs text-ink-3">What you make there comes back onto this design as a layer, ready for the 3D preview and printing.</p>
        </div>
      )}
      {tool === "background" && (
        <div>
          <div className="grid grid-cols-3 gap-2">
            {BGS.map((b) => (
              <button key={b.label} onClick={() => setBackground(b.value)} className={`overflow-hidden rounded-xl text-left ring-2 ${bg === b.value ? "ring-blue" : "ring-transparent"}`}>
                <div className={`h-12 ${b.value ? "" : "checker"}`} style={b.value ? { background: b.value } : undefined} />
                <div className="bg-mist px-2 py-1.5 text-[11px] font-semibold">{b.label}</div>
              </button>
            ))}
          </div>
          <label className="mt-3 flex items-center justify-between rounded-xl bg-mist px-3 py-2.5 text-sm font-semibold">
            Custom colour
            <input type="color" value={bg || "#ffffff"} onChange={(e) => setBackground(e.target.value)} className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent" />
          </label>
        </div>
      )}
    </div>
  );

  // ---------- contextual toolbar ----------
  const Swatches = ({ value, onPick }: { value?: string; onPick: (c: string) => void }) => (
    <div className="flex items-center gap-1.5">
      {INK.slice(0, 8).map((c) => (
        <button key={c} onClick={() => onPick(c)} className={`h-7 w-7 shrink-0 rounded-full ring-offset-2 ${value?.toLowerCase() === c ? "ring-2 ring-blue" : "ring-1 ring-line"}`} style={{ background: c }} aria-label={`Colour ${c}`} />
      ))}
      <label className="relative h-7 w-7 shrink-0 cursor-pointer overflow-hidden rounded-full ring-1 ring-line" style={{ background: "conic-gradient(#e5007e,#f5b700,#2e7d32,#00a6e2,#1440c8,#e5007e)" }} aria-label="Custom colour">
        <input type="color" className="absolute inset-0 opacity-0" value={typeof value === "string" && value.startsWith("#") ? value : "#000000"} onChange={(e) => onPick(e.target.value)} />
      </label>
    </div>
  );
  const Sep = () => <span className="mx-1 h-6 w-px shrink-0 bg-line" />;
  const IconBtn = ({ on, label, onClick, children, active: act }: any) => (
    <button onClick={onClick ?? on} className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${act ? "bg-ink text-white" : "text-ink-2 hover:bg-mist"}`} aria-label={label} title={label}>{children}</button>
  );

  const context = sel && (
    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-3 py-2">
      {isText && (
        <>
          <input className="input !min-h-9 w-40 shrink-0 !py-1.5 !text-sm lg:hidden" value={s.text} onChange={(e) => setProp("text", e.target.value)} aria-label="Edit text" />
          <select className="input !min-h-9 w-40 shrink-0 !py-1 !text-sm" value={s.fontFamily} onChange={(e) => setFont(e.target.value)} aria-label="Font">
            {FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f.replace(" Variable", "")}</option>)}
          </select>
          <div className="flex shrink-0 items-center rounded-lg ring-1 ring-line">
            <button className="grid h-9 w-8 place-items-center" onClick={() => setProp("fontSize", Math.max(8, Math.round(s.fontSize * 0.9)))} aria-label="Smaller text"><Minus className="h-3.5 w-3.5" /></button>
            <span className="w-9 text-center text-sm font-semibold tabular">{Math.round(s.fontSize)}</span>
            <button className="grid h-9 w-8 place-items-center" onClick={() => setProp("fontSize", Math.round(s.fontSize * 1.1))} aria-label="Larger text"><Plus className="h-3.5 w-3.5" /></button>
          </div>
          <IconBtn label="Bold" active={Number(s.fontWeight) >= 700 || s.fontWeight === "bold"} onClick={() => setProp("fontWeight", Number(s.fontWeight) >= 700 || s.fontWeight === "bold" ? 400 : 800)}><Bold className="h-4 w-4" /></IconBtn>
          <IconBtn label="Italic" active={s.fontStyle === "italic"} onClick={() => setProp("fontStyle", s.fontStyle === "italic" ? "normal" : "italic")}><Italic className="h-4 w-4" /></IconBtn>
          <IconBtn label="Align" onClick={() => setProp("textAlign", s.textAlign === "center" ? "left" : s.textAlign === "left" ? "right" : "center")}>
            {s.textAlign === "left" ? <AlignLeft className="h-4 w-4" /> : s.textAlign === "right" ? <AlignRight className="h-4 w-4" /> : <AlignCenter className="h-4 w-4" />}
          </IconBtn>
          <Sep />
          {Swatches({ value: s.fill, onPick: (c) => setProp("fill", c) })}
          <Sep />
          <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-ink-3">Spacing
            <input type="range" min={-100} max={600} step={10} value={s.charSpacing || 0} onChange={(e) => setProp("charSpacing", Number(e.target.value))} className="w-20 accent-blue" />
          </label>
          <IconBtn label="Outline" active={!!s.stroke && s.strokeWidth > 0} onClick={() => { if (s.stroke && s.strokeWidth > 0) { setProp("strokeWidth", 0); } else { setProp("stroke", s.fill === "#ffffff" ? "#0a1b3f" : "#ffffff"); setProp("strokeWidth", Math.max(2, s.fontSize / 24)); setProp("paintFirst", "stroke"); } }}>
            <span className="text-sm font-black [-webkit-text-stroke:1px_currentColor] text-transparent">A</span>
          </IconBtn>
          <IconBtn label="Shadow" active={!!s.shadow} onClick={toggleShadow}><span className="text-sm font-black [text-shadow:2px_2px_0_#9aa5bd]">S</span></IconBtn>
        </>
      )}
      {isShape && (
        <>
          <span className="shrink-0 text-xs font-semibold text-ink-3">Fill</span>
          {Swatches({ value: typeof s.fill === "string" ? s.fill : undefined, onPick: (c) => setProp(s.type === "line" ? "stroke" : "fill", c) })}
          {s.type === "rect" && (
            <label className="ml-1 flex shrink-0 items-center gap-2 text-xs font-semibold text-ink-3">Corners
              <input type="range" min={0} max={Math.min(s.width, s.height) / 2} value={s.rx || 0} onChange={(e) => { setProp("rx", Number(e.target.value)); setProp("ry", Number(e.target.value)); }} className="w-20 accent-blue" />
            </label>
          )}
          <IconBtn label="Shadow" active={!!s.shadow} onClick={toggleShadow}><span className="text-sm font-black [text-shadow:2px_2px_0_#9aa5bd]">S</span></IconBtn>
        </>
      )}
      {isImage && (
        <>
          <button className={`btn btn-sm shrink-0 ${knockedOut ? "btn-ink" : "btn-soft"}`} onClick={toggleKnockout}>{knockedOut ? "White removed" : "Remove white"}</button>
          <IconBtn label="Flip" onClick={() => setProp("flipX", !s.flipX)}><FlipHorizontal2 className="h-4 w-4" /></IconBtn>
          <IconBtn label="Shadow" active={!!s.shadow} onClick={toggleShadow}><span className="text-sm font-black [text-shadow:2px_2px_0_#9aa5bd]">S</span></IconBtn>
        </>
      )}
      <label className="ml-1 flex shrink-0 items-center gap-2 text-xs font-semibold text-ink-3">Opacity
        <input type="range" min={0.1} max={1} step={0.05} value={s.opacity ?? 1} onChange={(e) => setProp("opacity", Number(e.target.value))} className="w-16 accent-blue" />
      </label>
      <Sep />
      <IconBtn label="Centre horizontally" onClick={centerH}><Crosshair className="h-4 w-4" /></IconBtn>
      <IconBtn label="Bring forward" onClick={() => layer("up")}><ArrowUp className="h-4 w-4" /></IconBtn>
      <IconBtn label="Send backward" onClick={() => layer("down")}><ArrowDown className="h-4 w-4" /></IconBtn>
      <IconBtn label="Duplicate" onClick={duplicate}><Copy className="h-4 w-4" /></IconBtn>
      <IconBtn label="Delete" onClick={remove}><Trash2 className="h-4 w-4 text-bad" /></IconBtn>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg" className="hidden" onChange={(e) => onFiles(e.target.files)} />

      {/* Desktop tool rail + panel */}
      <aside className="hidden w-[84px] shrink-0 flex-col items-center gap-1 border-r border-line bg-white py-3 lg:flex">
        {tools.map((t) => (
          <button key={t.id} onClick={() => setTool(tool === t.id ? null : t.id)} className={`flex w-[70px] flex-col items-center gap-1 rounded-xl py-2.5 text-[11px] font-semibold transition ${tool === t.id ? "bg-blue-soft text-blue-deep" : "text-ink-3 hover:bg-mist hover:text-ink"}`}>
            <t.icon className="h-5 w-5" /> {t.label}
          </button>
        ))}
      </aside>
      {tool && (
        <section className="hidden w-[300px] shrink-0 overflow-y-auto border-r border-line bg-white lg:block">
          <div className="flex items-center justify-between px-4 pt-4"><div className="font-bold">{tools.find((t) => t.id === tool)?.label}</div><button onClick={() => setTool(null)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-mist" aria-label="Close panel"><X className="h-4 w-4" /></button></div>
          {panel}
        </section>
      )}

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex min-h-[52px] items-center border-b border-line bg-white">
          <div className="flex shrink-0 items-center gap-1 px-2">
            <IconBtn label="Undo" onClick={undo}><Undo2 className={`h-4 w-4 ${canUndo ? "" : "opacity-30"}`} /></IconBtn>
            <IconBtn label="Redo" onClick={redo}><Redo2 className={`h-4 w-4 ${canRedo ? "" : "opacity-30"}`} /></IconBtn>
          </div>
          <div className="min-w-0 flex-1 border-l border-line">{context || <div className="truncate px-4 text-sm text-ink-3">Tap anything on the design to change it</div>}</div>
        </div>

        <div ref={stageRef} className="relative min-h-0 flex-1 overflow-hidden bg-mist" onPointerDown={(e) => { if (e.target === stageRef.current) { cv.current?.discardActiveObject(); cv.current?.requestRenderAll(); } }}>
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: box.w, height: box.h }}>
            <div className="proof h-full w-full">
              <span className="mark tl" /><span className="mark tr" /><span className="mark bl" /><span className="mark br" />
              <div className={`h-full w-full overflow-hidden shadow-[0_20px_50px_-20px_rgba(25,25,25,.3)] ${bg ? "" : "checker"}`}>
                <canvas ref={elRef} />
              </div>
              <div className="pointer-events-none absolute inset-[4.5%] rounded-sm border border-dashed border-blue/40" aria-hidden />
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-2.5 left-3 hidden text-[11px] font-medium text-ink-3 lg:block">{product.name} · artboard {W}×{H} · dashed line = safe area</div>
        </div>

        {/* Mobile panel + tool bar */}
        {tool && (
          <div className="absolute inset-x-0 bottom-[72px] z-20 max-h-[52%] overflow-y-auto rounded-t-3xl border-t border-line bg-white shadow-[0_-16px_40px_-12px_rgba(10,27,63,.25)] lg:hidden">
            <div className="sticky top-0 flex items-center justify-between bg-white px-4 pt-3"><div className="font-bold">{tools.find((t) => t.id === tool)?.label}</div><button onClick={() => setTool(null)} className="grid h-8 w-8 place-items-center rounded-lg bg-mist" aria-label="Close panel"><X className="h-4 w-4" /></button></div>
            {panel}
          </div>
        )}
        <nav className="no-scrollbar flex h-[72px] shrink-0 items-center gap-1 overflow-x-auto border-t border-line bg-white px-2 lg:hidden">
          {tools.map((t) => (
            <button key={t.id} onClick={() => setTool(tool === t.id ? null : t.id)} className={`flex min-w-[64px] flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold ${tool === t.id ? "bg-blue-soft text-blue-deep" : "text-ink-3"}`}>
              <t.icon className="h-5 w-5" /> {t.label}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
