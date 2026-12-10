import type { Gpu } from "vgpu";

import { rasterizeLogo } from "./logo-raster";
import {
  backingDimensions,
  canvasRaster,
  FlarePipeline,
  followLight,
  LOGO_CENTER,
  mapAutonomousLight,
  runCleanups,
  type FlarePlacement,
  type Point,
} from "./pipeline";

type RenderSize = Readonly<{ width: number; height: number; dpr: number }>;

const FRAME_INTERVAL_MS = 33;
const PULSE_HOLD_SECONDS = 0.35;

export function createRenderer({
  canvas,
  wordmark,
  onFirstFrame,
  onFailure,
}: {
  readonly canvas: HTMLCanvasElement;
  readonly wordmark: HTMLParagraphElement;
  readonly onFirstFrame: () => void;
  readonly onFailure: () => void;
}) {
  let disposed = false;
  let gpu: Gpu | undefined;
  let pipeline: FlarePipeline | undefined;
  let stopGpuErrors: (() => void) | undefined;
  let placement: FlarePlacement | undefined;
  let light: Point = LOGO_CENTER;
  let pointer: Point | undefined;
  let pulseHold = 0;
  let frameIndex = 0;
  let staticDirty = true;
  let lastTime = 0;
  let startTime: number | undefined;
  let lastRender = -Infinity;
  let animationFrame = 0;
  let observer: ResizeObserver | undefined;
  let pendingSize: RenderSize | undefined;
  let resizeTask: Promise<void> | undefined;
  let resizeGeneration = 0;
  let rasterAbort: AbortController | undefined;
  let appliedBacking: Point = [0, 0];
  let appliedSupersample = 0;

  const applySize = async (size: RenderSize, generation: number) => {
    if (!pipeline) return;
    const backing = backingDimensions(size.width, size.height, size.dpr);
    const supersample = size.dpr < 1.5 ? 2 : 1;
    if (
      backing[0] === appliedBacking[0] &&
      backing[1] === appliedBacking[1] &&
      supersample === appliedSupersample
    ) {
      return;
    }

    const controller = new AbortController();
    rasterAbort = controller;
    let logo: HTMLCanvasElement;
    try {
      logo = await rasterizeLogo(canvas, wordmark, backing, controller.signal);
    } catch (error) {
      if (controller.signal.aborted) return;
      throw error;
    } finally {
      if (rasterAbort === controller) rasterAbort = undefined;
    }
    if (disposed || generation !== resizeGeneration) return;

    const nextPlacement = await pipeline.replace(
      backing,
      supersample,
      canvasRaster(logo),
      () => disposed || generation !== resizeGeneration
    );
    if (!nextPlacement) return;
    placement = nextPlacement;
    appliedBacking = backing;
    appliedSupersample = supersample;
    staticDirty = true;
  };

  const drainResizes = async () => {
    while (pendingSize && !disposed) {
      const size = pendingSize;
      pendingSize = undefined;
      await applySize(size, resizeGeneration);
    }
  };

  const resize = (size: RenderSize): Promise<void> => {
    if (disposed || size.width <= 0 || size.height <= 0)
      return Promise.resolve();
    pendingSize = size;
    resizeGeneration += 1;
    rasterAbort?.abort();
    resizeTask ??= drainResizes()
      .catch(fail)
      .finally(() => {
        resizeTask = undefined;
      });
    return resizeTask;
  };

  const measure = () =>
    guard(() => {
      const rect = canvas.getBoundingClientRect();
      void resize({
        width: rect.width,
        height: rect.height,
        dpr: window.devicePixelRatio || 1,
      });
    });

  const handlePointerMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    guard(() => {
      const rect = canvas.getBoundingClientRect();
      pointer = [
        Math.min(
          1,
          Math.max(0, (event.clientX - rect.left) / Math.max(1, rect.width))
        ),
        Math.min(
          1,
          Math.max(0, (event.clientY - rect.top) / Math.max(1, rect.height))
        ),
      ];
    });
  };

  const handlePointerLeave = () => {
    pointer = undefined;
  };

  const frameLoop = (now: number) => {
    if (disposed) return;
    guard(() => {
      animationFrame = requestAnimationFrame(frameLoop);
      const activePipeline = pipeline;
      if (now - lastRender < FRAME_INTERVAL_MS || !placement || !activePipeline)
        return;
      lastRender = now;
      startTime ??= now;
      const time = (now - startTime) / 1000;
      const dt = Math.min(Math.max(time - lastTime, 0), 0.05);
      lastTime = time;
      const target = pointer ?? mapAutonomousLight(time, placement);
      light = followLight(light, target, dt);
      pulseHold +=
        ((pointer ? 1 : 0) - pulseHold) *
        (1 - Math.exp(-dt / PULSE_HOLD_SECONDS));
      activePipeline.setFrameUniforms(
        placement,
        light,
        frameIndex,
        time,
        pulseHold
      );
      activePipeline.draw(staticDirty);
      staticDirty = false;
      if (frameIndex === 0) onFirstFrame();
      frameIndex += 1;
    });
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    resizeGeneration += 1;
    runCleanups([
      () => rasterAbort?.abort(),
      () => {
        if (animationFrame) cancelAnimationFrame(animationFrame);
      },
      () => observer?.disconnect(),
      () => wordmark.removeEventListener("pointermove", handlePointerMove),
      () => wordmark.removeEventListener("pointerleave", handlePointerLeave),
      () => wordmark.removeEventListener("pointercancel", handlePointerLeave),
      () => stopGpuErrors?.(),
      () => pipeline?.dispose(),
      () => gpu?.dispose(),
    ]);
  };

  function fail() {
    if (disposed) return;
    try {
      dispose();
    } catch {
      // The DOM wordmark remains available if a GPU resource fails to release.
    }
    onFailure();
  }

  function guard(work: () => void) {
    try {
      work();
    } catch {
      fail();
    }
  }

  const initialize = async () => {
    const { init, surface } = await import("vgpu");
    if (disposed) return;
    const nextGpu = await init({ label: "lionovart-footer-flare" });
    if (disposed) {
      try {
        nextGpu.dispose();
      } catch {
        // Intentional stale initialization is quiet.
      }
      return;
    }
    gpu = nextGpu;
    stopGpuErrors = gpu.onError(fail);
    void gpu.lost.then(fail);
    const output = surface(gpu, canvas, {
      autoResize: false,
      alphaMode: "premultiplied",
      format: "bgra8unorm",
    });
    pipeline = new FlarePipeline(gpu, output);
    const rect = canvas.getBoundingClientRect();
    await resize({
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height),
      dpr: window.devicePixelRatio || 1,
    });
    if (disposed) return;
    light = placement?.logoCenter ?? LOGO_CENTER;
    wordmark.addEventListener("pointermove", handlePointerMove, { passive: true });
    wordmark.addEventListener("pointerleave", handlePointerLeave);
    wordmark.addEventListener("pointercancel", handlePointerLeave);
    observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(measure);
    observer?.observe(canvas);
    animationFrame = requestAnimationFrame(frameLoop);
  };

  const ready = initialize().catch(fail);

  return { ready, resize, dispose };
}
