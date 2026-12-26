/* Where deliveries go: which region a place is in, and a sensible order to visit them. */
export const REGIONS = ["Nairobi", "Kiambu", "Machakos", "Kajiado", "Other Counties"] as const;
export type Region = (typeof REGIONS)[number];

// Rough centres of places VBrand delivers to: [name, region, latitude, longitude].
const PLACES: [string, Region, number, number][] = [
  ["mombasa road", "Nairobi", -1.32, 36.86], ["ngong road", "Nairobi", -1.3, 36.78], ["thika road", "Nairobi", -1.23, 36.88], ["industrial area", "Nairobi", -1.31, 36.85], ["westlands", "Nairobi", -1.265, 36.805], ["karen", "Nairobi", -1.32, 36.71], ["runda", "Nairobi", -1.215, 36.82], ["kilimani", "Nairobi", -1.29, 36.785], ["embakasi", "Nairobi", -1.32, 36.9], ["kasarani", "Nairobi", -1.22, 36.9], ["langata", "Nairobi", -1.36, 36.74], ["eastleigh", "Nairobi", -1.27, 36.85], ["donholm", "Nairobi", -1.295, 36.89], ["ruaraka", "Nairobi", -1.24, 36.88], ["kawangware", "Nairobi", -1.285, 36.75], ["gikomba", "Nairobi", -1.285, 36.84], ["utawala", "Nairobi", -1.29, 36.97],
  ["thika", "Kiambu", -1.033, 37.069], ["ruiru", "Kiambu", -1.146, 36.956], ["juja", "Kiambu", -1.1, 37.01], ["limuru", "Kiambu", -1.107, 36.643], ["kikuyu", "Kiambu", -1.246, 36.663], ["ruaka", "Kiambu", -1.206, 36.776], ["githunguri", "Kiambu", -1.058, 36.777], ["gatundu", "Kiambu", -1.013, 36.905],
  ["athi river", "Machakos", -1.456, 36.978], ["mavoko", "Machakos", -1.456, 36.978], ["syokimau", "Machakos", -1.37, 36.93], ["mlolongo", "Machakos", -1.396, 36.942], ["kangundo", "Machakos", -1.303, 37.348], ["tala", "Machakos", -1.268, 37.32], ["matuu", "Machakos", -1.148, 37.538],
  ["kitengela", "Kajiado", -1.474, 36.961], ["rongai", "Kajiado", -1.396, 36.745], ["ngong", "Kajiado", -1.353, 36.669], ["kiserian", "Kajiado", -1.43, 36.68], ["namanga", "Kajiado", -2.545, 36.79], ["loitoktok", "Kajiado", -2.93, 37.51],
  ["mombasa", "Other Counties", -4.043, 39.668], ["kisumu", "Other Counties", -0.092, 34.768], ["nakuru", "Other Counties", -0.303, 36.08], ["naivasha", "Other Counties", -0.717, 36.431], ["eldoret", "Other Counties", 0.514, 35.27], ["nyeri", "Other Counties", -0.42, 36.948], ["meru", "Other Counties", 0.047, 37.649], ["embu", "Other Counties", -0.531, 37.45], ["murang'a", "Other Counties", -0.721, 37.152], ["muranga", "Other Counties", -0.721, 37.152], ["nanyuki", "Other Counties", 0.017, 37.073], ["kericho", "Other Counties", -0.368, 35.284], ["kisii", "Other Counties", -0.682, 34.767], ["kitale", "Other Counties", 1.019, 35.002], ["malindi", "Other Counties", -3.219, 40.117], ["garissa", "Other Counties", -0.453, 39.646], ["kitui", "Other Counties", -1.367, 38.011], ["narok", "Other Counties", -1.08, 35.86], ["voi", "Other Counties", -3.396, 38.556], ["kakamega", "Other Counties", 0.284, 34.752], ["bungoma", "Other Counties", 0.563, 34.56], ["nyahururu", "Other Counties", 0.038, 36.363], ["kerugoya", "Other Counties", -0.499, 37.281],
];
const COUNTIES: [string, Region, number, number][] = [["nairobi", "Nairobi", -1.286, 36.817], ["kiambu", "Kiambu", -1.171, 36.835], ["machakos", "Machakos", -1.517, 37.263], ["kajiado", "Kajiado", -1.852, 36.777]];
const has = (text: string, name: string) => new RegExp(`(^|[^a-z])${name}($|[^a-z])`).test(text);

export function regionOf(place?: string | null): Region {
  const t = (place || "").toLowerCase();
  // "Thika, Kiambu": the county, written last, decides.
  const county = COUNTIES.filter((c) => has(t, c[0])).sort((a, b) => t.lastIndexOf(b[0]) - t.lastIndexOf(a[0]))[0];
  return county?.[1] || PLACES.find((p) => has(t, p[0]))?.[1] || "Other Counties";
}
const spot = (place?: string | null) => { const t = (place || "").toLowerCase(), p = PLACES.find((x) => has(t, x[0])) || COUNTIES.find((x) => has(t, x[0])); return p ? [p[2], p[3]] : null; };

/** Nearest stop first, starting from Nairobi. Places we can't put on the map go last. */
export function bestOrder<T>(stops: T[], place: (s: T) => string | null | undefined): T[] {
  const left = stops.map((s) => ({ s, at: spot(place(s)) })), known = left.filter((x) => x.at), out: T[] = [];
  let here = [-1.286, 36.817];
  while (known.length) {
    const d = (a: number[]) => (a[0] - here[0]) ** 2 + (a[1] - here[1]) ** 2;
    known.sort((a, b) => d(a.at!) - d(b.at!)); const n = known.shift()!; here = n.at!; out.push(n.s);
  }
  return [...out, ...left.filter((x) => !x.at).map((x) => x.s)];
}
const kenya = (p: string) => (/kenya/i.test(p) ? p : `${p}, Kenya`);
export const mapLink = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(kenya(place))}`;
/** Google Maps takes up to ten stops in one link. */
export const routeLink = (places: string[]) => `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(kenya(places[places.length - 1]))}${places.length > 1 ? `&waypoints=${places.slice(0, -1).map((p) => encodeURIComponent(kenya(p))).join("%7C")}` : ""}`;
