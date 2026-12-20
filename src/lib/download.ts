"use client";

function save(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

const safe = (s: string) => s.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "vbrand-design";

export async function downloadPNG(url: string, name: string) {
  const blob = await (await fetch(url)).blob();
  save(blob, `${safe(name)}.png`);
}

/** Print-ready PDF: page sized so the artwork sits at 300 dpi. */
export async function downloadPDF(url: string, name: string) {
  const { jsPDF } = await import("jspdf");
  const blob = await (await fetch(url)).blob();
  const dataUrl = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(blob); });
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
  const w = img.naturalWidth * 0.24, h = img.naturalHeight * 0.24; // px at 300dpi → pt
  const pdf = new jsPDF({ orientation: w > h ? "landscape" : "portrait", unit: "pt", format: [w, h], compress: true });
  pdf.addImage(dataUrl, "PNG", 0, 0, w, h, undefined, "FAST");
  pdf.setProperties({ title: name, creator: "V Brand Packaging" });
  pdf.save(`${safe(name)}.pdf`);
}
