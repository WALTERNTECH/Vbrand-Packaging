import { supabase } from "./supabase";

/** Puts a picture in the public asset bucket and returns its address. */
export async function uploadAsset(file: File) {
  const path = `products/${Date.now()}-${file.name.replace(/[^\w.]+/g, "")}`;
  const { error } = await supabase.storage.from("vb-assets").upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw error;
  return supabase.storage.from("vb-assets").getPublicUrl(path).data.publicUrl;
}

/** Makes a photo small enough to send, as a JPEG. Redrawing it also drops the place and phone details cameras save. */
export async function shrinkPhoto(file: File, most = 1600): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`${file.name} can't be opened. Use a JPG or PNG picture.`)); i.src = url; });
    const k = Math.min(1, most / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("This picture can't be used"))), "image/jpeg", 0.84));
  } finally { URL.revokeObjectURL(url); }
}
/** Staff only: a finished picture for the website. */
export async function publishPhoto(folder: "effects" | "reviews" | "categories", pic: Blob) {
  const path = `${folder}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from("vb-assets").upload(path, pic, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw error;
  return supabase.storage.from("vb-assets").getPublicUrl(path).data.publicUrl;
}
/** Takes website pictures away again, once nothing shows them. */
export const dropPhotos = (urls: string[]) => { const paths = urls.map((u) => u.split("/vb-assets/")[1]).filter((p) => /^(effects|reviews)\//.test(p || "")); return paths.length ? supabase.storage.from("vb-assets").remove(paths) : null; };
