import { supabase } from "./supabase";

/** Puts a picture in the public asset bucket and returns its address. */
export async function uploadAsset(file: File) {
  const path = `products/${Date.now()}-${file.name.replace(/[^\w.]+/g, "")}`;
  const { error } = await supabase.storage.from("vb-assets").upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw error;
  return supabase.storage.from("vb-assets").getPublicUrl(path).data.publicUrl;
}
