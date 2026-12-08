"use client";

import dynamic from "next/dynamic";
import { useId, useState } from "react";
import { useDecorativeMotion } from "@/hooks/useDecorativeMotion";
import s from "./ProcessVisual.module.css";

const Wireframe = dynamic(() => import("../canvasui/WireframeObject/WireframeObject"), { ssr: false });
const ICON = "/images/lionovart-icon.svg";
const WORDMARK = "/images/LOGO.svg";
const GEOMETRY = "/images/process/monogram-geometry.svg";
const PATHS = ["M84 92H192V357H270L321 432H84Z","M192 92L330 299V151H428V432H320L192 241Z","M328 79L360 98L378 79L397 98L428 79V138H328Z"];

function Mark({ color = "currentColor", outline = false }: { color?: string; outline?: boolean }) {
  return <>{PATHS.map(path => <path key={path} d={path} fill={outline ? "none" : color} stroke={outline ? color : "none"} strokeWidth={outline ? 3 : 0} strokeLinejoin="miter"/>)}</>;
}

function Emblem({ className, outline = false }: { className?: string; outline?: boolean }) {
  return <svg className={className} viewBox="70 64 374 384" fill="none" focusable="false"><Mark outline={outline}/></svg>;
}

function BlueprintRenderer() {
  const [ready, setReady] = useState(false);
  return <div className={s.renderer} data-ready={ready}>
    <Wireframe src={GEOMETRY} lineColor="#2b2321" nodeColor="#e51a30" lineWidth={1.3}
      hiddenLines={.16} topology={.12} nodes nodeSize={1.6} glow={.12} scan={.9}
      scanSpeed={.65} depth={.105} bevel={0} scale={3.1} fov={48} cameraDistance={4.5}
      floatIntensity={0} rotationIntensity={.85} floatSpeed={1.05} orbit={false} zoom={false}
      autoRotate={false} yOffset={-.3} onLoad={() => setReady(true)} onError={() => setReady(false)}
      style={{width:"100%",height:"100%"}} />
  </div>;
}

function Blueprint({ running }: { running: boolean }) {
  const id = useId();
  return <div className={s.blueprint}>
    <svg className={s.drawing} viewBox="0 0 640 410" fill="none" focusable="false">
      <defs><pattern id={id} width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" stroke="#351c19" strokeOpacity=".09" strokeWidth=".7"/></pattern></defs>
      <rect x="28" y="24" width="584" height="362" fill={"url(#"+id+")"}/>
      <path d="M28 24H612V386H28Z" stroke="#442c25" strokeOpacity=".25"/>
      <path d="M320 24V386M28 205H612" stroke="#b22032" strokeOpacity=".36" strokeDasharray="4 5"/>
      <path d="M195 74H445V336H195Z" stroke="#b22032" strokeOpacity=".4"/>
      <circle cx="320" cy="205" r="151" stroke="#442c25" strokeOpacity=".28"/>
      <circle cx="320" cy="205" r="130" stroke="#442c25" strokeOpacity=".16" strokeDasharray="3 5"/>
      <path d="M195 60H445M195 53V67M445 53V67M180 74V336M173 74H187M173 336H187" stroke="#8e746b" strokeWidth=".8"/>
      <path d="M195 74L445 336M195 336L445 74" stroke="#442c25" strokeOpacity=".13"/>
      <g transform="translate(137 15) scale(.71)" className={s.blueprintFallback} color="#2a211e"><Mark outline/></g>
      <g fill="#b22032"><circle cx="195" cy="74" r="2.5"/><circle cx="445" cy="74" r="2.5"/><circle cx="195" cy="336" r="2.5"/><circle cx="445" cy="336" r="2.5"/></g>
      <path d="M80 310H132L195 252M445 105L492 78H560" stroke="#8e746b" strokeWidth=".8"/>
      <g fill="#5c4842" fontSize="10" fontFamily="monospace" letterSpacing="1.3"><text x="43" y="47">LV / 01</text><text x="43" y="366">CONSTRUCTION</text><text x="598" y="366" textAnchor="end">01 — 04</text><text x="80" y="305">01</text><text x="560" y="72" textAnchor="end">02</text></g>
    </svg>
    {running && <BlueprintRenderer/>}
  </div>;
}

