"use client";

import { useEffect, useRef } from "react";
import { createHexFloat, type SurfaceBand } from "@/components/canvasui/hex-float/renderer";
import type { HexFloatMode } from "./HexFloatPreview";
import styles from "./HexFloatCanvas.module.css";

type ActiveMode = Exclude<HexFloatMode, "off">;
const surfaceSelector = "#top, [data-nav-surface], [data-art-directed]";

function visibleBands(height: number, width: number, mode: ActiveMode): SurfaceBand[] {
  const header = document.querySelector("[data-nav-state]")?.getBoundingClientRect();
  const top = header && header.top < height ? Math.max(0, header.bottom) : 0;
  if (top >= height) return [];
  const surfaces: SurfaceBand[] = [];
  for (const element of document.querySelectorAll<HTMLElement>(surfaceSelector)) {
    const rect = element.getBoundingClientRect();
    if (rect.bottom <= top || rect.top >= height || rect.width < width * .65 || element.closest("[inert]")) continue;
    const style = getComputedStyle(element);
    if (style.visibility !== "visible" || Number(style.opacity) < .02) continue;
    surfaces.push({
      top: Math.max(rect.top, top) / height,
      bottom: Math.min(rect.bottom, height) / height,
      tone: (element.dataset.navSurface ?? element.dataset.artDirected) === "light" ? "light" : "dark",
    });
  }

  // At chapter boundaries a viewport can contain several surfaces. Resolve
  // nested chapters first and draw each vertical band just once.
  const boundaries = [...new Set(surfaces.flatMap(surface => [surface.top, surface.bottom]))].sort((a, b) => a - b);
  const bands: SurfaceBand[] = [];
  for (let index = 1; index < boundaries.length; index += 1) {
    const start = boundaries[index - 1];
    const end = boundaries[index];
    const midpoint = (start + end) / 2;
    const surface = surfaces.findLast(candidate => candidate.top <= midpoint && candidate.bottom > midpoint);
    if (!surface || (mode !== "all" && surface.tone !== mode)) continue;
    const previous = bands.at(-1);
    if (previous?.tone === surface.tone && previous.bottom === start) previous.bottom = end;
    else bands.push({ top: start, bottom: end, tone: surface.tone });
  }
  return bands;
}

export default function HexFloatCanvas({ mode }: { mode: ActiveMode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const activeMode = useRef(mode);
  const syncMode = useRef<() => void>(() => {});

  useEffect(() => {
    activeMode.current = mode;
    syncMode.current();
  }, [mode]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const renderer = createHexFloat(canvas);
    if (!renderer) {
      canvas.dataset.hexFloatStatus = "unavailable";
      return;
    }
    canvas.dataset.hexFloatStatus = "ready";
    let frame = 0;
    let bands: SurfaceBand[] = [];
    let pointerY: number | undefined;

    function sync() {
      frame = 0;
      if (!canvas || !renderer) return;
      const height = Math.max(canvas.clientHeight, 1);
      bands = visibleBands(height, canvas.clientWidth, activeMode.current);
      canvas.dataset.hexFloatSurfaces = [...new Set(bands.map(band => band.tone))].join(" ");
      renderer.setBands(bands);
      if (pointerY !== undefined && !includesPointer(pointerY)) renderer.clearPointer();
    }

    function includesPointer(y: number) {
      const row = y / Math.max(canvas?.clientHeight ?? 0, 1);
      return bands.some(band => row >= band.top && row <= band.bottom);
    }

    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const pointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointerY = event.clientY;
      if (includesPointer(event.clientY)) renderer.setPointer(event.clientX, event.clientY);
      else renderer.clearPointer();
    };
    const pointerLeave = (event: PointerEvent) => {
      if (!event.relatedTarget) {
        pointerY = undefined;
        renderer.clearPointer();
      }
    };
    const contextLost = () => {
      canvas.dataset.hexFloatStatus = "unavailable";
      renderer.destroy();
    };
    const resize = new ResizeObserver(schedule);
    const main = document.querySelector("#top");
    const footer = document.querySelector("#footer-finale");
    if (main) resize.observe(main);
    if (footer) resize.observe(footer);
    const attributes = new MutationObserver(schedule);
    if (main) attributes.observe(main, {
      subtree: true, attributes: true, attributeFilter: ["data-nav-surface", "data-art-directed", "inert"],
    });

    syncMode.current = schedule;
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("pointermove", pointerMove, { passive: true });
    document.addEventListener("pointerout", pointerLeave, { passive: true });
    canvas.addEventListener("webglcontextlost", contextLost);
    sync();

    return () => {
      syncMode.current = () => {};
      cancelAnimationFrame(frame);
      resize.disconnect();
      attributes.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pointermove", pointerMove);
      document.removeEventListener("pointerout", pointerLeave);
      canvas.removeEventListener("webglcontextlost", contextLost);
      renderer.destroy();
    };
  }, []);

  return <canvas ref={ref} className={styles.overlay} data-hex-float={mode} aria-hidden="true" />;
}
