// Packaging templates + building blocks for the Fabric editor (client only).
import { Circle, Ellipse, Group, Line, Polygon, Rect, Textbox, type FabricObject } from "fabric";
import type { Mockup } from "./types";

export const FONT = "Archivo Variable";

export type Brand = { name: string; product: string; weight: string; phone?: string | null };

export type TemplateDef = {
  id: string;
  name: string;
  mockups: Mockup[];
  bg: string | null; // null = clear film / transparent
  build: (W: number, H: number, b: Brand) => FabricObject[];
};

const T = (text: string, o: Record<string, unknown>) =>
  new Textbox(text, { fontFamily: FONT, fontWeight: 800, fill: "#ffffff", textAlign: "center", originX: "center", originY: "center", lineHeight: 1.05, ...o });

const R = (o: Record<string, unknown>) => new Rect({ originX: "center", originY: "center", strokeWidth: 0, ...o });

export function starPoints(n: number, outer: number, inner: number) {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / n) * i - Math.PI / 2;
    pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }
  return pts;
}

/** Stylised wheat ear built from grains along a stem. */
export function wheat(x: number, y: number, s: number, color: string, flip = false, angle = 0) {
  const parts: FabricObject[] = [new Line([0, 0, 0, 220 * s], { stroke: color, strokeWidth: 5 * s, originX: "center", originY: "top", left: 0, top: -20 * s })];
  for (let i = 0; i < 6; i++) {
    const gy = i * 26 * s;
    parts.push(new Ellipse({ rx: 9 * s, ry: 20 * s, fill: color, left: -12 * s, top: gy, angle: -28, originX: "center", originY: "center" }));
    parts.push(new Ellipse({ rx: 9 * s, ry: 20 * s, fill: color, left: 12 * s, top: gy, angle: 28, originX: "center", originY: "center" }));
  }
  parts.push(new Ellipse({ rx: 8 * s, ry: 19 * s, fill: color, left: 0, top: -26 * s, originX: "center", originY: "center" }));
  return new Group(parts, { left: x, top: y, angle: angle + (flip ? 20 : -20), flipX: flip, originX: "center", originY: "center" });
}

export function weightFromSize(size?: string | null) {
  const m = size?.match(/(\d+(?:\.\d+)?)\s*(kg|g)\b/i);
  return m ? `${m[1]}${m[2].toLowerCase()}` : "400g";
}

export function defaultBrand(mockup: Mockup, business?: string | null, size?: string | null): Brand {
  const product = mockup === "pouch" ? "Roasted Peanuts" : mockup === "label" ? "Pure Honey" : mockup === "roll" ? "Fresh & Crunchy" : "Premium White Bread";
  return { name: business?.trim() || "Your Bakery", product, weight: weightFromSize(size) };
}

