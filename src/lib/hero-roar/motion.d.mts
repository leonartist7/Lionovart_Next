export type Tilt={x:number;y:number};
export function roarProfile(quality:'auto'|'desktop'|'mobile',width:number,fine:boolean):'desktop'|'mobile';
export function pointerTilt(x:number,y:number,maxX?:number,maxY?:number):Tilt;
export function dampTilt(current:Tilt,target:Tilt,seconds:number,responseMs?:number):Tilt;
export function settledTilt(current:Tilt,target:Tilt):boolean;
export type RoarGlint={center:number;strength:number};
export const GLINT_DURATION:number;
export function roarGlint(elapsed:number,tiltY:number):RoarGlint;
