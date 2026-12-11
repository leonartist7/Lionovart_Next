"use client";

import { useEffect, useRef } from "react";
import { createHexFloat, type CopyClearance, type SurfaceBand } from "@/components/canvasui/hex-float/renderer";
import type { HexFloatMode } from "./HexFloatPreview";
import styles from "./HexFloatCanvas.module.css";

type ActiveMode = Exclude<HexFloatMode, "off">;
const surfaceSelector = "#top, [data-nav-surface], [data-art-directed]";

function measureCopyClearance(copy: HTMLElement | null, width: number, height: number): CopyClearance | undefined {
  if (!copy || copy.closest("[inert]")) return;
  const opacity = Number(copy.closest<HTMLElement>("[data-opening-hero]")?.style.opacity || 1);
  if (!opacity) return;
  const heading = copy.querySelector("h1");
  if (!heading) return;
  const bounds = heading.getBoundingClientRect();
  const copyBounds = copy.getBoundingClientRect();
  if (!bounds.height || copyBounds.bottom <= 0 || bounds.top >= height) return;

  // Measure the lines inside the full-width h1 so the field stays visible at the sides.
  const range = document.createRange();
  const lines = Array.from(heading.children, line => {
    range.selectNodeContents(line);
    return range.getBoundingClientRect();
  });
  const rects = [...lines, copy.querySelector("p")?.getBoundingClientRect(),
    copy.querySelector(".hero-invitation")?.getBoundingClientRect()]
    .filter((rect): rect is DOMRect => !!rect?.width && !!rect.height);
  if (!rects.length) return;

  const padding = Math.min(20, width * .025);
  return {
    left: Math.min(...rects.map(rect => rect.left)) - padding,
    top: Math.min(bounds.top, ...rects.map(rect => rect.top)) - padding,
    right: Math.max(...rects.map(rect => rect.right)) + padding,
    bottom: Math.max(bounds.bottom, ...rects.map(rect => rect.bottom)) + padding,
    feather: Math.min(96, Math.max(24, width * .06)),
    opacity,
  };
}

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
    let copy: HTMLElement | null = null;

    function sync() {
      frame = 0;
      if (!canvas || !renderer) return;
      const height = Math.max(canvas.clientHeight, 1);
      const width = Math.max(canvas.clientWidth, 1);
      bands = visibleBands(height, width, activeMode.current);
      const currentCopy = document.querySelector<HTMLElement>("[data-hex-float-copy]");
      if (currentCopy !== copy) {
        if (copy) resize.unobserve(copy);
        copy = currentCopy;
        if (copy) resize.observe(copy);
      }
      canvas.dataset.hexFloatSurfaces = [...new Set(bands.map(band => band.tone))].join(" ");
      renderer.setSurfaces(bands, measureCopyClearance(copy, width, height));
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
    window.addEventListener("lionovart:hero-visibility", schedule);
    window.addEventListener("lionovart:story-layout", schedule);
    document.fonts.addEventListener("loadingdone", schedule);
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
      window.removeEventListener("lionovart:hero-visibility", schedule);
      window.removeEventListener("lionovart:story-layout", schedule);
      document.fonts.removeEventListener("loadingdone", schedule);
      window.removeEventListener("pointermove", pointerMove);
      document.removeEventListener("pointerout", pointerLeave);
      canvas.removeEventListener("webglcontextlost", contextLost);
      renderer.destroy();
    };
  }, []);

  return <canvas ref={ref} className={styles.overlay} data-hex-float={mode} aria-hidden="true" />;
}
