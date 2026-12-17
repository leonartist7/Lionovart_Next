"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import type { EffectAppearance } from "@/components/canvasui/effect-appearance";
import { usePathname } from "next/navigation";
import { selectBrandingView, useBrandingView } from "@/lib/branding-view";
import { selectGalleryHex, useGalleryHex } from "@/lib/gallery-hex";
import { readRegions, regionSelector, type Region } from "./regions";
import { useLanguage } from "@/contexts/LanguageContext";
import styles from "./HexFloatCanvas.module.css";

const Canvas = dynamic(() => import("./HexFloatCanvas"), { ssr: false });
const FieldCanvas = dynamic(() => import("./ForceFieldCanvas"), { ssr: false });
type HexEffect = "float" | "force-field";
const modes = ["off", "all", "dark", "light", "custom"] as const;
export type HexFloatMode = (typeof modes)[number];
const changeEvent = "lionovart:hex-float";

const storageKey = "lionovart.hex-float.v1";
const appearanceKey = "lionovart.hex-appearance";
const defaults: EffectAppearance = { color: null, speed: 1, opacity: .73 };
const defaultColors: Record<HexEffect, string> = { float: "#ebc49a", "force-field": "#26adff" };

function readAppearance(effect: HexEffect): EffectAppearance {
  try {
    const value = JSON.parse(localStorage.getItem(appearanceKey + "." + effect) ?? "null");
    if (value) return {
      color: typeof value.color === "string" && /^#[0-9a-f]{6}$/i.test(value.color) ? value.color : null,
      speed: typeof value.speed === "number" ? Math.min(2, Math.max(.25, value.speed)) : defaults.speed,
      opacity: typeof value.opacity === "number" ? Math.min(1, Math.max(0, value.opacity)) : defaults.opacity,
    };
  } catch { /* Start with the defaults when storage is unavailable. */ }
  return defaults;
}

function AppearanceControls({
  appearance, defaultColor, french, onChange,
}: {
  appearance: EffectAppearance;
  defaultColor: string;
  french: boolean;
  onChange: (value: EffectAppearance) => void;
}) {
  const opacity = Math.round(appearance.opacity * 100);
  return (
    <fieldset className={styles.appearance}>
      <legend>{french ? "Aspect" : "Appearance"}</legend>
      <div className={styles.colorControl}>
        <label>
          {french ? "Couleur" : "Color"}
          <input type="color" value={appearance.color ?? defaultColor}
            onChange={event => onChange({ ...appearance, color: event.currentTarget.value })} />
        </label>
        {appearance.color && <button type="button" onClick={() => onChange({ ...appearance, color: null })}>
          {french ? "Couleur par défaut" : "Reset color"}
        </button>}
      </div>
      <label className={styles.rangeControl}>
        <span>{french ? "Vitesse" : "Speed"}</span><output>{appearance.speed}×</output>
        <input type="range" min={.25} max={2} step={.05} value={appearance.speed}
          aria-label={french ? "Vitesse" : "Speed"}
          onChange={event => onChange({ ...appearance, speed: event.currentTarget.valueAsNumber })} />
      </label>
      <label className={styles.rangeControl}>
        <span>{french ? "Opacité" : "Opacity"}</span><output>{opacity}%</output>
        <input type="range" min={0} max={100} value={opacity}
          aria-label={french ? "Opacité" : "Opacity"}
          onChange={event => onChange({ ...appearance, opacity: event.currentTarget.valueAsNumber / 100 })} />
      </label>
    </fieldset>
  );
}

function savedSettings() {
  try { return localStorage.getItem(storageKey) ?? ""; } catch { return ""; }
}

