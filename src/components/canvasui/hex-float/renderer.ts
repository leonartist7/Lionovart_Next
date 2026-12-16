import { createCanvasResizeObserver, getCanvasPixelRatio } from "../canvas-viewport";
import { effectColor, type EffectAppearance } from "../effect-appearance";
import { FRAG, VERT } from "./shaders";
import { createSimulation } from "./simulation";
import { linkProgram } from "./webgl";

export type SurfaceBand = { top: number; bottom: number; tone: "light" | "dark"; edgeWidth?: number };

const TILT = 15 * Math.PI / 180;
const DISTANCE = 1.65;
const FRAME_MS = 1000 / 30;

/** Renders the Canvas UI tiles as decoration over the live page. */
export function createHexFloat(output: HTMLCanvasElement, present: () => void) {
  const context = output.getContext("webgl2", {
    alpha: true, antialias: false, depth: false, stencil: false,
    premultipliedAlpha: true, powerPreference: "low-power",
  });
  if (!context || context.isContextLost()) return null;
  const gl = context;
  const programs: WebGLProgram[] = [];
  const textures: WebGLTexture[] = [];
  const framebuffers: WebGLFramebuffer[] = [];
  const quad = gl.createBuffer();
  if (!quad) return null;

  const release = () => {
    framebuffers.forEach(framebuffer => gl.deleteFramebuffer(framebuffer));
    textures.forEach(texture => gl.deleteTexture(texture));
    programs.forEach(program => gl.deleteProgram(program));
    gl.deleteBuffer(quad);
  };
  const makeProgram = (vertex: string, fragment: string) => {
    const linked = linkProgram(gl, vertex, fragment);
    programs.push(linked.program);
    return linked;
  };

  let renderer;
  let simulation: ReturnType<typeof createSimulation> | undefined;
  let staticFlow: WebGLTexture | null = null;
  try {
    renderer = makeProgram(VERT, FRAG);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    if (gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float")) {
      simulation = createSimulation(gl, output, makeProgram, textures, framebuffers);
    } else {
      staticFlow = gl.createTexture();
      if (!staticFlow) throw new Error("Hex Float fallback texture unavailable");
      textures.push(staticFlow);
      gl.bindTexture(gl.TEXTURE_2D, staticFlow);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
  } catch {
    release();
    return null;
  }

  const { program, uniforms } = renderer;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let bands: SurfaceBand[] = [];
  let speed = 1;
  let sideWidth = .22;
  let tint: [number, number, number] | null = null;
  let pointer: { x: number; y: number } | undefined;
  let previous: typeof pointer;
  let frame = 0;
  let lastFrame = 0;
  let time = 0;
  let fluidUntil = 0;
  let tile = 96;
  let pixelRatio = 1;
  let destroyed = false;

  function resize() {
    const width = Math.max(output.clientWidth, 1);
    const height = Math.max(output.clientHeight, 1);
    const maxPixels = width < 768 ? 190_000 : 420_000;
    pixelRatio = Math.min(getCanvasPixelRatio(output, gl), Math.sqrt(maxPixels / (width * height)));
    tile = width < 768 ? 72 : 96;
    const w = Math.max(1, Math.round(width * pixelRatio));
    const h = Math.max(1, Math.round(height * pixelRatio));
    if (w !== output.width) output.width = w;
    if (h !== output.height) output.height = h;
    schedule();
  }

  function draw() {
    const { width, height } = output;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!bands.length) return;

    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, simulation?.texture ?? staticFlow);
    gl.uniform1i(uniforms.uFlow, 0);
    gl.uniform2f(uniforms.uRes, width, height);
    gl.uniform2f(uniforms.uScroll, 0, 0);
    gl.uniform1f(uniforms.uSize, tile * pixelRatio);
    gl.uniform1f(uniforms.uGap, 1.65 * pixelRatio);
    gl.uniform1f(uniforms.uBevel, 2.25 * pixelRatio);
    gl.uniform1f(uniforms.uTilt, TILT);
    gl.uniform1f(uniforms.uDist, DISTANCE);
    gl.uniform1f(uniforms.uFloat, motion.matches ? 0 : .16);
    gl.uniform1f(uniforms.uLift, .075);
    gl.uniform1f(uniforms.uShine, .68);
    gl.uniform1f(uniforms.uIrid, .22);
    gl.uniform1f(uniforms.uTime, time);
    gl.uniform1f(uniforms.uHasTint, tint ? 1 : 0);
    if (tint) gl.uniform3fv(uniforms.uTint, tint);
    gl.enable(gl.SCISSOR_TEST);
    for (const { top, bottom, tone, edgeWidth } of bands) {
      const sidePixels = Math.ceil(width * (edgeWidth ?? sideWidth));
      const start = Math.round(top * height);
      const end = Math.round(bottom * height);
      if (end <= start) continue;
      gl.uniform2f(uniforms.uBand, top, bottom);
      gl.uniform1f(uniforms.uLightSurface, tone === "light" ? 1 : 0);
      for (const x of [0, width - sidePixels]) {
        gl.scissor(x, height - end, sidePixels, end - start);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    gl.disable(gl.SCISSOR_TEST);
  }

  // The fragment shader projects from the same tilted plane. Convert the
  // cursor to plane UVs before injecting its fluid splat.
  function project(x: number, y: number) {
    const w = output.clientWidth;
    const h = output.clientHeight;
    if (w < 1 || h < 1) return;
    const sa = Math.sin(TILT);
    const ca = Math.cos(TILT);
    const rows = h / tile;
    const d = rows * DISTANCE;
    const focal = (d + Math.sqrt(d * d + rows * rows * sa * sa)) / (rows * ca);
    const shift = .5 * rows - sa * d - ca * d * (ca - focal * sa) / (sa + focal * ca);
    const rx = (2 * x / w - 1) * w / h;
    const ny = 2 * y / h - 1;
    const ry = ny * ca - focal * sa;
    const rz = ny * sa + focal * ca;
    if (rz <= .0001) return;
    const distance = ca * d / rz;
    return {
      x: .5 + rx * distance * tile / w,
      y: (.5 * rows + shift + sa * d + ry * distance) / rows,
    };
  }

  function tick(now: number) {
    frame = 0;
    if (lastFrame && now - lastFrame < FRAME_MS - 1) {
      schedule();
      return;
    }
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, .05) : 1 / 30;
    lastFrame = now;
    if (!motion.matches && bands.length) {
      time += dt * .7 * speed;
      if (simulation && pointer) {
        const point = project(pointer.x, pointer.y);
        if (point) {
          const dx = previous ? (point.x - previous.x) * output.clientWidth : 0;
          const dy = previous ? (point.y - previous.y) * output.clientHeight : 0;
          simulation.applySplat(point.x, point.y, dx * 1.1, dy * 1.1, 14 * dt);
          previous = point;
          fluidUntil = now + 1900;
        }
      }
      if (now < fluidUntil) simulation?.stepSim(Math.min(.05, dt * speed));
    }
    draw();
    present();
    if (bands.length && !motion.matches) schedule();
  }

  function schedule() {
    if (!frame && !destroyed && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function onVisibilityChange() {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
      pointer = previous = undefined;
    } else schedule();
  }

  const observer = createCanvasResizeObserver(resize);
  observer.observe(output);
  document.addEventListener("visibilitychange", onVisibilityChange);
  motion.addEventListener("change", schedule);
  resize();

  return {
    setAppearance({ color, speed: rate }: EffectAppearance) {
      speed = rate;
      tint = color ? effectColor(color) : null;
      schedule();
    },
    setBands(visible: SurfaceBand[], edgeWidth: number) {
      sideWidth = edgeWidth;
      bands = visible;
      schedule();
    },
    setPointer(x: number, y: number) {
      if (!motion.matches) pointer = { x, y };
    },
    clearPointer() { pointer = previous = undefined; },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motion.removeEventListener("change", schedule);
      release();
    },
  };
}
