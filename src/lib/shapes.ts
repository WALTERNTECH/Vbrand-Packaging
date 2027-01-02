import { useAdmin } from "./adminStore";
import type { Mockup } from "./types";

/** A 3D preview shape the owner can name, add or delete. `look` is the model that is drawn. */
export type Shape = { id: string; name: string; look: Mockup; sort: number };
export const LOOKS: { v: Mockup; l: string }[] = [{ v: "bag", l: "Bag (bread / food)" }, { v: "pouch", l: "Stand-up pouch" }, { v: "label", l: "Label on jar" }, { v: "roll", l: "Roll film" }, { v: "box", l: "Box" }, { v: "tag", l: "Tag" }, { v: "bottle", l: "Bottle sleeve" }, { v: "sack", l: "Sack" }];
/** Until the list has loaded, the built-in shapes stand in. */
const START: Shape[] = LOOKS.map((x, i) => ({ id: x.v, name: x.l, look: x.v, sort: i }));
export const useShapes = () => useAdmin((s) => s.shapes) || START;
