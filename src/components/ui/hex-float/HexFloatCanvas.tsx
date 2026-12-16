"use client";

import { useEffect, useRef } from "react";
import { createHexFloat } from "@/components/canvasui/hex-float/renderer";
import type { EffectAppearance } from "@/components/canvasui/effect-appearance";
import { createBackgroundLayers, servicesCornerHeight, type BackgroundBand } from "./background-layers";
import type { HexFloatMode } from "./HexFloatPreview";
import type { Region } from "./regions";
import styles from "./HexFloatCanvas.module.css";

type ActiveMode = Exclude<HexFloatMode, "off">;
type Scope = { mode: ActiveMode; regions: Region[]; selected: Set<string> };

function pinnedHost(id: string) {
  switch (id) {
    case "hero": return document.querySelector<HTMLElement>(".lion-hero");
    case "studio": return document.querySelector<HTMLElement>("[data-pinned=true] [data-world-environment]") ?? document.querySelector<HTMLElement>("[data-opening-cards-layer]");
    case "interlude": return document.querySelector<HTMLElement>("[data-brand-statement]");
    case "services": return document.querySelector<HTMLElement>("[data-services-arrival-layer]") ?? document.querySelector<HTMLElement>("[data-services-stage]");
    case "work": return document.querySelector<HTMLElement>("[data-gallery-lighting]") ?? document.querySelector<HTMLElement>("[data-gallery-stage]");
  }
}

function backgroundHost(node: HTMLElement, id: string) {
  if (id === "studio") return node.querySelector<HTMLElement>("[data-opening-work]") ?? node;
  if (id === "results" && node.matches("[data-brands-scroll-scene]")) {
    return node.querySelector<HTMLElement>("[data-hex-results-surface]") ?? node;
  }
  if (id === "footer") return node.querySelector<HTMLElement>("#footer-finale") ?? node;
  return pinnedHost(id) ?? node;
}

function visibleBands(height: number, scope: Scope, cornerWidth: number): BackgroundBand[] {
  const header = document.querySelector("[data-nav-state]")?.getBoundingClientRect();
  const top = header && header.top < height ? Math.max(0, header.bottom) : 0;
  if (top >= height) return [];
  const surfaces: (BackgroundBand & { id: string })[] = [];
  const page = document.querySelector<HTMLElement>("main");
  if (scope.mode !== "custom" && page) {
    surfaces.push({ id: "", host: page, tone: "dark", top: top / height, bottom: 1 });
  }
  const pinnedChapter = document.querySelector<HTMLElement>("[data-pinned=true] [data-active-chapter]");
  for (const { node, id, tone } of scope.regions) {
    if (!node.isConnected || node.closest("[inert]")) continue;
    const surface = node.matches("[data-brands-scroll-scene]") ? backgroundHost(node, id) : node;
    const rect = surface.getBoundingClientRect();
    if (rect.height <= 0 || rect.width <= 0 || rect.bottom <= top || rect.top >= height) continue;
    const style = getComputedStyle(node);
    if (style.visibility !== "visible" || Number(style.opacity) < .02) continue;
    let section = id;
    if (node.dataset.openingMode === "pinned" && document.querySelector("[data-opening-hero][inert]")) section = "studio";
    const host = surface !== node ? surface : backgroundHost(node, section);
    const currentTone = node.dataset.navSurface;
    const band = { id: section, host, tone: currentTone === "light" || currentTone === "dark" ? currentTone : tone, top: Math.max(rect.top, top) / height, bottom: Math.min(rect.bottom, height) / height };
    // A sticky curtain footer sits behind the scrolling main content.
    if (node.tagName === "FOOTER" && style.position === "sticky") surfaces.splice(scope.mode !== "custom" && page ? 1 : 0, 0, band);
    else surfaces.push(band);
  }
  // Pinned chapters share one stage; the visible chapter can change before its runway reaches the top.
  if (pinnedChapter) {
    const rect = pinnedChapter.getBoundingClientRect();
    const chapter = pinnedChapter.dataset.activeChapter;
    const id = chapter === "work" || chapter === "services" || chapter === "interlude" ? chapter :
      document.querySelector("[data-opening-hero][inert]") ? "studio" : "hero";
    const host = pinnedHost(id);
    if (host && rect.bottom > top && rect.top < height && rect.height > 0) {
      surfaces.push({ id, host, top: Math.max(rect.top, top) / height, bottom: Math.min(rect.bottom, height) / height,
        tone: id === "hero" || id === "studio" ? "dark" : "light" });
    }
  }

  // At chapter boundaries a viewport can contain several surfaces. Resolve
  // nested chapters first and draw each vertical band just once.
  const boundaries = [...new Set(surfaces.flatMap(surface => [surface.top, surface.bottom]))].sort((a, b) => a - b);
  const bands: BackgroundBand[] = [];
  for (let index = 1; index < boundaries.length; index += 1) {
    const start = boundaries[index - 1];
    const end = boundaries[index];
    const midpoint = (start + end) / 2;
    const surface = surfaces.findLast(candidate => candidate.top <= midpoint && candidate.bottom > midpoint);
    if (!surface) continue;
    if (scope.mode === "custom" && !scope.selected.has(surface.id)) continue;
    if ((scope.mode === "light" || scope.mode === "dark") && scope.mode !== surface.tone) continue;
    const corners = surface.id === "services";
    // Start the strip slightly above the corner fade so the curve never meets a hard edge.
    const bandTop = corners ? Math.max(start, 1 - servicesCornerHeight - .05) : start;
    if (bandTop >= end) continue;
    const previous = bands.at(-1);
    if (previous?.tone === surface.tone && previous.host === surface.host && previous.bottom === bandTop) {
      previous.bottom = end;
    } else {
      bands.push({
        top: bandTop, bottom: end, tone: surface.tone, host: surface.host,
        ...(corners ? { placement: "bottom-corners", edgeWidth: cornerWidth } : {}),
      });
    }
  }
  return bands;
}

