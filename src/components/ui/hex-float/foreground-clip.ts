const groups = [
  "[data-hex-foreground]", "[data-nav-state]", ".opening-proof", "[data-screening-media]",
  "button", "a", "label", "input", "select", "textarea", "img", "video", "[role=img]",
].join(", ");
const copy = "h1, h2, h3, h4, h5, h6, p, blockquote, li, dt, dd";

export const foregroundSelector = groups + ", " + copy;

export function readForeground(root: ParentNode) {
  const clipping = new Map<Element, { x: boolean; y: boolean }>();
  return Array.from(root.querySelectorAll<HTMLElement>(foregroundSelector)).flatMap(element => {
    const group = element.parentElement?.closest(groups);
    if (group && root.contains(group)) return [];
    const clips: { node: Element; x: boolean; y: boolean }[] = [];
    for (let parent = element.parentElement; parent && parent !== root; parent = parent.parentElement) {
      let axes = clipping.get(parent);
      if (!axes) {
        const { overflowX, overflowY, display } = getComputedStyle(parent);
        axes = { x: display !== "contents" && overflowX !== "visible", y: display !== "contents" && overflowY !== "visible" };
        clipping.set(parent, axes);
      }
      if (axes.x || axes.y) clips.push({ node: parent, ...axes });
    }
    return [{ element, clips }];
  });
}

export function clipBehindForeground(elements: ReturnType<typeof readForeground>, width: number, height: number) {
  const range = document.createRange();
  const holes: { left: number; top: number; right: number; bottom: number }[] = [];
  const measured = new Map<Element, DOMRect>();
  for (const { element, clips } of elements) {
    if (!element.isConnected || element.closest("[hidden], [inert]")) continue;
    const bounds = element.getBoundingClientRect();
    if (bounds.bottom <= 0 || bounds.top >= height || bounds.width <= 0 || bounds.height <= 0) continue;
    const style = getComputedStyle(element);
    if (style.visibility !== "visible" || Number(style.opacity) < .02) continue;
    // A card crossing a perspective plane can report an enormous projected
    // rectangle. Only its visible area inside the authored clipping parents counts.
    let clipLeft = 0, clipTop = 0, clipRight = width, clipBottom = height;
    for (const { node, x, y } of clips) {
      const area = measured.get(node) ?? node.getBoundingClientRect();
      measured.set(node, area);
      if (x) { clipLeft = Math.max(clipLeft, area.left); clipRight = Math.min(clipRight, area.right); }
      if (y) { clipTop = Math.max(clipTop, area.top); clipBottom = Math.min(clipBottom, area.bottom); }
    }
    if (clipRight <= clipLeft || clipBottom <= clipTop) continue;
    if (bounds.width > width * 4 || bounds.height > height * 4) continue;
    let rects: Iterable<DOMRect> = [bounds];
    if (element.matches(copy)) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const textRects: DOMRect[] = [];
      while (walker.nextNode()) {
        const text = walker.currentNode;
        if (!text.textContent?.trim()) continue;
        range.selectNodeContents(text);
        textRects.push(...range.getClientRects());
      }
      rects = textRects;
    }
    for (const rect of rects) {
      if (!rect.width || !rect.height) continue;
      const left = Math.max(Math.floor(clipLeft), Math.floor(rect.left - 10));
      const top = Math.max(Math.floor(clipTop), Math.floor(rect.top - 8));
      const right = Math.min(Math.ceil(clipRight), Math.ceil(rect.right + 10));
      const bottom = Math.min(Math.ceil(clipBottom), Math.ceil(rect.bottom + 8));
      if (right > left && bottom > top) holes.push({ left, top, right, bottom });
    }
  }
  if (!holes.length) return "none";

  // Union overlapping foreground boxes before subtracting them from the viewport.
  const stops = [...new Set(holes.flatMap(({ top, bottom }) => [top, bottom]))].sort((a, b) => a - b);
  const rect = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1}H${x2}V${y2}H${x1}Z`;
  let path = rect(0, 0, width, height);
  for (let i = 1; i < stops.length; i++) {
    const top = stops[i - 1];
    const bottom = stops[i];
    const row = holes.filter(box => box.top <= top && box.bottom >= bottom).sort((a, b) => a.left - b.left);
    let left = 0;
    let right = 0;
    for (const box of row) {
      if (box.left > right) {
        if (right > left) path += rect(left, top, right, bottom);
        left = box.left;
      }
      right = Math.max(right, box.right);
    }
    if (right > left) path += rect(left, top, right, bottom);
  }
  return `path(evenodd, "${path}")`;
}
