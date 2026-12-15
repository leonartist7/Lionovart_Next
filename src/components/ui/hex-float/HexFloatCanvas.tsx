"use client";

import { useEffect, useRef } from "react";
import { createHexFloat, type SurfaceBand } from "@/components/canvasui/hex-float/renderer";
import type { EffectAppearance } from "@/components/canvasui/effect-appearance";
import { clipBehindForeground, foregroundSelector, readForeground } from "./foreground-clip";
import type { HexFloatMode } from "./HexFloatPreview";
import type { Region } from "./regions";
import styles from "./HexFloatCanvas.module.css";

type ActiveMode = Exclude<HexFloatMode, "off">;
type Scope = { mode: ActiveMode; regions: Region[]; selected: Set<string> };

function visibleBands(height: number, scope: Scope): SurfaceBand[] {
  const header = document.querySelector("[data-nav-state]")?.getBoundingClientRect();
  const top = header && header.top < height ? Math.max(0, header.bottom) : 0;
  if (top >= height) return [];
  const surfaces: (SurfaceBand & { id: string })[] = [];
  if (scope.mode !== "custom") {
    surfaces.push({ id: "", tone: "dark", top: top / height, bottom: 1 });
  }
  const pinnedChapter = document.querySelector<HTMLElement>("[data-pinned=true] [data-active-chapter]");
  for (const { node, id, tone } of scope.regions) {
    if (!node.isConnected || node.closest("[inert]")) continue;
    const rect = node.getBoundingClientRect();
    if (rect.height <= 0 || rect.width <= 0 || rect.bottom <= top || rect.top >= height) continue;
    const style = getComputedStyle(node);
    if (style.visibility !== "visible" || Number(style.opacity) < .02) continue;
    let section = id;
    if (node.dataset.openingMode === "pinned" && document.querySelector("[data-opening-hero][inert]")) section = "studio";
    const band = { id: section, tone, top: Math.max(rect.top, top) / height, bottom: Math.min(rect.bottom, height) / height };
    // A sticky curtain footer sits behind the scrolling main content.
    if (node.tagName === "FOOTER" && style.position === "sticky") surfaces.splice(scope.mode === "custom" ? 0 : 1, 0, band);
    else surfaces.push(band);
  }
  // Pinned chapters share one stage; the visible chapter can change before its runway reaches the top.
  if (pinnedChapter) {
    const rect = pinnedChapter.getBoundingClientRect();
    const chapter = pinnedChapter.dataset.activeChapter;
    const id = chapter === "work" ? "work" : chapter === "services" ? "services" :
      document.querySelector("[data-opening-hero][inert]") ? "studio" : "hero";
    if (rect.bottom > top && rect.top < height && rect.height > 0) {
      surfaces.push({ id, top: Math.max(rect.top, top) / height, bottom: Math.min(rect.bottom, height) / height,
        tone: id === "work" || id === "services" ? "light" : "dark" });
    }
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
    if (!surface) continue;
    if (scope.mode === "custom" && !scope.selected.has(surface.id)) continue;
    if ((scope.mode === "light" || scope.mode === "dark") && scope.mode !== surface.tone) continue;
    const previous = bands.at(-1);
    if (previous?.tone === surface.tone && previous.bottom === start) previous.bottom = end;
    else bands.push({ top: start, bottom: end, tone: surface.tone });
  }
  return bands;
}

type SectionRenderer = NonNullable<ReturnType<typeof createHexFloat>> & { impact?: (x: number, y: number) => void };
export type SectionCanvasProps = Scope & {
  appearance: EffectAppearance;
  createRenderer?: (canvas: HTMLCanvasElement) => SectionRenderer | null;
  effect?: "float" | "force-field";
};

