"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";

const Canvas = dynamic(() => import("./HexFloatCanvas"), { ssr: false });
const modes = ["off", "all", "dark", "light"] as const;
export type HexFloatMode = (typeof modes)[number];
const changeEvent = "lionovart:hex-float";

const labels: Record<HexFloatMode, string> = {
  off: "off",
  all: "all sections",
  dark: "black sections",
  light: "white sections",
};
const nextMode = (mode: HexFloatMode) => modes[(modes.indexOf(mode) + 1) % modes.length];

function currentMode(): HexFloatMode {
  const value = new URLSearchParams(location.search).get("hexFloat");
  return modes.find(mode => mode === value) ?? "off";
}

function subscribe(notify: () => void) {
  window.addEventListener(changeEvent, notify);
  window.addEventListener("popstate", notify);
  return () => {
    window.removeEventListener(changeEvent, notify);
    window.removeEventListener("popstate", notify);
  };
}

function useMode() {
  return useSyncExternalStore(subscribe, currentMode, () => "off" as const);
}

export function WordmarkHexFloatToggle() {
  const mode = useMode();
  const label = `Hex Float: ${labels[mode]}. Next: ${labels[nextMode(mode)]}.`;
  return (
    <button
      type="button"
      aria-label={`LIONOVART. ${label}`}
      title={label}
      data-hex-float-toggle={mode}
      onClick={() => {
        const url = new URL(location.href);
        const next = nextMode(currentMode());
        if (next === "off") url.searchParams.delete("hexFloat");
        else url.searchParams.set("hexFloat", next);
        history.replaceState(history.state, "", url);
        window.dispatchEvent(new Event(changeEvent));
      }}
    >
      LIONOVART
    </button>
  );
}

export default function HexFloatPreview() {
  const mode = useMode();
  return mode !== "off" ? <Canvas mode={mode} /> : null;
}
