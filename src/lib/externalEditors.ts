"use client";
// Optional pro editors that switch on when their key is saved in Admin → Settings → Integrations.
// Each one opens full-screen and hands back a PNG that lands on the VBrand canvas,
// so the 3D preview, ordering and print files keep working the same way.

export type ProEditor = "adobe" | "imgly";

export const PRO_EDITORS: { id: ProEditor; name: string; blurb: string; key: "adobe_express_client_id" | "imgly_license_key" }[] = [
  { id: "adobe", name: "Adobe Express", blurb: "Templates, stock photos, fonts and AI tools", key: "adobe_express_client_id" },
  { id: "imgly", name: "IMG.LY Studio", blurb: "Pro layout editor with layers and effects", key: "imgly_license_key" },
];

const IMGLY_VERSION = "1.85.4";

function loadScript(src: string) {
  return new Promise<void>((res, rej) => {
    if (document.querySelector(`script[data-src="${src}"]`)) return res();
    const s = document.createElement("script");
    s.src = src; s.async = true; s.dataset.src = src;
    s.onload = () => res();
    s.onerror = () => rej(new Error("Couldn't reach the editor. Check your connection."));
    document.head.appendChild(s);
  });
}

const blobToDataURL = (b: Blob) => new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(b); });

// ---------- Adobe Express Embed SDK ----------
let adobeReady: Promise<any> | null = null;
async function openAdobe(clientId: string, w: number, h: number): Promise<string | null> {
  await loadScript("https://cc-embed.adobe.com/sdk/v4/CCEverywhere.js");
  const CC = (window as any).CCEverywhere;
  if (!CC) throw new Error("Adobe Express didn't load");
  adobeReady ||= CC.initialize({ clientId, appName: "VBrand Packaging" }, {});
  const { editor } = await adobeReady;
  return new Promise((resolve) => {
    editor.create(
      { canvasSize: { width: w, height: h, unit: "px" } },
      {
        callbacks: {
          onPublish: (_intent: unknown, p: any) => resolve(p?.asset?.[0]?.data || null),
          onCancel: () => resolve(null),
          onError: (e: unknown) => { console.error("Adobe Express", e); resolve(null); },
        },
      },
      [
        { id: "save-modified-asset", label: "Use on my packaging", action: { target: "publish" }, style: { uiType: "button" } },
        { id: "download", label: "Download", action: { target: "download" }, style: { uiType: "button" } },
      ],
    );
  });
}

// ---------- IMG.LY CreativeEditor SDK ----------
async function openImgly(license: string, w: number, h: number): Promise<string | null> {
  const base = `https://cdn.img.ly/packages/imgly/cesdk-js/${IMGLY_VERSION}`;
  // Loaded straight from IMG.LY's CDN at runtime, not bundled.
  const mod: any = await (new Function("u", "return import(u)"))(`${base}/index.js`);
  const CreativeEditorSDK = mod.default || mod;

  const shell = document.createElement("div");
  shell.className = "fixed inset-0 z-[90] flex flex-col bg-white";
  shell.innerHTML = `
    <div class="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#191919] px-3">
      <b class="text-[15px] font-medium">IMG.LY Studio · design at ${w}×${h}px</b>
      <div class="flex gap-2"><button data-x="cancel" class="btn btn-line btn-sm">Cancel</button><button data-x="use" class="btn btn-primary btn-sm">Use on my packaging</button></div>
    </div>
    <div data-x="stage" class="min-h-0 flex-1"></div>`;
  document.body.appendChild(shell);
  const stage = shell.querySelector('[data-x="stage"]') as HTMLElement;

  let cesdk: any;
  const close = () => { try { cesdk?.dispose(); } catch { /* already gone */ } shell.remove(); };
  try {
    cesdk = await CreativeEditorSDK.create(stage, { license, baseURL: `${base}/assets`, callbacks: { onUpload: "local" } });
    await cesdk.addDefaultAssetSources();
    await cesdk.addDemoAssetSources({ sceneMode: "Design" });
    await cesdk.createDesignScene();
    const page = cesdk.engine.scene.getCurrentPage?.() ?? cesdk.engine.block.findByType("page")[0];
    try { cesdk.engine.block.setWidth(page, w); cesdk.engine.block.setHeight(page, h); } catch { /* keep default size */ }
  } catch (e) { close(); throw e; }

  return new Promise((resolve) => {
    (shell.querySelector('[data-x="cancel"]') as HTMLElement).onclick = () => { close(); resolve(null); };
    (shell.querySelector('[data-x="use"]') as HTMLElement).onclick = async () => {
      try {
        const page = cesdk.engine.scene.getCurrentPage?.() ?? cesdk.engine.block.findByType("page")[0];
        const blob = await cesdk.engine.block.export(page, "image/png");
        resolve(await blobToDataURL(blob));
      } catch (e) { console.error("IMG.LY export", e); resolve(null); }
      finally { close(); }
    };
  });
}

export async function openProEditor(id: ProEditor, key: string, w: number, h: number) {
  return id === "adobe" ? openAdobe(key, w, h) : openImgly(key, w, h);
}
