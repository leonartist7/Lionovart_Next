"use client";

import { createSectionField } from "@/components/canvasui/force-field/renderer";
import HexFloatCanvas, { type SectionCanvasProps } from "./HexFloatCanvas";

export default function ForceFieldCanvas(props: SectionCanvasProps) {
  return <HexFloatCanvas {...props} effect="force-field" createRenderer={createSectionField} />;
}
