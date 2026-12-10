"use client";
import {useEffect,useRef,useState,useSyncExternalStore,type CSSProperties} from "react";
import { useIntroLifecycle } from "@/components/ui/IntroLifecycle";
import { useSaveData } from "@/hooks/useSaveData";
import model from "@/lib/hero-roar/model.json";
import {roarProfile,pointerTilt,dampTilt,settledTilt,GLINT_DURATION,roarGlint} from "@/lib/hero-roar/motion.mjs";
import type {RoarEngine} from "@/lib/hero-roar/engine";
import styles from "./HeroRoar3D.module.css";

type Props={liquidGold?:boolean;backTilt?:number;quality?:"auto"|"desktop"|"mobile";maxTiltX?:number;maxTiltY?:number;responseMs?:number;/** Inspection only: export the neutral transparent frame. */exportRequest?:number;onPoster?:(blob:Blob)=>void};
const desktopQuery = "(min-width: 768px) and (hover: hover) and (pointer: fine)";
const subscribeDesktop = (notify: () => void) => {
 const media = matchMedia(desktopQuery); media.addEventListener("change", notify);
 return () => media.removeEventListener("change", notify);
};
export default function HeroRoar3D(props: Props) {
 const desktop = useSyncExternalStore(subscribeDesktop, () => matchMedia(desktopQuery).matches, () => false);
 return desktop && props.quality !== "mobile" ? <DesktopRoar {...props} /> : <FlatRoar liquidGold={props.liquidGold} backTilt={props.backTilt} />;
}

function FlatRoar({liquidGold, backTilt = 0}: Pick<Props, "liquidGold" | "backTilt">) {
 const { released } = useIntroLifecycle();
 const [failed, setFailed] = useState(false);
 const saveData = useSaveData();
 if (!liquidGold || failed) return <span className={`lion-roar-text ${styles.flat} ${liquidGold ? styles.flatGold : ""}`} data-roar-flat>ROAR</span>;
 return <span className={`lion-roar-text ${styles.word} ${styles.mobileGold}`}
   style={{ "--roar-width": model.frameWidthEm, "--roar-line-center": model.lineCenterY, "--roar-back-tilt": `${backTilt}deg` } as CSSProperties}
   data-roar-flat data-highlight={released && !saveData ? "ready" : "waiting"}>
   <span className={styles.semantic}>ROAR</span>
   {/* eslint-disable-next-line @next/next/no-img-element */}
   <img className={styles.poster} src="/models/roar/roar-placeholder.svg" alt="" width={1536} height={575} onError={() => setFailed(true)} />
 </span>;
}

