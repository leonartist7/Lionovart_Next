// Glass Sculpture concept and lighting by Kazuyuki Chinda (@ckazu).
import { effect, frame, init, surface } from 'vgpu';
import shader from './card-bevel.wgsl';

export type EdgeRenderer = { draw(phase: number): void };

export async function createEdgeRenderer(canvas: HTMLCanvasElement, signal: AbortSignal, onFailure: () => void): Promise<EdgeRenderer | undefined> {
  const gpu = await init();
  if (signal.aborted) { gpu.dispose(); return; }

  let disposed = false;
  let offResize: (() => void) | undefined;
  let offError: (() => void) | undefined;
  function dispose() {
    if (disposed) return;
    disposed = true;
    delete canvas.dataset.ready;
    signal.removeEventListener('abort', dispose);
    offResize?.();
    offError?.();
    gpu.dispose();
  }
  function fail() {
    if (disposed) return;
    dispose();
    onFailure();
  }
  signal.addEventListener('abort', dispose, { once: true });
  try {
    offError = gpu.onError(fail);
    void gpu.lost.then(fail);
    const output = surface(gpu, canvas, { dpr: 1, alphaMode: 'premultiplied' });
    const bevel = effect(gpu, shader, { label: 'front-card-glass-bevel' });
    await bevel.compile({ colors: [output.format] });
    if (disposed) return;
    let last = -1;
    function draw(phase: number) {
      if (disposed || phase === last) return;
      last = phase;
      try {
        bevel.set({ params: { size: output.size, phase, padding: 0 } });
        frame(gpu, f => f.pass(output, bevel));
        canvas.dataset.ready = 'true';
      } catch { fail(); }
    }
    offResize = output.onResize(() => {
      const current = last;
      last = -1;
      if (current >= 0) draw(current);
    });
    return { draw };
  } catch (error) {
    dispose();
    throw error;
  }
}
