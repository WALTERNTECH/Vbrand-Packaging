// What the "Get My Packaging Quote" form asks, per packaging category. From the client's picture (29 Dec 2026).

export type Extra = { key: string; label: string; options?: string[]; hint?: string };
export type Category = {
  key: string; label: string; icon: string; types: string[]; materials: string[]; materialLabel?: string; materialHint: string;
  /** Up to three measurements. A label with "(optional)" may stay empty. */
  dims: string[]; dimsLabel?: string; eg: string[];
  thick?: { label: string; hint: string };
  units: string[]; extra?: Extra[];
};

const BAG = { dims: ["Width", "Length", "Gusset / Depth (optional)"], eg: ["220", "300", "100"], thick: { label: "Thickness (microns)", hint: "e.g. 30 microns" }, units: ["Pieces", "Kg"] };

export const CATEGORIES: Category[] = [
  { ...BAG, key: "confectionery", label: "Confectionery Bags", icon: "sack", types: ["Bread Bags", "Mandazi Bags", "Muffin Bags", "Cookie Bags", "Cake Bags", "Crisps & Snack Bags"], materials: ["LDPE", "HDPE", "PP", "Please advise"], materialHint: "e.g. LDPE, HDPE, PP or please advise" },
  { ...BAG, key: "freezer", label: "Freezer Bags", icon: "snow", types: ["Freezer Bags", "Vacuum Bags", "Meat & Chicken Bags", "Ice Bags"], materials: ["LDPE", "HDPE", "PP", "Please advise"], materialHint: "e.g. LDPE, HDPE, PP or please advise" },
  { key: "polysacks", label: "Woven Polysacks", icon: "polysack", types: ["Animal Feeds Bags", "Maize & Flour Bags", "Fertilizer Bags", "Sugar & Rice Bags", "Cement Bags"], materials: ["PP Woven", "Laminated PP Woven", "PP Woven with liner", "Please advise"], materialLabel: "Fabric", materialHint: "e.g. PP Woven", dims: ["Width (optional)", "Length (optional)"], eg: ["600", "1000"], thick: { label: "GSM / Denier", hint: "e.g. 70 GSM" }, units: ["Pieces"], extra: [{ key: "Capacity", label: "Capacity", options: ["5 kg", "10 kg", "25 kg", "50 kg", "70 kg", "90 kg", "Other"] }] },
  { ...BAG, key: "garbage", label: "Garbage Bags", icon: "garbage", types: ["Kitchen Garbage Bags", "Heavy Duty Garbage Bags", "Medical Waste Bags", "Garden Waste Bags"], materials: ["LDPE", "HDPE", "Recycled", "Please advise"], materialHint: "e.g. LDPE, HDPE or please advise", extra: [{ key: "Bag colour", label: "Bag colour", hint: "e.g. Black, red, yellow" }] },
  { ...BAG, key: "laminates", label: "Laminates Pouches", icon: "pouch", types: ["Coffee Pouches", "Washing Powder Pouches", "Spice & Tea Pouches", "Snack Pouches", "Stand-up Pouches", "Laminated Rolls"], materials: ["BOPP / LDPE", "PET / LDPE", "Foil laminate", "Kraft laminate", "Please advise"], materialHint: "e.g. BOPP / LDPE, foil or please advise", units: ["Pieces", "Kg", "Rolls"], extra: [{ key: "Zip lock", label: "Zip lock", options: ["No", "Yes"] }] },
  { key: "labels", label: "Labels & Stickers", icon: "roll", types: ["Product Labels", "Bottle Labels", "Barcode Labels", "Stickers", "Tamper Seals"], materials: ["Paper", "PP", "PVC", "Please advise"], materialHint: "e.g. Paper, PP, PVC or please advise", dims: ["Width", "Height"], dimsLabel: "Label Size", eg: ["50", "80"], units: ["Pieces", "Rolls"], extra: [{ key: "Format", label: "Roll or sheet format", options: ["Rolls", "Sheets"] }] },
  { key: "sleeves", label: "Shrink Sleeve Labels", icon: "bottle", types: ["Water Bottle Sleeves", "Juice Bottle Sleeves", "Jar Sleeves", "Neck Seals"], materials: ["PVC", "PETG", "Please advise"], materialHint: "e.g. PVC, PETG or please advise", dims: ["Flat Width", "Height"], eg: ["110", "150"], thick: { label: "Thickness (microns)", hint: "e.g. 40 microns" }, units: ["Pieces", "Rolls"], extra: [{ key: "Bottle size", label: "Bottle or jar size", hint: "e.g. 500 ml" }] },
  { key: "film", label: "Shrink Film Rolls", icon: "film", types: ["Plain Shrink Film", "Printed Shrink Film", "Stretch Film"], materials: ["LDPE", "POF", "PVC", "Please advise"], materialHint: "e.g. LDPE, POF or please advise", dims: ["Roll Width", "Roll Length, metres (optional)"], eg: ["400", "500"], thick: { label: "Thickness (microns)", hint: "e.g. 50 microns" }, units: ["Rolls", "Kg"] },
  { key: "boxes", label: "Die-Cut Boxes", icon: "box", types: ["Cake Boxes", "Burger Boxes", "Pizza Boxes", "Chicken & Chips Boxes", "Gift Boxes", "Product Boxes"], materials: ["White board", "Kraft board", "Corrugated board", "Please advise"], materialLabel: "Board Type", materialHint: "e.g. White board, kraft or please advise", dims: ["Length", "Width", "Height"], eg: ["200", "200", "100"], thick: { label: "Board weight (GSM)", hint: "e.g. 300 GSM" }, units: ["Pieces"], extra: [{ key: "Box style", label: "Box style", hint: "e.g. With handle, window or lid" }] },
  { key: "tags", label: "Die-Cut Tags", icon: "tag", types: ["Clothing Tags", "Price Tags", "Thank You Tags", "Bottle Neck Tags"], materials: ["Art board", "Kraft board", "PVC", "Please advise"], materialHint: "e.g. Art board, kraft or please advise", dims: ["Width", "Height"], eg: ["50", "90"], thick: { label: "Board weight (GSM)", hint: "e.g. 300 GSM" }, units: ["Pieces"], extra: [{ key: "String", label: "Hole and string", options: ["Hole only", "Hole and string", "None"] }] },
  { key: "3d", label: "3D Printing", icon: "cube", types: ["Product Prototype", "Mould or Sample", "Branded Item", "Spare Part"], materials: ["PLA", "ABS", "Resin", "Please advise"], materialHint: "e.g. PLA, ABS or please advise", dims: ["Length", "Width", "Height"], eg: ["100", "100", "50"], units: ["Pieces"] },
  { key: "other", label: "Other", icon: "dots", types: [], materials: ["LDPE", "PP", "Paper", "Please advise"], materialHint: "e.g. LDPE, PP, Paper or please advise", dims: ["Width (optional)", "Length (optional)", "Gusset / Depth (optional)"], eg: ["220", "300", "100"], thick: { label: "Thickness / Specification", hint: "e.g. 30 microns / 250 GSM / Capacity (kg)" }, units: ["Pieces", "Kg", "Rolls"] },
];