// ---------- Templates ----------
export const TEMPLATES: TemplateDef[] = [
  {
    id: "bakery-classic", name: "Bakery classic", mockups: ["bag"], bg: null,
    build: (W, H, b) => [
      R({ width: W, height: H * 0.13, fill: "#c8102e", left: W / 2, top: H * 0.065 }),
      T(b.name, { left: W / 2, top: H * 0.066, width: W * 0.9, fontSize: W * 0.1, fontWeight: 900 }),
      new Ellipse({ rx: W * 0.37, ry: H * 0.115, fill: "#f5b700", left: W / 2, top: H * 0.33, originX: "center", originY: "center" }),
      T(b.product, { left: W / 2, top: H * 0.33, width: W * 0.58, fontSize: W * 0.085, fill: "#c8102e", fontStyle: "italic" }),
      wheat(W * 0.1, H * 0.33, W / 900, "#f5b700", false),
      wheat(W * 0.9, H * 0.33, W / 900, "#f5b700", true),
      new Circle({ radius: W * 0.085, fill: "#c8102e", stroke: "#ffffff", strokeWidth: 6, left: W * 0.79, top: H * 0.45, originX: "center", originY: "center" }),
      T(b.weight, { left: W * 0.79, top: H * 0.45, width: W * 0.16, fontSize: W * 0.048 }),
      R({ width: W, height: H * 0.22, fill: "#c8102e", left: W / 2, top: H * 0.89 }),
      T("Fresh from our oven, every morning", { left: W / 2, top: H * 0.82, width: W * 0.86, fontSize: W * 0.045, fontWeight: 700 }),
      T("Ingredients: wheat flour, water, sugar, yeast, vegetable fat, salt, improvers.\nStore in a cool dry place.", { left: W / 2, top: H * 0.92, width: W * 0.84, fontSize: W * 0.028, fontWeight: 500, lineHeight: 1.3 }),
    ],
  },
  {
    id: "royal-stripe", name: "Royal stripe", mockups: ["bag"], bg: "#ffffff",
    build: (W, H, b) => [
      T(b.name, { left: W / 2, top: H * 0.15, width: W * 0.9, fontSize: W * 0.12, fill: "#1440c8", fontWeight: 900 }),
      T("Baked fresh daily", { left: W / 2, top: H * 0.235, width: W * 0.8, fontSize: W * 0.04, fill: "#0a1b3f", fontWeight: 600 }),
      R({ width: W * 1.7, height: H * 0.17, fill: "#1440c8", left: W / 2, top: H * 0.52, angle: -12 }),
      R({ width: W * 1.7, height: H * 0.035, fill: "#f5b700", left: W / 2, top: H * 0.64, angle: -12 }),
      T(b.product, { left: W / 2, top: H * 0.52, width: W * 0.9, fontSize: W * 0.075, angle: -12 }),
      new Circle({ radius: W * 0.1, fill: "#f5b700", left: W * 0.76, top: H * 0.34, originX: "center", originY: "center" }),
      T(b.weight, { left: W * 0.76, top: H * 0.34, width: W * 0.18, fontSize: W * 0.055, fill: "#0a1b3f" }),
      T("Ingredients: wheat flour, water, sugar, yeast, vegetable fat, salt, improvers.", { left: W / 2, top: H * 0.86, width: W * 0.8, fontSize: W * 0.028, fill: "#3c4a68", fontWeight: 500, lineHeight: 1.3 }),
      T("To avoid danger of suffocation keep this wrapper away from children", { left: W / 2, top: H * 0.93, width: W * 0.8, fontSize: W * 0.024, fill: "#3c4a68", fontWeight: 600, lineHeight: 1.3 }),
    ],
  },
  {
    id: "window-frame", name: "Clear window", mockups: ["bag", "pouch"], bg: null,
    build: (W, H, b) => [
      R({ width: W * 0.14, height: H, fill: "#0a1b3f", left: W * 0.07, top: H / 2 }),
      R({ width: W * 0.14, height: H, fill: "#0a1b3f", left: W * 0.93, top: H / 2 }),
      R({ width: W, height: H * 0.2, fill: "#0a1b3f", left: W / 2, top: H * 0.1 }),
      R({ width: W, height: H * 0.24, fill: "#0a1b3f", left: W / 2, top: H * 0.88 }),
      R({ width: W * 0.72, height: H * 0.008, fill: "#f5b700", left: W / 2, top: H * 0.205 }),
      T(b.name, { left: W / 2, top: H * 0.1, width: W * 0.8, fontSize: W * 0.1, fill: "#f5b700", fontWeight: 900 }),
      T(b.product, { left: W / 2, top: H * 0.82, width: W * 0.8, fontSize: W * 0.065 }),
      T(`${b.weight} · Freshness you can see`, { left: W / 2, top: H * 0.9, width: W * 0.8, fontSize: W * 0.035, fill: "#c9d6ff", fontWeight: 600 }),
    ],
  },
  {
    id: "kraft-label", name: "Kraft label", mockups: ["pouch"], bg: "#c39a6b",
    build: (W, H, b) => [
      R({ width: W * 0.74, height: H * 0.44, rx: 28, ry: 28, fill: "#f8f1e4", stroke: "#5b3a1e", strokeWidth: 4, left: W / 2, top: H * 0.52 }),
      T(b.name, { left: W / 2, top: H * 0.41, width: W * 0.64, fontSize: W * 0.085, fill: "#5b3a1e", fontFamily: "Playfair Display", fontWeight: 900 }),
      R({ width: W * 0.34, height: 4, fill: "#5b3a1e", left: W / 2, top: H * 0.49 }),
      T(b.product, { left: W / 2, top: H * 0.56, width: W * 0.64, fontSize: W * 0.055, fill: "#5b3a1e", fontWeight: 700 }),
      T(`Net weight ${b.weight}`, { left: W / 2, top: H * 0.66, width: W * 0.6, fontSize: W * 0.034, fill: "#5b3a1e", fontWeight: 500 }),
      T("Resealable pack", { left: W / 2, top: H * 0.9, width: W * 0.6, fontSize: W * 0.03, fill: "#5b3a1e", fontWeight: 600 }),
    ],
  },
  {
    id: "matte-gold", name: "Matte & gold", mockups: ["pouch", "label"], bg: "#151515",
    build: (W, H, b) => [
      R({ width: W - 80, height: H - 80, fill: "", stroke: "#d4a843", strokeWidth: 3, left: W / 2, top: H / 2 }),
      new Circle({ radius: W * 0.08, fill: "", stroke: "#d4a843", strokeWidth: 3, left: W / 2, top: H * 0.3, originX: "center", originY: "center" }),
      T(b.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(), { left: W / 2, top: H * 0.3, width: W * 0.15, fontSize: W * 0.06, fill: "#d4a843" }),
      T(b.name, { left: W / 2, top: H * 0.46, width: W * 0.8, fontSize: W * 0.095, fill: "#d4a843", fontWeight: 900 }),
      T(b.product, { left: W / 2, top: H * 0.55, width: W * 0.75, fontSize: W * 0.045, fill: "#e9e2cf", fontWeight: 500 }),
      T(b.weight, { left: W / 2, top: H * 0.84, width: W * 0.5, fontSize: W * 0.04, fill: "#d4a843", fontWeight: 700 }),
    ],
  },
  {
    id: "fresh-green", name: "Fresh window", mockups: ["pouch"], bg: null,
    build: (W, H, b) => [
      R({ width: W, height: H * 0.44, fill: "#ffffff", left: W / 2, top: H * 0.22 }),
      R({ width: W, height: H * 0.2, fill: "#ffffff", left: W / 2, top: H * 0.9 }),
      R({ width: W * 0.86, height: H * 0.34, rx: 22, ry: 22, fill: "", stroke: "#2e7d32", strokeWidth: 5, strokeDashArray: [18, 12], left: W / 2, top: H * 0.62 }),
      T(b.name, { left: W / 2, top: H * 0.16, width: W * 0.84, fontSize: W * 0.1, fill: "#2e7d32", fontWeight: 900 }),
      T(b.product, { left: W / 2, top: H * 0.31, width: W * 0.8, fontSize: W * 0.055, fill: "#33691e", fontWeight: 700 }),
      T(`${b.weight} · 100% natural`, { left: W / 2, top: H * 0.9, width: W * 0.8, fontSize: W * 0.038, fill: "#2e7d32", fontWeight: 600 }),
    ],
  },
  {
    id: "round-seal", name: "Round seal", mockups: ["label"], bg: "#ffffff",
    build: (W, H, b) => {
      const r = Math.min(W, H) * 0.42;
      return [
        new Circle({ radius: r, fill: "#1440c8", left: W / 2, top: H / 2, originX: "center", originY: "center" }),
        new Circle({ radius: r * 0.9, fill: "", stroke: "#f5b700", strokeWidth: 6, left: W / 2, top: H / 2, originX: "center", originY: "center" }),
        T(b.name, { left: W / 2, top: H / 2 - r * 0.22, width: r * 1.4, fontSize: r * 0.22, fontWeight: 900 }),
        T(b.product, { left: W / 2, top: H / 2 + r * 0.12, width: r * 1.4, fontSize: r * 0.13, fill: "#f5b700", fontWeight: 700 }),
        T(b.weight, { left: W / 2, top: H / 2 + r * 0.42, width: r, fontSize: r * 0.1, fontWeight: 600 }),
      ];
    },
  },
  {
    id: "info-label", name: "Info label", mockups: ["label", "bag"], bg: "#fff8e7",
    build: (W, H, b) => [
      R({ width: W, height: H * 0.26, fill: "#f26b1d", left: W / 2, top: H * 0.13 }),
      T(b.name, { left: W / 2, top: H * 0.13, width: W * 0.86, fontSize: W * 0.1, fontWeight: 900 }),
      T(b.product, { left: W / 2, top: H * 0.38, width: W * 0.84, fontSize: W * 0.07, fill: "#0a1b3f" }),
      T(`Net weight ${b.weight}`, { left: W / 2, top: H * 0.47, width: W * 0.6, fontSize: W * 0.04, fill: "#f26b1d", fontWeight: 700 }),
      R({ width: W * 0.84, height: H * 0.3, rx: 16, ry: 16, fill: "#ffffff", stroke: "#f2d9b8", strokeWidth: 3, left: W / 2, top: H * 0.72 }),
      T("Ingredients: list them here.\nManufactured by: your business, P.O. Box, town.\nTel: 07xx xxx xxx", { left: W / 2, top: H * 0.72, width: W * 0.76, fontSize: W * 0.032, fill: "#3c4a68", fontWeight: 500, lineHeight: 1.4 }),
    ],
  },
  {
    id: "roll-repeat", name: "Repeat pattern", mockups: ["roll"], bg: "#ffffff",
    build: (W, H, b) => {
      const out: FabricObject[] = [];
      const cols = 3, rows = 2, tw = W / cols, th = H / rows;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const blue = (r + c) % 2 === 0;
        out.push(R({ width: tw - 24, height: th - 24, rx: 18, ry: 18, fill: blue ? "#1440c8" : "#f5b700", left: tw * c + tw / 2, top: th * r + th / 2 }));
        out.push(T(b.name, { left: tw * c + tw / 2, top: th * r + th / 2 - th * 0.08, width: tw * 0.85, fontSize: th * 0.16, fill: blue ? "#ffffff" : "#0a1b3f", fontWeight: 900 }));
        out.push(T(b.product, { left: tw * c + tw / 2, top: th * r + th / 2 + th * 0.14, width: tw * 0.8, fontSize: th * 0.08, fill: blue ? "#f5b700" : "#1440c8", fontWeight: 700 }));
      }
      return out;
    },
  },
];

