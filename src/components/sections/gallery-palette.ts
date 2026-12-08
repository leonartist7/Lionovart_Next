import type { MotionValue } from 'framer-motion';
import { galleryProjectReveal } from './gallery-journey';

type Color = [number, number, number];
type Palette = { primary: Color; secondary: Color };
type Sample = { total: Color; weight: number };

const HUE_COUNT = 12;
const SAMPLE_SIZE = 30;
const primaryKey = '--work-primary';
const secondaryKey = '--work-secondary';
const neutral: Palette = { primary: [195, 164, 135], secondary: [186, 168, 160] };
const newSample = (): Sample => ({ total: [0, 0, 0], weight: 0 });

function accumulate(sample: Sample, r: number, g: number, b: number, weight: number) {
  sample.total[0] += r * weight;
  sample.total[1] += g * weight;
  sample.total[2] += b * weight;
  sample.weight += weight;
}

function average(sample: Sample): Color {
  return [sample.total[0] / sample.weight, sample.total[1] / sample.weight, sample.total[2] / sample.weight];
}

function mix(from: Color, to: Color, progress: number): Color {
  return [
    from[0] + (to[0] - from[0]) * progress,
    from[1] + (to[1] - from[1]) * progress,
    from[2] + (to[2] - from[2]) * progress,
  ];
}

const rgb = (color: Color) => `rgb(${color.map(Math.round).join(' ')})`;

function readPalette(context: CanvasRenderingContext2D, image: HTMLImageElement): Palette {
  context.clearRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  const { data } = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  const colors = Array.from({ length: HUE_COUNT }, newSample);
  const neutralPixels = newSample();

  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, alpha] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
    const high = Math.max(r, g, b), low = Math.min(r, g, b);
    if (alpha < 200 || high < 19 || low > 245) continue;
    const spread = high - low;
    accumulate(neutralPixels, r, g, b, 1 - low / 255);
    if (spread < 23) continue;
    const radians = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b);
    const hue = (Math.round(radians * HUE_COUNT / (2 * Math.PI)) + HUE_COUNT) % HUE_COUNT;
    const weight = Math.pow(spread / 255, 1.4) * Math.min(1, high / 130);
    accumulate(colors[hue], r, g, b, weight);
  }

  const sorted = colors.map((sample, hue) => ({ ...sample, hue })).sort((a, b) => b.weight - a.weight);
  const first = sorted[0];
  const base = neutralPixels.weight ? average(neutralPixels) : neutral.primary;
  if (first.weight < 1.5) return { primary: base, secondary: mix(base, neutral.secondary, .25) };

  const secondary = sorted.find(({ hue, weight }) => {
    const distance = Math.abs(hue - first.hue);
    return Math.min(distance, HUE_COUNT - distance) >= 2 && weight >= first.weight * .22;
  });
  const primary = average(first);
  return { primary, secondary: secondary ? average(secondary) : mix(primary, base, .58) };
}

/** Sample each displayed poster once. Blend the two palettes with the same clock as the reveal. */
export function syncGalleryLighting(
  stage: HTMLElement, dock: HTMLElement | null, travel: MotionValue<number>, count: number,
) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SAMPLE_SIZE;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const colors = new Map<number, Palette>();
  const targets = dock ? [stage, dock] : [stage];
  let lastPrimary = '', lastSecondary = '';
  const pending = new Set<number>();

  const collect = (index: number) => {
    const cached = colors.get(index);
    if (cached) return cached;
    if (pending.has(index)) return null;
    const image = stage.querySelector<HTMLImageElement>(`[data-gallery-index="${index}"] [data-gallery-artwork] img`);
    if (!context || !image?.complete || !image.naturalWidth) {
      pending.add(index);
      return null;
    }
    let palette = neutral;
    try {
      palette = readPalette(context, image);
    } catch {
      // Reset a tainted surface so the next cross-origin response can still be sampled.
      canvas.width = SAMPLE_SIZE;
    }
    colors.set(index, palette);
    return palette;
  };

  const paint = (value: number) => {
    const pair = galleryProjectReveal(value, count);
    const current = Math.min(count - 1, Math.max(0, Math.floor(value)));
    const from = collect(pair?.from ?? current);
    const to = pair ? collect(pair.to) : from;
    const first = from ?? to ?? neutral;
    const second = to ?? first;
    const p = pair?.progress ?? 0;
    const primary = rgb(mix(first.primary, second.primary, p));
    const secondary = rgb(mix(first.secondary, second.secondary, p));
    if (primary === lastPrimary && secondary === lastSecondary) return;
    lastPrimary = primary;
    lastSecondary = secondary;
    for (const target of targets) {
      target.style.setProperty(primaryKey, primary);
      target.style.setProperty(secondaryKey, secondary);
    }
  };

  const onPosterLoad = (event: Event) => {
    if (!(event.target instanceof HTMLImageElement)) return;
    const index = Number(event.target.closest<HTMLElement>('[data-gallery-index]')?.dataset.galleryIndex);
    if (!Number.isInteger(index)) return;
    pending.delete(index);
    paint(travel.get());
  };
  stage.addEventListener('load', onPosterLoad, true);
  const stop = travel.on('change', paint);
  paint(travel.get());
  return () => {
    stop();
    stage.removeEventListener('load', onPosterLoad, true);
    for (const target of targets) {
      target.style.removeProperty(primaryKey);
      target.style.removeProperty(secondaryKey);
    }
  };
}
