// Transparent padding that the logo shader removes when sampling the mask.
export const RASTER_PAD = 3;

export async function rasterizeLogo(
  output: HTMLCanvasElement,
  wordmark: HTMLParagraphElement,
  size: readonly [number, number],
  signal: AbortSignal,
): Promise<HTMLCanvasElement> {
  const { fontSize, fontFamily, fontStyle, fontWeight } = getComputedStyle(wordmark);
  const font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
  await document.fonts.load(font, wordmark.textContent ?? "");
  signal.throwIfAborted();

  const outputBox = output.getBoundingClientRect();
  const baseline = wordmark.querySelector("[data-wordmark-baseline]");
  const raster = document.createElement("canvas");
  raster.width = size[0] + RASTER_PAD * 2;
  raster.height = size[1] + RASTER_PAD * 2;
  const ctx = raster.getContext("2d");
  if (!ctx || !baseline || !outputBox.width || !outputBox.height) throw new Error("Footer wordmark has no raster area.");

  ctx.setTransform(size[0] / outputBox.width, 0, 0, size[1] / outputBox.height, RASTER_PAD, RASTER_PAD);
  ctx.font = font;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.strokeStyle = "#fff8f1";
  ctx.lineWidth = Math.max(.65, parseFloat(fontSize) * .008);
  ctx.lineJoin = "round";
  const y = baseline.getBoundingClientRect().top - outputBox.top;
  for (const letter of Array.from(wordmark.children)) {
    const glyph = letter.firstElementChild;
    if (!(glyph instanceof HTMLElement)) continue;
    const padding = parseFloat(getComputedStyle(glyph).paddingLeft);
    const x = glyph.getBoundingClientRect().left - outputBox.left + padding;
    ctx.strokeText(glyph.textContent ?? "", x, y);
  }
  return raster;
}