export const COLOURS = ["1 colour", "2 colours", "3 colours", "4 colours", "Full colour", "Not sure yet"];
export const FILE_TYPES: Record<string, string> = { pdf: "application/pdf", ai: "application/postscript", cdr: "application/vnd.corel-draw", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" };
export const extOf = (f: string) => f.toLowerCase().split(".").pop() || "";

export type Item = { id: number; cat: string; type: string; other: string; material: string; unit: "mm" | "cm" | "inches"; dims: string[]; thick: string; extra: Record<string, string>; qty: string; per: string; print: "Plain" | "Printed" | "Both"; colours: string; art: "ready" | "design"; files: File[] };
let seq = 0;
export const blankItem = (): Item => ({ id: ++seq, cat: "", type: "", other: "", material: "", unit: "mm", dims: ["", "", ""], thick: "", extra: {}, qty: "", per: "Pieces", print: "Printed", colours: "", art: "design", files: [] });
export const catOf = (i: Item) => CATEGORIES.find((c) => c.key === i.cat);
export const nameOf = (i: Item) => (i.type && i.type !== "Other" ? i.type : i.other.trim());

/** What is still missing in one product, by field. */
export function problems(i: Item): Record<string, string> {
  const c = catOf(i), e: Record<string, string> = {};
  if (!c) { e.cat = "Choose the packaging category"; return e; }
  if (!i.type && c.types.length) e.type = "Choose the product type";
  else if (!nameOf(i)) e.other = "Tell us what the product is";
  if (!(Number(i.qty) >= 1)) e.qty = "Enter the quantity";
  return e;
}
/** One product the way the server and the quotation want it. */
export function pack(i: Item) {
  const c = catOf(i)!, d = c.dims.map((_, k) => i.dims[k]?.trim() || ""), metres = i.cat === "film" ? d[1] : "", sized = (i.cat === "film" ? d.slice(0, 1) : d).filter(Boolean);
  const size = [sized.length ? `${sized.join(" × ")} ${i.unit}` : "", metres && `${metres} m long`].filter(Boolean).join(", "), plain = i.print === "Plain", ink = plain ? "Plain" : [i.print === "Both" ? "Plain and printed" : "Printed", i.colours && i.colours !== "Not sure yet" ? i.colours : ""].filter(Boolean).join(", ");
  const thick = i.thick.trim(), thickText = /^\d+(\.\d+)?$/.test(thick) ? `${thick} ${/GSM/.test(c.thick?.label || "") ? "GSM" : /micron/.test(c.thick?.label || "") ? "microns" : ""}`.trim() : thick;
  const extra = (c.extra || []).map((x) => [x.label, i.extra[x.key]?.trim() || ""] as [string, string]);
  const dimRow: [string, string] = [c.dimsLabel || (c.dims.length > 2 ? c.dims.map((x) => x.replace(/ \(.*/, "")).join(" × ") : "Size"), size];
  return {
    name: nameOf(i), size, quantity: Number(i.qty),
    spec: [i.material !== "Please advise" && i.material.trim(), thickText, ...(c.extra || []).filter((x) => x.key === "Capacity").map((x) => i.extra[x.key]), ink, i.per !== "Pieces" && `quantity in ${i.per.toLowerCase()}`].filter(Boolean).join(", "),
    rows: ([["Category", c.label], [c.materialLabel || "Material", i.material.trim()], dimRow, [c.thick?.label || "Thickness", thickText], ...extra, ["Quantity", `${Number(i.qty).toLocaleString("en-KE")} ${i.per.toLowerCase()}`], ["Branding", ink], ["Artwork", plain ? "" : i.art === "ready" ? "Has ready artwork" : "Needs professional design"], ["Files", i.files.map((f) => f.name).join(", ").slice(0, 190)]] as [string, string][]).filter(([, v]) => v),
  };
}
