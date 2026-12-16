import type { SurfaceBand } from "@/components/canvasui/hex-float/renderer";
import styles from "./HexFloatCanvas.module.css";

export const servicesCornerHeight = .32;

export type BackgroundBand = SurfaceBand & {
  host: HTMLElement;
  placement?: "bottom-corners";
};

type Layer = {
  container: HTMLDivElement;
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  bands: BackgroundBand[];
};

export function createBackgroundLayers(source: HTMLCanvasElement) {
  const layers = new Map<HTMLElement, Layer>();
  let sideWidth = 0;

  function remove(host: HTMLElement, layer: Layer) {
    layer.container.remove();
    host.classList.remove(styles.host, styles.staticHost);
    host.removeAttribute("data-hex-background-host");
    layers.delete(host);
  }

  return {
    sync(bands: BackgroundBand[], edgeWidth: number, opacity: number) {
      sideWidth = edgeWidth;
      const active = new Map<HTMLElement, BackgroundBand[]>();
      for (const band of bands) {
        const list = active.get(band.host) ?? [];
        list.push(band);
        active.set(band.host, list);
      }
      for (const [host, layer] of layers) {
        if (!active.has(host)) remove(host, layer);
      }
      for (const [host, visible] of active) {
        let layer = layers.get(host);
        if (!layer) {
          const container = document.createElement("div");
          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d");
          if (!context) continue;
          container.className = styles.layer;
          container.setAttribute("data-hex-background", "");
          container.setAttribute("aria-hidden", "true");
          canvas.className = styles.laterals;
          container.append(canvas);
          if (getComputedStyle(host).position === "static") host.classList.add(styles.staticHost);
          host.classList.add(styles.host);
          host.setAttribute("data-hex-background-host", "");
          host.prepend(container);
          layer = { container, canvas, context, bands: visible };
          layers.set(host, layer);
        }
        const cornerBand = visible.find(band => band.placement === "bottom-corners");
        layer.canvas.classList.toggle(styles.bottomCorners, Boolean(cornerBand));
        const rect = layer.container.getBoundingClientRect();
        const { style } = layer.canvas;
        style.left = `${-rect.left}px`;
        style.top = `${-rect.top}px`;
        style.width = `${source.clientWidth}px`;
        style.height = `${source.clientHeight}px`;
        style.opacity = String(opacity);
        const maskWidth = cornerBand?.edgeWidth ?? Math.max(...visible.map(band => band.edgeWidth ?? edgeWidth));
        style.setProperty("--hex-edge", `${maskWidth * 100}%`);
        if (cornerBand) style.setProperty("--hex-corner-depth", `${servicesCornerHeight * 100}%`);
        layer.bands = visible;
      }
    },
    present() {
      const { width, height } = source;
      if (!width || !height) return;
      for (const { canvas, context, bands } of layers.values()) {
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        context.clearRect(0, 0, width, height);
        for (const { top, bottom, edgeWidth } of bands) {
          const edge = Math.ceil(width * (edgeWidth ?? sideWidth));
          const y = Math.round(top * height);
          const rows = Math.round(bottom * height) - y;
          if (!rows || !edge) continue;
          for (const x of [0, width - edge]) {
            context.drawImage(source, x, y, edge, rows, x, y, edge, rows);
          }
        }
      }
    },
    clear() {
      for (const [host, layer] of layers) remove(host, layer);
    },
  };
}
