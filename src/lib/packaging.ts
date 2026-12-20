// A plain-language guide to the bag types and materials packaging brands use.
// `slug` links each type to the closest product in the catalogue.

export type BagType = { name: string; img: string; slug: string; use: string; points: string[] };
export type Material = { name: string; feel: string; best: string; swatch: string };

export const BAG_TYPES: BagType[] = [
  { name: "Flat bread bag", img: "/media/img/breadbag-loaf.webp", slug: "printed-bread-bags", use: "Loaves, buns, mandazi", points: ["Clear LDPE or PP", "Up to 6 colours", "Open top or tie"] },
  { name: "Stand-up pouch", img: "/media/img/pouch-kraft.webp", slug: "kraft-stand-up-pouches", use: "Nuts, flour, tea, spices", points: ["Stands on the shelf", "Bottom gusset", "Zip optional"] },
  { name: "Ziplock pouch", img: "/media/img/ziplock-range.webp", slug: "kraft-stand-up-pouches", use: "Snacks you reseal", points: ["Press-to-close zip", "Tear notch", "Hang hole"] },
  { name: "Window pouch", img: "/media/img/pouch-white-window.webp", slug: "kraft-stand-up-pouches", use: "Show what's inside", points: ["Clear window", "Kraft or white", "Any window shape"] },
  { name: "Foil barrier pouch", img: "/media/img/pouch-gold.webp", slug: "foil-ziplock-pouches", use: "Coffee, cereals, long shelf life", points: ["Blocks light & air", "Gold, silver, matte", "Heat-sealed"] },
  { name: "Printed food bag", img: "/media/img/clearbag-printed.webp", slug: "printed-food-bags", use: "Crisps, sugar, potatoes", points: ["Clear branded film", "Bulk packing", "Low unit cost"] },
  { name: "Labels & stickers", img: "/media/img/labels-collage.webp", slug: "custom-labels", use: "Jars, tubs, bottles, bags", points: ["Die-cut any shape", "Gloss or matte", "On rolls or sheets"] },
  { name: "Roll film", img: "/media/img/printed-rolls.webp", slug: "printed-roll-film", use: "Automatic packing machines", points: ["Sold by the kg", "Registered eye-marks", "Any width"] },
];

export const MATERIALS: Material[] = [
  { name: "LDPE", feel: "Soft, clear and flexible", best: "Bread and everyday bags", swatch: "linear-gradient(135deg,#eef4fb,#ffffff 60%,#dfe9f5)" },
  { name: "PP crystal", feel: "Glass-clear, crisp", best: "Show-off bakery and sweets", swatch: "linear-gradient(135deg,#ffffff,#e9f6ff 50%,#ffffff)" },
  { name: "Kraft paper", feel: "Natural, earthy, matte", best: "Organic, coffee, tea", swatch: "linear-gradient(135deg,#c9a173,#b98c5c)" },
  { name: "White kraft", feel: "Clean and premium", best: "Bright modern brands", swatch: "linear-gradient(135deg,#faf7f1,#ece5d8)" },
  { name: "Metallised foil", feel: "Silver or gold shine", best: "Long shelf life", swatch: "linear-gradient(135deg,#e7e9ee,#b9bec8 45%,#f4f5f8 60%,#a9afba)" },
  { name: "Matte black", feel: "Soft-touch, luxury", best: "Premium & gift lines", swatch: "linear-gradient(135deg,#2a2a2a,#111)" },
  { name: "Gloss paper", feel: "Vivid, shiny print", best: "Labels and stickers", swatch: "linear-gradient(135deg,#fff,#f3ecff 55%,#fff)" },
];
