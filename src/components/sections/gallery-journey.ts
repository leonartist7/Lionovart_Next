const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const p = clamp(n); return p * p * (3 - 2 * p); };
export const GALLERY_DEPTH_STEP = 1600;
export const GALLERY_WALK_END = .76;
export const GALLERY_MAX_PROJECTS = 10;
const PROJECT_REVEAL_START = .68;
const PROJECT_REVEAL_END = 1.28;

/** The last viewed service is the first exhibit, with no duplicate across the gallery. */
export function galleryWithCarry<T extends { slug: string }>(projects: readonly T[], carry: T) {
  return [carry, ...projects.filter(project => project.slug !== carry.slug)].slice(0, GALLERY_MAX_PROJECTS);
}

export function galleryTravel(progress: number, projectCount: number) {
  const stops = Math.max(1, projectCount);
  // Lenis already settles wheel input. The tunnel itself follows distance
  // directly, including the final branded exhibit after the last artwork.
  return clamp(progress) / GALLERY_WALK_END * (stops + .5) * GALLERY_DEPTH_STEP;
}
export function galleryProgress(top: number, height: number, viewport: number) {
  return clamp(-top / Math.max(1, height - viewport * .85));
}
/** The same depth curve carries artwork and the final branded exhibit. */
export function galleryDepthPose(advance: number) {
  const approach = smooth((advance + .16) / .16);
  const hold = smooth(advance / .26);
  const departure = clamp((advance - .26) / .70);
  const forward = Math.expm1(2.6 * departure) / Math.expm1(2.6);
  const z = -350 - 480 * (1 - approach) + 350 * hold + 900 * forward;
  return { approach, z, forward };
}
/** One readable exhibit at a time; departure travels through the viewing plane. */
export function galleryCardPose(progress: number, index: number, count: number) {
  const advance = galleryTravel(progress,count)/GALLERY_DEPTH_STEP-index;
  const {approach,z,forward} = galleryDepthPose(advance);
  const finalProject = index === count - 1;
  const arrive = index === 0 ? approach : smooth((advance + .30) / .42);
  const leave = finalProject ? smooth((advance - .99) / .20) : smooth((advance - .85) / .43);
  const opacity = arrive * (1 - leave);
  return {
    advance, z: z - 450 * forward, forward, opacity, visible: opacity > .001,
    dissolve: finalProject ? smooth((advance - .74) / .38) : 0,
    caption: (index === 0 ? approach : smooth((advance - .12) / .15)) * (1 - smooth((advance - .59) / .24)),
    playing: advance >= (index === 0 ? 0 : -.47) && advance <= (finalProject ? 1.06 : PROJECT_REVEAL_END),
  };
}

/** The next two rings remain ahead of the exhibit, on the same vanishing point. */
export function galleryRingPose(progress: number, index: number, count: number) {
  const pose = galleryCardPose(progress, index, count);
  const z = pose.advance < -.16 ? -830 + (pose.advance + .16) * GALLERY_DEPTH_STEP : pose.z;
  const opacity = .45 * smooth((pose.advance + 2.25) / .65) * (1 - smooth((pose.advance - 1.02) / .19));
  return { z, opacity, visible: opacity > .001 };
}

/** The logo travels as the next exhibit; it clears before the partnership copy. */
export function galleryEnding(progress: number, projectCount = 10) {
  const advance=galleryTravel(progress,projectCount)/GALLERY_DEPTH_STEP-projectCount;
  const depth=galleryDepthPose(advance);
  const departure=1-smooth((advance+.36)/.54);
  return {
    advance, z:Math.min(200,depth.z),
    core:depth.approach*(1-smooth((advance-.42)/.36)),
    coreScale:.76,
    logo:1-smooth((advance+.04)/.16),
    title:smooth((advance-.12)/.14),
    copy:smooth((advance-.26)/.16),
    release:1-smooth((progress-.91)/.025),
    markSettle:0, links:0,
    header:departure,dock:departure,navigation:departure,
  };
}
export function galleryProjectProgress(index: number, projectCount: number) {
  // Land at a close, fully opaque view, rather than the distant entry plane.
  const target = Math.max(0, Math.min(Math.max(1, projectCount) - 1, index)) + .26;
  let low = 0, high = GALLERY_WALK_END;
  for (let step = 0; step < 40; step++) {
    const middle = (low + high) / 2;
    if (galleryTravel(middle, projectCount) / GALLERY_DEPTH_STEP < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}
export function galleryRunwayScreens(projectCount: number) {
  return Math.max(5.4, Math.max(1, projectCount) * 1.28 + 2.5);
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
  const progress = clamp((travel - from - PROJECT_REVEAL_START) / (PROJECT_REVEAL_END - PROJECT_REVEAL_START));
  return progress > 0 && progress < 1 ? { from, to: from + 1, progress } : null;
}
