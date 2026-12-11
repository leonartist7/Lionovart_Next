"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { readRegions, regionSelector, type Region } from "./regions";
import { useLanguage } from "@/contexts/LanguageContext";
import styles from "./HexFloatCanvas.module.css";

const Canvas = dynamic(() => import("./HexFloatCanvas"), { ssr: false });
const modes = ["off", "all", "dark", "light", "custom"] as const;
export type HexFloatMode = (typeof modes)[number];
const changeEvent = "lionovart:hex-float";

const storageKey = "lionovart.hex-float.v1";

function savedSettings() {
  try { return localStorage.getItem(storageKey) ?? ""; } catch { return ""; }
}

function settingsSnapshot() {
  const params = new URLSearchParams(location.search);
  if (!params.has("hexFloat")) return savedSettings();
  const active = new URLSearchParams({ hexFloat: params.get("hexFloat") ?? "off" });
  params.getAll("hexSection").forEach(id => active.append("hexSection", id));
  return active.toString();
}

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(changeEvent, notify);
  window.addEventListener("popstate", notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(changeEvent, notify);
    window.removeEventListener("popstate", notify);
  };
}

function updateSettings(mode: HexFloatMode, selected: Set<string>) {
  const settings = new URLSearchParams({ hexFloat: mode });
  const url = new URL(location.href);
  url.searchParams.set("hexFloat", mode);
  url.searchParams.delete("hexSection");
  [...selected].sort().forEach(id => {
    settings.append("hexSection", id);
    if (mode === "custom") url.searchParams.append("hexSection", id);
  });
  try { localStorage.setItem(storageKey, settings.toString()); } catch { /* The URL retains the choice. */ }
  history.replaceState(history.state, "", url);
  window.dispatchEvent(new Event(changeEvent));
}

const options = [
  ["light", "White", "Blanc"],
  ["dark", "Black", "Noir"],
  ["all", "All", "Tout"],
  ["custom", "Custom", "Au choix"],
  ["off", "None", "Aucun"],
] as const;

export default function HexFloatPreview() {
  const path = usePathname() ?? "/";
  const snapshot = useSyncExternalStore(subscribe, settingsSnapshot, () => "");
  const settings = new URLSearchParams(snapshot);
  const mode = modes.find(item => item === settings.get("hexFloat")) ?? "off";
  const picks = new Set(settings.getAll("hexSection"));
  const [regions, setRegions] = useState<Region[]>([]);
  const panelId = useId();
  const { locale } = useLanguage();
  const french = locale === "fr";
  const label = french ? "Réglages des effets" : "Effect settings";

  useEffect(() => {
    if (mode === "off") return;
    let frame = 0;
    const refresh = () => { frame = 0; setRegions(readRegions(path, french)); };
    refresh();
    const observer = new MutationObserver(records => {
      if (frame) return;
      const relevant = records.some(record => record.type === "attributes" ||
        [...record.addedNodes, ...record.removedNodes].some(node =>
          node instanceof HTMLElement && (node.matches(regionSelector) || node.querySelector(regionSelector))));
      if (relevant) frame = requestAnimationFrame(refresh);
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true,
      attributeFilter: ["data-nav-surface", "data-art-directed"] });
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [path, french, mode]);

  function chooseMode(next: HexFloatMode) {
    const remembered = new URLSearchParams(savedSettings()).getAll("hexSection");
    updateSettings(next, mode === "custom" ? picks : new Set(remembered));
  }

  const choices = [...new Map(regions.map(region => [region.id, region])).values()];

  return (
    <>
      {mode !== "off" && (mode !== "custom" || regions.some(region => picks.has(region.id))) &&
        <Canvas key={path} mode={mode} regions={regions} selected={picks} />}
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
                  checked={mode === value} onChange={() => chooseMode(value)} />
                <span>{french ? fr : en}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {mode === "custom" && <fieldset className={styles.custom}>
          <legend>{french ? "Sections de cette page" : "Sections on this page"}</legend>
          <div className={styles.checklist}>
            {choices.map(({ id, label: name }) => <label key={id}>
              <input type="checkbox" checked={picks.has(id)} onChange={event => {
                const next = new Set(picks);
                if (event.target.checked) next.add(id);
                else next.delete(id);
                updateSettings("custom", next);
              }} />
              <span>{name}</span>
            </label>)}
          </div>
        </fieldset>}
      </div>
    </>
  );
}
