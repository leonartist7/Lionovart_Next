"use client";

import { useEffect, useSyncExternalStore } from "react";
import { polygonClip, polygonRim, previewShape, SHAPE_PREVIEW_EVENT, SHAPE_SELECTION_EVENT } from "@/lib/shape-preview";
import "./shape-preview.css";

const subscribe = (notify: () => void) => {
  window.addEventListener("popstate", notify);
  window.addEventListener(SHAPE_SELECTION_EVENT, notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener(SHAPE_SELECTION_EVENT, notify);
  };
};
const readShape = () => previewShape(new URLSearchParams(window.location.search).get("shape")) ?? "original";
const serverShape = () => "original" as const;

export function usePreviewShape() {
  return useSyncExternalStore(subscribe, readShape, serverShape);
}

const subscribeAppliedShape = (notify: () => void) => {
  window.addEventListener(SHAPE_PREVIEW_EVENT, notify);
  return () => window.removeEventListener(SHAPE_PREVIEW_EVENT, notify);
};
const readAppliedHexagon = () => document.documentElement.dataset.shapePreview === "hexagon";
const serverAppliedHexagon = () => false;

export function useAppliedHexagon() {
  return useSyncExternalStore(subscribeAppliedShape, readAppliedHexagon, serverAppliedHexagon);
}

export default function ShapePreview() {
  const shape = usePreviewShape();

  useEffect(() => {
    if (shape === "original") return;
    const root = document.documentElement;
    root.dataset.shapePreview = "hexagon";
    root.dataset.portalShape = shape;
    root.style.setProperty("--preview-polygon", polygonClip(6));
    root.style.setProperty("--preview-edge", polygonRim(6, 48.5));
    root.style.setProperty("--preview-bevel", polygonRim(6, 44));
    const rotation = shape === "hexagon-flat" ? Math.PI / 6 : 0;
    root.style.setProperty("--preview-portal-polygon", polygonClip(6, 50, 50, 50, "%", rotation));
    root.style.setProperty("--preview-portal-edge", polygonRim(6, 48.5, rotation));
    window.dispatchEvent(new Event(SHAPE_PREVIEW_EVENT));
    return () => {
      delete root.dataset.shapePreview;
      delete root.dataset.portalShape;
      root.style.removeProperty("--preview-polygon");
      root.style.removeProperty("--preview-edge");
      root.style.removeProperty("--preview-bevel");
      root.style.removeProperty("--preview-portal-polygon");
      root.style.removeProperty("--preview-portal-edge");
      window.dispatchEvent(new Event(SHAPE_PREVIEW_EVENT));
    };
  }, [shape]);

  return null;
}
