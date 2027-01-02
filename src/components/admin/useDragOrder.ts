"use client";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointer } from "react";

/** The nearest part of the page that scrolls, either way. */
function scroller(el: HTMLElement | null): HTMLElement | null {
  for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if ((/auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1) || (/auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1)) return e; }
  return null;
}

/**
 * Drag to reorder, for a mouse or a finger. The items stay where they are in the page and only their CSS `order` changes while dragging.
 * With `hold`, a finger has to press for a moment first, so a swipe still scrolls.
 */
export function useDragOrder(ids: string[], onDrop: (ids: string[]) => void, hold: boolean) {
  const box = useRef<HTMLElement | null>(null), [order, setOrder] = useState<string[] | null>(null), [held, setHeld] = useState("");
  const live = useRef({ ids, onDrop }), stop = useRef<(() => void) | null>(null), dragged = useRef(false), was = useRef(new Map<string, DOMRect>());
  useEffect(() => { live.current = { ids, onDrop }; });
  const items = () => [...(box.current?.querySelectorAll<HTMLElement>("[data-drag]") || [])];
  const now = order || ids;
  // neighbours slide to their new place
  useLayoutEffect(() => {
    if (!order) return;
    for (const el of items()) {
      const a = was.current.get(el.dataset.drag!), b = el.getBoundingClientRect(); if (!a || el.dataset.drag === held) continue;
      const z = b.width / el.offsetWidth || 1, x = (a.left - b.left) / z, y = (a.top - b.top) / z;
      if (Math.abs(x) + Math.abs(y) > 1) el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: 180, easing: "ease-out" });
    }
  }, [order]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stop.current?.(), []);
  // a finger that is dragging must not scroll the page as well. Listening all the time is what lets it be stopped.
  useEffect(() => { const el = box.current; if (!el) return; const h = (e: TouchEvent) => { if (dragged.current && e.cancelable) e.preventDefault(); }; el.addEventListener("touchmove", h, { passive: false }); return () => el.removeEventListener("touchmove", h); }, []);

  function down(id: string, e: RPointer) {
    if (e.button || stop.current) return;
    const item = items().find((x) => x.dataset.drag === id); if (!item) return;
    const touch = e.pointerType !== "mouse", sx = e.clientX, sy = e.clientY, area = scroller(item);
    let x = sx, y = sy, on = false, list = live.current.ids, last = 0, raf = 0, ghost: HTMLElement | null = null, gx = 0, gy = 0;
    dragged.current = false;
    const start = () => {
      on = dragged.current = true; if (touch) navigator.vibrate?.(15);
      const r = item.getBoundingClientRect(), z = r.width / item.offsetWidth || 1, copy = item.cloneNode(true) as HTMLElement;
      gx = sx - r.left; gy = sy - r.top;
      copy.style.cssText = `zoom:${z};width:${item.offsetWidth}px;height:${item.offsetHeight}px;margin:0;list-style:none`; copy.removeAttribute("data-drag");
      ghost = document.createElement("div"); ghost.setAttribute("aria-hidden", "true"); ghost.className = "drag-ghost"; ghost.append(copy);
      (document.querySelector(".admin-narrow") || document.body).append(ghost);
      document.documentElement.style.cursor = "grabbing"; window.getSelection()?.removeAllRanges();
      setHeld(id); setOrder(list); loop();
    };
    const loop = () => {
      if (!on || !ghost) return;
      ghost.style.transform = `translate(${x - gx}px, ${y - gy}px) rotate(1.5deg) scale(1.03)`;
      if (area) { const a = area.getBoundingClientRect(), edge = 56, go = (p: number, lo: number, hi: number) => (p < lo + edge ? -9 : p > hi - edge ? 9 : 0); if (area.scrollWidth > area.clientWidth + 1) area.scrollLeft += go(x, a.left, a.right); if (area.scrollHeight > area.clientHeight + 1) area.scrollTop += go(y, a.top, a.bottom); }
      // one swap at a time, and any slide still running on a slow phone is finished first, so a neighbour is never measured halfway
      if (performance.now() - last > 200) {
        items().forEach((el) => el.getAnimations().forEach((a) => a.finish()));
        const over = items().find((el) => { const r = el.getBoundingClientRect(); return el.dataset.drag !== id && x > r.left && x < r.right && y > r.top && y < r.bottom; });
        if (over) { const to = list.indexOf(over.dataset.drag!), next = list.filter((k) => k !== id); next.splice(to, 0, id); last = performance.now(); was.current = new Map(items().map((el) => [el.dataset.drag!, el.getBoundingClientRect()])); list = next; setOrder(next); }
      }
      raf = requestAnimationFrame(loop);
    };
    const wait = touch && hold ? setTimeout(start, 320) : 0;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return; x = ev.clientX; y = ev.clientY;
      if (on) return; const far = Math.hypot(x - sx, y - sy);
      if (wait ? far > 10 : far > 5) { if (wait) end(false); else start(); }
    };
    const up = (ev: PointerEvent) => { if (ev.pointerId === e.pointerId) end(ev.type === "pointerup"); };
    const esc = (ev: KeyboardEvent) => { if (ev.key === "Escape" && on) { ev.stopImmediatePropagation(); end(false); } };
    const menu = (ev: Event) => { if (touch) ev.preventDefault(); };
    const end = (keep: boolean) => {
      clearTimeout(wait); cancelAnimationFrame(raf); ghost?.remove(); document.documentElement.style.cursor = "";
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); window.removeEventListener("keydown", esc, true); window.removeEventListener("contextmenu", menu, true);
      stop.current = null; was.current.clear();
      if (on) { on = false; if (keep && list.join() !== live.current.ids.join()) live.current.onDrop(list); setHeld(""); setOrder(null); setTimeout(() => { dragged.current = false; }, 60); }
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up); window.addEventListener("keydown", esc, true); window.addEventListener("contextmenu", menu, true);
    stop.current = () => end(false);
  }
  return {
    box: (el: HTMLElement | null) => { box.current = el; }, held,
    /** For each thing that moves. */
    item: (id: string) => ({ "data-drag": id, style: { order: now.indexOf(id), ...(held === id ? { opacity: 0.35 } : {}) } }),
    /** For the part that is grabbed. A click that only ended a drag is swallowed. */
    grip: (id: string) => ({ onPointerDown: (e: RPointer) => down(id, e), onClickCapture: (e: React.MouseEvent) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); } }, onDragStart: (e: React.DragEvent) => e.preventDefault() }),
  };
}
