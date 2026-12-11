const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => { const p = clamp(value); return p * p * (3 - 2 * p); };
/** Named intervals share one native scroll coordinate in both directions. */
export const CARD_POSES = {
  read: [0.28, 0.815],
  gather: [0.585, 0.695],
  resolve: [0.695, 0.77],
  hold: [0.77, 0.815],
  services: [0.845, 0.965],
} as const;
const interval = (p: number, [start, end]: readonly [number, number]) => smooth((p - start) / (end - start));
/** One reversible story: conviction, signature, expertise. No timer owns a beat. */
export function cardHandoff(top: number, height: number, viewport: number) {
  const progress = clamp((viewport - top) / Math.max(1, height + viewport));
  const daylightStart = .62;
  const statement = 1 - smooth((progress - CARD_POSES.read[1]) / .08);
  const lead = interval(progress, [daylightStart, .68]) * statement;
  const gather = interval(progress, CARD_POSES.gather);
  const reshape = interval(progress, CARD_POSES.resolve);
  const settle = interval(progress, [CARD_POSES.gather[0], CARD_POSES.resolve[1]]);
  const spread = interval(progress, CARD_POSES.services);
  const reveal = interval(progress, [CARD_POSES.resolve[1], .875]);
  return {
    progress,
    gather, reshape, settle, spread,
    reading: smooth(progress / .18),
    identity: 1 - reveal,
    objects: 1 - reveal,
    white: interval(progress, [.575, .701]),
    assembly: interval(progress, [.587, .702]),
    wordmark: smooth((progress - .69) / .06) * (1 - smooth((progress - .815) / .055)),
    benefit: 1 - interval(progress, [.597, .681]),
    lead,
    main: interval(progress, [.665, .715]) * statement,
    claim: interval(progress, [.74, .79]),
    copy: lead,
    brand: 0,
    expertise: smooth((progress - .905) / .045),
    serviceReveal: reveal,
    serviceCopy: smooth((progress - .95) / .05),
    serviceSides: spread,
    focus: smooth((progress - .12) / .18),
    sculpture: 1 - smooth((progress - .53) / .055),
    pointer: 1 - smooth((progress - .53) / .055),
    intro: 1,
    light: smooth((progress - daylightStart) / .30),
    proof: 1 - smooth(progress / .05),
  };
}



