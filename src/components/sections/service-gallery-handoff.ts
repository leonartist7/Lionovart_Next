import { CARD_POSES, cardTransportPose } from './card-handoff';

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => { const p = clamp(value); return p * p * (3 - 2 * p); };

export const doorwayTitleOpacity = (p: number) => smooth((p - .38) / .08) * (1 - smooth((p - .60) / .08));
export const doorwayStepOpacity = (p: number) => smooth((p - .06) / .14) * (1 - smooth((p - .60) / .08));

/** One carried artwork changes owners while stationary; only then does the room open. */
export function serviceGalleryHandoff(galleryTop: number, viewport: number) {
  const progress = clamp((viewport * 1.1 - galleryTop) / Math.max(1, viewport * 1.1));
  const start = CARD_POSES.gather[0];
  const end = CARD_POSES.services[1];
  const transport = cardTransportPose(start + (end - start) * progress);
  // Reveal the incoming artwork underneath the held frame before releasing it.
  const gallery = smooth((progress - .50) / .20);
  const release = smooth((progress - .72) / .23);
  return {
    progress,
    ...transport,
    serviceCopy: 1 - smooth(progress / .27),
    serviceRear: 1 - smooth((progress - .50) / .37),
    title: doorwayTitleOpacity(progress),
    step: doorwayStepOpacity(progress),
    podiumLift: smooth((progress - .10) / .28),
    podiumFace: smooth((progress - .10) / .28),
    portalOpen: smooth((progress - .47) / .23),
    portalPass: transport.spread,
    services: 1 - release,
    gallery,
    artwork: smooth((progress - .64) / .29),
  };
}

/** The entrance grows on the tunnel axis, then passes beyond the viewing plane. */
export function doorwayZoom(progress: number) {
  const approach = smooth((progress - .10) / .28);
  const pass = smooth((progress - .68) / .32);
  return {
    size: .94 + .06 * approach,
    z: -280 * (1 - approach) + 850 * pass,
    opacity: smooth((progress - .08) / .12) * (1 - smooth((progress - .90) / .10)),
    pedestal: 1 - smooth(progress / .12),
  };
}
