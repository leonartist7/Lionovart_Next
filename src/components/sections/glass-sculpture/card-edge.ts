import type { EdgeRenderer } from './edge-renderer';

/** Own one surface for the visible merge. The CSS bevel paints immediately. */
export function trackCardEdge(allowGpu: boolean) {
  let host: HTMLElement | null = null;
  let controller: AbortController | undefined;
  let renderer: EdgeRenderer | undefined;
  let phase = 0;
  let failed = false;

  function release() {
    controller?.abort();
    controller = undefined;
    renderer = undefined;
    host?.style.removeProperty('opacity');
    host = null;
  }

  return {
    update(next: HTMLElement | null, progress: number, strength: number) {
      phase = progress;
      if (next !== host) {
        release();
        host = next;
        const canvas = next?.querySelector('canvas');
        if (canvas && allowGpu && navigator.gpu && !failed) {
          controller = new AbortController();
          const { signal } = controller;
          void import('./edge-renderer').then(async ({ createEdgeRenderer }) => {
            if (signal.aborted) return;
            const result = await createEdgeRenderer(canvas, signal, () => { failed = true; });
            if (!signal.aborted) {
              renderer = result;
              renderer?.draw(phase);
            }
          }).catch(() => { if (!signal.aborted) failed = true; });
        }
      }
      if (!host) return;
      host.style.opacity = String(strength);
      renderer?.draw(phase);
    },
    dispose: release,
  };
}