function DesktopRoar({liquidGold=false,backTilt,quality="auto",maxTiltX=7,maxTiltY=12,responseMs=240,exportRequest=0,onPoster}:Props){
 const root=useRef<HTMLSpanElement>(null),surface=useRef<HTMLSpanElement>(null),engineRef=useRef<RoarEngine|undefined>(undefined);
 const exported=useRef(0);
 const saveData=useSaveData();
 const [posterFailed,setPosterFailed]=useState(false);
 useEffect(()=>{
  const host=root.current,canvas=surface.current;if(!host||!canvas)return;
  const fine=matchMedia("(hover: hover) and (pointer: fine)"),reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let disposed=false,visible=false,ready=false,loading=false,failed=false,frame=0,last=0,lastPaint=0,generation=0;
  let goldTime=0, glintElapsed=0;
  let splashComplete=document.documentElement.dataset.splashComplete==="true" || !document.querySelector('[data-intro="true"]');
  let profile=roarProfile(quality,innerWidth,fine.matches),tilt={x:0,y:0},target={x:0,y:0};
  let lastPose: {x:number;y:number} | null = null;
  let missedFrames = 0, retryAt = 0;
  const openingLayer = host.closest("[data-opening-hero]");
  const chapter = host.closest("[data-scene-opening]");
  const allowed=()=>visible&&!document.hidden&&!openingLayer?.hasAttribute("inert")&&!chapter?.hasAttribute("inert");
  const goldAllowed=()=>liquidGold && !reduced.matches && !saveData && allowed();
  const stop=()=>{
   cancelAnimationFrame(frame);
   frame=last=lastPaint=0;
   host.dataset.animationActive="false";
   host.dataset.goldMotion="paused";
  };
  const fail=()=>{failed=true;ready=false;stop();host.dataset.ready="false";host.dataset.mode="poster";host.dataset.introRoar="still";engineRef.current?.dispose();engineRef.current=undefined;wake();};
  const paint=(now:number)=>{
   frame=0;if(!allowed()){stop();return;}
   const tracking = !settledTilt(tilt,target);
   const animateGold = ready && goldAllowed();
   const sweepInProgress = animateGold && splashComplete && glintElapsed < GLINT_DURATION;
   if((tracking||sweepInProgress)&&lastPaint&&now-lastPaint<1000/60-1){frame=requestAnimationFrame(paint);return;}
   if (ready && tracking && lastPaint && !retryAt) {
    missedFrames = now - lastPaint > 28 ? missedFrames + 1 : 0;
    if (missedFrames >= 3) retryAt = now + 12000;
   }
   lastPaint=now;
   const seconds=last?(now-last)/1000:1/60;last=now;
   if (sweepInProgress) goldTime += Math.min(.09, seconds);
   if (sweepInProgress) glintElapsed += Math.min(.05, seconds);
   host.dataset.goldMotion = animateGold ? "running" : "paused";
   tilt=reduced.matches||!fine.matches||profile==="mobile"?{x:0,y:0}:dampTilt(tilt,target,seconds,responseMs);
   if(settledTilt(tilt,target))tilt={...target};
   const settled = settledTilt(tilt, target);
   if (ready && engineRef.current) {
    if (retryAt && lastPose && !settled) {
     // Reproject the last shaded frame during a slow drag. Once movement
     // settles, render the precise mesh pose and its gold reflections again.
     canvas.style.transform = `perspective(800px) rotateX(${lastPose.x - tilt.x}rad) rotateY(${tilt.y - lastPose.y}rad)`;
     host.dataset.roarRendering = "composited";
    } else {
     canvas.style.removeProperty("transform");
     if (animateGold || !lastPose || lastPose.x !== tilt.x || lastPose.y !== tilt.y) {
      const glint=liquidGold ? roarGlint(animateGold ? glintElapsed : 0,tilt.y) : undefined;
      engineRef.current.render(tilt.x, tilt.y, goldTime, glint);
      lastPose = { ...tilt };
     }
     host.dataset.roarRendering = "mesh";
     if (settled && now >= retryAt) { retryAt = 0; missedFrames = 0; }
    }
    host.dataset.ready = String(ready);
    if (liquidGold) {
     const glintState = sweepInProgress ? "sweeping" : glintElapsed >= GLINT_DURATION ? "settled" : "waiting";
     if (host.dataset.roarGlint !== glintState) host.dataset.roarGlint = glintState;
    }
    if (ready && host.dataset.introRoar !== "live") host.dataset.introRoar = "live";
   }
   if(!ready){host.style.setProperty("--roar-x",`${tilt.x*180/Math.PI}deg`);host.style.setProperty("--roar-y",`${tilt.y*180/Math.PI}deg`);}
   host.dataset.tiltX=String(tilt.x*180/Math.PI);host.dataset.tiltY=String(tilt.y*180/Math.PI);
   if(sweepInProgress||(!reduced.matches&&fine.matches&&profile==="desktop"&&!settled))frame=requestAnimationFrame(paint);
   else stop();
  };
  const wake=()=>{
   if(allowed()&&!frame){host.dataset.animationActive="true";frame=requestAnimationFrame(paint);}
  };
  const finishSplash=()=>{splashComplete=true;wake();};
  async function load(){
   if(disposed||failed||ready||loading||!allowed()||profile==="mobile"||reduced.matches||saveData)return;
   loading=true;const token=++generation;
   host!.dataset.initCount=String(Number(host!.dataset.initCount||0)+1);
   try{
    const {RoarEngine}=await import("@/lib/hero-roar/engine");
    if(disposed||token!==generation)return;
    const next=new RoarEngine(canvas!,()=>{if(token===generation&&!disposed)fail();},backTilt);engineRef.current=next;
    const debug=process.env.NODE_ENV!=="production"?new URLSearchParams(location.search):null;
    if(debug?.has("roarFail"))throw Error("Inspection fallback");
    await next.init(profile,debug?.has("roarWebGL")??false,liquidGold);
    if(disposed||failed||token!==generation){next.dispose();return;}
    ready=true;host!.dataset.mode="3d";host!.dataset.quality=profile;wake();
   }catch{if(token===generation&&!disposed)fail();}
   finally{if(token===generation)loading=false;}
  }
  const resize=()=>{
   lastPose = null;
   const nextProfile=roarProfile(quality,innerWidth,fine.matches);
   if(profile!==nextProfile){generation++;loading=false;ready=false;profile=nextProfile;tilt={x:0,y:0};target={x:0,y:0};stop();engineRef.current?.dispose();engineRef.current=undefined;host.dataset.ready="false";void load();}
   else{engineRef.current?.resize(canvas.clientWidth,canvas.clientHeight);wake();}
  };
  const move=(event:PointerEvent)=>{
   if(!allowed()||event.pointerType!=="mouse"||!fine.matches||reduced.matches||profile==="mobile")return;
   const bounds=pointerHost.getBoundingClientRect();
   target=pointerTilt((event.clientX-bounds.left)/bounds.width*2-1,(event.clientY-bounds.top)/bounds.height*2-1,maxTiltX,maxTiltY);wake();
  };
  const neutral=()=>{target={x:0,y:0};if(profile==="desktop"&&!settledTilt(tilt,target))wake();};
  const visibility=()=>{
   host.dataset.goldActive=String(goldAllowed());
   if(!allowed())stop();else{void load();wake();}
  };
  const media=()=>{tilt={x:0,y:0};target={x:0,y:0};if(reduced.matches&&!ready)host.dataset.introRoar="still";resize();visibility();};
  const scrollVisibility=()=>{if(!allowed())stop();else{void load();if(!settledTilt(tilt,target))wake();}};
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;visibility();},{threshold:.01});observer.observe(host);
  const sizes=new ResizeObserver(resize);sizes.observe(host);
  const ownership=new MutationObserver(visibility);
  if(openingLayer)ownership.observe(openingLayer,{attributeFilter:["inert"]});
  if(chapter)ownership.observe(chapter,{attributeFilter:["inert"]});
  const pointerHost=host.closest<HTMLElement>(".lion-hero")??host;
  pointerHost.addEventListener("pointermove",move,{passive:true});pointerHost.addEventListener("pointerleave",neutral);
  fine.addEventListener("change",media);reduced.addEventListener("change",media);
  window.addEventListener("lionovart:splash-complete",finishSplash);
  document.addEventListener("visibilitychange",visibility);window.addEventListener("scroll",scrollVisibility,{passive:true});
  window.addEventListener("resize",resize);
  host.dataset.ready="false";host.dataset.animationActive="false";host.dataset.goldActive="false";host.dataset.mode="poster";host.dataset.introRoar=reduced.matches||saveData||profile==="mobile"?"still":"pending";
  return ()=>{disposed=true;generation++;stop();canvas.style.removeProperty("transform");observer.disconnect();sizes.disconnect();ownership.disconnect();pointerHost.removeEventListener("pointermove",move);pointerHost.removeEventListener("pointerleave",neutral);fine.removeEventListener("change",media);reduced.removeEventListener("change",media);window.removeEventListener("lionovart:splash-complete",finishSplash);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("scroll",scrollVisibility);window.removeEventListener("resize",resize);engineRef.current?.dispose();engineRef.current=undefined;};
 },[quality,maxTiltX,maxTiltY,responseMs,liquidGold,saveData,backTilt]);
 useEffect(()=>{
  if(!exportRequest||exportRequest===exported.current||!engineRef.current)return;
  exported.current=exportRequest;let cancelled=false;
  void engineRef.current.poster().then(blob=>{if(!cancelled)onPoster?.(blob);}).catch(()=>{});
  return ()=>{cancelled=true;};
 },[exportRequest,onPoster]);
 return <span ref={root} className={`lion-roar-text ${styles.word}`} style={{"--roar-width":model.frameWidthEm,"--roar-line-center":model.lineCenterY,
  "--roar-back-tilt": backTilt === undefined ? undefined : `calc(${backTilt}deg - var(--roar-x, 0deg))`} as CSSProperties} data-roar-3d data-liquid-gold={liquidGold || undefined} data-ready="false" data-intro-roar="pending">
  <span className={styles.semantic}>ROAR</span>
  {posterFailed ? <span className={`${styles.textFallback} ${liquidGold ? styles.flatGold : ""}`} data-poster-failed aria-hidden="true">ROAR</span> :
    // eslint-disable-next-line @next/next/no-img-element
    <img className={styles.poster} src="/models/roar/roar-placeholder.svg" alt="" aria-hidden="true" width={1536} height={575} data-intro-roar-poster onError={()=>setPosterFailed(true)} />}
  <span ref={surface} className={styles.surface} aria-hidden="true" />
 </span>;
}