export default function HexFloatCanvas({ mode, regions, selected, appearance, createRenderer = createHexFloat, effect = "float" }: SectionCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scope = useRef({ mode, regions, selected });
  const latestAppearance = useRef(appearance);
  const rendererRef = useRef<SectionRenderer | null>(null);
  const syncMode = useRef<() => void>(() => {});

  useEffect(() => {
    scope.current = { mode, regions, selected };
    syncMode.current();
  }, [mode, regions, selected]);

  useEffect(() => {
    latestAppearance.current = appearance;
    rendererRef.current?.setAppearance(appearance);
  }, [appearance]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const renderer = createRenderer(canvas);
    if (!renderer) {
      canvas.dataset.hexFloatStatus = "unavailable";
      return;
    }
    canvas.dataset.hexFloatStatus = "ready";
    rendererRef.current = renderer;
    renderer.setAppearance(latestAppearance.current);
    let frame = 0;
    let bands: SurfaceBand[] = [];
    let pointerY: number | undefined;
    let foreground = readForeground(document.body);
    let previousClip = "";

    function sync() {
      frame = 0;
      if (!canvas || !renderer) return;
      const height = Math.max(canvas.clientHeight, 1);
      bands = visibleBands(height, scope.current);
      canvas.dataset.hexFloatSurfaces = [...new Set(bands.map(band => band.tone))].join(" ");
      renderer.setBands(bands);
      if (bands.length) {
        const clip = clipBehindForeground(foreground, canvas.clientWidth, height);
        if (clip !== previousClip) {
          canvas.style.clipPath = clip;
          previousClip = clip;
        }
      }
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
      const width = canvas.clientWidth;
      const edge = event.clientX <= width * .20 || event.clientX >= width * .80;
      if (includesPointer(event.clientY) && (effect !== "force-field" || edge) &&
        !(event.target instanceof Element && event.target.closest("[popover]"))) {
        renderer.setPointer(event.clientX, event.clientY);
      }
      else renderer.clearPointer();
    };
    const impact = (event: PointerEvent) => {
      if (includesPointer(event.clientY) && !(event.target instanceof Element && event.target.closest("button, a, input, [popover]"))) {
        renderer.impact?.(event.clientX, event.clientY);
      }
    };
    const pointerLeave = (event: PointerEvent) => {
      if (!event.relatedTarget) {
        pointerY = undefined;
        renderer.clearPointer();
      }
    };
    const contextLost = () => {
      canvas.dataset.hexFloatStatus = "unavailable";
      rendererRef.current = null;
      renderer.destroy();
    };
    const resize = new ResizeObserver(schedule);
    const main = document.querySelector("main") ?? document.body;
    const footer = document.querySelector("footer");
    if (main) resize.observe(main);
    if (footer) resize.observe(footer);
    const changes = new MutationObserver(records => {
      if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node =>
        node instanceof Element && (node.matches(foregroundSelector) || node.querySelector(foregroundSelector))
      ))) foreground = readForeground(document.body);
      schedule();
    });
    changes.observe(document.body, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ["data-nav-surface", "data-art-directed", "inert", "data-active-chapter", "hidden"],
    });
    document.fonts.addEventListener("loadingdone", schedule);
    document.addEventListener("load", schedule, true);

    syncMode.current = schedule;
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    if (renderer.impact) window.addEventListener("pointerdown", impact, { passive: true });
    window.addEventListener("pointermove", pointerMove, { passive: true });
    document.addEventListener("pointerout", pointerLeave, { passive: true });
    canvas.addEventListener("webglcontextlost", contextLost);
    sync();

    return () => {
      syncMode.current = () => {};
      cancelAnimationFrame(frame);
      resize.disconnect();
      changes.disconnect();
      document.fonts.removeEventListener("loadingdone", schedule);
      document.removeEventListener("load", schedule, true);
      rendererRef.current = null;
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pointerdown", impact);
      window.removeEventListener("pointermove", pointerMove);
      document.removeEventListener("pointerout", pointerLeave);
      canvas.removeEventListener("webglcontextlost", contextLost);
      renderer.destroy();
    };
  }, [createRenderer, effect]);

  return <canvas ref={ref} className={styles.backdrop} style={{ opacity: appearance.opacity }} data-hex-float={mode} data-hex-effect={effect} aria-hidden="true" />;
}
