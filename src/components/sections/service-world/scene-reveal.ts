import { galleryProjectReveal } from '../gallery-journey';

// Host lifecycle adapted from Lionovart's Rakbank reveal at a9e7806.
// Renderer and shaders: ACTY ee8e36a, public/studio/hex (see its source index).
type Media = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;
type Pass = {
  backend: 'webgl1' | 'webgl2';
  setSource(slot: 0 | 1, source: Media): void;
  resize(w: number, h: number): void;
  draw(p: number, time: number, options: {angle: number}): boolean;
  dispose(): void;
};
type Kind = 'cards' | 'gallery' | 'project';
const entry = '/studio/hex/renderer.js';
const paper = '#f7f4ef';
const clamp = (p: number) => Math.max(0, Math.min(1, p));
const ease = (p: number) => p*p*(3-2*p);

function release(pass: Pass, canvas: HTMLCanvasElement) {
  pass.dispose();
  const gl = pass.backend === 'webgl2' ? canvas.getContext('webgl2') : canvas.getContext('webgl');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
}

function mediaAt(frame: Element | null): HTMLImageElement | HTMLVideoElement | null {
  const layers = frame?.querySelectorAll('[data-media-layer]');
  const layer = layers?.[layers.length-1];
  const video = layer?.querySelector('video');
  if (video?.dataset.playing === 'true' && video.readyState >= 2 && video.videoWidth) return video;
  const image = layer?.querySelector('img');
  return image?.complete && image.naturalWidth ? image : null;
}

// Stage the displayed media in the same contain/cover rectangle as its CSS.
// Only a delivered video frame, a new source, or a size change requires a copy.
function frameTexture() {
  const canvas = document.createElement('canvas');
  let previous: Media | null = null, stamp = -1;
  return (source: Media, w: number, h: number) => {
    const current = source instanceof HTMLVideoElement ? source.currentTime : 0;
    if (source===previous && canvas.width===w && canvas.height===h && stamp===current) return canvas;
    if (canvas.width!==w) canvas.width=w;
    if (canvas.height!==h) canvas.height=h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Scene texture unavailable');
    const sw = source instanceof HTMLVideoElement ? source.videoWidth : source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const sh = source instanceof HTMLVideoElement ? source.videoHeight : source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    const cover = source instanceof HTMLCanvasElement || getComputedStyle(source).objectFit==='cover';
    const scale = cover ? Math.max(w/sw,h/sh) : Math.min(w/sw,h/sh);
    ctx.fillStyle=paper; ctx.fillRect(0,0,w,h);
    ctx.drawImage(source,(w-sw*scale)/2,(h-sh*scale)/2,sw*scale,sh*scale);
    previous=source;stamp=current;
    return canvas;
  };
}

// Paint the two room finishes at viewport size. The real cards and their
// lettering stay above this surface, with their existing scroll transforms.
function roomTexture(light: boolean) {
  const canvas = document.createElement('canvas');
  return (width: number, height: number) => {
    if (canvas.width === width && canvas.height === height) return canvas;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Room texture unavailable');
    const base = ctx.createLinearGradient(0, 0, width * .32, height);
    base.addColorStop(0, light ? '#fffdf8' : '#08080a');
    base.addColorStop(.52, light ? '#f7f4ef' : '#161217');
    base.addColorStop(1, light ? '#e9e0d1' : '#0a080b');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);
    const reflectedLight = ctx.createRadialGradient(width * .76, height * .38, 0, width * .76, height * .38, Math.max(width, height) * .68);
    reflectedLight.addColorStop(0, light ? '#fff9eac9' : '#72504059');
    reflectedLight.addColorStop(1, 'transparent');
    ctx.fillStyle = reflectedLight;
    ctx.fillRect(0, 0, width, height);
    return canvas;
  };
}

/** One temporary artwork plane, owned by the pinned viewport. Native media,
 * controls, focus and scroll geometry remain with the existing chapters. */