type SectionRenderer = NonNullable<ReturnType<typeof createHexFloat>> & { impact?: (x: number, y: number) => void };
export type SectionCanvasProps = Scope & {
  appearance: EffectAppearance;
  treatment: "shimmer" | "field";
  createRenderer?: (canvas: HTMLCanvasElement, present: () => void) => SectionRenderer | null;
  effect?: "float" | "force-field";
};

export default function HexFloatCanvas({ mode, regions, selected, appearance, treatment, createRenderer = createHexFloat, effect = "float" }: SectionCanvasProps) {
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
    syncMode.current();
  }, [appearance]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const layers = createBackgroundLayers(canvas);
    const renderer = createRenderer(canvas, layers.present);
    if (!renderer) {
      canvas.dataset.hexFloatStatus = "unavailable";
      return;
    }
    canvas.dataset.hexFloatStatus = "ready";
    rendererRef.current = renderer;
    renderer.setAppearance(latestAppearance.current);
    let frame = 0;
    let bands: BackgroundBand[] = [];
    let pointer: { x: number; y: number } | undefined;
    let sideWidth = 0;

    function sync() {
      frame = 0;
      if (!canvas || !renderer) return;
      const height = Math.max(canvas.clientHeight, 1);
      const phone = canvas.clientWidth < 700;
      const shimmer = treatment === "shimmer";
      bands = visibleBands(height, scope.current, phone ? .43 : .37);
      if (phone && effect === "float") {
        const darkEdgeWidth = shimmer ? .175 : .20;
        bands = bands.map(band => band.tone === "dark" && band.edgeWidth === undefined
          ? { ...band, edgeWidth: darkEdgeWidth } : band);
      }
      canvas.dataset.hexFloatSurfaces = [...new Set(bands.map(band => band.tone))].join(" ");
      sideWidth = phone ? (shimmer ? .115 : .16) : (shimmer ? .23 : .31);
      const strength = shimmer ? .72 : 1;
      layers.sync(bands, sideWidth, latestAppearance.current.opacity * strength);
      renderer.setBands(bands, sideWidth);
      if (pointer && !includesPointer(pointer.x, pointer.y, true)) renderer.clearPointer();
    }

    function includesPointer(x: number, y: number, hover: boolean) {
      if (!canvas) return false;
      const row = y / Math.max(canvas.clientHeight, 1);
      const column = x / Math.max(canvas.clientWidth, 1);
      const side = Math.min(column, 1 - column);
      const band = bands.find(item => row >= item.top && row <= item.bottom);
      if (!band) return false;
      if (band.placement === "bottom-corners") {
        return Math.hypot(side / (band.edgeWidth ?? sideWidth), (1 - row) / servicesCornerHeight) < .86;
      }
      return !hover || side <= (band.edgeWidth ?? sideWidth) * .72;
    }

    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const pointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointer = { x: event.clientX, y: event.clientY };
      if (includesPointer(pointer.x, pointer.y, true) &&
        !(event.target instanceof Element && event.target.closest("[popover]"))) {
        renderer.setPointer(event.clientX, event.clientY);
      }
      else renderer.clearPointer();
    };
    const impact = (event: PointerEvent) => {
      if (includesPointer(event.clientX, event.clientY, false) && !(event.target instanceof Element && event.target.closest("button, a, input, [popover]"))) {
        renderer.impact?.(event.clientX, event.clientY);
      }
    };
    const pointerLeave = (event: PointerEvent) => {
      if (!event.relatedTarget) {
        pointer = undefined;
        renderer.clearPointer();
      }
    };
    const contextLost = () => {
      canvas.dataset.hexFloatStatus = "unavailable";
      rendererRef.current = null;
      layers.clear();
      renderer.destroy();
    };
    const resize = new ResizeObserver(schedule);
    const main = document.querySelector("main") ?? document.body;
    const footer = document.querySelector("footer");
    if (main) resize.observe(main);
    if (footer) resize.observe(footer);
    const changes = new MutationObserver(records => {
      if (records.some(record => record.type === "attributes" ||
        [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && !node.hasAttribute("data-hex-background"))
      )) schedule();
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
      layers.clear();
      renderer.destroy();
    };
  }, [createRenderer, effect, treatment]);

  return <canvas ref={ref} className={styles.source} data-hex-float={mode} data-hex-effect={effect} aria-hidden="true" />;
}
