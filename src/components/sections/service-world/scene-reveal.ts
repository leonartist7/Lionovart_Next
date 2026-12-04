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
type Kind = 'cards' | 'gallery';
const entry = '/studio/hex/renderer.js';
const paper = '#f7f4ef';
const clamp = (p: number) => Math.max(0, Math.min(1, p));
const ease = (p: number) => p*p*(3-2*p);
const rectMix = (a: DOMRect, b: DOMRect, p: number) => new DOMRect(
  a.x+(b.x-a.x)*p, a.y+(b.y-a.y)*p, a.width+(b.width-a.width)*p, a.height+(b.height-a.height)*p
);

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

function cardFace(root: HTMLElement, rect: DOMRect, w: number, h: number) {
  const face=document.createElement('canvas');
  face.width=w;face.height=h;
  const ctx=face.getContext('2d');
  if (!ctx) throw Error('Card face unavailable');
  const sheet=root.querySelector('[data-benefit-paper]');
  ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
  ctx.fillStyle=sheet ? getComputedStyle(sheet).backgroundColor : paper;
  ctx.fillRect(0,0,w,h);
  ctx.setTransform(w/rect.width,0,0,h/rect.height,-rect.x*w/rect.width,-rect.y*h/rect.height);
  for (const core of root.querySelectorAll<HTMLElement>('[data-card-identity-core]')) {
    const style=getComputedStyle(core), box=core.getBoundingClientRect();
    const fontSize=parseFloat(style.fontSize);
    ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
    ctx.strokeStyle=style.webkitTextStrokeColor || '#8e7c64';ctx.lineWidth=1;
    ctx.textBaseline='middle';ctx.letterSpacing=style.letterSpacing==='normal'?'0px':style.letterSpacing;
    ctx.strokeText(core.textContent ?? '',box.left,box.top+box.height/2,Math.max(box.width,fontSize*.1));
  }
  for(const image of root.querySelectorAll<HTMLImageElement>('[data-floating-card-object] img')) {
    if(!image.complete || !image.naturalWidth)continue;
    const b=image.getBoundingClientRect();
    ctx.drawImage(image,b.x,b.y,b.width,b.height);
  }
  return face;
}

/** One temporary artwork plane, owned by the pinned viewport. Native media,
 * controls, focus and scroll geometry remain with the existing chapters. */
