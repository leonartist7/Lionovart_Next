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
export function cardTransportPose(progress: number) {
  return {
    gather: interval(progress, CARD_POSES.gather),
    reshape: interval(progress, CARD_POSES.resolve),
    settle: interval(progress, [CARD_POSES.gather[0], CARD_POSES.resolve[1]]),
    spread: interval(progress, CARD_POSES.services),
  };
}

/** One reversible story: conviction, signature, expertise. No timer owns a beat. */
export function cardHandoff(top: number, height: number, viewport: number) {
  const progress = clamp((viewport - top) / Math.max(1, height + viewport));
  // Hold the assembled cards while the paper chapter is read. Geometry still
  // follows the same scroll coordinate when the visitor reverses direction.
  const paperStart = .68, paperEnd = .86, gatheredAt = .815;
  const motionProgress = progress <= paperStart ? progress / paperStart * gatheredAt
    : progress < paperEnd ? gatheredAt
    : gatheredAt + (progress - paperEnd) / (1 - paperEnd) * (1 - gatheredAt);
  const daylightStart = .62;
  const statement = 1 - smooth((motionProgress - CARD_POSES.read[1]) / .08);
  const lead = interval(motionProgress, [daylightStart, .68]) * statement;
  const transport = cardTransportPose(motionProgress);
  const reveal = smooth((motionProgress - .83) / .09);
  return {
    progress,
    motionProgress,
    interlude: interval(progress, [.64, .70]) * (1 - interval(progress, [.83, .883])),
    ...transport,
    reading: smooth(motionProgress / .18),
    identity: 1 - reveal,
    objects: 1 - reveal,
    white: smooth((motionProgress - .53) / .105),
    assembly: smooth((motionProgress - .60) / .11),
    wordmark: smooth((motionProgress - .69) / .06) * (1 - smooth((motionProgress - .815) / .055)),
    benefit: 1 - smooth((motionProgress - .575) / .055),
    lead,
    main: interval(motionProgress, [.665, .715]) * statement,
    claim: interval(motionProgress, [.74, .79]),
    copy: lead,
    brand: 0,
    expertise: smooth((motionProgress - .905) / .045),
    serviceReveal: reveal,
    serviceCopy: smooth((motionProgress - .95) / .05),
    serviceSides: transport.spread,
    focus: smooth((motionProgress - .12) / .18),
    sculpture: 1 - smooth((motionProgress - .53) / .055),
    pointer: 1 - smooth((motionProgress - .53) / .055),
    intro: 1,
    light: Math.max(smooth((motionProgress - daylightStart) / .30), interval(progress, [.64, .70])),
    proof: 1 - smooth(motionProgress / .05),
  };
}



