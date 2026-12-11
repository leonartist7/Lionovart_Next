"use client";

import dynamic from "next/dynamic";
import { useId, useSyncExternalStore } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import styles from "./HexFloatCanvas.module.css";

const Canvas = dynamic(() => import("./HexFloatCanvas"), { ssr: false });
const modes = ["off", "all", "dark", "light"] as const;
export type HexFloatMode = (typeof modes)[number];
const changeEvent = "lionovart:hex-float";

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

function selectMode(next: HexFloatMode) {
  const url = new URL(location.href);
  if (next === "off") url.searchParams.delete("hexFloat");
  else url.searchParams.set("hexFloat", next);
  history.replaceState(history.state, "", url);
  window.dispatchEvent(new Event(changeEvent));
}

const options = [
  ["light", "White", "Blanc"],
  ["dark", "Black", "Noir"],
  ["all", "All", "Tout"],
  ["off", "None", "Aucun"],
] as const;

export default function HexFloatPreview() {
  const mode = useMode();
  const panelId = useId();
  const { locale } = useLanguage();
  const french = locale === "fr";
  const label = french ? "Réglages des effets" : "Effect settings";

  return (
    <>
      {mode !== "off" && <Canvas mode={mode} />}
      <button type="button" className={styles.trigger} popoverTarget={panelId}
        aria-label={label} title={label}>
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none"
          stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <path d="M2 5h3m4 0h5M2 11h7m4 0h1" />
          <circle cx="7" cy="5" r="2" /><circle cx="11" cy="11" r="2" />
        </svg>
      </button>
      <div id={panelId} popover="auto" className={styles.panel}>
        <fieldset>
          <legend>{french ? "Hex Float · Sections actives" : "Hex Float · Active sections"}</legend>
          <div className={styles.options}>
            {options.map(([value, en, fr]) => (
              <label key={value}>
                <input type="radio" name={panelId} value={value}
                  checked={mode === value} onChange={() => selectMode(value)} />
                <span>{french ? fr : en}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </>
  );
}
