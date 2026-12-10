export function roarProfile(quality,width,fine){return quality==='auto'?(!fine||width<768?'mobile':'desktop'):quality;}
export function pointerTilt(x,y,maxX=7,maxY=12){
 const clamp=v=>Math.max(-1,Math.min(1,v)),rad=Math.PI/180;
 return {x:-clamp(y)*Math.max(0,Math.min(8,maxX))*rad,y:clamp(x)*Math.max(0,Math.min(14,maxY))*rad};
}
export function dampTilt(current,target,seconds,responseMs=180){
 const alpha=1-Math.exp(-Math.max(0,Math.min(.05,seconds))/Math.max(.04,responseMs/1000));
 return {x:current.x+(target.x-current.x)*alpha,y:current.y+(target.y-current.y)*alpha};
}
export function settledTilt(current,target){return Math.abs(current.x-target.x)+Math.abs(current.y-target.y)<.00015;}

const GLINT_DELAY = 0.28;
const GLINT_SWEEP = 1.15;
const GLINT_SETTLE = 0.30;
export const GLINT_DURATION = GLINT_DELAY + GLINT_SWEEP + GLINT_SETTLE;

function smoothProgress(value) {
  const clamped = Math.max(0, Math.min(1, value));
  return clamped * clamped * (3 - 2 * clamped);
}

export function roarGlint(elapsed, tiltY) {
  const sweep = (elapsed - GLINT_DELAY) / GLINT_SWEEP;
  if (sweep < 1) {
    return {
      center: -.16 + 1.32 * smoothProgress(sweep),
      strength: .93 * smoothProgress(sweep / .16) * smoothProgress((1 - sweep) / .16),
    };
  }

  const settle = (elapsed - GLINT_DELAY - GLINT_SWEEP) / GLINT_SETTLE;
  return {
    center: Math.max(.18, Math.min(.82, .50 + tiltY * 1.48)),
    strength: .24 * smoothProgress(settle),
  };
}