/** Templates made primarily for this packaging type come first, so the default suits the product. */
export const templatesFor = (m: Mockup) =>
  TEMPLATES.filter((t) => t.mockups.includes(m)).sort((a, b) => Number(b.mockups[0] === m) - Number(a.mockups[0] === m));

// ---------- Packaging building blocks ----------
export type BlockId = "weight" | "ingredients" | "maker" | "batch" | "safety" | "recycle" | "storage" | "halal" | "burst";
export const BLOCKS: { id: BlockId; name: string; hint: string }[] = [
  { id: "weight", name: "Weight badge", hint: "e.g. 400g" },
  { id: "ingredients", name: "Ingredients", hint: "Ingredient list" },
  { id: "maker", name: "Manufacturer", hint: "Name, address, phone" },
  { id: "batch", name: "Batch & expiry", hint: "Filled at packing" },
  { id: "safety", name: "Child safety warning", hint: "Required on bread bags" },
  { id: "recycle", name: "Recycling code", hint: "LDPE 4" },
  { id: "storage", name: "Storage note", hint: "Cool dry place" },
  { id: "burst", name: "Offer burst", hint: "New! / Offer" },
];

export function buildBlock(id: BlockId, W: number, H: number, b: Brand): FabricObject {
  const cx = W / 2, cy = H / 2, u = W / 900;
  switch (id) {
    case "weight":
      return new Group([
        new Circle({ radius: 70 * u, fill: "#c8102e", stroke: "#ffffff", strokeWidth: 6 * u, originX: "center", originY: "center" }),
        T(b.weight, { width: 120 * u, fontSize: 42 * u }),
      ], { left: cx, top: cy, originX: "center", originY: "center" });
    case "ingredients":
      return T("Ingredients: wheat flour, water, sugar, yeast, vegetable fat, salt, improvers, calcium propionate.", { left: cx, top: cy, width: W * 0.8, fontSize: 28 * u, fill: "#0a1b3f", fontWeight: 500, lineHeight: 1.35 });
    case "maker":
      return T(`Manufactured by ${b.name}\nP.O. Box 000-00000, Town\nTel: ${b.phone || "07xx xxx xxx"}`, { left: cx, top: cy, width: W * 0.75, fontSize: 28 * u, fill: "#0a1b3f", fontWeight: 600, lineHeight: 1.35 });
    case "batch":
      return new Group([
        R({ width: 420 * u, height: 150 * u, fill: "#ffffff", stroke: "#0a1b3f", strokeWidth: 3 * u, rx: 10 * u, ry: 10 * u }),
        T("Batch no: ________\nMfg date: ________\nBest before: ________", { width: 380 * u, fontSize: 26 * u, fill: "#0a1b3f", fontWeight: 600, textAlign: "left", lineHeight: 1.45 }),
      ], { left: cx, top: cy, originX: "center", originY: "center" });
    case "safety":
      return T("To avoid danger of suffocation keep this wrapper away from babies and children.", { left: cx, top: cy, width: W * 0.78, fontSize: 24 * u, fill: "#0a1b3f", fontWeight: 600, lineHeight: 1.3 });
    case "recycle": {
      const s = 70 * u;
      return new Group([
        new Polygon([{ x: 0, y: -s }, { x: s * 0.92, y: s * 0.62 }, { x: -s * 0.92, y: s * 0.62 }], { fill: "", stroke: "#0a1b3f", strokeWidth: 7 * u, strokeLineJoin: "round", originX: "center", originY: "center" }),
        T("4", { width: 60 * u, fontSize: 46 * u, fill: "#0a1b3f", top: 10 * u }),
        T("LDPE", { width: 160 * u, fontSize: 30 * u, fill: "#0a1b3f", top: s + 26 * u }),
      ], { left: cx, top: cy, originX: "center", originY: "center" });
    }
    case "storage":
      return T("Store in a cool dry place. Keep away from direct sunlight.", { left: cx, top: cy, width: W * 0.7, fontSize: 26 * u, fill: "#0a1b3f", fontWeight: 600 });
    case "halal":
    case "burst":
    default:
      return new Group([
        new Polygon(starPoints(14, 105 * u, 84 * u), { fill: "#f5b700", originX: "center", originY: "center" }),
        T("New!", { width: 150 * u, fontSize: 46 * u, fill: "#0a1b3f", fontWeight: 900, angle: -10 }),
      ], { left: cx, top: cy, originX: "center", originY: "center" });
  }
}
