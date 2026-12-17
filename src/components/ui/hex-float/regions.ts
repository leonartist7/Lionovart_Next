export type Region = {
  node: HTMLElement;
  id: string;
  label: string;
  tone: "light" | "dark";
};

const chapters = [
  ["[data-opening-mode=static] .lion-hero, [data-opening-mode=pinned]", "hero", "Hero", "Accueil", "dark"],
  ["[data-studio-cards]", "studio", "Studio cards", "Cartes du studio", "dark"],
  ["[data-opening-mode=pinned] [data-opening-cards-layer], [data-scene-layers] [data-opening-cards-layer]", "studio", "Studio film & cards", "Film et cartes", "dark"],
  ["[data-card-exit]", "studio", "Studio film & cards", "Film et cartes", "dark"],
  ["[data-brand-statement]", "interlude", "Brand statement", "Vision de marque", "light"],
  ["#services", "services", "Services", "Services", "light"],
  ["#selected-work", "work", "Selected Work", "Réalisations", "light"],
  ["#about", "about", "About", "À propos", "light"],
  ["[data-process-journey]", "process", "Process", "Processus", "light"],
  ["#testimonials", "results", "Client results", "Résultats clients", "dark"],
  ["#client-results", "results", "Client results", "Résultats clients", "light"],
  ["[data-brands-scroll-scene]", "results", "Client results", "Résultats clients", "light"],
  ["#closing-cta", "contact", "Closing invitation", "Invitation finale", "dark"],
] as const;

export const regionSelector = "main, section, footer, [data-nav-surface], [data-art-directed], [data-opening-cards-layer], [data-card-exit], [data-process-journey]";

function toneOf(node: HTMLElement): Region["tone"] {
  for (let parent: HTMLElement | null = node; parent; parent = parent.parentElement) {
    const tone = parent.dataset.navSurface ?? parent.dataset.artDirected;
    if (tone === "light" || tone === "dark") return tone;
    const rgba = getComputedStyle(parent).backgroundColor.match(/[\d.]+/g)?.map(Number);
    if (rgba && rgba.length >= 3 && (rgba[3] ?? 1) > .5) {
      return (rgba[0] * .2126 + rgba[1] * .7152 + rgba[2] * .0722) > 150 ? "light" : "dark";
    }
  }
  return "dark";
}

export function readRegions(path: string, french: boolean): Region[] {
  const regions: Region[] = [];
  if (document.querySelector("[data-opening-mode]")) {
    for (const [selector, id, en, fr, tone] of chapters) {
      const node = document.querySelector<HTMLElement>(selector);
      if (node) regions.push({ node, id, label: french ? fr : en, tone });
    }
  } else {
    const main = document.querySelector<HTMLElement>("main") ?? document.body;
    const prefix = path.replace(/^\/(en|fr)(?=\/|$)/, "") || "/";
    regions.push({ node: main, id: prefix + ":page", label: french ? "Corps de page" : "Page body", tone: toneOf(main) });
    const sections = main.querySelectorAll<HTMLElement>("section, [data-nav-surface], [data-art-directed]");
    sections.forEach((node, i) => {
      if (node.closest("footer, nav, [role=dialog]")) return;
      const title = node.getAttribute("aria-label") || node.querySelector("h1, h2, h3")?.textContent?.trim() || node.id;
      if (!title) return;
      regions.push({ node, id: prefix + ":" + (node.id || "section-" + i), label: title, tone: toneOf(node) });
    });
  }
  const footer = document.querySelector<HTMLElement>("footer");
  if (footer) regions.push({ node: footer, id: "footer", label: french ? "Pied de page" : "Footer", tone: toneOf(footer) });
  return regions;
}
