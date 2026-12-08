const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const p = clamp(n); return p * p * (3 - 2 * p); };
export const GALLERY_DEPTH_STEP = 1600;
// About overlaps the last viewport of the runway and reveals over one more.
const ABOUT_REVEAL_SCREENS = 2;
const LAST_PROJECT_TAIL = .22;
export const GALLERY_MAX_PROJECTS = 10;
const PROJECT_REVEAL_START = .64;
const PROJECT_REVEAL_END = 1.24;
const PROJECT_REVEAL_SPAN = PROJECT_REVEAL_END - PROJECT_REVEAL_START;
const projectWipe = (advance: number) => smooth((advance - PROJECT_REVEAL_START) / PROJECT_REVEAL_SPAN);

/** The last viewed service is the first exhibit, with no duplicate across the gallery. */
export function galleryWithCarry<T extends { slug: string }>(projects: readonly T[], carry: T) {
  return [carry, ...projects.filter(project => project.slug !== carry.slug)].slice(0, GALLERY_MAX_PROJECTS);
}

export function galleryTravel(progress: number, projectCount: number) {
  return clamp(progress) * (Math.max(1, projectCount) + LAST_PROJECT_TAIL) * GALLERY_DEPTH_STEP;
}
export function galleryScrollSpan(height: number, viewport: number) {
  return Math.max(1, height - viewport * ABOUT_REVEAL_SCREENS);
}
export function galleryProgress(top: number, height: number, viewport: number) {
  return clamp(-top / galleryScrollSpan(height, viewport));
}

/** The screen stays in place. The incoming image wipes over the outgoing image. */
export function galleryCardPose(progress: number, index: number, count: number) {
  const advance = galleryTravel(progress, count) / GALLERY_DEPTH_STEP - index;
  const finalProject = index === count - 1;
  const reveal = index === 0 ? 1 : projectWipe(advance + 1);
  const opacity = finalProject ? 1 - smooth((advance - .88) / .31) : Number(advance < PROJECT_REVEAL_END);
  return {
    reveal,
    opacity,
    visible: reveal > .001 && opacity > .001,
    caption: (index === 0 ? 1 : smooth((advance - .08) / .15)) * (1 - smooth((advance - .52) / .18)),
    playing: advance >= (index === 0 ? 0 : -.47) && advance <= (finalProject ? 1.06 : PROJECT_REVEAL_END),
  };
}

/** A sixth-turn restores the regular hexagon's silhouette at every project. */
export function galleryGlassTurn(travel: number, projectCount: number, layer: number) {
  const from = Math.max(0, Math.min(projectCount - 1, Math.floor(travel - PROJECT_REVEAL_START)));
  const lead = (travel - from - PROJECT_REVEAL_START) / PROJECT_REVEAL_SPAN;
  const lag = layer * .082;
  const turn = from === projectCount - 1 ? 0 : smooth((lead - lag) / (1 - lag));
  return { rotation: (from + turn) * 60, tilt: Math.sin(Math.PI * turn) };
}

/** Fade the gallery controls as the final artwork departs. */
export function galleryDeparture(progress: number, projectCount: number) {
  const advance = galleryTravel(progress, projectCount) / GALLERY_DEPTH_STEP - projectCount;
  return 1 - smooth((advance + .36) / .54);
}
export function galleryProjectProgress(index: number, projectCount: number) {
  const count = Math.max(1, projectCount);
  // Land at a close, fully opaque view of the exhibit.
  return (Math.max(0, Math.min(count - 1, index)) + .26) / (count + LAST_PROJECT_TAIL);
}
export function galleryRunwayScreens(projectCount: number) {
  const count = Math.max(1, projectCount);
  // Keep the existing scroll distance per project and end the runway at About.
  const screensPerProject = (Math.max(5.4, count * 1.28 + 2.5) - .85) * .76 / (count + .5);
  return (count + LAST_PROJECT_TAIL) * screensPerProject + ABOUT_REVEAL_SCREENS;
}

export function galleryStepTarget(current: number, requested: number | null, direction: number, projectCount: number) {
  return Math.max(0, Math.min(projectCount, (requested ?? current) + direction));
}
export function galleryNavigationDuration(distance: number, viewport: number) {
  return Math.max(1.05, Math.min(1.6, .95 + Math.abs(distance) / Math.max(1, viewport) * .16));
}
/** Hermite easing carries existing forward velocity when an arrow is retargeted. */
export function galleryNavigationEase(velocity: number, distance: number, duration: number) {
  const slope = distance ? Math.max(0, Math.min(2.5, velocity * duration / distance)) : 0;
  return (t: number) => {
    const p = clamp(t);
    return (slope - 2) * p ** 3 + (3 - 2 * slope) * p ** 2 + slope * p;
  };
}

/** Visible between two resting exhibits, in either scroll direction. */
export function galleryProjectReveal(travel: number, projectCount: number) {
  const from = Math.floor(travel - PROJECT_REVEAL_START);
  if (from < 0 || from >= projectCount - 1) return null;
  const progress = projectWipe(travel - from);
  return progress > 0 && progress < 1 ? { from, to: from + 1, progress } : null;
}
