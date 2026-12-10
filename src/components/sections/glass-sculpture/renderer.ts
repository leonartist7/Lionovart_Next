// Concept and visual design by Kazuyuki Chinda (@ckazu).

import { clock, frameLoop, init, surface, type Gpu } from 'vgpu';
import { installPointerInput } from './pointer-input';
import {
  createScene,
  normalizeControls,
  type SculptureControls,
} from './scene';

export function createRenderer(
  canvas: HTMLCanvasElement,
  initialControls: Readonly<SculptureControls>,
  onFrame: () => void,
  onFailure: () => void,
) {
  let disposed = false;
  let gpu: Gpu | undefined;
  const browserCleanups: Array<() => void> = [];
  const controls = normalizeControls(initialControls);

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    let firstError: unknown;
    for (const cleanup of [...browserCleanups].reverse()) {
      try {
        cleanup();
      } catch (error) {
        firstError ??= error;
      }
    }
    browserCleanups.length = 0;
    try {
      gpu?.dispose();
    } catch (error) {
      firstError ??= error;
    }
    if (firstError !== undefined) throw firstError;
  };

  const ready = (async () => {
    const context = await init();
    if (disposed) {
      context.dispose();
      return;
    }
    gpu = context;
    const fail = () => {
      if (disposed) return;
      try { dispose(); } finally { onFailure(); }
    };
    void context.lost.then(fail);
    browserCleanups.push(context.onError(fail));
    const output = surface(context, canvas, { dpr: [1, 1.5], alphaMode: 'premultiplied' });
    const scene = createScene(context, output, controls);
    browserCleanups.push(() => scene.destroy());
    await scene.prepare(output);
    if (disposed) return;

    const input = installPointerInput(canvas);
    browserCleanups.push(() => input.dispose());
    const resizeScene = () => {
      try {
        scene.resize(output.size, controls.renderScale);
      } catch {
        fail();
      }
    };
    const unsubscribeResize = output.onResize(resizeScene);
    browserCleanups.push(unsubscribeResize);

    const time = clock(context);
    let sculptureTime = 0;
    let firstFrame = true;
    frameLoop(context, (currentFrame) => {
      try {
        input.advance(time.deltaTime);
        if (controls.spin) sculptureTime += time.deltaTime;
        scene.render(currentFrame, output, input.camera, controls, {
          sculptureTime,
          clockTime: time.time,
          deltaTime: time.deltaTime,
          light: input.light,
        });
        if (firstFrame) {
          firstFrame = false;
          onFrame();
        }
      } catch {
        fail();
      }
    });
  })().catch((error: unknown) => {
    if (disposed) return;
    try {
      dispose();
    } catch {
      // Teardown must not replace the initialization or render failure.
    }
    throw error;
  });

  return { ready, dispose };
}