function settingsSnapshot() {
  const params = new URLSearchParams(location.search);
  if (!params.has("hexFloat") && !params.has("hexEdges")) return savedSettings();
  const active = new URLSearchParams({ hexFloat: params.get("hexFloat") ?? "off" });
  if (params.get("hexEffect") === "force-field") active.set("hexEffect", "force-field");
  if (params.get("hexEdges") === "field") active.set("hexEdges", "field");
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

function updateSettings(mode: HexFloatMode, selected: Set<string>, effect: HexEffect) {
  const settings = new URLSearchParams({ hexFloat: mode });
  const url = new URL(location.href);
  url.searchParams.set("hexFloat", mode);
  if (effect === "force-field") {
    settings.set("hexEffect", effect);
    url.searchParams.set("hexEffect", effect);
  } else url.searchParams.delete("hexEffect");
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
  const brandingView = useBrandingView();
  const galleryHex = useGalleryHex();
  const homepage = path === "/" || /^\/(en|fr)\/?$/.test(path);
  const snapshot = useSyncExternalStore(subscribe, settingsSnapshot, () => "");
  const settings = new URLSearchParams(snapshot);
  const mode = modes.find(item => item === settings.get("hexFloat")) ?? "off";
  const effect: HexEffect = settings.get("hexEffect") === "force-field" ? "force-field" : "float";
  const treatment = settings.get("hexEdges") === "field" ? "field" : "shimmer";
  const ActiveCanvas = effect === "force-field" ? FieldCanvas : Canvas;
  const picks = new Set(settings.getAll("hexSection"));
  const [appearances, setAppearances] = useState<Record<HexEffect, EffectAppearance>>({
    float: defaults, "force-field": defaults,
  });
  const appearance = appearances[effect];

  useEffect(() => {
    setAppearances({ float: readAppearance("float"), "force-field": readAppearance("force-field") });
  }, []);

  function changeAppearance(value: EffectAppearance) {
    setAppearances(current => ({ ...current, [effect]: value }));
    try { localStorage.setItem(appearanceKey + "." + effect, JSON.stringify(value)); } catch { /* Keep the in-session value. */ }
  }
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
    updateSettings(next, mode === "custom" ? picks : new Set(remembered), effect);
  }

  const choices = [...new Map(regions.map(region => [region.id, region])).values()];

  return (
    <>
      {appearance.opacity > 0 && mode !== "off" && (mode !== "custom" || regions.some(region => picks.has(region.id))) &&
        <ActiveCanvas key={path} mode={mode} regions={regions} selected={picks} appearance={appearance} treatment={treatment} />}
      <button type="button" className={styles.trigger} popoverTarget={panelId}
        aria-label={label} title={label}>
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none"
          stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <path d="M2 5h3m4 0h5M2 11h7m4 0h1" />
          <circle cx="7" cy="5" r="2" /><circle cx="11" cy="11" r="2" />
        </svg>
      </button>
      <div id={panelId} popover="auto" className={styles.panel}>
        {homepage && <fieldset>
          <legend>{french ? "Fond des cartes" : "Cards background"}</legend>
          <div className={styles.options}>
            {([["detail", "Detail crop", "Détail"], ["field", "Colour field", "Couleurs"]] as const).map(([value, en, fr]) => (
              <label key={value}>
                <input type="radio" name={panelId + "-branding"} checked={brandingView === value}
                  onChange={() => selectBrandingView(value)} />
                <span>{french ? fr : en}</span>
              </label>
            ))}
          </div>
        </fieldset>}
        <fieldset>
          <legend>{french ? "Effet" : "Effect"}</legend>
          <div className={styles.options}>
            {([["float", "Hex Float"], ["force-field", "Force Field"]] as const).map(([id, title]) =>
              <label key={id}>
                <input type="radio" name={panelId + "-effect"} checked={effect === id}
                  onChange={() => updateSettings(mode === "off" ? "all" : mode, picks, id)} />
                <span>{title}</span>
              </label>)}
          </div>
        </fieldset>
        <fieldset className={styles.custom}>
          <legend>{french ? "Sections actives" : "Active sections"}</legend>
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
        {homepage && <fieldset className={styles.custom}>
          <legend>{french ? "Hexagones des réalisations" : "Selected Work hexagons"}</legend>
          <div className={styles.options}>
            {([["vertical", "Vertical sides", "Côtés verticaux"], ["flat", "Flat bottom", "Base horizontale"]] as const).map(([value, en, fr]) => (
              <label key={value}>
                <input type="radio" name={panelId + "-gallery-hex"} value={value}
                  checked={galleryHex === value} onChange={() => selectGalleryHex(value)} />
                <span>{french ? fr : en}</span>
              </label>
            ))}
          </div>
        </fieldset>}
        <AppearanceControls appearance={appearance} defaultColor={defaultColors[effect]} french={french} onChange={changeAppearance} />
        {mode === "custom" && <fieldset className={styles.custom}>
          <legend>{french ? "Sections de cette page" : "Sections on this page"}</legend>
          <div className={styles.checklist}>
            {choices.map(({ id, label: name }) => <label key={id}>
              <input type="checkbox" checked={picks.has(id)} onChange={event => {
                const next = new Set(picks);
                if (event.target.checked) next.add(id);
                else next.delete(id);
                updateSettings("custom", next, effect);
              }} />
              <span>{name}</span>
            </label>)}
          </div>
        </fieldset>}
      </div>
    </>
  );
}