export function createSceneReveal(root: HTMLElement) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let kind: Kind | null=null, p=0, frame=0, generation=0, failed=false;
  let pass: Pass | null=null, layer: HTMLDivElement | null=null;
  let gpu: HTMLCanvasElement | null=null, still: HTMLCanvasElement | null=null;
  let card: HTMLCanvasElement | null=null, held=false, timeout=0;
  let prepareA: ReturnType<typeof frameTexture> | null=null, prepareB: ReturnType<typeof frameTexture> | null=null;
  let video: HTMLVideoElement | null=null, videoFrame=0;
  const stopVideo=()=>{
    if(video && videoFrame)video.cancelVideoFrameCallback?.(videoFrame);
    video=null;videoFrame=0;
  };
  const clear=()=>{
    generation++;cancelAnimationFrame(frame);frame=0;clearTimeout(timeout);timeout=0;stopVideo();
    layer?.remove();delete root.dataset.actyArtwork;
    if(pass && gpu)release(pass,gpu);
    pass=null;gpu=null;still=null;layer=null;card=null;prepareA=null;prepareB=null;held=false;kind=null;
  };
  const fail=()=>{clear();failed=true;};
  const schedule=()=>{if(kind && !frame)frame=requestAnimationFrame(draw);};
  function track(source: Media | null) {
    const next=source instanceof HTMLVideoElement && !source.paused ? source : null;
    if(next!==video){stopVideo();video=next;}
    if(!video || videoFrame)return;
    if(typeof video.requestVideoFrameCallback==='function'){
      videoFrame=video.requestVideoFrameCallback(()=>{videoFrame=0;schedule();});
    } else schedule();
  }
  function draw(now: number) {
    frame=0;
    if(!kind || !layer || !gpu || !still || !prepareA || !prepareB)return;
    if(reduced.matches || document.hidden){clear();return;}
    try {
      const service=root.querySelector<HTMLElement>('[data-persistent-card][data-position=center] [data-screening-media]');
      const work=root.querySelector<HTMLElement>('[data-gallery-index="0"] [data-screening-media]');
      if(!service || (kind==='gallery' && !work))return;
      const a=service.getBoundingClientRect(), b=kind==='gallery' ? work!.getBoundingClientRect() : a;
      const box=rectMix(a,b,p), origin=root.getBoundingClientRect();
      if(box.width<2 || box.height<2 || box.bottom<0 || box.top>innerHeight || origin.bottom<=0 || origin.top>=innerHeight)return;
      const ratio=Math.min(devicePixelRatio||1,2,1440/Math.max(box.width,box.height));
      const w=Math.max(1,Math.round(box.width*ratio)),h=Math.max(1,Math.round(box.height*ratio));
      Object.assign(layer.style,{left:(box.x-origin.x)+'px',top:(box.y-origin.y)+'px',width:box.width+'px',height:box.height+'px'});
      if(kind==='cards' && !card)card=cardFace(root,a,w,h);
      const from=kind==='cards'?card:mediaAt(service);
      const to=mediaAt(kind==='cards'?service:work);
      if(!from)return;
      const first=prepareA(from,w,h);
      // Prewarm with native artwork still on top. During a slow decode keep a
      // complete outgoing frame until both samplers can be committed together.
      if(p<=0 || p>=1){layer.hidden=true;delete root.dataset.actyArtwork;clearTimeout(timeout);timeout=0;stopVideo();return;}
      if(!held || still.width!==w || still.height!==h){
        still.width=w;still.height=h;still.getContext('2d')?.drawImage(first,0,0);held=true;
      }
      layer.hidden=false;root.dataset.actyArtwork=kind;
      if(!to || !pass){
        if(!timeout)timeout=window.setTimeout(fail,6000);
        track(from);return;
      }
      const second=prepareB(to,w,h);
      pass.resize(w,h);pass.setSource(0,first);pass.setSource(1,second);
      if(!pass.draw(p,now/1000,{angle:.8})){fail();return;}
      gpu.hidden=false;still.hidden=true;
      layer.dataset.progress=p.toFixed(4);layer.dataset.backend=pass.backend;
      clearTimeout(timeout);timeout=0;
      track(from instanceof HTMLVideoElement ? from : to);
    } catch {fail();}
  }
  function start(next: Kind) {
    clear();kind=next;
    const token=generation;
    prepareA=frameTexture();prepareB=frameTexture();
    const host=document.createElement('div'),canvas=document.createElement('canvas');
    host.dataset.actyReveal=next;host.setAttribute('aria-hidden','true');host.inert=true;host.hidden=true;
    host.style.cssText='position:absolute;z-index:5;pointer-events:none;overflow:hidden;border-radius:4px';
    still=document.createElement('canvas');gpu=canvas;layer=host;
    for(const child of [still,gpu])child.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    gpu.hidden=true;host.append(still,gpu);root.append(host);
    void (async()=>{
      const mod=await import(/* webpackIgnore: true */ entry) as {createHexRenderer(c: HTMLCanvasElement,o: {fit:'stretch';onError:()=>void}):Promise<Pass>};
      if(token!==generation)return;
      const renderer=await mod.createHexRenderer(canvas,{fit:'stretch',onError:()=>{if(token===generation)fail();}});
      if(token!==generation){release(renderer,canvas);return;}
      pass=renderer;schedule();
    })().catch(()=>{if(token===generation)fail();});
  }
  const visibility=()=>{if(document.hidden || reduced.matches)clear();};
  document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',visibility);
  return {
    update(opening: number, doorway: number) {
      const next: Kind | null = opening>.775 && opening<.94 ? 'cards' : doorway>.49 && doorway<.96 ? 'gallery' : null;
      if(!next || reduced.matches || document.hidden){if(kind)clear();failed=false;return;}
      if(failed)return;
      if(next!==kind)start(next);
      p=next==='cards'?ease(clamp((opening-.83)/.09)):ease(clamp((doorway-.62)/.28));
      schedule();
    },
    dispose(){clear();document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',visibility);}
  };
}
