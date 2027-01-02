import { useAdmin } from "./adminStore";
import { SHELVES } from "./ops";
import { supabase } from "./supabase";
import { loadCatalog, useApp } from "./store";

/** A product category the owner can rename, add, move or delete. `kind` is the built-in one it started as. */
export type Category = { id: string; name: string; image_url: string | null; tone: number; kind: string | null; sort: number };
const TONES = ["bg-[#cfe0ff] text-[#0b2f86]", "bg-[#ffe59a] text-[#5c4300]", "bg-[#e6d4fb] text-[#4c1d95]", "bg-[#ffd9bd] text-[#7a3410]", "bg-[#d2f4d6] text-[#14532d]", "bg-[#ffd3dc] text-[#7d1230]"];
export const toneOf = (c?: Category) => (c ? TONES[c.tone % TONES.length] : "bg-[#e6e9f2] text-[#475069]");
export const TONE_COUNT = TONES.length;
/** Until the list has loaded, the built-in categories stand in. */
const START: Category[] = SHELVES.map((s, i) => ({ id: s.name, name: s.name, image_url: s.img, tone: 0, kind: s.name, sort: i }));
export const catList = (l: Category[] | null) => l || START;
export const useCats = () => catList(useAdmin((s) => s.cats));
/** Shows the new order at once, then saves it. Goes back to the old one and returns a message when it could not be saved. */
export async function saveCatOrder(ids: string[]) {
  const was = useAdmin.getState().cats; if (!was) return "The categories are still loading. Try again.";
  useAdmin.setState({ cats: ids.map((id, i) => ({ ...was.find((c) => c.id === id)!, sort: (i + 1) * 10 })) });
  const { data, error } = await supabase.rpc("vb_category_order", { p_ids: ids });
  if (error || data !== ids.length) { useAdmin.setState({ cats: was }); useAdmin.getState().loadProducts(); return error?.message || "The list has changed. Try again."; }
  if (useApp.getState().settings.shop_by_category) loadCatalog();
  return null;
}
/** The built-in category behind a name, for the places that group by it. */
export const kindOf = (name?: string | null) => catList(useAdmin.getState().cats).find((c) => c.name === name)?.kind || name || "";