export function createSceneReveal(root: HTMLElement) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const network = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const coarse = matchMedia('(pointer: coarse)');
  let kind: Kind | null=null, p=0, frame=0, generation=0, failed=false;
  let pass: Pass | null=null, layer: HTMLDivElement | null=null;
  let gpu: HTMLCanvasElement | null=null, still: HTMLCanvasElement | null=null;
  let held=false, timeout=0;
  let pair: ReturnType<typeof galleryProjectReveal> = null;
  const darkRoom = roomTexture(false), lightRoom = roomTexture(true);
  let prepareA: ReturnType<typeof frameTexture> | null=null, prepareB: ReturnType<typeof frameTexture> | null=null;
  const videoFrames = new Map<HTMLVideoElement, number>();
  const stopVideo = () => {
    for (const [video, ticket] of videoFrames) video.cancelVideoFrameCallback?.(ticket);
    videoFrames.clear();
  };
  const clear=()=>{
    generation++;cancelAnimationFrame(frame);frame=0;clearTimeout(timeout);timeout=0;stopVideo();
    layer?.remove();delete root.dataset.actyArtwork;
    delete root.dataset.actyStageInk;
    if(pass && gpu)release(pass,gpu);
    pass=null;gpu=null;still=null;layer=null;prepareA=null;prepareB=null;held=false;kind=null;pair=null;
  };
  const fail=()=>{clear();failed=true;};
  const schedule=()=>{if(kind && !frame)frame=requestAnimationFrame(draw);};
  function track(...sources: (Media | null)[]) {
    const playing = sources.filter((source): source is HTMLVideoElement => source instanceof HTMLVideoElement && !source.paused);
    for (const [video, ticket] of videoFrames) {
      if (playing.includes(video)) continue;
      video.cancelVideoFrameCallback?.(ticket);
      videoFrames.delete(video);
    }
    for (const video of playing) {
      if (videoFrames.has(video)) continue;
      if (typeof video.requestVideoFrameCallback !== 'function') { schedule(); continue; }
      const ticket = video.requestVideoFrameCallback(() => {
        videoFrames.delete(video);
        schedule();
      });
      videoFrames.set(video, ticket);
    }
  }
  function draw(now: number) {
    frame=0;
    if(!kind || !layer || !gpu || !still || !prepareA || !prepareB)return;
    if(reduced.matches || document.hidden || (kind === 'project' && network?.saveData)){clear();return;}
    const hide = () => {
      layer!.hidden = true;
      delete root.dataset.actyArtwork;
      clearTimeout(timeout);
      timeout = 0;
      stopVideo();
    };
    if (p <= 0 || p >= 1) { hide(); return; }
    try {
      const origin = root.getBoundingClientRect();
      let box = origin;
      let from: Media | null;
      let to: Media | null;
      const fullStage = kind === 'cards';
      if (fullStage) {
        const ratio = Math.min(1, 1280 / Math.max(origin.width, origin.height));
        const width = Math.max(1, Math.round(origin.width * ratio));
        const height = Math.max(1, Math.round(origin.height * ratio));
        from = darkRoom(width, height);
        to = lightRoom(width, height);
      } else {
        const findProject = (index: number) =>
          root.querySelector<HTMLElement>(`[data-gallery-index="${index}"] [data-screening-media]`);
        const outgoing = kind === 'project' && pair ? findProject(pair.from)
          : root.querySelector<HTMLElement>('[data-persistent-card][data-position=center] [data-screening-media]');
        const incoming = findProject(kind === 'project' && pair ? pair.to : 0);
        if (!outgoing || !incoming) { hide(); return; }
        box = incoming.getBoundingClientRect();
        from = mediaAt(outgoing);
        to = mediaAt(incoming);
      }
      if (!from || box.width < 2 || box.height < 2 || box.bottom < 0 ||
          box.top > innerHeight || origin.bottom <= 0 || origin.top >= innerHeight) { hide(); return; }
      const frameLimit = kind === 'project' ? (coarse.matches ? 640 : 1040) : fullStage ? 1280 : 1440;
      const pixelRatio = kind === 'project' ? (coarse.matches ? 1 : 1.35) : fullStage || coarse.matches ? 1 : 1.5;
      const ratio = Math.min(devicePixelRatio || 1, pixelRatio, frameLimit / Math.max(box.width, box.height));
      const w = Math.max(1, Math.round(box.width * ratio));
      const h = Math.max(1, Math.round(box.height * ratio));
      const opacity = kind === 'project' ? Math.min(1, p * 12, (1 - p) * 12) : Math.min(1, p * 9, (1 - p) * 8);
      Object.assign(layer.style, {
        left: (box.x - origin.x) + 'px', top: (box.y - origin.y) + 'px',
        width: box.width + 'px', height: box.height + 'px',
        opacity: String(opacity),
      });
      const first = fullStage ? from : prepareA(from, w, h);
      if (!to || !pass) {
        // The native cards and project sequence stay visible during lazy load.
        if (kind !== 'gallery') { hide(); return; }
        if (!held || still.width !== w || still.height !== h) {
          still.width = w;
          still.height = h;
          still.getContext('2d')?.drawImage(first, 0, 0);
          held = true;
        }
        layer.hidden = false;
        root.dataset.actyArtwork = kind;
        if (!timeout) timeout = window.setTimeout(fail, 6000);
        track(from);
        return;
      }
      const second = fullStage ? to : prepareB(to, w, h);
      pass.resize(w,h);pass.setSource(0,first);pass.setSource(1,second);
      if(!pass.draw(p,now/1000,{angle:.8})){fail();return;}
      layer.hidden = false;
      root.dataset.actyArtwork = kind;
      if (fullStage) root.dataset.actyStageInk = p >= .25 ? 'dark' : 'light';
      gpu.hidden=false;still.hidden=true;
      if (pair) {
        layer.dataset.fromProject = String(pair.from);
        layer.dataset.toProject = String(pair.to);
        layer.dataset.fromMedia = from instanceof HTMLVideoElement ? 'video' : 'image';
        layer.dataset.toMedia = to instanceof HTMLVideoElement ? 'video' : 'image';
      }
      layer.dataset.progress=p.toFixed(4);layer.dataset.backend=pass.backend;
      clearTimeout(timeout);timeout=0;
      track(from, to);
    } catch {fail();}
  }
  function start(next: Kind) {
    clear();kind=next;
    const token=generation;
    prepareA=frameTexture();prepareB=frameTexture();
    const host=document.createElement('div'),canvas=document.createElement('canvas');
    host.dataset.actyReveal=next;host.setAttribute('aria-hidden','true');host.inert=true;host.hidden=true;
    host.style.cssText = next === 'cards'
      ? 'position:absolute;z-index:1;pointer-events:none;overflow:hidden'
      : `position:absolute;z-index:${next === 'gallery' ? 8 : 5};pointer-events:none;overflow:hidden;border-radius:4px`;
    still=document.createElement('canvas');gpu=canvas;layer=host;
    for(const child of [still,gpu])child.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    gpu.hidden=true;host.append(still,gpu);root.append(host);
    void (async()=>{
      const mod=await import(/* webpackIgnore: true */ entry) as {createHexRenderer(c: HTMLCanvasElement,o: {fit:'stretch';steadyFraming:boolean;softEdges:boolean;onError:()=>void}):Promise<Pass>};
      if(token!==generation)return;
      const renderer=await mod.createHexRenderer(canvas,{fit:'stretch',steadyFraming:next !== 'cards',softEdges:next === 'project',onError:()=>{if(token===generation)fail();}});
      if(token!==generation){release(renderer,canvas);return;}
      pass=renderer;schedule();
    })().catch(()=>{if(token===generation)fail();});
  }
  const visibility=()=>{if(document.hidden || reduced.matches)clear();};
  document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',visibility);
  root.addEventListener('playing', schedule, true);
  root.addEventListener('load', schedule, true);
  return {
    update(opening: number, artwork: number, travel: number, count: number) {
      const next: Kind | null = opening > .51 && opening < .92 ? 'cards'
        : artwork > 0 && artwork < 1 ? 'gallery'
        : travel > .10 && travel < count - .70 && count > 1 && !network?.saveData ? 'project' : null;
      if(!next || reduced.matches || document.hidden){if(kind)clear();failed=false;return;}
      if(failed)return;
      if(next!==kind)start(next);
      pair = next === 'project' ? galleryProjectReveal(travel, count) : null;
      p = next === 'cards' ? ease(clamp((opening - .54) / .34))
        : next === 'gallery' ? artwork : pair?.progress ?? 0;
      schedule();
    },
    dispose() {
      clear();document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',visibility);
      root.removeEventListener('playing', schedule, true);
      root.removeEventListener('load', schedule, true);
    }
  };
}
