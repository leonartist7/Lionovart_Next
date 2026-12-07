"use client";

import { useEffect, useRef } from "react";
import { useSaveData } from "@/hooks/useSaveData";

export type MatrixTheme = "red" | "hybrid" | "blue";
export type MatrixShape = "dots" | "hexagon" | "hexagon-flat";
const palettes = {
  red: "#fffafb",
  hybrid: "#fffaf8",
  blue: "#f8fcff",
};
type Cell = { x: number; y: number; weight: number };
type Bounds = { left: number; top: number; right: number; bottom: number };
type Wave = { x: number; y: number; start: number };

export default function HeroMatrix({ theme, shape, className }: {
  theme: MatrixTheme; shape: MatrixShape; className: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const saveData = useSaveData();
  useEffect(() => {
    const canvas = ref.current;
    const hero = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !hero || !ctx) return;
    const coreInk = palettes[theme];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const hex = shape !== "dots";
    const flat = shape === "hexagon-flat";
    let rows: Cell[][] = [];
    let rowStep = 15, colStep = 15;
    let previous: Bounds | null = null;
    const buckets = new Int32Array(256);
    let next = new Int32Array(0);
    let marks = new Float64Array(0);
    let waves: Wave[] = [];
    let width = 0, height = 0, ratio = 1, frame = 0, radius = 1.55, last = 0;
    let idleTimer = 0;
    let visible = false, inside = false, strength = 0, px = 0, py = 0, tx = 0, ty = 0;
    const layer = hero.closest("[data-opening-hero]");
    const chapter = hero.closest("[data-scene-opening]");

    function allowed() {
      return visible && !document.hidden && !layer?.hasAttribute("inert") && !chapter?.hasAttribute("inert");
    }
    function paint(now: number) {
      frame = 0;
      if (!allowed()) return;
      const ease = 1 - Math.exp(-Math.min(50, now - last) / 42);
      last = now;
      px = tx;
      py = ty;
      strength += (Number(inside) - strength) * ease;
      waves = waves.filter(w => now - w.start < 1400);
      const hoverRadius = Math.min(205, width * .45);
      const hover = !reduced.matches && strength > .01;
      const ambient = !reduced.matches && !saveData;
      const phase = now % 12000 * (Math.PI * 2 / 12000);
      const rings = waves.map(wave => {
        const age = (now - wave.start) / 1000;
        const center = age * Math.max(420, width * .63);
        const outer = center + 115;
        return { ...wave, center, fade: 1 - age / 1.4, outer, innerSq: Math.max(0, center - 115) ** 2, outerSq: outer * outer };
      });

      // Idle light stays in the lower field. Interaction can expand its dirty rectangle.
      const bounds: Bounds = { left: width, top: height, right: 0, bottom: 0 };
      function include(x: number, y: number, distance: number) {
        const pad = distance + 2 * radius + 24;
        bounds.left = Math.min(bounds.left, Math.max(0, x - pad));
        bounds.top = Math.min(bounds.top, Math.max(0, y - pad));
        bounds.right = Math.max(bounds.right, Math.min(width, x + pad));
        bounds.bottom = Math.max(bounds.bottom, Math.min(height, y + pad));
      }
      if (ambient) Object.assign(bounds, { left: 0, right: width, top: height * .32 - 12, bottom: height });
      if (hover) include(px, py, hoverRadius);
      for (const ring of rings) include(ring.x, ring.y, ring.outer);
      ctx!.setTransform(1, 0, 0, 1, 0, 0);
      ctx!.globalAlpha = 1;
      if (previous) {
        const x = Math.floor(previous.left * ratio), y = Math.floor(previous.top * ratio);
        const w = Math.ceil(previous.right * ratio) - x, h = Math.ceil(previous.bottom * ratio) - y;
        if (w > 0 && h > 0) {
          ctx!.clearRect(x, y, w, h);
        }
      }
      previous = ambient || hover || rings.length ? bounds : null;
      ctx!.fillStyle = coreInk;
      buckets.fill(-1);
      let markCount = 0;
      const hoverSq = hoverRadius * hoverRadius;
      const endRow = Math.min(rows.length, Math.floor(bounds.bottom / rowStep) + 1);
      for (let row = Math.max(0, Math.floor(bounds.top / rowStep)); row < endRow; row++) {
        const cells = rows[row];
        for (let col = Math.max(0, Math.floor(bounds.left / colStep) - 1);
             col < cells.length && cells[col].x <= bounds.right; col++) {
          const cell = cells[col];
          if (cell.weight === 0) continue;
          let glow = 0, ox = 0, oy = 0;
          if (hover) {
            const dx = cell.x - px, dy = cell.y - py;
            const squared = dx * dx + dy * dy;
            if (squared < hoverSq) {
              const dist = Math.sqrt(squared);
              glow = (1 - dist / hoverRadius) ** 1.55 * strength;
              ox = dx / (dist || 1) * glow * 4.2;
              oy = dy / (dist || 1) * glow * 4.2;
            }
          }
          for (const ring of rings) {
            const dx = cell.x - ring.x, dy = cell.y - ring.y;
            const squared = dx * dx + dy * dy;
            if (squared >= ring.outerSq || squared < ring.innerSq) continue;
            const dist = Math.sqrt(squared);
            const band = Math.abs(dist - ring.center) / 115;
            const pulse = Math.cos(band * Math.PI / 2) ** 2 * ring.fade;
            glow = Math.max(glow, pulse);
            ox += dx / (dist || 1) * pulse * 5;
            oy += dy / (dist || 1) * pulse * 5;
          }
          const drift = ambient ? Math.sin(phase + cell.y * .024 + Math.abs(cell.x - width / 2) * .017) : 0;
          const shimmer = ambient ? .049 + .255 * ((drift + 1) / 2) ** 3 : 0;
          const light = Math.max(glow, shimmer) * cell.weight;
          if (light <= .012) continue;
          const alpha = Math.round(light * .82 * 255);
          if (ambient) {
            ox += drift * 1.8;
            oy += Math.cos(phase + cell.x * .018 + cell.y * .02) * 2.2;
          }
          const index = markCount++;
          marks[index * 3] = cell.x + ox;
          marks[index * 3 + 1] = cell.y + oy;
          marks[index * 3 + 2] = radius * (0.55 + cell.weight * 0.45 + light);
          next[index] = buckets[alpha];
          buckets[alpha] = index;
        }
      }
      // Combine disjoint marks of the same 8-bit opacity into one fill,
      // preserving the continuous radius, position and antialiased outline.
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
      for (let alpha = 1; alpha < buckets.length; alpha++) {
        if (buckets[alpha] < 0) continue;
        ctx!.beginPath();
        for (let i = buckets[alpha]; i >= 0; i = next[i]) {
          const x = marks[i * 3], y = marks[i * 3 + 1], r = marks[i * 3 + 2];
          if (!hex) {
            ctx!.moveTo(x + r, y);
            ctx!.arc(x, y, r, 0, Math.PI * 2);
            continue;
          }
          if (flat) {
            const dy = r * .8660254037844386;
            ctx!.moveTo(x + r, y);
            ctx!.lineTo(x + r * .5, y + dy); ctx!.lineTo(x - r * .5, y + dy);
            ctx!.lineTo(x - r, y); ctx!.lineTo(x - r * .5, y - dy);
            ctx!.lineTo(x + r * .5, y - dy);
          } else {
            const dx = r * .8660254037844386;
            ctx!.moveTo(x + dx, y + r * .5);
            ctx!.lineTo(x, y + r); ctx!.lineTo(x - dx, y + r * .5);
            ctx!.lineTo(x - dx, y - r * .5); ctx!.lineTo(x, y - r);
            ctx!.lineTo(x + dx, y - r * .5);
          }
          ctx!.closePath();
        }
        ctx!.globalAlpha = alpha / 255;
        ctx!.fill();
      }
      if (!reduced.matches && (waves.length || Math.abs(Number(inside) - strength) > .01)) wake();
      else if (ambient) idleTimer = window.setTimeout(wake, 42);
    }
    function wake() {
      window.clearTimeout(idleTimer);
      idleTimer = 0;
      if (!frame && allowed() && !reduced.matches) frame = requestAnimationFrame(paint);
    }
    function rebuild() {
      const rect = hero!.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      if (!width || !height) return;
      ratio = Math.min(devicePixelRatio || 1, 1.5, 2700 / Math.max(width, height));
      canvas!.width = Math.round(width * ratio);
      canvas!.height = Math.round(height * ratio);
      const compact = width < 720;
      const density = Math.max(1, Math.sqrt(width * height / 1450000));
      const sx = (compact ? 17 : 19) * density;
      const sy = sx * (hex ? .87 : 1);
      radius = (hex ? 2.65 : 1.95) * density;
      colStep = sx; rowStep = sy;
      rows = []; previous = null;
      const capacity = (Math.floor(width / sx) + 1) * Math.ceil(height / sy);
      next = new Int32Array(capacity);
      marks = new Float64Array(capacity * 3);
      for (let row = 0; row * sy < height; row++) {
        const cells: Cell[] = [];
        rows.push(cells);
        const y = row * sy, ny = y / height;
        const fade = Math.max(0, Math.min(1, (ny - .32) / .34, (1 - ny) / .12));
        const firstX = ((width % sx) / 2 + (hex && row % 2 ? sx / 2 : 0)) % sx;
        for (let x = firstX; x < width; x += sx) {
          const nx = Math.abs((x - width / 2) / (width / 2));
          const flank = Math.exp(-(((nx - .87) / (compact ? .17 : .24)) ** 2 + ((ny - .71) / .28) ** 2));
          const floor = Math.exp(-(((ny - .90) / .095) ** 2)) * .39;
          const weight = fade * Math.max(flank, floor);
          cells.push({ x, y, weight: weight > .065 ? weight : 0 });
        }
      }
      wake();
    }
    function move(e: PointerEvent) {
      if (e.pointerType === "touch" || reduced.matches || !allowed()) return;
      const rect = hero!.getBoundingClientRect();
      tx = e.clientX - rect.left; ty = e.clientY - rect.top;
      if (ty < height * .38 || (ty < height * .79 && Math.abs(tx - width / 2) < width * .29)) {
        leave();
        return;
      }
      if (!inside) { px = tx; py = ty; }
      inside = true; wake();
    }
    function leave() { inside = false; wake(); }
    function down(e: PointerEvent) {
      if (hero!.dataset.canvasuiRipple === "active") return;
      if (reduced.matches || !allowed() || (e.target as Element).closest("a,button,input,select,summary,details")) return;
      const rect = hero!.getBoundingClientRect();
      waves = [...waves.slice(-2), { x: e.clientX - rect.left, y: Math.max(height * .55, e.clientY - rect.top), start: performance.now() }];
      wake();
    }
    function reset() {
      cancelAnimationFrame(frame);
      window.clearTimeout(idleTimer);
      frame = idleTimer = 0;
      inside = false;
      strength = 0;
      waves = [];
      if (previous) {
        ctx!.setTransform(1, 0, 0, 1, 0, 0);
        ctx!.clearRect(0, 0, canvas!.width, canvas!.height);
        previous = null;
      }
      if (!saveData && allowed()) wake();
    }
    const size = new ResizeObserver(rebuild);
    size.observe(hero);
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; reset(); });
    visibility.observe(hero);
    const opening = new MutationObserver(reset);
    if (layer) opening.observe(layer, { attributes: true, attributeFilter: ["inert"] });
    if (chapter) opening.observe(chapter, { attributes: true, attributeFilter: ["inert"] });
    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", leave);
    hero.addEventListener("pointerdown", down, { passive: true });
    reduced.addEventListener("change", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      cancelAnimationFrame(frame); window.clearTimeout(idleTimer); size.disconnect(); visibility.disconnect(); opening.disconnect();
      hero.removeEventListener("pointermove", move); hero.removeEventListener("pointerleave", leave);
      hero.removeEventListener("pointerdown", down); reduced.removeEventListener("change", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [shape, theme, saveData]);
  return <canvas ref={ref} className={className} aria-hidden="true" data-hero-matrix data-hero-pattern={shape} />;
}