function Guidelines() {
  return <div className={s.guidelines}>
    <div className={s.spread}>
      <div className={s.cover}>
        <span className={s.folio}>LIONOVART® / 01</span>
        <Emblem className={s.coverMark}/>
        <strong>Brand<br/>identity.</strong>
        <span className={s.folio}>VISUAL STANDARDS</span>
      </div>
      <div className={s.inside}>
        <div className={s.bookHead}><span>02 / IDENTITY</span><span>LV</span></div>
        <div className={s.logoStudy}><Emblem className={s.studyMark}/><div className={s.measureH}/><div className={s.measureV}/></div>
        <div className={s.bookType}><span>Aa</span><span>CLASH DISPLAY<br/>DM SANS</span></div>
        <div className={s.swatches}>{["#f51b2c","#381019","#c7a86a","#141012","#f7f4ef"].map(color=><i key={color} style={{backgroundColor:color}}/>)}</div>
        <div className={s.bookFoot}><span>IDENTITY SYSTEM</span><span>02</span></div>
      </div>
    </div>
    <div className={s.loosePage}><img src={WORDMARK} alt="" draggable={false}/><span>PRIMARY WORDMARK</span></div>
  </div>;
}

function SiteFace({ mobile = false, wire = false }: { mobile?: boolean; wire?: boolean }) {
  return <div className={s.siteFace} data-wire={wire} data-mobile={mobile}>
    <div className={s.siteNav}><img src={ICON} alt="" draggable={false}/><span>LIONOVART</span><i/></div>
    <div className={s.heroText}><span>LET’S MAKE</span><span>YOUR BRAND</span><em>ROAR.</em></div>
    <div className={s.siteBottom}><span>THE ART OF BRAND INNOVATION</span><span className={s.siteAction}>↗</span></div>
  </div>;
}

function Digital() {
  return <div className={s.digital}>
    <div className={s.digitalGrid}/>
    <div className={s.desktop}>
      <div className={s.browserTop}><span/><span/><span/><i>lionovart.com</i></div>
      <div className={s.desktopScreen}><SiteFace/><div className={s.wireOverlay}><SiteFace wire/></div></div>
    </div>
    <div className={s.mobile}><div className={s.mobileScreen}><SiteFace mobile/><div className={s.wireOverlay}><SiteFace mobile wire/></div></div></div>
    <span className={s.digitalLabel}>DESKTOP / MOBILE</span>
  </div>;
}

function Campaign() {
  return <div className={s.campaign}>
    <div className={s.poster}>
      <div className={s.posterHeader}><img src={ICON} alt="" draggable={false}/><span>THE ART OF<br/>BRAND INNOVATION</span></div>
      <div className={s.posterType}>MAKE<br/>YOUR<br/>BRAND<br/><em>ROAR.</em></div>
      <Emblem className={s.posterGhost}/>
      <img className={s.posterWordmark} src={WORDMARK} alt="" draggable={false}/>
    </div>
    <div className={s.socialStack}>
      <div className={s.socialPortrait}><Emblem className={s.socialMark}/><strong>Made<br/>to roar.</strong><span>LIONOVART</span></div>
      <div className={s.socialLandscape}><div><span>THE ART OF</span><strong>Brand<br/><em>innovation.</em></strong></div><Emblem className={s.socialSmall}/></div>
    </div>
  </div>;
}

export default function ProcessVisual({ index, active, inView }: { index: number; active: boolean; inView: boolean }) {
  const { running } = useDecorativeMotion(active && inView);
  return <div className={s.visual} data-index={index} data-active={active} data-motion={running} aria-hidden="true">
    {index===0 ? <Blueprint running={running}/> : index===1 ? <Guidelines/> : index===2 ? <Digital/> : <Campaign/>}
  </div>;
}
