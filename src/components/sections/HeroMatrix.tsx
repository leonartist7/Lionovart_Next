"use client";

import { useEffect, useRef } from "react";

export type MatrixTheme = "red" | "hybrid" | "blue";
export type MatrixShape = "dots" | "hexagon";
const palettes = {
  red: [[255, 225, 230], [238, 42, 72], [255, 250, 251]],
  hybrid: [[255, 228, 220], [242, 82, 52], [255, 250, 248]],
  blue: [[220, 238, 255], [54, 146, 255], [248, 252, 255]],
};
type Cell = { x: number; y: number; visible: boolean };
type Bounds = { left: number; top: number; right: number; bottom: number };
type Wave = { x: number; y: number; start: number };

export default function HeroMatrix({ theme, shape, className }: {
  theme: MatrixTheme; shape: MatrixShape; className: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const hero = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !hero || !ctx) return;
    const plate = baseRef.current;
    if (!plate) return;
    const ink = plate.getContext("2d");
    if (!ink) return;
    const [ambient, bowl, core] = palettes[theme];
    const coreInk = `rgb(${core.join(",")})`;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const hex = shape === "hexagon";
    const dot = new Path2D();
    if (hex) {
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3 + Math.PI / 6;
        if (k === 0) dot.moveTo(Math.cos(a), Math.sin(a));
        else dot.lineTo(Math.cos(a), Math.sin(a));
      }
      dot.closePath();
    } else dot.arc(0, 0, 1, 0, Math.PI * 2);
    let rows: Cell[][] = [];
    let rowStep = 15, colStep = 15;
    let previous: Bounds | null = null;
    const buckets = new Int32Array(256);
    let next = new Int32Array(0);
    let marks = new Float64Array(0);
    let waves: Wave[] = [];
    let width = 0, height = 0, ratio = 1, frame = 0, radius = 1.55, last = 0;
    let visible = true, inside = false, strength = 0, px = 0, py = 0, tx = 0, ty = 0;
    const layer = hero.closest("[data-opening-hero]");
    const content = hero.querySelector(".lion-content");

    function stamp(context: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
      context.setTransform(ratio * r, 0, 0, ratio * r, ratio * x, ratio * y);
      context.fillStyle = color;
      context.globalAlpha = Math.min(1, alpha);
      context.fill(dot);
    }
    function allowed() {
      return visible && !document.hidden && !layer?.hasAttribute("inert");
    }
    function paint(now: number) {
      frame = 0;
      if (!allowed()) return;
      const ease = 1 - Math.exp(-Math.min(50, now - last) / 78);
      last = now;
      px += (tx - px) * ease;
      py += (ty - py) * ease;
      strength += (Number(inside) - strength) * ease;
      waves = waves.filter(w => now - w.start < 1400);
      const hoverRadius = Math.min(315, width * .5);
      const hover = !reduced.matches && strength > .01;
      const rings = waves.map(wave => {
        const age = (now - wave.start) / 1000;
        const center = age * 720;
        const outer = center + 115;
        return { ...wave, center, fade: 1 - age / 1.4, outer, innerSq: Math.max(0, center - 115) ** 2, outerSq: outer * outer };
      });

      // Only the transparent highlights move. The browser retains the original
      // full-resolution pattern on the canvas underneath between resizes.
      const bounds: Bounds = { left: width, top: height, right: 0, bottom: 0 };
      function include(x: number, y: number, distance: number) {
        const pad = distance + 2 * radius + 24;
        bounds.left = Math.min(bounds.left, Math.max(0, x - pad));
        bounds.top = Math.min(bounds.top, Math.max(0, y - pad));
        bounds.right = Math.max(bounds.right, Math.min(width, x + pad));
        bounds.bottom = Math.max(bounds.bottom, Math.min(height, y + pad));
      }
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
      previous = hover || rings.length ? bounds : null;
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
          if (!cell.visible) continue;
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
          if (glow <= .012) continue;
          const alpha = Math.round(glow * .85 * 255);
          const index = markCount++;
          marks[index * 3] = cell.x + ox;
          marks[index * 3 + 1] = cell.y + oy;
          marks[index * 3 + 2] = radius * (1 + glow);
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
          if (hex) {
            const dx = r * .8660254037844386;
            ctx!.moveTo(x + dx, y + r * .5);
            ctx!.lineTo(x, y + r); ctx!.lineTo(x - dx, y + r * .5);
            ctx!.lineTo(x - dx, y - r * .5); ctx!.lineTo(x, y - r);
            ctx!.lineTo(x + dx, y - r * .5); ctx!.closePath();
          } else {
            ctx!.moveTo(x + r, y);
            ctx!.arc(x, y, r, 0, Math.PI * 2);
          }
        }
        ctx!.globalAlpha = alpha / 255;
        ctx!.fill();
      }
      if (!reduced.matches && (waves.length || Math.abs(Number(inside) - strength) > .01 ||
          (inside && Math.abs(px - tx) + Math.abs(py - ty) > .15))) wake();
    }
    function wake() {
      if (!frame && allowed()) frame = requestAnimationFrame(paint);
    }
    function rebuild() {
      const rect = hero!.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      if (!width || !height) return;
      ratio = Math.min(devicePixelRatio || 1, 1.5, 2700 / Math.max(width, height));
      canvas!.width = plate!.width = Math.round(width * ratio);
      canvas!.height = plate!.height = Math.round(height * ratio);
      const box = content?.getBoundingClientRect() ?? rect;
      const cx = box.left - rect.left + box.width / 2, cy = box.top - rect.top + box.height * .48;
      const rx = Math.max(240, box.width * .58), ry = Math.max(170, box.height * .56);
      const density = Math.max(1, Math.sqrt(width * height / 1450000));
      const sx = (hex ? 18 : 15) * density, sy = (hex ? 15.6 : 15) * density;
      radius = (hex ? 2.55 : 1.55) * density;
      colStep = sx; rowStep = sy;
      rows = []; previous = null;
      const capacity = Math.ceil(width / sx) * Math.ceil(height / sy);
      next = new Int32Array(capacity);
      marks = new Float64Array(capacity * 3);
      for (let row = 0; row * sy < height; row++) {
        const cells: Cell[] = [];
        rows.push(cells);
        const y = row * sy, ny = y / height;
        const fade = Math.min(1, (1 - ny) / .14);
        for (let x = hex && row % 2 ? sx / 2 : 0; x < width; x += sx) {
          const nx = Math.abs((x - width / 2) / (width / 2));
          const arch = ny + nx ** 1.85 * .25;
          const band = arch > .34 && arch < 1.08 ? Math.sin((arch - .34) / .74 * Math.PI) ** 2 : 0;
          const quiet = 1 - .62 * Math.exp(-1.45 * (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
          const opacity = (.15 + band * .44) * fade * fade * (3 - 2 * fade) * quiet;
          cells.push({ x, y, visible: opacity >= .008 });
          if (opacity < .008) continue;
          const color = `rgb(${ambient.map((v, i) => Math.round(v + (bowl[i] - v) * band * .62)).join(",")})`;
          stamp(ink!, x, y, radius, color, opacity);
        }
      }
      wake();
    }
    function move(e: PointerEvent) {
      if (e.pointerType === "touch" || reduced.matches || !allowed()) return;
      const rect = hero!.getBoundingClientRect();
      tx = e.clientX - rect.left; ty = e.clientY - rect.top;
      if (!inside) { px = tx; py = ty; }
      inside = true; wake();
    }
    function leave() { inside = false; wake(); }
    function down(e: PointerEvent) {
      if (reduced.matches || !allowed() || (e.target as Element).closest("a,button,input,select,summary,details")) return;
      const rect = hero!.getBoundingClientRect();
      waves = [...waves.slice(-2), { x: e.clientX - rect.left, y: e.clientY - rect.top, start: performance.now() }];
      wake();
    }
    function reset() { inside = false; strength = 0; waves = []; wake(); }
    const size = new ResizeObserver(rebuild);
    size.observe(hero);
    if (content) size.observe(content);
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; reset(); });
    visibility.observe(hero);
    const opening = new MutationObserver(reset);
    if (layer) opening.observe(layer, { attributes: true, attributeFilter: ["inert"] });
    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", leave);
    hero.addEventListener("pointerdown", down, { passive: true });
    reduced.addEventListener("change", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      cancelAnimationFrame(frame); size.disconnect(); visibility.disconnect(); opening.disconnect();
      hero.removeEventListener("pointermove", move); hero.removeEventListener("pointerleave", leave);
      hero.removeEventListener("pointerdown", down); reduced.removeEventListener("change", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [shape, theme]);
  return <>
    <canvas ref={baseRef} className={className} aria-hidden="true" data-hero-matrix-base />
    <canvas ref={ref} className={className} aria-hidden="true" data-hero-matrix />
  </>;
}
